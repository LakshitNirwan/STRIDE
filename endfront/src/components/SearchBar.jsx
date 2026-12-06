import { useEffect, useRef, useState } from 'react';
import { Building2, Navigation, MapPin, Locate, Send, X, AlertCircle, CheckCircle2 } from 'lucide-react';

const SearchBar = ({
  T, isDarkMode,
  buildings, selectedBuilding, onBuildingChange,
  searchQueries, activeInput,
  sortedSearchResults, focusedResultIndex, focusedRowRef,
  startSectionRef, endSectionRef,
  onSearch, onOpenSearch, onKeyDown, onSelectRoom,
  findLocationValue, onFindLocationChange, onFindLocationSubmit,
  findLocationStatus, findLocationMessage,
  pinnedNodeId, onClearPinnedLocation,
}) => {
  const [isFindOpen, setIsFindOpen] = useState(false);

  const handleFindSubmit = (e) => {
    e.preventDefault();
    onFindLocationSubmit(findLocationValue);
  };

  return (
    <div className="search-shell" style={{ marginBottom: 20 }}>
      <div className="search-card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: 0, overflow: 'visible' }}>
        <div className="corner-br" />

        {/* Building selector — custom dropdown so it matches room search on every device */}
        <BuildingDropdown T={T} buildings={buildings} selectedBuilding={selectedBuilding} onBuildingChange={onBuildingChange} />

        {/* Origin input */}
        <div className="search-origin-cell" ref={startSectionRef} style={{ padding: '18px 20px', borderRight: `1px solid ${T.border}`, position: 'relative' }}>
          <div className="stride-label" style={{ color: !selectedBuilding ? T.text2 : T.amber }}><Navigation size={10} /> ORIGIN</div>
          <div style={{ position: 'relative' }}>
            <Navigation size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: !selectedBuilding ? T.text2 : T.amber, pointerEvents: 'none' }} />
            <input
              type="text"
              className={`stride-control ${activeInput === 'start' ? 'active' : ''}`}
              placeholder={selectedBuilding ? 'Search or click map...' : 'Lock pending block'}
              disabled={!selectedBuilding}
              value={searchQueries.start}
              onChange={(e) => onSearch('start', e.target.value)}
              onFocus={(e) => onSearch('start', e.target.value)}
              onKeyDown={onKeyDown}
            />
            <button type="button" className="search-field-dropdown-btn" aria-label="Open origin locations" disabled={!selectedBuilding} onMouseDown={(e)=>e.preventDefault()} onClick={()=>onOpenSearch?.('start')}><span className="search-dropdown-red-arrow" aria-hidden="true">▾</span></button>
          </div>
          {activeInput === 'start' && sortedSearchResults.length > 0 && (
            <SearchDropdown T={T} isDarkMode={isDarkMode} results={sortedSearchResults} focusedIndex={focusedResultIndex} focusedRowRef={focusedRowRef} onSelect={onSelectRoom} />
          )}
        </div>

        {/* Destination input */}
        <div className="search-destination-cell" ref={endSectionRef} style={{ padding: '18px 20px', borderRight: `1px solid ${T.border}`, position: 'relative' }}>
          <div className="stride-label" style={{ color: !selectedBuilding ? T.text2 : T.red }}><MapPin size={10} /> DESTINATION</div>
          <div style={{ position: 'relative' }}>
            <MapPin size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: !selectedBuilding ? T.text2 : T.red, pointerEvents: 'none' }} />
            <input
              type="text"
              className={`stride-control ${activeInput === 'end' ? 'active' : ''}`}
              placeholder={selectedBuilding ? 'Search or click map...' : 'Lock pending block'}
              disabled={!selectedBuilding}
              value={searchQueries.end}
              onChange={(e) => onSearch('end', e.target.value)}
              onFocus={(e) => onSearch('end', e.target.value)}
              onKeyDown={onKeyDown}
            />
            <button type="button" className="search-field-dropdown-btn" aria-label="Open destination locations" disabled={!selectedBuilding} onMouseDown={(e)=>e.preventDefault()} onClick={()=>onOpenSearch?.('end')}><span className="search-dropdown-red-arrow" aria-hidden="true">▾</span></button>
          </div>
          {activeInput === 'end' && sortedSearchResults.length > 0 && (
            <SearchDropdown T={T} isDarkMode={isDarkMode} results={sortedSearchResults} focusedIndex={focusedResultIndex} focusedRowRef={focusedRowRef} onSelect={onSelectRoom} />
          )}
        </div>

        {/* Find shared location — toggle */}
        <div className="search-find-cell" style={{ padding: '20px 16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <button
            onClick={() => setIsFindOpen(v => !v)}
            title="Find a shared location"
            style={{
              background: (isFindOpen || pinnedNodeId) ? T.sharedGlow : 'transparent',
              border: `1px solid ${(isFindOpen || pinnedNodeId) ? T.shared : T.border}`,
              color: (isFindOpen || pinnedNodeId) ? T.shared : T.text2,
              padding: '10px', borderRadius: '0', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Locate size={18} />
          </button>
        </div>
      </div>

      {/* Find shared location — expandable panel */}
      {isFindOpen && (
        <div className="stride-card" style={{ marginTop: 12, padding: '16px 20px' }}>
          <div className="stride-label" style={{ color: T.shared }}><Locate size={10} /> FIND SHARED LOCATION</div>
          <form onSubmit={handleFindSubmit} style={{ display: 'flex', gap: 10 }}>
            <input
              type="text"
              className="stride-control"
              placeholder="Paste a shared link or location code..."
              value={findLocationValue}
              onChange={(e) => onFindLocationChange(e.target.value)}
              style={{ flex: 1 }}
            />
            <button
              type="submit"
              style={{
                background: T.sharedGlow, border: `1px solid ${T.shared}`, color: T.shared,
                padding: '0 20px', borderRadius: '4px', cursor: 'pointer',
                fontFamily: "'DM Mono', monospace", fontSize: '0.7rem', fontWeight: 'bold',
                display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap',
              }}
            >
              FIND <Send size={12} />
            </button>
          </form>

          {findLocationStatus !== 'idle' && (
            <div
              style={{
                display: 'flex', alignItems: 'center', gap: 8, marginTop: 12,
                fontFamily: "'DM Mono', monospace", fontSize: '0.7rem',
                color: findLocationStatus === 'error' ? T.red : T.green,
              }}
            >
              {findLocationStatus === 'error' ? <AlertCircle size={13} /> : <CheckCircle2 size={13} />}
              {findLocationMessage}
              {findLocationStatus === 'success' && pinnedNodeId && (
                <button
                  onClick={onClearPinnedLocation}
                  title="Clear pinned location"
                  style={{
                    marginLeft: 'auto', background: 'transparent', border: `1px solid ${T.border}`, color: T.text2,
                    padding: '4px 8px', borderRadius: '3px', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.65rem',
                  }}
                >
                  <X size={11} /> CLEAR PIN
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};


const BuildingDropdown = ({ T, buildings, selectedBuilding, onBuildingChange }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);

  return (
    <div className="search-field building-field" style={{ padding: '18px 20px', borderRight: `1px solid ${T.border}` }}>
      <div className="stride-label"><Building2 size={10} /> SELECT BLOCK</div>
      <div ref={ref} className="building-picker">
        <button
          type="button"
          className={`stride-control building-picker-trigger ${open ? 'active' : ''}`}
          onClick={() => setOpen(v => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <Building2 size={15} />
          <span>{selectedBuilding || 'Choose building'}</span>
          <span className="search-dropdown-red-arrow" aria-hidden="true">▾</span>
        </button>

        {open && (
          <div className="stride-dropdown building-picker-menu" role="listbox">
            <div className="building-picker-caption stride-mono">{buildings.length} BUILDINGS</div>
            <button
              type="button"
              className={`building-option ${!selectedBuilding ? 'selected' : ''}`}
              onClick={() => { onBuildingChange(''); setOpen(false); }}
            >
              <span>Choose building</span><span className="building-option-code">—</span>
            </button>
            {buildings.map((building) => (
              <button
                type="button"
                role="option"
                aria-selected={selectedBuilding === building}
                key={building}
                className={`building-option ${selectedBuilding === building ? 'selected' : ''}`}
                onClick={() => { onBuildingChange(building); setOpen(false); }}
              >
                <span>{building}</span><span className="building-option-code">{selectedBuilding === building ? 'ACTIVE' : 'BLOCK'}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ── Shared dropdown list ──────────────────────────────────────────────────────
const SearchDropdown = ({ T, isDarkMode, results, focusedIndex, focusedRowRef, onSelect }) => (
  <div className="stride-dropdown" role="listbox" style={{ position: 'absolute', top: 'calc(100% - 8px)', left: 24, right: 24, zIndex: 50, background: T.bg1, border: `1px solid ${T.cyan}`, borderRadius: 0, boxShadow: `5px 5px 0 ${T.border}`, maxHeight: 280, overflowY: 'auto', overflowX: 'hidden' }}>
    <div style={{ padding: '8px 20px', borderBottom: `1px solid ${T.border}`, fontFamily: "'DM Mono', monospace", fontSize: '0.62rem', letterSpacing: '0.18em', color: T.cyanDim }}>
      {results.length} RESULTS FOUND
    </div>
    {results.map((room, i) => (
      <div
        key={room.id}
        ref={i === focusedIndex ? focusedRowRef : null}
        role="option"
        aria-selected={i === focusedIndex}
        className={`search-row${i === focusedIndex ? ' kbd-focused' : ''}`}
        onClick={() => onSelect(room)}
      >
        <div>
          <div style={{ fontWeight: 700, color: T.text0, fontSize: '0.9rem', fontFamily: "'DM Sans', sans-serif" }}>{room.name}</div>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.6rem', color: T.text2, marginTop: 2 }}>ID: {room.id}</div>
        </div>
        <div style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.65rem', background: T.cyanGlow, color: T.cyan, border: `1px solid ${T.cyanDim}`, padding: '4px 10px', borderRadius: 2, letterSpacing: '0.1em', whiteSpace: 'nowrap' }}>
          FL {room.floor}
        </div>
      </div>
    ))}
  </div>
);

export default SearchBar;