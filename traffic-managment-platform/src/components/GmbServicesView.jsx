import React, { useState, useCallback, useEffect } from 'react';
import {
  Search,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  ArrowLeftRight,
  ExternalLink,
  HelpCircle,
  Bookmark,
  Bus,
  X,
  AlertTriangle,
  Route,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  GMB_AREA_BREAKDOWN,
  GMB_ROUTES_CATALOG,
  GMB_AFFECTED_INCIDENTS,
  LIVE_MULTIMODAL_FLEET,
} from '../data/publicTransportData';

const GMB_CLUSTERS = [
  { count: 76, lat: 22.352, lng: 114.112 },
  { count: 61, lat: 22.398, lng: 114.212 },
  { count: 58, lat: 22.375, lng: 114.248 },
  { count: 26, lat: 22.402, lng: 114.158 },
  { count: 22, lat: 22.326, lng: 114.214 },
  { count: 12, lat: 22.288, lng: 114.088 },
];

export default function GmbServicesView({ language, effectiveTheme, onToast }) {
  const [areaFilter, setAreaFilter] = useState('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState(['gmb-14m', 'gmb-40']);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRouteId, setExpandedRouteId] = useState(null);
  const [expandedIncidentId, setExpandedIncidentId] = useState('gmb-inc-1');
  const [liveGmbOn, setLiveGmbOn] = useState(true);
  const [tick, setTick] = useState(0);

  const [activeRoute, setActiveRoute] = useState(null);
  const [routeDirection, setRouteDirection] = useState(1);
  const [selectedStop, setSelectedStop] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);

  useEffect(() => {
    if (!liveGmbOn || activeRoute) return;
    const iv = setInterval(() => setTick((t) => t + 1), 2800);
    return () => clearInterval(iv);
  }, [liveGmbOn, activeRoute]);

  const toggleSave = (id, e) => {
    e.stopPropagation();
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const filteredRoutes = GMB_ROUTES_CATALOG.filter((r) => {
    const okArea = areaFilter === 'All' || r.area === areaFilter;
    const okSaved = !savedOnly || savedIds.includes(r.id);
    const q = searchQuery.trim().toLowerCase();
    const okQ =
      !q ||
      r.code.toLowerCase().includes(q) ||
      r.origin.toLowerCase().includes(q) ||
      r.destination.toLowerCase().includes(q);
    return okArea && okSaved && okQ;
  });

  const openRouteDetail = (route, dir = 1) => {
    setActiveRoute(route);
    setRouteDirection(dir);
    setSelectedStop(route.stops[Math.min(6, route.stops.length - 1)]);
  };

  const renderGmbMap = useCallback(
    (L, group) => {
      if (activeRoute) {
        const stops = routeDirection === 1 ? activeRoute.stops : [...activeRoute.stops].reverse();
        const coords = stops.map((s) => [s.lat, s.lng]);

        L.polyline(coords, {
          color: '#10B981',
          weight: 6,
          opacity: 0.95,
          lineCap: 'round',
        }).addTo(group);

        stops.forEach((st, idx) => {
          const isSel = selectedStop?.stopId === st.stopId;
          const icon = L.divIcon({
            className: 'gmb-stop-num-pin',
            iconSize: [24, 24],
            iconAnchor: [12, 12],
            html: `<div style="width:24px;height:24px;border-radius:50%;background:${isSel ? '#047857' : '#10B981'};border:2.5px solid #FFFFFF;color:#FFFFFF;font-family:Roboto Mono,monospace;font-size:10.5px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.5);">${idx + 1}</div>`,
          });
          L.marker([st.lat, st.lng], { icon })
            .bindTooltip(`${idx + 1}. ${st.name} (Next: ${st.eta[0]} min)`)
            .on('click', () => setSelectedStop(st))
            .addTo(group);
        });
        return;
      }

      if (liveGmbOn) {
        GMB_CLUSTERS.forEach((cl) => {
          const icon = L.divIcon({
            className: 'gmb-cluster-pin',
            iconSize: [34, 34],
            iconAnchor: [17, 17],
            html: `<div style="width:34px;height:34px;border-radius:50%;background:rgba(16,185,129,0.9);border:2.5px solid rgba(255,255,255,0.85);color:#111B20;font-family:Roboto Mono,monospace;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 0 14px rgba(16,185,129,0.65);">${cl.count}</div>`,
          });
          L.marker([cl.lat, cl.lng], { icon })
            .bindTooltip(`${cl.count} active Green Minibuses in zone`)
            .addTo(group);
        });

        LIVE_MULTIMODAL_FLEET.filter((v) => v.mode === 'gmb').forEach((veh, idx) => {
          const lat = veh.lat + Math.sin((tick + idx) * 0.5) * 0.0014;
          const lng = veh.lng + Math.cos((tick + idx) * 0.5) * 0.0016;
          const icon = L.divIcon({
            className: 'gmb-veh-pin',
            iconSize: [24, 24],
            iconAnchor: [12, 12],
            html: `<div style="width:24px;height:24px;border-radius:6px;background:#059669;border:2px solid #6EE7B7;color:#FFFFFF;font-family:Roboto Mono,monospace;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.5);">G</div>`,
          });
          L.marker([lat, lng], { icon })
            .bindTooltip(`<strong>${veh.label}</strong> · ${veh.route}<br/>Seats: ${veh.load} · Speed: ${veh.speed} km/h`)
            .addTo(group);
        });
      }

      GMB_AFFECTED_INCIDENTS.forEach((inc) => {
        const icon = L.divIcon({
          className: 'tdas-incident-marker',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<svg width="28" height="28" viewBox="0 0 32 32"><path d="M16 3L29 27H3L16 3Z" fill="#EF4444" stroke="#FFFFFF" stroke-width="2"/><rect x="14.9" y="11" width="2.2" height="8" rx="1" fill="#FFFFFF"/><circle cx="16" cy="22.5" r="1.4" fill="#FFFFFF"/></svg>`,
        });
        L.marker([inc.lat, inc.lng], { icon })
          .bindTooltip(`<strong>${inc.title}</strong> (${inc.incidentNumber})<br/>${inc.location}`)
          .on('click', () => setExpandedIncidentId(inc.id))
          .addTo(group);
      });
    },
    [activeRoute, routeDirection, selectedStop, liveGmbOn, tick]
  );

  const stopsOrdered = activeRoute
    ? routeDirection === 1
      ? activeRoute.stops
      : [...activeRoute.stops].reverse()
    : [];

  return (
    <div className="tp-page">
      <div className="tp-split">
        <div className={`pt-left-panel ${mapExpanded ? 'hidden' : ''}`}>
          {activeRoute ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  className="news-link"
                  style={{ fontSize: '12.5px', color: '#34D399' }}
                  onClick={() => {
                    setActiveRoute(null);
                    setSelectedStop(null);
                  }}
                >
                  <ChevronLeft size={14} /> Back to GMB Service
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="infra-chip" style={{ color: '#34D399', borderColor: '#10B981' }}>
                    {activeRoute.areaLabel}
                  </span>
                  <button
                    type="button"
                    className="news-link"
                    style={{ fontSize: '12px', color: '#34D399' }}
                    onClick={() => onToast(`Opened TD official GMB ${activeRoute.code} schedule.`)}
                  >
                    Official route page <ExternalLink size={12} />
                  </button>
                </div>
              </div>

              <section className="widget-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div className="pt-route-badge" style={{ background: '#059669', color: '#FFFFFF' }}>
                    <span className="pt-route-badge-num">{activeRoute.code}</span>
                    <span className="pt-route-badge-op">GMB</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 600 }}>
                      {routeDirection === 1
                        ? `${activeRoute.origin} → ${activeRoute.destination}`
                        : `${activeRoute.destination} → ${activeRoute.origin}`}
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      Route ID: {activeRoute.routeId} | Direction: {routeDirection}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="widget-menu-btn"
                    style={{ border: '1px solid var(--border-default)' }}
                    onClick={() => setRouteDirection((d) => (d === 1 ? 2 : 1))}
                    title="Swap direction"
                  >
                    <ArrowLeftRight size={14} />
                  </button>
                </div>

                <div className="tp-grid-3">
                  <div style={{ background: 'var(--bg-subcard)', padding: '9px 10px', borderRadius: '8px' }}>
                    <div className="incident-meta-k">Selected Route Length</div>
                    <div className="mono" style={{ fontSize: '16px', fontWeight: 700, marginTop: 2 }}>
                      {activeRoute.lengthKm} <span style={{ fontSize: '11px', fontWeight: 400 }}>km</span>
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg-subcard)', padding: '9px 10px', borderRadius: '8px' }}>
                    <div className="incident-meta-k">Total GMB Trips</div>
                    <div className="mono" style={{ fontSize: '16px', fontWeight: 700, marginTop: 2 }}>
                      {activeRoute.totalTrips}
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg-subcard)', padding: '9px 10px', borderRadius: '8px' }}>
                    <div className="incident-meta-k">Trip Duration Variance</div>
                    <div className="mono" style={{ fontSize: '15px', fontWeight: 700, marginTop: 2, color: '#34D399' }}>
                      {activeRoute.durationVariance}
                    </div>
                  </div>
                </div>
              </section>

              <section className="widget-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  <span>Adult Fare range: <strong className="mono">{activeRoute.fareRange}</strong></span>
                  <span>Next arrival</span>
                </div>

                <div className="pt-stop-timeline">
                  {stopsOrdered.map((st, idx) => {
                    const isSel = selectedStop?.stopId === st.stopId;
                    return (
                      <button
                        key={st.stopId}
                        type="button"
                        className={`pt-stop-row ${isSel ? 'selected-gmb' : ''}`}
                        onClick={() => setSelectedStop(st)}
                      >
                        <span className="pt-stop-num" style={{ background: isSel ? '#047857' : '#10B981' }}>
                          {idx + 1}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '13px', fontWeight: 600, color: isSel ? '#34D399' : 'var(--text-primary)' }}>
                            {st.name}
                            {idx === 0 && <span className="tdas-tag new" style={{ marginLeft: 6 }}>Start</span>}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: 2 }}>
                            Stop ID: {st.stopId} | $ {activeRoute.adultFare.toFixed(1)}
                          </div>
                        </div>
                        <div className="mono" style={{ fontSize: '16px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                          {st.eta[0]} <span style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text-tertiary)' }}>min</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          ) : (
            <>
              <section className="widget-card">
                <div className="widget-header">
                  <div className="widget-title-group">
                    <h2 className="widget-title">Hong Kong GMB Network</h2>
                    <span className="info-trigger" title="Scheduled Green Minibus network across NT, Kowloon, and Hong Kong Island">
                      <HelpCircle size={14} />
                    </span>
                  </div>
                </div>
                <div className="tp-grid-2">
                  <div>
                    <div className="incident-meta-k">Route Length</div>
                    <div className="mono" style={{ fontSize: '21px', fontWeight: 700, marginTop: 2 }}>
                      9308.5 <span style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text-tertiary)' }}>km</span>
                    </div>
                  </div>
                  <div>
                    <div className="incident-meta-k">Total GMB Routes</div>
                    <div className="mono" style={{ fontSize: '21px', fontWeight: 700, marginTop: 2 }}>
                      361 <span style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text-tertiary)' }}>routes</span>
                    </div>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    <span>Network by Area</span>
                    <span style={{ color: 'var(--text-tertiary)' }}>Number of routes</span>
                  </div>
                  {GMB_AREA_BREAKDOWN.map((a) => (
                    <div
                      key={a.id}
                      className="pt-bar-row"
                      style={{ opacity: areaFilter === 'All' || areaFilter === a.id ? 1 : 0.4 }}
                      onClick={() => setAreaFilter((prev) => (prev === a.id ? 'All' : a.id))}
                    >
                      <span style={{ color: 'var(--text-secondary)' }}>{a.name}</span>
                      <div className="pt-bar-track">
                        <div className="pt-bar-fill" style={{ width: `${(a.routes / 350) * 100}%`, background: a.color }} />
                      </div>
                      <span className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>{a.routes}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="widget-card">
                <div className="widget-header">
                  <h2 className="widget-title">GMB Routes</h2>
                  <div className="pill-filter-row">
                    <button
                      type="button"
                      className={`pill-filter-btn ${!savedOnly ? 'active' : ''}`}
                      onClick={() => setSavedOnly(false)}
                    >
                      All routes
                    </button>
                    <button
                      type="button"
                      className={`pill-filter-btn ${savedOnly ? 'active' : ''}`}
                      onClick={() => setSavedOnly(true)}
                    >
                      Saved ({savedIds.length})
                    </button>
                  </div>
                </div>

                <div className="header-search-box" style={{ height: '34px' }}>
                  <Search size={14} className="header-search-icon" />
                  <input
                    type="text"
                    className="header-search-input"
                    placeholder="Search route, origin or destination"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {filteredRoutes.map((r) => {
                    const isExp = expandedRouteId === r.id;
                    const isSaved = savedIds.includes(r.id);
                    return (
                      <div key={r.id} className="pt-route-card">
                        <div className="pt-route-main" onClick={() => setExpandedRouteId(isExp ? null : r.id)}>
                          <div className="pt-route-badge" style={{ background: '#059669', color: '#FFFFFF' }}>
                            <span className="pt-route-badge-num">{r.code}</span>
                            <span className="pt-route-badge-op">GMB</span>
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '12.5px', fontWeight: 600 }}>
                              {r.origin} <span style={{ color: 'var(--text-tertiary)' }}>⇄</span> {r.destination}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: 2 }}>
                              Route ID: {r.routeId} | {r.areaLabel} · {r.fareRange}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="widget-menu-btn"
                            onClick={(e) => toggleSave(r.id, e)}
                            title={isSaved ? 'Remove bookmark' : 'Save route'}
                          >
                            <Bookmark size={14} fill={isSaved ? '#10B981' : 'none'} color={isSaved ? '#10B981' : 'var(--text-tertiary)'} />
                          </button>
                          {isExp ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </div>

                        {isExp && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            <div className="pt-route-dir-row" onClick={() => openRouteDetail(r, 1)}>
                              <span><strong>Direction 1:</strong> {r.origin} → {r.destination}</span>
                              <ChevronRight size={14} color="#34D399" />
                            </div>
                            <div className="pt-route-dir-row" onClick={() => openRouteDetail(r, 2)}>
                              <span><strong>Direction 2:</strong> {r.destination} → {r.origin}</span>
                              <ChevronRight size={14} color="#34D399" />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="widget-card">
                <div className="widget-header">
                  <div className="widget-title-group">
                    <h2 className="widget-title">Traffic Incident Affected GMB Services</h2>
                    <span className="tdas-tag high">{GMB_AFFECTED_INCIDENTS.length}</span>
                  </div>
                </div>
                {GMB_AFFECTED_INCIDENTS.map((inc) => {
                  const isExp = expandedIncidentId === inc.id;
                  return (
                    <div
                      key={inc.id}
                      style={{
                        background: 'var(--bg-subcard)',
                        border: `1px solid ${isExp ? 'var(--red-600)' : 'var(--border-subtle)'}`,
                        borderRadius: '12px',
                        padding: '11px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                        onClick={() => setExpandedIncidentId(isExp ? null : inc.id)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <AlertTriangle size={16} color="#EF6572" />
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 600 }}>{inc.title} · {inc.location}</div>
                            <div className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                              {inc.incidentNumber} | {inc.timestamp}
                            </div>
                          </div>
                        </div>
                        <span className="mono" style={{ fontWeight: 700 }}>{inc.routes.length} routes</span>
                      </div>

                      {isExp && (
                        <>
                          {inc.routes.map((gr) => (
                            <div
                              key={gr.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '7px 8px',
                                borderRadius: '8px',
                                background: 'var(--bg-card)',
                                cursor: 'pointer',
                              }}
                              onClick={() => {
                                const target = GMB_ROUTES_CATALOG.find((x) => x.id === gr.targetRoute) || GMB_ROUTES_CATALOG[0];
                                openRouteDetail(target, gr.dir);
                              }}
                            >
                              <div className="pt-route-badge" style={{ width: 38, minWidth: 38, height: 34, background: '#059669', color: '#FFFFFF' }}>
                                <span style={{ fontSize: '12px' }}>{gr.code}</span>
                                <span style={{ fontSize: '8px' }}>GMB</span>
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '12px', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {gr.routeName}
                                  </span>
                                  <span className="pt-reroute-pill">Rerouting Required</span>
                                </div>
                                <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                                  Route ID: {gr.routeId} | Stop {gr.stopAt} of {gr.totalStops}
                                </div>
                              </div>
                            </div>
                          ))}
                          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn-primary"
                              style={{ height: '30px', fontSize: '12px' }}
                              onClick={() => onToast(inc.diversionSummary)}
                            >
                              <Route size={13} /> Suggest Diversion
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </section>
            </>
          )}
        </div>

        <div className="tp-right-map">
          <CsdiMapCanvas
            language={language}
            effectiveTheme={effectiveTheme}
            center={activeRoute ? [activeRoute.stops[0].lat, activeRoute.stops[0].lng] : [22.305, 114.172]}
            zoom={12}
            expanded={mapExpanded}
            onToggleExpand={() => setMapExpanded((v) => !v)}
            onRenderLayers={renderGmbMap}
            renderDeps={[activeRoute?.id, routeDirection, selectedStop?.stopId, liveGmbOn, tick]}
            showTrafficToggle={false}
          >
            <div className="map-legend-tl">
              <div className="map-legend-card" style={{ width: '215px', padding: '10px 12px' }}>
                <div style={{ fontSize: '12px', fontWeight: 600 }}>Legend</div>
                {activeRoute ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <span style={{ width: 18, height: 4, borderRadius: 2, background: '#10B981' }} />
                    <span>Selected GMB Route / Stops</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Bus size={14} color="#10B981" /> Live GMB Locations
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={liveGmbOn}
                      className={`tdas-switch ${liveGmbOn ? 'on' : ''}`}
                      style={{ transform: 'scale(0.85)' }}
                      onClick={() => setLiveGmbOn((v) => !v)}
                    >
                      <span className="tdas-switch-thumb" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {activeRoute && selectedStop && (
              <div className="pt-stop-map-popover">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="pt-stop-num" style={{ background: '#059669' }}>
                      {stopsOrdered.findIndex((s) => s.stopId === selectedStop.stopId) + 1}
                    </span>
                    <div style={{ fontSize: '13.5px', fontWeight: 600 }}>{selectedStop.name}</div>
                  </div>
                  <button type="button" onClick={() => setSelectedStop(null)} style={{ color: 'var(--text-tertiary)' }}>
                    <X size={15} />
                  </button>
                </div>
                <div>
                  <span className="infra-chip mono" style={{ color: '#34D399', borderColor: '#10B981' }}>
                    Stop ID: {selectedStop.stopId}
                  </span>
                </div>
                <div style={{ background: 'var(--bg-subcard)', borderRadius: '10px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Next Arrivals</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: 2 }}>
                      <span className="mono" style={{ fontSize: '22px', fontWeight: 700 }}>{selectedStop.eta[0]}</span>
                      <span style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>min</span>
                      <span className="tdas-tag new">Scheduled</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Then</div>
                    <div className="mono" style={{ fontSize: '13px', fontWeight: 600, marginTop: 4 }}>
                      {selectedStop.eta[1]} · {selectedStop.eta[2]} min
                    </div>
                  </div>
                </div>
                <div className="incident-meta-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                  <div><div className="incident-meta-k">Adult</div><div className="incident-meta-v">$ {activeRoute.adultFare.toFixed(1)}</div></div>
                  <div><div className="incident-meta-k">Child</div><div className="incident-meta-v">$ {activeRoute.childFare.toFixed(1)}</div></div>
                  <div><div className="incident-meta-k">JoyYou</div><div className="incident-meta-v">$ {activeRoute.joyYouFare.toFixed(1)}</div></div>
                </div>
              </div>
            )}
          </CsdiMapCanvas>
        </div>
      </div>
    </div>
  );
}
