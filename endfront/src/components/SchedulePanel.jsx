import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronRight, Clock3, MapPin, Plus, Trash2, X, Navigation, ArrowRight, Upload } from 'lucide-react';
import ScheduleImport from './ScheduleImport';

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const STORAGE_PREFIX = 'stride_schedule_v1_';

const pad = (n) => String(n).padStart(2, '0');
const timeToMinutes = (value) => {
  if (!value) return 0;
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
};
const formatTime = (value) => {
  const [h, m] = value.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${pad(m)} ${suffix}`;
};
const todayName = (date = new Date()) => new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(date);

const SchedulePanel = ({ T, isOpen, currentUser, buildings = [], onClose, onNavigateToClass }) => {
  const storageKey = `${STORAGE_PREFIX}${currentUser?.reg_no || currentUser?.id || 'guest'}`;
  const [classes, setClasses] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [activeDay, setActiveDay] = useState(todayName());
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [roomLoading, setRoomLoading] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState({ subject: '', building: buildings[0] || '', roomId: '', day: todayName(), start: '09:00', end: '10:00' });
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  const getSessionToken = () => { try { return JSON.parse(localStorage.getItem('stride_session_v1') || '{}')?.token || ''; } catch { return ''; } };
  const authHeaders = () => { const token = getSessionToken(); return token ? { Authorization: `Bearer ${token}` } : {}; };

  // Keep current/next intelligence live. The previous implementation only
  // evaluated the clock when the component rendered, so a class could remain
  // marked CURRENT until a refresh.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled=false;
    const local=(()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'[]')}catch{return []}})();
    setClasses(local);
    if(currentUser?.id){
      fetch(`${API_BASE}/api/schedule/${currentUser.id}`, { headers: authHeaders() })
        .then(r=>r.ok?r.json():Promise.reject())
        .then(data=>{if(!cancelled && Array.isArray(data) && data.length){setClasses(data);localStorage.setItem(storageKey,JSON.stringify(data));}})
        .catch(()=>{});
    }
    return ()=>{cancelled=true};
  }, [storageKey,currentUser?.id]);

  useEffect(() => {
    if (!form.building && buildings[0]) {
      setForm(prev => ({ ...prev, building: buildings[0], roomId: '' }));
      return;
    }
    if (!form.building) { setRooms([]); return; }
    setRoomLoading(true);
    fetch(`${API_BASE}/api/search?q=&b=${encodeURIComponent(form.building)}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => setRooms(data.filter(n => n.id && n.name).slice(0, 250)))
      .catch(() => setRooms([]))
      .finally(() => setRoomLoading(false));
  }, [form.building]);

  const persist = async (next) => {
    setClasses(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
    if(currentUser?.id){
      setSyncing(true);
      setSyncError('');
      try{ const response = await fetch(`${API_BASE}/api/schedule/${currentUser.id}`,{method:'PUT',headers:{'Content-Type':'application/json',...authHeaders()},body:JSON.stringify({classes:next})});
        if (!response.ok) throw new Error('Schedule sync failed');
      }catch{ setSyncError('LOCAL ONLY · SERVER SYNC FAILED'); }
      finally{setSyncing(false)}
    }
  };

  const todayClasses = useMemo(() => classes
    .filter(c => c.day === activeDay)
    .sort((a,b) => timeToMinutes(a.start) - timeToMinutes(b.start)), [classes, activeDay]);

  const current = useMemo(() => {
    if (activeDay !== todayName(now)) return null;
    const mins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    return todayClasses.find(c => mins >= timeToMinutes(c.start) && mins < timeToMinutes(c.end)) || null;
  }, [todayClasses, activeDay, now]);

  const nextClass = useMemo(() => {
    if (activeDay !== todayName(now)) return todayClasses[0] || null;
    const mins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    return todayClasses.find(c => timeToMinutes(c.start) > mins) || null;
  }, [todayClasses, activeDay, now]);

  const displaySubject = (item) => item.courseName || item.subject || item.courseCode || 'Untitled class';

  const addClass = (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.building || !form.roomId || !form.start || !form.end || timeToMinutes(form.end) <= timeToMinutes(form.start)) return;
    const room = rooms.find(r => r.id === form.roomId);
    const item = { id: crypto.randomUUID(), ...form, roomName: room?.name || form.roomId };
    persist([...classes, item]);
    setActiveDay(form.day);
    setShowForm(false);
    setForm(prev => ({ ...prev, subject:'', roomId:'', start:'09:00', end:'10:00' }));
  };

  const removeClass = (id) => persist(classes.filter(c => c.id !== id));

  const handleImported = (imported) => {
    // An imported VTOP timetable is a replacement for the current academic
    // timetable, not an additive merge. This prevents stale demo/manual rows
    // from surviving a fresh import.
    const cleaned = imported.map(item => ({
      ...item,
      subject: item.courseName || item.subject || item.courseCode,
      id: item.id || crypto.randomUUID(),
    }));
    persist(cleaned);
    setShowImport(false);
    setActiveDay(todayName());
  };

  if (!isOpen) return null;

  return (
    <aside className="stride-schedule-panel" aria-label="My Schedule">
      <div className="schedule-head">
        <div>
          <div className="stride-mono" style={{fontSize:'.5rem', color:T.cyan, letterSpacing:'.14em'}}>PERSONAL ACADEMIC LAYER</div>
          <div className="stride-display" style={{fontSize:'1.05rem', fontWeight:800, letterSpacing:'.06em'}}>MY SCHEDULE</div>
        </div>
        <button className="schedule-icon-btn" onClick={onClose} aria-label="Close schedule"><X size={16}/></button>
      </div>

      <div className="schedule-scroll">
        <section className="schedule-next-card">
          <div className="schedule-kicker"><span className="status-dot"/> {current ? 'CURRENT CLASS' : 'NEXT CLASS'}</div>
          {current || nextClass ? (() => {
            const item = current || nextClass;
            return <>
              <div className="schedule-next-title">{displaySubject(item)}</div>
              <div className="schedule-next-meta"><MapPin size={13}/> {item.building} · {item.roomName || item.roomId}</div>
              <div className="schedule-next-time"><Clock3 size={13}/> {formatTime(item.start)} — {formatTime(item.end)}</div>
              <button className="schedule-primary" disabled={!item.roomId} onClick={() => onNavigateToClass(item)}><Navigation size={14}/> SHOW ON MAP <ArrowRight size={14}/></button>
            </>;
          })() : <>
            <div className="schedule-empty-title">No class scheduled.</div>
            <div className="schedule-empty-copy">Add your timetable and STRIDE will turn your next class into a map destination.</div>
          </>}
        </section>

        <div className="schedule-section-head">
          <span className="stride-label" style={{margin:0}}>WEEK</span>
          <div className="schedule-actions"><button className="schedule-add schedule-import-btn" onClick={() => setShowImport(true)}><Upload size={13}/> IMPORT VTOP</button><button className="schedule-add" onClick={() => setShowForm(v => !v)}><Plus size={13}/> ADD CLASS</button></div>
        </div>

        <div className="schedule-days">
          {DAYS.map(day => <button key={day} className={`schedule-day ${activeDay === day ? 'active' : ''}`} onClick={() => setActiveDay(day)}><span>{day.slice(0,3).toUpperCase()}</span><b>{classes.filter(c => c.day === day).length}</b></button>)}
        </div>

        {showForm && <form className="schedule-form" onSubmit={addClass}>
          <div className="schedule-form-title">ADD CLASS</div>
          <input value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} placeholder="Subject / course name" />
          <div className="schedule-form-grid">
            <select value={form.day} onChange={e=>setForm({...form,day:e.target.value})}>{DAYS.map(d=><option key={d}>{d}</option>)}</select>
            <select value={form.building} onChange={e=>setForm({...form,building:e.target.value,roomId:''})}><option value="">Building</option>{buildings.map(b=><option key={b} value={b}>{b}</option>)}</select>
          </div>
          <select value={form.roomId} onChange={e=>setForm({...form,roomId:e.target.value})} disabled={!form.building || roomLoading}>
            <option value="">{roomLoading ? 'Loading rooms…' : 'Room / destination'}</option>
            {rooms.map(r=><option key={r.id} value={r.id}>{r.name} · {r.id}</option>)}
          </select>
          <div className="schedule-form-grid"><input type="time" value={form.start} onChange={e=>setForm({...form,start:e.target.value})}/><input type="time" value={form.end} onChange={e=>setForm({...form,end:e.target.value})}/></div>
          <button className="schedule-primary" type="submit"><Plus size={14}/> SAVE CLASS</button>
        </form>}

        <section className="schedule-list">
          <div className="schedule-list-title">{syncing ? 'SYNCING · ' : syncError ? `${syncError} · ` : ''}{activeDay.toUpperCase()} · {todayClasses.length} {todayClasses.length === 1 ? 'CLASS' : 'CLASSES'}</div>
          {todayClasses.length === 0 ? <div className="schedule-list-empty">Nothing scheduled for {activeDay}.<br/><button onClick={()=>setShowForm(true)}>+ Add a class</button></div> : todayClasses.map(item => <article className={`schedule-item ${current?.id === item.id ? 'current' : ''}`} key={item.id}>
            <div className="schedule-item-time">{formatTime(item.start)}<span>{formatTime(item.end)}</span></div>
            <div className="schedule-item-main"><strong>{displaySubject(item)}</strong><span><MapPin size={11}/> {item.building} · {item.roomName || item.roomId}</span></div>
            <button className="schedule-route-btn" disabled={!item.roomId} onClick={()=>onNavigateToClass(item)} aria-label={`Show ${displaySubject(item)} on map`}><ChevronRight size={15}/></button>
            <button className="schedule-delete" onClick={()=>removeClass(item.id)} aria-label="Delete class"><Trash2 size={12}/></button>
          </article>)}
        </section>
      </div>
      {showImport && <ScheduleImport T={T} currentUser={currentUser} onClose={()=>setShowImport(false)} onImported={handleImported}/>}
    </aside>
  );
};

export default SchedulePanel;
