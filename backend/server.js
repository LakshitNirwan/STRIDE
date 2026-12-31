// ==========================================
// 1. IMPORTING DEPENDENCIES (The Toolbelt)
// ==========================================

// This line looks for your .env file and loads the database passwords into memory
// so we don't have to type them directly into the code.
require('dotenv').config(); 

// Express is the actual web server framework. It handles the HTTP requests.
const express = require('express'); 

// CORS acts like a security guard. Without it, your React app wouldn't be 
// allowed to talk to this server because they run on different ports.
const cors = require('cors'); 

// This imports the PostgreSQL tool. 'Pool' manages multiple user connections efficiently.
const { Pool } = require('pg'); 

// bcrypt is used to securely hash passwords before storing them in the database.
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { normalizeCourses, parsePlainText } = require('./schedule');


// ==========================================
// 2. SERVER SETUP
// ==========================================

// Here we physically create the server application
const app = express();

// We tell the server to use CORS (allow React to connect)
app.use(cors({ origin: true, credentials: false }));

// Keep JSON payloads bounded; schedule screenshots are handled as base64 but
// still need an explicit ceiling to avoid accidental/malicious memory spikes.
app.use(express.json({ limit: '12mb' })); 


// ==========================================
// 3. DATABASE CONNECTION (The Kitchen)
// ==========================================

// We create a "Pool". Think of this as a pipeline to your pgAdmin database.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

const SESSION_TTL_MS = 10 * 60 * 1000;
// Never sign sessions with a published default. A configured persistent
// secret is required to keep sessions valid across restarts/replicas.
const configuredSessionSecret = process.env.STRIDE_SESSION_SECRET?.trim();
const SESSION_SECRET = configuredSessionSecret || crypto.randomBytes(32);
if (!configuredSessionSecret) {
  console.warn('STRIDE_SESSION_SECRET is unset; using an ephemeral secret. Configure a persistent random secret before production use.');
}
const b64url = (value) => Buffer.from(value).toString('base64url');
const signSession = (user) => {
  const payload = { uid: Number(user.id), iat: Date.now(), exp: Date.now() + SESSION_TTL_MS };
  const body = b64url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
};
const verifySession = (token) => {
  try {
    const [body, sig] = String(token || '').split('.');
    if (!body || !sig) return null;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload?.uid || Number(payload.exp) <= Date.now()) return null;
    return payload;
  } catch { return null; }
};
const requireSession = (req, res, next) => {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const session = verifySession(token);
  if (!session) return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  req.session = session;
  next();
};


// ==========================================
// 4. API ROUTES (The Menu)
// ==========================================

// Route 0: The Homepage
// If someone goes to http://localhost:5000/ with no extra path, show this friendly message
// instead of throwing a "Cannot GET /" error.
app.get('/', (req, res) => {
    res.json({ message: "Welcome to the STRIDE API! The server is running perfectly on port 5000." });
});


// Route 1: Get all Buildings
// URL: http://localhost:5000/api/buildings
app.get('/api/buildings', async (req, res) => {
    try {
        // Ask the database for every unique building name in the map_nodes table
        const result = await pool.query('SELECT DISTINCT building FROM public.map_nodes');
        
        // The database returns a complex object. We map over it to just extract the names 
        // and send them to the browser as a clean array like ["PRP", "SJT"]
        res.json(result.rows.map(row => row.building));
    } catch (err) {
        console.error("Database error:", err.message);
        res.status(500).json({ error: "Failed to fetch buildings" });
    }
});


// Route 2: Search for a Room
// URL Example: http://localhost:5000/api/search?q=Chemistry

// ==========================================
// STRICT BUILDING SEARCH ROUTE
// ==========================================
// ==========================================
// STRICT BUILDING SEARCH ROUTE (UNRESTRICTED)
// ==========================================
app.get('/api/search', async (req, res) => {
    const query = req.query.q || '';
    const building = req.query.b || '';

    try {
        // Match the query against the room name OR the exact ID
        let sql = `SELECT * FROM public.map_nodes WHERE (name ILIKE $1 OR id ILIKE $1)`;
        let params = [`%${query}%`];

        // Strictly lock to the selected building (using ILIKE to be perfectly case-insensitive)
        if (building) {
            sql += ` AND building ILIKE $2`;
            params.push(building);
        }

        // CRITICAL FIX: Removed the LIMIT. 
        // Changed ORDER BY to 'id ASC'. This ensures that when the user clicks the empty box, 
        // the rooms are neatly sorted by floor (e.g. PRP_101, PRP_102, PRP_201) instead of random alphabetical names.
        sql += ` ORDER BY id ASC LIMIT 250`;

        const result = await pool.query(sql, params);
        res.json(result.rows);
    } catch (err) {
        console.error("Database Search Error:", err.message);
        res.status(500).json({ error: "Server error during search." });
    }
});


// Route 3: Get the Map Graph for Pathfinding
// URL Example: http://localhost:5000/api/graph/SJT
app.get('/api/graph/:building', async (req, res) => {
    try {
        // Extract the building name (like 'SJT') from the URL
        const { building } = req.params;

        // Query 1: Grab every single room/node that belongs to this specific building
        const nodes = await pool.query(
            'SELECT * FROM public.map_nodes WHERE building = $1', 
            [building.toUpperCase()]
        );

        // Query 2: Grab the connections (edges). We only want edges where the starting room
        // is inside the requested building.
        const edges = await pool.query(
            `SELECT e.* FROM public.map_edges e
             JOIN public.map_nodes n ON e.source_node = n.id
             WHERE n.building = $1`,
            [building.toUpperCase()]
        );

        // Package all the nodes and edges together into one massive JSON payload
        // This is what React will use to calculate the shortest paths!
        res.json({
            building: building.toUpperCase(),
            totalNodes: nodes.rowCount,
            totalEdges: edges.rowCount,
            nodes: nodes.rows,
            edges: edges.rows
        });
    } catch (err) {
        console.error("Graph fetch error:", err.message);
        res.status(500).json({ error: "Failed to fetch map graph" });
    }
});


// ==========================================
// SCHEDULE INTELLIGENCE / SMART IMPORT
// ==========================================

async function ensureScheduleTable() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.schedule_entries (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        payload JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_schedule_entries_user_id ON public.schedule_entries(user_id);
    `);
  } catch (err) {
    console.warn('Schedule table was not initialized:', err.message);
  }
}

function stripTags(v='') {
  return String(v).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/\s+/g, ' ').trim();
}

function parseClipboardRows(html='') {
  const rows = [];
  const tableRows = String(html).match(/<tr[\s\S]*?<\/tr>/gi) || [];
  for (const tr of tableRows) {
    const cells = [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(m => stripTags(m[1]));
    if (cells.length < 3) continue;
    const joined = cells.join(' | ');
    if (!/[A-Z]{2,6}\d{3}[A-Z]?/i.test(joined)) continue;
    const courseCell = cells.find(c => /\b[A-Z]{2,6}\d{3}[A-Z]?\b/i.test(c)) || '';
    const slotVenueCell = cells.find(c => /\b(?:(?:TAA|TBB|TCC|TDD|TA|TB|TC|TD|TE|TF|TG|[A-G]|L)\d{1,2})(?:\s*\+\s*(?:(?:TAA|TBB|TCC|TDD|TA|TB|TC|TD|TE|TF|TG|[A-G]|L)\d{1,2}))?\b/.test(c)) || '';
    rows.push({
      courseCode: courseCell,
      courseName: courseCell,
      slotVenue: slotVenueCell,
      type: /\(\s*Lab\s+Only\s*\)/i.test(joined) ? 'Lab' : /\(\s*Online Course\s*\)/i.test(joined) ? 'Online' : /\(\s*Soft Skill\s*\)/i.test(joined) ? 'Soft Skill' : 'Theory',
      text: joined,
    });
  }
  return rows;
}

async function attachMapDestinations(classes) {
  if (!Array.isArray(classes)) return [];
  return Promise.all(classes.map(async item => {
    if (!item.venue || /^NIL$/i.test(item.venue)) return item;
    try {
      const venue = item.venue.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const building = (venue.match(/^[A-Z]+/) || [''])[0];
      const roomNumber = (venue.match(/\d+$/) || [''])[0];
      if (!building || !roomNumber) return { ...item, status: 'needs-map-confirmation' };

      // VTOP uses labels such as SJT315/PRP137 while STRIDE map graphs use
      // the building as metadata and often store the room node simply as
      // "315"/"137". Resolve by BOTH building and room number to avoid
      // accidentally selecting a same-numbered room in another building.
      const result = await pool.query(
        `SELECT id, name, building, floor FROM public.map_nodes
         WHERE UPPER(building) = $1
           AND (regexp_replace(UPPER(id), '[^A-Z0-9]', '', 'g') = $2
                OR regexp_replace(UPPER(name), '[^A-Z0-9]', '', 'g') = $2)
         ORDER BY id
         LIMIT 2`,
        [building, roomNumber]
      );
      const exact = result.rows[0];
      if (!exact) return { ...item, status: item.status === 'needs-review' ? item.status : 'needs-map-confirmation' };
      return { ...item, roomId: exact.id, roomName: exact.name || exact.id, building: exact.building, floor: exact.floor, status: 'verified' };
    } catch {
      return item;
    }
  }));
}

app.post('/api/schedule/import/paste', async (req, res) => {
  try {
    const { html = '', text = '', rows = [] } = req.body || {};
    let sourceRows = Array.isArray(rows) && rows.length ? rows : parseClipboardRows(html);
    if (!sourceRows.length && text) sourceRows = parsePlainText(text);
    const normalized = normalizeCourses(sourceRows);
    normalized.classes = await attachMapDestinations(normalized.classes);
    res.json({
      source: html ? 'vtop-html' : 'vtop-text',
      count: normalized.classes.length,
      classes: normalized.classes,
      warnings: normalized.warnings,
    });
  } catch (err) {
    console.error('VTOP import error:', err.message);
    res.status(400).json({ error: 'Could not parse the VTOP data.' });
  }
});

app.post('/api/schedule/import/image', async (req, res) => {
  const { mimeType = 'image/jpeg', data = '' } = req.body || {};
  if (!data) return res.status(400).json({ error: 'Image data is required.' });
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: 'Screenshot import needs GEMINI_API_KEY on the backend. VTOP paste import is available without it.' });
  }
  try {
    const prompt = `You are extracting a VIT VTOP timetable. Return ONLY JSON matching the schema.\nExtract each registered physical course from the screenshot. Ignore faculty names, class IDs, registration timestamps, attendance fields and other metadata.\nFor each course return courseCode, courseName, slots as an array of exact VIT slot tokens such as D1, TD1, L41, L42, and venue such as SJT315 or PRP137.\nKeep paired slots separate in the slots array. Online/NIL courses may be omitted. Do not invent slots or venues.`;
    const schema = { type:'OBJECT', properties:{ courses:{ type:'ARRAY', items:{ type:'OBJECT', properties:{ courseCode:{type:'STRING'}, courseName:{type:'STRING'}, slots:{type:'ARRAY',items:{type:'STRING'}}, venue:{type:'STRING'}}, required:['courseCode','courseName','slots','venue'] } } }, required:['courses'] };
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;
    const response = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ contents:[{parts:[{text:prompt},{inline_data:{mime_type:mimeType,data}}]}], generationConfig:{responseMimeType:'application/json',responseSchema:schema} }) });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload?.error?.message || 'Gemini request failed');
    const raw = payload?.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('') || '';
    const parsed = JSON.parse(raw);
    const normalized = normalizeCourses(parsed.courses || []);
    normalized.classes = await attachMapDestinations(normalized.classes);
    res.json({ source:'gemini-image', count:normalized.classes.length, classes:normalized.classes, warnings:normalized.warnings });
  } catch (err) {
    console.error('Screenshot import error:', err.message);
    res.status(502).json({ error: `Screenshot analysis failed: ${err.message}` });
  }
});

app.get('/api/schedule/:userId', requireSession, async (req,res) => {
  if (Number(req.params.userId) !== Number(req.session.uid)) return res.status(403).json({ error:'You can only access your own schedule.' });
  try {
    const result = await pool.query('SELECT payload FROM public.schedule_entries WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',[req.params.userId]);
    res.json(result.rows[0]?.payload?.classes || []);
  } catch (err) {
    console.error('Schedule fetch error:', err.message);
    res.status(500).json({ error:'Failed to load schedule.' });
  }
});

app.put('/api/schedule/:userId', requireSession, async (req,res) => {
  if (Number(req.params.userId) !== Number(req.session.uid)) return res.status(403).json({ error:'You can only modify your own schedule.' });
  const classes = Array.isArray(req.body?.classes) ? req.body.classes : null;
  if (!classes) return res.status(400).json({ error:'classes must be an array.' });
  try {
    await pool.query(
      `INSERT INTO public.schedule_entries (id,user_id,payload,updated_at) VALUES ($1,$2,$3,NOW())
       ON CONFLICT (id) DO UPDATE SET payload=EXCLUDED.payload, updated_at=NOW()`,
      [`user-${req.params.userId}`, Number(req.params.userId), JSON.stringify({version:1,classes})]
    );
    res.json({ message:'Schedule saved.', count:classes.length });
  } catch (err) {
    console.error('Schedule save error:', err.message);
    res.status(500).json({ error:'Failed to save schedule.' });
  }
});


// ==========================================
// STRIDE LIVE — CAMPUS DISRUPTIONS
// ==========================================

async function ensureLiveTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.live_incidents (
      id BIGSERIAL PRIMARY KEY,
      building TEXT NOT NULL,
      floor TEXT,
      node_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      reported_by INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '4 hours'),
      resolved_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS idx_live_incidents_active_building
      ON public.live_incidents(building, status, expires_at);
  `);
}

app.get('/api/live/incidents', async (req, res) => {
  const building = String(req.query.building || '').trim().toUpperCase();
  if (!building) return res.status(400).json({ error: 'building is required.' });
  try {
    const result = await pool.query(
      `SELECT id, building, floor, node_id AS "nodeId", type, title, details,
              created_at AS "createdAt", expires_at AS "expiresAt"
         FROM public.live_incidents
        WHERE building = $1 AND status = 'active' AND expires_at > NOW()
        ORDER BY created_at DESC
        LIMIT 100`,
      [building]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Live incidents fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch live campus reports.' });
  }
});

app.post('/api/live/incidents', requireSession, async (req, res) => {
  const { building, floor, nodeId, type, title, details } = req.body || {};
  const allowed = new Set(['blocked', 'entrance', 'elevator', 'construction', 'crowd']);
  if (!building || !nodeId || !allowed.has(type)) return res.status(400).json({ error: 'building, nodeId and a valid type are required.' });
  try {
    const result = await pool.query(
      `INSERT INTO public.live_incidents(building, floor, node_id, type, title, details, reported_by)
       VALUES($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, building, floor, node_id AS "nodeId", type, title, details,
                 created_at AS "createdAt", expires_at AS "expiresAt"`,
      [String(building).toUpperCase(), floor || null, String(nodeId), type, String(title || type).slice(0, 80), String(details || '').slice(0, 240), req.session.uid]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Live incident create error:', err.message);
    res.status(500).json({ error: 'Failed to publish live report.' });
  }
});

app.post('/api/live/incidents/:id/resolve', requireSession, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE public.live_incidents
          SET status='resolved', resolved_at=NOW()
        WHERE id=$1 AND (reported_by=$2 OR reported_by IS NULL)
        RETURNING id`,
      [req.params.id, req.session.uid]
    );
    if (!result.rows.length) return res.status(403).json({ error: 'Only the reporter can resolve this report.' });
    res.json({ message: 'Report resolved.' });
  } catch (err) {
    console.error('Live incident resolve error:', err.message);
    res.status(500).json({ error: 'Failed to resolve report.' });
  }
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

// 1. REGISTER A NEW USER
app.post('/api/auth/register', async (req, res) => {
    const { name, reg_no, password } = req.body;

    // Validate that all required fields are present
    if (!name || !reg_no || !password) {
        return res.status(400).json({ error: "All fields (name, reg_no, password) are required." });
    }
    if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    try {
        // Check if user already exists
        const userExists = await pool.query('SELECT * FROM public.users WHERE reg_no = $1', [reg_no.toUpperCase()]);
        if (userExists.rows.length > 0) {
            return res.status(400).json({ error: "Registration number already exists!" });
        }

        // Encrypt the password (salt rounds = 10)
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Save to database
        const newUser = await pool.query(
            'INSERT INTO public.users (name, reg_no, password) VALUES ($1, $2, $3) RETURNING id, name, reg_no',
            [name, reg_no.toUpperCase(), hashedPassword]
        );

        res.json({ message: "Registration successful!", user: newUser.rows[0], token: signSession(newUser.rows[0]), expiresAt: Date.now() + SESSION_TTL_MS });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server error during registration." });
    }
});

// 2. LOGIN AN EXISTING USER
app.post('/api/auth/login', async (req, res) => {
    const { reg_no, password } = req.body;

    // Validate that required fields are present
    if (!reg_no || !password) {
        return res.status(400).json({ error: "Registration number and password are required." });
    }

    try {
        // Find the user
        const result = await pool.query('SELECT * FROM public.users WHERE reg_no = $1', [reg_no.toUpperCase()]);
        if (result.rows.length === 0) {
            return res.status(400).json({ error: "User not found. Please register." });
        }

        const user = result.rows[0];

        // Check password
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ error: "Incorrect password." });
        }

        // Success! Send back user data (WITHOUT the password)
        const safeUser = { id: user.id, name: user.name, reg_no: user.reg_no };
        res.json({ message: "Login successful!", user: safeUser, token: signSession(safeUser), expiresAt: Date.now() + SESSION_TTL_MS });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server error during login." });
    }
});

// ==========================================
// 5. STARTING THE SERVER
// ==========================================

// We HARDCODE Port 5000 here so it never accidentally steals the Postgres port (5432)
const PORT = process.env.PORT || 5000; 

// Tell the server to turn on, listen at Port 5000, and print a message when ready
async function startServer() {
  try {
    await ensureScheduleTable();
    await ensureLiveTable();
  } catch (err) {
    console.error('Schedule table initialization failed:', err.message);
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`🚀 STRIDE API Server running on http://localhost:${PORT}`);
    console.log(`Try clicking here: http://localhost:${PORT}/api/buildings`);
  });
}

startServer();
