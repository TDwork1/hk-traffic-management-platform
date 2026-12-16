import React, { useState, useCallback } from 'react';
import { HelpCircle, ChevronRight, CarFront, Milestone, Clock } from 'lucide-react';
import { TrafficGauge, SpeedGauge } from './Icons';
import CsdiMapCanvas from './CsdiMapCanvas';
import { HK_STRATEGIC_ROUTES } from '../data/trafficPerfData';
import {
  BRIDGE_TUNNEL_JOURNEY_TIME,
  SPECIAL_TRAFFIC_NEWS,
  getTrafficColor,
} from '../data/hkData';

const TIME_MODES = ['Real-time', 'Typical', 'Yesterday', 'Same day 1 week before'];
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function StrategicRoadOverview({
  language,
  effectiveTheme,
  colorAssistMode,
  onOpenRouteDetail,
  onOpenIncidentModal,
  onToast,
}) {
  const [timeMode, setTimeMode] = useState('Typical');
  const [dayIdx, setDayIdx] = useState(0);
  const [hourVal, setHourVal] = useState(12);
  const [incTab, setIncTab] = useState('incidents');
  const [crossingTab, setCrossingTab] = useState('Tunnel');
  const [highlightedRouteId, setHighlightedRouteId] = useState('route-1');
  const [flyTarget, setFlyTarget] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [trafficLayerOn, setTrafficLayerOn] = useState(true);

  // Peak hour multiplier driven by the Typical 00:00-24:00 scrubber
  const peakFactor =
    hourVal >= 7 && hourVal <= 9
      ? 1.55
      : hourVal >= 17 && hourVal <= 19
      ? 1.72
      : hourVal >= 0 && hourVal <= 5
      ? 0.55
      : 1.0;

  const overviewCi = Number(Math.min(9.5, 1.5 * peakFactor).toFixed(1));
  const overviewSpd = Number(Math.max(22, 62.9 / Math.pow(peakFactor, 0.55)).toFixed(1));

  const filteredCrossings = BRIDGE_TUNNEL_JOURNEY_TIME.filter((c) => c.category === crossingTab);

  const renderStrategicMap = useCallback(
    (L, group) => {
      if (!trafficLayerOn) return;

      HK_STRATEGIC_ROUTES.forEach((route) => {
        const isSel = route.id === highlightedRouteId;
        const coords = route.exits.map((e) => [e.lat, e.lng]);

        if (isSel) {
          L.polyline(coords, {
            color: '#FFFFFF',
            weight: 10,
            opacity: 0.85,
            lineCap: 'round',
          }).addTo(group);
        }

        for (let i = 0; i < route.exits.length - 1; i++) {
          const seg = L.polyline(
            [
              [route.exits[i].lat, route.exits[i].lng],
              [route.exits[i + 1].lat, route.exits[i + 1].lng],
            ],
            {
              color: getTrafficColor(route.exits[i].level, colorAssistMode),
              weight: isSel ? 5.5 : 3.2,
              opacity: isSel ? 0.98 : 0.65,
              lineCap: 'round',
            }
          ).addTo(group);
          seg.bindTooltip(`<strong>${route.name}</strong> · ${route.corridorName}`, { sticky: true });
          seg.on('click', () => setHighlightedRouteId(route.id));
        }
      });

      // Incident & roadwork pins on strategic corridors
      SPECIAL_TRAFFIC_NEWS.forEach((inc) => {
        const icon = L.divIcon({
          className: 'tdas-incident-marker',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<svg width="28" height="28" viewBox="0 0 32 32">
            <circle cx="16" cy="16" r="13" fill="${inc.severity === 'High' ? '#EF4444' : '#F2A93B'}" stroke="#FFFFFF" stroke-width="2"/>
            <rect x="14.9" y="9" width="2.2" height="9" rx="1" fill="#FFFFFF"/>
            <circle cx="16" cy="21.8" r="1.5" fill="#FFFFFF"/>
          </svg>`,
        });
        L.marker([inc.lat, inc.lng], { icon })
          .on('click', () => onOpenIncidentModal(inc))
          .addTo(group);
      });
    },
    [highlightedRouteId, colorAssistMode, trafficLayerOn, onOpenIncidentModal]
  );

  return (
    <div className="tp-page">
      {/* Time Mode Pills */}
      <div className="tp-time-pills">
        {TIME_MODES.map((m) => (
          <button
            key={m}
            type="button"
            className={`tp-pill ${timeMode === m ? 'active' : ''}`}
            onClick={() => setTimeMode(m)}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="tp-split">
        {/* Left Analytics Column (~50%) */}
        <div className={`tp-left-half ${mapExpanded ? 'hidden' : ''}`}>
          {/* Typical Day-of-Week & 00:00–24:00 Time Scrubber Bar (matching step_216_shot_1) */}
          <div className="typical-scrubber-bar">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600 }}>{DAY_NAMES[dayIdx]}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div className="dow-pills">
                  {DAYS.map((d, i) => (
                    <button
                      key={`${d}-${i}`}
                      type="button"
                      className={`dow-btn ${dayIdx === i ? 'active' : ''}`}
                      onClick={() => setDayIdx(i)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <span
                  className="mono"
                  style={{
                    fontSize: '12px',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: 'var(--bg-subcard)',
                    border: '1px solid var(--border-default)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Clock size={12} color="var(--primary-400)" /> {String(hourVal).padStart(2, '0')}:00
                </span>
              </div>
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <input
                type="range"
                min="0"
                max="23"
                value={hourVal}
                onChange={(e) => setHourVal(Number(e.target.value))}
                aria-label="Typical hour of day"
                style={{ width: '100%', accentColor: '#0A819B', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-tertiary)', fontFamily: 'Roboto Mono, monospace' }}>
                <span>00:00</span><span>04:00</span><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span><span>24:00</span>
              </div>
            </div>
          </div>

          {/* Row 1: Traffic Condition Overview Gauges + Incidents & Roadworks */}
          <div className="tp-grid-2-uneven">
            <section className="widget-card">
              <div className="widget-header">
                <div className="widget-title-group">
                  <h2 className="widget-title">Traffic Condition Overview</h2>
                  <span className="info-trigger" title="Aggregate strategic network congestion index and speed">
                    <HelpCircle size={14} />
                  </span>
                </div>
              </div>
              <div className="tp-gauge-pair">
                <div className="tp-gauge-box">
                  <span className="tp-gauge-label">Congestion Index</span>
                  <TrafficGauge value={overviewCi} max={10} colorAssist={colorAssistMode} />
                  <div className="tp-gauge-big">{overviewCi}</div>
                  <span className="tp-gauge-sub">{overviewCi < 3 ? 'Free-flow' : overviewCi < 5 ? 'Slow-moving' : 'Congested'}</span>
                </div>
                <div className="tp-gauge-box">
                  <span className="tp-gauge-label">Average Speed (km/h)</span>
                  <SpeedGauge value={overviewSpd} max={80} />
                  <div className="tp-gauge-big">{overviewSpd}</div>
                  <span className="tp-gauge-sub">{overviewSpd > 50 ? 'Free-flow' : 'Moderate Flow'}</span>
                </div>
              </div>
            </section>

            <section className="widget-card">
              <h2 className="widget-title">Incidents & Roadworks</h2>
              <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '6px' }}>
                <button
                  type="button"
                  onClick={() => setIncTab('incidents')}
                  style={{
                    fontSize: '12px',
                    fontWeight: incTab === 'incidents' ? 600 : 400,
                    color: incTab === 'incidents' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                  }}
                >
                  Incidents <span className="tdas-tag high">2</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncTab('roadworks')}
                  style={{
                    fontSize: '12px',
                    fontWeight: incTab === 'roadworks' ? 600 : 400,
                    color: incTab === 'roadworks' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                  }}
                >
                  Roadworks <span className="tdas-tag medium">1</span>
                </button>
              </div>
              <div
                className="news-item"
                style={{ padding: '10px' }}
                onClick={() => onOpenIncidentModal(SPECIAL_TRAFFIC_NEWS[incTab === 'incidents' ? 0 : 2])}
              >
                <div className="news-body">
                  <div className="news-top-tags">
                    <div className="tag-row">
                      <span className="tdas-tag high">▲ High</span>
                      <span className="tdas-tag new">New</span>
                    </div>
                    <span className="ongoing-pill"><span className="ongoing-dot" /> Ongoing 1h 20m</span>
                  </div>
                  <div className="news-title">{incTab === 'incidents' ? 'Traffic Accident' : 'Scheduled Roadworks'}</div>
                  <div className="news-location">{incTab === 'incidents' ? 'Aberdeen Tunnel' : 'Gloucester Road Flyover'}</div>
                  <div className="news-footer">
                    <span className="news-time mono">28 Jul 2026 14:42:00</span>
                    <span className="news-link">View details <ChevronRight size={12} /></span>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Row 2: Bridge/Tunnel Journey Time + Strategic Route Congestion Index */}
          <div className="tp-grid-2">
            <section className="widget-card">
              <h3 className="widget-title">Bridge/Tunnel Journey Time</h3>
              <div className="segmented-control" style={{ gridTemplateColumns: '1fr 1fr' }}>
                {['Tunnel', 'Bridge'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    className={`segmented-btn ${crossingTab === tab ? 'active' : ''}`}
                    onClick={() => setCrossingTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div className="tunnel-list">
                {filteredCrossings.map((item) => (
                  <div
                    key={item.id}
                    className="tunnel-card"
                    onClick={() => {
                      setFlyTarget({ lat: item.lat, lng: item.lng, zoom: 13.8, ts: Date.now() });
                      onToast(`Centered map on ${item.name}`);
                    }}
                  >
                    <div className="tunnel-name-row">
                      {item.category === 'Tunnel' ? (
                        <CarFront size={14} color="var(--primary-300)" />
                      ) : (
                        <Milestone size={14} color="var(--primary-300)" />
                      )}
                      <span>{item.name}</span>
                    </div>
                    <div className="tunnel-dirs">
                      {[item.dirA, item.dirB].map((d) => (
                        <div key={d.to}>
                          <div className="tunnel-dir-label">{d.to}</div>
                          <div className="tunnel-dir-val">
                            <span>{(d.time * peakFactor).toFixed(1)} min</span>
                            <span style={{ fontSize: '10.5px', color: d.dir === 'up' ? 'var(--red-500)' : 'var(--green-400)' }}>
                              {d.dir === 'up' ? '↑' : '↓'} {d.delta.toFixed(1)}%
                            </span>
                          </div>
                          <div className="tunnel-dir-speed">Avg. {(d.speed / Math.sqrt(peakFactor)).toFixed(1)} km/h</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="widget-card">
              <h3 className="widget-title">Strategic Route Congestion Index</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                {HK_STRATEGIC_ROUTES.map((route) => {
                  const isSel = route.id === highlightedRouteId;
                  return (
                    <div
                      key={route.id}
                      className={`infra-item-card ${isSel ? 'selected' : ''}`}
                      onClick={() => {
                        setHighlightedRouteId(route.id);
                        const mid = route.exits[Math.floor(route.exits.length / 2)];
                        setFlyTarget({ lat: mid.lat, lng: mid.lng, zoom: 12.2, ts: Date.now() });
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span className="route-shield" style={{ background: route.badgeColor }}>{route.routeNo}</span>
                          <span style={{ fontSize: '13.5px', fontWeight: 600 }}>{route.name}</span>
                        </div>
                        <button
                          type="button"
                          className="news-link"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenRouteDetail(route.id);
                          }}
                        >
                          Details <ChevronRight size={12} />
                        </button>
                      </div>

                      {[route.dirB, route.dirA].map((dir) => (
                        <div key={dir.label} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>{dir.label}</span>
                            <span className="mono" style={{ fontWeight: 700 }}>
                              {(dir.congestion * peakFactor).toFixed(1)}{' '}
                              <span style={{ fontSize: '10.5px', color: dir.delta <= 0 ? 'var(--green-400)' : 'var(--red-500)' }}>
                                {dir.delta <= 0 ? '↓' : '↑'} {Math.abs(dir.delta)}%
                              </span>
                            </span>
                          </div>
                          <div style={{ display: 'flex', height: '4px', borderRadius: '999px', overflow: 'hidden', gap: '1.5px' }}>
                            {dir.segments.map((s, idx) => (
                              <div key={idx} style={{ flex: 1, background: getTrafficColor(s, colorAssistMode) }} />
                            ))}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                            <span className="mono">{(dir.journeyTime * peakFactor).toFixed(1)} min</span>
                            <span className="mono">Avg. {(dir.speed / Math.sqrt(peakFactor)).toFixed(1)} km/h</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        {/* Right Interactive Strategic Network Map */}
        <div className="tp-right-map">
          <CsdiMapCanvas
            language={language}
            effectiveTheme={effectiveTheme}
            center={[22.312, 114.175]}
            zoom={11.8}
            expanded={mapExpanded}
            onToggleExpand={() => setMapExpanded((v) => !v)}
            flyTarget={flyTarget}
            onRenderLayers={renderStrategicMap}
            renderDeps={[highlightedRouteId, colorAssistMode, hourVal]}
            trafficLayerOn={trafficLayerOn}
            onToggleTrafficLayer={() => setTrafficLayerOn((v) => !v)}
          />
        </div>
      </div>
    </div>
  );
}
