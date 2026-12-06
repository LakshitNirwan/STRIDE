import { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';

// ── Constants & theme 
import { DARK, LIGHT } from './constants/theme';

// ── Global CSS injector 
import GlobalStyle from './components/GlobalStyle';

// ── Page-level screens 
import BootScreen    from './components/BootScreen';
import LoginScreen   from './components/LoginScreen';

// ── Layout / shell 
import TopNav        from './components/TopNav';
import Sidebar       from './components/Sidebar';
import FestSidebar   from './components/FestSidebar';
import SchedulePanel from './components/SchedulePanel';
import LivePanel from './components/LivePanel';
import EyePanel from './components/EyePanel';
import DashboardHeader from './components/DashboardHeader';

// ── Feature components 
import SearchBar     from './components/SearchBar';
import MapCanvas     from './components/MapCanvas';

// ── Custom hooks 
import usePathfinder from './hooks/usePathfinder';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// 
function App() {
  // ── Theme 
  const [isDarkMode, setIsDarkMode] = useState(true);
  const T = isDarkMode ? DARK : LIGHT;

  // ── Boot sequence 
  const [isBooting, setIsBooting] = useState(true);
  const [bootText, setBootText]   = useState('ESTABLISHING SECURE HANDSHAKE...');

  useEffect(() => {
    const texts = [
      'ESTABLISHING SECURE HANDSHAKE...',
      'DECRYPTING SPATIAL DATA...',
      'LOADING STRIDE BLUEPRINTS...',
      'CALIBRATING ROUTING ENGINE...',
      'ACCESS GRANTED.',
    ];
    let i = 0;
    const interval = setInterval(() => { i++; if (i < texts.length) setBootText(texts[i]); }, 450);
    setTimeout(() => setIsBooting(false), 2400);
    return () => clearInterval(interval);
  }, []);

  // ── Auth 
  const [currentUser, setCurrentUser] = useState(null);
  const [authHydrated, setAuthHydrated] = useState(false);
  const SESSION_KEY = 'stride_session_v1';
  const UI_STATE_KEY = 'stride_ui_state_v1';
  const getSessionToken = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || '{}')?.token || ''; } catch { return ''; } };
  const authHeaders = () => { const token = getSessionToken(); return token ? { Authorization: `Bearer ${token}` } : {}; };
  const [pendingScheduleTarget, setPendingScheduleTarget] = useState(null);
  const [scheduleJourney, setScheduleJourney] = useState({ active: false, panelOpen: false, pairs: [], index: -1, status: 'idle', message: '' });
  const [scheduleClock, setScheduleClock] = useState(() => new Date());

  // Keep selectedBuilding initialized before any effect/callback can reference it.
  const [selectedBuilding, setSelectedBuilding] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const session = JSON.parse(raw);
        if (session?.user && Number(session.expiresAt) > Date.now()) {
          setCurrentUser(session.user);
        } else {
          localStorage.removeItem(SESSION_KEY);
        }
      }
    } catch {
      localStorage.removeItem(SESSION_KEY);
    } finally {
      setAuthHydrated(true);
    }
  }, []);

  const handleLogin = async (isLoginMode, authForm) => {
    const endpoint = isLoginMode ? '/api/auth/login' : '/api/auth/register';
    try {
      const res = await axios.post(`${API_BASE}${endpoint}`, authForm);
      const user = res.data.user;
      setCurrentUser(user);
      localStorage.setItem(SESSION_KEY, JSON.stringify({ user, token: res.data.token, expiresAt: Number(res.data.expiresAt) || (Date.now() + 10 * 60 * 1000) }));
      // A refresh within the 10-minute session window restores the same right-side context.
      const savedUI = localStorage.getItem(`${UI_STATE_KEY}_${user.id}`);
      if (savedUI) {
        try {
          const ui = JSON.parse(savedUI);
          if (ui.selectedBuilding) setSelectedBuilding(ui.selectedBuilding);
        } catch {}
      }
    } catch (err) {
      throw new Error(err.response?.data?.error || 'Error');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem(SESSION_KEY);
  };

  useEffect(() => { const timer = setInterval(() => setScheduleClock(new Date()), 1000); return () => clearInterval(timer); }, []);

  useEffect(() => {
    if (!currentUser || !selectedBuilding) return;
    let cancelled = false;
    const loadLive = async () => {
      try {
        const res = await axios.get(`${API_BASE}/api/live/incidents?building=${encodeURIComponent(selectedBuilding)}`);
        if (!cancelled && Array.isArray(res.data)) setLiveIncidents(res.data);
      } catch {
        if (!cancelled) {
          try {
            const local = JSON.parse(localStorage.getItem(`stride_live_incidents_v1_${selectedBuilding}`) || '[]');
            setLiveIncidents(Array.isArray(local) ? local.filter(i => !i.expiresAt || Number(i.expiresAt) > Date.now()) : []);
          } catch { setLiveIncidents([]); }
        }
      }
    };
    loadLive();
    const timer = setInterval(loadLive, 30000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [currentUser?.id, selectedBuilding]);

  const readScheduleClasses = () => {
    if (!currentUser) return [];
    const keys = [`stride_schedule_v1_${currentUser.reg_no || currentUser.id || 'guest'}`];
    for (const key of keys) { try { const data = JSON.parse(localStorage.getItem(key) || '[]'); if (Array.isArray(data) && data.length) return data; } catch {} }
    return [];
  };

  const getTodayJourneyPairs = () => {
    const day = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(scheduleClock);
    const minutes = scheduleClock.getHours() * 60 + scheduleClock.getMinutes() + scheduleClock.getSeconds() / 60;
    const toMin = v => { const [h,m] = String(v || '').split(':').map(Number); return h * 60 + m; };
    const classes = readScheduleClasses().filter(c => c.day === day && c.roomId && c.building).sort((a,b) => toMin(a.start) - toMin(b.start));
    const pairs = [];
    for (let i = 0; i < classes.length - 1; i++) pairs.push({ from: classes[i], to: classes[i+1], index: i });
    let activeIndex = -1;
    for (let i = 0; i < pairs.length; i++) {
      const fromEnd = toMin(pairs[i].from.end), toStart = toMin(pairs[i].to.start);
      if (minutes >= toMin(pairs[i].from.start) && minutes < fromEnd) { activeIndex = i; break; }
      if (minutes >= fromEnd && minutes < toStart && toStart - minutes <= 10) { activeIndex = i; break; }
    }
    return { classes, pairs, activeIndex, day, minutes };
  };

  const applyJourneyPair = (pair, index, openPanel = true) => {
    if (!pair) return;
    if (pair.from.building !== pair.to.building) {
      setScheduleJourney(prev => ({ ...prev, active: true, panelOpen: openPanel, pairs: prev.pairs, index, status: 'cross-building', message: `${pair.from.building} → ${pair.to.building}: campus transfer path is not available in the current building graph.` }));
      return;
    }
    setSelectedBuilding(pair.from.building);
    setPendingScheduleTarget({ building: pair.from.building, floor: pair.from.floor });
    setRouteStartId(pair.from.roomId);
    setRouteEndId(pair.to.roomId);
    setSearchQueries({ start: pair.from.roomId, end: pair.to.roomId });
    setActiveInput(null);
    setSearchResults([]);
    setScheduleJourney(prev => ({ ...prev, active: true, panelOpen: openPanel, index, status: 'routing', message: '' }));
  };

  const handleWheresMyClass = () => {
    const data = getTodayJourneyPairs();
    if (!data.classes.length) { setScheduleJourney({ active: true, panelOpen: true, pairs: [], index: -1, status: 'empty', message: 'NO CLASSES FOR TODAY' }); return; }
    if (data.activeIndex < 0) {
      const next = data.classes.find(c => data.minutes < (String(c.start).split(':')[0]*60 + Number(String(c.start).split(':')[1])));
      setScheduleJourney({ active: true, panelOpen: true, pairs: data.pairs, index: -1, status: next ? 'upcoming' : 'complete', message: next ? `NEXT CLASS · ${next.courseName || next.subject || next.courseCode}` : 'ALL CLASSES COMPLETE FOR TODAY' });
      return;
    }
    setScheduleJourney({ active: true, panelOpen: true, pairs: data.pairs, index: data.activeIndex, status: 'routing', message: '' });
    applyJourneyPair(data.pairs[data.activeIndex], data.activeIndex, true);
  };

  const handleSurfJourney = (direction) => {
    const data = getTodayJourneyPairs();
    if (!data.pairs.length) return;
    const currentIndex = scheduleJourney.index >= 0 ? scheduleJourney.index : Math.max(0, data.activeIndex);
    const requestedIndex = currentIndex + direction;
    // Never close the Surf panel when a boundary is reached. The user must
    // explicitly dismiss it; at the final pair they can always press BACK.
    if (requestedIndex < 0 || requestedIndex >= data.pairs.length) {
      setScheduleJourney(prev => ({
        ...prev,
        pairs: data.pairs,
        index: Math.max(0, Math.min(data.pairs.length - 1, currentIndex)),
        active: true,
        panelOpen: true,
      }));
      return;
    }
    setScheduleJourney(prev => ({ ...prev, pairs: data.pairs, index: requestedIndex, active: true, panelOpen: true }));
    applyJourneyPair(data.pairs[requestedIndex], requestedIndex, true);
  };

  useEffect(() => {
    // While Surf is open, the user controls the journey index. The live clock
    // must not snap the panel back to the current timetable transition.
    if (!scheduleJourney.active || scheduleJourney.index < 0 || scheduleJourney.panelOpen) return;
    const data = getTodayJourneyPairs();
    if (data.activeIndex >= 0 && data.activeIndex !== scheduleJourney.index) {
      setScheduleJourney(prev => ({ ...prev, pairs: data.pairs, index: data.activeIndex, status: 'routing', message: '' }));
      applyJourneyPair(data.pairs[data.activeIndex], data.activeIndex, false);
    }
  }, [scheduleClock, scheduleJourney.panelOpen]);

  const closeJourneyPanel = () => setScheduleJourney(prev => ({ ...prev, panelOpen: false }));

  // ── Layout state 
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isFestSidebarOpen, setIsFestSidebarOpen] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isLiveOpen, setIsLiveOpen] = useState(false);
  const [isEyeOpen, setIsEyeOpen] = useState(false);
  const [liveIncidents, setLiveIncidents] = useState([]);

  const closeFeaturePanels = () => {
    setIsScheduleOpen(false);
    setIsFestSidebarOpen(false);
    setIsLiveOpen(false);
    setIsEyeOpen(false);
  };
  const openFestPanel = (open = true) => {
    setIsFestSidebarOpen(open);
    if (open) { setIsScheduleOpen(false); setIsLiveOpen(false); setIsEyeOpen(false); }
  };
  const openSchedulePanel = (open = true) => {
    setIsScheduleOpen(open);
    if (open) { setIsFestSidebarOpen(false); setIsLiveOpen(false); setIsEyeOpen(false); setIsEventMode(false); }
  };
  const openLivePanel = (open = true) => {
    setIsLiveOpen(open);
    if (open) { setIsScheduleOpen(false); setIsFestSidebarOpen(false); setIsEyeOpen(false); setIsEventMode(false); }
  };
  const openEyePanel = (open = true) => {
    setIsEyeOpen(open);
    if (open) { setIsScheduleOpen(false); setIsFestSidebarOpen(false); setIsLiveOpen(false); setIsEventMode(false); }
  };

  useEffect(() => {
    if (!currentUser?.id) return;
    try {
      const raw = localStorage.getItem(`${UI_STATE_KEY}_${currentUser.id}`);
      if (!raw) return;
      const ui = JSON.parse(raw);
      if (ui.selectedBuilding) setSelectedBuilding(ui.selectedBuilding);
      if (ui.currentFloor) setCurrentFloor(ui.currentFloor);
      if (ui.rightPanel === 'schedule') openSchedulePanel(true);
      if (ui.rightPanel === 'fest') { setIsFestSidebarOpen(true); setIsScheduleOpen(false); setIsLiveOpen(false); setIsEyeOpen(false); setIsEventMode(true); }
      if (ui.rightPanel === 'live') openLivePanel(true);
      if (ui.rightPanel === 'eye') openEyePanel(true);
      if (ui.isSidebarOpen) setIsSidebarOpen(true);
    } catch {}
  }, [currentUser?.id]);

  // ── Map / building data 
  const [buildings, setBuildings]         = useState([]);
  const [mapData, setMapData]             = useState(null);
  const [currentFloor, setCurrentFloor]   = useState('');
  const [isEventMode, setIsEventMode]     = useState(false);
  useEffect(() => {
    if (!currentUser?.id) return;
    const payload = {
      selectedBuilding,
      currentFloor,
      rightPanel: isScheduleOpen ? 'schedule' : isFestSidebarOpen ? 'fest' : isLiveOpen ? 'live' : isEyeOpen ? 'eye' : null,
      isSidebarOpen,
      isEventMode,
      savedAt: Date.now(),
    };
    localStorage.setItem(`${UI_STATE_KEY}_${currentUser.id}`, JSON.stringify(payload));
  }, [currentUser?.id, selectedBuilding, currentFloor, isScheduleOpen, isFestSidebarOpen, isLiveOpen, isEyeOpen, isSidebarOpen, isEventMode]);



  // ── Route selection 
  const [routeStartId, setRouteStartId] = useState(null);
  const [routeEndId,   setRouteEndId]   = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [copiedLink, setCopiedLink]     = useState(false);

  // ── Shared "Find Location" feature ──────────────────────────────────────
  // Independent of routeStartId/routeEndId — this is a single shared point
  // someone sent you (via a copied link or a pasted code), not a route.
  const [pinnedNodeId, setPinnedNodeId]         = useState(null);
  const [pendingPinRequest, setPendingPinRequest] = useState(null); // { nodeId } awaiting mapData for a building switch
  const [findLocationValue, setFindLocationValue] = useState('');
  const [findLocationStatus, setFindLocationStatus] = useState('idle'); // 'idle' | 'error' | 'success'
  const [findLocationMessage, setFindLocationMessage] = useState('');
  const [copiedLocationLink, setCopiedLocationLink] = useState(false);

  // ── Search / keyboard nav 
  const [activeInput, setActiveInput]         = useState('end');
  const [searchQueries, setSearchQueries]     = useState({ start: '', end: '' });
  const [searchResults, setSearchResults]     = useState([]);
  const [focusedResultIndex, setFocusedResultIndex] = useState(-1);
  const startSectionRef = useRef(null);
  const endSectionRef   = useRef(null);
  const focusedRowRef   = useRef(null);
  const searchRequestRef = useRef(null);

  // ── STRIDE LIVE routing constraints ─────────────────────────────────────
  // Only reports that represent a physical closure are fed into Dijkstra.
  // Crowd/congestion reports remain informational and do not falsify the graph.
  const blockedNodeIds = useMemo(() => new Set(
    liveIncidents
      .filter(i => ['blocked', 'entrance', 'elevator', 'construction'].includes(i.type) && i.nodeId)
      .map(i => i.nodeId)
  ), [liveIncidents]);

  // ── Pathfinding (Dijkstra + floor transitions) 
  const { calculatedPath, setCalculatedPath, floorTransitions } = usePathfinder(
    mapData, routeStartId, routeEndId, setCurrentFloor, blockedNodeIds
  );

  // Effects

  // On mount: load buildings + read share-link params
  useEffect(() => {
    axios.get(`${API_BASE}/api/buildings`)
      .then(res => setBuildings(res.data))
      .catch(err => console.error('Backend Unreachable.', err));

    const params = new URLSearchParams(window.location.search);
    const b = params.get('b');
    const s = params.get('start');
    const e = params.get('end');
    const loc = params.get('loc');
    setSelectedBuilding(b || 'CAMPUS');
    if (s) setRouteStartId(s);
    if (e) setRouteEndId(e);
    // A shared-location link always carries its own 'b', which the line
    // above already switches to — once that building's graph loads, the
    // pendingPinRequest effect below resolves and drops the pin.
    if (loc) setPendingPinRequest({ nodeId: loc, building: b || 'CAMPUS' });
    if (b || s || e || loc) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  // Close search dropdown when clicking outside both search sections
  useEffect(() => {
    const handle = (e) => {
      const outside =
        (!startSectionRef.current || !startSectionRef.current.contains(e.target)) &&
        (!endSectionRef.current   || !endSectionRef.current.contains(e.target));
      if (outside) { setSearchResults([]); setFocusedResultIndex(-1); }
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  // Load graph when building changes
  useEffect(() => {
    const controller = new AbortController();
    setMapData(null);
    if (!selectedBuilding) { setCurrentFloor(''); return () => controller.abort(); }
    axios.get(`${API_BASE}/api/graph/${selectedBuilding}`, { signal: controller.signal })
      .then(res => {
        setMapData(res.data);
        if (routeStartId) {
          const sNode = res.data.nodes.find(n => n.id === routeStartId);
          if (sNode) setSearchQueries(prev => ({ ...prev, start: sNode.id }));
        }
        if (routeEndId) {
          const eNode = res.data.nodes.find(n => n.id === routeEndId);
          if (eNode) setSearchQueries(prev => ({ ...prev, end: eNode.id }));
        }
        if (pendingScheduleTarget?.building === selectedBuilding && pendingScheduleTarget?.floor != null) {
          setCurrentFloor(String(pendingScheduleTarget.floor));
          setPendingScheduleTarget(null);
        }
      })
      .catch(err => { if (err.code !== 'ERR_CANCELED' && err.name !== 'CanceledError') console.error('Graph download failed', err); });
    return () => controller.abort();
  }, [selectedBuilding]);

  // Resolve a pending "find shared location" request once the target
  // building's graph has finished loading (covers both the mount-time
  // link case and the in-app "paste a code" case, which may first need to
  // switch buildings). Guarded on selectedBuilding matching the request's
  // building so it can't fire against a still-loading/stale mapData for a
  // different building mid-switch.
  useEffect(() => {
    if (!pendingPinRequest || !mapData) return;
    if (pendingPinRequest.building && pendingPinRequest.building !== selectedBuilding) return;
    const node = mapData.nodes.find(n => n.id === pendingPinRequest.nodeId);
    if (node) {
      setCurrentFloor(node.floor);
      setPinnedNodeId(node.id);
      setFindLocationStatus('success');
      setFindLocationMessage(`Pinned: ${node.name || node.id}`);
    } else {
      setPinnedNodeId(null);
      setFindLocationStatus('error');
      setFindLocationMessage('Location not found in this building.');
    }
    setPendingPinRequest(null);
  }, [mapData, pendingPinRequest, selectedBuilding]);

  // Sync floor tabs when mapData arrives
  const availableFloors = useMemo(() => {
    if (!mapData) return [];
    return [...new Set(mapData.nodes.map(n => String(n.floor).trim()))].sort((a, b) => {
      if (a === 'G') return -1;
      if (b === 'G') return  1;
      return Number(a) - Number(b);
    });
  }, [mapData]);

  useEffect(() => {
    if (availableFloors.length > 0 && (!currentFloor || !availableFloors.includes(String(currentFloor).trim()))) {
      setCurrentFloor(availableFloors[0]);
    }
  }, [availableFloors, currentFloor]);

  // Scroll focused dropdown row into view
  useEffect(() => {
    if (focusedRowRef.current) focusedRowRef.current.scrollIntoView({ block: 'nearest' });
  }, [focusedResultIndex]);

  // Handlers

  const handleBuildingChange = (building) => {
    setSelectedBuilding(building);
    setRouteStartId(null);
    setRouteEndId(null);
    setSearchQueries({ start: '', end: '' });
    setIsEventMode(false);
    setIsFestSidebarOpen(false);
    setPinnedNodeId(null);
    setPendingPinRequest(null);
    setFindLocationStatus('idle');
    setFindLocationMessage('');
  };

  const handleMapNodeClick = (nodeId) => {
    // Map clicks follow a predictable two-step route selection: first click = ORIGIN,
    // second click = DESTINATION. A third click starts a fresh selection cycle.
    if (!routeStartId) {
      setRouteStartId(nodeId);
      setRouteEndId(null);
      setSearchQueries(prev => ({ ...prev, start: nodeId, end: '' }));
      setActiveInput('end');
    } else if (!routeEndId) {
      if (nodeId === routeStartId) return;
      setRouteEndId(nodeId);
      setSearchQueries(prev => ({ ...prev, end: nodeId }));
      setActiveInput(null);
    } else {
      setRouteStartId(nodeId);
      setRouteEndId(null);
      setSearchQueries(prev => ({ ...prev, start: nodeId, end: '' }));
      setActiveInput('end');
    }
    setSearchResults([]);
  };

  const handleSearch = async (type, query) => {
    setActiveInput(type);
    setSearchQueries(prev => ({ ...prev, [type]: query }));
    setFocusedResultIndex(-1);
    if (searchRequestRef.current) searchRequestRef.current.abort();
    const controller = new AbortController();
    searchRequestRef.current = controller;
    try {
      const res = await axios.get(`${API_BASE}/api/search?q=${encodeURIComponent(query)}&b=${encodeURIComponent(selectedBuilding)}`, { signal: controller.signal });
      if (!controller.signal.aborted) setSearchResults(res.data);
    } catch (err) { if (err.code !== 'ERR_CANCELED' && err.name !== 'CanceledError') console.error('Search failed', err); }
  };

  const sortedSearchResults = useMemo(() => (
    [...searchResults].sort((a, b) => {
      const numA = parseInt(a.id.match(/\d+/)?.[0] ?? 0);
      const numB = parseInt(b.id.match(/\d+/)?.[0] ?? 0);
      return numA - numB;
    })
  ), [searchResults]);

  const handleKeyDown = (e) => {
    if (!sortedSearchResults.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setFocusedResultIndex(prev => Math.min(prev + 1, sortedSearchResults.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setFocusedResultIndex(prev => Math.max(prev - 1, 0)); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (focusedResultIndex >= 0) { handleMapNodeClick(sortedSearchResults[focusedResultIndex].id); setFocusedResultIndex(-1); }
    } else if (e.key === 'Escape') { setSearchResults([]); setFocusedResultIndex(-1); }
  };

  const handleSelectRoom = (room) => handleMapNodeClick(room.id);

  const copyShareLink = () => {
    const params = new URLSearchParams();
    params.set('b', selectedBuilding);
    if (routeStartId) params.set('start', routeStartId);
    if (routeEndId)   params.set('end',   routeEndId);
    navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${params.toString()}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // ── Shared "Find Location" feature ──────────────────────────────────────

  // Shares just the current destination as a single point — unlike
  // copyShareLink above, this doesn't require an origin to be set, since
  // "here's a room" is a simpler ask than "here's a route".
  const shareLocationLink = () => {
    if (!routeEndId) return;
    const params = new URLSearchParams();
    params.set('b', selectedBuilding);
    params.set('loc', routeEndId);
    navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${params.toString()}`);
    setCopiedLocationLink(true);
    setTimeout(() => setCopiedLocationLink(false), 2000);
  };

  // Best-effort building lookup for a raw pasted code (e.g. "PRP_G_E_G29")
  // that isn't wrapped in a full link — infers it from the ID's own prefix
  // convention (the segment before the first underscore), validated
  // against the real list of building codes so a garbage prefix doesn't
  // silently "succeed" into the wrong building.
  const inferBuildingFromCode = (rawId) => {
    const prefix = rawId.split('_')[0]?.toUpperCase();
    return buildings.find(b => b.toUpperCase() === prefix) || null;
  };

  const submitFindLocation = (rawValue) => {
    const trimmed = rawValue.trim();
    if (!trimmed) return;

    let targetBuilding = null;
    let nodeId = trimmed;

    // Accept either a full shared link or just the raw location code.
    if (/^https?:\/\//i.test(trimmed) || trimmed.includes('?')) {
      try {
        const url = new URL(trimmed, window.location.origin);
        const params = new URLSearchParams(url.search);
        nodeId = params.get('loc') || params.get('end') || '';
        targetBuilding = params.get('b');
      } catch {
        nodeId = '';
      }
    }

    if (!nodeId) {
      setFindLocationStatus('error');
      setFindLocationMessage("Couldn't read that link — try pasting the full shared link or code.");
      return;
    }

    if (!targetBuilding) targetBuilding = inferBuildingFromCode(nodeId);

    if (!targetBuilding) {
      setFindLocationStatus('error');
      setFindLocationMessage("Couldn't tell which building that location is in.");
      return;
    }

    setFindLocationStatus('idle');
    setFindLocationMessage('');

    if (targetBuilding === selectedBuilding && mapData) {
      // Already on the right building and its graph is loaded — resolve
      // immediately instead of waiting on the pendingPinRequest effect.
      const node = mapData.nodes.find(n => n.id === nodeId);
      if (node) {
        setCurrentFloor(node.floor);
        setPinnedNodeId(node.id);
        setFindLocationStatus('success');
        setFindLocationMessage(`Pinned: ${node.name || node.id}`);
      } else {
        setPinnedNodeId(null);
        setFindLocationStatus('error');
        setFindLocationMessage('Location not found in this building.');
      }
      return;
    }

    setPendingPinRequest({ nodeId, building: targetBuilding });
    if (targetBuilding !== selectedBuilding) setSelectedBuilding(targetBuilding);
  };

  const clearPinnedLocation = () => {
    setPinnedNodeId(null);
    setFindLocationStatus('idle');
    setFindLocationMessage('');
    setFindLocationValue('');
  };

  const handleSidebarMenuClick = (moduleName) => {
    if (moduleName === '__CLOSE__') { setIsSidebarOpen(false); return; }
    if (moduleName === 'My Schedule') {
      openSchedulePanel(true);
      setIsSidebarOpen(false);
      return;
    }
    if (moduleName === 'STRIDE LIVE') {
      openLivePanel(true);
      setIsSidebarOpen(false);
      return;
    }
    if (moduleName === "STRIDE'S EYE") {
      openEyePanel(true);
      setIsSidebarOpen(false);
      return;
    }
    alert(`[ SYSTEM NOTICE ]\n\nModule: ${moduleName}\nStatus: Under Construction\n\nThis feature will be deployed in the next minor patch update.`);
  };

  const handleEyeLocate = ({ building, nodeId }) => {
    const targetBuilding = building || selectedBuilding;
    if (!targetBuilding || !nodeId) return;
    setPendingPinRequest({ nodeId, building: targetBuilding });
    setPinnedNodeId(null);
    setFindLocationStatus('idle');
    setFindLocationMessage('');
    if (targetBuilding !== selectedBuilding) setSelectedBuilding(targetBuilding);
    setIsEyeOpen(false);
    setIsSidebarOpen(false);
  };

  const handleNavigateToClass = (item) => {
    if (!item?.building || !item?.roomId) return;
    setPendingScheduleTarget({ building: item.building, floor: item.floor });
    if (item.building === selectedBuilding && mapData && item.floor != null) {
      setCurrentFloor(String(item.floor));
      setPendingScheduleTarget(null);
    }
    setSelectedBuilding(item.building);
    setRouteStartId(null);
    setRouteEndId(item.roomId);
    setSearchQueries({ start: '', end: item.roomId });
    setActiveInput(null);
    setSearchResults([]);
    // Keep My Schedule open as a persistent floating panel.
    setIsSidebarOpen(false);
  };

  // Views

  // VIEW 0 — Boot
  if (isBooting) {
    return (
      <>
        <GlobalStyle T={T} isDark={isDarkMode} />
        <BootScreen T={T} bootText={bootText} />
      </>
    );
  }

  // VIEW 1 — Login / Register
  if (!authHydrated) {
    return (<>
      <GlobalStyle T={T} isDark={isDarkMode} />
      <BootScreen T={T} bootText={'RESTORING SESSION...'} />
    </>);
  }
  if (!currentUser) {
    return (
      <>
        <GlobalStyle T={T} isDark={isDarkMode} />
        <LoginScreen
          T={T}
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          onLogin={handleLogin}
        />
      </>
    );
  }

  // VIEW 2 — Main dashboard
  return (
    <>
      <GlobalStyle T={T} isDark={isDarkMode} />
      <div style={{ position: 'relative', height: '100vh', backgroundColor: T.bg0, overflow: 'hidden' }}>

        {/* Navigation drawer — floating overlay; does not change the dashboard geometry */}
        <Sidebar
          T={T}
          isDarkMode={isDarkMode}
          isOpen={isSidebarOpen}
          currentUser={currentUser}
          onLogout={handleLogout}
          onMenuClick={handleSidebarMenuClick}
        />

        <LivePanel
          T={T}
          isOpen={isLiveOpen}
          selectedBuilding={selectedBuilding}
          mapData={mapData}
          currentFloor={currentFloor}
          currentUser={currentUser}
          onClose={() => openLivePanel(false)}
          onIncidentsChange={setLiveIncidents}
        />

        <EyePanel
          T={T}
          isOpen={isEyeOpen}
          selectedBuilding={selectedBuilding}
          mapData={mapData}
          onClose={() => openEyePanel(false)}
          onLocate={handleEyeLocate}
        />

        {/* Fest event panel — floating on the right; independent of the navigation drawer */}
        <FestSidebar
          T={T}
          isDarkMode={isDarkMode}
          isOpen={isFestSidebarOpen}
          buildings={buildings}
          onClose={() => { openFestPanel(false); setIsEventMode(false); }}
        />

        <SchedulePanel
          T={T}
          isOpen={isScheduleOpen}
          currentUser={currentUser}
          buildings={buildings}
          onClose={() => openSchedulePanel(false)}
          onNavigateToClass={handleNavigateToClass}
        />

        {/* Main content area */}
        <div className="stride-root" style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflowY: 'auto', padding: 0 }}>

          <TopNav
            T={T}
            isDarkMode={isDarkMode}
            setIsDarkMode={setIsDarkMode}
            isSidebarOpen={isSidebarOpen}
            setIsSidebarOpen={setIsSidebarOpen}
            currentUser={currentUser}
          />

          <div className="stride-content" style={{ padding: '32px 24px', maxWidth: 1240, margin: '0 auto', width: '100%' }}>

            <DashboardHeader T={T} />

            <SearchBar
              T={T}
              isDarkMode={isDarkMode}
              buildings={buildings}
              selectedBuilding={selectedBuilding}
              onBuildingChange={handleBuildingChange}
              searchQueries={searchQueries}
              activeInput={activeInput}
              sortedSearchResults={sortedSearchResults}
              focusedResultIndex={focusedResultIndex}
              focusedRowRef={focusedRowRef}
              startSectionRef={startSectionRef}
              endSectionRef={endSectionRef}
              onSearch={handleSearch}
              onOpenSearch={(type) => handleSearch(type, '')}
              onKeyDown={handleKeyDown}
              onSelectRoom={handleSelectRoom}
              findLocationValue={findLocationValue}
              onFindLocationChange={setFindLocationValue}
              onFindLocationSubmit={submitFindLocation}
              findLocationStatus={findLocationStatus}
              findLocationMessage={findLocationMessage}
              pinnedNodeId={pinnedNodeId}
              onClearPinnedLocation={clearPinnedLocation}
            />

            <MapCanvas
              T={T}
              isDarkMode={isDarkMode}
              selectedBuilding={selectedBuilding}
              mapData={mapData}
              currentFloor={currentFloor}
              setCurrentFloor={setCurrentFloor}
              availableFloors={availableFloors}
              isEventMode={isEventMode}
              setIsEventMode={setIsEventMode}
              setIsFestSidebarOpen={openFestPanel}
              calculatedPath={calculatedPath}
              routeStartId={routeStartId}
              routeEndId={routeEndId}
              hoveredNodeId={hoveredNodeId}
              setHoveredNodeId={setHoveredNodeId}
              floorTransitions={floorTransitions}
              onNodeClick={handleMapNodeClick}
              copiedLink={copiedLink}
              onCopyLink={copyShareLink}
              pinnedNodeId={pinnedNodeId}
              onShareLocation={shareLocationLink}
              copiedLocationLink={copiedLocationLink}
              onWheresMyClass={handleWheresMyClass}
              liveIncidents={liveIncidents}
              onSurfJourney={handleSurfJourney}
              onCloseJourney={closeJourneyPanel}
              scheduleJourney={scheduleJourney}
            />

          </div>
        </div>
      </div>
    </>
  );
}

export default App;