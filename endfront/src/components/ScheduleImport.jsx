import { useRef, useState } from 'react';
import { ClipboardPaste, Upload, Sparkles, CheckCircle2, AlertTriangle, X, Save, RotateCcw } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const statusLabel = (status) => ({verified:'VERIFIED','needs-map-confirmation':'MAP CHECK','needs-review':'REVIEW'}[status] || 'REVIEW');

export default function ScheduleImport({ T, currentUser, onClose, onImported }) {
  const [mode,setMode]=useState('paste');
  const [html,setHtml]=useState('');
  const [text,setText]=useState('');
  const [file,setFile]=useState(null);
  const [result,setResult]=useState(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const inputRef=useRef(null);

  const handlePaste=(e)=>{
    const h=e.clipboardData?.getData('text/html') || '';
    const t=e.clipboardData?.getData('text/plain') || '';
    if(h) setHtml(h);
    if(t) setText(t);
  };

  const analyzePaste=async()=>{
    setLoading(true); setError(''); setResult(null);
    try{
      const r=await fetch(`${API_BASE}/api/schedule/import/paste`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({html,text})});
      const data=await r.json(); if(!r.ok) throw new Error(data.error||'Import failed');
      if(!data.classes?.length) throw new Error('No timetable classes were detected. Paste the VTOP course table, not the timetable grid.');
      setResult(data);
    }catch(e){setError(e.message)} finally{setLoading(false)}
  };

  const analyzeImage=async()=>{
    if(!file) return;
    setLoading(true); setError(''); setResult(null);
    try{
      const dataUrl=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});
      const base64=String(dataUrl).split(',')[1];
      const r=await fetch(`${API_BASE}/api/schedule/import/image`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mimeType:file.type,data:base64})});
      const data=await r.json(); if(!r.ok) throw new Error(data.error||'Screenshot import failed');
      setResult(data);
    }catch(e){setError(e.message)} finally{setLoading(false)}
  };

  const updateClass=(idx,key,value)=>setResult(r=>({...r,classes:r.classes.map((c,i)=>i===idx?{...c,[key]:value}:c)}));
  const removeClass=(idx)=>setResult(r=>({...r,classes:r.classes.filter((_,i)=>i!==idx)}));

  const save=()=>{ if(result?.classes?.length) onImported(result.classes); };

  return <div className="schedule-import-layer">
    <div className="schedule-import-modal">
      <header className="schedule-import-head">
        <div><div className="stride-mono schedule-import-eyebrow"><Sparkles size={11}/> SCHEDULE INTELLIGENCE</div><h2>SMART SCHEDULE IMPORT</h2><p>Bring your VTOP timetable into STRIDE. AI extracts; STRIDE validates.</p></div>
        <button className="schedule-icon-btn" onClick={onClose}><X size={16}/></button>
      </header>

      {!result && <>
        <div className="schedule-import-tabs">
          <button className={mode==='paste'?'active':''} onClick={()=>setMode('paste')}><ClipboardPaste size={14}/> PASTE FROM VTOP <span>RECOMMENDED</span></button>
          <button className={mode==='image'?'active':''} onClick={()=>setMode('image')}><Upload size={14}/> SCREENSHOT / PDF</button>
        </div>
        {mode==='paste' ? <div className="schedule-import-body">
          <div className="schedule-import-callout"><b>1.</b> Open VTOP → Time Table → select the course table → copy it. <b>2.</b> Paste below. STRIDE keeps only course, slot and venue data.</div>
          <textarea autoFocus onPaste={handlePaste} value={text} onChange={e=>{setText(e.target.value); if(!e.nativeEvent?.inputType?.includes('insertFromPaste')) setHtml('')}} placeholder="Paste your VTOP timetable here…" />
          <div className="schedule-import-meta">{text ? `${text.length.toLocaleString()} characters captured` : 'Waiting for VTOP data'}{html && ' · HTML table detected'}</div>
          <button className="schedule-primary" disabled={!text||loading} onClick={analyzePaste}><Sparkles size={14}/>{loading?'ANALYZING VTOP…':'ANALYZE VTOP DATA'}</button>
        </div> : <div className="schedule-import-body">
          <div className="schedule-drop" onClick={()=>inputRef.current?.click()}><Upload size={22}/><strong>{file?file.name:'Drop VTOP screenshot / PDF here'}</strong><span>PNG, JPG or PDF · screenshot import uses Gemini</span><input ref={inputRef} type="file" accept="image/png,image/jpeg,application/pdf" onChange={e=>setFile(e.target.files?.[0]||null)} hidden/></div>
          <button className="schedule-primary" disabled={!file||loading} onClick={analyzeImage}><Sparkles size={14}/>{loading?'READING TIMETABLE…':'ANALYZE SCREENSHOT'}</button>
        </div>}
        {error && <div className="schedule-import-error"><AlertTriangle size={14}/>{error}</div>}
      </>}

      {result && <div className="schedule-review">
        <div className="schedule-review-summary"><div><span className="schedule-review-count">{result.classes.length}</span><div><b>CLASS OCCURRENCES READY</b><small>Review before saving to My Schedule.</small></div></div><button onClick={()=>setResult(null)}><RotateCcw size={13}/> RE-IMPORT</button></div>
        {result.warnings?.length>0 && <div className="schedule-warning"><AlertTriangle size={14}/><div><b>{result.warnings.length} validation warning{result.warnings.length>1?'s':''}</b><span>{result.warnings.join(' · ')}</span></div></div>}
        <div className="schedule-review-list">
          {result.classes.map((c,i)=><article key={c.id||i} className={`schedule-review-item ${c.status}`}>
            <div className="schedule-review-main"><div className="schedule-review-title"><strong>{c.courseCode}</strong><input value={c.courseName || c.subject || c.courseCode} onChange={e=>{updateClass(i,'subject',e.target.value);updateClass(i,'courseName',e.target.value)}}/></div><div className="schedule-review-fields"><span>{c.day}</span><span>{c.start}–{c.end}</span><span>{c.slot}</span><span>{c.building||'—'} {c.roomName||c.venue||'—'}</span></div></div>
            <div className="schedule-review-status">{c.status==='verified'?<CheckCircle2 size={14}/>:<AlertTriangle size={14}/>} {statusLabel(c.status)}</div>
            <button onClick={()=>removeClass(i)} className="schedule-review-remove"><X size={13}/></button>
          </article>)}
        </div>
        <button className="schedule-primary" onClick={save}><Save size={14}/> SAVE {result.classes.length} CLASSES TO MY SCHEDULE</button>
      </div>}
    </div>
  </div>
}
