import { MapPin, Menu, X, Sun, Moon, CircleUserRound } from 'lucide-react';

const TopNav = ({ T, isDarkMode, setIsDarkMode, isSidebarOpen, setIsSidebarOpen, currentUser }) => (
  <div className="stride-topnav" style={{
    backgroundColor: T.bg1,
    padding: '10px 18px', minHeight: 'var(--stride-header-height)',
    borderBottom: `1px solid ${T.border}`,
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    position: 'sticky', top: 0, zIndex: 30,
  }}>
    <div style={{ display:'flex', alignItems:'center', gap:14 }}>
      <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="theme-toggle-btn" style={{ width:38,height:38 }} aria-label="Toggle menu">
        {isSidebarOpen ? <X size={18}/> : <Menu size={18}/>} 
      </button>
      <div style={{ display:'flex', alignItems:'center', gap:9 }}>
        <div style={{ width:34,height:34,background:T.cyan,color:isDarkMode?'#11110f':'#f7f3ea',display:'grid',placeItems:'center' }}>
          <MapPin size={18}/>
        </div>
        <div>
          <div className="stride-display" style={{ fontWeight:700,fontSize:'1.05rem',letterSpacing:'.08em',lineHeight:1 }}>STRIDE</div>
          <div className="stride-mono" style={{ color:T.text2,fontSize:'.55rem',letterSpacing:'.08em',marginTop:3 }}>CAMPUS WAYFINDING SYSTEM</div>
        </div>
      </div>
      <div style={{ width:1,height:28,background:T.border,marginLeft:3 }} />
      <div className="stride-topnav-status stride-mono" style={{ fontSize:'.62rem',color:T.text2,letterSpacing:'.04em' }}>
        <span style={{ color:T.green }}>● ONLINE</span><span style={{ margin:'0 7px',color:T.border }}>·</span>{currentUser.name.split(' ')[0].toUpperCase()}
      </div>
    </div>
    <div style={{ display:'flex',alignItems:'center',gap:10 }}>
      <div className="stride-operator stride-mono" style={{ display:'flex',alignItems:'center',gap:6,fontSize:'.58rem',color:T.text2 }}><CircleUserRound size={14}/> OPERATOR</div>
      <button className="theme-toggle-btn" onClick={() => setIsDarkMode(!isDarkMode)} title={isDarkMode?'Switch to Light Mode':'Switch to Dark Mode'}>
        {isDarkMode ? <Sun size={16}/> : <Moon size={16}/>} 
      </button>
    </div>
  </div>
);
export default TopNav;
