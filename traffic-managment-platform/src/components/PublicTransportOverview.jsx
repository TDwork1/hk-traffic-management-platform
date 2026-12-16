import React, { useState, useEffect, useCallback } from 'react';
import {
  TrainFront,
  Bus,
  CarTaxiFront,
  TramFront,
  Download,
  ChevronRight,
  HelpCircle,
  Pause,
  Play,
  X,
  Radio,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  PT_MODE_OVERVIEW,
  MTTD_MONTHLY_STATS,
  MTTD_YOY_SUMMARY,
  LIVE_MULTIMODAL_FLEET,
} from '../data/publicTransportData';
import { MTR_LINES } from '../data/hkData';

const MODE_ICONS = {
  mtr: TrainFront,
  bus: Bus,
  gmb: Bus,
  taxi: CarTaxiFront,
  lrt: TramFront,
  tram: TramFront,
};

export default function PublicTransportOverview({
  language,
  effectiveTheme,
  onSelectPtTab,
  onToast,
}) {
  const [liveRunning, setLiveRunning] = useState(true);
  const [tick, setTick] = useState(0);
  const [enabledModes, setEnabledModes] = useState({
    mtr: true,
    bus: true,
    gmb: true,
    taxi: true,
    lrt: true,
    tram: true,
  });
  const [mttdFilter, setMttdFilter] = useState('all');
  const [mttdHover, setMttdHover] = useState(null);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);

  // Smooth real-time GPS vehicle movement simulation every 2.4s
  useEffect(() => {
    if (!liveRunning) return;
    const iv = setInterval(() => setTick((n) => n + 1), 2400);
    return () => clearInterval(iv);
  }, [liveRunning]);

  const toggleMode = (id) =>
    setEnabledModes((prev) => ({ ...prev, [id]: !prev[id] }));

  // Render live animated multi-modal vehicles + MTR rails on CSDI Hong Kong Map
  const renderLiveTransitMap = useCallback(
    (L, group) => {
      if (enabledModes.mtr) {
        MTR_LINES.forEach((line) => {
          L.polyline(line.coords, {
            color: line.color,
            weight: 2.8,
            opacity: 0.55,
            dashArray: '5 4',
          }).addTo(group);
        });
      }

      LIVE_MULTIMODAL_FLEET.forEach((veh, idx) => {
        if (!enabledModes[veh.mode]) return;
        const dLat = Math.sin((tick + idx * 1.3) * 0.45) * 0.0014;
        const dLng = Math.cos((tick + idx * 1.7) * 0.45) * 0.0016;
        const lat = veh.lat + dLat;
        const lng = veh.lng + dLng;

        const badgeLetter =
          veh.mode === 'mtr'
            ? 'M'
            : veh.mode === 'bus'
            ? 'B'
            : veh.mode === 'gmb'
            ? 'G'
            : veh.mode === 'taxi'
            ? 'T'
            : veh.mode === 'lrt'
            ? 'L'
            : 'TR';

        const icon = L.divIcon({
          className: 'pt-live-marker',
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          html: `<div style="width:24px;height:24px;border-radius:${veh.mode === 'taxi' ? '50%' : '6px'};background:${veh.color};border:2px solid #FFFFFF;color:#FFFFFF;font-family:Roboto Mono,monospace;font-size:9.5px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.55);">${badgeLetter}</div>`,
        });

        L.marker([lat, lng], { icon })
          .bindTooltip(
            `<strong>${veh.label}</strong> (${veh.mode.toUpperCase()})<br/>${veh.route}<br/>Speed: <strong class="mono">${veh.speed} km/h</strong> · ${veh.load}`
          )
          .on('click', () => setSelectedVehicle(veh))
          .addTo(group);
      });
    },
    [enabledModes, tick]
  );

  // MTTD chart computations
  const getBarValue = (row) => {
    if (mttdFilter === 'all') {
      return row.mtr + row.bus + row.gmb + row.taxi + row.lrt + row.tram;
    }
    return row[mttdFilter] || 0;
  };
  const maxMttdVal = mttdFilter === 'all' ? 12500 : 5400;
  const totalStopsAll = PT_MODE_OVERVIEW.reduce((acc, m) => acc + m.stopsCount, 0);

  return (
    <div className="tp-page">
      {/* Top Territory KPI Strip: Routes, Stops, Taxi Availability, MTTD Daily Ridership */}
      <div className="tp-grid-4" style={{ flexShrink: 0 }}>
        <div className="tp-spark-card" style={{ cursor: 'pointer' }} onClick={() => onSelectPtTab('bus')}>
          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Bus & GMB Routes</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <span className="mono" style={{ fontSize: '21px', fontWeight: 700 }}>2,246</span>
            <span style={{ fontSize: '11.5px', color: 'var(--text-accent)' }}>Bus</span>
            <span className="mono" style={{ fontSize: '18px', fontWeight: 700, color: '#10B981' }}>361</span>
            <span style={{ fontSize: '11.5px', color: '#10B981' }}>GMB</span>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>60,295.4 km total network</span>
        </div>

        <div className="tp-spark-card">
          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Total Public Transport Stops</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
            <span className="mono" style={{ fontSize: '22px', fontWeight: 700 }}>
              {totalStopsAll.toLocaleString()}
            </span>
            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>stops & stations</span>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Across all 6 HK transit modes</span>
        </div>

        <div className="tp-spark-card" style={{ cursor: 'pointer' }} onClick={() => onSelectPtTab('taxi')}>
          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Taxi Availability (Live)</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '7px' }}>
            <span className="mono" style={{ fontSize: '22px', fontWeight: 700, color: '#00DA89' }}>3,399</span>
            <span className="mono" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>23.8% vacant</span>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>14,280 active / 18,163 licensed</span>
        </div>

        <div className="tp-spark-card">
          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Daily Passenger Journeys (MTTD)</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '7px' }}>
            <span className="mono" style={{ fontSize: '22px', fontWeight: 700 }}>11.44M</span>
            <span className="kpi-card-delta positive">↑ 2.3% YoY</span>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Monthly Traffic & Transport Digest</span>
        </div>
      </div>

      <div className="tp-split">
        {/* Left Scrollable Overview Analytics (~46%) */}
        <div className={`tp-left-half ${mapExpanded ? 'hidden' : ''}`} style={{ width: '48%', minWidth: '450px' }}>
          {/* 1. Live Service Status & Stops Inventory Across All 6 HK Modes */}
          <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <h2 className="widget-title">Public Transport Service Status & Stops (6 Modes)</h2>
                <span className="info-trigger" title="Real-time operational status, route/fleet counts, and stop counts for MTR, Bus, GMB, Taxi, Light Rail, and Tram">
                  <HelpCircle size={14} />
                </span>
              </div>
            </div>

            <div className="pt-mode-grid">
              {PT_MODE_OVERVIEW.map((m) => {
                const Icon = MODE_ICONS[m.id] || Bus;
                return (
                  <div
                    key={m.id}
                    className="pt-mode-card"
                    style={{ cursor: m.linkTab ? 'pointer' : 'default' }}
                    onClick={() => m.linkTab && onSelectPtTab(m.linkTab)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600, fontSize: '12.5px' }}>
                        <Icon size={15} color={m.color} />
                        {m.short}
                      </span>
                      <span className={`tdas-tag ${m.statusLevel === 'good' ? 'new' : 'medium'}`}>
                        {m.status}
                      </span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 2 }}>
                      <span className="mono" style={{ fontSize: '16px', fontWeight: 700 }}>
                        {m.stopsCount.toLocaleString()}
                      </span>
                      <span style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>{m.stopsLabel}</span>
                    </div>

                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {m.routesOrLines} · <strong className="mono">{m.onTimePct}%</strong> on-time
                    </div>

                    <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', lineHeight: '14px' }}>
                      {m.statusNote}
                    </div>

                    {m.linkTab && (
                      <span className="news-link" style={{ fontSize: '11px', marginTop: 'auto' }}>
                        Open {m.short} Details <ChevronRight size={11} />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. Monthly Traffic and Transport Digest (MTTD) Statistics */}
          <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <h2 className="widget-title">Monthly Traffic & Transport Digest (MTTD)</h2>
                <span className="info-trigger" title="Transport Department Monthly Traffic and Transport Digest — Daily average passenger journeys (thousands)">
                  <HelpCircle size={14} />
                </span>
              </div>
              <button
                type="button"
                className="btn-pill-outline"
                style={{ height: '27px', fontSize: '11.5px', padding: '0 10px' }}
                onClick={() => onToast('Exported Monthly Traffic and Transport Digest (MTTD) CSV.')}
              >
                <Download size={12} /> CSV
              </button>
            </div>

            <div className="tp-time-pills">
              {[
                { id: 'all', label: 'All Modes' },
                { id: 'mtr', label: 'MTR' },
                { id: 'bus', label: 'Bus' },
                { id: 'gmb', label: 'GMB' },
                { id: 'taxi', label: 'Taxi' },
                { id: 'lrt', label: 'Light Rail' },
                { id: 'tram', label: 'Tram' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`tp-pill ${mttdFilter === f.id ? 'active' : ''}`}
                  style={{ height: '25px', fontSize: '11px', padding: '0 10px' }}
                  onClick={() => setMttdFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* 12-Month Stacked / Filtered Bar Chart */}
            <div className="svg-chart-wrap" onMouseLeave={() => setMttdHover(null)}>
              <svg viewBox="0 0 540 144" style={{ width: '100%', height: 'auto' }}>
                {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                  const val = Math.round(maxMttdVal * f);
                  const y = 118 - f * 102;
                  return (
                    <g key={val}>
                      <line x1="38" y1={y} x2="530" y2={y} stroke="var(--border-subtle)" strokeWidth="0.7" />
                      <text x="33" y={y + 3} textAnchor="end" fontSize="8.5" fill="var(--text-tertiary)" fontFamily="Roboto Mono, monospace">
                        {val >= 1000 ? `${(val / 1000).toFixed(1)}M` : `${val}k`}
                      </text>
                    </g>
                  );
                })}

                {MTTD_MONTHLY_STATS.map((row, idx) => {
                  const x = 48 + idx * 40;
                  const barW = 22;
                  if (mttdFilter === 'all') {
                    const segs = [
                      { v: row.mtr, c: '#0075C2' },
                      { v: row.bus, c: '#36AEC2' },
                      { v: row.gmb, c: '#10B981' },
                      { v: row.taxi, c: '#EF4444' },
                      { v: row.lrt + row.tram, c: '#F59E0B' },
                    ];
                    let accY = 118;
                    return (
                      <g key={row.month} style={{ cursor: 'pointer' }} onMouseEnter={() => setMttdHover(row)}>
                        {segs.map((s, si) => {
                          const h = (s.v / maxMttdVal) * 102;
                          accY -= h;
                          return <rect key={si} x={x} y={accY} width={barW} height={Math.max(1, h)} fill={s.c} rx={si === segs.length - 1 ? 2 : 0} />;
                        })}
                        <text x={x + barW / 2} y="134" textAnchor="middle" fontSize="8.5" fill="var(--text-tertiary)">
                          {row.month.slice(0, 3)}
                        </text>
                      </g>
                    );
                  }
                  const val = getBarValue(row);
                  const h = (val / maxMttdVal) * 102;
                  const modeObj = PT_MODE_OVERVIEW.find((m) => m.id === mttdFilter);
                  return (
                    <g key={row.month} style={{ cursor: 'pointer' }} onMouseEnter={() => setMttdHover(row)}>
                      <rect x={x} y={118 - h} width={barW} height={h} rx="3" fill={modeObj?.color || '#0A819B'} />
                      <text x={x + barW / 2} y="134" textAnchor="middle" fontSize="8.5" fill="var(--text-tertiary)">
                        {row.month.slice(0, 3)}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {mttdHover && (
                <div className="chart-tooltip" style={{ top: 4, right: 10 }}>
                  <div className="mono" style={{ fontWeight: 700, marginBottom: 3 }}>
                    MTTD · {mttdHover.month} (Daily Avg)
                  </div>
                  <div>MTR: <strong className="mono">{mttdHover.mtr.toLocaleString()}k</strong> · Bus: <strong className="mono">{mttdHover.bus.toLocaleString()}k</strong></div>
                  <div>GMB: <strong className="mono">{mttdHover.gmb.toLocaleString()}k</strong> · Taxi: <strong className="mono">{mttdHover.taxi.toLocaleString()}k</strong></div>
                  <div>Light Rail: <strong className="mono">{mttdHover.lrt}k</strong> · Tram: <strong className="mono">{mttdHover.tram}k</strong></div>
                </div>
              )}
            </div>

            {/* Modal Share & YoY Table */}
            <table className="tp-table">
              <thead>
                <tr>
                  <th>Public Transport Mode</th>
                  <th style={{ textAlign: 'right' }}>Daily Avg</th>
                  <th style={{ textAlign: 'right' }}>Modal Share</th>
                  <th style={{ textAlign: 'right' }}>YoY Change</th>
                </tr>
              </thead>
              <tbody>
                {MTTD_YOY_SUMMARY.map((row) => (
                  <tr key={row.mode} style={{ cursor: 'default' }}>
                    <td style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 500 }}>
                      <span className="dist-swatch" style={{ background: row.color }} />
                      {row.mode}
                    </td>
                    <td className="mono" style={{ textAlign: 'right' }}>
                      {row.dailyK >= 1000 ? `${(row.dailyK / 1000).toFixed(2)}M` : `${row.dailyK}k`}
                    </td>
                    <td className="mono" style={{ textAlign: 'right' }}>{row.sharePct.toFixed(1)}%</td>
                    <td
                      className="mono"
                      style={{
                        textAlign: 'right',
                        color: row.yoyPct >= 0 ? 'var(--green-400)' : 'var(--red-400)',
                        fontWeight: 600,
                      }}
                    >
                      {row.yoyPct >= 0 ? `↑ ${row.yoyPct}%` : `↓ ${Math.abs(row.yoyPct)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        {/* Right Live Real-Time Multi-Modal GPS Map */}
        <div className="tp-right-map">
          <CsdiMapCanvas
            language={language}
            effectiveTheme={effectiveTheme}
            center={[22.302, 114.172]}
            zoom={12}
            expanded={mapExpanded}
            onToggleExpand={() => setMapExpanded((v) => !v)}
            onRenderLayers={renderLiveTransitMap}
            renderDeps={[enabledModes, tick]}
            showTrafficToggle={false}
          >
            {/* Floating Multi-Modal Live Location Legend & Controls */}
            <div className="map-legend-tl">
              <div className="map-legend-card" style={{ width: '245px', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Radio size={13} color="#00DA89" /> Live Transit GPS
                  </span>
                  <button
                    type="button"
                    className="pill-filter-btn active"
                    style={{ height: '22px', fontSize: '10.5px', padding: '0 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    onClick={() => setLiveRunning((v) => !v)}
                  >
                    {liveRunning ? <><Pause size={10} /> Live</> : <><Play size={10} /> Paused</>}
                  </button>
                </div>

                {PT_MODE_OVERVIEW.map((m) => (
                  <label
                    key={m.id}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11.5px', cursor: 'pointer' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                      <span style={{ width: 10, height: 10, borderRadius: m.id === 'taxi' ? '50%' : 3, background: m.color }} />
                      <span>{m.short}</span>
                      <span className="mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                        ({m.activeVehicles.toLocaleString()})
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabledModes[m.id]}
                      className={`tdas-switch ${enabledModes[m.id] ? 'on' : ''}`}
                      style={{ transform: 'scale(0.82)' }}
                      onClick={() => toggleMode(m.id)}
                    >
                      <span className="tdas-switch-thumb" />
                    </button>
                  </label>
                ))}
              </div>
            </div>

            {/* Selected Live Vehicle Telemetry Popover */}
            {selectedVehicle && (
              <div className="cctv-map-popover" style={{ width: '276px', bottom: '50px', left: '16px', right: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                  <span className="infra-chip">{selectedVehicle.label}</span>
                  <button type="button" onClick={() => setSelectedVehicle(null)} style={{ color: 'var(--text-tertiary)' }}>
                    <X size={14} />
                  </button>
                </div>
                <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: 4 }}>{selectedVehicle.route}</div>
                <div className="incident-meta-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                  <div><div className="incident-meta-k">Speed</div><div className="incident-meta-v">{selectedVehicle.speed} km/h</div></div>
                  <div><div className="incident-meta-k">Load</div><div className="incident-meta-v">{selectedVehicle.load}</div></div>
                  <div><div className="incident-meta-k">Next Stop</div><div style={{ fontSize: '11px', fontWeight: 600, marginTop: 2 }}>{selectedVehicle.nextStop}</div></div>
                </div>
              </div>
            )}
          </CsdiMapCanvas>
        </div>
      </div>
    </div>
  );
}
