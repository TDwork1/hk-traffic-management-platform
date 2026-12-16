import React, { useState } from 'react';
import {
  HelpCircle,
  MoreVertical,
  AlertTriangle,
  TrainFront,
  Wrench,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  EyeOff,
  Download,
  X,
  CarFront,
  Milestone,
  RefreshCw,
  Ship,
  CloudRain,
  Bus,
} from 'lucide-react';
import {
  CONGESTION_DISTRIBUTION_BY_REGION,
  PUBLIC_TRANSPORT_SERIES,
  CONGESTION_TREND_24H,
  AVG_SPEED_TREND_24H,
  TIME_LABELS,
  NOW_INDEX,
  BRIDGE_TUNNEL_JOURNEY_TIME,
  CROSS_BOUNDARY_PASSENGER_FLOW,
  getTrafficColor,
} from '../data/hkData';
import {
  TrafficCalendarBody,
  TunnelTollBody,
  WatchlistMonitorBody,
} from './HomeExtraWidgets';
import {
  applyTimeFrameMetrics,
  formatTransitDuration,
  computeDeltaPct,
} from '../utils/trafficMetrics';

// Reusable Interactive 24h Trend SVG Chart (Congestion Index or Average Speed)
// Supports both 48-slot legacy arrays and 13-slot live TD + historic baseline band arrays
function Trend24hChart({
  data,
  yMax,
  yTicks,
  unit = '',
  showSeverityBar = false,
  colorAssist = false,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 342;
  const height = 132;
  const padL = 26;
  const padR = showSeverityBar ? 16 : 6;
  const padT = 8;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const historical = data.historical || [];
  const totalPoints = Math.max(2, historical.length);
  const labels = data.labels || TIME_LABELS;
  const nowIdx = Math.min(totalPoints - 1, Math.max(0, data.nowIndex ?? NOW_INDEX));

  const getX = (i) => padL + (i / (totalPoints - 1)) * plotW;
  const getY = (val) => padT + plotH - (Math.min(yMax, Math.max(0, Number(val) || 0)) / yMax) * plotH;

  const makePath = (arr, startIdx = 0) =>
    arr
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(startIdx + i).toFixed(1)} ${getY(v).toFixed(1)}`)
      .join(' ');

  const histPath = makePath(historical);
  const histBandPath =
    Array.isArray(data.historicalMin) &&
    Array.isArray(data.historicalMax) &&
    data.historicalMin.length === totalPoints
      ? `${data.historicalMax
          .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
          .join(' ')} ${data.historicalMin
          .map((v, i) => `L ${getX(totalPoints - 1 - i).toFixed(1)} ${getY(data.historicalMin[totalPoints - 1 - i]).toFixed(1)}`)
          .join(' ')} Z`
      : `${histPath} L ${getX(totalPoints - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;

  const realtimeArr = data.realtime || [];
  const forecastArr = data.forecast || [];
  const realtimePath = realtimeArr.length > 0 ? makePath(realtimeArr) : '';
  const forecastPath = forecastArr.length > 0 ? makePath(forecastArr) : '';
  const nowX = getX(nowIdx);

  const xTicks =
    totalPoints <= 15
      ? [0, 2, 4, 6, 8, 10, 12]
          .filter((idx) => idx < totalPoints)
          .map((idx) => ({ idx, label: labels[idx] || '' }))
      : [
          { idx: 0, label: '00:00' },
          { idx: 8, label: '04:00' },
          { idx: 16, label: '08:00' },
          { idx: 24, label: '12:00' },
          { idx: 32, label: '16:00' },
          { idx: 40, label: '20:00' },
          { idx: 47, label: '24:00' },
        ];

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padL, Math.min(padL + plotW, relX));
    const idx = Math.round(((clamped - padL) / plotW) * (totalPoints - 1));
    setHoverIdx(idx);
  };

  return (
    <div className="svg-chart-wrap" onMouseLeave={() => setHoverIdx(null)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        onMouseMove={handleMouseMove}
      >
        {/* Subtle horizontal severity background bands for Congestion Trend */}
        {showSeverityBar && (
          <g opacity="0.13">
            <rect x={padL} y={padT} width={plotW} height={plotH * 0.2} fill={getTrafficColor('severe', colorAssist)} />
            <rect x={padL} y={padT + plotH * 0.2} width={plotW} height={plotH * 0.2} fill={getTrafficColor('congested', colorAssist)} />
            <rect x={padL} y={padT + plotH * 0.4} width={plotW} height={plotH * 0.2} fill={getTrafficColor('slow', colorAssist)} />
            <rect x={padL} y={padT + plotH * 0.6} width={plotW} height={plotH * 0.2} fill={getTrafficColor('light', colorAssist)} />
            <rect x={padL} y={padT + plotH * 0.8} width={plotW} height={plotH * 0.2} fill={getTrafficColor('free', colorAssist)} />
          </g>
        )}

        {/* Horizontal gridlines + Y labels */}
        {yTicks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={padL + plotW}
                y2={y}
                stroke="var(--border-subtle)"
                strokeWidth="0.8"
              />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                fill="var(--text-tertiary)"
                fontSize="8.5"
                fontFamily="Roboto Mono, monospace"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Historic average baseline shaded band + dashed line */}
        <path d={histBandPath} fill="rgba(148, 163, 184, 0.20)" />
        <path d={histPath} fill="none" stroke="rgba(148, 163, 184, 0.85)" strokeWidth="1.25" strokeDasharray="3 2" />

        {/* Forecast dashed purple line */}
        {forecastPath && (
          <path
            d={forecastPath}
            fill="none"
            stroke="#9381F7"
            strokeWidth="1.45"
            strokeDasharray="3 2.5"
          />
        )}

        {/* Realtime solid teal line */}
        {realtimePath && (
          <path d={realtimePath} fill="none" stroke="#36AEC2" strokeWidth="1.95" />
        )}

        {/* Vertical pink "Now" marker */}
        <line x1={nowX} y1={padT} x2={nowX} y2={padT + plotH} stroke="#E06C9F" strokeWidth="1.2" />
        {realtimeArr[nowIdx] != null && (
          <circle cx={nowX} cy={getY(realtimeArr[nowIdx])} r="3.4" fill="#36AEC2" stroke="#0c1c23" strokeWidth="1.2" />
        )}

        {/* Right-edge 5-color congestion scale bar */}
        {showSeverityBar && (
          <g>
            {['severe', 'congested', 'slow', 'light', 'free'].map((lvl, idx) => (
              <rect
                key={lvl}
                x={padL + plotW + 6}
                y={padT + (plotH / 5) * idx}
                width="3"
                height={plotH / 5 - 1}
                rx="1"
                fill={getTrafficColor(lvl, colorAssist)}
              />
            ))}
          </g>
        )}

        {/* X-axis labels */}
        {xTicks.map((tk) => (
          <text
            key={`${tk.idx}-${tk.label}`}
            x={getX(tk.idx)}
            y={height - 4}
            textAnchor="middle"
            fill="var(--text-tertiary)"
            fontSize="8.5"
            fontFamily="Roboto Mono, monospace"
          >
            {tk.label}
          </text>
        ))}

        {/* Interactive Hover Crosshair */}
        {hoverIdx !== null && (
          <g>
            <line
              x1={getX(hoverIdx)}
              y1={padT}
              x2={getX(hoverIdx)}
              y2={padT + plotH}
              stroke="var(--text-secondary)"
              strokeDasharray="2 2"
              strokeWidth="1"
            />
            {hoverIdx < realtimeArr.length && (
              <circle cx={getX(hoverIdx)} cy={getY(realtimeArr[hoverIdx])} r="3.3" fill="#36AEC2" />
            )}
            <circle cx={getX(hoverIdx)} cy={getY(historical[hoverIdx])} r="2.6" fill="#94A3B8" />
            {hoverIdx < forecastArr.length && (
              <circle cx={getX(hoverIdx)} cy={getY(forecastArr[hoverIdx])} r="2.7" fill="#9381F7" />
            )}
          </g>
        )}
      </svg>

      {hoverIdx !== null && (
        <div
          className="chart-tooltip"
          style={{
            top: 4,
            left: hoverIdx > totalPoints / 2 ? 14 : 'auto',
            right: hoverIdx <= totalPoints / 2 ? 18 : 'auto',
          }}
        >
          <div className="mono" style={{ fontWeight: 700, marginBottom: '3px', color: '#CBD5DA' }}>
            {labels[hoverIdx] || ''} HKT
          </div>
          {hoverIdx < realtimeArr.length && (
            <div style={{ color: '#68C8D8' }}>
              Observed: <strong className="mono">{realtimeArr[hoverIdx]}{unit}</strong>
              {historical[hoverIdx] != null && (
                <span className="mono" style={{ marginLeft: '5px', fontSize: '9.5px', color: '#AEBCC3' }}>
                  ({computeDeltaPct(realtimeArr[hoverIdx], historical[hoverIdx]) >= 0 ? '+' : ''}
                  {computeDeltaPct(realtimeArr[hoverIdx], historical[hoverIdx])}%)
                </span>
              )}
            </div>
          )}
          <div style={{ color: '#CBD5E1' }}>
            Historic Avg: <strong className="mono">{historical[hoverIdx]}{unit}</strong>
          </div>
          {hoverIdx < forecastArr.length && (
            <div style={{ color: '#B1A3FF' }}>
              Forecast: <strong className="mono">{forecastArr[hoverIdx]}{unit}</strong>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Public Transport Operations Multi-Line SVG Chart
function PublicTransportChart({ visibleSeries }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 342;
  const height = 114;
  const padL = 24;
  const padR = 6;
  const padT = 8;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const totalSlots = 48;

  const getX = (i) => padL + (i / (totalSlots - 1)) * plotW;
  const getY = (v) => padT + plotH - (Math.min(40, Math.max(0, v)) / 40) * plotH;
  const makePath = (arr) =>
    arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');

  const xTicks = [
    { idx: 0, label: '00:00' },
    { idx: 8, label: '04:00' },
    { idx: 16, label: '08:00' },
    { idx: 24, label: '12:00' },
    { idx: 32, label: '16:00' },
    { idx: 40, label: '20:00' },
    { idx: 47, label: '24:00' },
  ];

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const idx = Math.round(((relX - padL) / plotW) * (totalSlots - 1));
    if (idx >= 0 && idx < PUBLIC_TRANSPORT_SERIES.bus.length) {
      setHoverIdx(idx);
    } else {
      setHoverIdx(null);
    }
  };

  return (
    <div className="svg-chart-wrap" onMouseLeave={() => setHoverIdx(null)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        onMouseMove={handleMouseMove}
      >
        {[0, 10, 20, 30, 40].map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeWidth="0.8" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
                {tick}
              </text>
            </g>
          );
        })}

        {visibleSeries.bus && (
          <path d={makePath(PUBLIC_TRANSPORT_SERIES.bus)} fill="none" stroke="#5B8DEF" strokeWidth="1.7" />
        )}
        {visibleSeries.gmb && (
          <path d={makePath(PUBLIC_TRANSPORT_SERIES.gmb)} fill="none" stroke="#20A974" strokeWidth="1.7" />
        )}
        {visibleSeries.taxi && (
          <path d={makePath(PUBLIC_TRANSPORT_SERIES.taxi)} fill="none" stroke="#F871A8" strokeWidth="1.7" />
        )}

        {xTicks.map((tk) => (
          <text key={tk.label} x={getX(tk.idx)} y={height - 4} textAnchor="middle" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
            {tk.label}
          </text>
        ))}

        {hoverIdx !== null && (
          <g>
            <line x1={getX(hoverIdx)} y1={padT} x2={getX(hoverIdx)} y2={padT + plotH} stroke="var(--text-secondary)" strokeDasharray="2 2" strokeWidth="1" />
            {visibleSeries.bus && <circle cx={getX(hoverIdx)} cy={getY(PUBLIC_TRANSPORT_SERIES.bus[hoverIdx])} r="3" fill="#5B8DEF" />}
            {visibleSeries.gmb && <circle cx={getX(hoverIdx)} cy={getY(PUBLIC_TRANSPORT_SERIES.gmb[hoverIdx])} r="3" fill="#20A974" />}
            {visibleSeries.taxi && <circle cx={getX(hoverIdx)} cy={getY(PUBLIC_TRANSPORT_SERIES.taxi[hoverIdx])} r="3" fill="#F871A8" />}
          </g>
        )}
      </svg>

      {hoverIdx !== null && (
        <div className="chart-tooltip" style={{ top: 4, right: 8 }}>
          <div className="mono" style={{ fontWeight: 700, marginBottom: '3px', color: '#CBD5DA' }}>
            {TIME_LABELS[hoverIdx]} HKT
          </div>
          {visibleSeries.bus && <div style={{ color: '#82A7F8' }}>Bus: <strong className="mono">{PUBLIC_TRANSPORT_SERIES.bus[hoverIdx]} km/h</strong></div>}
          {visibleSeries.gmb && <div style={{ color: '#43C78F' }}>GMB: <strong className="mono">{PUBLIC_TRANSPORT_SERIES.gmb[hoverIdx]} km/h</strong></div>}
          {visibleSeries.taxi && <div style={{ color: '#F871A8' }}>Taxi: <strong className="mono">{PUBLIC_TRANSPORT_SERIES.taxi[hoverIdx]} km/h</strong></div>}
        </div>
      )}
    </div>
  );
}

// Reusable Widget Header with Info Tooltip & Overflow ⋮ Menu
function WidgetHeader({ title, info, extraRight, onHide, onExport }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="widget-header">
      <div className="widget-title-group">
        <h2 className="widget-title">{title}</h2>
        {info && (
          <span className="info-trigger" title={info}>
            <HelpCircle size={14} />
          </span>
        )}
      </div>
      <div className="widget-actions">
        {extraRight}
        <button
          type="button"
          className="widget-menu-btn"
          aria-label={`${title} options`}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <MoreVertical size={15} />
        </button>
        {menuOpen && (
          <div className="widget-dropdown-menu" onMouseLeave={() => setMenuOpen(false)}>
            <button
              type="button"
              className="widget-dropdown-item"
              onClick={() => {
                setMenuOpen(false);
                onHide();
              }}
            >
              <EyeOff size={13} /> Hide Panel
            </button>
            <button
              type="button"
              className="widget-dropdown-item"
              onClick={() => {
                setMenuOpen(false);
                onExport(title);
              }}
            >
              <Download size={13} /> Export CSV
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WidgetsColumn({
  t,
  hidden,
  widgetOrder,
  visibleWidgetIds,
  onHideWidget,
  incidents,
  stnMeta,
  onRefreshStn,
  liveTrafficSummary = null,
  timeMode = 'realtime',
  onRefreshLiveSpeeds,
  selectedIncident,
  onSelectIncident,
  highlightedLevel,
  onToggleHighlightLevel,
  selectedRoad,
  onClearRoad,
  selectedDistrict,
  onClearDistrict,
  onOpenAreaDetail,
  onOpenRoadDetail,
  onOpenStrategicOverview,
  onOpenPublicTransport,
  onOpenIncidentAnalysis,
  onFlyToLocation,
  colorAssistMode,
  onToast,
}) {
  const [regionFilter, setRegionFilter] = useState('All');
  const [ptVisible, setPtVisible] = useState({ bus: true, gmb: true, taxi: true });
  const [crossingFilter, setCrossingFilter] = useState('Tunnel');
  const [cbSortBy, setCbSortBy] = useState('arrival');
  const [segmentsExpanded, setSegmentsExpanded] = useState(true);

  const handleExport = (name) => {
    onToast(`Exported "${name}" snapshot as CSV.`);
  };

  const renderNewsIcon = (type) => {
    if (type === 'rail') return <TrainFront size={17} />;
    if (type === 'ferry') return <Ship size={17} />;
    if (type === 'bus') return <Bus size={17} />;
    if (type === 'weather') return <CloudRain size={17} />;
    if (type === 'breakdown' || type === 'roadworks') return <Wrench size={17} />;
    return <AlertTriangle size={17} />;
  };

  // Road Search / Map Click Detail View (Supports real IRN FGDB ROUTE_IDs + Strategic Corridors)
  if (selectedRoad) {
    const isIrn = Boolean(selectedRoad.isIrn);
    const segList = selectedRoad.segmentIds || (selectedRoad.siblings || []).map((s) => String(s.routeId));
    const shownSegments = segmentsExpanded ? segList : segList.slice(0, 12);

    const spLim = Number(selectedRoad.speedLimit ?? 50) || 50;
    const lenM = Number(selectedRoad.lengthM ?? (selectedRoad.lengthKm ? selectedRoad.lengthKm * 1000 : 1200));
    const tf = applyTimeFrameMetrics({
      speed: Number(selectedRoad.avgSpeed ?? 38),
      historicSpeed: selectedRoad.historicAvgSpeed,
      speedLimit: spLim,
      lengthM: lenM,
      timeMode,
      seedKey: selectedRoad.routeId ?? selectedRoad.roadId ?? selectedRoad.name,
    });
    const isLiveDetector = Boolean(selectedRoad.isLiveSpeed) && tf.timeMode === 'realtime';
    const isHistMode = tf.timeMode === 'typical';

    const elevLabel =
      selectedRoad.elevation > 0
        ? `Flyover / Elevated (+${selectedRoad.elevation})`
        : selectedRoad.elevation < 0
        ? `Tunnel / Underground (${selectedRoad.elevation})`
        : 'Ground Level (0)';
    const dirLabel = selectedRoad.travelDirection === 3 ? 'One-Way (Digitized Dir.)' : 'Two-Way';

    // Build road-specific 24h Congestion Index chart (with Historic Average Baseline band)
    const roadTrendData =
      selectedRoad.trend24h?.congestion?.length
        ? (() => {
            const tr = selectedRoad.trend24h;
            const nowI = tr.currentHourIdx ?? 6;
            const ratio = tf.congestionIndex / Math.max(selectedRoad.congestionIndex || 1, 0.2);
            const obs = tr.congestion.map((v, i) =>
              i === nowI ? tf.congestionIndex : Number(Math.min(10, Math.max(0.5, v * ratio)).toFixed(2))
            );
            return {
              labels: tr.labels,
              nowIndex: nowI,
              realtime: obs.slice(0, nowI + 1),
              forecast: obs,
              historical: tr.historicCongestion || tr.congestion,
              historicalMin: tr.historicCongestionMin,
              historicalMax: tr.historicCongestionMax,
            };
          })()
        : CONGESTION_TREND_24H;
    const roadCiMax = selectedRoad.trend24h?.congestion?.length
      ? Math.max(4, Math.ceil(Math.max(...(roadTrendData.forecast || [3]), ...(roadTrendData.historicalMax || [3]), tf.congestionIndex) * 1.15))
      : 10;
    const roadCiTicks =
      roadCiMax <= 4
        ? [0, 1, 2, 3, 4]
        : roadCiMax <= 6
        ? [0, 1.5, 3, 4.5, 6]
        : [0, 2, 4, 6, 8, 10];

    return (
      <aside className={`widget-column ${hidden ? 'hidden' : ''}`}>
        <div className="road-detail-card" id="dashboard-selected-road-card">
          <div className="widget-header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <h2 className="widget-title" style={{ fontSize: '16px' }}>
                  {selectedRoad.name}
                </h2>
                {isIrn && (
                  <span className="iw-count-pill" style={{ fontSize: '10px' }}>
                    IRN FGDB
                  </span>
                )}
                <span
                  className="mono"
                  id="selected-road-source-badge"
                  style={{
                    fontSize: '9.5px',
                    fontWeight: 700,
                    padding: '2px 6px',
                    borderRadius: '4px',
                    background: isLiveDetector ? 'rgba(32, 169, 116, 0.22)' : 'rgba(242, 169, 59, 0.18)',
                    color: isLiveDetector ? '#43c78f' : '#f7bc2d',
                    border: isLiveDetector
                      ? '1px solid rgba(67, 199, 143, 0.35)'
                      : '1px solid rgba(247, 188, 45, 0.32)',
                  }}
                >
                  {isLiveDetector ? 'LIVE TD DETECTOR' : isHistMode ? 'HISTORIC BASELINE' : 'DUMMY BASELINE'}
                </span>
              </div>
              {selectedRoad.cname && selectedRoad.cname !== '－９９' && (
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  {selectedRoad.cname}
                </div>
              )}
            </div>
            <button
              type="button"
              className="widget-menu-btn"
              onClick={onClearRoad}
              title="Close Road Detail"
            >
              <X size={16} />
            </button>
          </div>

          <div className="road-meta-row">
            <span className="road-meta-label">{isIrn ? 'ROUTE_ID' : 'Road ID'}</span>
            <span className="road-meta-val mono" style={{ color: 'var(--text-accent)', fontWeight: 700 }}>
              {isIrn ? selectedRoad.routeId : selectedRoad.roadId}
            </span>
          </div>

          {isIrn && selectedRoad.stCode && (
            <div className="road-meta-row">
              <span className="road-meta-label">Street Code (ST_CODE)</span>
              <span className="road-meta-val mono">{selectedRoad.stCode}</span>
            </div>
          )}

          <div className="road-meta-row">
            <span className="road-meta-label">District</span>
            <span className="road-meta-val">{selectedRoad.district}</span>
          </div>

          <div className="road-meta-row">
            <span className="road-meta-label">Segment Length</span>
            <span className="road-meta-val mono">
              {isIrn
                ? `${selectedRoad.lengthM} m (${(selectedRoad.lengthM / 1000).toFixed(2)} km)`
                : `${selectedRoad.lengthKm} km`}
            </span>
          </div>

          {isIrn && selectedRoad.streetTotalLenM > selectedRoad.lengthM && (
            <div className="road-meta-row">
              <span className="road-meta-label">Full Street Length</span>
              <span className="road-meta-val mono">
                {(selectedRoad.streetTotalLenM / 1000).toFixed(2)} km ({selectedRoad.streetSegCount} segs)
              </span>
            </div>
          )}

          <div className="road-meta-row">
            <span className="road-meta-label">Speed Limit</span>
            <span className="road-meta-val mono">
              {isIrn
                ? `${spLim} km/h (${selectedRoad.speedExplicit ? 'Posted' : 'HK Statutory'})`
                : selectedRoad.speedLimit}
            </span>
          </div>

          {isIrn && (
            <>
              <div className="road-meta-row">
                <span className="road-meta-label">Elevation / Direction</span>
                <span className="road-meta-val" style={{ fontSize: '11.5px' }}>
                  {elevLabel} · {dirLabel}
                </span>
              </div>

              <div className="tp-grid-2" style={{ marginTop: '4px' }}>
                <div style={{ background: 'var(--bg-subcard)', padding: '8px 10px', borderRadius: '8px' }}>
                  <div className="incident-meta-k">
                    {isLiveDetector ? 'Live Speed' : tf.timeModeLabel}
                  </div>
                  <div className="mono" style={{ fontSize: '18px', fontWeight: 700, marginTop: '2px' }}>
                    {tf.speed.toFixed(1)} <span style={{ fontSize: '11px', fontWeight: 400 }}>km/h</span>
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: '10px',
                      marginTop: '2px',
                      color: isHistMode
                        ? 'var(--text-tertiary)'
                        : tf.speedDeltaPct >= 0
                        ? '#43c78f'
                        : '#ef6572',
                    }}
                  >
                    {isHistMode
                      ? 'Historic Avg Baseline'
                      : `${tf.speedDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(tf.speedDeltaPct).toFixed(1)}% vs hist (${tf.historicSpeed})`}
                  </div>
                </div>
                <div style={{ background: 'var(--bg-subcard)', padding: '8px 10px', borderRadius: '8px' }}>
                  <div className="incident-meta-k">CI (Limit / Speed)</div>
                  <div
                    className="mono"
                    style={{
                      fontSize: '18px',
                      fontWeight: 700,
                      marginTop: '2px',
                      color: getTrafficColor(tf.level, colorAssistMode),
                    }}
                  >
                    {tf.congestionIndex.toFixed(2)}
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: '10px',
                      marginTop: '2px',
                      color: isHistMode
                        ? 'var(--text-tertiary)'
                        : tf.ciDeltaPct <= 0
                        ? '#43c78f'
                        : '#ef6572',
                    }}
                  >
                    {isHistMode
                      ? `${spLim} / ${tf.speed.toFixed(1)}`
                      : `${tf.ciDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(tf.ciDeltaPct).toFixed(1)}% vs hist (${tf.historicCI.toFixed(2)})`}
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: 'var(--bg-subcard)',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div className="incident-meta-k">Segment Transit ({selectedRoad.lengthM} m)</div>
                  <div className="mono" style={{ fontSize: '14px', fontWeight: 700, marginTop: '2px' }}>
                    {formatTransitDuration(tf.transitSec)}
                    <span style={{ fontSize: '10.5px', fontWeight: 400, color: 'var(--text-tertiary)', marginLeft: '6px' }}>
                      (Hist {formatTransitDuration(tf.historicTransitSec)} · Free {formatTransitDuration(tf.freeFlowSec)})
                    </span>
                  </div>
                </div>
                {selectedRoad.speedUpdatedAt && isLiveDetector && (
                  <span className="mono" style={{ fontSize: '9.5px', color: '#43c78f' }}>
                    {selectedRoad.speedUpdatedAt.slice(11, 16)} HKT
                  </span>
                )}
              </div>
            </>
          )}

          {segList.length > 0 && (
            <div className="road-meta-row">
              <span className="road-meta-label">{isIrn ? 'Adjacent ROUTE_IDs' : 'Segment ID'}</span>
              <div className="segment-id-grid">
                {shownSegments.map((seg) => (
                  <span key={seg}>{seg}</span>
                ))}
                {segList.length > 12 && (
                  <button
                    type="button"
                    className="segment-toggle-btn"
                    onClick={() => setSegmentsExpanded((v) => !v)}
                  >
                    {segmentsExpanded ? (
                      <>Show fewer segments <ChevronUp size={12} style={{ verticalAlign: 'middle' }} /></>
                    ) : (
                      <>Show {segList.length - 12} more <ChevronDown size={12} style={{ verticalAlign: 'middle' }} /></>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            id="btn-more-road-details"
            className="dashboard-deep-link-btn"
            onClick={() =>
              onOpenRoadDetail(
                isIrn ? `irn-${selectedRoad.routeId}` : selectedRoad.roadId,
                selectedRoad.name,
                isIrn ? selectedRoad : null
              )
            }
          >
            <span>
              More Details — Road Traffic Detail{isIrn ? ` (ID ${selectedRoad.routeId})` : ''}
            </span>
            <ChevronRight size={15} />
          </button>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div className="widget-title" style={{ fontSize: '14px' }}>
              {t.congestionTrend24h} (CI = Limit / Speed)
            </div>
            <div className="chart-legend-inline">
              <span className="chart-legend-item"><span className="legend-dash-teal" /> Observed</span>
              <span className="chart-legend-item"><span className="legend-dash-purple" /> Diurnal Est.</span>
              <span className="chart-legend-item"><span className="legend-box-hist" /> Historic Avg</span>
            </div>
            <Trend24hChart
              data={roadTrendData}
              yMax={roadCiMax}
              yTicks={roadCiTicks}
              showSeverityBar
              colorAssist={colorAssistMode}
            />
          </div>
        </div>
      </aside>
    );
  }

  const baseDistRows = CONGESTION_DISTRIBUTION_BY_REGION[regionFilter] || CONGESTION_DISTRIBUTION_BY_REGION.All;
  const distRows =
    regionFilter === 'All' && liveTrafficSummary?.distributionByLevel
      ? baseDistRows.map((row) => {
          const liveTier = liveTrafficSummary.distributionByLevel[row.key];
          if (!liveTier) return row;
          return {
            ...row,
            pct: liveTier.pct,
            km: Number(((liveTier.pct / 100) * 612.4).toFixed(1)),
            liveSegs: liveTier.count,
          };
        })
      : baseDistRows;

  // Build territory-wide live + historic baseline 24h charts from /api/traffic/live-summary
  const liveCongestionTrendData = liveTrafficSummary?.trend24h
    ? (() => {
        const tr = liveTrafficSummary.trend24h;
        const nowI = tr.currentHourIdx ?? 6;
        return {
          labels: tr.labels,
          nowIndex: nowI,
          realtime: tr.congestion.slice(0, nowI + 1),
          forecast: tr.congestion,
          historical: tr.historicCongestion,
          historicalMin: tr.historicCongestionMin,
          historicalMax: tr.historicCongestionMax,
        };
      })()
    : CONGESTION_TREND_24H;

  const liveSpeedTrendData = liveTrafficSummary?.trend24h
    ? (() => {
        const tr = liveTrafficSummary.trend24h;
        const nowI = tr.currentHourIdx ?? 6;
        return {
          labels: tr.labels,
          nowIndex: nowI,
          realtime: tr.speed.slice(0, nowI + 1),
          forecast: tr.speed,
          historical: tr.historicSpeed,
          historicalMin: tr.historicSpeedMin,
          historicalMax: tr.historicSpeedMax,
        };
      })()
    : AVG_SPEED_TREND_24H;

  const filteredCrossings = BRIDGE_TUNNEL_JOURNEY_TIME.filter(
    (c) => crossingFilter === 'All' || c.category === crossingFilter
  );

  const sortCbList = (list) =>
    [...list].sort((a, b) => {
      if (cbSortBy === 'departure') return b.departure - a.departure;
      if (cbSortBy === 'total') return b.arrival + b.departure - (a.arrival + a.departure);
      return b.arrival - a.arrival;
    });

  const maxCbVal = 175000;

  const widgetRenderers = {
    'special-news': () => (
      <section className="widget-card" key="special-news" id="widget-special-news">
        <WidgetHeader
          title={t.specialTrafficNews}
          info="Live Hong Kong Transport Department Special Traffic News (DATA.GOV.HK XML) matched to IRN FGDB ROUTE_IDs with system-generated incident IDs."
          extraRight={
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span
                className="mono"
                style={{
                  fontSize: '9.5px',
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: stnMeta?.xmlFetched ? 'rgba(32, 169, 116, 0.22)' : 'rgba(242, 169, 59, 0.22)',
                  color: stnMeta?.xmlFetched ? '#43c78f' : '#f7bc2d',
                  border: '1px solid rgba(67, 199, 143, 0.35)',
                }}
              >
                LIVE TD XML
              </span>
              {onRefreshStn && (
                <button
                  type="button"
                  id="btn-refresh-stn"
                  className="widget-menu-btn"
                  style={{ width: 24, height: 24 }}
                  onClick={onRefreshStn}
                  title="Refresh live TD Special Traffic News"
                >
                  <RefreshCw size={12} />
                </button>
              )}
            </div>
          }
          onHide={() => onHideWidget('special-news')}
          onExport={handleExport}
        />
        {stnMeta?.fetchedAtHkt && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10.5px', color: 'var(--text-tertiary)', marginTop: '-4px' }}>
            <span>
              Active: <strong className="mono" style={{ color: 'var(--text-primary)' }}>{stnMeta.activeCount ?? incidents.length}</strong> · Total: <strong className="mono">{incidents.length}</strong>
            </span>
            <span className="mono">Sync {stnMeta.fetchedAtHkt.slice(12)} HKT</span>
          </div>
        )}
        <div className="news-list">
          {incidents.map((inc) => {
            const isSel = selectedIncident?.id === inc.id;
            const sevClass = String(inc.severity || 'Medium').toLowerCase();
            return (
              <div
                key={inc.id}
                id={`home-stn-item-${inc.id}`}
                className={`news-item ${isSel ? 'selected' : ''}`}
                onClick={() => onSelectIncident(inc)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onSelectIncident(inc)}
              >
                <div className="news-icon-box">{renderNewsIcon(inc.type)}</div>
                <div className="news-body">
                  <div className="news-top-tags">
                    <div className="tag-row">
                      <span className={`tdas-tag ${sevClass}`}>
                        ▲ {inc.severity}
                      </span>
                      <span className={`tdas-tag ${inc.statusTag === 'New' ? 'new' : 'updated'}`}>
                        {inc.statusTag || 'Updated'}
                      </span>
                    </div>
                    <span className={inc.ongoing !== false ? 'ongoing-pill' : 'iw-badge-cleared'}>
                      {inc.ongoing !== false && <span className="ongoing-dot" />}
                      {inc.ongoingText || inc.status}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <div className="news-title">{inc.category}</div>
                    <span className="mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)', flexShrink: 0 }}>
                      {inc.incidentNumber}
                    </span>
                  </div>
                  <div className="news-location">
                    {inc.location}
                    {inc.primaryRouteId ? (
                      <span className="mono" style={{ marginLeft: '5px', fontSize: '10px', color: 'var(--text-accent)' }}>
                        (ID {inc.primaryRouteId})
                      </span>
                    ) : null}
                  </div>
                  <div className="news-desc">{inc.summary}</div>
                  <div className="news-footer">
                    <span className="news-time mono">{inc.timestamp}</span>
                    <button
                      type="button"
                      className="news-link"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenIncidentAnalysis?.('incidents', inc.id);
                      }}
                    >
                      Impact (4.1) <ChevronRight size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--border-subtle)', paddingTop: '8px' }}>
          <button
            type="button"
            id="btn-open-incident-analysis"
            className="news-link"
            onClick={() => onOpenIncidentAnalysis?.('incidents')}
          >
            Open 4.1 Incident Analysis <ChevronRight size={13} />
          </button>
        </div>
      </section>
    ),

    'watchlist-monitor': () => (
      <section className="widget-card" key="watchlist-monitor">
        <WidgetHeader
          title="My Road & District Watchlist"
          info="Pin any Hong Kong strategic road or district you want to monitor for real-time Congestion Index, Average Speed, and 24h trend."
          onHide={() => onHideWidget('watchlist-monitor')}
          onExport={handleExport}
        />
        <WatchlistMonitorBody
          colorAssistMode={colorAssistMode}
          onFlyToLocation={onFlyToLocation}
          onOpenAreaDetail={onOpenAreaDetail}
          onOpenRoadDetail={onOpenRoadDetail}
          onToast={onToast}
        />
      </section>
    ),

    'tunnel-tolls': () => (
      <section className="widget-card" key="tunnel-tolls">
        <WidgetHeader
          title="Real-Time Hong Kong Tunnel Tolls"
          info="Live HKeToll tariffs across Hong Kong tunnels by vehicle class and time of day (Peak, Normal, Off-Peak, Fixed, and Toll-Free)."
          onHide={() => onHideWidget('tunnel-tolls')}
          onExport={handleExport}
        />
        <TunnelTollBody onFlyToLocation={onFlyToLocation} />
      </section>
    ),

    'traffic-calendar': () => (
      <section className="widget-card" key="traffic-calendar">
        <WidgetHeader
          title="Monthly Traffic Calendar"
          info="Daily territory-wide Congestion Index or Average Speed across Hong Kong organized by calendar month. Click any day to inspect peak notes."
          onHide={() => onHideWidget('traffic-calendar')}
          onExport={handleExport}
        />
        <TrafficCalendarBody colorAssistMode={colorAssistMode} />
      </section>
    ),

    'congestion-dist': () => (
      <section className="widget-card" key="congestion-dist">
        <WidgetHeader
          title={t.congestionDist}
          info={`Live congestion tier distribution across ${liveTrafficSummary?.liveDetectorCount?.toLocaleString() || '4,480+'} TD speed detector segments (CI = Speed Limit / Speed). Click a tier to highlight roads on the map.`}
          extraRight={
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              {regionFilter === 'All' && liveTrafficSummary?.liveDetectorCount > 0 && (
                <span
                  className="mono"
                  style={{
                    fontSize: '9px',
                    fontWeight: 700,
                    padding: '2px 5px',
                    borderRadius: '4px',
                    background: 'rgba(32, 169, 116, 0.20)',
                    color: '#43c78f',
                  }}
                >
                  LIVE TD
                </span>
              )}
              <select
                aria-label="Filter congestion distribution by region"
                className="widget-select"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
              >
                <option value="All">All</option>
                <option value="HK Island">HK Island</option>
                <option value="Kowloon">Kowloon</option>
                <option value="New Territories">New Territories</option>
              </select>
            </div>
          }
          onHide={() => onHideWidget('congestion-dist')}
          onExport={handleExport}
        />

        <div className="dist-bar">
          {distRows.map((row) => (
            <div
              key={row.key}
              className="dist-bar-seg"
              style={{
                width: `${row.pct}%`,
                background: getTrafficColor(row.key, colorAssistMode),
                opacity: highlightedLevel && highlightedLevel !== row.key ? 0.25 : 1,
              }}
              title={`${row.label}: ${row.pct}% (${row.liveSegs != null ? `${row.liveSegs} live segs` : `${row.km} km`})`}
              onClick={() => onToggleHighlightLevel(row.key)}
            />
          ))}
        </div>

        <div className="dist-rows">
          {distRows.map((row) => (
            <div
              key={row.key}
              className={`dist-row ${highlightedLevel === row.key ? 'highlighted' : ''}`}
              onClick={() => onToggleHighlightLevel(row.key)}
              title="Click to highlight this congestion tier on the Hong Kong map"
            >
              <span className="dist-swatch" style={{ background: getTrafficColor(row.key, colorAssistMode) }} />
              <span className="dist-label">{row.label}</span>
              <span className="dist-pct mono">{row.pct.toFixed(1)}%</span>
              <span className="dist-km mono">
                {row.liveSegs != null ? `${row.liveSegs} segs` : `${row.km.toFixed(1)} km`}
              </span>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--border-subtle)', paddingTop: '8px' }}>
          <button
            type="button"
            className="news-link"
            onClick={() => onOpenAreaDetail(regionFilter === 'Kowloon' ? 'ytm' : regionFilter === 'New Territories' ? 'st' : 'wc')}
          >
            More Area Traffic Details <ChevronRight size={13} />
          </button>
        </div>
      </section>
    ),

    'public-transport': () => (
      <section className="widget-card" key="public-transport">
        <WidgetHeader
          title={t.publicTransportOps}
          info="Average operating speeds of Franchised Buses (KMB/Citybus), Green Minibuses (GMB), and Taxis."
          onHide={() => onHideWidget('public-transport')}
          onExport={handleExport}
        />

        <div className="pt-metrics-row">
          {[
            { key: 'bus', label: 'Bus', val: PUBLIC_TRANSPORT_SERIES.summary.bus, color: '#5B8DEF' },
            { key: 'gmb', label: 'GMB', val: PUBLIC_TRANSPORT_SERIES.summary.gmb, color: '#20A974' },
            { key: 'taxi', label: 'Taxi', val: PUBLIC_TRANSPORT_SERIES.summary.taxi, color: '#F871A8' },
          ].map((m) => (
            <button
              key={m.key}
              type="button"
              className={`pt-metric-btn ${!ptVisible[m.key] ? 'dimmed' : ''}`}
              onClick={() => setPtVisible((prev) => ({ ...prev, [m.key]: !prev[m.key] }))}
              title={`Toggle ${m.label} line`}
            >
              <div className="pt-legend-label">
                <span className="pt-legend-line" style={{ background: m.color }} />
                <span>{m.label}</span>
              </div>
              <div className="pt-metric-val">
                {m.val.toFixed(1)}
                <span className="pt-metric-unit">km/h</span>
              </div>
            </button>
          ))}
        </div>

        <PublicTransportChart visibleSeries={ptVisible} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: '8px', gap: '6px' }}>
          <div style={{ display: 'flex', gap: '8px', fontSize: '11px' }}>
            <button type="button" className="news-link" onClick={() => onOpenPublicTransport?.('bus')}>3.2 Bus</button>
            <button type="button" className="news-link" onClick={() => onOpenPublicTransport?.('gmb')}>3.3 GMB</button>
            <button type="button" className="news-link" onClick={() => onOpenPublicTransport?.('taxi')}>3.4 Taxi</button>
          </div>
          <button
            type="button"
            className="news-link"
            onClick={() => onOpenPublicTransport?.('overview')}
          >
            PT Overview (3.1) <ChevronRight size={13} />
          </button>
        </div>
      </section>
    ),

    'congestion-trend': () => (
      <section className="widget-card" key="congestion-trend" id="widget-congestion-trend">
        <WidgetHeader
          title={t.congestionTrend24h}
          info={`24-hour Congestion Index (Speed Limit / Speed) from ${liveTrafficSummary?.liveDetectorCount?.toLocaleString() || '4,480+'} live TD detectors vs Historic Average Baseline.`}
          extraRight={
            onRefreshLiveSpeeds && (
              <button
                type="button"
                className="widget-menu-btn"
                style={{ width: 24, height: 24 }}
                onClick={onRefreshLiveSpeeds}
                title="Refresh live TD speed detector XML"
              >
                <RefreshCw size={12} />
              </button>
            )
          }
          onHide={() => onHideWidget('congestion-trend')}
          onExport={handleExport}
        />
        <div className="chart-legend-inline">
          <span className="chart-legend-item"><span className="legend-dash-teal" /> Live TD</span>
          <span className="chart-legend-item"><span className="legend-dash-purple" /> Forecast</span>
          <span className="chart-legend-item"><span className="legend-box-hist" /> Historic Avg</span>
          <span className="chart-legend-item"><span className="legend-dash-now" /> Now</span>
        </div>
        <Trend24hChart
          data={liveCongestionTrendData}
          yMax={liveTrafficSummary?.trend24h ? 3.5 : 10}
          yTicks={liveTrafficSummary?.trend24h ? [0, 1.0, 1.5, 2.0, 2.5, 3.5] : [0, 2, 4, 6, 8, 10]}
          showSeverityBar
          colorAssist={colorAssistMode}
        />
      </section>
    ),

    'avg-speed-trend': () => (
      <section className="widget-card" key="avg-speed-trend" id="widget-avg-speed-trend">
        <WidgetHeader
          title={t.avgSpeed24h}
          info={`24-hour average speed (km/h) from ${liveTrafficSummary?.liveDetectorCount?.toLocaleString() || '4,480+'} live TD detectors (${liveTrafficSummary?.meta?.updatedAtHkt || 'HKT'}) compared against Historic Average Baseline.`}
          onHide={() => onHideWidget('avg-speed-trend')}
          onExport={handleExport}
        />
        <div className="chart-legend-inline">
          <span className="chart-legend-item"><span className="legend-dash-teal" /> Live TD</span>
          <span className="chart-legend-item"><span className="legend-dash-purple" /> Forecast</span>
          <span className="chart-legend-item"><span className="legend-box-hist" /> Historic Avg</span>
          <span className="chart-legend-item"><span className="legend-dash-now" /> Now</span>
        </div>
        <Trend24hChart
          data={liveSpeedTrendData}
          yMax={80}
          yTicks={[0, 20, 40, 60, 80]}
          unit=" km/h"
          colorAssist={colorAssistMode}
        />
      </section>
    ),

    'bridge-tunnel': () => (
      <section className="widget-card" key="bridge-tunnel">
        <WidgetHeader
          title={t.bridgeTunnelJT}
          info="Estimated journey time and average speed across Hong Kong strategic tunnels and bridges."
          onHide={() => onHideWidget('bridge-tunnel')}
          onExport={handleExport}
        />
        <div className="pill-filter-row">
          {['Tunnel', 'Bridge', 'All'].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`pill-filter-btn ${crossingFilter === cat ? 'active' : ''}`}
              onClick={() => setCrossingFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="tunnel-list">
          {filteredCrossings.map((item) => (
            <div
              key={item.id}
              className="tunnel-card"
              onClick={() => onFlyToLocation(item.lat, item.lng, 14, item.name)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onFlyToLocation(item.lat, item.lng, 14, item.name)}
            >
              <div className="tunnel-name-row">
                {item.category === 'Tunnel' ? (
                  <CarFront size={15} color="var(--primary-300)" />
                ) : (
                  <Milestone size={15} color="var(--primary-300)" />
                )}
                <span>{item.name}</span>
              </div>
              <div className="tunnel-dirs">
                {[item.dirA, item.dirB].map((d) => (
                  <div key={d.to}>
                    <div className="tunnel-dir-label">{d.to}</div>
                    <div className="tunnel-dir-val">
                      <span>{d.time.toFixed(1)} min</span>
                      <span
                        style={{
                          fontSize: '11px',
                          color: d.dir === 'up' ? 'var(--red-500)' : 'var(--green-400)',
                        }}
                      >
                        {d.dir === 'up' ? '↑' : '↓'} {d.delta.toFixed(1)}%
                      </span>
                    </div>
                    <div className="tunnel-dir-speed">Avg. {d.speed.toFixed(1)} km/h</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--border-subtle)', paddingTop: '8px' }}>
          <button
            type="button"
            className="news-link"
            onClick={onOpenStrategicOverview}
          >
            View Strategic Road Overview (2.3) <ChevronRight size={13} />
          </button>
        </div>
      </section>
    ),

    'cross-boundary': () => (
      <section className="widget-card" key="cross-boundary">
        <WidgetHeader
          title={t.crossBoundaryFlow}
          info="Daily cumulative Arrival and Departure passenger volume across HK road and rail boundary control points."
          onHide={() => onHideWidget('cross-boundary')}
          onExport={handleExport}
        />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <div className="chart-legend-inline">
            <span className="chart-legend-item">
              <span className="pt-legend-line" style={{ background: 'var(--green-400)', height: '4px' }} /> Arrival
            </span>
            <span className="chart-legend-item">
              <span className="pt-legend-line" style={{ background: 'var(--sky-500)', height: '4px' }} /> Departure
            </span>
          </div>
          <label style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            Order by:
            <select
              className="widget-select"
              style={{ height: '24px', fontSize: '11.5px' }}
              value={cbSortBy}
              onChange={(e) => setCbSortBy(e.target.value)}
            >
              <option value="arrival">Arrival</option>
              <option value="departure">Departure</option>
              <option value="total">Total</option>
            </select>
          </label>
        </div>

        <div>
          <div className="cb-group-title">Road</div>
          {sortCbList(CROSS_BOUNDARY_PASSENGER_FLOW.road).map((cp) => (
            <div key={cp.id} className="cb-row" title={`${cp.name}: Arrival ${cp.arrival.toLocaleString()} | Departure ${cp.departure.toLocaleString()}`}>
              <span className="cb-name">{cp.name}</span>
              <span className="cb-num left">{cp.arrival.toLocaleString()}</span>
              <div className="cb-dual-bar">
                <div className="cb-bar-left-wrap">
                  <div className="cb-bar-arrival" style={{ width: `${(cp.arrival / maxCbVal) * 100}%` }} />
                </div>
                <div className="cb-bar-right-wrap">
                  <div className="cb-bar-departure" style={{ width: `${(cp.departure / maxCbVal) * 100}%` }} />
                </div>
              </div>
              <span className="cb-num">{cp.departure.toLocaleString()}</span>
            </div>
          ))}
        </div>

        <div>
          <div className="cb-group-title">Rail</div>
          {sortCbList(CROSS_BOUNDARY_PASSENGER_FLOW.rail).map((cp) => (
            <div key={cp.id} className="cb-row" title={`${cp.name}: Arrival ${cp.arrival.toLocaleString()} | Departure ${cp.departure.toLocaleString()}`}>
              <span className="cb-name">{cp.name}</span>
              <span className="cb-num left">{cp.arrival.toLocaleString()}</span>
              <div className="cb-dual-bar">
                <div className="cb-bar-left-wrap">
                  <div className="cb-bar-arrival" style={{ width: `${(cp.arrival / maxCbVal) * 100}%` }} />
                </div>
                <div className="cb-bar-right-wrap">
                  <div className="cb-bar-departure" style={{ width: `${(cp.departure / maxCbVal) * 100}%` }} />
                </div>
              </div>
              <span className="cb-num">{cp.departure.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </section>
    ),
  };

  return (
    <aside className={`widget-column ${hidden ? 'hidden' : ''}`} aria-label="Analytics Widgets">
      {selectedDistrict && (
        <section className="road-detail-card">
          <div className="widget-header">
            <h2 className="widget-title" style={{ fontSize: '15.5px' }}>
              {selectedDistrict.name}
            </h2>
            <button
              type="button"
              className="widget-menu-btn"
              onClick={onClearDistrict}
              title="Close District Summary"
            >
              <X size={16} />
            </button>
          </div>
          <div className="tp-grid-2">
            <div style={{ background: 'var(--bg-subcard)', padding: '9px 11px', borderRadius: '8px' }}>
              <div className="incident-meta-k">Congestion Index</div>
              <div className="mono" style={{ fontSize: '20px', fontWeight: 700, marginTop: 2 }}>
                {selectedDistrict.congestionIndex}
              </div>
            </div>
            <div style={{ background: 'var(--bg-subcard)', padding: '9px 11px', borderRadius: '8px' }}>
              <div className="incident-meta-k">Average Speed</div>
              <div className="mono" style={{ fontSize: '20px', fontWeight: 700, marginTop: 2 }}>
                {selectedDistrict.avgSpeed} <span style={{ fontSize: '11px', fontWeight: 400 }}>km/h</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            id="btn-more-area-details"
            className="dashboard-deep-link-btn"
            onClick={() => onOpenAreaDetail(selectedDistrict.name)}
          >
            <span>More Details — Area Traffic Detail</span>
            <ChevronRight size={15} />
          </button>
        </section>
      )}

      {widgetOrder
        .filter((id) => visibleWidgetIds.includes(id))
        .map((id) => widgetRenderers[id]?.())}
    </aside>
  );
}
