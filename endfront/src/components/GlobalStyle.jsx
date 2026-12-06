import { useEffect } from 'react';

const GlobalStyle = ({ T, isDark }) => {
  useEffect(() => {
    const styleId = 'stride-global-styles';
    document.getElementById(styleId)?.remove();
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap');
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
      html, body, #root { min-height: 100%; }
      body { background:${T.bg0}; color:${T.text0}; font-family:'DM Sans',sans-serif; transition:background .25s,color .25s; }
      button, input, select { font:inherit; }
      button { -webkit-tap-highlight-color:transparent; }
      ::selection { background:${T.cyan}; color:${isDark ? '#11110f' : '#f7f3ea'}; }
      .stride-root { min-height:100vh; background-color:${T.bg0}; background-image:linear-gradient(${T.gridLine} 1px,transparent 1px),linear-gradient(90deg,${T.gridLine} 1px,transparent 1px); background-size:32px 32px; }
      .stride-card { background:${T.bg1}; border:1px solid ${T.border}; border-radius:0; position:relative; transition:border-color .2s,background .2s,box-shadow .2s; box-shadow:4px 4px 0 ${isDark ? 'rgba(0,0,0,.22)' : 'rgba(60,52,42,.10)'}; }
      .stride-card::before { content:''; position:absolute; inset:0; pointer-events:none; border:0; }
      .stride-card::after { content:''; position:absolute; top:-1px; left:-1px; width:13px; height:13px; border-top:2px solid ${T.cyan}; border-left:2px solid ${T.cyan}; pointer-events:none; }
      .corner-br { position:absolute; bottom:-1px; right:-1px; width:13px; height:13px; border-bottom:2px solid ${T.borderGlow}; border-right:2px solid ${T.borderGlow}; pointer-events:none; }
      .stride-label { font-family:'DM Mono',monospace; font-size:.61rem; letter-spacing:.12em; text-transform:uppercase; color:${T.text2}; margin-bottom:8px; display:flex; align-items:center; gap:7px; }
      .stride-label::before { content:'+'; color:${T.cyan}; font-weight:500; }
      .stride-control { width:100%; padding:11px 12px 11px 38px; background:${T.bg0}; border:1px solid ${T.border}; border-radius:0; color:${T.text0}; font-family:'DM Sans',sans-serif; font-size:.9rem; font-weight:600; outline:none; transition:border-color .18s,box-shadow .18s,background .18s; appearance:none; -webkit-appearance:none; }
      .stride-control::placeholder { color:${T.text2}; font-weight:500; }
      .stride-control:focus,.stride-control.active { border-color:${T.cyan}; box-shadow:3px 3px 0 ${T.cyanGlow}; }
      .stride-control:disabled { opacity:.45; cursor:not-allowed; }
      .floor-tab { padding:7px 12px; border-radius:0; font-family:'DM Mono',monospace; font-size:.68rem; letter-spacing:.06em; cursor:pointer; border:1px solid transparent; transition:all .16s; background:transparent; color:${T.text2}; }
      .floor-tab:hover { color:${T.text0}; border-color:${T.borderGlow}; }
      .floor-tab.active { background:${T.cyan}; color:${isDark ? '#11110f' : '#f7f3ea'}; border-color:${T.cyan}; box-shadow:3px 3px 0 ${T.border}; }
      .search-row { padding:11px 16px; border-bottom:1px solid ${T.border}; cursor:pointer; display:flex; justify-content:space-between; align-items:center; transition:background .12s; }
      .search-row:hover,.search-row.kbd-focused { background:${T.bg2}; }
      .stride-btn { background:${T.cyan}; border:1px solid ${T.cyan}; color:${isDark ? '#11110f' : '#f7f3ea'}; font-family:'DM Mono',monospace; padding:10px; border-radius:0; cursor:pointer; transition:all .16s; text-transform:uppercase; letter-spacing:.07em; font-weight:500; display:flex; align-items:center; justify-content:center; gap:8px; font-size:.72rem; box-shadow:3px 3px 0 ${T.border}; }
      .stride-btn:hover { transform:translate(-1px,-1px); box-shadow:5px 5px 0 ${T.border}; }
      .empty-state { display:flex; height:100%; align-items:center; justify-content:center; flex-direction:column; gap:16px; color:${T.text2}; }
      .status-bar { font-family:'DM Mono',monospace; font-size:.62rem; letter-spacing:.05em; color:${T.text2}; padding:9px 16px; border-top:1px solid ${T.border}; display:flex; justify-content:space-between; align-items:center; background:${T.bg1}; }
      .status-dot { width:7px; height:7px; border-radius:50%; background:${T.cyan}; display:inline-block; margin-right:8px; }
      .stride-dropdown::-webkit-scrollbar { width:5px; } .stride-dropdown::-webkit-scrollbar-track { background:${T.bg0}; } .stride-dropdown::-webkit-scrollbar-thumb { background:${T.borderGlow}; }
      .sidebar-menu-item { display:flex; justify-content:space-between; align-items:center; padding:11px 12px; border-radius:0; border:1px solid ${T.border}; cursor:pointer; color:${T.text1}; background:${T.bg0}; transition:all .16s; }
      .sidebar-menu-item:hover { border-color:${T.cyan}; background:${T.cyanGlow2}; color:${T.cyan}; transform:translateX(2px); }
      .map-node-interactive { cursor:crosshair; transition:all .15s; }
      .map-node-interactive:hover circle { fill:${T.cyan} !important; filter:none; }
      .zoom-btn { background:${T.bg1}; border:1px solid ${T.border}; color:${T.text1}; width:34px; height:34px; display:flex; align-items:center; justify-content:center; border-radius:0; cursor:pointer; transition:all .15s; box-shadow:2px 2px 0 ${T.border}; }
      .zoom-btn:hover { background:${T.cyan}; color:${isDark ? '#11110f' : '#f7f3ea'}; border-color:${T.cyan}; transform:translate(-1px,-1px); }
      .theme-toggle-btn { background:${T.bg1}; border:1px solid ${T.border}; cursor:pointer; padding:8px; border-radius:0; color:${T.text1}; display:flex; align-items:center; justify-content:center; transition:all .15s; }
      .theme-toggle-btn:hover { color:${T.cyan}; border-color:${T.cyan}; }
      select option { background:${T.bg1}; color:${T.text0}; }
      .stride-display { font-family:'Space Grotesk',sans-serif; }
      .stride-mono { font-family:'DM Mono',monospace; }
      @keyframes scan { 0%,100% { transform:scaleX(.15); opacity:.15; } 50% { transform:scaleX(1); opacity:.7; } }
      @keyframes pulse-ring { 0% { transform:scale(.8); opacity:.45; } 100% { transform:scale(1.8); opacity:0; } }
      @keyframes blink { 0%,100%{opacity:1} 50%{opacity:.35} }
      @keyframes dash { to { stroke-dashoffset:-20; } }
      @keyframes spin { 100%{transform:rotate(360deg)} }
      @keyframes pulseOpacity { 0%,100%{opacity:.5} 50%{opacity:1} }
      @keyframes festGlow { 0%,100%{filter:none} 50%{filter:none} }
      .fest-floating-panel { position:fixed; top:calc(var(--stride-header-height) + 12px); right:20px; bottom:20px; width:min(370px,calc(100vw - 40px)); display:flex; flex-direction:column; z-index:45; border:1px solid; transform:translateX(calc(100% + 28px)); opacity:0; pointer-events:none; transition:transform .30s cubic-bezier(.22,.61,.36,1),opacity .20s ease; }
      .fest-floating-panel.is-open { transform:translateX(0); opacity:1; pointer-events:auto; }
      .fest-panel-header { min-height:72px; padding:14px 16px; display:flex; align-items:center; justify-content:space-between; }
      .fest-panel-content { flex:1; min-height:0; padding:16px; display:flex; flex-direction:column; gap:16px; }
      .fest-panel-kicker { display:flex; align-items:center; gap:7px; color:${T.text2}; font-size:.5rem; letter-spacing:.12em; }
      .fest-event-card { padding:12px; border:1px solid; border-left-width:3px; transition:transform .16s,border-color .16s,background .16s; }
      .fest-event-card:hover { transform:translateX(-2px); border-color:${T.cyan}; }
      .fest-panel-footer { min-height:40px; padding:10px 16px; display:flex; justify-content:space-between; align-items:center; }
      
      @media (max-width:900px){ .status-bar > span:last-child{gap:10px!important;flex-wrap:wrap;justify-content:flex-end} }
      @media (max-width:720px){ .stride-root{background-size:24px 24px}.status-bar{font-size:.56rem}.status-bar > span:last-child span:nth-child(1),.status-bar > span:last-child span:nth-child(2){display:none} }
      :root { --stride-header-height: 73px; }
      html, body, #root { width:100%; min-width:0; }
      body { overflow:hidden; }
      .stride-topnav { flex:0 0 auto; }
      .stride-content { min-width:0; }
      .stride-sidebar { max-width:calc(100vw - 12px); }
      .stride-auth-page { min-height:100dvh; display:grid; place-items:center; padding:clamp(14px,3vw,32px); position:relative; overflow:auto; }
      .stride-auth-shell { width:min(960px,100%); display:grid; grid-template-columns:minmax(0,1.08fr) minmax(340px,.92fr); border:1px solid ${T.border}; background:${T.bg1}; box-shadow:8px 8px 0 ${T.border}; }
      .stride-auth-intro { min-width:0; padding:clamp(34px,5vw,58px); border-right:1px solid ${T.border}; position:relative; overflow:hidden; }
      .stride-auth-watermark { font-family:'DM Mono',monospace; color:${T.cyan}; font-size:.58rem; letter-spacing:.13em; margin-bottom:clamp(24px,4vw,40px); }
      .stride-brand-lockup { display:flex; align-items:center; gap:11px; margin-bottom:16px; }
      .stride-brand-mark { width:42px; height:42px; display:grid; place-items:center; background:${T.cyan}; color:${isDark ? '#11110f' : '#f7f3ea'}; flex:0 0 auto; }
      .stride-brand-lockup span { font-size:1.35rem; font-weight:700; letter-spacing:.08em; }
      .stride-auth-kicker { display:flex; align-items:center; gap:8px; color:${T.text2}; font-size:.55rem; letter-spacing:.12em; margin-bottom:18px; }
      .stride-auth-kicker span { width:24px; height:1px; background:${T.cyan}; }
      .stride-auth-title { font-size:clamp(2.5rem,5.8vw,5rem); line-height:.88; letter-spacing:-.065em; margin:0; max-width:620px; }
      .stride-auth-title span { color:${T.cyan}; }
      .stride-auth-copy { margin-top:20px; color:${T.text1}; max-width:500px; line-height:1.65; font-size:.92rem; }
      .stride-auth-stats { display:flex; flex-wrap:wrap; gap:8px; margin-top:30px; }
      .stride-auth-stats span { border:1px solid ${T.border}; padding:7px 9px; color:${T.text2}; font-size:.5rem; letter-spacing:.08em; }
      .stride-auth-compass { position:absolute; right:30px; bottom:30px; width:90px; height:90px; border:1px solid ${T.border}; display:grid; place-items:center; color:${T.cyan}; opacity:.75; }
      .stride-auth-compass:before,.stride-auth-compass:after { content:''; position:absolute; background:${T.border}; }
      .stride-auth-compass:before { width:1px; height:70px; }
      .stride-auth-compass:after { width:70px; height:1px; }
      .stride-auth-compass span { position:absolute; font: .43rem 'DM Mono',monospace; color:${T.text2}; }
      .stride-auth-compass span:first-of-type { top:7px; left:7px; }.stride-auth-compass span:last-of-type { right:7px; bottom:7px; }
      .stride-auth-form-panel { min-width:0; display:flex; align-items:center; }
      .stride-auth-form-inner { width:100%; padding:clamp(30px,5vw,52px) clamp(24px,4vw,44px); }
      .stride-auth-overline { color:${T.text2}; font-size:.57rem; letter-spacing:.1em; margin-bottom:9px; }
      .stride-auth-form-inner h2 { font-size:clamp(1.8rem,3vw,2.25rem); margin:0 0 8px; }
      .stride-auth-form-inner > p { color:${T.text2}; font-size:.82rem; line-height:1.5; margin-bottom:24px; }
      .stride-auth-error { background:${T.redGlow}; border:1px solid ${T.red}; color:${T.red}; padding:11px 12px; margin-bottom:16px; font-size:.78rem; line-height:1.4; }
      .stride-auth-form { display:flex; flex-direction:column; gap:14px; }
      .stride-auth-field { display:block; }
      .stride-auth-field > span { display:block; color:${T.text2}; font-size:.5rem; letter-spacing:.11em; margin-bottom:6px; }
      .stride-auth-field > div { position:relative; }
      .stride-auth-field > div > svg,.stride-auth-field > div > b { position:absolute; left:12px; top:50%; transform:translateY(-50%); color:${T.text2}; font-size:.58rem; }
      .stride-auth-field input { width:100%; height:44px; padding:0 12px 0 38px; border:1px solid ${T.border}; background:${T.bg0}; color:${T.text0}; outline:none; font:600 .88rem 'DM Sans',sans-serif; }
      .stride-auth-field input:focus { border-color:${T.cyan}; box-shadow:3px 3px 0 ${T.cyanGlow}; }
      .stride-auth-submit { width:100%; min-height:44px; margin-top:3px; }
      .stride-auth-switch { margin-top:22px; padding-top:17px; border-top:1px solid ${T.border}; color:${T.text2}; font-size:.78rem; }
      .stride-auth-switch button { border:0; background:none; color:${T.cyan}; font:700 .78rem 'DM Sans',sans-serif; cursor:pointer; padding:0; }
      .stride-auth-theme { position:absolute; top:16px; right:16px; z-index:2; }

      @media (max-width: 900px) {
        :root { --stride-header-height: 65px; }
        .stride-auth-shell { grid-template-columns:1fr; max-width:620px; }
        .stride-auth-intro { border-right:0; border-bottom:1px solid ${T.border}; padding:32px; }
        .stride-auth-form-panel { align-items:stretch; }
        .stride-auth-compass { display:none; }
        .dashboard-header-grid { grid-template-columns:1fr !important; }
        .dashboard-header-grid > div:last-child { display:none !important; }
      }
      @media (max-width: 720px) {
        .stride-root { background-size:24px 24px; }
        .stride-topnav { padding:8px 10px !important; }
        .stride-topnav > div:first-child { gap:8px !important; min-width:0; }
        .stride-topnav .theme-toggle-btn { width:34px !important; height:34px !important; flex:0 0 auto; }
        .stride-topnav .stride-display { font-size:.9rem !important; }
        .stride-topnav-status { display:none; }
        .stride-operator { display:none !important; }
        .stride-content { padding:18px 10px !important; }
        .dashboard-header { margin-bottom:16px !important; padding-top:4px !important; }
        .dashboard-header h1 { font-size:clamp(2.35rem,13vw,3.5rem) !important; line-height:.9 !important; }
        .dashboard-header p { font-size:.78rem !important; line-height:1.5 !important; margin-top:10px !important; }
        .search-card { grid-template-columns:minmax(0,1fr) 42px !important; position:relative; }
        .search-card > div { border-right:0 !important; border-bottom:1px solid ${T.border}; padding:13px 14px !important; }
        .search-card > .building-picker, .search-card > .search-origin-cell { grid-column:1 / -1; }
        .search-card > .search-destination-cell { grid-column:1; grid-row:auto; border-bottom:0 !important; padding-right:0 !important; }
        .search-card > .search-find-cell { position:static; grid-column:2; grid-row:auto; z-index:6; padding:13px 10px 13px 0 !important; border:0 !important; width:auto; height:auto; display:flex; align-items:center; justify-content:center; pointer-events:auto; }
        .search-find-cell > button { width:36px; height:36px; padding:0 !important; pointer-events:auto; }
        .search-destination-cell .stride-control { padding-right:42px !important; }
        .search-shell .stride-card { box-shadow:3px 3px 0 ${T.border}; }
        .stride-control { font-size:.82rem; min-height:42px; }
        .map-toolbar { padding:10px 12px !important; align-items:flex-start !important; gap:10px; flex-wrap:wrap; }
        .map-toolbar-title { flex:1 1 130px; min-width:0; }
        .map-toolbar-controls { width:100%; overflow-x:auto; gap:8px !important; padding-bottom:2px; scrollbar-width:none; }
        .map-toolbar-controls::-webkit-scrollbar { display:none; }
        .map-viewport { height:clamp(430px,62dvh,620px) !important; }
        .map-toolbar-controls .map-fest-toggle { width:34px !important; min-width:34px !important; height:30px !important; padding:4px !important; justify-content:center !important; gap:0 !important; }
        .map-toolbar-controls .map-fest-toggle .fest-mode-label { display:none !important; }
        .route-legend { left:10px !important; right:auto !important; top:10px !important; min-width:0 !important; width:auto !important; padding:8px 10px !important; }
        .route-legend > div:not(:first-child) { gap:6px !important; }
        .route-legend svg { width:24px !important; }
        .route-legend div[style*='fontSize'] { font-size:.68rem !important; }
        .status-bar { padding:8px 10px !important; align-items:flex-start !important; gap:8px; }
        .status-bar > span:last-child { gap:5px !important; flex-wrap:wrap; }
        .status-bar button { margin-left:0 !important; }
        .stride-sidebar > div { min-width:0 !important; }
        .stride-sidebar.is-open { width:min(88vw,300px) !important; }
        .stride-sidebar .sidebar-menu-item { min-height:44px; }
        .fest-floating-panel { top:calc(var(--stride-header-height) + 8px); right:8px; bottom:8px; width:min(88vw,360px); }
        .fest-panel-header { min-height:60px; padding:10px 12px; }
        .fest-panel-content { padding:12px; gap:12px; }
        .fest-event-card { padding:10px; }
        .fest-event-card > div:first-child > div:first-child { font-size:.78rem !important; }
        .stride-auth-page { place-items:start center; padding:56px 12px 18px; }
        .stride-auth-shell { width:100%; box-shadow:5px 5px 0 ${T.border}; }
        .stride-auth-intro { padding:25px 20px 22px; }
        .stride-auth-watermark { margin-bottom:22px; font-size:.5rem; }
        .stride-brand-mark { width:36px; height:36px; }
        .stride-brand-lockup span { font-size:1.05rem; }
        .stride-auth-kicker { font-size:.48rem; margin-bottom:14px; }
        .stride-auth-title { font-size:clamp(2.3rem,13vw,3.35rem); }
        .stride-auth-copy { font-size:.78rem; margin-top:14px; line-height:1.55; }
        .stride-auth-stats { margin-top:18px; }
        .stride-auth-stats span { font-size:.45rem; padding:6px 7px; }
        .stride-auth-form-inner { padding:24px 20px 26px; }
        .stride-auth-form-inner h2 { font-size:1.65rem; }
        .stride-auth-form-inner > p { font-size:.75rem; margin-bottom:18px; }
        .stride-auth-field input { height:46px; }
        .stride-auth-theme { top:10px; right:10px; }
      }
      @media (max-width: 380px) {
        .stride-topnav .stride-mono { font-size:.45rem !important; }
        .stride-topnav .stride-display { font-size:.82rem !important; }
        .stride-content { padding-left:8px !important; padding-right:8px !important; }
        .map-viewport { height:58dvh !important; min-height:390px; }
        .stride-auth-title { font-size:2.2rem; }
      }
      /* ─────────────────────────────────────────────────────────────────────
         AUTH / ACCESS — two-card editorial composition
         The intro is the first card; the access card deliberately arrives later
         and settles in front of it. This is a composition change, not a resize.
      ───────────────────────────────────────────────────────────────────── */
      .stride-auth-page { overflow:auto; }
      .stride-auth-stage {
        position:relative;
        width:min(1040px, calc(100vw - 40px));
        min-height:650px;
        margin:auto;
        isolation:isolate;
      }
      .stride-auth-card {
        position:absolute;
        background:${T.bg1};
        border:1px solid ${T.border};
        box-shadow:8px 8px 0 ${isDark ? 'rgba(0,0,0,.24)' : 'rgba(60,52,42,.12)'};
      }
      .stride-auth-intro-card {
        left:0;
        top:0;
        width:66%;
        min-height:590px;
        padding:clamp(34px,5vw,58px);
        overflow:hidden;
        z-index:1;
        animation:strideAuthIntro 1s cubic-bezier(.22,.61,.36,1) both;
      }
      .stride-auth-intro-card::after {
        content:'';
        position:absolute;
        width:190px;
        height:190px;
        right:-75px;
        top:-75px;
        border:1px solid ${T.border};
        transform:rotate(45deg);
        pointer-events:none;
      }
      .stride-auth-form-card {
        right:0;
        bottom:0;
        width:48%;
        min-height:475px;
        z-index:3;
        opacity:0;
        animation:strideAuthForm 1s .95s cubic-bezier(.22,.61,.36,1) forwards;
      }
      .stride-auth-form-inner { padding:42px 42px 38px; }
      .stride-auth-card-index { color:${T.cyan}; font-size:.5rem; letter-spacing:.16em; margin-bottom:28px; }
      .stride-auth-form-inner h2 { font-size:clamp(2rem,3vw,2.7rem); letter-spacing:-.045em; }
      .stride-auth-form-inner > p { max-width:320px; }
      .stride-auth-switch { margin-top:24px; }
      @keyframes strideAuthIntro {
        0% { opacity:0; transform:translate3d(-24px,-18px,0) scale(.985); }
        100% { opacity:1; transform:translate3d(0,0,0) scale(1); }
      }
      @keyframes strideAuthForm {
        0% { opacity:0; transform:translate3d(48px,38px,0) scale(.97); }
        70% { opacity:1; transform:translate3d(-8px,-7px,0) scale(1.005); }
        100% { opacity:1; transform:translate3d(0,0,0) scale(1); }
      }

      /* ─────────────────────────────────────────────────────────────────────
         BUILDING PICKER — same visual language as room search dropdowns
      ───────────────────────────────────────────────────────────────────── */
      .building-picker { position:relative; }
      .building-picker-trigger {
        display:flex;
        align-items:center;
        gap:10px;
        text-align:left;
        cursor:pointer;
        position:relative;
        padding-left:38px;
        padding-right:38px;
      }
      .building-picker-trigger > svg { position:absolute; left:12px; color:${T.cyan}; pointer-events:none; }
      .building-picker-trigger > span:not(.building-picker-chevron) {
        min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
      }
      .building-picker-chevron { position:absolute; right:12px; color:${T.cyanDim}; }
      .building-picker-menu {
        position:absolute;
        top:calc(100% + 6px);
        left:0;
        right:0;
        z-index:70;
        background:${T.bg1};
        border:1px solid ${T.cyan};
        box-shadow:5px 5px 0 ${T.border};
        max-height:min(310px, 52vh);
        overflow-y:auto;
        overflow-x:hidden;
      }
      .building-picker-caption {
        padding:9px 14px;
        color:${T.cyanDim};
        border-bottom:1px solid ${T.border};
        font-size:.56rem;
        letter-spacing:.16em;
      }
      .building-option {
        width:100%;
        min-height:43px;
        padding:10px 13px;
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        border:0;
        border-bottom:1px solid ${T.border};
        background:transparent;
        color:${T.text1};
        text-align:left;
        cursor:pointer;
      }
      .building-option:hover,.building-option.selected { background:${T.cyanGlow2}; color:${T.text0}; }
      .building-option > span:first-child { font:600 .82rem 'DM Sans',sans-serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .building-option-code { flex:0 0 auto; font:.5rem 'DM Mono',monospace; color:${T.text2}; letter-spacing:.08em; }
      .building-option.selected .building-option-code { color:${T.cyan}; }

      /* Search results stay compact and never force a phone wider than its viewport. */
      .search-row { min-width:0; }
      .search-row > div:first-child { min-width:0; overflow:hidden; }
      .search-row > div:first-child > div:first-child { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }

      @media (max-width: 900px) {
        .stride-auth-stage { width:min(720px, calc(100vw - 28px)); min-height:760px; }
        .stride-auth-intro-card { width:76%; min-height:570px; padding:38px; }
        .stride-auth-form-card { width:54%; min-height:470px; }
      }
      @media (max-width: 720px) {
        .stride-auth-page { place-items:center; padding:24px 12px; }
        .stride-auth-stage {
          width:100%;
          min-height:760px;
          max-width:560px;
        }
        .stride-auth-intro-card {
          left:0;
          top:0;
          width:calc(100% - 18px);
          min-height:390px;
          padding:28px 22px 34px;
        }
        .stride-auth-form-card {
          right:0;
          top:285px;
          bottom:auto;
          width:calc(100% - 18px);
          min-height:420px;
        }
        .stride-auth-form-inner { padding:30px 22px 28px; }
        .stride-auth-card-index { margin-bottom:18px; }
        .stride-auth-watermark { margin-bottom:20px; }
        .stride-auth-title { font-size:clamp(2.65rem,13vw,4rem); max-width:430px; }
        .stride-auth-copy { max-width:420px; }
        .stride-auth-stats { margin-top:18px; }
        .stride-auth-form-inner h2 { font-size:2rem; }
        .stride-auth-form-inner > p { margin-bottom:20px; }
        .stride-auth-field input { height:46px; }
        .building-field { min-width:0; }
        .building-picker-menu { left:0; right:0; max-height:250px; }
        .building-option { min-height:40px; padding:9px 12px; }
        .stride-control { min-width:0; }
        .search-row { padding:9px 11px; gap:8px; }
        .search-row > div:last-child { padding:4px 7px !important; font-size:.55rem !important; }
      }
      @media (max-width: 420px) {
        .stride-auth-page { padding:16px 8px; }
        .stride-auth-stage { min-height:720px; }
        .stride-auth-intro-card { width:calc(100% - 10px); min-height:350px; padding:23px 17px 28px; }
        .stride-auth-form-card { width:calc(100% - 10px); top:265px; min-height:405px; }
        .stride-auth-form-inner { padding:26px 17px 24px; }
        .stride-auth-watermark { font-size:.46rem; }
        .stride-brand-mark { width:34px; height:34px; }
        .stride-brand-lockup span { font-size:1rem; }
        .stride-auth-title { font-size:clamp(2.35rem,12.5vw,3.1rem); }
        .stride-auth-copy { font-size:.73rem; line-height:1.5; }
        .stride-auth-stats span { padding:5px 6px; font-size:.42rem; }
        .stride-auth-form-inner h2 { font-size:1.8rem; }
        .stride-auth-form-inner > p { font-size:.72rem; }
        .stride-auth-switch { font-size:.7rem; }
      }
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after { scroll-behavior:auto !important; animation-duration:.001ms !important; transition-duration:.001ms !important; }
      }
    `;
    document.head.appendChild(style);
    return () => document.getElementById(styleId)?.remove();
  }, [T, isDark]);
  return null;
};

export default GlobalStyle;
