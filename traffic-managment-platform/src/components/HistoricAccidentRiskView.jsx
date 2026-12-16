import React, { useState, useMemo } from 'react';
import {
  Search,
  Download,
  Sun,
  Moon,
  Plus,
  Minus,
  Bookmark,
  BarChart2,
  TrendingUp,
  ScatterChart,
  X,
  Calendar,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  HISTORICAL_QUICK_FILTERS,
  HISTORICAL_WHEN_DAYS,
  HISTORICAL_WHEN_PERIODS,
  HISTORICAL_MONTHLY_ACCIDENTS,
  HISTORICAL_HOTSPOTS,
  LIKELIHOOD_DISTRICT_SCORES,
  LIKELIHOOD_HEAT_POINTS,
} from '../data/incidentWeatherData';

function getThresholdColor(value, redFrom) {
  if (value >= redFrom) return '#ef6572';
  if (value >= redFrom * 0.65) return '#ffc44e';
  return '#00da89';
}

// 4.2 Historical Bottom Chart: Stacked Bar (Fatal/Serious/Slight) OR Normal Range Line
function HistoricalImpactChart({ mode, data }) {
  const [hoverIdx, setHoverIdx] = useState(4); // Jan 2025 default active like Figma
  const width = 760;
  const height = 166;
  const padL = 42;
  const padR = 16;
  const padT = 14;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const totals = data.map((d) => d.fatal + d.serious + d.slight);
  const yMax = Math.max(1800, Math.ceil(Math.max(...totals, ...data.map((d) => d.high)) / 200) * 200);
  const yTicks = [0, Math.round(yMax * 0.25), Math.round(yMax * 0.5), Math.round(yMax * 0.75), yMax];

  const stepX = plotW / data.length;
  const getBarCenter = (i) => padL + stepX * i + stepX / 2;
  const getY = (v) => padT + plotH - (Math.min(yMax, Math.max(0, v)) / yMax) * plotH;

  const active = hoverIdx !== null ? data[hoverIdx] : null;
  const activeTotal = active ? active.fatal + active.serious + active.slight : 0;

  // Normal range polygon & paths
  const upperPts = data.map((d, i) => `${getBarCenter(i).toFixed(1)},${getY(d.high).toFixed(1)}`);
  const lowerPts = [...data]
    .reverse()
    .map((d, idx) => `${getBarCenter(data.length - 1 - idx).toFixed(1)},${getY(d.low).toFixed(1)}`);
  const bandPolygon = [...upperPts, ...lowerPts].join(' ');
  const totalLine = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getBarCenter(i).toFixed(1)} ${getY(d.fatal + d.serious + d.slight).toFixed(1)}`)
    .join(' ');
  const avgLine = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getBarCenter(i).toFixed(1)} ${getY(d.avg).toFixed(1)}`)
    .join(' ');

  return (
    <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: '100%', maxHeight: '165px', display: 'block' }}>
        {yTicks.map((tk) => {
          const y = getY(tk);
          return (
            <g key={tk}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeWidth="0.7" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="var(--text-tertiary)" fontSize="9" fontFamily="Roboto Mono, monospace">
                {tk.toLocaleString()}
              </text>
            </g>
          );
        })}

        {mode === 'stacked' ? (
          data.map((d, i) => {
            const cx = getBarCenter(i);
            const barW = Math.min(28, stepX * 0.52);
            const total = d.fatal + d.serious + d.slight;
            const slightH = (d.slight / yMax) * plotH;
            const seriousH = Math.max(4, (d.serious / yMax) * plotH);
            const fatalH = Math.max(3, (d.fatal / yMax) * plotH);
            const ySlight = padT + plotH - slightH;
            const ySerious = ySlight - seriousH;
            const yFatal = ySerious - fatalH;
            const isHot = hoverIdx === i;

            return (
              <g key={d.month} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(i)}>
                {isHot && (
                  <rect
                    x={cx - barW / 2 - 4}
                    y={padT}
                    width={barW + 8}
                    height={plotH}
                    rx="4"
                    fill="rgba(54, 174, 194, 0.1)"
                  />
                )}
                <rect x={cx - barW / 2} y={ySlight} width={barW} height={slightH} fill="#20a974" rx="1" />
                <rect x={cx - barW / 2} y={ySerious} width={barW} height={seriousH} fill="#f2a93b" />
                <rect x={cx - barW / 2} y={yFatal} width={barW} height={fatalH} fill="#ef6572" rx="2" />
                <text
                  x={cx}
                  y={padT + plotH + 15}
                  textAnchor="middle"
                  fill={isHot ? 'var(--text-primary)' : 'var(--text-tertiary)'}
                  fontWeight={isHot ? '700' : '400'}
                  fontSize="9"
                  fontFamily="Roboto Mono, monospace"
                >
                  {d.short}
                </text>
                {isHot && (
                  <text
                    x={cx}
                    y={Math.max(padT + 9, yFatal - 4)}
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="Roboto Mono, monospace"
                  >
                    {total.toLocaleString()}
                  </text>
                )}
              </g>
            );
          })
        ) : (
          <g>
            <polygon points={bandPolygon} fill="rgba(147, 129, 247, 0.16)" />
            <path d={avgLine} fill="none" stroke="#9381f7" strokeWidth="1.5" strokeDasharray="4 3" />
            <path d={totalLine} fill="none" stroke="#36aec2" strokeWidth="2.2" />
            {data.map((d, i) => {
              const cx = getBarCenter(i);
              const tot = d.fatal + d.serious + d.slight;
              const isHot = hoverIdx === i;
              return (
                <g key={d.month} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(i)}>
                  <rect x={cx - stepX / 2} y={padT} width={stepX} height={plotH} fill="transparent" />
                  <circle
                    cx={cx}
                    cy={getY(tot)}
                    r={isHot ? 4.5 : 2.8}
                    fill={isHot ? '#36aec2' : 'var(--bg-card)'}
                    stroke="#36aec2"
                    strokeWidth="2"
                  />
                  <text
                    x={cx}
                    y={padT + plotH + 15}
                    textAnchor="middle"
                    fill={isHot ? 'var(--text-primary)' : 'var(--text-tertiary)'}
                    fontSize="9"
                    fontFamily="Roboto Mono, monospace"
                  >
                    {d.short}
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </svg>

      {/* Dark Figma Hover Tooltip */}
      {active && (
        <div
          style={{
            position: 'absolute',
            right: '12px',
            top: '6px',
            background: 'var(--bg-tooltip)',
            border: '1px solid var(--border-default)',
            borderRadius: '8px',
            padding: '7px 10px',
            fontSize: '11px',
            color: '#f4f8fa',
            boxShadow: 'var(--shadow-float)',
            pointerEvents: 'none',
            minWidth: '175px',
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: '4px', color: '#36aec2' }}>{active.month}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ color: '#ef6572' }}>● Fatal</span>
            <strong className="mono">{active.fatal}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ color: '#f2a93b' }}>● Serious</span>
            <strong className="mono">{active.serious}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ color: '#43c78f' }}>● Slight</span>
            <strong className="mono">{active.slight.toLocaleString()}</strong>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '12px',
              marginTop: '4px',
              paddingTop: '4px',
              borderTop: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            <span style={{ color: '#aebcc3' }}>Total Accidents</span>
            <strong className="mono">{activeTotal.toLocaleString()}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

// 4.2 Likelihood Right Panel: Scatter Plot (Day vs Night)
function LikelihoodScatterPlot({ districts, onSelectDistrict }) {
  const [hoverId, setHoverId] = useState(null);
  const width = 340;
  const height = 285;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = 0.16;

  const getX = (v) => padL + (v / maxVal) * plotW;
  const getY = (v) => padT + plotH - (v / maxVal) * plotH;
  const ticks = [0, 0.05, 0.1, 0.15];
  const hovered = districts.find((d) => d.id === hoverId);

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {ticks.map((tk) => (
          <g key={tk}>
            <line x1={padL} y1={getY(tk)} x2={padL + plotW} y2={getY(tk)} stroke="var(--border-subtle)" strokeWidth="0.7" />
            <line x1={getX(tk)} y1={padT} x2={getX(tk)} y2={padT + plotH} stroke="var(--border-subtle)" strokeWidth="0.7" />
            <text x={padL - 5} y={getY(tk) + 3} textAnchor="end" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
              {tk.toFixed(2)}
            </text>
            <text x={getX(tk)} y={padT + plotH + 14} textAnchor="middle" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
              {tk.toFixed(2)}
            </text>
          </g>
        ))}

        {/* Diagonal parity line */}
        <line
          x1={getX(0)}
          y1={getY(0)}
          x2={getX(0.15)}
          y2={getY(0.15)}
          stroke="var(--border-strong)"
          strokeDasharray="4 3"
          strokeWidth="1"
        />

        {districts.map((d) => {
          const cx = getX(d.day);
          const cy = getY(d.night);
          const isHot = hoverId === d.id;
          return (
            <g
              key={d.id}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoverId(d.id)}
              onMouseLeave={() => setHoverId(null)}
              onClick={() => onSelectDistrict(d)}
            >
              <circle
                cx={cx}
                cy={cy}
                r={isHot ? 7 : 5}
                fill={d.day > 0.125 ? '#ef6572' : '#36aec2'}
                fillOpacity="0.82"
                stroke="#ffffff"
                strokeWidth={isHot ? 1.8 : 1}
              />
              {(isHot || d.day >= 0.134) && (
                <text x={cx + 7} y={cy + 3} fill="var(--text-primary)" fontSize="8.5" fontWeight="600">
                  {d.name.split(' ')[0]}
                </text>
              )}
            </g>
          );
        })}

        <text x={padL + plotW / 2} y={height - 4} textAnchor="middle" fill="var(--text-secondary)" fontSize="9">
          Day Accident Likelihood
        </text>
        <text
          x={11}
          y={padT + plotH / 2}
          textAnchor="middle"
          fill="var(--text-secondary)"
          fontSize="9"
          transform={`rotate(-90 11 ${padT + plotH / 2})`}
        >
          Night Likelihood
        </text>
      </svg>

      {hovered && (
        <div
          style={{
            position: 'absolute',
            top: '8px',
            left: '44px',
            background: 'var(--bg-tooltip)',
            border: '1px solid var(--border-default)',
            borderRadius: '8px',
            padding: '6px 9px',
            fontSize: '11px',
            color: '#f4f8fa',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontWeight: 700 }}>{hovered.name}</div>
          <div className="mono" style={{ marginTop: '2px' }}>
            Day: <span style={{ color: '#36aec2' }}>{hovered.day.toFixed(3)}</span> · Night:{' '}
            <span style={{ color: '#9381f7' }}>{hovered.night.toFixed(3)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HistoricAccidentRiskView({ language, effectiveTheme, onToast }) {
  const [riskMode, setRiskMode] = useState('historical'); // 'historical' | 'likelihood'

  // Historical filters state
  const [dateFrom, setDateFrom] = useState('2026-10-07');
  const [dateTo, setDateTo] = useState('2026-11-07');
  const [filterSearch, setFilterSearch] = useState('');
  const [selectedFilters, setSelectedFilters] = useState(['Weekdays', 'Morning Peak', 'Evening Peak']);
  const [savedPresets, setSavedPresets] = useState([
    { id: 'preset-1', name: 'Morning Rush Kowloon', filters: ['Weekdays', 'Morning Peak'] },
  ]);
  const [histRedFrom, setHistRedFrom] = useState(50);
  const [histChartMode, setHistChartMode] = useState('stacked'); // 'stacked' | 'normal'

  // Likelihood mode state
  const [likelihoodDate, setLikelihoodDate] = useState('2026-10-14');
  const [dayNight, setDayNight] = useState('day'); // 'day' | 'night'
  const [likelihoodRedFrom, setLikelihoodRedFrom] = useState(50);
  const [topSegmentsCount, setTopSegmentsCount] = useState(500);
  const [districtChartView, setDistrictChartView] = useState('bar'); // 'bar' | 'scatter'
  const [flyTarget, setFlyTarget] = useState(null);

  const toggleFilterTag = (tag) => {
    setSelectedFilters((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  };

  const applyQuickFilter = (qf) => {
    const allPresent = qf.chips.every((c) => selectedFilters.includes(c));
    if (allPresent) {
      setSelectedFilters((prev) => prev.filter((x) => !qf.chips.includes(x)));
    } else {
      setSelectedFilters((prev) => Array.from(new Set([...prev, ...qf.chips])));
    }
  };

  const saveCurrentFilter = () => {
    if (selectedFilters.length === 0) {
      onToast?.('Select at least one filter before saving.');
      return;
    }
    const name = `Saved View #${savedPresets.length + 1} (${selectedFilters.length})`;
    setSavedPresets((prev) => [...prev, { id: `preset-${Date.now()}`, name, filters: [...selectedFilters] }]);
    onToast?.(`Saved filter preset "${name}"`);
  };

  // Filtered hotspots & scaled monthly accident series
  const filteredHotspots = useMemo(() => {
    if (selectedFilters.length === 0) return HISTORICAL_HOTSPOTS;
    return HISTORICAL_HOTSPOTS.filter((hs) => selectedFilters.some((tag) => hs.tags.includes(tag)));
  }, [selectedFilters]);

  const monthlySeries = useMemo(() => {
    const ratio =
      selectedFilters.length === 0
        ? 1
        : Math.max(0.45, Math.min(1, filteredHotspots.length / HISTORICAL_HOTSPOTS.length + 0.15));
    // Keep exact Figma values when default 3 chips are active!
    const isDefault =
      selectedFilters.length === 3 &&
      selectedFilters.includes('Weekdays') &&
      selectedFilters.includes('Morning Peak') &&
      selectedFilters.includes('Evening Peak');
    if (isDefault) return HISTORICAL_MONTHLY_ACCIDENTS;
    return HISTORICAL_MONTHLY_ACCIDENTS.map((m) => ({
      ...m,
      fatal: Math.max(1, Math.round(m.fatal * ratio)),
      serious: Math.max(5, Math.round(m.serious * ratio)),
      slight: Math.max(120, Math.round(m.slight * ratio)),
      avg: Math.round(m.avg * ratio),
      low: Math.round(m.low * ratio),
      high: Math.round(m.high * ratio),
    }));
  }, [selectedFilters, filteredHotspots]);

  const handleDownloadCsv = () => {
    const header = 'Month,Fatal,Serious,Slight,Total\n';
    const rows = monthlySeries
      .map((m) => `${m.month},${m.fatal},${m.serious},${m.slight},${m.fatal + m.serious + m.slight}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tdas_hk_historical_accidents_2024_2025.csv';
    a.click();
    URL.revokeObjectURL(url);
    onToast?.('Downloaded Hong Kong Historical Accident Distribution CSV.');
  };

  // Render Historical Hotspots on CSDI Map
  const renderHistoricalMap = (L, group) => {
    filteredHotspots.forEach((hs) => {
      const color = getThresholdColor(hs.count, histRedFrom);
      const radius = 8 + (hs.count / 100) * 14;
      L.circleMarker([hs.lat, hs.lng], {
        radius: radius + 6,
        color: 'transparent',
        fillColor: color,
        fillOpacity: 0.22,
      }).addTo(group);

      L.circleMarker([hs.lat, hs.lng], {
        radius,
        color: '#ffffff',
        weight: 1.4,
        fillColor: color,
        fillOpacity: 0.85,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45"><strong>${hs.name}</strong><br/>District: ${hs.district}<br/>Accidents: <strong>${hs.count}</strong> (Fatal ${hs.fatal} · Serious ${hs.serious} · Slight ${hs.slight})</div>`
        )
        .addTo(group);
    });
  };

  // Render Likelihood Glowing Heatmap on CSDI Map
  const renderLikelihoodMap = (L, group) => {
    const visibleLimit = Math.max(6, Math.round((topSegmentsCount / 500) * LIKELIHOOD_HEAT_POINTS.length));
    const sorted = [...LIKELIHOOD_HEAT_POINTS]
      .map((pt) => ({ ...pt, score: dayNight === 'day' ? pt.dayRisk : pt.nightRisk }))
      .sort((a, b) => b.score - a.score)
      .slice(0, visibleLimit);

    sorted.forEach((pt) => {
      const color = getThresholdColor(pt.score, likelihoodRedFrom);
      // Outer soft glow halo
      L.circle([pt.lat, pt.lng], {
        radius: pt.radius * 1.18,
        stroke: false,
        fillColor: color,
        fillOpacity: 0.18,
      }).addTo(group);
      // Mid heat layer
      L.circle([pt.lat, pt.lng], {
        radius: pt.radius * 0.62,
        stroke: false,
        fillColor: color,
        fillOpacity: 0.36,
      }).addTo(group);
      // Core hotspot node
      L.circleMarker([pt.lat, pt.lng], {
        radius: 6,
        color: '#ffffff',
        weight: 1.2,
        fillColor: color,
        fillOpacity: 0.92,
      })
        .bindTooltip(
          `${pt.road} (Seg ${pt.segId}) · ${dayNight === 'day' ? 'Day' : 'Night'} Likelihood: ${pt.score}/100`,
          { direction: 'top' }
        )
        .addTo(group);
    });
  };

  const qFilter = filterSearch.trim().toLowerCase();

  return (
    <div className="tp-page" id="page-accident-risks">
      {/* Top Mode Switcher & Contextual Controls */}
      <div className="iw-toolbar">
        <div className="iw-toolbar-group">
          <div className="segmented-control" style={{ width: '240px' }}>
            <button
              type="button"
              id="btn-risk-historical"
              className={`segmented-btn ${riskMode === 'historical' ? 'active' : ''}`}
              onClick={() => setRiskMode('historical')}
            >
              Historical
            </button>
            <button
              type="button"
              id="btn-risk-likelihood"
              className={`segmented-btn ${riskMode === 'likelihood' ? 'active' : ''}`}
              onClick={() => setRiskMode('likelihood')}
            >
              Likelihood
            </button>
          </div>

          {riskMode === 'likelihood' && (
            <>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '8px',
                  padding: '0 10px',
                  height: '32px',
                  fontSize: '12px',
                }}
              >
                <Calendar size={13} color="var(--text-accent)" />
                <input
                  type="date"
                  value={likelihoodDate}
                  onChange={(e) => setLikelihoodDate(e.target.value)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                    fontFamily: 'var(--font-mono)',
                    outline: 'none',
                  }}
                />
              </label>

              <div className="iw-tabs">
                <button
                  type="button"
                  id="btn-likelihood-day"
                  className={`iw-tab-btn ${dayNight === 'day' ? 'active' : ''}`}
                  onClick={() => setDayNight('day')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Sun size={13} /> Day
                </button>
                <button
                  type="button"
                  id="btn-likelihood-night"
                  className={`iw-tab-btn ${dayNight === 'night' ? 'active' : ''}`}
                  onClick={() => setDayNight('night')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Moon size={13} /> Night
                </button>
              </div>
            </>
          )}
        </div>

        <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
          {riskMode === 'historical' ? (
            <>
              Active hotspots: <strong className="mono" style={{ color: 'var(--text-primary)' }}>{filteredHotspots.length}</strong> · Threshold{' '}
              <strong className="mono" style={{ color: '#ef6572' }}>Red ≥ {histRedFrom}</strong>
            </>
          ) : (
            <>
              Forecast Model v2.4 · Top <strong className="mono" style={{ color: 'var(--text-primary)' }}>{topSegmentsCount}</strong> HK road segments ({dayNight === 'day' ? 'Daytime' : 'Nighttime'})
            </>
          )}
        </div>
      </div>

      {/* Body */}
      {riskMode === 'historical' ? (
        /* ================= 4.2 HISTORICAL MODE ================= */
        <div className="iw-risk-shell">
          {/* Left Filter Sidebar */}
          <aside className="iw-filter-sidebar" aria-label="Historical Accident Filters">
            <div>
              <div className="iw-filter-section-title" style={{ marginBottom: '6px' }}>
                <span>Date Range</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <div>
                  <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>From</span>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="iw-select"
                    style={{ width: '100%', padding: '0 6px', fontSize: '11px', marginTop: '2px' }}
                  />
                </div>
                <div>
                  <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>To</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="iw-select"
                    style={{ width: '100%', padding: '0 6px', fontSize: '11px', marginTop: '2px' }}
                  />
                </div>
              </div>
            </div>

            <div style={{ position: 'relative' }}>
              <Search
                size={13}
                style={{
                  position: 'absolute',
                  left: 9,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-tertiary)',
                }}
              />
              <input
                type="text"
                className="iw-search-input"
                style={{ width: '100%' }}
                placeholder="Search all Filters..."
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
              />
            </div>

            {/* Selected Chips */}
            <div>
              <div className="iw-filter-section-title" style={{ marginBottom: '6px' }}>
                <span>Selected ({selectedFilters.length})</span>
                {selectedFilters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedFilters([])}
                    style={{ fontSize: '11px', color: 'var(--text-accent)', textTransform: 'none' }}
                  >
                    Clear all
                  </button>
                )}
              </div>
              <div className="iw-chip-wrap">
                {selectedFilters.map((chip) => (
                  <span key={chip} className="iw-selected-chip">
                    <span>{chip}</span>
                    <button type="button" onClick={() => toggleFilterTag(chip)} aria-label={`Remove ${chip}`}>
                      <X size={11} />
                    </button>
                  </span>
                ))}
                {selectedFilters.length === 0 && (
                  <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>All Hong Kong accidents shown</span>
                )}
              </div>
            </div>

            {/* My Filters */}
            <div>
              <div className="iw-filter-section-title" style={{ marginBottom: '6px' }}>
                <span>My Filters</span>
                <button
                  type="button"
                  onClick={saveCurrentFilter}
                  style={{ fontSize: '11px', color: 'var(--text-accent)', textTransform: 'none' }}
                >
                  + Save current
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {savedPresets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="iw-quick-btn"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    onClick={() => setSelectedFilters(p.filters)}
                  >
                    <Bookmark size={12} color="var(--text-accent)" />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Filters 2x3 Grid */}
            <div>
              <div className="iw-filter-section-title" style={{ marginBottom: '6px' }}>
                <span>Quick Filters</span>
              </div>
              <div className="iw-quick-grid">
                {HISTORICAL_QUICK_FILTERS.filter((qf) => !qFilter || qf.label.toLowerCase().includes(qFilter)).map((qf) => {
                  const isActive = qf.chips.every((c) => selectedFilters.includes(c));
                  return (
                    <button
                      key={qf.id}
                      type="button"
                      className={`iw-quick-btn ${isActive ? 'active' : ''}`}
                      onClick={() => applyQuickFilter(qf)}
                    >
                      {qf.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* When Checkboxes */}
            <div>
              <div className="iw-filter-section-title" style={{ marginBottom: '5px' }}>
                <span>When · Day Type</span>
              </div>
              {HISTORICAL_WHEN_DAYS.filter((d) => !qFilter || d.toLowerCase().includes(qFilter)).map((day) => (
                <label key={day} className="iw-check-row">
                  <input
                    type="checkbox"
                    checked={selectedFilters.includes(day)}
                    onChange={() => toggleFilterTag(day)}
                  />
                  <span>{day}</span>
                </label>
              ))}

              <div className="iw-filter-section-title" style={{ marginTop: '8px', marginBottom: '5px' }}>
                <span>When · Time Period</span>
              </div>
              {HISTORICAL_WHEN_PERIODS.filter((p) => !qFilter || p.toLowerCase().includes(qFilter)).map((period) => (
                <label key={period} className="iw-check-row">
                  <input
                    type="checkbox"
                    checked={selectedFilters.includes(period)}
                    onChange={() => toggleFilterTag(period)}
                  />
                  <span>
                    {period}
                    {period === 'Morning Peak' ? ' (7–10 AM)' : period === 'Evening Peak' ? ' (5–8 PM)' : ''}
                  </span>
                </label>
              ))}
            </div>
          </aside>

          {/* Right Split: Map (Top) + Impact Distribution Stacked Chart (Bottom) */}
          <div className="iw-risk-main">
            <div className="iw-risk-map-box">
              <CsdiMapCanvas
                language={language}
                effectiveTheme={effectiveTheme}
                center={[22.325, 114.165]}
                zoom={12}
                showTrafficToggle={false}
                onRenderLayers={renderHistoricalMap}
                renderDeps={[selectedFilters, histRedFrom]}
              >
                {/* Floating Bottom-Left Accident Count Gradient Slider */}
                <div
                  className="iw-map-float-card"
                  style={{
                    bottom: '12px',
                    left: '14px',
                    width: '295px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', marginBottom: '5px' }}>
                    <span style={{ fontWeight: 600 }}>Accident count</span>
                    <span className="mono" style={{ color: '#ef6572', fontWeight: 700 }}>
                      Red from {histRedFrom}
                    </span>
                  </div>
                  <div className="iw-grad-bar" />
                  <input
                    type="range"
                    min="20"
                    max="90"
                    value={histRedFrom}
                    onChange={(e) => setHistRedFrom(Number(e.target.value))}
                    className="iw-range-input"
                    style={{ width: '100%', marginTop: '4px' }}
                    aria-label="Historical accident count red threshold"
                  />
                  <div
                    className="mono"
                    style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-tertiary)' }}
                  >
                    <span>1</span>
                    <span>50</span>
                    <span>100+</span>
                  </div>
                </div>
              </CsdiMapCanvas>
            </div>

            <section className="iw-risk-chart-box" id="historical-impact-distribution">
              <div className="iw-card-header">
                <div>
                  <div className="iw-card-title">
                    <span>Impact Distribution</span>
                    <span className="iw-count-pill">Sep 2024 – Aug 2025</span>
                  </div>
                </div>
                <div className="iw-toolbar-group">
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', fontSize: '11px', marginRight: '6px' }}>
                    {histChartMode === 'stacked' ? (
                      <>
                        <span style={{ color: '#ef6572' }}>● Fatal</span>
                        <span style={{ color: '#f2a93b' }}>● Serious</span>
                        <span style={{ color: '#43c78f' }}>● Slight</span>
                      </>
                    ) : (
                      <>
                        <span style={{ color: '#36aec2' }}>— Total Accidents</span>
                        <span style={{ color: '#9381f7' }}>-- Average & Typical Range</span>
                      </>
                    )}
                  </div>
                  <div className="iw-tabs">
                    <button
                      type="button"
                      className={`iw-tab-btn ${histChartMode === 'stacked' ? 'active' : ''}`}
                      onClick={() => setHistChartMode('stacked')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <BarChart2 size={12} /> Stacked
                    </button>
                    <button
                      type="button"
                      className={`iw-tab-btn ${histChartMode === 'normal' ? 'active' : ''}`}
                      onClick={() => setHistChartMode('normal')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <TrendingUp size={12} /> Normal Range
                    </button>
                  </div>
                  <button
                    type="button"
                    className="btn-pill-outline"
                    style={{ height: '28px', fontSize: '11.5px', padding: '0 10px' }}
                    onClick={handleDownloadCsv}
                  >
                    <Download size={12} /> Download CSV
                  </button>
                </div>
              </div>

              <HistoricalImpactChart mode={histChartMode} data={monthlySeries} />
            </section>
          </div>
        </div>
      ) : (
        /* ================= 4.2 LIKELIHOOD MODE ================= */
        <div className="tp-split">
          {/* Left/Center ~65% Glowing Heatmap */}
          <div style={{ flex: 1.65, minWidth: 0, height: '100%', position: 'relative' }}>
            <CsdiMapCanvas
              language={language}
              effectiveTheme={effectiveTheme}
              center={[22.332, 114.165]}
              zoom={12}
              flyTarget={flyTarget}
              showTrafficToggle={false}
              onRenderLayers={renderLikelihoodMap}
              renderDeps={[dayNight, likelihoodRedFrom, topSegmentsCount]}
            >
              {/* Floating Top-Left Accident Likelihood Control Card (Figma step_88_shot_1) */}
              <div className="iw-map-float-card" style={{ top: '14px', left: '14px', width: '272px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 700 }}>Accident likelihood</span>
                  <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                    Highest in View 100
                  </span>
                </div>
                <div className="iw-grad-bar" />
                <input
                  type="range"
                  min="25"
                  max="85"
                  value={likelihoodRedFrom}
                  onChange={(e) => setLikelihoodRedFrom(Number(e.target.value))}
                  className="iw-range-input"
                  style={{ width: '100%', marginTop: '4px' }}
                  aria-label="Accident likelihood red threshold"
                />
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginBottom: '10px',
                  }}
                >
                  <span>Low</span>
                  <strong className="mono" style={{ color: '#ef6572' }}>
                    Red from {likelihoodRedFrom}
                  </strong>
                  <span>100</span>
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '14px' }}>
                    Highest probability road segments
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <button
                      type="button"
                      className="map-ctrl-btn"
                      style={{ width: '24px', height: '24px', borderRadius: '6px', background: 'var(--bg-subcard)' }}
                      onClick={() => setTopSegmentsCount((c) => Math.max(100, c - 100))}
                      aria-label="Decrease segment count"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="mono" style={{ fontSize: '12px', fontWeight: 700, minWidth: '34px', textAlign: 'center' }}>
                      {topSegmentsCount}
                    </span>
                    <button
                      type="button"
                      className="map-ctrl-btn"
                      style={{ width: '24px', height: '24px', borderRadius: '6px', background: 'var(--bg-subcard)' }}
                      onClick={() => setTopSegmentsCount((c) => Math.min(1000, c + 100))}
                      aria-label="Increase segment count"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              </div>
            </CsdiMapCanvas>
          </div>

          {/* Right ~35% District Likelihood Comparison Panel */}
          <section
            className="iw-card"
            style={{ flex: 1, minWidth: '350px', height: '100%', overflowY: 'auto' }}
            id="likelihood-district-panel"
          >
            <div className="iw-card-header">
              <div className="iw-card-title">Accident Likelihood in Area District</div>
              <div className="iw-tabs">
                <button
                  type="button"
                  className={`iw-tab-btn ${districtChartView === 'bar' ? 'active' : ''}`}
                  onClick={() => setDistrictChartView('bar')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <BarChart2 size={12} /> Bar
                </button>
                <button
                  type="button"
                  className={`iw-tab-btn ${districtChartView === 'scatter' ? 'active' : ''}`}
                  onClick={() => setDistrictChartView('scatter')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <ScatterChart size={12} /> Scatter
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: '#36aec2' }} /> Day Likelihood
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: '#9381f7' }} /> Night Likelihood
              </span>
              <span className="mono" style={{ marginLeft: 'auto', fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                Scale 0.00–0.15
              </span>
            </div>

            {districtChartView === 'bar' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {LIKELIHOOD_DISTRICT_SCORES.map((d) => {
                  const dayPct = Math.min(100, (d.day / 0.155) * 100);
                  const nightPct = Math.min(100, (d.night / 0.155) * 100);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setFlyTarget({ lat: d.lat, lng: d.lng, zoom: 13, ts: Date.now() });
                        onToast?.(`Focused likelihood heatmap on ${d.name} (${d.segments} high-risk segments)`);
                      }}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '126px 1fr 44px',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '3px 5px',
                        borderRadius: '6px',
                        textAlign: 'left',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '11.5px',
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {d.name}
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <div className="pt-bar-track" style={{ height: '5px' }}>
                          <div className="pt-bar-fill" style={{ width: `${dayPct}%`, background: '#36aec2' }} />
                        </div>
                        <div className="pt-bar-track" style={{ height: '5px' }}>
                          <div className="pt-bar-fill" style={{ width: `${nightPct}%`, background: '#9381f7' }} />
                        </div>
                      </div>
                      <div className="mono" style={{ fontSize: '10px', textAlign: 'right', lineHeight: '12px' }}>
                        <div style={{ color: '#36aec2', fontWeight: 600 }}>{d.day.toFixed(3)}</div>
                        <div style={{ color: '#9381f7' }}>{d.night.toFixed(3)}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <LikelihoodScatterPlot
                districts={LIKELIHOOD_DISTRICT_SCORES}
                onSelectDistrict={(d) => {
                  setFlyTarget({ lat: d.lat, lng: d.lng, zoom: 13, ts: Date.now() });
                  onToast?.(`Focused on ${d.name}`);
                }}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
