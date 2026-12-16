import React, { useState, useCallback, useEffect } from 'react';
import {
  CarTaxiFront,
  ArrowRight,
  HelpCircle,
  Download,
  Map as MapIcon,
  Flame,
  Radio,
  Smartphone,
  Clock,
  TrendingUp,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  TAXI_FLEET_TYPES,
  TAXI_OCCUPANCY_BREAKDOWN,
  TAXI_24H_PROFILE,
  TAXI_OD_CORRIDORS,
  TAXI_OD_MATRIX,
  TAXI_DISTRICT_DISTRIBUTION,
  TAXI_HUB_QUEUES,
  LIVE_MULTIMODAL_FLEET,
} from '../data/publicTransportData';

// Generate smooth curved Bezier-like intermediate points between Origin and Destination for O-D Flow Arcs
function buildArcCoords(from, to) {
  const pts = [];
  const midLat = (from[0] + to[0]) / 2 + (to[1] - from[1]) * 0.16;
  const midLng = (from[1] + to[1]) / 2 - (to[0] - from[0]) * 0.16;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const lat = (1 - t) * (1 - t) * from[0] + 2 * (1 - t) * t * midLat + t * t * to[0];
    const lng = (1 - t) * (1 - t) * from[1] + 2 * (1 - t) * t * midLng + t * t * to[1];
    pts.push([lat, lng]);
  }
  return pts;
}

export default function TaxiAnalyticsView({ language, effectiveTheme, onToast }) {
  const [fleetType, setFleetType] = useState('all');
  const [mapMode, setMapMode] = useState('od'); // 'od' | 'density' | 'live'
  const [selectedOdId, setSelectedOdId] = useState('od-1');
  const [odViewMode, setOdViewMode] = useState('corridors'); // 'corridors' | 'matrix'
  const [tick, setTick] = useState(0);
  const [mapExpanded, setMapExpanded] = useState(false);

  useEffect(() => {
    if (mapMode !== 'live') return;
    const iv = setInterval(() => setTick((t) => t + 1), 2400);
    return () => clearInterval(iv);
  }, [mapMode]);

  const activeFleet = TAXI_FLEET_TYPES.find((f) => f.id === fleetType) || TAXI_FLEET_TYPES[0];
  const filteredOd = TAXI_OD_CORRIDORS.filter(
    (c) => fleetType === 'all' || fleetType === 'premium' || c.fleet === fleetType
  );

  // Render Taxi O-D Flow Arcs, District Density & Shortage Hotspots, or Live Occupancy GPS on CSDI Map
  const renderTaxiMap = useCallback(
    (L, group) => {
      if (mapMode === 'od') {
        filteredOd.forEach((od) => {
          const isSel = od.id === selectedOdId;
          const arc = buildArcCoords(od.fromCoord, od.toCoord);

          if (isSel) {
            L.polyline(arc, {
              color: '#FFFFFF',
              weight: 9,
              opacity: 0.45,
              lineCap: 'round',
            }).addTo(group);
          }

          L.polyline(arc, {
            color: od.color,
            weight: isSel ? 5.5 : 3,
            opacity: isSel ? 0.98 : 0.62,
            dashArray: isSel ? null : '6 5',
            lineCap: 'round',
          })
            .bindTooltip(
              `<strong>${od.origin} → ${od.destination}</strong><br/>Daily Trips: <strong class="mono">${od.dailyTrips.toLocaleString()}</strong> · Avg Fare: <strong class="mono">HK$${od.avgFareHkd}</strong> · ${od.avgMin} min`,
              { sticky: true }
            )
            .on('click', () => setSelectedOdId(od.id))
            .addTo(group);

          L.circleMarker(od.fromCoord, {
            radius: isSel ? 7 : 5,
            fillColor: '#00DA89',
            color: '#FFFFFF',
            weight: 2,
            fillOpacity: 0.95,
          })
            .bindTooltip(`Origin: ${od.origin}`)
            .addTo(group);

          L.circleMarker(od.toCoord, {
            radius: isSel ? 7 : 5,
            fillColor: od.color,
            color: '#FFFFFF',
            weight: 2,
            fillOpacity: 0.95,
          })
            .bindTooltip(`Destination: ${od.destination}`)
            .addTo(group);
        });
        return;
      }

      if (mapMode === 'density') {
        TAXI_DISTRICT_DISTRIBUTION.forEach((d) => {
          const total = d.occupied + d.vacant;
          const col =
            d.status === 'Shortage'
              ? '#EF4444'
              : d.status === 'Tight'
              ? '#F59E0B'
              : d.status === 'Surplus'
              ? '#36AEC2'
              : '#10B981';

          L.circle([d.lat, d.lng], {
            radius: 750 + total * 0.45,
            color: col,
            weight: 2,
            fillColor: col,
            fillOpacity: 0.34,
          })
            .bindTooltip(
              `<strong>${d.name}</strong> (${d.status})<br/>Occupied: <strong class="mono">${d.occupied}</strong> · Vacant: <strong class="mono">${d.vacant}</strong><br/>Unmet E-Hail Req: <strong class="mono">${d.unmetReq}/15m</strong>`
            )
            .addTo(group);

          const shortName = d.name.replace(' District', '').replace(' / Kai Tak', '').replace(' & Western', '');
          const lbl = L.divIcon({
            className: 'taxi-dist-lbl',
            iconSize: [112, 32],
            iconAnchor: [56, 16],
            html: `<div style="text-align:center;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.95);font-family:Roboto Mono,monospace;font-size:11px;font-weight:700;line-height:1.15;">${total}<div style="font-family:Roboto,sans-serif;font-size:9.5px;font-weight:600;white-space:nowrap;">${shortName}</div></div>`,
          });
          L.marker([d.lat, d.lng], { icon: lbl, interactive: false }).addTo(group);
        });
        return;
      }

      // Live Occupancy GPS Mode
      LIVE_MULTIMODAL_FLEET.filter((v) => v.mode === 'taxi').forEach((tx, idx) => {
        const lat = tx.lat + Math.sin((tick + idx * 1.4) * 0.5) * 0.0018;
        const lng = tx.lng + Math.cos((tick + idx * 1.2) * 0.5) * 0.002;
        const isVacant = tx.load === 'Vacant';
        L.circleMarker([lat, lng], {
          radius: 7,
          fillColor: isVacant ? '#00DA89' : '#EF4444',
          color: '#FFFFFF',
          weight: 2,
          fillOpacity: 0.96,
        })
          .bindTooltip(`<strong>${tx.label}</strong> (${tx.load})<br/>${tx.route} · ${tx.speed} km/h`)
          .addTo(group);
      });

      TAXI_HUB_QUEUES.forEach((hub) => {
        const icon = L.divIcon({
          className: 'taxi-hub-pin',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<div style="width:28px;height:28px;border-radius:7px;background:${hub.status === 'Shortage' ? '#EF4444' : '#0A819B'};border:2px solid #fff;color:#fff;font-family:Roboto Mono,monospace;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(0,0,0,0.5);">T</div>`,
        });
        L.marker([hub.lat, hub.lng], { icon })
          .bindTooltip(`<strong>${hub.name}</strong><br/>Taxis in Queue: <strong class="mono">${hub.taxisWaiting}</strong> · Pax Wait: <strong class="mono">${hub.paxWaitMin} min</strong>`)
          .addTo(group);
      });
    },
    [mapMode, filteredOd, selectedOdId, tick]
  );

  // Donut calculations for Occupancy Status
  const donutR = 38;
  const donutC = 2 * Math.PI * donutR;
  let donutAcc = 0;

  return (
    <div className="tp-page">
      {/* Fleet Type Filter Strip + Top KPIs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <div className="infra-tabs-row">
          {TAXI_FLEET_TYPES.map((f) => (
            <button
              key={f.id}
              type="button"
              id={`taxi-fleet-${f.id}`}
              className={`infra-cat-pill ${fleetType === f.id ? 'active' : ''}`}
              onClick={() => setFleetType(f.id)}
            >
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: f.color }} />
              <span>{f.label}</span>
              <span className="mono" style={{ fontSize: '11px', opacity: 0.8 }}>
                ({f.licensed.toLocaleString()})
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn-pill-outline"
          style={{ height: '30px', fontSize: '12px' }}
          onClick={() => onToast(`Exported ${activeFleet.label} Taxi Analytics report as CSV.`)}
        >
          <Download size={13} /> Export Telemetry
        </button>
      </div>

      {/* Top 4 Fancy Taxi KPI Cards */}
      <div className="tp-grid-4" style={{ flexShrink: 0 }}>
        <div className="tp-spark-card" style={{ padding: '10px 14px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Active Fleet Online</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '7px' }}>
            <span className="mono" style={{ fontSize: '21px', fontWeight: 700 }}>
              {activeFleet.active.toLocaleString()}
            </span>
            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
              / {activeFleet.licensed.toLocaleString()}
            </span>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--green-400)' }}>
            {((activeFleet.active / activeFleet.licensed) * 100).toFixed(1)}% fleet utilization
          </span>
        </div>

        <div className="tp-spark-card" style={{ padding: '10px 14px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Live Occupancy Rate</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '7px' }}>
            <span className="mono" style={{ fontSize: '21px', fontWeight: 700, color: '#EF6572' }}>68.4%</span>
            <span className="mono" style={{ fontSize: '11.5px', color: '#00DA89' }}>
              {activeFleet.vacant.toLocaleString()} vacant
            </span>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>E-Hail 34.2% · Street-Hail 65.8%</span>
        </div>

        <div className="tp-spark-card" style={{ padding: '10px 14px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Avg Trip Fare & Revenue</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '7px' }}>
            <span className="mono" style={{ fontSize: '21px', fontWeight: 700 }}>HK$76.4</span>
            <span className="kpi-card-delta positive">↑ 4.2%</span>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>6.8 km avg · HK$1,840 / shift</span>
        </div>

        <div className="tp-spark-card" style={{ padding: '10px 14px' }}>
          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Unmet E-Hail Demand</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '7px' }}>
            <span className="mono" style={{ fontSize: '21px', fontWeight: 700, color: '#F59E0B' }}>412</span>
            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>req / 15m</span>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--red-400)' }}>Hotspots: Central, TST, CWB</span>
        </div>
      </div>

      <div className="tp-split">
        {/* Left Scrollable Taxi Analytics Column (~48%) */}
        <div className={`tp-left-half ${mapExpanded ? 'hidden' : ''}`} style={{ width: '48%', minWidth: '450px' }}>
          {/* 1. Occupancy Status Donut + 24h Shift-Change Profile */}
          <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <h2 className="widget-title">Occupancy Status & 24h Shift-Change Profile</h2>
                <span className="info-trigger" title="Real-time meter occupancy breakdown and 24-hour supply dips at HK's 04:00 and 16:00 taxi shift changeovers">
                  <HelpCircle size={14} />
                </span>
              </div>
              <span className="infra-chip"><Smartphone size={11} /> E-Hail 34.2%</span>
            </div>

            <div className="tp-grid-2" style={{ alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <svg width="96" height="96" viewBox="0 0 96 96">
                  {TAXI_OCCUPANCY_BREAKDOWN.map((seg) => {
                    const dash = (seg.pct / 100) * donutC;
                    const offset = -donutAcc;
                    donutAcc += dash;
                    return (
                      <circle
                        key={seg.key}
                        cx="48"
                        cy="48"
                        r={donutR}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="10"
                        strokeDasharray={`${dash} ${donutC}`}
                        strokeDashoffset={offset}
                        transform="rotate(-90 48 48)"
                      />
                    );
                  })}
                  <text x="48" y="45" textAnchor="middle" fontSize="9" fill="var(--text-tertiary)">Occupied</text>
                  <text x="48" y="60" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--text-primary)" fontFamily="Roboto Mono, monospace">
                    68.4%
                  </text>
                </svg>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: 1, fontSize: '11.5px' }}>
                  {TAXI_OCCUPANCY_BREAKDOWN.map((s) => (
                    <div key={s.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
                        <span className="dist-swatch" style={{ background: s.color }} />
                        {s.label.split(' ')[0]}
                      </span>
                      <span className="mono" style={{ fontWeight: 600 }}>{s.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 24h Shift-Change Stacked Bar Chart */}
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginBottom: '4px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Hourly Occupancy vs Shift Dip</span>
                  <span style={{ color: '#F59E0B' }}>04:00 & 16:00 Shift</span>
                </div>
                <svg viewBox="0 0 250 94" style={{ width: '100%', height: 'auto' }}>
                  {TAXI_24H_PROFILE.map((b, i) => {
                    const x = 6 + i * 20;
                    const hOcc = (b.occ / 100) * 74;
                    const hVac = (b.vac / 100) * 74;
                    const hSh = (b.shift / 100) * 74;
                    return (
                      <g key={b.hr}>
                        <rect x={x} y={76 - hOcc} width="13" height={hOcc} fill="#EF4444" rx="1" />
                        <rect x={x} y={76 - hOcc - hVac} width="13" height={hVac} fill="#00DA89" rx="1" />
                        <rect x={x} y={76 - hOcc - hVac - hSh} width="13" height={hSh} fill="#F59E0B" rx="1" />
                        <text x={x + 6.5} y="89" textAnchor="middle" fontSize="7.5" fill="var(--text-tertiary)" fontFamily="Roboto Mono, monospace">
                          {b.hr}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </section>

          {/* 2. Origin-Destination (O-D) Flow Analysis (Corridors + 6x6 Matrix Toggle) */}
          <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <h2 className="widget-title">Origin–Destination (O-D) Flow Analysis</h2>
                <span className="info-trigger" title="Click any O-D corridor to highlight its flow arc on the Hong Kong CSDI map">
                  <HelpCircle size={14} />
                </span>
              </div>
              <div className="cmp-mode-group">
                <button
                  type="button"
                  className={`cmp-mode-btn ${odViewMode === 'corridors' ? 'active' : ''}`}
                  style={{ height: '24px', padding: '0 8px' }}
                  onClick={() => setOdViewMode('corridors')}
                >
                  Top Flows
                </button>
                <button
                  type="button"
                  className={`cmp-mode-btn ${odViewMode === 'matrix' ? 'active' : ''}`}
                  style={{ height: '24px', padding: '0 8px' }}
                  onClick={() => setOdViewMode('matrix')}
                >
                  6×6 Matrix
                </button>
              </div>
            </div>

            {odViewMode === 'corridors' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {filteredOd.map((od) => {
                  const isSel = od.id === selectedOdId;
                  return (
                    <div
                      key={od.id}
                      className={`infra-item-card ${isSel ? 'selected' : ''}`}
                      style={{ padding: '9px 11px', gap: '5px' }}
                      onClick={() => {
                        setSelectedOdId(od.id);
                        setMapMode('od');
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '12.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <span className="dist-swatch" style={{ background: od.color }} />
                          {od.origin} <ArrowRight size={12} color="var(--text-tertiary)" /> {od.destination}
                        </span>
                        <span className="mono" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-accent)' }}>
                          {od.dailyTrips.toLocaleString()} <span style={{ fontSize: '10px', fontWeight: 400 }}>trips/d</span>
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '14px', fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        <span>Avg Fare: <strong className="mono" style={{ color: 'var(--text-primary)' }}>HK${od.avgFareHkd}</strong></span>
                        <span>Dist: <strong className="mono">{od.avgKm} km</strong></span>
                        <span>Duration: <strong className="mono">{od.avgMin} min</strong></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginBottom: '6px' }}>
                  Daily Origin (Rows) → Destination (Columns) Trips (in thousands)
                </div>
                <div className="od-matrix-grid">
                  <span />
                  {TAXI_OD_MATRIX.zones.map((z) => (
                    <span key={z} style={{ textAlign: 'center', color: 'var(--text-secondary)', fontWeight: 600 }}>{z}</span>
                  ))}
                  {TAXI_OD_MATRIX.zones.map((rowZ, rIdx) => (
                    <React.Fragment key={rowZ}>
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 600, display: 'flex', alignItems: 'center' }}>{rowZ}</span>
                      {TAXI_OD_MATRIX.values[rIdx].map((val, cIdx) => {
                        const alpha = Math.min(0.92, 0.16 + (val / 55) * 0.78);
                        return (
                          <div
                            key={`${rIdx}-${cIdx}`}
                            className="od-matrix-cell"
                            style={{ background: `rgba(10, 129, 155, ${alpha.toFixed(2)})` }}
                            title={`${rowZ} → ${TAXI_OD_MATRIX.zones[cIdx]}: ${val}k daily taxi trips`}
                          >
                            {val.toFixed(1)}
                          </div>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 3. Taxi Distribution Across Hong Kong Districts */}
          <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <h2 className="widget-title">Taxi Distribution by District & Demand Balance</h2>
              </div>
              <button
                type="button"
                className="news-link"
                onClick={() => setMapMode('density')}
              >
                Show Density Map
              </button>
            </div>
            <table className="tp-table">
              <thead>
                <tr>
                  <th>District</th>
                  <th>Occupied / Vacant</th>
                  <th style={{ textAlign: 'right' }}>Unmet Req</th>
                  <th style={{ textAlign: 'right' }}>Balance</th>
                </tr>
              </thead>
              <tbody>
                {TAXI_DISTRICT_DISTRIBUTION.map((d) => {
                  const tot = d.occupied + d.vacant;
                  const occPct = (d.occupied / tot) * 100;
                  return (
                    <tr key={d.id} onClick={() => setMapMode('density')}>
                      <td style={{ fontWeight: 500 }}>{d.name}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div className="dist-bar" style={{ width: '90px', height: '6px' }}>
                            <div style={{ width: `${occPct}%`, background: '#EF4444' }} />
                            <div style={{ width: `${100 - occPct}%`, background: '#00DA89' }} />
                          </div>
                          <span className="mono" style={{ fontSize: '11px' }}>
                            {d.occupied}/{d.vacant}
                          </span>
                        </div>
                      </td>
                      <td className="mono" style={{ textAlign: 'right', color: d.unmetReq > 60 ? '#FA8B94' : 'var(--text-secondary)' }}>
                        {d.unmetReq}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span className={`tdas-tag ${d.status === 'Shortage' ? 'high' : d.status === 'Tight' ? 'medium' : 'new'}`}>
                          {d.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* 4. Airport & Cross-Boundary Taxi Stand Queue Monitor */}
          <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <Clock size={15} color="var(--primary-400)" />
                <h2 className="widget-title">Airport, HSR & Cross-Boundary Taxi Queues</h2>
              </div>
              <span className="infra-chip"><TrendingUp size={11} /> Live Stand Telemetry</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {TAXI_HUB_QUEUES.map((hub) => (
                <div
                  key={hub.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: 'var(--bg-subcard)',
                    padding: '8px 11px',
                    borderRadius: '9px',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                  onClick={() => setMapMode('live')}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{hub.name}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                      Queue: <strong className="mono">{hub.taxisWaiting}</strong> taxis waiting
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="mono" style={{ fontWeight: 700 }}>{hub.paxWaitMin} min wait</span>
                    <span className={`tdas-tag ${hub.status === 'Shortage' ? 'high' : hub.status === 'Busy' ? 'medium' : 'new'}`}>
                      {hub.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Interactive Taxi Analytics CSDI Map */}
        <div className="tp-right-map">
          <div className="cmp-map-header">
            <span style={{ fontSize: '14px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <CarTaxiFront size={16} color="var(--primary-400)" /> Hong Kong Taxi Spatial Analytics
            </span>
            <div className="cmp-mode-group">
              <button
                type="button"
                id="taxi-map-od"
                className={`cmp-mode-btn ${mapMode === 'od' ? 'active' : ''}`}
                onClick={() => setMapMode('od')}
              >
                <MapIcon size={13} /> O-D Flow Arcs
              </button>
              <button
                type="button"
                id="taxi-map-density"
                className={`cmp-mode-btn ${mapMode === 'density' ? 'active' : ''}`}
                onClick={() => setMapMode('density')}
              >
                <Flame size={13} /> District Density
              </button>
              <button
                type="button"
                id="taxi-map-live"
                className={`cmp-mode-btn ${mapMode === 'live' ? 'active' : ''}`}
                onClick={() => setMapMode('live')}
              >
                <Radio size={13} /> Live Occupancy GPS
              </button>
            </div>
          </div>

          <div style={{ flex: 1, minHeight: 0 }}>
            <CsdiMapCanvas
              language={language}
              effectiveTheme={effectiveTheme}
              center={[22.305, 114.172]}
              zoom={12}
              expanded={mapExpanded}
              onToggleExpand={() => setMapExpanded((v) => !v)}
              onRenderLayers={renderTaxiMap}
              renderDeps={[mapMode, fleetType, selectedOdId, tick]}
              showTrafficToggle={false}
            >
              <div className="map-legend-tl">
                <div className="map-legend-card" style={{ width: 'auto', padding: '8px 12px', flexDirection: 'row', gap: '10px', fontSize: '11.5px' }}>
                  {mapMode === 'od' ? (
                    <>
                      <span><span style={{ color: '#00DA89' }}>●</span> Origin Hub</span>
                      <span><span style={{ color: '#EF4444' }}>━━</span> Flow Volume Arc</span>
                    </>
                  ) : mapMode === 'density' ? (
                    <>
                      <span><span style={{ color: '#EF4444' }}>●</span> Shortage</span>
                      <span><span style={{ color: '#F59E0B' }}>●</span> Tight</span>
                      <span><span style={{ color: '#10B981' }}>●</span> Balanced</span>
                      <span><span style={{ color: '#36AEC2' }}>●</span> Surplus</span>
                    </>
                  ) : (
                    <>
                      <span><span style={{ color: '#00DA89' }}>●</span> Vacant Taxi</span>
                      <span><span style={{ color: '#EF4444' }}>●</span> Occupied Taxi</span>
                      <span><strong style={{ color: '#36AEC2' }}>[T]</strong> Hub Queue</span>
                    </>
                  )}
                </div>
              </div>
            </CsdiMapCanvas>
          </div>
        </div>
      </div>
    </div>
  );
}
