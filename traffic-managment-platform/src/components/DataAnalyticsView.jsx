import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Calendar,
  ChevronDown,
  MapPin,
  SlidersHorizontal,
  Bookmark,
  BookmarkPlus,
  Download,
  Check,
  Search,
  BarChart2,
  Gauge,
  TrendingUp,
  Grid,
  Table2,
  FilePlus2,
  X,
  Plus,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  QUERY_DOMAINS,
  QUERY_INDICATORS,
  QUERY_DISTRICTS,
  QUERY_STRATEGIC_ROUTES,
  SPATIAL_TEMPORAL_HOURS,
  DEFAULT_SAVED_VIEWS,
} from '../data/analyticsReportData';

const TIER_COLORS = {
  1: { color: '#00996c', label: 'Free' },
  2: { color: '#00da89', label: 'Basic' },
  3: { color: '#ffc44e', label: 'Slow' },
  4: { color: '#ff504c', label: 'Congested' },
  5: { color: '#b90e1f', label: 'Severe' },
};

function computeDistrictValue(district, indicatorId, agg, timeOfDay) {
  const todFactor =
    timeOfDay === 'Morning Peak'
      ? 1.16
      : timeOfDay === 'Evening Peak'
      ? 1.22
      : timeOfDay === 'Night'
      ? 0.72
      : 1.0;
  const aggFactor = agg === 'Max' ? 1.18 : agg === 'Min' ? 0.82 : 1.0;

  let base = district.congestion;
  if (indicatorId === 'avg_speed') base = district.speed / (todFactor > 1 ? 1.14 : todFactor < 1 ? 0.82 : 1);
  else if (indicatorId === 'journey_time') base = district.jt * todFactor;
  else if (indicatorId === 'congestion_dist') base = district.congestion * 6.8 * todFactor;
  else if (indicatorId === 'delay_time') base = district.congestion * 2.1 * todFactor;
  else if (indicatorId === 'vc_ratio') base = Math.min(1.18, district.vc * (todFactor > 1 ? 1.08 : 0.96));
  else if (indicatorId === 'tunnel_travel_time') base = 9.5 + district.congestion * 1.9 * todFactor;
  else if (indicatorId === 'road_class_speed') base = district.speed * 1.38;
  else if (indicatorId === 'bus_speed') base = district.busSpeed;
  else if (indicatorId === 'gmb_speed') base = district.busSpeed + 3.2;
  else if (indicatorId === 'taxi_occupancy') base = Math.min(96, district.taxiOcc * (todFactor > 1 ? 1.06 : 0.95));
  else if (indicatorId === 'taxi_od_volume') base = 12 + district.incidents * 1.35;
  else if (indicatorId === 'mttd_ridership') base = Number((0.28 + district.incidents * 0.025).toFixed(2));
  else if (indicatorId === 'pt_stop_coverage') base = 14 + district.congestion * 3.8;
  else if (indicatorId === 'incident_recovery') base = 52 + district.incidents * 2.4;
  else if (indicatorId === 'accident_likelihood') base = district.risk;
  else if (indicatorId === 'weather_speed_impact') base = Number((-(6 + district.congestion * 1.7)).toFixed(1));
  else if (indicatorId === 'parking_vacancy') base = district.parking;
  else if (indicatorId === 'detector_flow') base = Math.round(1450 + district.congestion * 360 * todFactor);
  else if (indicatorId === 'cycling_lamppost') base = 55 + (district.parking * 0.7);
  else base = district.congestion * (todFactor > 1 ? 1.12 : todFactor < 1 ? 0.76 : 1);

  const val = base * (indicatorId === 'avg_speed' ? (agg === 'Max' ? 1.14 : agg === 'Min' ? 0.84 : 1) : aggFactor);
  if (indicatorId === 'detector_flow') return Math.round(val);
  if (indicatorId === 'vc_ratio' || indicatorId === 'mttd_ridership') return Number(val.toFixed(2));
  return Number(val.toFixed(1));
}

function getCongestionLabel(val, max) {
  const ratio = Math.abs(val) / (max || 10);
  if (ratio < 0.25) return 'Free-flow';
  if (ratio < 0.42) return 'Light';
  if (ratio < 0.62) return 'Slow-moving';
  if (ratio < 0.8) return 'Congested';
  return 'Severe';
}

// Figma 5.0 Semi-Circular Segmented Dial Gauge (step_6.png)
function SemiCircleGauge({ title, value, max = 10, unit = '', statusLabel }) {
  const clamped = Math.max(0, Math.min(max, Math.abs(value)));
  const angleDeg = -90 + (clamped / max) * 180;
  const segments = [
    { start: -180, end: -144, color: '#00996c' },
    { start: -144, end: -108, color: '#00da89' },
    { start: -108, end: -72, color: '#ffc44e' },
    { start: -72, end: -36, color: '#ff504c' },
    { start: -36, end: 0, color: '#b90e1f' },
  ];

  const cx = 100;
  const cy = 94;
  const r = 68;
  const arcPath = (startDeg, endDeg) => {
    const s = (startDeg * Math.PI) / 180;
    const e = (endDeg * Math.PI) / 180;
    const x1 = cx + r * Math.cos(s);
    const y1 = cy + r * Math.sin(s);
    const x2 = cx + r * Math.cos(e);
    const y2 = cy + r * Math.sin(e);
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  return (
    <div
      style={{
        background: 'var(--bg-subcard)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '12px',
        padding: '14px 12px 12px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
        {title}
      </div>
      <svg viewBox="0 0 200 112" style={{ width: '100%', maxWidth: '210px', height: 'auto' }}>
        {segments.map((seg, i) => (
          <path
            key={i}
            d={arcPath(seg.start + 1.5, seg.end - 1.5)}
            fill="none"
            stroke={seg.color}
            strokeWidth="12"
            strokeLinecap="round"
          />
        ))}
        {/* Scale tick labels */}
        <text x="26" y="102" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
          0
        </text>
        <text x="100" y="18" textAnchor="middle" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
          {Math.round(max / 2)}
        </text>
        <text x="174" y="102" textAnchor="end" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
          {max}
        </text>

        {/* Needle */}
        <g transform={`rotate(${angleDeg} ${cx} ${cy})`}>
          <line x1={cx} y1={cy} x2={cx} y2={cy - 52} stroke="#f7bc2d" strokeWidth="3" strokeLinecap="round" />
          <circle cx={cx} cy={cy} r="5.5" fill="#f7bc2d" stroke="var(--bg-card)" strokeWidth="2" />
        </g>
      </svg>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginTop: '-4px' }}>
        <span className="mono" style={{ fontSize: '26px', fontWeight: 700, color: 'var(--text-primary)' }}>
          {value}
        </span>
        {unit && <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{unit}</span>}
      </div>
      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>{statusLabel}</div>
    </div>
  );
}

// Multi-Period / Granularity Interactive Time-Series Chart
function QueryTrendChart({ rows, indicator, granularity, comparePeriod }) {
  const [hoverIdx, setHoverIdx] = useState(4);
  const labels =
    granularity === '5 min'
      ? ['08:00', '08:15', '08:30', '08:45', '09:00', '09:15', '09:30', '09:45', '10:00']
      : granularity === 'Hour'
      ? ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00']
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const baseMean = rows.reduce((s, r) => s + Math.abs(r.value), 0) / Math.max(1, rows.length);
  const multipliers =
    labels.length === 7
      ? [0.96, 1.02, 1.05, 1.01, 1.12, 0.84, 0.78]
      : [0.76, 1.18, 1.04, 0.94, 0.97, 1.09, 1.22, 0.95, 0.78];

  const primarySeries = multipliers.map((m) => Number((baseMean * m).toFixed(1)));
  const compareSeries = multipliers.map((m, i) => Number((baseMean * m * (0.91 + (i % 3) * 0.03)).toFixed(1)));

  const width = 460;
  const height = 186;
  const padL = 38;
  const padR = 16;
  const padT = 18;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const yMax = Math.max(indicator.scaleMax * 0.4, Math.ceil((Math.max(...primarySeries, ...compareSeries) * 1.2) / 5) * 5);

  const getX = (i) => padL + (i / (labels.length - 1)) * plotW;
  const getY = (v) => padT + plotH - (Math.min(yMax, Math.max(0, v)) / yMax) * plotH;
  const makePath = (arr) => arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');
  const areaPath = `${makePath(primarySeries)} L ${getX(labels.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <defs>
          <linearGradient id="dqTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#36aec2" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#36aec2" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const val = Number((yMax * f).toFixed(1));
          const y = getY(val);
          return (
            <g key={f}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeWidth="0.7" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
                {val}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#dqTrendGrad)" />
        {comparePeriod && (
          <path d={makePath(compareSeries)} fill="none" stroke="#9381f7" strokeWidth="1.7" strokeDasharray="4 3" />
        )}
        <path d={makePath(primarySeries)} fill="none" stroke="#36aec2" strokeWidth="2.2" />

        {labels.map((lbl, i) => {
          const x = getX(i);
          const isHot = hoverIdx === i;
          return (
            <g key={lbl} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(i)}>
              {isHot && (
                <>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--border-strong)" strokeDasharray="2 2" />
                  <circle cx={x} cy={getY(primarySeries[i])} r="4.2" fill="#36aec2" stroke="#ffffff" strokeWidth="1.5" />
                  {comparePeriod && (
                    <circle cx={x} cy={getY(compareSeries[i])} r="3.5" fill="#9381f7" stroke="#ffffff" strokeWidth="1.2" />
                  )}
                </>
              )}
              <rect x={x - plotW / (labels.length * 2)} y={padT} width={plotW / labels.length} height={plotH} fill="transparent" />
              <text
                x={x}
                y={padT + plotH + 15}
                textAnchor="middle"
                fill={isHot ? 'var(--text-primary)' : 'var(--text-tertiary)'}
                fontSize="8.5"
                fontFamily="Roboto Mono, monospace"
              >
                {lbl}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        className="mono"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '11px',
          marginTop: '6px',
          padding: '6px 9px',
          borderRadius: '8px',
          background: 'var(--bg-subcard)',
          color: 'var(--text-primary)',
        }}
      >
        <span>{labels[Math.min(hoverIdx, labels.length - 1)]} ({granularity})</span>
        <span>
          Period 1: <strong style={{ color: '#36aec2' }}>{primarySeries[Math.min(hoverIdx, labels.length - 1)]} {indicator.unit}</strong>
          {comparePeriod && (
            <>
              {' '}· Period 2: <strong style={{ color: '#9381f7' }}>{compareSeries[Math.min(hoverIdx, labels.length - 1)]}</strong>
            </>
          )}
        </span>
      </div>
    </div>
  );
}

export default function DataAnalyticsView({
  language,
  effectiveTheme,
  onOpenReportBuilder,
  onToast,
}) {
  const [domain, setDomain] = useState('network');
  const [indicatorId, setIndicatorId] = useState('congestion_index');
  const [granularity, setGranularity] = useState('Day');
  const [aggregation, setAggregation] = useState('Average');

  // Time Period state
  const [dateFrom, setDateFrom] = useState('2026-10-15');
  const [dateTo, setDateTo] = useState('2026-11-08');
  const [dateLabel, setDateLabel] = useState('8 Nov 2026');
  const [timeOfDay, setTimeOfDay] = useState('All day');
  const [dayTypes, setDayTypes] = useState(['Weekday', 'Weekend', 'Public Holiday']);
  const [comparePeriod, setComparePeriod] = useState(false);

  // Spatial Conditions state
  const [spatialType, setSpatialType] = useState('hk'); // 'hk' | 'district' | 'route'
  const [selectedDistrictIds, setSelectedDistrictIds] = useState(['wc', 'tw']);
  const [selectedRouteId, setSelectedRouteId] = useState('route-2');
  const [districtSearch, setDistrictSearch] = useState('');

  // Popover & chart state
  const [openPopover, setOpenPopover] = useState(null); // 'date' | 'indicator' | 'gran' | 'spatial' | 'saved'
  const [chartMode, setChartMode] = useState('gauge'); // 'gauge' | 'bars' | 'trend' | 'matrix' | 'table'
  const [savedViews, setSavedViews] = useState(DEFAULT_SAVED_VIEWS);
  const [hoveredMatrixCell, setHoveredMatrixCell] = useState(null);
  const [flyTarget, setFlyTarget] = useState(null);

  const barRef = useRef(null);

  useEffect(() => {
    const closeOnOutside = (e) => {
      if (barRef.current && !barRef.current.contains(e.target)) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', closeOnOutside);
    return () => document.removeEventListener('mousedown', closeOnOutside);
  }, []);

  const domainIndicators = QUERY_INDICATORS[domain] || QUERY_INDICATORS.network;
  const activeIndicator =
    domainIndicators.find((ind) => ind.id === indicatorId) || domainIndicators[0];

  const handleChangeDomain = (nextDomain) => {
    setDomain(nextDomain);
    const first = QUERY_INDICATORS[nextDomain][0];
    setIndicatorId(first.id);
    setChartMode(first.defaultChart);
    setOpenPopover(null);
  };

  const handleSelectIndicator = (ind) => {
    setIndicatorId(ind.id);
    if (ind.id === 'spatial_temporal') {
      setSpatialType('route');
      setChartMode('matrix');
    } else {
      setChartMode(ind.defaultChart);
    }
    setOpenPopover(null);
  };

  const activeRoute =
    QUERY_STRATEGIC_ROUTES.find((r) => r.id === selectedRouteId) || QUERY_STRATEGIC_ROUTES[0];

  // Computed rows for query results & CSV export
  const queryRows = useMemo(() => {
    const targetDistricts =
      spatialType === 'district'
        ? QUERY_DISTRICTS.filter((d) => selectedDistrictIds.includes(d.id))
        : QUERY_DISTRICTS;

    return targetDistricts.map((d) => {
      const val = computeDistrictValue(d, activeIndicator.id, aggregation, timeOfDay);
      const prevVal = Number((val * 0.94).toFixed(1));
      const deltaPct = prevVal !== 0 ? Number((((val - prevVal) / Math.abs(prevVal)) * 100).toFixed(1)) : 0;
      return {
        id: d.id,
        name: d.name,
        short: d.short,
        lat: d.lat,
        lng: d.lng,
        value: val,
        compareVal: prevVal,
        deltaPct,
        status: getCongestionLabel(val, activeIndicator.scaleMax),
      };
    });
  }, [spatialType, selectedDistrictIds, activeIndicator, aggregation, timeOfDay]);

  const citySummaryValue = useMemo(() => {
    if (activeIndicator.id === 'congestion_index' && spatialType === 'hk' && aggregation === 'Average' && timeOfDay === 'All day') {
      return 4.4;
    }
    if (!queryRows.length) return activeIndicator.cityAvg;
    const avg = queryRows.reduce((s, r) => s + r.value, 0) / queryRows.length;
    return activeIndicator.id === 'detector_flow' ? Math.round(avg) : Number(avg.toFixed(1));
  }, [queryRows, activeIndicator, spatialType, aggregation, timeOfDay]);

  const spatialPillLabel =
    spatialType === 'hk'
      ? 'Hong Kong'
      : spatialType === 'route'
      ? activeRoute.name
      : selectedDistrictIds.length === 1
      ? QUERY_DISTRICTS.find((d) => d.id === selectedDistrictIds[0])?.short || '1 District'
      : `${selectedDistrictIds.length} Districts`;

  const handleSaveView = () => {
    const label = `${activeIndicator.name.split(' ')[0]} · ${spatialPillLabel}`;
    const next = {
      id: `sv-${Date.now()}`,
      name: label,
      domain,
      indicator: activeIndicator.id,
      spatialType,
      districts: [...selectedDistrictIds],
      routeId: selectedRouteId,
      granularity,
      aggregation,
      dateLabel,
      timeOfDay,
    };
    setSavedViews((prev) => [next, ...prev]);
    onToast?.(`Saved query view "${label}"`);
  };

  const applySavedView = (sv) => {
    setDomain(sv.domain);
    setIndicatorId(sv.indicator);
    setSpatialType(sv.spatialType);
    setSelectedDistrictIds(sv.districts);
    setSelectedRouteId(sv.routeId);
    setGranularity(sv.granularity);
    setAggregation(sv.aggregation);
    setDateLabel(sv.dateLabel);
    setTimeOfDay(sv.timeOfDay);
    const ind = (QUERY_INDICATORS[sv.domain] || []).find((i) => i.id === sv.indicator);
    if (ind) setChartMode(ind.defaultChart);
    setOpenPopover(null);
    onToast?.(`Loaded saved view "${sv.name}"`);
  };

  const handleDownloadCsv = () => {
    const header = `Location,Indicator,Value,Unit,Aggregation,Granularity,TimeOfDay\n`;
    const body = queryRows
      .map((r) => `"${r.name}","${activeIndicator.name}",${r.value},"${activeIndicator.unit}",${aggregation},${granularity},"${timeOfDay}"`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tdas_query_${activeIndicator.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.(`Downloaded CSV for "${activeIndicator.name}".`);
  };

  const handleDownloadJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      domain,
      indicator: activeIndicator.name,
      unit: activeIndicator.unit,
      granularity,
      aggregation,
      dateLabel,
      timeOfDay,
      spatialScope: spatialPillLabel,
      rows: queryRows,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tdas_query_${activeIndicator.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.(`Exported JSON dataset for "${activeIndicator.name}".`);
  };

  // Render GIS Map Layers corresponding to active query
  const renderQueryMap = (L, group) => {
    if (spatialType === 'route') {
      L.polyline(activeRoute.corridor, { color: '#36aec2', weight: 10, opacity: 0.28 }).addTo(group);
      L.polyline(activeRoute.corridor, { color: '#38bdf8', weight: 4.5, opacity: 0.95 })
        .bindTooltip(`${activeRoute.name} · ${activeIndicator.name}`, { sticky: true })
        .addTo(group);
      activeRoute.corridor.forEach((pt, idx) => {
        L.circleMarker(pt, {
          radius: 5.5,
          color: '#ffffff',
          weight: 1.5,
          fillColor: idx === 2 || idx === 3 ? '#ff504c' : '#00da89',
          fillOpacity: 0.95,
        }).addTo(group);
      });
      return;
    }

    queryRows.forEach((row, idx) => {
      const ratio = Math.abs(row.value) / (activeIndicator.scaleMax || 10);
      const isSelectedDist = spatialType === 'district';
      const fillColor = isSelectedDist
        ? idx % 2 === 0
          ? '#36aec2'
          : '#9381f7'
        : ratio >= 0.65
        ? '#ef6572'
        : ratio >= 0.42
        ? '#ffc44e'
        : '#00da89';

      L.circleMarker([row.lat, row.lng], {
        radius: isSelectedDist ? 22 : 14,
        color: 'transparent',
        fillColor,
        fillOpacity: 0.24,
      }).addTo(group);

      const badge = L.divIcon({
        className: 'iw-cluster-pin',
        html: `<span style="font-size:10.5px">${row.value}</span>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });

      L.marker([row.lat, row.lng], { icon: badge })
        .bindTooltip(`${row.name}: ${row.value} ${activeIndicator.unit}`, { direction: 'top' })
        .on('click', () => {
          setSpatialType('district');
          setSelectedDistrictIds((prev) =>
            prev.includes(row.id) ? prev : [...prev.slice(-2), row.id]
          );
          if (chartMode === 'gauge' && selectedDistrictIds.length >= 1) {
            setChartMode('bars');
          }
        })
        .addTo(group);
    });
  };

  return (
    <div className="tp-page" id="page-data-analytics">
      {/* Underlined Domain Tabs (Exact Figma 5.0 Structure) */}
      <div className="dq-domain-bar">
        <div className="dq-domain-tabs" role="tablist" aria-label="Indicator Domains">
          {QUERY_DOMAINS.map((d) => (
            <button
              key={d.id}
              type="button"
              id={`dq-domain-${d.id}`}
              role="tab"
              aria-selected={domain === d.id}
              className={`dq-domain-tab ${domain === d.id ? 'active' : ''}`}
              onClick={() => handleChangeDomain(d.id)}
            >
              <span>{d.label}</span>
              <span className="iw-count-pill">{d.count}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          id="btn-send-to-report"
          className="btn-pill-outline"
          style={{ height: '30px', fontSize: '12px', marginBottom: '6px' }}
          onClick={() =>
            onOpenReportBuilder?.({
              indicatorName: activeIndicator.name,
              spatialScope: spatialPillLabel,
              value: `${citySummaryValue} ${activeIndicator.unit}`,
            })
          }
        >
          <FilePlus2 size={13} />
          <span>Add Query to 5.2 Report</span>
        </button>
      </div>

      {/* Compact Pill Filter Bar (Figma Option 1) */}
      <div className="dq-pill-bar" ref={barRef}>
        <div className="dq-pill-group">
          {/* Pill 1: Time Period Popover */}
          <div className="dq-filter-pill-wrap">
            <button
              type="button"
              id="dq-pill-date"
              className={`dq-filter-pill ${openPopover === 'date' ? 'open' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'date' ? null : 'date'))}
            >
              <Calendar size={14} color="var(--text-accent)" />
              <span>
                {dateLabel} · {timeOfDay}
              </span>
              <ChevronDown size={13} opacity={0.7} />
            </button>

            {openPopover === 'date' && (
              <div className="dq-popover" style={{ minWidth: '330px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '12.5px' }}>Time Period &amp; Day Type</strong>
                  <button
                    type="button"
                    className="news-link"
                    style={{ fontSize: '11px' }}
                    onClick={() => setComparePeriod((v) => !v)}
                  >
                    <Plus size={12} /> {comparePeriod ? 'Remove Compare Period' : 'Add Compare Period'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                  {['Yesterday', '8 Nov 2026', 'Last 7 Days', '15 Sep – 14 Oct 2026'].map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`tp-pill ${dateLabel === p ? 'active' : ''}`}
                      style={{ height: '26px', fontSize: '11px' }}
                      onClick={() => setDateLabel(p)}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <label className="rg-field-label">Start Date</label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => {
                        setDateFrom(e.target.value);
                        setDateLabel(`${e.target.value} → ${dateTo}`);
                      }}
                      className="rg-input"
                    />
                  </div>
                  <div>
                    <label className="rg-field-label">End Date</label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => {
                        setDateTo(e.target.value);
                        setDateLabel(`${dateFrom} → ${e.target.value}`);
                      }}
                      className="rg-input"
                    />
                  </div>
                </div>

                <div>
                  <label className="rg-field-label">Time of Day</label>
                  <select
                    className="iw-select"
                    style={{ width: '100%' }}
                    value={timeOfDay}
                    onChange={(e) => setTimeOfDay(e.target.value)}
                  >
                    <option value="All day">All day</option>
                    <option value="Morning Peak">Morning Peak (07:00–10:00)</option>
                    <option value="Midday">Midday (11:00–16:00)</option>
                    <option value="Evening Peak">Evening Peak (17:00–20:00)</option>
                    <option value="Night">Night (21:00–06:00)</option>
                  </select>
                </div>

                <div>
                  <label className="rg-field-label">Day Type</label>
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    {['Weekday', 'Weekend', 'Public Holiday'].map((dt) => (
                      <label key={dt} className="iw-check-row">
                        <input
                          type="checkbox"
                          checked={dayTypes.includes(dt)}
                          onChange={() =>
                            setDayTypes((prev) =>
                              prev.includes(dt) ? prev.filter((x) => x !== dt) : [...prev, dt]
                            )
                          }
                        />
                        <span>{dt}</span>
                      </label>
                    ))}
                  </div>
                  {dayTypes.length === 0 && (
                    <div style={{ fontSize: '11px', color: '#ef6572', marginTop: '4px' }}>
                      Please select at least one day type
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="tp-pill active"
                    disabled={dayTypes.length === 0}
                    onClick={() => setOpenPopover(null)}
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Pill 2: Indicator Picker Dropdown (All 21 Indicators across 3 domains) */}
          <div className="dq-filter-pill-wrap">
            <button
              type="button"
              id="dq-pill-indicator"
              className={`dq-filter-pill ${openPopover === 'indicator' ? 'open' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'indicator' ? null : 'indicator'))}
            >
              <span>{activeIndicator.name}</span>
              <ChevronDown size={13} opacity={0.7} />
            </button>

            {openPopover === 'indicator' && (
              <div className="dq-popover" style={{ minWidth: '330px', maxHeight: '360px', overflowY: 'auto' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
                  Indicator ({QUERY_DOMAINS.find((d) => d.id === domain)?.label})
                </div>
                {domainIndicators.map((ind) => {
                  const isSel = ind.id === activeIndicator.id;
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      id={`dq-ind-${ind.id}`}
                      className={`dq-indicator-item ${isSel ? 'active' : ''}`}
                      onClick={() => handleSelectIndicator(ind)}
                    >
                      <div>
                        <div style={{ fontSize: '12.5px', fontWeight: isSel ? 700 : 500 }}>{ind.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                          {ind.desc}
                        </div>
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-accent)' }}>
                          {ind.unit}
                        </span>
                        {isSel && <Check size={14} color="var(--text-accent)" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pill 3: Granularity & Aggregation Popover */}
          <div className="dq-filter-pill-wrap">
            <button
              type="button"
              id="dq-pill-granularity"
              className={`dq-filter-pill ${openPopover === 'gran' ? 'open' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'gran' ? null : 'gran'))}
            >
              <SlidersHorizontal size={13} color="var(--text-accent)" />
              <span>
                {granularity} · {aggregation}
              </span>
              <ChevronDown size={13} opacity={0.7} />
            </button>

            {openPopover === 'gran' && (
              <div className="dq-popover" style={{ minWidth: '260px' }}>
                <div>
                  <label className="rg-field-label">Granularity</label>
                  <div className="iw-tabs" style={{ width: '100%' }}>
                    {['Day', 'Hour', '5 min'].map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`iw-tab-btn ${granularity === g ? 'active' : ''}`}
                        style={{ flex: 1 }}
                        onClick={() => setGranularity(g)}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="rg-field-label">Aggregation</label>
                  <div className="iw-tabs" style={{ width: '100%' }}>
                    {['Average', 'Max', 'Min'].map((a) => (
                      <button
                        key={a}
                        type="button"
                        className={`iw-tab-btn ${aggregation === a ? 'active' : ''}`}
                        style={{ flex: 1 }}
                        onClick={() => setAggregation(a)}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Pill 4: Spatial Conditions Popover */}
          <div className="dq-filter-pill-wrap">
            <button
              type="button"
              id="dq-pill-spatial"
              className={`dq-filter-pill ${openPopover === 'spatial' ? 'open' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'spatial' ? null : 'spatial'))}
            >
              <MapPin size={13} color="var(--text-accent)" />
              <span>{spatialPillLabel}</span>
              <ChevronDown size={13} opacity={0.7} />
            </button>

            {openPopover === 'spatial' && (
              <div className="dq-popover" style={{ minWidth: '305px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
                  Spatial Conditions
                </div>

                {[
                  { id: 'hk', label: 'Hong Kong (Territory-Wide)' },
                  { id: 'district', label: 'District / Sub-district Comparison' },
                  { id: 'route', label: 'Strategic Route Corridor (IRN)' },
                ].map((opt) => (
                  <label key={opt.id} className="iw-check-row" style={{ fontWeight: spatialType === opt.id ? 600 : 400 }}>
                    <input
                      type="radio"
                      name="dq-spatial"
                      checked={spatialType === opt.id}
                      onChange={() => setSpatialType(opt.id)}
                      style={{ accentColor: 'var(--primary-400)' }}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}

                {spatialType === 'district' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', paddingLeft: '6px' }}>
                    <div style={{ position: 'relative' }}>
                      <Search
                        size={12}
                        style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}
                      />
                      <input
                        type="text"
                        className="rg-input"
                        style={{ paddingLeft: '26px' }}
                        placeholder="Search district (select up to 4)..."
                        value={districtSearch}
                        onChange={(e) => setDistrictSearch(e.target.value)}
                      />
                    </div>
                    <div className="iw-chip-wrap">
                      {selectedDistrictIds.map((id) => {
                        const d = QUERY_DISTRICTS.find((x) => x.id === id);
                        return (
                          <span key={id} className="iw-selected-chip">
                            {d?.short}
                            <button
                              type="button"
                              onClick={() => setSelectedDistrictIds((prev) => prev.filter((x) => x !== id))}
                            >
                              <X size={11} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                    {selectedDistrictIds.length === 0 && (
                      <div style={{ fontSize: '11px', color: '#ef6572' }}>Please select at least one district</div>
                    )}
                    <div style={{ maxHeight: '130px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {QUERY_DISTRICTS.filter((d) =>
                        d.name.toLowerCase().includes(districtSearch.trim().toLowerCase())
                      ).map((d) => {
                        const checked = selectedDistrictIds.includes(d.id);
                        return (
                          <label key={d.id} className="iw-check-row" style={{ fontSize: '11.5px' }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedDistrictIds((prev) =>
                                  prev.includes(d.id)
                                    ? prev.filter((x) => x !== d.id)
                                    : prev.length >= 4
                                    ? [...prev.slice(1), d.id]
                                    : [...prev, d.id]
                                )
                              }
                            />
                            <span>{d.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {spatialType === 'route' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', paddingLeft: '6px' }}>
                    {QUERY_STRATEGIC_ROUTES.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className={`iw-quick-btn ${selectedRouteId === r.id ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedRouteId(r.id);
                          setFlyTarget({ lat: r.corridor[2][0], lng: r.corridor[2][1], zoom: 12, ts: Date.now() });
                        }}
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="tp-pill active"
                    disabled={spatialType === 'district' && selectedDistrictIds.length === 0}
                    onClick={() => setOpenPopover(null)}
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Save View & Saved Views (N) */}
        <div className="dq-pill-group">
          <button type="button" id="dq-btn-save-view" className="dq-filter-pill" onClick={handleSaveView}>
            <BookmarkPlus size={14} color="var(--text-accent)" />
            <span>Save view</span>
          </button>

          <div className="dq-filter-pill-wrap">
            <button
              type="button"
              id="dq-btn-saved-views"
              className={`dq-filter-pill ${openPopover === 'saved' ? 'open' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'saved' ? null : 'saved'))}
            >
              <Bookmark size={14} color="var(--text-accent)" />
              <span>Saved views ({savedViews.length})</span>
            </button>

            {openPopover === 'saved' && (
              <div className="dq-popover dq-popover-right" style={{ minWidth: '280px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
                  Saved Query Views
                </div>
                {savedViews.map((sv) => (
                  <button
                    key={sv.id}
                    type="button"
                    id={`dq-saved-${sv.id}`}
                    className="dq-indicator-item"
                    onClick={() => applySavedView(sv)}
                  >
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 600 }}>{sv.name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        {sv.dateLabel} · {sv.granularity} · {sv.aggregation}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Split: Left HK GIS Map + Right Dynamic Query Results */}
      <div className="dq-split">
        <div className="dq-map-col">
          <CsdiMapCanvas
            language={language}
            effectiveTheme={effectiveTheme}
            center={[22.325, 114.168]}
            zoom={12}
            flyTarget={flyTarget}
            showTrafficToggle={false}
            onRenderLayers={renderQueryMap}
            renderDeps={[domain, indicatorId, spatialType, selectedDistrictIds, selectedRouteId, aggregation, timeOfDay]}
          >
            <div className="iw-map-float-card" style={{ top: '14px', left: '14px', maxWidth: '290px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700 }}>{activeIndicator.name}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                Scope: <strong style={{ color: 'var(--text-primary)' }}>{spatialPillLabel}</strong> · Click any district badge on the map to add to comparison.
              </div>
            </div>
          </CsdiMapCanvas>
        </div>

        {/* Right Results Card */}
        <section className="dq-results-col" id="dq-results-panel">
          <div className="iw-card-header">
            <div>
              <div className="iw-card-title" style={{ fontSize: '15px' }}>
                <span>
                  {activeIndicator.name}
                  {spatialType === 'district' ? ' by District' : ''}
                </span>
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                {dateLabel} · {timeOfDay} · {granularity} · {aggregation}
                {comparePeriod ? ' · Comparing Period 2' : ''}
              </div>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                id="dq-btn-csv"
                className="btn-pill-outline"
                style={{ height: '29px', fontSize: '11.5px', padding: '0 10px' }}
                onClick={handleDownloadCsv}
              >
                <Download size={12} /> CSV
              </button>
              <button
                type="button"
                className="btn-pill-outline"
                style={{ height: '29px', fontSize: '11.5px', padding: '0 10px' }}
                onClick={handleDownloadJson}
              >
                JSON
              </button>
            </div>
          </div>

          {/* Chart Visualization Switcher */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <div className="iw-tabs">
              {[
                { id: 'gauge', label: 'Gauge', icon: Gauge },
                { id: 'bars', label: 'District Bars', icon: BarChart2 },
                { id: 'trend', label: 'Time Trend', icon: TrendingUp },
                { id: 'matrix', label: 'Spatial-Temporal', icon: Grid },
                { id: 'table', label: 'Data Table', icon: Table2 },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    id={`dq-mode-${m.id}`}
                    className={`iw-tab-btn ${chartMode === m.id ? 'active' : ''}`}
                    onClick={() => setChartMode(m.id)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Icon size={12} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1. GAUGE VIEW (Exact Figma step_6.png) */}
          {chartMode === 'gauge' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {spatialType === 'district' && queryRows.length > 0 ? (
                <div className="tp-grid-2">
                  {queryRows.slice(0, 4).map((row) => (
                    <SemiCircleGauge
                      key={row.id}
                      title={row.name}
                      value={row.value}
                      max={activeIndicator.scaleMax}
                      unit={activeIndicator.unit}
                      statusLabel={row.status}
                    />
                  ))}
                </div>
              ) : (
                <SemiCircleGauge
                  title={spatialType === 'route' ? activeRoute.name : 'Hong Kong'}
                  value={citySummaryValue}
                  max={activeIndicator.scaleMax}
                  unit={activeIndicator.unit}
                  statusLabel={getCongestionLabel(citySummaryValue, activeIndicator.scaleMax)}
                />
              )}

              {/* Quick summary strip below gauge */}
              <div className="iw-kpi-grid">
                <div className="iw-kpi-card" style={{ background: 'var(--bg-subcard)' }}>
                  <div className="iw-kpi-head">Highest District</div>
                  <div style={{ fontSize: '13px', fontWeight: 700 }}>{[...queryRows].sort((a, b) => Math.abs(b.value) - Math.abs(a.value))[0]?.short}</div>
                  <div className="mono" style={{ fontSize: '11.5px', color: '#ef6572' }}>
                    {[...queryRows].sort((a, b) => Math.abs(b.value) - Math.abs(a.value))[0]?.value} {activeIndicator.unit}
                  </div>
                </div>
                <div className="iw-kpi-card" style={{ background: 'var(--bg-subcard)' }}>
                  <div className="iw-kpi-head">Lowest District</div>
                  <div style={{ fontSize: '13px', fontWeight: 700 }}>{[...queryRows].sort((a, b) => Math.abs(a.value) - Math.abs(b.value))[0]?.short}</div>
                  <div className="mono" style={{ fontSize: '11.5px', color: '#43c78f' }}>
                    {[...queryRows].sort((a, b) => Math.abs(a.value) - Math.abs(b.value))[0]?.value} {activeIndicator.unit}
                  </div>
                </div>
                <div className="iw-kpi-card" style={{ background: 'var(--bg-subcard)' }}>
                  <div className="iw-kpi-head">Records Queried</div>
                  <div className="mono" style={{ fontSize: '14px', fontWeight: 700 }}>
                    {(queryRows.length * (granularity === '5 min' ? 288 : granularity === 'Hour' ? 24 : 30)).toLocaleString()}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{granularity} intervals</div>
                </div>
              </div>
            </div>
          )}

          {/* 2. DISTRICT BARS VIEW (Exact Figma step_18_shot_4.png) */}
          {chartMode === 'bars' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {queryRows.slice(0, spatialType === 'district' ? 4 : 6).map((row, idx) => {
                const maxScale = activeIndicator.scaleMax || 30;
                const pct = Math.min(100, (Math.abs(row.value) / maxScale) * 100);
                const cmpPct = Math.min(100, (Math.abs(row.compareVal) / maxScale) * 100);
                const grad =
                  idx % 2 === 0
                    ? 'linear-gradient(90deg, #0a819b, #36aec2)'
                    : 'linear-gradient(90deg, #5b55c9, #9381f7)';
                return (
                  <div key={row.id} className="dq-district-bar-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>{row.name}</span>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                        <span className="mono" style={{ fontSize: '20px', fontWeight: 700 }}>
                          {row.value}
                        </span>
                        <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{activeIndicator.unit}</span>
                      </div>
                    </div>
                    <div style={{ height: '18px', borderRadius: '5px', background: 'var(--bg-card)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: grad, borderRadius: '5px', transition: 'width 0.25s ease' }} />
                    </div>
                    {comparePeriod && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                        <span>Period 2:</span>
                        <div style={{ flex: 1, height: '6px', borderRadius: '4px', background: 'var(--bg-card)', overflow: 'hidden' }}>
                          <div style={{ width: `${cmpPct}%`, height: '100%', background: '#8a9aa2' }} />
                        </div>
                        <span className="mono">{row.compareVal}</span>
                      </div>
                    )}
                    <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-tertiary)' }}>
                      <span>0</span>
                      <span>{Math.round(maxScale * 0.25)}</span>
                      <span>{Math.round(maxScale * 0.5)}</span>
                      <span>{Math.round(maxScale * 0.75)}</span>
                      <span>{maxScale}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. TIME TREND VIEW */}
          {chartMode === 'trend' && (
            <QueryTrendChart
              rows={queryRows}
              indicator={activeIndicator}
              granularity={granularity}
              comparePeriod={comparePeriod}
            />
          )}

          {/* 4. SPATIAL-TEMPORAL PROFILE MATRIX (Exact Figma step_18_shot_6.png) */}
          {chartMode === 'matrix' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-accent)' }}>{activeRoute.name}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <span key={lvl} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: 9, height: 9, borderRadius: 2, background: TIER_COLORS[lvl].color }} />
                      {TIER_COLORS[lvl].label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="dq-st-grid">
                {activeRoute.segments.map((seg) => (
                  <div key={seg.code} className="dq-st-row">
                    <span
                      style={{
                        fontSize: '11.5px',
                        color: 'var(--text-primary)',
                        textAlign: 'right',
                        paddingRight: '4px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={seg.name}
                    >
                      {seg.name}
                    </span>
                    <span
                      className="mono"
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        textAlign: 'center',
                        padding: '2px 0',
                        borderRadius: '4px',
                        background: 'var(--bg-subcard)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {seg.code}
                    </span>
                    {seg.hours.map((tier, hIdx) => (
                      <div
                        key={hIdx}
                        className="dq-st-cell"
                        style={{ background: TIER_COLORS[tier].color }}
                        onMouseEnter={() =>
                          setHoveredMatrixCell({
                            segment: seg.name,
                            code: seg.code,
                            hour: SPATIAL_TEMPORAL_HOURS[hIdx],
                            tier: TIER_COLORS[tier].label,
                            speed: Math.max(12, 62 - tier * 10),
                          })
                        }
                        title={`${seg.name} (${SPATIAL_TEMPORAL_HOURS[hIdx]}): ${TIER_COLORS[tier].label}`}
                      />
                    ))}
                  </div>
                ))}

                {/* Time Axis Labels */}
                <div className="dq-st-row" style={{ marginTop: '2px' }}>
                  <span />
                  <span />
                  {SPATIAL_TEMPORAL_HOURS.map((hr, i) => (
                    <span
                      key={hr}
                      className="mono"
                      style={{ fontSize: '9px', color: 'var(--text-tertiary)', textAlign: 'center' }}
                    >
                      {i % 2 === 0 ? hr : ''}
                    </span>
                  ))}
                </div>
              </div>

              {hoveredMatrixCell && (
                <div
                  className="mono"
                  style={{
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: 'var(--bg-subcard)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '11.5px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '6px',
                  }}
                >
                  <strong>
                    [{hoveredMatrixCell.code}] {hoveredMatrixCell.segment}
                  </strong>
                  <span>
                    {hoveredMatrixCell.hour} · <strong style={{ color: 'var(--text-accent)' }}>{hoveredMatrixCell.tier}</strong> (~
                    {hoveredMatrixCell.speed} km/h)
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 5. RAW QUERY DATA TABLE VIEW */}
          {chartMode === 'table' && (
            <div style={{ overflowX: 'auto' }}>
              <table className="dq-table">
                <thead>
                  <tr>
                    <th>District / Scope</th>
                    <th>{activeIndicator.name}</th>
                    <th>Period Δ</th>
                    <th>Condition</th>
                  </tr>
                </thead>
                <tbody>
                  {queryRows.map((row) => (
                    <tr key={row.id}>
                      <td style={{ fontWeight: 500 }}>{row.name}</td>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {row.value} {activeIndicator.unit}
                      </td>
                      <td className="mono" style={{ color: row.deltaPct > 0 ? '#ef6572' : '#43c78f' }}>
                        {row.deltaPct > 0 ? '+' : ''}
                        {row.deltaPct}%
                      </td>
                      <td>
                        <span className="iw-count-pill">{row.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
