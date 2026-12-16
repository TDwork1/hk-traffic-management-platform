import React, { useState, useCallback } from 'react';
import {
  HelpCircle,
  X,
  ChevronRight,
  Map as MapIcon,
  Columns2,
  SlidersHorizontal,
  Minus,
  Plus,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  HK_18_DISTRICTS,
  HK_OTHER_10_DISTRICTS_SUMMARY,
  COMPARISON_ARTERIAL_RANKING,
  SPEED_DIFF_SERIES,
} from '../data/trafficPerfData';
import { SPECIAL_TRAFFIC_NEWS, getTrafficColor } from '../data/hkData';

export default function TrafficComparison({
  language,
  effectiveTheme,
  colorAssistMode,
  onOpenAreaDetail,
  onOpenRoadDetail,
  onOpenIncidentModal,
}) {
  const [baselineTime, setBaselineTime] = useState('28 Sep 2026, 17:15');
  const [compareWith, setCompareWith] = useState('5 Oct 2026, 17:15');
  const [metric, setMetric] = useState('Average Speed');
  const [level, setLevel] = useState('18 District');
  const [minChange, setMinChange] = useState(12);
  const [mapMode, setMapMode] = useState('change'); // 'change' | 'side' | 'swipe'
  const [swipePct, setSwipePct] = useState(50);
  const [selectedDistrictId, setSelectedDistrictId] = useState(null);
  const [diffHover, setDiffHover] = useState(null);
  const [trafficLayerOn, setTrafficLayerOn] = useState(true);

  const selectedDistrict =
    HK_18_DISTRICTS.find((d) => d.id === selectedDistrictId) || null;

  // Combine all 18 districts to compute Deteriorated / Improved / Below Threshold dynamically
  const all18 = [
    ...HK_18_DISTRICTS.map((d) => ({ id: d.id, name: d.name, deltaPct: d.compareDeltaPct, hasDetail: true })),
    ...HK_OTHER_10_DISTRICTS_SUMMARY.map((d) => ({ id: d.id, name: d.name, deltaPct: d.deltaPct, hasDetail: false })),
  ];

  const deterioratedCount = all18.filter((d) => d.deltaPct >= minChange).length;
  const improvedCount = all18.filter((d) => d.deltaPct <= -minChange).length;
  const belowCount = all18.length - deterioratedCount - improvedCount;

  const renderComparisonMap = useCallback(
    (L, group, modeOverride) => {
      if (!trafficLayerOn) return;
      const activeM = modeOverride || mapMode;
      HK_18_DISTRICTS.forEach((d) => {
        const isSel = d.id === selectedDistrictId;
        const isDet = d.compareDeltaPct >= minChange;
        const isImp = d.compareDeltaPct <= -minChange;

        let fill = '#334650';
        let fillOpacity = 0.28;
        if (activeM === 'baseline') {
          fill = getTrafficColor(d.congestionIndex > 5 ? 'slow' : 'free', colorAssistMode);
          fillOpacity = 0.42;
        } else if (activeM === 'compare') {
          fill = getTrafficColor(d.congestionIndex > 4.5 ? 'congested' : 'slow', colorAssistMode);
          fillOpacity = 0.46;
        } else {
          // Change Map diff choropleth (exact Figma step_146_shot_1 & step_232_shot_1)
          if (isSel) {
            fill = isDet ? '#20A974' : '#36AEC2';
            fillOpacity = 0.45;
          } else if (isDet) {
            fill = '#B90E1F';
            fillOpacity = 0.48;
          } else if (isImp) {
            fill = '#00996C';
            fillOpacity = 0.45;
          }
        }

        const poly = L.polygon(d.polygon, {
          color: isSel ? '#FF504C' : 'rgba(255,255,255,0.65)',
          weight: isSel ? 3 : 1.4,
          fillColor: fill,
          fillOpacity,
        }).addTo(group);

        poly.bindTooltip(
          `<strong>${d.name}</strong><br/>Change: <strong class="mono">${d.compareDeltaPct > 0 ? '+' : ''}${d.compareDeltaPct}%</strong>`,
          { sticky: true }
        );
        poly.on('click', () => setSelectedDistrictId(d.id));
      });
    },
    [selectedDistrictId, minChange, mapMode, colorAssistMode, trafficLayerOn]
  );

  const mapCenter = selectedDistrict ? selectedDistrict.center : [22.295, 114.178];
  const mapZoom = 12;

  return (
    <div className="tp-page">
      {/* Top 5-Control Comparison Filter Bar (matching step_146_shot_1) */}
      <div className="cmp-filter-bar">
        <div className="cmp-filter-box">
          <span className="cmp-filter-label">Baseline Time</span>
          <select className="cmp-filter-select" value={baselineTime} onChange={(e) => setBaselineTime(e.target.value)}>
            <option>28 Sep 2026, 17:15</option>
            <option>21 Sep 2026, 17:15</option>
            <option>Typical Monday, 17:15</option>
          </select>
        </div>

        <div className="cmp-filter-box">
          <span className="cmp-filter-label">Compare With</span>
          <select className="cmp-filter-select" value={compareWith} onChange={(e) => setCompareWith(e.target.value)}>
            <option>5 Oct 2026, 17:15</option>
            <option>29 Oct 2026, 16:00</option>
            <option>Today, 14:42</option>
          </select>
        </div>

        <div className="cmp-filter-box">
          <span className="cmp-filter-label">Metric</span>
          <select className="cmp-filter-select" value={metric} onChange={(e) => setMetric(e.target.value)}>
            <option>Average Speed</option>
            <option>Congestion Index</option>
            <option>Congested Distance</option>
          </select>
        </div>

        <div className="cmp-filter-box">
          <span className="cmp-filter-label">Level</span>
          <select className="cmp-filter-select" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option>18 District</option>
            <option>Strategic Routes</option>
            <option>Arterial Roads</option>
          </select>
        </div>

        <div className="cmp-filter-box">
          <span className="cmp-filter-label">Minimum Change</span>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="mono" style={{ fontSize: '13.5px', fontWeight: 700 }}>{minChange} %</span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                className="widget-menu-btn"
                style={{ width: 22, height: 22 }}
                onClick={() => setMinChange((v) => Math.max(2, v - 2))}
                aria-label="Decrease threshold"
              >
                <Minus size={13} />
              </button>
              <button
                type="button"
                className="widget-menu-btn"
                style={{ width: 22, height: 22 }}
                onClick={() => setMinChange((v) => Math.min(40, v + 2))}
                aria-label="Increase threshold"
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="tp-split">
        {/* Left Narrow Analytics Column (~36%) */}
        <div className="tp-left-narrow">
          {selectedDistrict ? (
            /* District Drill-Down Panel (matching step_232_shot_1) */
            <>
              <section className="widget-card" style={{ borderColor: 'var(--border-accent)' }}>
                <div className="widget-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h2 style={{ fontSize: '16px', fontWeight: 700 }}>{selectedDistrict.name}</h2>
                    <span className="infra-chip mono">ID: {selectedDistrict.code}</span>
                  </div>
                  <button
                    type="button"
                    className="widget-menu-btn"
                    onClick={() => setSelectedDistrictId(null)}
                    title="Back to 18-District Overview"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Roads Congestion Index Change
                  </div>
                  <div className="dist-bar" style={{ height: '10px' }}>
                    <div style={{ width: '16%', background: '#EF6572' }} />
                    <div style={{ width: '2%', background: '#20A974' }} />
                    <div style={{ width: '82%', background: '#52656E' }} />
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '11px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                    <span><span style={{ color: '#EF6572' }}>■</span> {selectedDistrict.compareDeterioratedKm} km Deteriorated</span>
                    <span><span style={{ color: '#20A974' }}>■</span> {selectedDistrict.compareImprovedKm} km Improved</span>
                    <span><span style={{ color: '#8A9AA2' }}>■</span> {selectedDistrict.compareBelowKm} km Below Threshold</span>
                  </div>
                </div>

                <div className="tp-grid-3" style={{ paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
                  <div>
                    <div className="incident-meta-k">Congestion Index</div>
                    <div className="mono" style={{ fontSize: '19px', fontWeight: 700 }}>2.9</div>
                    <div className="kpi-card-delta negative">↑ 61.9%</div>
                  </div>
                  <div>
                    <div className="incident-meta-k">Average Speed</div>
                    <div className="mono" style={{ fontSize: '19px', fontWeight: 700 }}>37.8</div>
                    <div className="kpi-card-delta negative">↓ 14.8%</div>
                  </div>
                  <div>
                    <div className="incident-meta-k">Cong. Distance</div>
                    <div className="mono" style={{ fontSize: '19px', fontWeight: 700 }}>44.6 km</div>
                    <div className="kpi-card-delta negative">↑ 56.9%</div>
                  </div>
                </div>

                <button
                  type="button"
                  className="dashboard-deep-link-btn"
                  onClick={() => onOpenAreaDetail(selectedDistrict.id)}
                >
                  Open {selectedDistrict.name} in 2.1 Area Details <ChevronRight size={15} />
                </button>
              </section>

              {/* Zero-Centered Traffic Speed Difference Chart (matching step_232_shot_1) */}
              <section className="widget-card">
                <div className="widget-header">
                  <h3 className="widget-title">Traffic Speed Difference</h3>
                  <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Comparison minus baseline</span>
                </div>
                <div className="chart-legend-inline">
                  <span className="chart-legend-item"><span className="dist-swatch" style={{ background: '#20A974' }} /> Faster</span>
                  <span className="chart-legend-item"><span className="dist-swatch" style={{ background: '#EF6572' }} /> Slower</span>
                </div>
                <div className="svg-chart-wrap" onMouseLeave={() => setDiffHover(null)}>
                  <svg viewBox="0 0 340 120" style={{ width: '100%', height: 'auto' }}>
                    {[-20, -10, 0, 10, 20].map((val) => {
                      const y = 55 - (val / 20) * 42;
                      return (
                        <g key={val}>
                          <line
                            x1="28"
                            y1={y}
                            x2="316"
                            y2={y}
                            stroke={val === 0 ? 'var(--border-strong)' : 'var(--border-subtle)'}
                            strokeWidth={val === 0 ? '1.2' : '0.7'}
                          />
                          <text x="23" y={y + 3} textAnchor="end" fontSize="8" fill="var(--text-tertiary)" fontFamily="Roboto Mono, monospace">
                            {val > 0 ? `+${val}` : val}
                          </text>
                        </g>
                      );
                    })}
                    {/* Zero-centered line & dots */}
                    <path
                      d={SPEED_DIFF_SERIES.map((pt, i) => {
                        const x = 32 + (i / (SPEED_DIFF_SERIES.length - 1)) * 280;
                        const y = 55 - (pt.diff / 20) * 42;
                        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                      }).join(' ')}
                      fill="none"
                      stroke="#36AEC2"
                      strokeWidth="2"
                    />
                    {SPEED_DIFF_SERIES.map((pt, i) => {
                      const x = 32 + (i / (SPEED_DIFF_SERIES.length - 1)) * 280;
                      const y = 55 - (pt.diff / 20) * 42;
                      return (
                        <circle
                          key={pt.label}
                          cx={x}
                          cy={y}
                          r="3.2"
                          fill={pt.diff >= 0 ? '#20A974' : '#EF6572'}
                          style={{ cursor: 'pointer' }}
                          onMouseEnter={() => setDiffHover(pt)}
                        />
                      );
                    })}
                    {[0, 4, 8, 12].map((i) => (
                      <text
                        key={i}
                        x={32 + (i / (SPEED_DIFF_SERIES.length - 1)) * 280}
                        y="112"
                        textAnchor={i === 12 ? 'end' : 'middle'}
                        fontSize="8.5"
                        fill="var(--text-tertiary)"
                        fontFamily="Roboto Mono, monospace"
                      >
                        {SPEED_DIFF_SERIES[i].label}
                      </text>
                    ))}
                  </svg>
                  {diffHover && (
                    <div className="chart-tooltip" style={{ top: 2, right: 8 }}>
                      <span className="mono">{diffHover.label}</span>:{' '}
                      <strong className="mono" style={{ color: diffHover.diff >= 0 ? '#43C78F' : '#FA8B94' }}>
                        {diffHover.diff >= 0 ? `+${diffHover.diff}` : diffHover.diff} km/h
                      </strong>
                    </div>
                  )}
                </div>
              </section>
            </>
          ) : (
            /* Overview Traffic Change Summary Card (matching step_146_shot_1) */
            <section className="widget-card">
              <div className="widget-header">
                <div className="widget-title-group">
                  <h2 className="widget-title">Traffic Change Summary</h2>
                  <span className="info-trigger" title="Territory-wide delta between Baseline Time and Compare With">
                    <HelpCircle size={14} />
                  </span>
                </div>
              </div>
              <div className="tp-grid-3">
                <div>
                  <div className="incident-meta-k">Congestion Index</div>
                  <div className="mono" style={{ fontSize: '20px', fontWeight: 700, marginTop: 2 }}>2.9</div>
                  <div className="kpi-card-delta negative">↑ 61.9%</div>
                </div>
                <div>
                  <div className="incident-meta-k">Average Speed</div>
                  <div className="mono" style={{ fontSize: '20px', fontWeight: 700, marginTop: 2 }}>37.8</div>
                  <div className="kpi-card-delta negative">↓ 14.8%</div>
                </div>
                <div>
                  <div className="incident-meta-k">Cong. Distance</div>
                  <div className="mono" style={{ fontSize: '20px', fontWeight: 700, marginTop: 2 }}>44.6 km</div>
                  <div className="kpi-card-delta negative">↑ 56.9%</div>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px' }}>
                <div style={{ fontSize: '12px', fontWeight: 500, marginBottom: '8px' }}>
                  18 Districts Congestion Index Change
                </div>
                <div className="district-dots-strip">
                  {all18.map((d) => {
                    const bg =
                      d.deltaPct >= minChange
                        ? '#EF6572'
                        : d.deltaPct <= -minChange
                        ? '#20A974'
                        : '#3C4D55';
                    return (
                      <button
                        key={d.id}
                        type="button"
                        className="district-dot"
                        style={{ background: bg }}
                        title={`${d.name}: ${d.deltaPct > 0 ? '+' : ''}${d.deltaPct}%`}
                        onClick={() => d.hasDetail && setSelectedDistrictId(d.id)}
                      />
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                  <span><span style={{ color: '#EF6572' }}>■</span> {deterioratedCount} Deteriorated</span>
                  <span><span style={{ color: '#20A974' }}>■</span> {improvedCount} Improved</span>
                  <span><span style={{ color: '#8A9AA2' }}>■</span> {belowCount} Below Threshold</span>
                </div>
              </div>
            </section>
          )}

          {/* Special Traffic News during Comparison Window */}
          <section className="widget-card">
            <div className="widget-header">
              <h3 className="widget-title">Special Traffic News</h3>
              <span className="tdas-tag high">2</span>
            </div>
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
                  <span className="ongoing-pill"><span className="ongoing-dot" /> Ongoing 1h 20m</span>
                </div>
                <div className="news-title">Traffic Accident</div>
                <div className="news-location">Wan Chai Road / Boundary Street</div>
                <div className="news-footer">
                  <span className="news-time mono">28 Jul 2026 14:42:00</span>
                  <span className="news-link">View details <ChevronRight size={12} /></span>
                </div>
              </div>
            </div>
          </section>

          {/* Arterial Road Deterioration Ranking Table */}
          <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <h3 className="widget-title">Arterial Road Deterioration Ranking</h3>
                <span className="info-trigger" title="Top Hong Kong arterial roads with largest speed drop vs baseline">
                  <HelpCircle size={14} />
                </span>
              </div>
            </div>
            <table className="tp-table">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Road</th>
                  <th style={{ textAlign: 'right' }}>Speed drop ↓</th>
                  <th style={{ textAlign: 'right' }}>Congestion</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ARTERIAL_RANKING.map((row) => (
                  <tr
                    key={row.road}
                    onClick={() => onOpenRoadDetail(row.roadId, row.road)}
                    title={`Click to inspect ${row.road} in 2.2 Road Traffic Details`}
                  >
                    <td className="mono">{row.rank}</td>
                    <td style={{ fontWeight: 500 }}>{row.road}</td>
                    <td className="mono" style={{ textAlign: 'right', color: 'var(--red-400)' }}>
                      -{row.speedDropPct.toFixed(1)}%
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={`tp-score-pill ${row.level}`}>{row.congestion.toFixed(1)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        {/* Right Map Comparison Area (~64%) */}
        <div className="tp-right-map">
          <div className="cmp-map-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '14px', fontWeight: 600 }}>Map Comparison</span>
              <span className="info-trigger" title="Click any Hong Kong district polygon to drill down into its speed difference chart">
                <HelpCircle size={14} />
              </span>
            </div>
            <div className="cmp-mode-group">
              <button
                type="button"
                className={`cmp-mode-btn ${mapMode === 'change' ? 'active' : ''}`}
                onClick={() => setMapMode('change')}
              >
                <MapIcon size={13} /> Change Map
              </button>
              <button
                type="button"
                className={`cmp-mode-btn ${mapMode === 'side' ? 'active' : ''}`}
                onClick={() => setMapMode('side')}
              >
                <Columns2 size={13} /> Side by Side
              </button>
              <button
                type="button"
                className={`cmp-mode-btn ${mapMode === 'swipe' ? 'active' : ''}`}
                onClick={() => setMapMode('swipe')}
              >
                <SlidersHorizontal size={13} /> Swipe Compare
              </button>
            </div>
          </div>

          {mapMode === 'side' ? (
            <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ position: 'relative', height: '100%' }}>
                <div className="map-legend-tl" style={{ pointerEvents: 'none' }}>
                  <span className="map-legend-pill">Baseline · {baselineTime}</span>
                </div>
                <CsdiMapCanvas
                  language={language}
                  effectiveTheme={effectiveTheme}
                  center={mapCenter}
                  zoom={mapZoom}
                  onRenderLayers={(L, g) => renderComparisonMap(L, g, 'baseline')}
                  renderDeps={[selectedDistrictId, minChange, colorAssistMode, 'baseline']}
                  showTrafficToggle={false}
                />
              </div>
              <div style={{ position: 'relative', height: '100%' }}>
                <div className="map-legend-tl" style={{ pointerEvents: 'none' }}>
                  <span className="map-legend-pill">Compare · {compareWith}</span>
                </div>
                <CsdiMapCanvas
                  language={language}
                  effectiveTheme={effectiveTheme}
                  center={mapCenter}
                  zoom={mapZoom}
                  onRenderLayers={(L, g) => renderComparisonMap(L, g, 'compare')}
                  renderDeps={[selectedDistrictId, minChange, colorAssistMode, 'compare']}
                  showTrafficToggle={false}
                />
              </div>
            </div>
          ) : mapMode === 'swipe' ? (
            <div style={{ flex: 1, minHeight: 0, position: 'relative', borderRadius: '16px', overflow: 'hidden' }}>
              <CsdiMapCanvas
                language={language}
                effectiveTheme={effectiveTheme}
                center={mapCenter}
                zoom={mapZoom}
                onRenderLayers={(L, g) => renderComparisonMap(L, g, 'compare')}
                renderDeps={[selectedDistrictId, minChange, colorAssistMode, 'compare']}
                showTrafficToggle={false}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  clipPath: `inset(0 ${100 - swipePct}% 0 0)`,
                  pointerEvents: 'none',
                  zIndex: 430,
                }}
              >
                <CsdiMapCanvas
                  language={language}
                  effectiveTheme={effectiveTheme}
                  center={mapCenter}
                  zoom={mapZoom}
                  onRenderLayers={(L, g) => renderComparisonMap(L, g, 'baseline')}
                  renderDeps={[selectedDistrictId, minChange, colorAssistMode, 'baseline']}
                  showTrafficToggle={false}
                />
              </div>
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${swipePct}%`,
                  width: '2px',
                  background: '#36AEC2',
                  zIndex: 440,
                  pointerEvents: 'none',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: 18,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 460,
                  background: 'var(--bg-glass)',
                  padding: '8px 16px',
                  borderRadius: '999px',
                  border: '1px solid var(--border-default)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                }}
              >
                <span style={{ fontSize: '11.5px' }}>Baseline</span>
                <input
                  type="range"
                  min="10"
                  max="90"
                  value={swipePct}
                  onChange={(e) => setSwipePct(Number(e.target.value))}
                  style={{ width: '160px', accentColor: '#0A819B' }}
                  aria-label="Swipe comparison divider"
                />
                <span style={{ fontSize: '11.5px' }}>Compare</span>
              </div>
            </div>
          ) : (
            <div style={{ flex: 1, minHeight: 0 }}>
              <CsdiMapCanvas
                language={language}
                effectiveTheme={effectiveTheme}
                center={mapCenter}
                zoom={mapZoom}
                flyTarget={{ lat: mapCenter[0], lng: mapCenter[1], zoom: mapZoom, ts: selectedDistrictId || 'all' }}
                onRenderLayers={(L, g) => renderComparisonMap(L, g, 'change')}
                renderDeps={[selectedDistrictId, minChange, colorAssistMode, 'change']}
                trafficLayerOn={trafficLayerOn}
                onToggleTrafficLayer={() => setTrafficLayerOn((v) => !v)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
