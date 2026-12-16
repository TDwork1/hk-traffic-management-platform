import React, { useState, useMemo } from 'react';
import {
  CloudRain,
  Download,
  FileText,
  Clock,
  X,
  Wind,
  Droplets,
  ChevronRight,
  Gauge,
  Activity,
  RefreshCw,
  Thermometer,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  WEATHER_MONTHS,
  WEATHER_DAY_TYPES,
  WEATHER_SCOPE_OPTIONS,
  WEATHER_CATEGORIES,
  WEATHER_TIME_OF_DAY_MATRIX,
  WEATHER_TOP_ROADS,
  getRoadHourlySeries,
} from '../data/incidentWeatherData';

function getHeatmapCellBg(val, metric) {
  const mag = Math.abs(val);
  if (metric === 'speed') {
    if (mag >= 14) return 'rgba(185, 14, 31, 0.85)';
    if (mag >= 10) return 'rgba(217, 79, 92, 0.78)';
    if (mag >= 7) return 'rgba(216, 137, 24, 0.76)';
    return 'rgba(10, 129, 155, 0.62)';
  }
  if (metric === 'jt') {
    if (mag >= 20) return 'rgba(185, 14, 31, 0.85)';
    if (mag >= 14) return 'rgba(217, 79, 92, 0.78)';
    if (mag >= 9) return 'rgba(216, 137, 24, 0.76)';
    return 'rgba(10, 129, 155, 0.62)';
  }
  // index
  if (mag >= 0.36) return 'rgba(185, 14, 31, 0.85)';
  if (mag >= 0.25) return 'rgba(217, 79, 92, 0.78)';
  if (mag >= 0.17) return 'rgba(216, 137, 24, 0.76)';
  return 'rgba(10, 129, 155, 0.62)';
}

// Multi-Axis Weather Impact Road Drill-Down Chart (matching Figma step_130_shot_1)
function WeatherRoadDetailChart({ road, metricTab }) {
  const [hoverIdx, setHoverIdx] = useState(6); // 12:00
  const series = useMemo(() => getRoadHourlySeries(road), [road]);

  const primary = metricTab === 'speed' ? series.speedImpact : series.jtImpact;
  const baseline = metricTab === 'speed' ? series.speedBase : series.jtBase;
  const pctChange = series.pctChange;
  const rainfall = series.rainfall;
  const wind = series.wind;

  const width = 540;
  const height = 212;
  const padL = 36;
  const padR = 38;
  const padT = 18;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const n = series.labels.length;

  const yMax =
    metricTab === 'speed'
      ? Math.ceil(Math.max(...primary, ...baseline, 75) / 10) * 10
      : Math.ceil(Math.max(...primary, ...baseline, 12) * 1.15);
  const rainMax = Math.max(40, Math.ceil(Math.max(...rainfall) / 10) * 10);

  const getX = (i) => padL + (i / (n - 1)) * plotW;
  const getY = (v) => padT + plotH - (Math.min(yMax, Math.max(0, v)) / yMax) * plotH;
  const getRainY = (r) => padT + plotH - (Math.min(rainMax, Math.max(0, r)) / rainMax) * plotH * 0.62;
  const getPctY = (p) => padT + plotH * 0.5 - (Math.max(-20, Math.min(20, p)) / 20) * (plotH * 0.42);

  const makePath = (arr, yFn) =>
    arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${yFn(v).toFixed(1)}`).join(' ');

  const rainArea =
    rainfall.map((r, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getRainY(r).toFixed(1)}`).join(' ') +
    ` L ${getX(n - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;

  // Shaded grey band around baseline (+/- 4%)
  const bandTop = baseline.map((v, i) => `${getX(i).toFixed(1)},${getY(v * 1.04).toFixed(1)}`);
  const bandBot = [...baseline]
    .reverse()
    .map((v, idx) => `${getX(n - 1 - idx).toFixed(1)},${getY(v * 0.96).toFixed(1)}`);
  const baseBand = [...bandTop, ...bandBot].join(' ');

  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax].map((v) => Number(v.toFixed(1)));
  const unit = metricTab === 'speed' ? 'km/h' : 'min';

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <defs>
          <linearGradient id="wxRainFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#26d6b3" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#26d6b3" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {yTicks.map((tk) => {
          const y = getY(tk);
          return (
            <g key={tk}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeWidth="0.7" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
                {tk}
              </text>
            </g>
          );
        })}

        {/* Right axis rainfall ticks */}
        {[0, Math.round(rainMax / 2), rainMax].map((r) => (
          <text
            key={r}
            x={padL + plotW + 5}
            y={getRainY(r) + 3}
            textAnchor="start"
            fill="#26d6b3"
            fontSize="8"
            fontFamily="Roboto Mono, monospace"
          >
            {r}mm
          </text>
        ))}

        {/* Rainfall Area */}
        <path d={rainArea} fill="url(#wxRainFill)" />

        {/* Baseline grey band & line */}
        <polygon points={baseBand} fill="rgba(174, 188, 195, 0.16)" />
        <path d={makePath(baseline, getY)} fill="none" stroke="#8a9aa2" strokeWidth="1.4" />

        {/* Percentage change dashed pink */}
        <path d={makePath(pctChange, getPctY)} fill="none" stroke="#f871a8" strokeWidth="1.5" strokeDasharray="4 3" />

        {/* Wind speed subtle amber dotted */}
        <path
          d={makePath(wind, (w) => getRainY((w / 50) * rainMax))}
          fill="none"
          stroke="#f7bc2d"
          strokeWidth="1.2"
          strokeDasharray="2 3"
          opacity="0.78"
        />

        {/* Average Speed / JT with Impact solid cyan */}
        <path d={makePath(primary, getY)} fill="none" stroke="#38bdf8" strokeWidth="2.3" />

        {series.labels.map((lbl, i) => {
          const x = getX(i);
          const isHot = hoverIdx === i;
          return (
            <g key={lbl} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(i)}>
              {isHot && (
                <>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--border-strong)" strokeDasharray="2 2" />
                  <circle cx={x} cy={getY(primary[i])} r="4.2" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
                  <circle cx={x} cy={getPctY(pctChange[i])} r="3.2" fill="#f871a8" stroke="#ffffff" strokeWidth="1.2" />
                </>
              )}
              <rect x={x - plotW / (n * 2)} y={padT} width={plotW / n} height={plotH} fill="transparent" />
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

      {/* Legend & Live Readout */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          marginTop: '6px',
          fontSize: '11px',
          color: 'var(--text-secondary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: 12, height: 2.5, background: '#38bdf8', borderRadius: 2 }} />
            {metricTab === 'speed' ? 'Avg. Speed w/ Impact' : 'Avg. JT w/ Impact'}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: 12, height: 2, background: '#8a9aa2' }} /> Typical Baseline
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: 12, height: 0, borderTop: '2px dashed #f871a8' }} /> % Change
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: 10, height: 8, background: 'rgba(38, 214, 179, 0.35)', borderRadius: 2 }} /> Rainfall (mm/h)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: 12, height: 0, borderTop: '2px dotted #f7bc2d' }} /> Wind Speed
          </span>
        </div>

        {hoverIdx !== null && (
          <div
            className="mono"
            style={{
              background: 'var(--bg-subcard)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '6px 10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '11px',
              color: 'var(--text-primary)',
            }}
          >
            <strong>{series.labels[hoverIdx]}</strong>
            <span>
              Impact: <strong style={{ color: '#38bdf8' }}>{primary[hoverIdx]} {unit}</strong> (Base {baseline[hoverIdx]})
            </span>
            <span>
              Δ <strong style={{ color: '#f871a8' }}>{pctChange[hoverIdx] > 0 ? '+' : ''}{pctChange[hoverIdx]}%</strong>
            </span>
            <span>
              Rain <strong style={{ color: '#26d6b3' }}>{rainfall[hoverIdx]} mm/h</strong> · Wind{' '}
              <strong style={{ color: '#f7bc2d' }}>{wind[hoverIdx]} km/h</strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WeatherImpactView({
  language,
  effectiveTheme,
  liveIncidents = [],
  stnMeta = null,
  liveWeather = null,
  onRefreshWeather,
  onOpenIncidentAnalysis,
  onToast,
}) {
  const [selectedMonth, setSelectedMonth] = useState('Sep 2026');
  const [selectedDayType, setSelectedDayType] = useState('Weekdays');
  const [weatherScope, setWeatherScope] = useState('Overview');
  const [selectedHour, setSelectedHour] = useState(12); // 12:00 default matching Figma
  const [todMetricTab, setTodMetricTab] = useState('speed'); // 'index' | 'speed' | 'jt'
  const [selectedRoadId, setSelectedRoadId] = useState(null);
  const [roadChartTab, setRoadChartTab] = useState('speed'); // 'speed' | 'jt'
  const [hkoTab, setHkoTab] = useState('forecast'); // 'forecast' | 'districts' | 'stations'
  const [showNowcastLayer, setShowNowcastLayer] = useState(true);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [flyTarget, setFlyTarget] = useState(null);

  const liveWeatherAlerts = useMemo(() => {
    const weatherOnly = liveIncidents.filter((i) => i.isWeatherRelated || i.type === 'weather' || i.type === 'ferry');
    return weatherOnly.length > 0 ? weatherOnly : liveIncidents.slice(0, 4);
  }, [liveIncidents]);

  const selectedRoad = useMemo(
    () => WEATHER_TOP_ROADS.find((r) => r.id === selectedRoadId) || null,
    [selectedRoadId]
  );

  // Dynamically scale KPIs by 24h scrubber + selected weather scope
  const kpiStats = useMemo(() => {
    const isPeak = (selectedHour >= 7 && selectedHour <= 10) || (selectedHour >= 17 && selectedHour <= 20);
    const isNight = selectedHour <= 5 || selectedHour >= 22;
    const hourSpeedAdj = isPeak ? -5.4 : isNight ? 8.2 : 0;
    const hourIdxAdj = isPeak ? 1.4 : isNight ? -1.1 : 0;
    const hourJtAdj = isPeak ? 6.8 : isNight ? -5.5 : 0;

    const scopeBoost =
      weatherScope === 'Red / Black Rainstorm'
        ? { spd: -3.2, idx: 0.7, jt: 5.5 }
        : weatherScope === 'Amber Rainstorm'
        ? { spd: -1.6, idx: 0.3, jt: 2.8 }
        : weatherScope === 'Strong Wind No.3'
        ? { spd: -1.4, idx: 0.3, jt: 2.2 }
        : { spd: 0, idx: 0, jt: 0 };

    const speed = Math.max(18, 32.0 + hourSpeedAdj + scopeBoost.spd);
    const index = Math.max(1.2, Math.min(9.5, 3.6 + hourIdxAdj + scopeBoost.idx));
    const jtPct = Math.max(4.0, 15.0 + hourJtAdj + scopeBoost.jt);
    return {
      speed: speed.toFixed(1),
      index: index.toFixed(1),
      jtPct: `+${jtPct.toFixed(1)}%`,
      periodLabel:
        selectedHour >= 7 && selectedHour <= 10
          ? 'Morning Peak'
          : selectedHour >= 17 && selectedHour <= 20
          ? 'Evening Peak'
          : isNight
          ? 'Night'
          : 'Midday',
    };
  }, [selectedHour, weatherScope]);

  const handleDownloadRaw = () => {
    const header = 'WeatherCategory,SpeedChange_kmh,JourneyTimeChange_min,IndexChange\n';
    const rows = WEATHER_CATEGORIES.map((c) => `"${c.name}",${c.speedDelta},${c.jtDelta},${c.indexDelta}`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tdas_weather_impact_${selectedMonth.replace(' ', '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.(`Downloaded raw weather impact CSV for ${selectedMonth}.`);
  };

  const openRoadDrilldown = (road) => {
    setSelectedRoadId(road.id);
    setRoadChartTab('speed');
    setFlyTarget({ lat: road.lat, lng: road.lng, zoom: 13, ts: Date.now() });
  };

  const closeRoadDrilldown = () => {
    setSelectedRoadId(null);
    setFlyTarget({ lat: 22.332, lng: 114.185, zoom: 12, ts: Date.now() });
  };

  // Render CSDI Map layers for Weather Impact Overview, Live HKO Nowcast & Stations, or Road Drill-Down
  const renderWeatherMap = (L, group) => {
    // 1. Live HKO Gridded Rainfall Nowcast cells + Automatic Weather Stations
    if (showNowcastLayer && liveWeather) {
      const wetCells = liveWeather.nowcast?.wetCells || [];
      wetCells.forEach(([lat, lng, mm]) => {
        const fill =
          mm >= 25 ? '#b90e1f' : mm >= 15 ? '#ef4444' : mm >= 5 ? '#f59e0b' : mm >= 1 ? '#38bdf8' : '#0ea5e9';
        L.rectangle(
          [
            [lat - 0.009, lng - 0.009],
            [lat + 0.009, lng + 0.009],
          ],
          {
            color: 'transparent',
            fillColor: fill,
            fillOpacity: mm >= 5 ? 0.44 : 0.26,
          }
        )
          .bindTooltip(
            `HKO 30m Rainfall Nowcast: <strong>${mm} mm</strong> (${liveWeather.nowcast?.windowLabel})`,
            { sticky: true }
          )
          .addTo(group);
      });

      (liveWeather.stations || [])
        .filter((st) => st.lat && st.lng)
        .slice(0, 18)
        .forEach((st) => {
          const icon = L.divIcon({
            className: 'hko-wx-station-pin',
            iconSize: [52, 20],
            iconAnchor: [26, 10],
            html: `<div style="padding:1px 6px;border-radius:999px;background:rgba(13,26,35,0.88);border:1px solid rgba(56,189,248,0.85);color:#e0f2fe;font-family:Roboto Mono,monospace;font-size:9.5px;font-weight:700;white-space:nowrap;box-shadow:0 2px 5px rgba(0,0,0,0.4);">${st.tempC != null ? `${st.tempC}°C` : '--'}</div>`,
          });
          L.marker([st.lat, st.lng], { icon, zIndexOffset: 200 })
            .bindTooltip(
              `<div style="font-size:11.5px;line-height:1.4"><strong>${st.place} (Live HKO)</strong><br/>Temp: <strong>${st.tempC ?? '--'}°C</strong>${
                st.windSpeedKmh != null
                  ? `<br/>Wind: <strong>${st.windSpeedKmh} km/h ${st.windDirection || ''}</strong> (Gust ${st.windGustKmh ?? '--'})`
                  : ''
              }</div>`,
              { direction: 'top' }
            )
            .addTo(group);
        });
    }

    if (selectedRoad) {
      // Drill-down: Bright blue highlighted corridor (#38BDF8) + warning triangle pin (Figma step_130_shot_1)
      L.polyline(selectedRoad.corridor, {
        color: '#38bdf8',
        weight: 11,
        opacity: 0.3,
      }).addTo(group);
      L.polyline(selectedRoad.corridor, {
        color: '#38bdf8',
        weight: 5,
        opacity: 0.98,
      })
        .bindTooltip(`${selectedRoad.name} (ID: ${selectedRoad.id}) · ${selectedRoad.warning}`, { sticky: true })
        .addTo(group);

      const warnIcon = L.divIcon({
        className: 'iw-warn-triangle',
        html: `<svg width="26" height="26" viewBox="0 0 28 28"><path d="M14 3 L26 24 L2 24 Z" fill="#d94f5c" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><text x="14" y="21" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800">!</text></svg>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      L.marker([selectedRoad.lat, selectedRoad.lng], { icon: warnIcon, zIndexOffset: 700 })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45"><strong>${selectedRoad.name}</strong> (ID: ${selectedRoad.id})<br/>Warning: <strong>${selectedRoad.warning}</strong><br/>Speed w/ Impact: <strong>${selectedRoad.speedWithImpact} km/h</strong></div>`
        )
        .addTo(group);
      return;
    }

    // Overview: all Top 10 affected road segments + warning triangles
    WEATHER_TOP_ROADS.forEach((road) => {
      const color = road.speedChange <= -3.7 ? '#ef6572' : road.speedChange <= -3.0 ? '#f2a93b' : '#38bdf8';
      L.polyline(road.corridor, {
        color,
        weight: 5,
        opacity: 0.88,
      })
        .bindTooltip(`#${road.rank} ${road.name} (${road.id}) · Speed Δ ${road.speedChange} km/h`, { sticky: true })
        .on('click', () => openRoadDrilldown(road))
        .addTo(group);

      const warnIcon = L.divIcon({
        className: 'iw-warn-triangle',
        html: `<svg width="20" height="20" viewBox="0 0 24 24"><path d="M12 2.5 L22.5 21 L1.5 21 Z" fill="${color}" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/><text x="12" y="18.2" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="800">!</text></svg>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });
      L.marker([road.lat, road.lng], { icon: warnIcon, zIndexOffset: 500 })
        .bindTooltip(`${road.name} (${road.id}) · Click for weather drill-down`, { direction: 'top' })
        .on('click', () => openRoadDrilldown(road))
        .addTo(group);
    });
  };

  return (
    <div className="tp-page" id="page-weather-impact">
      {/* Top Controls Toolbar */}
      <div className="iw-toolbar">
        <div className="iw-toolbar-group">
          <select
            className="iw-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Month selector"
          >
            {WEATHER_MONTHS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            className="iw-select"
            value={selectedDayType}
            onChange={(e) => setSelectedDayType(e.target.value)}
            aria-label="Day type selector"
          >
            {WEATHER_DAY_TYPES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            id="weather-scope-select"
            className="iw-select"
            value={weatherScope}
            onChange={(e) => setWeatherScope(e.target.value)}
            aria-label="Weather warning scope"
          >
            {WEATHER_SCOPE_OPTIONS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>

        <div className="iw-toolbar-group">
          <button
            type="button"
            className="btn-pill-outline"
            style={{ height: '32px', fontSize: '12px' }}
            onClick={handleDownloadRaw}
          >
            <Download size={13} />
            <span>Download Raw Data</span>
          </button>
          <button
            type="button"
            className="btn-pill-outline"
            style={{ height: '32px', fontSize: '12px' }}
            onClick={() => onToast?.(`Exported TDAS Weather Impact Monthly Report (${selectedMonth} · ${selectedDayType}).`)}
          >
            <FileText size={13} />
            <span>Export Monthly Report</span>
          </button>
        </div>
      </div>

      {/* 24-Hour Time Scrubber (00:00 - 24:00, default 12:00) */}
      <div className="iw-scrubber-bar">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', whiteSpace: 'nowrap' }}>
          <Clock size={14} color="var(--text-accent)" />
          <span style={{ fontSize: '12px', fontWeight: 600 }}>Time of Day</span>
          <span className="iw-count-pill">
            {String(selectedHour).padStart(2, '0')}:00 · {kpiStats.periodLabel}
          </span>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <input
            id="weather-hour-slider"
            type="range"
            min="0"
            max="24"
            step="1"
            value={selectedHour}
            onChange={(e) => setSelectedHour(Number(e.target.value))}
            className="iw-range-input"
            aria-label="Select hour of day"
          />
          <div
            className="mono"
            style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-tertiary)' }}
          >
            <span>00:00</span>
            <span>04:00</span>
            <span>08:00</span>
            <span>12:00</span>
            <span>16:00</span>
            <span>20:00</span>
            <span>24:00</span>
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="tp-split">
        <div className={`tp-left-half ${mapExpanded ? 'hidden' : ''}`}>
          {selectedRoad ? (
            /* ================= 4.3 DRILL-DOWN: ROAD SEGMENT WEATHER IMPACT ================= */
            <>
              <section className="iw-card" id="weather-road-drilldown">
                <div className="iw-card-header">
                  <div>
                    <div className="iw-card-title" style={{ fontSize: '15px' }}>
                      <CloudRain size={16} color="#38bdf8" />
                      <span>{selectedRoad.name}</span>
                      <span className="iw-count-pill">ID: {selectedRoad.id}</span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                      {selectedRoad.district} · Primary Weather Event:{' '}
                      <strong style={{ color: '#f7bc2d' }}>{selectedRoad.warning}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    id="btn-close-weather-drilldown"
                    className="map-ctrl-btn"
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '8px',
                      background: 'var(--bg-subcard)',
                      border: '1px solid var(--border-default)',
                    }}
                    onClick={closeRoadDrilldown}
                    title="Back to Weather Overview"
                    aria-label="Close road drill-down"
                  >
                    <X size={15} />
                  </button>
                </div>

                {/* 2 KPI Cards (matching Figma step_130_shot_1) */}
                <div className="tp-grid-2">
                  <div className="iw-kpi-card" style={{ background: 'var(--bg-subcard)' }}>
                    <div className="iw-kpi-head">
                      <span>Average Traffic Speed with Impact</span>
                      <Gauge size={14} color="#38bdf8" />
                    </div>
                    <div className="iw-kpi-val-row">
                      <span className="iw-kpi-val mono">{selectedRoad.speedWithImpact.toFixed(1)}</span>
                      <span className="iw-kpi-unit">km/h</span>
                      <span
                        className="mono"
                        style={{
                          fontSize: '11.5px',
                          fontWeight: 700,
                          color: selectedRoad.speedPct.startsWith('↑') ? '#43c78f' : '#ef6572',
                          marginLeft: '4px',
                        }}
                      >
                        {selectedRoad.speedPct}
                      </span>
                    </div>
                    <div className="iw-kpi-meta" style={{ color: 'var(--text-tertiary)' }}>
                      <span>Avg. Speed {selectedRoad.speedBaseline.toFixed(1)} km/h</span>
                      <span className="mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                        {selectedRoad.speedDiff}
                      </span>
                    </div>
                  </div>

                  <div className="iw-kpi-card" style={{ background: 'var(--bg-subcard)' }}>
                    <div className="iw-kpi-head">
                      <span>Average Journey Time with Impact</span>
                      <Activity size={14} color="#f871a8" />
                    </div>
                    <div className="iw-kpi-val-row">
                      <span className="iw-kpi-val mono">{selectedRoad.jtWithImpact.toFixed(1)}</span>
                      <span className="iw-kpi-unit">min</span>
                      <span
                        className="mono"
                        style={{
                          fontSize: '11.5px',
                          fontWeight: 700,
                          color: selectedRoad.jtPct.startsWith('↓') ? '#43c78f' : '#ef6572',
                          marginLeft: '4px',
                        }}
                      >
                        {selectedRoad.jtPct}
                      </span>
                    </div>
                    <div className="iw-kpi-meta" style={{ color: 'var(--text-tertiary)' }}>
                      <span>Avg. Journey Time {selectedRoad.jtBaseline.toFixed(1)} min</span>
                      <span className="mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                        {selectedRoad.jtDiff}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Multi-Axis Traffic Affected by Warning Chart */}
              <section className="iw-card">
                <div className="iw-card-header">
                  <div className="iw-card-title">Traffic Affected by {selectedRoad.warning}</div>
                  <div className="iw-tabs">
                    <button
                      type="button"
                      className={`iw-tab-btn ${roadChartTab === 'speed' ? 'active' : ''}`}
                      onClick={() => setRoadChartTab('speed')}
                    >
                      Traffic Speed
                    </button>
                    <button
                      type="button"
                      className={`iw-tab-btn ${roadChartTab === 'jt' ? 'active' : ''}`}
                      onClick={() => setRoadChartTab('jt')}
                    >
                      Journey Time
                    </button>
                  </div>
                </div>

                <WeatherRoadDetailChart road={selectedRoad} metricTab={roadChartTab} />
              </section>

              {/* Quick switcher for other Top 10 segments */}
              <section className="iw-card">
                <div className="iw-card-header">
                  <div className="iw-card-title">Switch Affected Road Segment</div>
                </div>
                <div className="iw-seg-chips">
                  {WEATHER_TOP_ROADS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className={`iw-seg-chip ${r.id === selectedRoad.id ? 'active' : ''}`}
                      onClick={() => openRoadDrilldown(r)}
                    >
                      {r.name} · {r.id}
                    </button>
                  ))}
                </div>
              </section>
            </>
          ) : (
            /* ================= 4.3 OVERVIEW: WEATHER IMPACT ================= */
            <>
              {/* Live Real-Time Hong Kong Observatory Telemetry Panel (rhrread, warnsum, flw, wind CSV, Gridded Rainfall Nowcast) */}
              <section className="iw-card" id="hko-live-weather-panel">
                <div className="iw-card-header">
                  <div className="iw-card-title" style={{ flexWrap: 'wrap' }}>
                    {liveWeather?.current?.iconUrl ? (
                      <img
                        src={liveWeather.current.iconUrl}
                        alt={liveWeather.current.condition}
                        style={{ width: 22, height: 22, objectFit: 'contain' }}
                      />
                    ) : (
                      <CloudRain size={15} color="#38bdf8" />
                    )}
                    <span>Hong Kong Observatory Real-Time Weather</span>
                    <span
                      className="mono"
                      style={{
                        fontSize: '10px',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        background: 'rgba(32, 169, 116, 0.2)',
                        color: '#43c78f',
                        fontWeight: 700,
                      }}
                    >
                      LIVE HKO API
                    </span>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                      {liveWeather?.current?.updateTimeHkt || 'Syncing...'} HKT
                    </span>
                    {onRefreshWeather && (
                      <button
                        type="button"
                        id="btn-refresh-hko-weather"
                        className="widget-menu-btn"
                        style={{ width: 24, height: 24 }}
                        onClick={onRefreshWeather}
                        title="Refresh live HKO Open Data"
                      >
                        <RefreshCw size={12} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live 4-Metric Telemetry Strip */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                  <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-subcard)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Thermometer size={11} color="#38bdf8" /> Current Temp
                    </div>
                    <div className="mono" style={{ fontSize: '18px', fontWeight: 700, marginTop: '2px' }}>
                      {liveWeather?.current?.tempC != null ? `${liveWeather.current.tempC}°C` : '--'}
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                      {liveWeather?.current?.condition || 'Loading'} · {liveWeather?.current?.minTempC ?? '--'}°–{liveWeather?.current?.maxTempC ?? '--'}°C
                    </div>
                  </div>

                  <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-subcard)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Droplets size={11} color="#26d6b3" /> Humidity &amp; 1h Rain
                    </div>
                    <div className="mono" style={{ fontSize: '18px', fontWeight: 700, marginTop: '2px' }}>
                      {liveWeather?.current?.humidityPct != null ? `${liveWeather.current.humidityPct}%` : '--'}
                    </div>
                    <div className="mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                      Max {liveWeather?.current?.maxDistrictRainMm ?? 0} mm · UV {liveWeather?.current?.uvValue ?? '--'}
                    </div>
                  </div>

                  <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-subcard)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Wind size={11} color="#f7bc2d" /> 10-Min Wind
                    </div>
                    <div className="mono" style={{ fontSize: '18px', fontWeight: 700, marginTop: '2px' }}>
                      {liveWeather?.wind?.speedKmh ?? '--'} <span style={{ fontSize: '11px', fontWeight: 500 }}>km/h</span>
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                      {liveWeather?.wind?.direction || '--'} · Peak gust {liveWeather?.wind?.peakGustKmh ?? '--'} km/h
                    </div>
                  </div>

                  <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-subcard)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <CloudRain size={11} color="#38bdf8" /> 30m Nowcast
                    </div>
                    <div className="mono" style={{ fontSize: '18px', fontWeight: 700, color: (liveWeather?.nowcast?.maxNowcastMm || 0) > 0 ? '#38bdf8' : '#43c78f', marginTop: '2px' }}>
                      {liveWeather?.nowcast?.maxNowcastMm != null ? `${liveWeather.nowcast.maxNowcastMm} mm` : '--'}
                    </div>
                    <div className="mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                      {liveWeather?.nowcast?.wetGridCount ?? 0}/{liveWeather?.nowcast?.hkGridCount ?? 0} wet · {liveWeather?.nowcast?.windowLabel?.replace(' HKT', '') || '--'}
                    </div>
                  </div>
                </div>

                {/* HKO Sub-Tabs: Forecast & Warnings | 18-District Rainfall | 31 Weather Stations */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <div className="iw-tabs">
                    <button
                      type="button"
                      id="btn-hko-tab-forecast"
                      className={`iw-tab-btn ${hkoTab === 'forecast' ? 'active' : ''}`}
                      onClick={() => setHkoTab('forecast')}
                    >
                      Warnings &amp; Forecast ({liveWeather?.warningCount ?? 0})
                    </button>
                    <button
                      type="button"
                      id="btn-hko-tab-districts"
                      className={`iw-tab-btn ${hkoTab === 'districts' ? 'active' : ''}`}
                      onClick={() => setHkoTab('districts')}
                    >
                      18-District Rain ({liveWeather?.districtRainfall?.length ?? 0})
                    </button>
                    <button
                      type="button"
                      id="btn-hko-tab-stations"
                      className={`iw-tab-btn ${hkoTab === 'stations' ? 'active' : ''}`}
                      onClick={() => setHkoTab('stations')}
                    >
                      Stations ({liveWeather?.stations?.length ?? 0})
                    </button>
                  </div>
                  <span style={{ fontSize: '10.5px', color: 'var(--text-accent)', fontWeight: 600 }}>
                    {liveWeather?.current?.trafficWeatherStatus || 'Normal Road Weather Conditions'}
                  </span>
                </div>

                {hkoTab === 'forecast' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {(liveWeather?.warnings?.length || 0) > 0 ? (
                      liveWeather.warnings.map((w) => (
                        <div
                          key={w.key}
                          style={{
                            padding: '8px 10px',
                            borderRadius: '8px',
                            background: 'rgba(217, 79, 92, 0.16)',
                            border: `1px solid ${w.color || '#ef6572'}`,
                            fontSize: '11.5px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 700, color: '#ffffff' }}>
                              <ShieldAlert size={13} color="#ef6572" /> {w.name}
                            </span>
                            <span className="mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                              Updated {w.updateTime}
                            </span>
                          </div>
                          {w.contents && (
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px', lineHeight: '15.5px' }}>
                              {w.contents}
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '7px 10px',
                          borderRadius: '8px',
                          background: 'rgba(32, 169, 116, 0.12)',
                          border: '1px solid rgba(67, 199, 143, 0.25)',
                          fontSize: '11.5px',
                          color: '#43c78f',
                          fontWeight: 600,
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <CheckCircle2 size={13} /> No HKO Weather Warnings Currently in Force
                        </span>
                        <span className="mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                          warnsum / warningInfo
                        </span>
                      </div>
                    )}

                    {(liveWeather?.specialTips || []).map((tip, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: '6px 9px',
                          borderRadius: '7px',
                          background: 'rgba(242, 169, 59, 0.14)',
                          border: '1px solid rgba(242, 169, 59, 0.35)',
                          fontSize: '11px',
                          color: '#f7bc2d',
                        }}
                      >
                        <strong>Special Weather Tip:</strong> {tip.desc}
                      </div>
                    ))}

                    {liveWeather?.forecast?.forecastDesc && (
                      <div
                        style={{
                          padding: '8px 10px',
                          borderRadius: '8px',
                          background: 'var(--bg-subcard)',
                          border: '1px solid var(--border-subtle)',
                          fontSize: '11.5px',
                          color: 'var(--text-secondary)',
                          lineHeight: '16.5px',
                        }}
                      >
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                          {liveWeather.forecast.forecastPeriod || 'Local Weather Forecast (HKO)'}
                        </div>
                        <div>{liveWeather.forecast.forecastDesc}</div>
                        {liveWeather.forecast.outlook && (
                          <div style={{ marginTop: '4px', color: 'var(--text-tertiary)' }}>
                            <strong>Outlook:</strong> {liveWeather.forecast.outlook}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {hkoTab === 'districts' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', maxHeight: '168px', overflowY: 'auto' }}>
                    {(liveWeather?.districtRainfall || []).map((d) => (
                      <button
                        key={d.place}
                        type="button"
                        onClick={() => setFlyTarget({ lat: d.lat, lng: d.lng, zoom: 13, ts: Date.now() })}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '6px 8px',
                          borderRadius: '7px',
                          background: 'var(--bg-subcard)',
                          border: `1px solid ${d.maxMm > 0 ? '#38bdf8' : 'var(--border-subtle)'}`,
                          fontSize: '11px',
                          textAlign: 'left',
                        }}
                      >
                        <span style={{ color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {d.shortName}
                        </span>
                        <span className="mono" style={{ fontWeight: 700, color: d.maxMm >= 20 ? '#ef6572' : d.maxMm > 0 ? '#38bdf8' : '#43c78f', marginLeft: '4px' }}>
                          {d.maxMm} mm
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {hkoTab === 'stations' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', maxHeight: '168px', overflowY: 'auto' }}>
                    {(liveWeather?.stations || []).map((st) => (
                      <button
                        key={st.place}
                        type="button"
                        onClick={() => st.lat && st.lng && setFlyTarget({ lat: st.lat, lng: st.lng, zoom: 13.5, ts: Date.now() })}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '2px',
                          padding: '6px 8px',
                          borderRadius: '7px',
                          background: 'var(--bg-subcard)',
                          border: '1px solid var(--border-subtle)',
                          fontSize: '10.5px',
                          textAlign: 'left',
                        }}
                      >
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {st.place}
                        </span>
                        <span className="mono" style={{ color: '#38bdf8', fontWeight: 700 }}>
                          {st.tempC != null ? `${st.tempC}°C` : '--'}
                          {st.windSpeedKmh != null ? ` · ${st.windSpeedKmh}km/h ${st.windDirection?.slice(0, 2) || ''}` : ''}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Top 3 Historical Weather Impact KPI Cards */}
              <div className="iw-kpi-grid">
                <div className="iw-kpi-card">
                  <div className="iw-kpi-head">
                    <span>Average Speed</span>
                    <Gauge size={14} color="#38bdf8" />
                  </div>
                  <div className="iw-kpi-val-row">
                    <span className="iw-kpi-val mono">{kpiStats.speed}</span>
                    <span className="iw-kpi-unit">km/h</span>
                  </div>
                  <div className="iw-kpi-meta">
                    <span style={{ color: '#ef6572', fontWeight: 600 }}>↓ 20.0%</span>
                    <span className="iw-cv-badge">CV: 12.6</span>
                  </div>
                </div>

                <div className="iw-kpi-card">
                  <div className="iw-kpi-head">
                    <span>Congestion Index</span>
                    <Activity size={14} color="#f7bc2d" />
                  </div>
                  <div className="iw-kpi-val-row">
                    <span className="iw-kpi-val mono">{kpiStats.index}</span>
                    <span className="iw-kpi-unit">/ 10</span>
                  </div>
                  <div className="iw-kpi-meta">
                    <span style={{ color: '#ef6572', fontWeight: 600 }}>↑ 0.6%</span>
                    <span className="iw-cv-badge">CV: 9.6</span>
                  </div>
                </div>

                <div className="iw-kpi-card">
                  <div className="iw-kpi-head">
                    <span>Journey Time Change</span>
                    <CloudRain size={14} color="#ef6572" />
                  </div>
                  <div className="iw-kpi-val-row">
                    <span className="iw-kpi-val mono">{kpiStats.jtPct}</span>
                  </div>
                  <div className="iw-kpi-meta">
                    <span style={{ color: '#ef6572', fontWeight: 600 }}>↑ 16.8%</span>
                    <span className="iw-cv-badge">CV: 17.5</span>
                  </div>
                </div>
              </div>

              {/* Live Real-Time Special Traffic News (Weather & Transport Service Advisories) */}
              <section className="iw-card" id="weather-live-stn-card">
                <div className="iw-card-header">
                  <div className="iw-card-title">
                    <CloudRain size={15} color="#38bdf8" />
                    <span>Live Special Traffic News — Weather & Service Advisories</span>
                    <span
                      className="mono"
                      style={{
                        fontSize: '10px',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        background: 'rgba(32, 169, 116, 0.2)',
                        color: '#43c78f',
                      }}
                    >
                      LIVE TD XML
                    </span>
                  </div>
                  <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                    Weather Hazards: {liveIncidents.filter((i) => i.isWeatherRelated).length} · Live Bulletins: {liveIncidents.length}
                  </span>
                </div>

                {liveWeatherAlerts.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {liveWeatherAlerts.slice(0, 3).map((inc) => (
                      <button
                        key={inc.id}
                        type="button"
                        id={`weather-live-stn-${inc.id}`}
                        className="iw-road-rank-row"
                        style={{ alignItems: 'flex-start', textAlign: 'left', gap: '10px' }}
                        onClick={() => onOpenIncidentAnalysis?.('incidents', inc.id)}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '3px' }}>
                            <span className={`tdas-tag ${String(inc.severity || 'Medium').toLowerCase()}`}>
                              ▲ {inc.severity}
                            </span>
                            <span className={`tdas-tag ${inc.statusTag === 'New' ? 'new' : 'updated'}`}>
                              {inc.statusTag}
                            </span>
                            <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                              {inc.incidentNumber}
                            </span>
                            <span className={inc.ongoing ? 'iw-badge-ongoing' : 'iw-badge-cleared'} style={{ marginLeft: 'auto' }}>
                              {inc.ongoing ? '● ' : ''}{inc.ongoingText}
                            </span>
                          </div>
                          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {inc.category} — {inc.location}
                            {inc.primaryRouteId ? (
                              <span className="mono" style={{ marginLeft: '6px', fontSize: '10.5px', color: 'var(--text-accent)' }}>
                                ROUTE_ID {inc.primaryRouteId}
                              </span>
                            ) : null}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {inc.summary}
                          </div>
                        </div>
                        <ChevronRight size={14} color="var(--text-accent)" style={{ flexShrink: 0, marginTop: '6px' }} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', padding: '6px 2px' }}>
                    No active weather-related Special Traffic News alerts reported by Transport Department. Historical monthly analysis below remains active.
                  </div>
                )}
              </section>

              {/* Diverging Butterfly Chart: Traffic Impact by Weather Category (14 HKO Categories) */}
              <section className="iw-card">
                <div className="iw-card-header">
                  <div className="iw-card-title">Traffic Impact by Weather Category</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                    <span style={{ color: '#ef6572' }}>◀ Speed Δ (km/h)</span>
                    <span style={{ color: '#36aec2' }}>Journey Time Δ (min) ▶</span>
                    <span className="mono">Idx Δ</span>
                  </div>
                </div>

                <div className="iw-butterfly-list">
                  {WEATHER_CATEGORIES.map((cat) => {
                    const negPct = Math.min(100, (Math.abs(cat.speedDelta) / 4.2) * 100);
                    const posPct = Math.min(100, (cat.jtDelta / 4.0) * 100);
                    const isFocused = weatherScope === cat.name;
                    return (
                      <div
                        key={cat.id}
                        className={`iw-butterfly-row ${isFocused ? 'active' : ''}`}
                        onClick={() =>
                          setWeatherScope((prev) => (prev === cat.name ? 'Overview' : cat.name))
                        }
                        title={`${cat.name}: Speed ${cat.speedDelta} km/h, Journey Time +${cat.jtDelta} min, Index +${cat.indexDelta}`}
                      >
                        <span
                          style={{
                            color: isFocused ? 'var(--text-accent)' : 'var(--text-primary)',
                            fontWeight: isFocused ? 600 : 400,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {cat.name}
                        </span>

                        <div className="iw-butterfly-left">
                          <span className="mono" style={{ fontSize: '10px', color: '#fa8b94' }}>
                            {cat.speedDelta.toFixed(1)}
                          </span>
                          <div className="iw-bf-bar-neg" style={{ width: `${negPct}%` }} />
                        </div>

                        <div className="iw-butterfly-right">
                          <div className="iw-bf-bar-pos" style={{ width: `${posPct}%` }} />
                          <span className="mono" style={{ fontSize: '10px', color: '#68c8d8' }}>
                            +{cat.jtDelta.toFixed(1)}
                          </span>
                        </div>

                        <span className="mono" style={{ fontSize: '10.5px', textAlign: 'right', color: '#f7bc2d', fontWeight: 600 }}>
                          +{cat.indexDelta.toFixed(1)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Bottom 2-Col Row: Time of Day Matrix + Top 10 Road Segments Affected */}
              <div className="tp-grid-2">
                <section className="iw-card">
                  <div className="iw-card-header">
                    <div className="iw-card-title">Traffic Impact by Time of Day</div>
                    <div className="iw-tabs">
                      {[
                        { id: 'index', label: 'Index' },
                        { id: 'speed', label: 'Speed' },
                        { id: 'jt', label: 'JT' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          className={`iw-tab-btn ${todMetricTab === tab.id ? 'active' : ''}`}
                          onClick={() => setTodMetricTab(tab.id)}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <table className="iw-heatmap-table">
                    <thead>
                      <tr>
                        <th>Warning</th>
                        {WEATHER_TIME_OF_DAY_MATRIX.columns.map((c) => (
                          <th key={c}>{c.replace(' Peak', '')}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {WEATHER_TIME_OF_DAY_MATRIX.rows.map((row) => (
                        <tr key={row.name}>
                          <td
                            style={{
                              fontSize: '10.5px',
                              color: 'var(--text-secondary)',
                              maxWidth: '96px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              paddingRight: '4px',
                            }}
                            title={row.name}
                          >
                            {row.name}
                          </td>
                          {row[todMetricTab].map((val, idx) => (
                            <td key={idx}>
                              <div className="iw-heatmap-cell" style={{ background: getHeatmapCellBg(val, todMetricTab) }}>
                                {todMetricTab === 'index'
                                  ? `+${val.toFixed(2)}`
                                  : todMetricTab === 'speed'
                                  ? `${val.toFixed(1)}%`
                                  : `+${val.toFixed(1)}%`}
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>

                <section className="iw-card">
                  <div className="iw-card-header">
                    <div className="iw-card-title">Top 10 Road Segments Affected</div>
                    <span style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>Speed Δ (km/h)</span>
                  </div>

                  <div className="iw-road-rank-list">
                    {WEATHER_TOP_ROADS.map((road) => (
                      <button
                        key={road.id}
                        type="button"
                        id={`weather-road-${road.id}`}
                        className="iw-road-rank-row"
                        onClick={() => openRoadDrilldown(road)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          <span
                            className="mono"
                            style={{
                              width: '18px',
                              fontSize: '11px',
                              fontWeight: 700,
                              color: road.rank <= 3 ? '#ef6572' : 'var(--text-tertiary)',
                            }}
                          >
                            {road.rank}.
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: '12px',
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {road.name}
                            </div>
                            <div className="mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                              ID: {road.id} · {road.district}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                          <span className="mono" style={{ fontSize: '12px', fontWeight: 700, color: '#ef6572' }}>
                            {road.speedChange.toFixed(1)}
                          </span>
                          <ChevronRight size={13} color="var(--text-tertiary)" />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>

        {/* Right Half: Interactive Hong Kong CSDI Weather Impact Map (Zoom 12) */}
        <div className="tp-right-map">
          <CsdiMapCanvas
            language={language}
            effectiveTheme={effectiveTheme}
            center={[22.332, 114.185]}
            zoom={12}
            expanded={mapExpanded}
            onToggleExpand={() => setMapExpanded((v) => !v)}
            flyTarget={flyTarget}
            showTrafficToggle={false}
            onRenderLayers={renderWeatherMap}
            renderDeps={[
              selectedRoadId,
              weatherScope,
              selectedHour,
              showNowcastLayer,
              liveWeather?.fetchedAt,
            ]}
          >
            {/* Floating Top-Left Weather Overlay Legend */}
            <div className="iw-map-float-card" style={{ top: '14px', left: '14px', maxWidth: '348px' }}>
              {selectedRoad ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
                    <CloudRain size={14} color="#38bdf8" />
                    <span>
                      {selectedRoad.name} ({selectedRoad.id})
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    {selectedRoad.warning} · Highlighted blue corridor shows affected road segment.
                  </div>
                </>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
                      <Droplets size={14} color="#38bdf8" />
                      <span>HKO Weather &amp; Impact Map</span>
                    </div>
                    <button
                      type="button"
                      id="btn-toggle-hko-nowcast-layer"
                      onClick={() => setShowNowcastLayer((v) => !v)}
                      className="mono"
                      style={{
                        fontSize: '9.5px',
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: showNowcastLayer ? 'rgba(56, 189, 248, 0.22)' : 'var(--bg-subcard)',
                        border: `1px solid ${showNowcastLayer ? '#38bdf8' : 'var(--border-default)'}`,
                        color: showNowcastLayer ? '#38bdf8' : 'var(--text-tertiary)',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {showNowcastLayer ? 'HKO Live: ON' : 'HKO Live: OFF'}
                    </button>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    Live: <strong style={{ color: 'var(--text-primary)' }}>
                      {liveWeather?.current ? `${liveWeather.current.condition} ${liveWeather.current.tempC}°C` : 'Loading...'}
                    </strong> · Nowcast {liveWeather?.nowcast?.maxNowcastMm ?? 0} mm ({liveWeather?.nowcast?.windowLabel?.replace(' HKT', '') || '--'})
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      marginTop: '6px',
                      fontSize: '10.5px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span style={{ color: '#ef6572' }}>● Severe (≤-3.7)</span>
                    <span style={{ color: '#f2a93b' }}>● Moderate</span>
                    <span style={{ color: '#38bdf8' }}>● Mild</span>
                    <span className="mono" style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#f7bc2d' }}>
                      <Wind size={11} /> {liveWeather?.wind?.speedKmh ?? '--'} km/h {liveWeather?.wind?.direction?.slice(0, 2) || ''}
                    </span>
                  </div>
                </>
              )}
            </div>
          </CsdiMapCanvas>
        </div>
      </div>
    </div>
  );
}
