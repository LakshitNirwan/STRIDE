import { ArrowDownRight, MapPin } from 'lucide-react';

const DashboardHeader = ({ T }) => (
  <header className="dashboard-header" style={{ marginBottom:26, position:'relative', padding:'12px 0 4px' }}>
    <div style={{ position:'absolute',right:0,top:0,width:120,height:1,background:T.cyan,transformOrigin:'right',animation:'scan 5s ease-in-out infinite' }} />
    <div className="dashboard-header-grid" style={{ display:'grid',gridTemplateColumns:'minmax(0,1fr) auto',alignItems:'end',gap:24 }}>
      <div>
        <div className="stride-mono" style={{ display:'flex',alignItems:'center',gap:8,color:T.cyan,fontSize:'.62rem',letterSpacing:'.12em',marginBottom:10 }}>
          <span style={{ display:'inline-block',width:24,height:1,background:T.cyan }}/> LIVE CAMPUS MAP / 01
        </div>
        <h1 className="stride-display" style={{ fontSize:'clamp(2.4rem,6vw,4.8rem)',fontWeight:700,letterSpacing:'-.055em',lineHeight:.88,margin:0,color:T.text0 }}>
          Find your <span style={{ color:T.cyan }}>way.</span>
        </h1>
        <p style={{ marginTop:14,maxWidth:590,color:T.text1,fontSize:'.92rem',lineHeight:1.55 }}>
          Search a block, choose two points, and let STRIDE turn the campus blueprint into a route you can actually follow.
        </p>
      </div>
      <div className="dashboard-header-locator" style={{ width:118,height:118,border:`1px solid ${T.border}`,position:'relative',display:'grid',placeItems:'center',background:T.bg1 }}>
        <div style={{ position:'absolute',inset:12,border:`1px solid ${T.border}` }}/>
        <div style={{ position:'absolute',width:1,height:90,background:T.border }}/>
        <div style={{ position:'absolute',height:1,width:90,background:T.border }}/>
        <MapPin size={22} color={T.cyan}/>
        <span className="stride-mono" style={{ position:'absolute',left:8,top:7,fontSize:'.48rem',color:T.text2 }}>13°N</span>
        <span className="stride-mono" style={{ position:'absolute',right:8,bottom:7,fontSize:'.48rem',color:T.text2 }}>80°E</span>
        <ArrowDownRight size={12} color={T.cyan} style={{ position:'absolute',right:7,top:7 }}/>
      </div>
    </div>
    <div style={{ marginTop:22,height:1,background:T.border,position:'relative' }}>
      <div style={{ position:'absolute',left:0,top:-1,width:64,height:2,background:T.cyan }}/>
    </div>
  </header>
);
export default DashboardHeader;
