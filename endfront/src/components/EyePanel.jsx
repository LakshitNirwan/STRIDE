import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Copy, Keyboard, MapPin, ScanLine, X, AlertTriangle } from 'lucide-react';

const parsePayload = (raw) => {
  const value = String(raw || '').trim();
  if (!value) return null;
  try {
    if (/^https?:\/\//i.test(value) || value.includes('?')) {
      const url = new URL(value, window.location.origin);
      const p = url.searchParams;
      const node = p.get('loc') || p.get('node') || p.get('room');
      const building = p.get('b') || p.get('building');
      if (node) return { nodeId: node, building: building || null };
    }
  } catch {}
  if (/^stride:\/\/location/i.test(value)) {
    const rest = value.replace(/^stride:\/\/location\/?/i, '');
    const [building, ...nodeParts] = rest.split('/');
    if (building && nodeParts.length) return { building: decodeURIComponent(building), nodeId: decodeURIComponent(nodeParts.join('/')) };
  }
  if (/^\{/.test(value)) {
    try { const o = JSON.parse(value); if (o.nodeId || o.node || o.loc) return { building: o.building || o.b || null, nodeId: o.nodeId || o.node || o.loc }; } catch {}
  }
  const colon = value.indexOf(':');
  if (colon > 0 && colon < 20) return { building: value.slice(0, colon), nodeId: value.slice(colon + 1) };
  return { building: null, nodeId: value };
};

const EyePanel = ({ T, isOpen, selectedBuilding, mapData, onClose, onLocate }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const frameRef = useRef(null);
  const [cameraState, setCameraState] = useState('idle');
  const [manual, setManual] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    setCameraState('idle');
  };

  const resolve = (raw) => {
    const parsed = parsePayload(raw);
    if (!parsed?.nodeId) { setError('Could not read a STRIDE location code.'); return; }
    setResult(parsed);
    setError('');
  };

  const startCamera = async () => {
    setError(''); setResult(null);
    if (!navigator.mediaDevices?.getUserMedia) { setError('Camera access is not available in this browser.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraState('scanning');

      // Prefer the native detector. If it is unavailable (notably on some
      // Safari builds), load the QR decoder only when the user asks to scan.
      let detector = null;
      let zxingReader = null;
      if ('BarcodeDetector' in window) {
        detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } else {
        try {
          const mod = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm');
          const Reader = mod.BrowserQRCodeReader || mod.BrowserMultiFormatReader;
          if (Reader) zxingReader = new Reader();
        } catch {
          stopCamera();
          setCameraState('unsupported');
          setError('QR detection is unavailable in this browser. Enter the STRIDE marker code manually below.');
          return;
        }
      }

      if (zxingReader) {
        zxingReader.decodeFromVideoElement(videoRef.current, (result) => {
          if (result?.getText?.()) { resolve(result.getText()); zxingReader.reset?.(); stopCamera(); }
        });
        return;
      }

      const scan = async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) { frameRef.current = requestAnimationFrame(scan); return; }
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes?.[0]?.rawValue) { resolve(codes[0].rawValue); stopCamera(); return; }
        } catch {}
        frameRef.current = requestAnimationFrame(scan);
      };
      frameRef.current = requestAnimationFrame(scan);
    } catch (e) {
      stopCamera();
      setError(e?.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access and try again.' : 'Could not start the camera.');
    }
  };

  useEffect(() => {
    if (!isOpen) { stopCamera(); return undefined; }
    setManual(''); setError(''); setResult(null); setCameraState('idle');
    return () => stopCamera();
  }, [isOpen]);

  useEffect(() => () => stopCamera(), []);

  const locate = () => {
    if (!result?.nodeId) return;
    onLocate?.(result);
    setResult(prev => ({ ...prev, applied: true }));
  };

  const copyMarker = async () => {
    if (!selectedBuilding || !mapData?.nodes?.[0]) return;
    const node = mapData.nodes.find(n => String(n.floor).trim() === String(mapData.nodes[0].floor).trim()) || mapData.nodes[0];
    const code = `STRIDE://location/${selectedBuilding}/${node.id}`;
    await navigator.clipboard?.writeText(code);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };

  if (!isOpen) return null;
  return <aside className="stride-feature-panel stride-eye-panel" style={{ background: T.bg1, borderColor: T.border, color: T.text0 }}>
    <div className="stride-feature-head">
      <div><div className="stride-feature-kicker" style={{ color: T.cyan }}>STRIDE'S EYE</div><h2>Find your position</h2><p>Scan a STRIDE marker to anchor yourself on the campus map.</p></div>
      <button className="stride-icon-btn" onClick={onClose} title="Close"><X size={16}/></button>
    </div>

    <div className="stride-eye-camera" style={{ borderColor: T.border }}>
      {cameraState === 'scanning' ? <><video ref={videoRef} muted playsInline className="stride-eye-video" /><div className="stride-eye-frame"><ScanLine size={28}/><span>ALIGN QR MARKER</span></div></> : <div className="stride-eye-placeholder"><Camera size={32}/><strong>{cameraState === 'unsupported' ? 'QR DETECTOR UNAVAILABLE' : 'CAMERA READY'}</strong><span>{cameraState === 'unsupported' ? 'Use the code field below.' : 'Use the rear camera on your phone.'}</span></div>}
    </div>

    {cameraState !== 'scanning' && cameraState !== 'unsupported' && <button className="stride-feature-primary" onClick={startCamera}><Camera size={15}/> START CAMERA SCAN</button>}

    {error && <div className="stride-feature-error"><AlertTriangle size={14}/>{error}</div>}

    <div className="stride-eye-divider"><span>OR ENTER MARKER CODE</span></div>
    <div className="stride-eye-manual"><input value={manual} onChange={e => setManual(e.target.value)} onKeyDown={e => e.key === 'Enter' && resolve(manual)} placeholder="SJT:SJT_315 or STRIDE://…"/><button onClick={() => resolve(manual)}><Keyboard size={14}/> READ</button></div>

    {result && <div className="stride-eye-result" style={{ borderColor: T.border }}>
      <div className="stride-eye-result-icon" style={{ color: T.green, borderColor: T.green }}><Check size={16}/></div>
      <div><div className="stride-feature-label">MARKER DETECTED</div><strong>{result.nodeId}</strong><span>{result.building || selectedBuilding || 'BUILDING AUTO-DETECT'}</span></div>
      <button className="stride-feature-primary" onClick={locate}><MapPin size={14}/> SHOW ON MAP</button>
    </div>}

    <div className="stride-eye-note"><MapPin size={13}/><span>QR payloads are location-only. STRIDE resolves the marker against its own campus graph; no camera image is uploaded.</span></div>
    <button className="stride-eye-dev" onClick={copyMarker}>{copied ? <Check size={12}/> : <Copy size={12}/>} COPY SAMPLE MARKER CODE</button>
  </aside>;
};

export default EyePanel;
