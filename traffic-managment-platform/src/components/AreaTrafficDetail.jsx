import React, { useState, useCallback } from 'react';
import {
  HelpCircle,
  Download,
  ChevronRight,
  Sun,
  Moon,
  Clock,
  Users,
  Map as MapIcon,
  Briefcase,
  Wallet,
  Bus,
  CarTaxiFront,
  TrainFront,
  LayoutGrid,
  ScatterChart,
} from 'lucide-react';
import { TrafficGauge, SpeedGauge } from './Icons';
import CsdiMapCanvas from './CsdiMapCanvas';
import { HK_18_DISTRICTS } from '../data/trafficPerfData';
import {
  SPECIAL_TRAFFIC_NEWS,
  CONGESTION_TREND_24H,
  AVG_SPEED_TREND_24H,
  TIME_LABELS,
  NOW_INDEX,
  getTrafficColor,
} from '../data/hkData';

const TIME_MODES = ['Real-time', 'Typical', 'Yesterday', 'Same day 1 week before'];
const TIME_MULT = {
  'Real-time': 1,
  Typical: 0.88,
  Yesterday: 1.06,
  'Same day 1 week before': 0.94,
};

function getScoreTier(score) {
  if (score >= 8) return 'severe';
  if (score >= 6) return 'congested';
  if (score >= 4) return 'slow';
  return 'light';
}

export default function AreaTrafficDetail({
  language,
  effectiveTheme,
  colorAssistMode,
  selectedDistrictId,
  onSelectDistrictId,
  onOpenRoadDetail,
  onOpenIncidentModal,
  onOpenInfrastructure,
  onToast,
}) {
  const [timeMode, setTimeMode] = useState('Real-time');
  const [incTab, setIncTab] = useState('incidents');
  const [roadFilter, setRoadFilter] = useState('All Roads');
  const [hotspotMode, setHotspotMode] = useState('Current');
  const [roadClassView, setRoadClassView] = useState('cards');
  const [trendRange, setTrendRange] = useState('Last 24 hours');
  const [trendMetric, setTrendMetric] = useState('Traffic Speed');
  const [trendHover, setTrendHover] = useState(null);
  const [complaintPeriod, setComplaintPeriod] = useState('Last 12 months');
  const [complaintHover, setComplaintHover] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [trafficLayerOn, setTrafficLayerOn] = useState(true);

  const district =
    HK_18_DISTRICTS.find((d) => d.id === selectedDistrictId) || HK_18_DISTRICTS[0];

  const mult = TIME_MULT[timeMode] || 1;
  const ciVal = Number((district.congestionIndex * mult).toFixed(1));
  const spdVal = Number((district.avgSpeed / mult).toFixed(1));

  // District Polygon Choropleth rendering on CSDI Map
  const renderDistrictPolygons = useCallback(
    (L, group) => {
      if (!trafficLayerOn) return;
      HK_18_DISTRICTS.forEach((d) => {
        const isSel = d.id === district.id;
        const score = Number((d.congestionIndex * mult).toFixed(1));
        const lvl = score >= 6 ? 'congested' : score >= 4.2 ? 'slow' : 'free';
        const fill = getTrafficColor(lvl, colorAssistMode);

        const poly = L.polygon(d.polygon, {
          color: isSel ? '#FFFFFF' : 'rgba(255,255,255,0.45)',
          weight: isSel ? 2.8 : 1.2,
          fillColor: fill,
          fillOpacity: isSel ? 0.52 : 0.34,
        }).addTo(group);

        poly.on('click', () => onSelectDistrictId(d.id));

        const labelIcon = L.divIcon({
          className: 'district-map-label',
          iconSize: [118, 36],
          iconAnchor: [59, 18],
          html: `<div style="text-align:center;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.9);font-family:Roboto,sans-serif;pointer-events:none;">
            <div style="font-family:Roboto Mono,monospace;font-size:${isSel ? '14px' : '12px'};font-weight:700;">${score}</div>
            <div style="font-size:${isSel ? '11px' : '10px'};font-weight:${isSel ? '600' : '500'};opacity:0.95;">${d.name.replace(' District', '')}</div>
          </div>`,
        });
        L.marker(d.center, { icon: labelIcon, interactive: false }).addTo(group);
      });
    },
    [district.id, mult, colorAssistMode, trafficLayerOn, onSelectDistrictId]
  );

  // Trend chart data
  const trendData =
    trendMetric === 'Congestion Index'
      ? { series: CONGESTION_TREND_24H, yMax: 10, unit: '' }
      : trendMetric === 'Congested Distance'
      ? {
          series: {
            realtime: CONGESTION_TREND_24H.realtime.map((v) => Number((v * 11.2).toFixed(1))),
            forecast: CONGESTION_TREND_24H.forecast.map((v) => Number((v * 11.2).toFixed(1))),
            historical: CONGESTION_TREND_24H.historical.map((v) => Number((v * 10.6).toFixed(1))),
          },
          yMax: 100,
          unit: ' km',
        }
      : { series: AVG_SPEED_TREND_24H, yMax: 60, unit: ' km/h' };

  const vacantPct = (district.meteredParking.vacant / district.meteredParking.total) * 100;
  const donutCirc = 2 * Math.PI * 38;
  const donutDash = (vacantPct / 100) * donutCirc;

  return (
    <div className="tp-page">
      {/* Top Time Selector Pills + District Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>District:</span>
          <select
            aria-label="Select Hong Kong District"
            className="widget-select"
            style={{ maxWidth: '220px', height: '30px' }}
            value={district.id}
            onChange={(e) => onSelectDistrictId(e.target.value)}
          >
            {HK_18_DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.region})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="tp-split">
        {/* Left Analytics Scrollable Column (~50%) */}
        <div className={`tp-left-half ${mapExpanded ? 'hidden' : ''}`}>
          {/* Row 1: Traffic Condition Gauges + Incidents & Roadworks */}
          <div className="tp-grid-2-uneven">
            <section className="widget-card">
              <div className="widget-header">
                <div className="widget-title-group">
                  <h2 className="widget-title">Traffic Condition</h2>
                  <span className="info-trigger" title="Area-wide congestion index and mean road speed">
                    <HelpCircle size={14} />
                  </span>
                </div>
              </div>
              <div className="tp-gauge-pair">
                <div className="tp-gauge-box">
                  <span className="tp-gauge-label">Congestion Index</span>
                  <TrafficGauge value={ciVal} max={10} colorAssist={colorAssistMode} />
                  <div className="tp-gauge-big">
                    <span>{ciVal}</span>
                    <span className={`kpi-card-delta ${district.congestionDelta <= 0 ? 'positive' : 'negative'}`}>
                      {district.congestionDelta <= 0 ? '↓' : '↑'} {Math.abs(district.congestionDelta)}%
                    </span>
                  </div>
                  <span className="tp-gauge-sub">{district.congestionStatus}</span>
                </div>

                <div className="tp-gauge-box">
                  <span className="tp-gauge-label">Average Speed (km/h)</span>
                  <SpeedGauge value={spdVal} max={80} />
                  <div className="tp-gauge-big">
                    <span>{spdVal}</span>
                    <span className={`kpi-card-delta ${district.speedDelta >= 0 ? 'positive' : 'negative'}`}>
                      {district.speedDelta >= 0 ? '↑' : '↓'} {Math.abs(district.speedDelta)}%
                    </span>
                  </div>
                  <span className="tp-gauge-sub">{district.speedStatus}</span>
                </div>
              </div>
            </section>

            <section className="widget-card">
              <div className="widget-header">
                <h2 className="widget-title">Incidents & Roadworks</h2>
              </div>
              <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '6px' }}>
                <button
                  type="button"
                  onClick={() => setIncTab('incidents')}
                  style={{
                    fontSize: '12.5px',
                    fontWeight: incTab === 'incidents' ? 600 : 400,
                    color: incTab === 'incidents' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                    borderBottom: incTab === 'incidents' ? '2px solid var(--primary-400)' : 'none',
                    paddingBottom: '4px',
                  }}
                >
                  Incidents <span className="tdas-tag high" style={{ marginLeft: 4 }}>2</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncTab('roadworks')}
                  style={{
                    fontSize: '12.5px',
                    fontWeight: incTab === 'roadworks' ? 600 : 400,
                    color: incTab === 'roadworks' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                    borderBottom: incTab === 'roadworks' ? '2px solid var(--primary-400)' : 'none',
                    paddingBottom: '4px',
                  }}
                >
                  Roadworks <span className="tdas-tag medium" style={{ marginLeft: 4 }}>1</span>
                </button>
              </div>
              {incTab === 'incidents' ? (
                <div
                  className="news-item"
                  style={{ padding: '10px' }}
                  onClick={() => onOpenIncidentModal(SPECIAL_TRAFFIC_NEWS[0])}
                >
                  <div className="news-body">
                    <div className="news-top-tags">
                      <div className="tag-row">
                        <span className="tdas-tag high">▲ High</span>
                        <span className="tdas-tag new">New</span>
                      </div>
                      <span className="ongoing-pill">
                        <span className="ongoing-dot" /> Ongoing 1h 20m
                      </span>
                    </div>
                    <div className="news-title">Traffic Accident</div>
                    <div className="news-location">{district.name} — Major Arterial</div>
                    <div className="news-desc">Partial Lane Closure. Corridor Impact. Traffic is busy.</div>
                    <div className="news-footer">
                      <span className="news-time mono">28 Jul 2026 14:42:00</span>
                      <span className="news-link">View details <ChevronRight size={12} /></span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="news-item" style={{ padding: '10px' }} onClick={() => onOpenIncidentModal(SPECIAL_TRAFFIC_NEWS[2])}>
                  <div className="news-body">
                    <div className="news-top-tags">
                      <div className="tag-row">
                        <span className="tdas-tag medium">Roadworks</span>
                        <span className="tdas-tag updated">Scheduled</span>
                      </div>
                    </div>
                    <div className="news-title">Utility Trenching & Resurfacing</div>
                    <div className="news-location">{district.hotspots[0]?.road}</div>
                    <div className="news-desc">Slow lane closed 10:00–16:00 HKT for drainage works.</div>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Row 2: Congestion Level + Traffic Hotspots */}
          <div className="tp-grid-2">
            <section className="widget-card">
              <div className="widget-header">
                <h2 className="widget-title">Congestion Level</h2>
                <select
                  className="widget-select"
                  value={roadFilter}
                  onChange={(e) => setRoadFilter(e.target.value)}
                >
                  <option value="All Roads">All Roads</option>
                  <option value="Expressway">Expressway</option>
                  <option value="Trunk">Urban Trunk</option>
                </select>
              </div>
              <div className="dist-bar">
                {district.congestionDist.map((r) => (
                  <div
                    key={r.key}
                    className="dist-bar-seg"
                    style={{ width: `${r.pct}%`, background: getTrafficColor(r.key, colorAssistMode) }}
                    title={`${r.label}: ${r.pct}% (${r.km} km)`}
                  />
                ))}
              </div>
              <div className="dist-rows">
                {district.congestionDist.map((r) => (
                  <div key={r.key} className="dist-row" style={{ cursor: 'default' }}>
                    <span className="dist-swatch" style={{ background: getTrafficColor(r.key, colorAssistMode) }} />
                    <span className="dist-label">{r.label}</span>
                    <span className="dist-pct mono">{r.pct.toFixed(1)}%</span>
                    <span className="dist-km mono">{r.km.toFixed(1)} km</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="widget-card">
              <div className="widget-header">
                <h2 className="widget-title">Traffic Hotspots</h2>
                <select
                  className="widget-select"
                  value={hotspotMode}
                  onChange={(e) => setHotspotMode(e.target.value)}
                >
                  <option value="Current">Current</option>
                  <option value="Morning Peak">Morning Peak</option>
                  <option value="Evening Peak">Evening Peak</option>
                </select>
              </div>
              <table className="tp-table">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Road</th>
                    <th>Congestion ↓</th>
                    <th style={{ textAlign: 'right' }}>Speed (km/h)</th>
                  </tr>
                </thead>
                <tbody>
                  {district.hotspots.map((h) => (
                    <tr
                      key={`${h.rank}-${h.road}`}
                      onClick={() => onOpenRoadDetail(h.roadId, h.road)}
                      title={`Click to open ${h.road} in 2.2 Road Traffic Details`}
                    >
                      <td className="mono">{h.rank}</td>
                      <td style={{ fontWeight: 500 }}>{h.road}</td>
                      <td>
                        <span className={`tp-score-pill ${getScoreTier(h.congestion)}`}>
                          {h.congestion.toFixed(1)}
                        </span>
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>{h.speed.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          {/* Row 3: Peak Traffic */}
          <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <h2 className="widget-title">Peak Traffic</h2>
                <span className="info-trigger" title="Morning Peak (07:30-09:30), Evening Peak (17:00-19:30), Off Peak">
                  <HelpCircle size={14} />
                </span>
              </div>
            </div>
            <div className="tp-grid-3">
              <div className="tp-gauge-box" style={{ background: 'var(--bg-subcard)', padding: '12px', borderRadius: '10px' }}>
                <Sun size={18} color="var(--primary-400)" />
                <span className="tp-gauge-label">Morning Peak</span>
                <span className="mono" style={{ fontSize: '21px', fontWeight: 700 }}>{district.morningPeak.val}</span>
                <span className={`kpi-card-delta ${district.morningPeak.delta <= 0 ? 'positive' : 'negative'}`}>
                  {district.morningPeak.delta <= 0 ? '↓' : '↑'} {Math.abs(district.morningPeak.delta)}%
                </span>
              </div>
              <div className="tp-gauge-box" style={{ background: 'var(--bg-subcard)', padding: '12px', borderRadius: '10px' }}>
                <Moon size={18} color="var(--primary-400)" />
                <span className="tp-gauge-label">Evening Peak</span>
                <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-tertiary)', marginTop: 4 }}>
                  Not Started
                </span>
                <span className="tp-gauge-sub">{district.eveningPeak.note}</span>
              </div>
              <div className="tp-gauge-box" style={{ background: 'var(--bg-subcard)', padding: '12px', borderRadius: '10px' }}>
                <Clock size={18} color="var(--primary-400)" />
                <span className="tp-gauge-label">Off Peak</span>
                <span className="mono" style={{ fontSize: '21px', fontWeight: 700 }}>{district.offPeak.val}</span>
                <span className={`kpi-card-delta ${district.offPeak.delta <= 0 ? 'positive' : 'negative'}`}>
                  {district.offPeak.delta <= 0 ? '↓' : '↑'} {Math.abs(district.offPeak.delta)}%
                </span>
              </div>
            </div>
          </section>

          {/* Row 4: Road Class Overview (Cards / Scatter Plot Toggle) */}
          <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <h2 className="widget-title">Road Class Overview</h2>
                <span className="info-trigger" title="Average speed and road length across Hong Kong TD road classes (EX, UT, PD, DD, LD)">
                  <HelpCircle size={14} />
                </span>
              </div>
              <div className="cmp-mode-group">
                <button
                  type="button"
                  className={`cmp-mode-btn ${roadClassView === 'cards' ? 'active' : ''}`}
                  onClick={() => setRoadClassView('cards')}
                  style={{ height: '24px', padding: '0 8px' }}
                >
                  <LayoutGrid size={12} /> Cards
                </button>
                <button
                  type="button"
                  className={`cmp-mode-btn ${roadClassView === 'scatter' ? 'active' : ''}`}
                  onClick={() => setRoadClassView('scatter')}
                  style={{ height: '24px', padding: '0 8px' }}
                >
                  <ScatterChart size={12} /> Scatter
                </button>
              </div>
            </div>

            {roadClassView === 'cards' ? (
              <div className="tp-grid-5">
                {district.roadClasses.map((rc) => (
                  <div key={rc.code} className="road-class-card">
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '14px' }}>{rc.name}</span>
                    <div className="mono" style={{ fontSize: '15px', fontWeight: 700 }}>
                      {rc.speed} <span style={{ fontSize: '10px', fontWeight: 400, color: 'var(--text-tertiary)' }}>km/h</span>
                    </div>
                    <div className="road-class-bar">
                      <div className="road-class-bar-fill" style={{ width: `${Math.min(100, rc.pct * 2.5)}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                      <span className="mono">{rc.km} km</span>
                      <span className="mono">{rc.pct}%</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <svg viewBox="0 0 520 140" style={{ width: '100%', height: 'auto' }}>
                {[0, 20, 40, 60, 80].map((v) => {
                  const y = 115 - (v / 80) * 95;
                  return (
                    <g key={v}>
                      <line x1="36" y1={y} x2="500" y2={y} stroke="var(--border-subtle)" strokeWidth="0.8" />
                      <text x="30" y={y + 3} textAnchor="end" fontSize="9" fill="var(--text-tertiary)" fontFamily="Roboto Mono, monospace">
                        {v}
                      </text>
                    </g>
                  );
                })}
                {district.roadClasses.map((rc) => {
                  const cx = 44 + (rc.km / 55) * 430;
                  const cy = 115 - (rc.speed / 80) * 95;
                  return (
                    <g key={rc.code}>
                      <circle cx={cx} cy={cy} r="7" fill="#0A819B" stroke="#36AEC2" strokeWidth="2" />
                      <text x={cx} y={cy - 11} textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--text-primary)">
                        {rc.code} ({rc.speed} km/h)
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </section>

          {/* Row 5: Traffic Trends */}
          <section className="widget-card">
            <div className="widget-header">
              <h2 className="widget-title">Traffic Trends</h2>
              <button
                type="button"
                className="btn-pill-outline"
                style={{ height: '28px', fontSize: '11.5px', padding: '0 10px' }}
                onClick={() => onToast(`Exported ${district.name} Traffic Trends CSV.`)}
              >
                <Download size={12} /> Download CSV
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div className="tp-time-pills">
                {['Last 24 hours', 'Last 7 days', 'Last 30 days'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`tp-pill ${trendRange === r ? 'active' : ''}`}
                    style={{ height: '25px', fontSize: '11.5px' }}
                    onClick={() => setTrendRange(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                {['Traffic Speed', 'Congestion Index', 'Congested Distance'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTrendMetric(tab)}
                    style={{
                      fontSize: '12px',
                      fontWeight: trendMetric === tab ? 600 : 400,
                      color: trendMetric === tab ? 'var(--text-accent)' : 'var(--text-tertiary)',
                      borderBottom: trendMetric === tab ? '2px solid var(--primary-400)' : 'none',
                      paddingBottom: '3px',
                    }}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="svg-chart-wrap" onMouseLeave={() => setTrendHover(null)}>
              <svg
                viewBox="0 0 540 132"
                style={{ width: '100%', height: 'auto', display: 'block' }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * 540;
                  const idx = Math.max(0, Math.min(47, Math.round(((relX - 30) / 500) * 47)));
                  setTrendHover(idx);
                }}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const val = Math.round(trendData.yMax * frac);
                  const y = 108 - frac * 94;
                  return (
                    <g key={val}>
                      <line x1="30" y1={y} x2="530" y2={y} stroke="var(--border-subtle)" strokeWidth="0.8" />
                      <text x="25" y={y + 3} textAnchor="end" fontSize="8.5" fill="var(--text-tertiary)" fontFamily="Roboto Mono, monospace">
                        {val}
                      </text>
                    </g>
                  );
                })}
                {/* Historical area */}
                <path
                  d={
                    trendData.series.historical
                      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${(30 + (i / 47) * 500).toFixed(1)} ${(108 - (v / trendData.yMax) * 94).toFixed(1)}`)
                      .join(' ') + ' L 530 108 L 30 108 Z'
                  }
                  fill="rgba(138, 154, 162, 0.2)"
                />
                {/* Forecast dashed */}
                <path
                  d={trendData.series.forecast
                    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${(30 + (i / 47) * 500).toFixed(1)} ${(108 - (v / trendData.yMax) * 94).toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke="#9381F7"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                />
                {/* Realtime solid */}
                <path
                  d={trendData.series.realtime
                    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${(30 + (i / 47) * 500).toFixed(1)} ${(108 - (v / trendData.yMax) * 94).toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke="#36AEC2"
                  strokeWidth="2"
                />
                {/* Now line */}
                <line x1={30 + (NOW_INDEX / 47) * 500} y1="14" x2={30 + (NOW_INDEX / 47) * 500} y2="108" stroke="#E06C9F" strokeWidth="1.3" />
                {[0, 8, 16, 24, 32, 40, 47].map((i) => (
                  <text key={i} x={30 + (i / 47) * 500} y="124" textAnchor="middle" fontSize="8.5" fill="var(--text-tertiary)" fontFamily="Roboto Mono, monospace">
                    {TIME_LABELS[i]}
                  </text>
                ))}
                {trendHover !== null && (
                  <line
                    x1={30 + (trendHover / 47) * 500}
                    y1="14"
                    x2={30 + (trendHover / 47) * 500}
                    y2="108"
                    stroke="var(--text-secondary)"
                    strokeDasharray="2 2"
                  />
                )}
              </svg>
              {trendHover !== null && (
                <div className="chart-tooltip" style={{ top: 6, right: 12 }}>
                  <div className="mono" style={{ fontWeight: 700, marginBottom: 3 }}>
                    16 Sep 2026, {TIME_LABELS[trendHover]}
                  </div>
                  {trendHover < trendData.series.realtime.length && (
                    <div style={{ color: '#68C8D8' }}>
                      Realtime: <strong className="mono">{trendData.series.realtime[trendHover]}{trendData.unit}</strong>
                    </div>
                  )}
                  <div style={{ color: '#B1A3FF' }}>
                    Forecast: <strong className="mono">{trendData.series.forecast[trendHover]}{trendData.unit}</strong>
                  </div>
                  <div style={{ color: '#AEBCC3' }}>
                    Historical Avg: <strong className="mono">{trendData.series.historical[trendHover]}{trendData.unit}</strong>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Row 6: On-Street Metered Parking + District Profile + Public Transport */}
          <div className="tp-grid-2">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <section className="widget-card">
                <div className="widget-header">
                  <h2 className="widget-title">On-Street Metered Parking</h2>
                  <button
                    type="button"
                    className="news-link"
                    onClick={() => onOpenInfrastructure('onstreet')}
                  >
                    2.4 Infra <ChevronRight size={12} />
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <svg width="96" height="96" viewBox="0 0 96 96">
                    <circle cx="48" cy="48" r="38" fill="none" stroke="var(--border-default)" strokeWidth="8" />
                    <circle
                      cx="48"
                      cy="48"
                      r="38"
                      fill="none"
                      stroke="#36AEC2"
                      strokeWidth="8"
                      strokeDasharray={`${donutDash} ${donutCirc}`}
                      strokeLinecap="round"
                      transform="rotate(-90 48 48)"
                    />
                    <text x="48" y="42" textAnchor="middle" fontSize="9.5" fill="var(--text-tertiary)">Vacant</text>
                    <text x="48" y="57" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--text-primary)" fontFamily="Roboto Mono, monospace">
                      {district.meteredParking.vacant}
                    </text>
                    <text x="48" y="69" textAnchor="middle" fontSize="8.5" fill="var(--text-tertiary)">
                      of {district.meteredParking.total.toLocaleString()}
                    </text>
                  </svg>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>■ Vacant</span>
                      <span className="mono" style={{ fontWeight: 600 }}>{district.meteredParking.vacant}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-tertiary)' }}>■ Occupied</span>
                      <span className="mono">{district.meteredParking.total - district.meteredParking.vacant}</span>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {district.meteredParking.streets.map((s) => (
                    <div
                      key={s.name}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        background: 'var(--bg-subcard)',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    >
                      <span>{s.name}</span>
                      <span className="mono" style={{ color: 'var(--text-accent)', fontWeight: 600 }}>
                        ℗ {s.vacant} / {s.total}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="widget-card">
                <h2 className="widget-title">Public Transport</h2>
                <div className="tp-grid-3">
                  <div className="tp-gauge-box" style={{ background: 'var(--bg-subcard)', padding: '10px', borderRadius: '8px' }}>
                    <Bus size={16} color="var(--primary-400)" />
                    <span className="tp-gauge-sub">Bus Stops</span>
                    <span className="mono" style={{ fontSize: '17px', fontWeight: 700 }}>{district.publicTransport.busStops}</span>
                  </div>
                  <div className="tp-gauge-box" style={{ background: 'var(--bg-subcard)', padding: '10px', borderRadius: '8px' }}>
                    <CarTaxiFront size={16} color="var(--primary-400)" />
                    <span className="tp-gauge-sub">Taxi Station</span>
                    <span className="mono" style={{ fontSize: '17px', fontWeight: 700 }}>{district.publicTransport.taxiStations}</span>
                  </div>
                  <div className="tp-gauge-box" style={{ background: 'var(--bg-subcard)', padding: '10px', borderRadius: '8px' }}>
                    <TrainFront size={16} color="var(--primary-400)" />
                    <span className="tp-gauge-sub">GMB Termini</span>
                    <span className="mono" style={{ fontSize: '17px', fontWeight: 700 }}>{district.publicTransport.gmbTermini}</span>
                  </div>
                </div>
              </section>
            </div>

            <section className="widget-card">
              <h2 className="widget-title">District Profile</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                {[
                  { icon: Users, label: 'Population', val: `${district.profile.population} people` },
                  { icon: MapIcon, label: 'District Area', val: district.profile.area },
                  { icon: Users, label: 'Population Density', val: district.profile.density },
                  { icon: Briefcase, label: 'Labour Force', val: `${district.profile.labourForce} people` },
                  { icon: Wallet, label: 'Median Monthly Household Income', val: district.profile.medianIncome },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      style={{
                        background: 'var(--bg-subcard)',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{item.label}</span>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Icon size={16} color="var(--primary-400)" />
                        <span className="mono" style={{ fontSize: '15px', fontWeight: 700 }}>{item.val}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Row 7: Complaints Monthly Grouped Bar Chart */}
          <section className="widget-card">
            <div className="widget-header">
              <h2 className="widget-title">Complaints</h2>
              <button
                type="button"
                className="btn-pill-outline"
                style={{ height: '28px', fontSize: '11.5px', padding: '0 10px' }}
                onClick={() => onToast(`Exported ${district.name} Traffic Complaints CSV.`)}
              >
                <Download size={12} /> Download CSV
              </button>
            </div>
            <div className="tp-time-pills">
              {['Last 12 months', 'This year', 'Last year'].map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`tp-pill ${complaintPeriod === p ? 'active' : ''}`}
                  style={{ height: '25px', fontSize: '11.5px' }}
                  onClick={() => setComplaintPeriod(p)}
                >
                  {p}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span className="mono" style={{ fontSize: '22px', fontWeight: 700 }}>{district.complaints.total}</span>
              <span className={`kpi-card-delta ${district.complaints.delta <= 0 ? 'positive' : 'negative'}`}>
                {district.complaints.delta <= 0 ? '↓' : '↑'} {Math.abs(district.complaints.delta)}%
              </span>
              <span style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
                Compare to previous 12 months ({district.complaints.prevTotal} complaints)
              </span>
            </div>
            <div className="svg-chart-wrap" onMouseLeave={() => setComplaintHover(null)}>
              <svg viewBox="0 0 540 124" style={{ width: '100%', height: 'auto' }}>
                {[0, 20, 40, 60, 80].map((v) => {
                  const y = 100 - (v / 80) * 86;
                  return (
                    <g key={v}>
                      <line x1="28" y1={y} x2="528" y2={y} stroke="var(--border-subtle)" strokeWidth="0.7" />
                      <text x="23" y={y + 3} textAnchor="end" fontSize="8.5" fill="var(--text-tertiary)" fontFamily="Roboto Mono, monospace">
                        {v}
                      </text>
                    </g>
                  );
                })}
                {district.complaints.monthly.map((item, idx) => {
                  const baseX = 40 + idx * 41;
                  const hCur = (item.cur / 80) * 86;
                  const hPrev = (item.prev / 80) * 86;
                  return (
                    <g
                      key={item.m}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setComplaintHover(item)}
                    >
                      <rect x={baseX} y={100 - hCur} width="10" height={hCur} rx="2" fill="#0A819B" />
                      <rect x={baseX + 12} y={100 - hPrev} width="10" height={hPrev} rx="2" fill="#52656E" />
                      <text x={baseX + 11} y="116" textAnchor="middle" fontSize="8.5" fill="var(--text-tertiary)">
                        {item.m}
                      </text>
                    </g>
                  );
                })}
              </svg>
              {complaintHover && (
                <div className="chart-tooltip" style={{ top: 4, right: 12 }}>
                  <div style={{ fontWeight: 700, marginBottom: 3 }}>{complaintHover.m}</div>
                  <div style={{ color: '#68C8D8' }}>Selected Period: <strong className="mono">{complaintHover.cur}</strong></div>
                  <div style={{ color: '#AEBCC3' }}>Same Month Last Yr: <strong className="mono">{complaintHover.prev}</strong></div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Interactive Hong Kong District Choropleth Map */}
        <div className="tp-right-map">
          <CsdiMapCanvas
            language={language}
            effectiveTheme={effectiveTheme}
            center={district.center}
            zoom={12}
            expanded={mapExpanded}
            onToggleExpand={() => setMapExpanded((v) => !v)}
            flyTarget={{ lat: district.center[0], lng: district.center[1], zoom: 12, ts: district.id }}
            onRenderLayers={renderDistrictPolygons}
            renderDeps={[district.id, timeMode, colorAssistMode]}
            trafficLayerOn={trafficLayerOn}
            onToggleTrafficLayer={() => setTrafficLayerOn((v) => !v)}
          />
        </div>
      </div>
    </div>
  );
}
