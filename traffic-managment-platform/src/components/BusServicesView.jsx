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
  Bus,
  X,
  AlertTriangle,
  Route,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  BUS_OPERATORS,
  BUS_ROUTES_CATALOG,
  BUS_AFFECTED_INCIDENTS,
  LIVE_MULTIMODAL_FLEET,
} from '../data/publicTransportData';

const BUS_CLUSTERS = [
  { count: 76, lat: 22.352, lng: 114.112 },
  { count: 61, lat: 22.398, lng: 114.212 },
  { count: 58, lat: 22.375, lng: 114.248 },
  { count: 26, lat: 22.402, lng: 114.158 },
  { count: 22, lat: 22.326, lng: 114.214 },
  { count: 12, lat: 22.288, lng: 114.088 },
];

function getOperatorMeta(op) {
  return BUS_OPERATORS.find((o) => o.id === op) || BUS_OPERATORS[0];
}

export default function BusServicesView({ language, effectiveTheme, onToast }) {
  const [selectedOperator, setSelectedOperator] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRouteId, setExpandedRouteId] = useState(null);
  const [expandedIncidentId, setExpandedIncidentId] = useState('bus-inc-1');
  const [checkedIncRoutes, setCheckedIncRoutes] = useState(['r1', 'r2', 'r3', 'r4', 'r5']);
  const [diversionBanner, setDiversionBanner] = useState(null);
  const [liveBusOn, setLiveBusOn] = useState(true);
  const [tick, setTick] = useState(0);

  const [activeRoute, setActiveRoute] = useState(null);
  const [routeDirection, setRouteDirection] = useState(1);
  const [selectedStop, setSelectedStop] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);

  useEffect(() => {
    if (!liveBusOn || activeRoute) return;
    const iv = setInterval(() => setTick((t) => t + 1), 2800);
    return () => clearInterval(iv);
  }, [liveBusOn, activeRoute]);

  const totalOpRoutes = BUS_OPERATORS.reduce((s, o) => s + o.routes, 0);

  const filteredRoutes = BUS_ROUTES_CATALOG.filter((r) => {
    const okOp = selectedOperator === 'All' || r.operator === selectedOperator;
    const q = searchQuery.trim().toLowerCase();
    const okQ =
      !q ||
      r.code.toLowerCase().includes(q) ||
      r.origin.toLowerCase().includes(q) ||
      r.destination.toLowerCase().includes(q) ||
      r.operator.toLowerCase().includes(q);
    return okOp && okQ;
  });

  const openRouteDetail = (route, dir = 1) => {
    setActiveRoute(route);
    setRouteDirection(dir);
    setSelectedStop(route.stops[Math.min(6, route.stops.length - 1)]);
    setDiversionBanner(null);
  };

  const renderBusMap = useCallback(
    (L, group) => {
      if (activeRoute) {
        const stops = routeDirection === 1 ? activeRoute.stops : [...activeRoute.stops].reverse();
        const coords = stops.map((s) => [s.lat, s.lng]);

        L.polyline(coords, {
          color: '#36AEC2',
          weight: 6,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(group);

        stops.forEach((st, idx) => {
          const isSel = selectedStop?.stopId === st.stopId;
          const icon = L.divIcon({
            className: 'bus-stop-num-pin',
            iconSize: [24, 24],
            iconAnchor: [12, 12],
            html: `<div style="width:24px;height:24px;border-radius:50%;background:${isSel ? '#0A819B' : '#36AEC2'};border:2.5px solid #FFFFFF;color:#FFFFFF;font-family:Roboto Mono,monospace;font-size:10.5px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.5);">${idx + 1}</div>`,
          });
          L.marker([st.lat, st.lng], { icon })
            .bindTooltip(`${idx + 1}. ${st.name} (Next: ${st.eta[0]} min)`)
            .on('click', () => setSelectedStop(st))
            .addTo(group);
        });
        return;
      }

      if (diversionBanner?.diversionCoords) {
        L.polyline(diversionBanner.diversionCoords, {
          color: '#9381F7',
          weight: 5,
          dashArray: '8 6',
          opacity: 0.95,
        })
          .bindTooltip('Suggested AI Bus Diversion Route')
          .addTo(group);
      }

      if (liveBusOn) {
        BUS_CLUSTERS.forEach((cl) => {
          const icon = L.divIcon({
            className: 'bus-cluster-pin',
            iconSize: [34, 34],
            iconAnchor: [17, 17],
            html: `<div style="width:34px;height:34px;border-radius:50%;background:rgba(54,174,194,0.9);border:2.5px solid rgba(255,255,255,0.85);color:#111B20;font-family:Roboto Mono,monospace;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 0 14px rgba(54,174,194,0.65);">${cl.count}</div>`,
          });
          L.marker([cl.lat, cl.lng], { icon })
            .bindTooltip(`${cl.count} active franchised buses in zone`)
            .addTo(group);
        });

        LIVE_MULTIMODAL_FLEET.filter((v) => v.mode === 'bus').forEach((bus, idx) => {
          const lat = bus.lat + Math.sin((tick + idx) * 0.5) * 0.0014;
          const lng = bus.lng + Math.cos((tick + idx) * 0.5) * 0.0016;
          const icon = L.divIcon({
            className: 'bus-veh-pin',
            iconSize: [24, 24],
            iconAnchor: [12, 12],
            html: `<div style="width:24px;height:24px;border-radius:6px;background:#0A819B;border:2px solid #68C8D8;color:#FFFFFF;font-family:Roboto Mono,monospace;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.5);">B</div>`,
          });
          L.marker([lat, lng], { icon })
            .bindTooltip(`<strong>${bus.label}</strong> · ${bus.route}<br/>Speed: ${bus.speed} km/h · Load: ${bus.load}`)
            .addTo(group);
        });
      }

      BUS_AFFECTED_INCIDENTS.forEach((inc) => {
        const icon = L.divIcon({
          className: 'tdas-incident-marker',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<svg width="28" height="28" viewBox="0 0 32 32"><path d="M16 3L29 27H3L16 3Z" fill="#EF4444" stroke="#FFFFFF" stroke-width="2"/><rect x="14.9" y="11" width="2.2" height="8" rx="1" fill="#FFFFFF"/><circle cx="16" cy="22.5" r="1.4" fill="#FFFFFF"/></svg>`,
        });
        L.marker([inc.lat, inc.lng], { icon })
          .bindTooltip(`<strong>${inc.title}</strong> (${inc.incidentNumber})<br/>${inc.location}<br/>${inc.routes.length} Bus Routes Affected`)
          .on('click', () => setExpandedIncidentId(inc.id))
          .addTo(group);
      });
    },
    [activeRoute, routeDirection, selectedStop, liveBusOn, tick, diversionBanner]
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
                  style={{ fontSize: '12.5px' }}
                  onClick={() => {
                    setActiveRoute(null);
                    setSelectedStop(null);
                  }}
                >
                  <ChevronLeft size={14} /> Back to Bus Service
                </button>
                <button
                  type="button"
                  className="news-link"
                  style={{ fontSize: '12px' }}
                  onClick={() => onToast(`Opened official TD/operator timetable for ${activeRoute.operator} Route ${activeRoute.code}.`)}
                >
                  Official route page <ExternalLink size={12} />
                </button>
              </div>

              <section className="widget-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    className="pt-route-badge"
                    style={{
                      background: getOperatorMeta(activeRoute.operator).color,
                      color: getOperatorMeta(activeRoute.operator).textColor,
                    }}
                  >
                    <span className="pt-route-badge-num">{activeRoute.code}</span>
                    <span className="pt-route-badge-op">{activeRoute.operator}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>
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
                    title="Swap route direction"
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
                    <div className="incident-meta-k">Total Bus Trips</div>
                    <div className="mono" style={{ fontSize: '16px', fontWeight: 700, marginTop: 2 }}>
                      {activeRoute.totalTrips}
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg-subcard)', padding: '9px 10px', borderRadius: '8px' }}>
                    <div className="incident-meta-k">Trip Duration Variance</div>
                    <div className="mono" style={{ fontSize: '15px', fontWeight: 700, marginTop: 2, color: 'var(--amber-400)' }}>
                      {activeRoute.durationVariance}
                    </div>
                  </div>
                </div>
              </section>

              <section className="widget-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  <span>Adult Fare: <strong className="mono">${activeRoute.adultFare.toFixed(1)}</strong></span>
                  <span>Next arrival</span>
                </div>

                <div className="pt-stop-timeline">
                  {stopsOrdered.map((st, idx) => {
                    const isSel = selectedStop?.stopId === st.stopId;
                    return (
                      <button
                        key={st.stopId}
                        type="button"
                        className={`pt-stop-row ${isSel ? 'selected-bus' : ''}`}
                        onClick={() => setSelectedStop(st)}
                      >
                        <span className="pt-stop-num" style={{ background: isSel ? '#0A819B' : '#36AEC2' }}>
                          {idx + 1}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '13px', fontWeight: 600, color: isSel ? 'var(--text-accent)' : 'var(--text-primary)' }}>
                            {st.name}
                            {idx === 0 && <span className="tdas-tag new" style={{ marginLeft: 6 }}>Start</span>}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: 2 }}>
                            Bus Stop ID: {st.stopId} | $ {activeRoute.adultFare.toFixed(1)}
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
                    <h2 className="widget-title">Bus Network Overview</h2>
                    <span className="info-trigger" title="Territory-wide franchised bus route count and operator share">
                      <HelpCircle size={14} />
                    </span>
                  </div>
                </div>
                <div className="tp-grid-2">
                  <div>
                    <div className="incident-meta-k">Total Bus Route Length</div>
                    <div className="mono" style={{ fontSize: '21px', fontWeight: 700, marginTop: 2 }}>
                      50986.9 <span style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text-tertiary)' }}>km</span>
                    </div>
                  </div>
                  <div>
                    <div className="incident-meta-k">Total Bus Routes</div>
                    <div className="mono" style={{ fontSize: '21px', fontWeight: 700, marginTop: 2 }}>
                      2246 <span style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text-tertiary)' }}>routes</span>
                    </div>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    <span>Routes by Operator</span>
                    <span style={{ color: 'var(--text-tertiary)' }}>Number of routes</span>
                  </div>
                  <div className="dist-bar" style={{ height: '10px', marginBottom: '8px' }}>
                    {BUS_OPERATORS.map((op) => (
                      <div
                        key={op.id}
                        className="dist-bar-seg"
                        style={{ width: `${(op.routes / totalOpRoutes) * 100}%`, background: op.color }}
                        title={`${op.name}: ${op.routes} routes`}
                        onClick={() => setSelectedOperator((prev) => (prev === op.id ? 'All' : op.id))}
                      />
                    ))}
                  </div>
                  <div className="chart-legend-inline" style={{ gap: '10px' }}>
                    {BUS_OPERATORS.map((op) => (
                      <button
                        key={op.id}
                        type="button"
                        className="chart-legend-item"
                        style={{
                          opacity: selectedOperator === 'All' || selectedOperator === op.id ? 1 : 0.4,
                          fontWeight: selectedOperator === op.id ? 700 : 400,
                        }}
                        onClick={() => setSelectedOperator((prev) => (prev === op.id ? 'All' : op.id))}
                      >
                        <span className="dist-swatch" style={{ background: op.color }} />
                        <span>{op.name}</span>
                        <span className="mono" style={{ color: 'var(--text-tertiary)' }}>{op.routes}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="widget-card">
                <h2 className="widget-title">Bus Routes</h2>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <select
                    aria-label="Filter bus routes by operator"
                    className="widget-select"
                    style={{ maxWidth: '124px', height: '34px' }}
                    value={selectedOperator}
                    onChange={(e) => setSelectedOperator(e.target.value)}
                  >
                    <option value="All">All operators</option>
                    {BUS_OPERATORS.map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                  </select>
                  <div className="header-search-box" style={{ height: '34px', flex: 1 }}>
                    <Search size={14} className="header-search-icon" />
                    <input
                      type="text"
                      className="header-search-input"
                      placeholder="Search route"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {filteredRoutes.map((r) => {
                    const opMeta = getOperatorMeta(r.operator);
                    const isExp = expandedRouteId === r.id;
                    return (
                      <div key={r.id} className="pt-route-card">
                        <div
                          className="pt-route-main"
                          onClick={() => setExpandedRouteId(isExp ? null : r.id)}
                        >
                          <div
                            className="pt-route-badge"
                            style={{ background: opMeta.color, color: opMeta.textColor }}
                          >
                            <span className="pt-route-badge-num">{r.code}</span>
                            <span className="pt-route-badge-op">{r.operator}</span>
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '12.5px', fontWeight: 600 }}>
                              {r.origin} <span style={{ color: 'var(--text-tertiary)' }}>⇄</span> {r.destination}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: 2 }}>
                              Route ID: {r.routeId} | 2 Directions · ${r.adultFare.toFixed(1)}
                            </div>
                          </div>
                          {isExp ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </div>

                        {isExp && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', paddingTop: 2 }}>
                            <div className="pt-route-dir-row" onClick={() => openRouteDetail(r, 1)}>
                              <span>
                                <strong>Direction 1:</strong> {r.origin} → {r.destination}
                              </span>
                              <ChevronRight size={14} color="var(--text-accent)" />
                            </div>
                            <div className="pt-route-dir-row" onClick={() => openRouteDetail(r, 2)}>
                              <span>
                                <strong>Direction 2:</strong> {r.destination} → {r.origin}
                              </span>
                              <ChevronRight size={14} color="var(--text-accent)" />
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
                    <h2 className="widget-title">Traffic Incident Affected Bus Services</h2>
                    <span className="tdas-tag high">{BUS_AFFECTED_INCIDENTS.length}</span>
                  </div>
                </div>

                {BUS_AFFECTED_INCIDENTS.map((inc) => {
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
                        gap: '9px',
                      }}
                    >
                      <div
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', gap: '8px' }}
                        onClick={() => setExpandedIncidentId(isExp ? null : inc.id)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                          <div className="news-icon-box" style={{ background: 'rgba(239,68,68,0.16)', color: '#EF6572', marginTop: 0 }}>
                            <AlertTriangle size={16} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '13px', fontWeight: 600 }}>{inc.title}</span>
                              <span className="tdas-tag high">▲ {inc.severity}</span>
                              <span className="tdas-tag updated">{inc.statusTag}</span>
                            </div>
                            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{inc.location}</div>
                            <div className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                              {inc.incidentNumber} | {inc.timestamp}
                            </div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                          <span className="mono" style={{ fontSize: '14px', fontWeight: 700 }}>{inc.routes.length}</span>
                          <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>routes</span>
                          {isExp ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </div>
                      </div>

                      {isExp && (
                        <>
                          <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: '16px' }}>
                            {inc.description}
                          </p>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                            {inc.routes.map((ar) => {
                              const opMeta = getOperatorMeta(ar.operator);
                              const checked = checkedIncRoutes.includes(ar.id);
                              return (
                                <div
                                  key={ar.id}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '7px 8px',
                                    borderRadius: '8px',
                                    background: 'var(--bg-card)',
                                    border: '1px solid var(--border-subtle)',
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setCheckedIncRoutes((prev) =>
                                        prev.includes(ar.id) ? prev.filter((x) => x !== ar.id) : [...prev, ar.id]
                                      )
                                    }
                                    style={{ accentColor: '#0A819B' }}
                                  />
                                  <div
                                    className="pt-route-badge"
                                    style={{
                                      width: 38,
                                      minWidth: 38,
                                      height: 34,
                                      background: opMeta.color,
                                      color: opMeta.textColor,
                                      cursor: 'pointer',
                                    }}
                                    onClick={() => {
                                      const target = BUS_ROUTES_CATALOG.find((x) => x.id === ar.targetRoute) || BUS_ROUTES_CATALOG[0];
                                      openRouteDetail(target, ar.dir);
                                    }}
                                  >
                                    <span style={{ fontSize: '12px' }}>{ar.code}</span>
                                    <span style={{ fontSize: '8px' }}>{ar.operator}</span>
                                  </div>
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                      <span style={{ fontSize: '12px', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {ar.routeName}
                                      </span>
                                      <span className="pt-reroute-pill">Rerouting Required</span>
                                    </div>
                                    <div className="pt-incident-timeline">
                                      {Array.from({ length: 12 }).map((_, idx) => {
                                        const incPos = Math.round((ar.stopAt / ar.totalStops) * 11);
                                        const isInc = idx === incPos;
                                        const served = idx < incPos;
                                        return (
                                          <React.Fragment key={idx}>
                                            <span
                                              className="pt-timeline-dot"
                                              style={{
                                                background: isInc ? '#EF4444' : served ? '#36AEC2' : '#52656E',
                                                transform: isInc ? 'scale(1.35)' : undefined,
                                              }}
                                            />
                                            {idx < 11 && (
                                              <span
                                                className="pt-timeline-line"
                                                style={{ background: idx < incPos ? '#36AEC2' : '#52656E' }}
                                              />
                                            )}
                                          </React.Fragment>
                                        );
                                      })}
                                    </div>
                                    <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                                      Route ID: {ar.routeId} | Direction: {ar.dir} | Incident after stop {ar.stopAt} of {ar.totalStops}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn-primary"
                              style={{ height: '32px', fontSize: '12px' }}
                              onClick={() => {
                                setDiversionBanner(inc);
                                onToast(`Generated bus diversion plan for ${inc.incidentNumber} (${checkedIncRoutes.length} routes).`);
                              }}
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
            onRenderLayers={renderBusMap}
            renderDeps={[activeRoute?.id, routeDirection, selectedStop?.stopId, liveBusOn, tick, diversionBanner?.id]}
            showTrafficToggle={false}
          >
            <div className="map-legend-tl">
              <div className="map-legend-card" style={{ width: '215px', padding: '10px 12px' }}>
                <div style={{ fontSize: '12px', fontWeight: 600 }}>Legend</div>
                {activeRoute ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <span style={{ width: 18, height: 4, borderRadius: 2, background: '#36AEC2' }} />
                    <span>Selected Bus Route / Stops</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Bus size={14} color="#36AEC2" /> Live Bus Locations
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={liveBusOn}
                      className={`tdas-switch ${liveBusOn ? 'on' : ''}`}
                      style={{ transform: 'scale(0.85)' }}
                      onClick={() => setLiveBusOn((v) => !v)}
                    >
                      <span className="tdas-switch-thumb" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {diversionBanner && !activeRoute && (
              <div className="pt-stop-map-popover" style={{ top: '96px', borderColor: '#9381F7' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="infra-chip" style={{ color: '#B1A3FF', borderColor: '#9381F7' }}>
                    AI Diversion Plan · {diversionBanner.incidentNumber}
                  </span>
                  <button type="button" onClick={() => setDiversionBanner(null)} style={{ color: 'var(--text-tertiary)' }}>
                    <X size={14} />
                  </button>
                </div>
                <div style={{ fontSize: '12.5px', lineHeight: '18px', color: 'var(--text-primary)' }}>
                  {diversionBanner.diversionSummary}
                </div>
              </div>
            )}

            {activeRoute && selectedStop && (
              <div className="pt-stop-map-popover">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="pt-stop-num" style={{ background: '#0A819B' }}>
                      {stopsOrdered.findIndex((s) => s.stopId === selectedStop.stopId) + 1}
                    </span>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>{selectedStop.name}</div>
                  </div>
                  <button type="button" onClick={() => setSelectedStop(null)} style={{ color: 'var(--text-tertiary)' }}>
                    <X size={15} />
                  </button>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{selectedStop.address}</div>
                <div>
                  <span className="infra-chip mono">Bus Stop ID: {selectedStop.stopId}</span>
                </div>

                <div style={{ background: 'var(--bg-subcard)', borderRadius: '10px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Next Arrivals</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: 2 }}>
                      <span className="mono" style={{ fontSize: '22px', fontWeight: 700 }}>{selectedStop.eta[0]}</span>
                      <span style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>min</span>
                      <span
                        className="tdas-tag"
                        style={{
                          background: getOperatorMeta(activeRoute.operator).color,
                          color: getOperatorMeta(activeRoute.operator).textColor,
                        }}
                      >
                        {activeRoute.operator}
                      </span>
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
