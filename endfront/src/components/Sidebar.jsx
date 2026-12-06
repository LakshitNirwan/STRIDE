import { User, LogOut, ChevronRight } from 'lucide-react';

const Sidebar = ({ T, isDarkMode, isOpen, currentUser, onLogout, onMenuClick }) => (
  <>
    <aside
      aria-hidden={!isOpen}
      className={`stride-sidebar ${isOpen ? 'is-open' : ''}`}
      style={{
        position: 'fixed',
        top: 'var(--stride-header-height)',
        left: 0,
        bottom: 0,
        width: isOpen ? 'min(300px, calc(100vw - 12px))' : '0px',
        background: T.bg1,
        borderRight: isOpen ? `1px solid ${T.border}` : 'none',
        transition: 'width .28s cubic-bezier(.22,.61,.36,1)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 40,
        boxShadow: isOpen ? '18px 0 50px rgba(0,0,0,.28)' : 'none',
      }}
    >
      <div style={{ minWidth: '0', height: 72, padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${T.border}` }}>
        <div>
          <div className="stride-mono" style={{ fontSize: '.52rem', color: T.cyan, letterSpacing: '.14em', marginBottom: 5 }}>OPERATOR PANEL</div>
          <div className="stride-display" style={{ fontWeight: 700, fontSize: '1rem', letterSpacing: '.08em' }}>NAVIGATION</div>
        </div>
      </div>

      <div style={{ padding: 18, flex: 1, minWidth: 0, overflowY: 'auto' }}>
        <div className="stride-label">OPERATOR</div>
        <div className="stride-card" style={{ display:'flex', alignItems:'center', gap:12, padding:12, marginBottom:24, boxShadow:'none' }}>
          <div style={{ width:36, height:36, display:'grid', placeItems:'center', background:T.cyanGlow, border:`1px solid ${T.cyan}` }}>
            <User size={17} color={T.cyan}/>
          </div>
          <div>
            <div style={{ fontWeight:700, fontSize:'.88rem', color:T.text0 }}>{currentUser.name}</div>
            <div className="stride-mono" style={{ color:T.text2, fontSize:'.62rem', marginTop:3 }}>{currentUser.reg_no}</div>
          </div>
        </div>

        <div className="stride-label">TOOLS</div>
        <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
          {['My Schedule',"STRIDE LIVE","STRIDE'S EYE",'Report Map Error'].map((item,i)=>(
            <div key={item} className="sidebar-menu-item" onClick={()=>onMenuClick(item)}>
              <span style={{fontWeight:600,fontSize:'.86rem'}}>
                <span className="stride-mono" style={{color:T.text2,fontSize:'.58rem',marginRight:8}}>0{i+1}</span>{item}
              </span>
              <ChevronRight size={14}/>
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding:'16px 18px', minWidth:0, borderTop:`1px solid ${T.border}` }}>
        <button onClick={onLogout} className="stride-btn" style={{width:'100%',color:T.red,borderColor:T.red,background:T.redGlow}}>
          <LogOut size={15}/> EXIT SESSION
        </button>
      </div>
    </aside>
  </>
);

export default Sidebar;
