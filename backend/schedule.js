// STRIDE schedule intelligence: VIT slot resolution + import normalization.
const DAY_ORDER = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

// Source of truth for the VIT timetable image supplied for this semester.
// A slot can intentionally occur on more than one day (e.g. D1 + TD1).
const VIT_SLOT_MAP = {
  // VIT primary theory periods (the first token in a VTOP pair).
  A1:[{day:'Monday',start:'08:00',end:'08:50'}],
  F1:[{day:'Monday',start:'09:00',end:'09:50'}],
  D1:[{day:'Monday',start:'10:00',end:'10:50'}],
  TB1:[{day:'Monday',start:'11:00',end:'11:50'}],
  TG1:[{day:'Monday',start:'12:00',end:'12:50'}],
  B1:[{day:'Tuesday',start:'08:00',end:'08:50'}],
  G1:[{day:'Tuesday',start:'09:00',end:'09:50'}],
  E1:[{day:'Tuesday',start:'10:00',end:'10:50'}],
  TC1:[{day:'Tuesday',start:'11:00',end:'11:50'}],
  TAA1:[{day:'Tuesday',start:'12:00',end:'12:50'}],
  C1:[{day:'Wednesday',start:'08:00',end:'08:50'}],
  TE1:[{day:'Thursday',start:'11:00',end:'11:50'}],
  TA1:[{day:'Friday',start:'10:00',end:'10:50'}],
  TF1:[{day:'Friday',start:'11:00',end:'11:50'}],
  TD1:[{day:'Friday',start:'12:00',end:'12:50'}],
  A2:[{day:'Monday',start:'14:00',end:'14:50'}],
  F2:[{day:'Monday',start:'15:00',end:'15:50'}],
  D2:[{day:'Monday',start:'16:00',end:'16:50'}],
  TB2:[{day:'Monday',start:'17:00',end:'17:50'}],
  TG2:[{day:'Monday',start:'18:00',end:'18:50'}],
  B2:[{day:'Tuesday',start:'14:00',end:'14:50'}],
  G2:[{day:'Tuesday',start:'15:00',end:'15:50'}],
  E2:[{day:'Tuesday',start:'16:00',end:'16:50'}],
  TC2:[{day:'Tuesday',start:'17:00',end:'17:50'}],
  TAA2:[{day:'Tuesday',start:'18:00',end:'18:50'}],
  C2:[{day:'Wednesday',start:'14:00',end:'14:50'}],
  TD2:[{day:'Wednesday',start:'17:00',end:'17:50'}],
  TBB2:[{day:'Wednesday',start:'18:00',end:'18:50'}],
  TE2:[{day:'Thursday',start:'17:00',end:'17:50'}],
  TCC2:[{day:'Thursday',start:'18:00',end:'18:50'}],
  TA2:[{day:'Friday',start:'16:00',end:'16:50'}],
  TF2:[{day:'Friday',start:'17:00',end:'17:50'}],
  TDD2:[{day:'Friday',start:'18:00',end:'18:50'}],
};

// The VTOP notation `D1+TD1`, `B1+TB1`, etc. is a two-meeting
// combination: the first token is the primary period and the T-token is the
// second meeting. Do not expand a primary token into every visual occurrence
// of that label in the master grid.
const VIT_COMBINED_SECONDARY = new Set(['TA1','TB1','TC1','TD1','TE1','TF1','TG1','TAA1','TBB1','TCC1','TDD1','TA2','TB2','TC2','TD2','TE2','TF2','TG2','TAA2','TBB2','TCC2','TDD2']);

  // Labs are generated from the VIT grid: each code occupies one lab period.
  // Morning periods: 08:00-08:50, 08:51-09:40, 09:51-10:40,
  // 10:41-11:30, 11:40-12:30, 12:31-13:20.
  // Afternoon periods: 14:00-14:50, 14:51-15:40, 15:51-16:40,
  // 16:41-17:30, 17:40-18:30, 18:31-19:20.

const LAB_DAY_BY_BLOCK = {
  1:'Monday', 7:'Tuesday', 13:'Wednesday', 19:'Thursday', 25:'Friday',
  31:'Monday', 37:'Tuesday', 43:'Wednesday', 49:'Thursday', 55:'Friday',
  71:'Saturday', 77:'Saturday', 83:'Sunday', 89:'Sunday',
};
const LAB_MORNING = [['08:00','08:50'],['08:51','09:40'],['09:51','10:40'],['10:41','11:30'],['11:40','12:30'],['12:31','13:20']];
const LAB_AFTERNOON = [['14:00','14:50'],['14:51','15:40'],['15:51','16:40'],['16:41','17:30'],['17:40','18:30'],['18:31','19:20']];
const LAB_BLOCKS = [1,7,13,19,25,31,37,43,49,55,71,77,83,89];
for (const block of LAB_BLOCKS) {
  const day = LAB_DAY_BY_BLOCK[block];
  const periods = block >= 31 ? LAB_AFTERNOON : LAB_MORNING;
  // Saturday/Sunday have both morning and afternoon blocks, while the first
  // five weekdays use 1-30 for morning and 31-60 for afternoon.
  for (let i=0;i<6;i++) {
    const code = `L${block+i}`;
    if (VIT_SLOT_MAP[code]) continue;
    VIT_SLOT_MAP[code] = [{day,start:periods[i][0],end:periods[i][1]}];
  }
}
// Saturday/Sunday blocks 71-76 / 77-82 / 83-88 / 89-94 are morning/afternoon.
for (const [base,day] of [[71,'Saturday'],[77,'Saturday'],[83,'Sunday'],[89,'Sunday']]) {
  const periods = base >= 77 ? LAB_AFTERNOON : LAB_MORNING;
  for (let i=0;i<6;i++) VIT_SLOT_MAP[`L${base+i}`] = [{day,start:periods[i][0],end:periods[i][1]}];
}

function normalizeText(v='') { return String(v).replace(/\s+/g,' ').trim(); }
function cleanCourseCode(v='') { const m = String(v).toUpperCase().match(/\b[A-Z]{4,6}\d{3}[A-Z]?\b/); return m ? m[0] : ''; }
function cleanVenue(v='') { const m = String(v).toUpperCase().match(/\b([A-Z]{2,5}\d{2,4})\b/); return m ? m[1] : ''; }
function cleanSlots(v='') {
  return [...new Set(String(v).toUpperCase().match(/\b(?:(?:TAA|TBB|TCC|TDD|TA|TB|TC|TD|TE|TF|TG|[A-G]|L)\d{1,2})(?:\s*\+\s*(?:(?:TAA|TBB|TCC|TDD|TA|TB|TC|TD|TE|TF|TG|[A-G]|L)\d{1,2}))*\b/g)?.flatMap(x=>x.split('+').map(s=>s.trim())) || [])];
}

function timeToMinutes(v){const [h,m]=String(v).split(':').map(Number);return h*60+m;}

function resolveSlots(slots=[]) {
  const unresolved = [];
  const occurrences = [];
  const clean = slots.map(s => String(s).toUpperCase().replace(/\s/g,'')).filter(Boolean);
  for (const slot of clean) {
    const mapped = VIT_SLOT_MAP[slot];
    if (!mapped) unresolved.push(slot);
    else mapped.forEach(o => occurrences.push({ ...o, slot }));
  }
  const unique = new Map();
  for (const o of occurrences) unique.set(`${o.day}|${o.start}|${o.end}`, o);
  let values=[...unique.values()];
  if (clean.some(s=>/^L\d+$/.test(s))) {
    const byDay=new Map();
    for (const o of values) { if(!byDay.has(o.day)) byDay.set(o.day,[]); byDay.get(o.day).push(o); }
    const collapsed=[];
    for(const [day,arr] of byDay){
      arr.sort((a,b)=>timeToMinutes(a.start)-timeToMinutes(b.start));
      for(let i=0;i<arr.length;i++){
        const a=arr[i], b=arr[i+1];
        if(b && /^L\d+$/.test(a.slot) && /^L\d+$/.test(b.slot) && timeToMinutes(b.start)-timeToMinutes(a.start) <= 60){
          collapsed.push({...a,end:b.end,slot:`${a.slot}+${b.slot}`}); i++;
        } else collapsed.push(a);
      }
    }
    values=collapsed;
  }
  return { occurrences:values.sort((a,b)=>DAY_ORDER.indexOf(a.day)-DAY_ORDER.indexOf(b.day)||a.start.localeCompare(b.start)), unresolvedSlots:[...new Set(unresolved)] };
}

function rowToCourse(row={}) {
  const courseCode = cleanCourseCode(row.courseCode || row.course || row.text || '');
  const rawCourse = normalizeText(row.courseName || row.course || row.text || '');
  const courseName = normalizeText(rawCourse.replace(courseCode,'').replace(/^[\s–—-]+/,'').replace(/\(\s*(?:Theory|Lab)\s+Only\s*\)|\(\s*(?:Online Course|Soft Skill)\s*\)/gi,'').replace(/\s+/g,' ')) || courseCode;
  const slots = cleanSlots(row.slots || row.slotVenue || row.text || '');
  const venue = cleanVenue(row.venue || row.slotVenue || row.text || '');
  const type = row.type || (/lab only/i.test(rawCourse) ? 'Lab' : /online course/i.test(rawCourse) ? 'Online' : /soft skill/i.test(rawCourse) ? 'Soft Skill' : 'Theory');
  return { courseCode, courseName, slots, venue, type };
}

function normalizeCourses(courses=[]) {
  const out=[];
  const warnings=[];
  for (const raw of courses) {
    const c = rowToCourse(raw);
    if (!c.courseCode) continue;
    if (c.type === 'Online' || !c.slots.length || c.slots[0] === 'NIL') { warnings.push(`${c.courseCode}: no physical timetable slot`); continue; }
    const resolved=resolveSlots(c.slots);
    if (resolved.unresolvedSlots.length) warnings.push(`${c.courseCode}: unresolved slot ${resolved.unresolvedSlots.join(', ')}`);
    if (!c.venue) warnings.push(`${c.courseCode}: venue not detected`);
    for (const occ of resolved.occurrences) out.push({
      id: `${c.courseCode}-${occ.day}-${occ.start}`,
      subject: c.courseName,
      courseName: c.courseName,
      courseCode:c.courseCode,
      type:c.type,
      slot:c.slots.join('+'),
      day:occ.day,start:occ.start,end:occ.end,
      building:c.venue ? c.venue.replace(/\d+$/,'') : '',
      venue:c.venue || '', roomId:'', roomName:'',
      status: c.venue ? 'needs-map-confirmation' : 'needs-review',
      unresolvedSlots: resolved.unresolvedSlots,
    });
  }
  return {classes:out,warnings};
}

function parsePlainText(text='') {
  const lines = String(text).split(/\r?\n/).map(normalizeText).filter(Boolean);
  const rows=[];
  for (const line of lines) {
    const code = cleanCourseCode(line);
    if (!code) continue;

    // VTOP plain-text clipboard output normally keeps one registered course
    // per line. Parse that line in isolation so a NIL/NIL row can never steal
    // the slot/venue from the following course.
    const afterCode = line.slice(line.toUpperCase().indexOf(code) + code.length).trim();
    const slotMatch = afterCode.match(/\b(?:(?:TAA|TBB|TCC|TDD|TA|TB|TC|TD|TE|TF|TG|[A-G]|L)\d{1,2})(?:\s*\+\s*(?:(?:TAA|TBB|TCC|TDD|TA|TB|TC|TD|TE|TF|TG|[A-G]|L)\d{1,2}))*\b/i);
    const venueMatch = afterCode.match(/\b[A-Z]{2,5}\d{2,4}\b/i);
    const slot = slotMatch ? slotMatch[0] : '';
    const venue = venueMatch ? venueMatch[0] : '';

    let name = afterCode;
    if (slotMatch) name = name.slice(0, slotMatch.index);
    name = name.replace(/^[-–—,:\s]+/, '').replace(/[\s,|]+$/, '').trim();
    // Strip the VTOP type/category annotation from the display name.
    name = name.replace(/\s*\(\s*(?:Theory|Lab|Online Course|Soft Skill)\s+Only\s*\)\s*$/i, '').trim();

    rows.push({
      courseCode: code,
      courseName: name || code,
      slots: slot,
      venue,
      type: /\(\s*Lab\s+Only\s*\)/i.test(line) ? 'Lab' : /\(\s*Online Course\s*\)/i.test(line) ? 'Online' : /\(\s*Soft Skill\s*\)/i.test(line) ? 'Soft Skill' : 'Theory',
      text: line,
    });
  }
  return rows;
}

module.exports = { VIT_SLOT_MAP, normalizeCourses, parsePlainText, cleanCourseCode, cleanVenue, cleanSlots, resolveSlots };
