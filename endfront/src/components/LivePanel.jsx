import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Ban, Check, ChevronDown, CircleAlert, Construction, DoorClosed, ArrowUpDown, RefreshCw, Send, X, Zap } from 'lucide-react';
import axios from 'axios';

const TYPES = [
  { value: 'blocked', label: 'BLOCKED PATH', icon: Ban, description: 'Route around this location.' },
  { value: 'entrance', label: 'ENTRANCE CLOSED', icon: DoorClosed, description: 'Entry/exit unavailable.' },
  { value: 'elevator', label: 'ELEVATOR OUT', icon: ArrowUpDown, description: 'Avoid this vertical transition.' },
  { value: 'construction', label: 'CONSTRUCTION', icon: Construction, description: 'Temporary work or obstruction.' },
  { value: 'crowd', label: 'CROWD / CONGESTION', icon: Zap, description: 'Busy area; expect slower movement.' },
];

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const localKey = (building) => `stride_live_incidents_v1_${building || 'CAMPUS'}`;

const readLocal = (building) => {
  try {
    const data = JSON.parse(localStorage.getItem(localKey(building)) || '[]');
    return Array.isArray(data) ? data.filter(i => !i.expiresAt || Number(i.expiresAt) > Date.now()) : [];
  } catch { return []; }
};

const LivePanel = ({ T, isOpen, selectedBuilding, mapData, currentFloor, currentUser, onClose, onIncidentsChange }) => {
  const [incidents, setIncidents] = useState([]);
  const [type, setType] = useState('blocked');
  const [nodeId, setNodeId] = useState('');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');

  const visibleNodes = useMemo(() => (mapData?.nodes || []).filter(n => String(n.floor).trim() === String(currentFloor).trim()), [mapData, currentFloor]);

  const publish = (next) => {
    setIncidents(next);
    localStorage.setItem(localKey(selectedBuilding), JSON.stringify(next));
    onIncidentsChange?.(next);
  };

  const load = async () => {
    if (!selectedBuilding) return;
    try {
      const res = await axios.get(`${API_BASE}/api/live/incidents?building=${encodeURIComponent(selectedBuilding)}`);
      const remote = Array.isArray(res.data) ? res.data : [];
      const merged = [...remote, ...readLocal(selectedBuilding).filter(l => !remote.some(r => String(r.id) === String(l.id)))];
      publish(merged.filter(i => !i.expiresAt || new Date(i.expiresAt).getTime() > Date.now()));
    } catch {
      publish(readLocal(selectedBuilding));
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setStatus('');
    setNodeId('');
    setDetails('');
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [isOpen, selectedBuilding]);

  const submit = async (e) => {
    e.preventDefault();
    if (!selectedBuilding || !nodeId) { setStatus('Select a map location first.'); return; }
    const selected = visibleNodes.find(n => n.id === nodeId);
    const def = TYPES.find(t => t.value === type) || TYPES[0];
    const payload = {
      building: selectedBuilding,
      floor: selected?.floor ?? currentFloor,
      nodeId,
      type,
      title: def.label,
      details: details.trim().slice(0, 240),
    };
    setLoading(true); setStatus('');
    try {
      const token = JSON.parse(localStorage.getItem('stride_session_v1') || '{}')?.token;
      const res = await axios.post(`${API_BASE}/api/live/incidents`, payload, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const next = [res.data, ...incidents.filter(i => String(i.id) !== String(res.data.id))];
      publish(next); setDetails(''); setStatus('REPORT PUBLISHED');
    } catch {
      const localIncident = { ...payload, id: `local-${Date.now()}`, reporterName: currentUser?.name || 'Operator', createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(), localOnly: true };
      publish([localIncident, ...incidents]); setDetails(''); setStatus('LOCAL REPORT — SERVER UNAVAILABLE');
    } finally { setLoading(false); }
  };

  const resolve = async (incident) => {
    try {
      const token = JSON.parse(localStorage.getItem('stride_session_v1') || '{}')?.token;
      if (!incident.localOnly) await axios.post(`${API_BASE}/api/live/incidents/${incident.id}/resolve`, {}, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    } catch {}
    publish(incidents.filter(i => String(i.id) !== String(incident.id)));
  };

  if (!isOpen) return null;
  return (
    <aside className="stride-feature-panel" style={{ background: T.bg1, borderColor: T.border, color: T.text0 }}>
      <div className="stride-feature-head">
        <div><div className="stride-feature-kicker" style={{ color: T.cyan }}>STRIDE LIVE</div><h2>Campus pulse</h2><p>Temporary disruptions reported by people on campus.</p></div>
        <button className="stride-icon-btn" onClick={onClose} title="Close"><X size={16}/></button>
      </div>

      <div className="stride-live-status" style={{ borderColor: T.border }}><span className="stride-live-dot" style={{ background: T.green }} /> LIVE · {selectedBuilding || 'CAMPUS'} <button onClick={load} title="Refresh"><RefreshCw size={12}/></button></div>

      <div className="stride-feature-section">
        <div className="stride-feature-label">ACTIVE REPORTS</div>
        {incidents.length === 0 ? <div className="stride-feature-empty"><CircleAlert size={20}/><span>No active disruptions reported.</span></div> : incidents.map(i => {
          const Icon = TYPES.find(t => t.value === i.type)?.icon || AlertTriangle;
          return <div className="stride-live-item" key={i.id} style={{ borderColor: T.border }}>
            <div className="stride-live-icon" style={{ color: i.type === 'crowd' ? T.amber : T.red, borderColor: i.type === 'crowd' ? T.amber : T.red }}><Icon size={14}/></div>
            <div className="stride-live-copy"><strong>{i.title || 'CAMPUS ALERT'}</strong><span>{i.nodeId} · FL {i.floor}</span>{i.details && <small>{i.details}</small>}<em>{i.localOnly ? 'LOCAL' : 'LIVE'} · {new Date(i.createdAt || i.created_at || Date.now()).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</em></div>
            <button className="stride-resolve-btn" onClick={() => resolve(i)} title="Mark resolved"><Check size={13}/></button>
          </div>;
        })}
      </div>

      <form className="stride-feature-section stride-live-form" onSubmit={submit}>
        <div className="stride-feature-label">REPORT A DISRUPTION</div>
        <label>TYPE<select value={type} onChange={e => setType(e.target.value)}>{TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
        <label>MAP LOCATION<select value={nodeId} onChange={e => setNodeId(e.target.value)}><option value="">Select a node…</option>{visibleNodes.map(n => <option key={n.id} value={n.id}>{n.name || n.id} · {n.id}</option>)}</select></label>
        <label>DETAILS <span>(optional)</span><textarea value={details} maxLength={240} onChange={e => setDetails(e.target.value)} placeholder="e.g. corridor blocked by maintenance equipment" /></label>
        <button className="stride-feature-primary" type="submit" disabled={loading || !nodeId}><Send size={14}/> {loading ? 'PUBLISHING…' : 'PUBLISH LIVE REPORT'}</button>
        {status && <div className="stride-feature-feedback">{status}</div>}
      </form>
    </aside>
  );
};

export default LivePanel;
