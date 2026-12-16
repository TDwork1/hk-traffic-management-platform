import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  X,
  CloudRain,
  LayoutGrid,
  Sparkles,
  Sun,
  Moon,
  Monitor,
  LogOut,
  MapPin,
  Route,
  Wind,
  Droplets,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { HK_ROAD_CORRIDORS, HK_DISTRICTS } from '../data/hkData';

export default function Header({
  t,
  breadcrumb,
  pageTitle,
  showCustomize = true,
  searchQuery,
  onSearchQueryChange,
  onSelectRoad,
  onSelectIrnRoute,
  onSelectDistrict,
  selectedRoad,
  onClearRoad,
  aiModeOpen,
  onToggleAiMode,
  onOpenCustomize,
  language,
  onChangeLanguage,
  themeMode,
  onChangeThemeMode,
  grayscaleMode,
  onToggleGrayscale,
  colorAssistMode,
  onToggleColorAssist,
  liveWeather = null,
  onRefreshWeather,
  onOpenWeatherImpact,
  onToast,
}) {
  const [searchFocused, setSearchFocused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [irnResults, setIrnResults] = useState([]);
  const [irnLoading, setIrnLoading] = useState(false);
  const searchWrapRef = useRef(null);
  const actionsRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
      if (actionsRef.current && !actionsRef.current.contains(e.target)) {
        setSettingsOpen(false);
        setWeatherOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Live debounced search against the 36,650 Hong Kong IRN ROUTE_IDs
  useEffect(() => {
    if (!searchFocused) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIrnLoading(true);
      try {
        const resp = await fetch(`/api/irn/search?q=${encodeURIComponent(searchQuery.trim())}&limit=8`);
        if (resp.ok && !cancelled) {
          const data = await resp.json();
          setIrnResults(data.items || []);
        }
      } catch {
        // ignore transient network errors
      } finally {
        if (!cancelled) setIrnLoading(false);
      }
    }, searchQuery.trim() ? 140 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, searchFocused]);

  const q = searchQuery.trim().toLowerCase();
  const matchingRoads = HK_ROAD_CORRIDORS.filter(
    (r) =>
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.roadId.includes(q) ||
      r.district.toLowerCase().includes(q)
  ).slice(0, 4);

  const matchingDistricts = HK_DISTRICTS.filter(
    (d) => !q || d.name.toLowerCase().includes(q)
  ).slice(0, 3);

  return (
    <header className="top-header">
      <div className="header-brand">
        <span className="header-subtitle">{breadcrumb || t.systemSubtitle}</span>
        <h1 className="header-title">{pageTitle || t.dashboard}</h1>
      </div>

      {/* Center Pill Search Bar */}
      <div className="header-search-wrap" ref={searchWrapRef}>
        <div className="header-search-box">
          <Search size={16} className="header-search-icon" />
          <input
            id="global-search-input"
            type="text"
            className="header-search-input"
            placeholder="Search road name, ROUTE_ID (e.g. 5292), or district..."
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              onSearchQueryChange(e.target.value);
              setSearchFocused(true);
            }}
          />
          {(searchQuery || selectedRoad) && (
            <button
              type="button"
              className="header-search-clear"
              aria-label="Clear search"
              onClick={() => {
                onSearchQueryChange('');
                onClearRoad();
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {searchFocused && (
          <div className="search-dropdown" style={{ maxHeight: '420px', overflowY: 'auto' }}>
            {/* Real Hong Kong IRN Road Network Results (36,650 ROUTE_IDs) */}
            {(irnResults.length > 0 || irnLoading) && (
              <>
                <div className="search-section-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Hong Kong Road Network (IRN · ROUTE_ID)</span>
                  <span className="mono" style={{ fontSize: '10px', opacity: 0.75 }}>
                    {irnLoading ? 'Searching...' : `${irnResults.length} shown`}
                  </span>
                </div>
                {irnResults.map((item) => (
                  <button
                    key={`irn-${item.rid}`}
                    type="button"
                    id={`search-irn-${item.rid}`}
                    className="search-result-row"
                    onClick={() => {
                      onSelectIrnRoute?.(item.rid);
                      setSearchFocused(false);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <Route size={14} color="#38bdf8" />
                      <div style={{ minWidth: 0, textAlign: 'left' }}>
                        <div className="search-result-name">
                          {item.n}{' '}
                          {item.cn && (
                            <span style={{ fontWeight: 400, opacity: 0.75, fontSize: '11.5px' }}>{item.cn}</span>
                          )}
                        </div>
                        <div className="search-result-meta mono">
                          ROUTE_ID: {item.rid} · {item.d} · {item.lm}m · Limit {item.sp} km/h · CI {item.ci}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                      {item.live && (
                        <span
                          className="mono"
                          style={{
                            fontSize: '9px',
                            fontWeight: 700,
                            padding: '1px 5px',
                            borderRadius: '3px',
                            background: 'rgba(32, 169, 116, 0.22)',
                            color: '#43c78f',
                          }}
                        >
                          LIVE
                        </span>
                      )}
                      <span className="mono" style={{ fontSize: '11.5px', color: 'var(--text-accent)' }}>
                        {item.as} km/h
                      </span>
                    </div>
                  </button>
                ))}
              </>
            )}

            {matchingRoads.length > 0 && (
              <>
                <div className="search-section-label">Strategic Corridors</div>
                {matchingRoads.map((road) => (
                  <button
                    key={road.id}
                    type="button"
                    className="search-result-row"
                    onClick={() => {
                      onSelectRoad(road);
                      setSearchFocused(false);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <Route size={14} color="var(--text-accent)" />
                      <div style={{ minWidth: 0 }}>
                        <div className="search-result-name">{road.name}</div>
                        <div className="search-result-meta">
                          Strategic Corridor · {road.district}
                        </div>
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {road.avgSpeed} km/h
                    </span>
                  </button>
                ))}
              </>
            )}

            {matchingDistricts.length > 0 && (
              <>
                <div className="search-section-label">Hong Kong Districts</div>
                {matchingDistricts.map((dist) => (
                  <button
                    key={dist.id}
                    type="button"
                    className="search-result-row"
                    onClick={() => {
                      onSelectDistrict(dist);
                      setSearchFocused(false);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <MapPin size={14} color="var(--green-400)" />
                      <div>
                        <div className="search-result-name">{dist.name}</div>
                        <div className="search-result-meta">
                          Index {dist.congestionIndex} · Avg {dist.avgSpeed} km/h
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </>
            )}

            {!irnLoading && irnResults.length === 0 && matchingRoads.length === 0 && matchingDistricts.length === 0 && (
              <div style={{ padding: '14px', textAlign: 'center', fontSize: '12.5px', color: 'var(--text-tertiary)' }}>
                No matching Hong Kong roads, ROUTE_IDs, or districts found.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Header Controls */}
      <div className="header-actions" ref={actionsRef}>
        {(() => {
          const cur = liveWeather?.current;
          const wind = liveWeather?.wind;
          const warnings = liveWeather?.warnings || [];
          const primaryWarn = warnings[0] || null;
          const nowcast = liveWeather?.nowcast;
          const forecast = liveWeather?.forecast;
          const tempDisplay = cur?.tempC != null ? `${cur.tempC}°C` : '--°C';
          return (
            <>
              <button
                type="button"
                id="btn-weather-status"
                className="weather-chip"
                onClick={() => {
                  setWeatherOpen((v) => !v);
                  setSettingsOpen(false);
                }}
                title={
                  cur
                    ? `HKO Live: ${cur.condition} ${tempDisplay} · ${primaryWarn ? primaryWarn.name : 'No Active Warnings'}`
                    : 'Hong Kong Observatory Live Weather'
                }
              >
                {primaryWarn && (
                  <span
                    className="mono"
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: '4px',
                      background: primaryWarn.color || '#dc2626',
                      color: '#ffffff',
                      lineHeight: 1.2,
                    }}
                  >
                    {primaryWarn.badge}
                  </span>
                )}
                {cur?.iconUrl ? (
                  <img
                    src={cur.iconUrl}
                    alt={cur.condition}
                    style={{ width: 20, height: 20, objectFit: 'contain' }}
                  />
                ) : (
                  <CloudRain size={17} color="var(--text-secondary)" />
                )}
                <span className="weather-temp mono">{tempDisplay}</span>
              </button>

              {weatherOpen && (
                <div
                  id="header-weather-popover"
                  className="header-popover"
                  style={{ right: '210px', width: '332px', padding: '14px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      {cur?.iconUrl ? (
                        <img
                          src={cur.iconUrl}
                          alt={cur.condition}
                          style={{
                            width: 34,
                            height: 34,
                            objectFit: 'contain',
                            borderRadius: '8px',
                            background: 'rgba(10, 129, 155, 0.14)',
                            padding: '3px',
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <CloudRain size={26} color="var(--text-accent)" />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '14px', fontWeight: 700 }}>
                            {cur ? `${cur.condition} · ${tempDisplay}` : 'Loading HKO Weather...'}
                          </span>
                          <span
                            className="mono"
                            style={{
                              fontSize: '9px',
                              padding: '1px 5px',
                              borderRadius: '4px',
                              background: 'rgba(32,169,116,0.2)',
                              color: '#43c78f',
                              fontWeight: 700,
                            }}
                          >
                            LIVE HKO
                          </span>
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                          {cur?.stationName || 'Hong Kong Observatory'} · Updated {cur?.updateTimeHkt || '--'}
                        </div>
                      </div>
                    </div>
                    {onRefreshWeather && (
                      <button
                        type="button"
                        id="btn-header-refresh-weather"
                        className="widget-menu-btn"
                        style={{ width: 26, height: 26, flexShrink: 0 }}
                        onClick={onRefreshWeather}
                        title="Refresh live HKO weather"
                      >
                        <RefreshCw size={12} />
                      </button>
                    )}
                  </div>

                  {/* Active HKO Warnings or All-Clear Strip */}
                  {warnings.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                      {warnings.map((w) => (
                        <div
                          key={w.key}
                          style={{
                            padding: '7px 9px',
                            borderRadius: '7px',
                            background: 'rgba(217, 79, 92, 0.15)',
                            border: `1px solid ${w.color || '#ef6572'}`,
                            fontSize: '11.5px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700, color: '#ffffff' }}>
                            <ShieldAlert size={13} color="#ef6572" />
                            <span>{w.name}</span>
                          </div>
                          {w.contents && (
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '3px', lineHeight: '15px' }}>
                              {w.contents.slice(0, 160)}{w.contents.length > 160 ? '...' : ''}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 9px',
                        borderRadius: '7px',
                        background: 'rgba(32, 169, 116, 0.12)',
                        border: '1px solid rgba(67, 199, 143, 0.28)',
                        fontSize: '11.5px',
                        color: '#43c78f',
                        fontWeight: 600,
                        marginBottom: '10px',
                      }}
                    >
                      <CheckCircle2 size={13} />
                      <span>No Active HKO Weather Warnings in Force</span>
                    </div>
                  )}

                  {forecast?.forecastDesc && (
                    <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: '16.5px', marginBottom: '10px' }}>
                      {forecast.forecastDesc}
                    </p>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px' }}>
                    <div className="incident-meta-grid" style={{ gridTemplateColumns: '1fr', padding: '7px 9px' }}>
                      <div className="incident-meta-k" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Droplets size={12} /> Humidity / 1h Rain
                      </div>
                      <div className="incident-meta-v mono" style={{ fontSize: '12px' }}>
                        {cur?.humidityPct != null ? `${cur.humidityPct}%` : '--'} · {cur?.maxDistrictRainMm ?? 0} mm
                      </div>
                    </div>
                    <div className="incident-meta-grid" style={{ gridTemplateColumns: '1fr', padding: '7px 9px' }}>
                      <div className="incident-meta-k" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Wind size={12} /> Wind ({wind?.direction || '--'})
                      </div>
                      <div className="incident-meta-v mono" style={{ fontSize: '12px' }}>
                        {wind?.speedKmh ?? '--'} km/h (G{wind?.gustKmh ?? '--'})
                      </div>
                    </div>
                    <div className="incident-meta-grid" style={{ gridTemplateColumns: '1fr', padding: '7px 9px' }}>
                      <div className="incident-meta-k">30m Rainfall Nowcast</div>
                      <div className="incident-meta-v mono" style={{ fontSize: '11.5px' }}>
                        Max {nowcast?.maxNowcastMm ?? 0} mm ({nowcast?.wetGridCount ?? 0} wet)
                      </div>
                    </div>
                    <div className="incident-meta-grid" style={{ gridTemplateColumns: '1fr', padding: '7px 9px' }}>
                      <div className="incident-meta-k">HK Temp Range / UV</div>
                      <div className="incident-meta-v mono" style={{ fontSize: '11.5px' }}>
                        {cur?.minTempC ?? '--'}°–{cur?.maxTempC ?? '--'}°C{cur?.uvValue != null ? ` · UV ${cur.uvValue}` : ''}
                      </div>
                    </div>
                  </div>

                  {onOpenWeatherImpact && (
                    <button
                      type="button"
                      id="btn-header-open-weather-impact"
                      className="dashboard-deep-link-btn"
                      style={{ marginTop: '10px', width: '100%' }}
                      onClick={() => {
                        setWeatherOpen(false);
                        onOpenWeatherImpact();
                      }}
                    >
                      <span>Open 4.3 Weather &amp; Impact Analysis</span>
                    </button>
                  )}
                </div>
              )}
            </>
          );
        })()}

        <span className="header-divider" />

        {showCustomize && (
          <button
            type="button"
            id="btn-customize"
            className="btn-pill-outline"
            onClick={onOpenCustomize}
          >
            <LayoutGrid size={15} />
            <span>{t.customize}</span>
          </button>
        )}

        <button
          type="button"
          id="btn-ai-mode"
          className={`btn-pill-outline ${aiModeOpen ? 'active' : ''}`}
          onClick={onToggleAiMode}
        >
          <Sparkles size={15} />
          <span>{t.aiMode}</span>
        </button>

        <button
          type="button"
          id="btn-user-avatar"
          className={`avatar-btn ${settingsOpen ? 'active' : ''}`}
          onClick={() => {
            setSettingsOpen((v) => !v);
            setWeatherOpen(false);
          }}
          title="William Chan — Settings"
        >
          W
        </button>

        {/* 1.5.1.0 User Settings Popover */}
        {settingsOpen && (
          <div className="header-popover settings-popover">
            <div className="settings-user">
              <div className="settings-user-avatar">W</div>
              <div>
                <div className="settings-user-name">William Chan</div>
                <div className="settings-user-email">williamchan@td.gov.hk</div>
              </div>
            </div>

            <div className="settings-group">
              <div className="settings-label">Language</div>
              <div className="segmented-control">
                {[
                  { id: 'EN', label: 'EN' },
                  { id: 'TC', label: '繁' },
                  { id: 'SC', label: '简' },
                ].map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    className={`segmented-btn ${language === lang.id ? 'active' : ''}`}
                    onClick={() => onChangeLanguage(lang.id)}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-group">
              <div className="settings-label">Theme</div>
              <div className="segmented-control">
                <button
                  type="button"
                  className={`segmented-btn ${themeMode === 'light' ? 'active' : ''}`}
                  onClick={() => onChangeThemeMode('light')}
                >
                  <Sun size={13} /> Light
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${themeMode === 'dark' ? 'active' : ''}`}
                  onClick={() => onChangeThemeMode('dark')}
                >
                  <Moon size={13} /> Dark
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${themeMode === 'system' ? 'active' : ''}`}
                  onClick={() => onChangeThemeMode('system')}
                >
                  <Monitor size={13} /> System
                </button>
              </div>
            </div>

            <div className="settings-toggle-row">
              <div>
                <div className="settings-toggle-title">Grayscale Mode</div>
                <div className="settings-toggle-desc">Reduces color for easier reading</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={grayscaleMode}
                className={`tdas-switch ${grayscaleMode ? 'on' : ''}`}
                onClick={onToggleGrayscale}
              >
                <span className="tdas-switch-thumb" />
              </button>
            </div>

            <div className="settings-toggle-row">
              <div>
                <div className="settings-toggle-title">Color Assist Mode</div>
                <div className="settings-toggle-desc">Adjusts map colors for clearer separation</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={colorAssistMode}
                className={`tdas-switch ${colorAssistMode ? 'on' : ''}`}
                onClick={onToggleColorAssist}
              >
                <span className="tdas-switch-thumb" />
              </button>
            </div>

            <button
              type="button"
              className="settings-logout"
              onClick={() => {
                setSettingsOpen(false);
                onToast('Signed in as William Chan (TDAS Demo Session).');
              }}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
