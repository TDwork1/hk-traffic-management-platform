import React, { useState } from 'react';
import {
  Gauge,
  Ruler,
  Compass,
  ShieldAlert,
  GitBranch,
  ParkingSquare,
  Bus,
  AlertTriangle,
  ChevronRight,
  Download,
} from 'lucide-react';
import { getTrafficColor } from '../data/hkData';
import {
  applyTimeFrameMetrics,
  computeCI,
  computeDeltaPct,
  computeTransitSec,
  formatTransitDuration,
} from '../utils/trafficMetrics';

function Individual24hChart({ trend, speedLimit, lengthM, metricTab, tf }) {
  const [hoverIdx, setHoverIdx] = useState(trend.currentHourIdx ?? 5);
  const labels = trend.labels || [];
  const n = Math.max(2, labels.length);
  const nowIdx = Math.min(n - 1, Math.max(0, trend.currentHourIdx ?? 6));

  // Scale observed diurnal profile to match selected timeMode (Real-time / Typical / Yesterday / 1 week ago)
  const baseSpeedArr = trend.speed || [];
  const histSpeedArr = trend.historicSpeed || trend.baselineSpeed || baseSpeedArr;
  const histSpeedMin = trend.historicSpeedMin || histSpeedArr.map((s) => Number((s * 0.9).toFixed(1)));
  const histSpeedMax = trend.historicSpeedMax || histSpeedArr.map((s) => Number(Math.min(speedLimit * 1.05, s * 1.1).toFixed(1)));

  const curBaseSpd = Math.max(5, Number(trend.currentSpeed) || Number(baseSpeedArr[nowIdx]) || 35);
  const speedScale = tf.timeMode === 'typical' ? 1 : tf.speed / curBaseSpd;

  const obsSpeedArr =
    tf.timeMode === 'typical'
      ? histSpeedArr
      : baseSpeedArr.map((s, idx) =>
          idx === nowIdx
            ? tf.speed
            : Number(Math.max(5, Math.min(speedLimit * 1.12, s * speedScale)).toFixed(1))
        );

  let series;
  let historic;
  let histMin;
  let histMax;
  let unit = '';
  let yMax;

  if (metricTab === 'speed') {
    series = obsSpeedArr;
    historic = histSpeedArr;
    histMin = histSpeedMin;
    histMax = histSpeedMax;
    unit = ' km/h';
    yMax = Math.max(speedLimit + 10, 60);
  } else if (metricTab === 'congestion') {
    series = obsSpeedArr.map((s) => computeCI(speedLimit, s));
    historic = trend.historicCongestion || histSpeedArr.map((s) => computeCI(speedLimit, s));
    histMin = trend.historicCongestionMin || histSpeedMax.map((s) => computeCI(speedLimit, s));
    histMax = trend.historicCongestionMax || histSpeedMin.map((s) => computeCI(speedLimit, s));
    unit = '';
    const peakVal = Math.max(...series, ...histMax, 2.5);
    yMax = Math.min(10, Math.max(3.5, Number((Math.ceil(peakVal * 2) / 2).toFixed(1))));
  } else {
    // Segment Transit (seconds)
    series = obsSpeedArr.map((s) => computeTransitSec(lengthM, s));
    historic = trend.historicJourneyTimeSec || histSpeedArr.map((s) => computeTransitSec(lengthM, s));
    histMin = histSpeedMax.map((s) => computeTransitSec(lengthM, s));
    histMax = histSpeedMin.map((s) => computeTransitSec(lengthM, s));
    unit = 's';
    yMax = Math.max(10, Math.ceil(Math.max(...series, ...histMax, 10) * 1.18));
  }

  const width = 490;
  const height = 172;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (i) => padL + (i / (n - 1)) * plotW;
  const getY = (v) => padT + plotH - (Math.min(yMax, Math.max(0, Number(v) || 0)) / yMax) * plotH;
  const makePath = (arr) =>
    arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');
  const area = `${makePath(series)} L ${getX(n - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;

  const histBandPath = `${histMax
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
    .join(' ')} ${histMin
    .map((_, i) => `L ${getX(n - 1 - i).toFixed(1)} ${getY(histMin[n - 1 - i]).toFixed(1)}`)
    .join(' ')} Z`;

  const safeHover = Math.min(n - 1, Math.max(0, hoverIdx));
  const hoverObs = series[safeHover];
  const hoverHist = historic[safeHover];
  const hoverDelta = computeDeltaPct(hoverObs, hoverHist);

  return (
    <div>
      <div className="chart-legend-inline" style={{ marginBottom: '6px' }}>
        <span className="chart-legend-item">
          <span className="legend-dash-teal" /> {tf.timeModeLabel}
        </span>
        <span className="chart-legend-item">
          <span className="legend-dash-purple" /> Historic Avg Baseline
        </span>
        <span className="chart-legend-item">
          <span className="legend-box-hist" /> Historic Range
        </span>
        {tf.timeMode === 'realtime' && (
          <span className="chart-legend-item">
            <span className="legend-dash-now" /> Now
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <defs>
          <linearGradient id="irnTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#36aec2" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#36aec2" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const val = Number((yMax * f).toFixed(metricTab === 'congestion' ? 1 : 0));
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

        {/* Speed Limit Reference Line */}
        {metricTab === 'speed' && (
          <g>
            <line
              x1={padL}
              y1={getY(speedLimit)}
              x2={padL + plotW}
              y2={getY(speedLimit)}
              stroke="#ef6572"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <text x={padL + plotW - 2} y={getY(speedLimit) - 4} textAnchor="end" fill="#fa8b94" fontSize="8.5" fontFamily="Roboto Mono, monospace">
              Speed Limit {speedLimit} km/h
            </text>
          </g>
        )}

        {/* Free-flow CI = 1.0 reference line on Congestion Index tab */}
        {metricTab === 'congestion' && (
          <g>
            <line
              x1={padL}
              y1={getY(1.0)}
              x2={padL + plotW}
              y2={getY(1.0)}
              stroke="#20a974"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.7"
            />
            <text x={padL + plotW - 2} y={getY(1.0) - 3} textAnchor="end" fill="#43c78f" fontSize="8" fontFamily="Roboto Mono, monospace">
              Free-flow CI = 1.0
            </text>
          </g>
        )}

        {/* Historic Average Shaded Range Band */}
        <path d={histBandPath} fill="rgba(147, 129, 247, 0.14)" />

        {/* Observed Area Fill */}
        <path d={area} fill="url(#irnTrendGrad)" />

        {/* Historic Average Baseline Dashed Line */}
        <path d={makePath(historic)} fill="none" stroke="#9381f7" strokeWidth="1.6" strokeDasharray="4 3" />

        {/* Observed Curve */}
        <path d={makePath(series)} fill="none" stroke="#36aec2" strokeWidth="2.2" />

        {/* Vertical Now marker */}
        {tf.timeMode === 'realtime' && (
          <line x1={getX(nowIdx)} y1={padT} x2={getX(nowIdx)} y2={padT + plotH} stroke="#E06C9F" strokeWidth="1.2" />
        )}

        {labels.map((lbl, i) => {
          const x = getX(i);
          const isHot = safeHover === i;
          return (
            <g key={lbl} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(i)}>
              {isHot && (
                <>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--border-strong)" strokeDasharray="2 2" />
                  <circle cx={x} cy={getY(historic[i])} r="3.2" fill="#9381f7" stroke="#0c1c23" strokeWidth="1.1" />
                  <circle cx={x} cy={getY(series[i])} r="4.2" fill="#36aec2" stroke="#ffffff" strokeWidth="1.4" />
                </>
              )}
              <rect x={x - plotW / (n * 2)} y={padT} width={plotW / n} height={plotH} fill="transparent" />
              {i % 2 === 0 && (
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
              )}
            </g>
          );
        })}
      </svg>

      <div
        className="mono"
        style={{
          marginTop: '6px',
          padding: '7px 10px',
          borderRadius: '8px',
          background: 'var(--bg-subcard)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          fontSize: '11px',
        }}
      >
        <span>{labels[safeHover]} HKT</span>
        <span>
          Observed:{' '}
          <strong style={{ color: '#36aec2' }}>
            {metricTab === 'transit' ? formatTransitDuration(hoverObs) : `${hoverObs}${unit}`}
          </strong>
        </span>
        <span>
          Historic Avg:{' '}
          <strong style={{ color: '#b1a3ff' }}>
            {metricTab === 'transit' ? formatTransitDuration(hoverHist) : `${hoverHist}${unit}`}
          </strong>
          {tf.timeMode !== 'typical' && (
            <span
              style={{
                marginLeft: '5px',
                color:
                  metricTab === 'speed'
                    ? hoverDelta >= 0
                      ? '#43c78f'
                      : '#ef6572'
                    : hoverDelta <= 0
                    ? '#43c78f'
                    : '#ef6572',
              }}
            >
              ({hoverDelta >= 0 ? '+' : ''}
              {hoverDelta}%)
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

/**
 * Tailored Left-Column Analytics View for Individual Hong Kong IRN Roads (ROUTE_ID)
 * Replaces Strategic Exit-to-Exit Traffic Condition & omits Traffic Heatmap,
 * incorporating live TD speed detectors (irnAvgSpeed-all.xml), CI = SpeedLimit / Speed,
 * calculated Segment Transit, historic baseline comparisons, time-frame variations,
 * and FGDB Speed Limit, Length, Elevation, Direction, Junctions, Lanes & Restrictions.
 */
export default function IndividualRoadDetailPanel({
  road,
  timeMode = 'Real-time',
  colorAssistMode,
  onSelectIrnRouteId,
  onToast,
}) {
  const [trendTab, setTrendTab] = useState('speed'); // 'speed' | 'congestion' | 'transit'

  if (!road) {
    return (
      <section className="widget-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-tertiary)' }}>
        Loading Hong Kong IRN road geometry &amp; attributes...
      </section>
    );
  }

  const tf = applyTimeFrameMetrics({
    speed: road.avgSpeed,
    historicSpeed: road.historicAvgSpeed,
    speedLimit: road.speedLimit,
    lengthM: road.lengthM,
    timeMode,
    seedKey: road.routeId,
  });

  const isLiveNow = Boolean(road.isLiveSpeed) && tf.timeMode === 'realtime';
  const isHistMode = tf.timeMode === 'typical';
  const levelHex = getTrafficColor(tf.level, colorAssistMode);
  const speedPctOfLimit = Math.min(110, Math.round((tf.speed / Math.max(10, road.speedLimit)) * 100));

  const elevText =
    road.elevation > 0
      ? `Flyover / Elevated (Level +${road.elevation})`
      : road.elevation < 0
      ? `Tunnel / Underground (Level ${road.elevation})`
      : 'Ground Level (0)';
  const dirText = road.travelDirection === 3 ? 'One-Way (Digitized Direction)' : 'Two-Way Carriageway';

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ ...road, activeTimeFrame: tf }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `irn_route_${road.routeId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.(`Exported IRN ROUTE_ID ${road.routeId} profile JSON.`);
  };

  return (
    <>
      {/* 1. Altered Traffic Condition Widget (Tailored for Individual Road — Live Speed, CI = Limit/Speed & Segment Transit) */}
      <section className="widget-card" id="irn-individual-traffic-condition">
        <div className="widget-header">
          <div className="widget-title-group" style={{ flexWrap: 'wrap' }}>
            <h3 className="widget-title">Individual Road Traffic Condition</h3>
            <span className="iw-count-pill">ROUTE_ID {road.routeId}</span>
            <span
              id="irn-live-source-badge"
              className="mono"
              style={{
                fontSize: '9.5px',
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: '4px',
                background: isLiveNow
                  ? 'rgba(32, 169, 116, 0.22)'
                  : isHistMode
                  ? 'rgba(147, 129, 247, 0.20)'
                  : 'rgba(242, 169, 59, 0.18)',
                color: isLiveNow ? '#43c78f' : isHistMode ? '#b1a3ff' : '#f7bc2d',
                border: isLiveNow
                  ? '1px solid rgba(67, 199, 143, 0.35)'
                  : isHistMode
                  ? '1px solid rgba(177, 163, 255, 0.35)'
                  : '1px solid rgba(247, 188, 45, 0.32)',
              }}
            >
              {isLiveNow
                ? `LIVE TD DETECTOR${road.speedUpdatedAt ? ` · ${road.speedUpdatedAt.slice(11, 16)} HKT` : ''}`
                : isHistMode
                ? 'HISTORIC AVG BASELINE'
                : road.isLiveSpeed
                ? `${tf.timeModeLabel.toUpperCase()} (TD DERIVED)`
                : 'DUMMY BASELINE (NO DETECTOR)'}
            </span>
          </div>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '2px 9px',
              borderRadius: '999px',
              background: `${levelHex}26`,
              color: levelHex,
              border: `1px solid ${levelHex}66`,
              textTransform: 'capitalize',
              flexShrink: 0,
            }}
          >
            {tf.level === 'light' ? 'Basically Free-flow' : tf.level}
          </span>
        </div>

        {/* 3 Dynamic Segment KPIs (Speed, CI = SpeedLimit/Speed, Segment Transit) with % vs Historic Baseline */}
        <div className="iw-kpi-grid">
          <div className="iw-kpi-card" id="irn-kpi-speed" style={{ background: 'var(--bg-subcard)' }}>
            <div className="iw-kpi-head">
              <span>{isLiveNow ? 'Live Speed' : tf.timeModeLabel}</span>
              <Gauge size={13} color={levelHex} />
            </div>
            <div className="iw-kpi-val-row">
              <span className="iw-kpi-val mono">{tf.speed.toFixed(1)}</span>
              <span className="iw-kpi-unit">km/h</span>
            </div>
            <div className="iw-kpi-meta">
              <span
                className="mono"
                style={{
                  color: isHistMode
                    ? 'var(--text-tertiary)'
                    : tf.speedDeltaPct >= 0
                    ? '#43c78f'
                    : '#ef6572',
                  fontWeight: 600,
                }}
              >
                {isHistMode
                  ? 'Historic avg baseline'
                  : `${tf.speedDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(tf.speedDeltaPct).toFixed(1)}% vs hist (${tf.historicSpeed})`}
              </span>
            </div>
          </div>

          <div className="iw-kpi-card" id="irn-kpi-ci" style={{ background: 'var(--bg-subcard)' }}>
            <div className="iw-kpi-head">
              <span>Congestion Index</span>
            </div>
            <div className="iw-kpi-val-row">
              <span className="iw-kpi-val mono" style={{ color: levelHex }}>
                {tf.congestionIndex.toFixed(2)}
              </span>
              <span className="iw-kpi-unit" style={{ fontSize: '10px' }}>
                ({road.speedLimit}/{tf.speed.toFixed(0)})
              </span>
            </div>
            <div className="iw-kpi-meta">
              <span
                className="mono"
                style={{
                  color: isHistMode
                    ? 'var(--text-tertiary)'
                    : tf.ciDeltaPct <= 0
                    ? '#43c78f'
                    : '#ef6572',
                  fontWeight: 600,
                }}
              >
                {isHistMode
                  ? 'Limit / Historic Speed'
                  : `${tf.ciDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(tf.ciDeltaPct).toFixed(1)}% vs hist (${tf.historicCI.toFixed(2)})`}
              </span>
            </div>
          </div>

          <div className="iw-kpi-card" id="irn-kpi-transit" style={{ background: 'var(--bg-subcard)' }}>
            <div className="iw-kpi-head">
              <span>Segment Transit</span>
            </div>
            <div className="iw-kpi-val-row">
              <span className="iw-kpi-val mono">
                {tf.transitSec >= 60 ? `${(tf.transitSec / 60).toFixed(1)}` : tf.transitSec}
              </span>
              <span className="iw-kpi-unit">{tf.transitSec >= 60 ? 'min' : 'sec'}</span>
            </div>
            <div className="iw-kpi-meta">
              <span
                className="mono"
                style={{
                  color: isHistMode
                    ? 'var(--text-tertiary)'
                    : tf.jtDeltaPct <= 0
                    ? '#43c78f'
                    : '#f7bc2d',
                  fontWeight: 600,
                }}
              >
                {isHistMode
                  ? `Free-flow ${formatTransitDuration(tf.freeFlowSec)}`
                  : `${tf.jtDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(tf.jtDeltaPct).toFixed(1)}% vs hist (${formatTransitDuration(tf.historicTransitSec)})`}
              </span>
            </div>
          </div>
        </div>

        {/* Speed vs Posted Speed Limit Utilization Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginTop: '2px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', flexWrap: 'wrap', gap: '4px' }}>
            <span style={{ color: 'var(--text-secondary)' }}>
              {tf.timeModeLabel} Speed vs. IRN Speed Limit ({speedPctOfLimit}%)
            </span>
            <span className="mono" style={{ fontWeight: 600 }}>
              {tf.speed.toFixed(1)} / {road.speedLimit} km/h · +{tf.delaySec}s vs free-flow
            </span>
          </div>
          <div className="pt-bar-track" style={{ height: '8px' }}>
            <div className="pt-bar-fill" style={{ width: `${Math.min(100, speedPctOfLimit)}%`, background: levelHex }} />
          </div>
        </div>
      </section>

      {/* 2. IRN Road Geometry & Specification Card (from CENTERLINE + SPEED_LIMIT) */}
      <section className="widget-card" id="irn-road-attributes">
        <div className="widget-header">
          <div className="widget-title-group">
            <Ruler size={15} color="var(--text-accent)" />
            <h3 className="widget-title">IRN Road Network Attributes (FGDB)</h3>
          </div>
          <button
            type="button"
            className="btn-pill-outline"
            style={{ height: '26px', padding: '0 9px', fontSize: '11px' }}
            onClick={handleExportJson}
          >
            <Download size={11} /> JSON
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <div style={{ background: 'var(--bg-subcard)', padding: '9px 11px', borderRadius: '8px' }}>
            <div className="incident-meta-k">Speed Limit (SPEED_LIMIT)</div>
            <div className="mono" style={{ fontSize: '15px', fontWeight: 700, color: '#38bdf8', marginTop: '2px' }}>
              {road.speedLimit} km/h
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
              {road.speedExplicit ? 'Explicitly signed in FGDB' : 'Default HK urban statutory limit'}
            </div>
          </div>

          <div style={{ background: 'var(--bg-subcard)', padding: '9px 11px', borderRadius: '8px' }}>
            <div className="incident-meta-k">Road Length (SHAPE_Length)</div>
            <div className="mono" style={{ fontSize: '15px', fontWeight: 700, marginTop: '2px' }}>
              {road.lengthM.toLocaleString()} m{' '}
              <span style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text-secondary)' }}>
                ({(road.lengthM / 1000).toFixed(2)} km)
              </span>
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
              Full street: {(road.streetTotalLenM / 1000).toFixed(2)} km ({road.streetSegCount} segs)
            </div>
          </div>

          <div style={{ background: 'var(--bg-subcard)', padding: '9px 11px', borderRadius: '8px' }}>
            <div className="incident-meta-k" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Compass size={11} /> Travel Direction &amp; Elevation
            </div>
            <div style={{ fontSize: '12px', fontWeight: 600, marginTop: '3px' }}>{dirText}</div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>{elevText}</div>
          </div>

          <div style={{ background: 'var(--bg-subcard)', padding: '9px 11px', borderRadius: '8px' }}>
            <div className="incident-meta-k">IRN Identifiers &amp; Feed</div>
            <div className="mono" style={{ fontSize: '12px', fontWeight: 600, marginTop: '3px' }}>
              ROUTE_ID: {road.routeId}
            </div>
            <div className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
              ST_CODE: {road.stCode || 'N/A'} {road.routeNum ? `· Route ${road.routeNum}` : ''}
              {road.exitNum ? ` · Exit ${road.exitNum}` : ''}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Correlated IRN Junctions, Restrictions & Features Card */}
      <section className="widget-card" id="irn-correlated-features">
        <div className="widget-header">
          <div className="widget-title-group">
            <ShieldAlert size={15} color="#f7bc2d" />
            <h3 className="widget-title">Correlated Junctions, Lanes &amp; Restrictions</h3>
          </div>
        </div>

        {/* Quantitative Feature Badges */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
          {[
            { label: 'Intersections', val: road.intersections, sub: `${road.signalizedJunctions} signalized` },
            { label: 'Zebra / Y-Box', val: (road.trafficFeatures?.zebra || 0) + (road.trafficFeatures?.yellowBox || 0), sub: `${road.trafficFeatures?.yellowBox || 0} yellow box` },
            { label: 'NSR Zones', val: road.nsrCount || 0, sub: 'No-stopping' },
            { label: 'Restrictions', val: (road.prohibitions?.length || 0) + (road.vehicleRestrictions?.length || 0), sub: `${road.busOnlyLanes?.length || 0} bus lanes` },
          ].map((b) => (
            <div
              key={b.label}
              style={{
                background: 'var(--bg-subcard)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '7px 8px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>{b.label}</div>
              <div className="mono" style={{ fontSize: '16px', fontWeight: 700, marginTop: '2px' }}>
                {b.val}
              </div>
              <div style={{ fontSize: '9.5px', color: 'var(--text-secondary)' }}>{b.sub}</div>
            </div>
          ))}
        </div>

        {/* Specific Correlated Details (Bus Lanes, Vehicle Restrictions, Intersecting Streets, Car Parks) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11.5px' }}>
          {road.connectedStreets?.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: 'var(--text-secondary)' }}>
              <GitBranch size={13} color="var(--text-accent)" style={{ marginTop: '2px', flexShrink: 0 }} />
              <span>
                <strong style={{ color: 'var(--text-primary)' }}>Connected Junctions:</strong> {road.connectedStreets.join(' · ')}
              </span>
            </div>
          )}

          {road.busOnlyLanes?.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: 'var(--text-secondary)' }}>
              <Bus size={13} color="#43c78f" style={{ marginTop: '2px', flexShrink: 0 }} />
              <span>
                <strong style={{ color: '#43c78f' }}>Bus-Only Lane Active:</strong>{' '}
                {road.busOnlyLanes.map((b) => `Time ${b.tz} (Days: ${b.days})`).join(' · ')}
              </span>
            </div>
          )}

          {road.vehicleRestrictions?.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: 'var(--text-secondary)' }}>
              <AlertTriangle size={13} color="#f7bc2d" style={{ marginTop: '2px', flexShrink: 0 }} />
              <span>
                <strong style={{ color: '#f7bc2d' }}>Vehicle Restrictions:</strong>{' '}
                {road.vehicleRestrictions
                  .map((v) =>
                    [
                      v.h && `Max Height ${v.h}m`,
                      v.w && `Max Width ${v.w}m`,
                      v.l && `Max Length ${v.l}m`,
                      v.wt && `Max Weight ${v.wt}t`,
                    ]
                      .filter(Boolean)
                      .join(', ')
                  )
                  .join(' · ')}
              </span>
            </div>
          )}

          {road.carParkAccess?.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: 'var(--text-secondary)' }}>
              <ParkingSquare size={13} color="#38bdf8" style={{ marginTop: '2px', flexShrink: 0 }} />
              <span>
                <strong style={{ color: 'var(--text-primary)' }}>Off-Street Car Park Access:</strong>{' '}
                {road.carParkAccess.map((p) => p.b).join(', ')}
              </span>
            </div>
          )}

          {road.prohibitions?.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: 'var(--text-secondary)' }}>
              <ShieldAlert size={13} color="#ef6572" style={{ marginTop: '2px', flexShrink: 0 }} />
              <span>
                <strong style={{ color: '#fa8b94' }}>Traffic Prohibitions ({road.prohibitions.length}):</strong>{' '}
                {road.prohibitions
                  .slice(0, 2)
                  .map((p) => [p.inc && `Prohibited: ${p.inc}`, p.exc && `Except: ${p.exc}`, p.pt && 'Part-time'].filter(Boolean).join(' '))
                  .join(' · ')}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 4. 24-Hour Road Profile with Historic Average Baseline (NO Traffic Heatmap for Individual Roads!) */}
      {road.trend24h && (
        <section className="widget-card" id="irn-24h-profile">
          <div className="widget-header">
            <div className="widget-title-group">
              <h3 className="widget-title">24-Hour Road Profile</h3>
            </div>
            <div className="iw-tabs">
              <button
                type="button"
                id="irn-profile-tab-speed"
                className={`iw-tab-btn ${trendTab === 'speed' ? 'active' : ''}`}
                onClick={() => setTrendTab('speed')}
              >
                Traffic Speed
              </button>
              <button
                type="button"
                id="irn-profile-tab-ci"
                className={`iw-tab-btn ${trendTab === 'congestion' ? 'active' : ''}`}
                onClick={() => setTrendTab('congestion')}
              >
                Congestion Index
              </button>
              <button
                type="button"
                id="irn-profile-tab-transit"
                className={`iw-tab-btn ${trendTab === 'transit' ? 'active' : ''}`}
                onClick={() => setTrendTab('transit')}
              >
                Segment Transit
              </button>
            </div>
          </div>
          <Individual24hChart
            trend={road.trend24h}
            speedLimit={road.speedLimit}
            lengthM={road.lengthM}
            metricTab={trendTab}
            tf={tf}
          />
        </section>
      )}

      {/* 5. Adjacent Segments Along Same Street (ST_CODE Siblings) */}
      {road.siblings?.length > 0 && (
        <section className="widget-card">
          <div className="widget-header">
            <div className="widget-title-group">
              <h3 className="widget-title">Other Segments on {road.name}</h3>
              <span className="iw-count-pill">{road.siblings.length}</span>
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Click to inspect ROUTE_ID</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '190px', overflowY: 'auto' }}>
            {road.siblings.map((sib) => {
              const sibTf = applyTimeFrameMetrics({
                speed: sib.avgSpeed,
                historicSpeed: sib.historicAvgSpeed,
                speedLimit: sib.speedLimit,
                lengthM: sib.lengthM,
                timeMode,
                seedKey: sib.routeId,
              });
              return (
                <button
                  key={sib.routeId}
                  type="button"
                  className="iw-road-rank-row"
                  onClick={() => onSelectIrnRouteId?.(sib.routeId)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: getTrafficColor(sibTf.level, colorAssistMode),
                      }}
                    />
                    <span className="mono" style={{ fontSize: '12px', fontWeight: 700 }}>
                      ROUTE_ID {sib.routeId}
                    </span>
                    {sib.isLiveSpeed && (
                      <span
                        className="mono"
                        style={{
                          fontSize: '8.5px',
                          fontWeight: 700,
                          padding: '1px 4px',
                          borderRadius: '3px',
                          background: 'rgba(32, 169, 116, 0.22)',
                          color: '#43c78f',
                        }}
                      >
                        LIVE
                      </span>
                    )}
                    <span className="mono" style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                      {sib.lengthM}m · CI {sibTf.congestionIndex.toFixed(2)}
                    </span>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span className="mono" style={{ fontSize: '12px', fontWeight: 600 }}>
                      {sibTf.speed.toFixed(1)} km/h
                    </span>
                    <ChevronRight size={13} color="var(--text-tertiary)" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
