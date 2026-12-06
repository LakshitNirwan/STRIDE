import { useState } from 'react';
import { Building2, PartyPopper, X, Search, CalendarDays } from 'lucide-react';
import { FEST_EVENTS } from '../constants/theme';

const FestSidebar = ({ T, isDarkMode, isOpen, buildings, onClose }) => {
  const [festSidebarBuilding,setFestSidebarBuilding]=useState('');
  const [festEventSearch,setFestEventSearch]=useState('');

  const events=Object.entries(FEST_EVENTS)
    .filter(([id])=>!festSidebarBuilding||id.split('_')[0].toUpperCase()===festSidebarBuilding.toUpperCase())
    .filter(([,ev])=>!festEventSearch||ev.title.toLowerCase().includes(festEventSearch.toLowerCase()))
    .sort(([a],[b])=>{
      const n=id=>{const m=id.match(/\d+/g);return m?parseInt(m[m.length-1]):0};
      return n(a)-n(b)
    });

  return (
    <>
      <aside
        className={`fest-floating-panel ${isOpen ? 'is-open' : ''}`}
        aria-hidden={!isOpen}
        style={{
          background:T.bg1,
          borderColor:T.border,
          boxShadow:'-18px 18px 50px rgba(0,0,0,.30), 0 0 0 1px rgba(255,255,255,.02)',
        }}
      >
        <div className="fest-panel-header" style={{ borderBottom:`1px solid ${T.border}`, background:T.bg1 }}>
          <div style={{display:'flex',alignItems:'center',gap:10}}>
            <div style={{width:32,height:32,display:'grid',placeItems:'center',background:T.cyanGlow,border:`1px solid ${T.cyan}`}}>
              <PartyPopper size={15} color={T.cyan}/>
            </div>
            <div>
              <div className="stride-mono" style={{fontSize:'.5rem',color:T.cyan,letterSpacing:'.14em'}}>EVENT LAYER</div>
              <div className="stride-display" style={{fontSize:'.9rem',fontWeight:700,letterSpacing:'.06em'}}>FEST / EVENTS</div>
            </div>
          </div>
          <button onClick={onClose} className="theme-toggle-btn" style={{width:34,height:34,color:T.text1,borderColor:T.border}} aria-label="Close fest events">
            <X size={15}/>
          </button>
        </div>

        <div className="fest-panel-content" style={{overflowY:'auto'}}>
          <div className="fest-panel-kicker stride-mono">
            <span style={{width:6,height:6,borderRadius:'50%',background:T.cyan,display:'inline-block'}} />
            LIVE EVENT INDEX
          </div>

          <div>
            <div className="stride-label">SELECT VENUE</div>
            <div style={{position:'relative'}}>
              <Building2 size={14} style={{position:'absolute',left:11,top:'50%',transform:'translateY(-50%)',color:festSidebarBuilding?T.cyan:T.text2,pointerEvents:'none'}}/>
              <select className="stride-control" style={{paddingLeft:32}} value={festSidebarBuilding} onChange={e=>{setFestSidebarBuilding(e.target.value);setFestEventSearch('')}}>
                <option value="">All Buildings</option>
                {buildings.map(b=><option key={b} value={b}>{b}</option>)}
              </select>
            </div>
          </div>

          <div>
            <div className="stride-label">SEARCH EVENTS</div>
            <div style={{position:'relative'}}>
              <Search size={14} style={{position:'absolute',left:11,top:'50%',transform:'translateY(-50%)',color:T.text2,pointerEvents:'none'}}/>
              <input className="stride-control" style={{paddingLeft:34}} placeholder="Type event name..." value={festEventSearch} onChange={e=>setFestEventSearch(e.target.value)}/>
            </div>
          </div>

          <div style={{display:'flex',alignItems:'center',gap:9}}>
            <div style={{flex:1,height:1,background:T.border}}/>
            <span className="stride-mono" style={{fontSize:'.54rem',color:T.cyan,whiteSpace:'nowrap'}}>{events.length} EVENTS</span>
            <div style={{flex:1,height:1,background:T.border}}/>
          </div>

          {events.length===0 ? (
            <div style={{display:'grid',placeItems:'center',padding:'36px 0',color:T.text2}}>
              <PartyPopper size={25}/>
              <span className="stride-mono" style={{fontSize:'.58rem',marginTop:10}}>{festEventSearch?'NO MATCHING EVENTS':'NO EVENTS REGISTERED'}</span>
            </div>
          ) : (
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              {events.map(([nodeId,ev])=>{
                const room=nodeId.split('_').pop();
                const building=nodeId.split('_')[0];
                return (
                  <div key={nodeId} className="fest-event-card" style={{borderColor:T.border,borderLeftColor:ev.color,background:T.bg0}}>
                    <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'flex-start'}}>
                      <div style={{fontWeight:700,fontSize:'.86rem',lineHeight:1.25}}>{ev.title}</div>
                      <CalendarDays size={13} color={ev.color} style={{flexShrink:0,marginTop:1}}/>
                    </div>
                    <div style={{display:'flex',justifyContent:'space-between',gap:8,marginTop:10}}>
                      <span className="stride-mono" style={{fontSize:'.52rem',color:ev.color}}>{building} · {room.toUpperCase()}</span>
                      <span className="stride-mono" style={{fontSize:'.52rem',color:T.text2}}>{ev.time}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="fest-panel-footer" style={{borderTop:`1px solid ${T.border}`}}>
          <span className="stride-mono" style={{fontSize:'.5rem',color:T.cyan}}>EVENT LAYER / ACTIVE</span>
          <span className="stride-mono" style={{fontSize:'.48rem',color:T.text2}}>ESC TO CLOSE</span>
        </div>
      </aside>
    </>
  );
};
export default FestSidebar;
