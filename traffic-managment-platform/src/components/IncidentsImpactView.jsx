import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  AlertTriangle,
  ArrowLeft,
  Clock,
  TrendingDown,
  TrendingUp,
  ChevronRight,
  LayoutGrid,
  List,
  Bus,
  Droplets,
  MapPin,
  RefreshCw,
  ExternalLink,
  Camera,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  INCIDENT_TYPES,
  INCIDENT_DATE_PRESETS,
  IMPACT_DISTRIBUTION_DATA,
  INCIDENT_RECOVERY_BY_TYPE,
  INCIDENT_DISTRICT_STATS,
  INCIDENT_MAP_CLUSTERS,
  INCIDENT_NEWS_LIST,
} from '../data/incidentWeatherData';

// SVG Distribution Area/Line Chart with interactive dark tooltip (4.1)
function ImpactDistributionChart({ seriesKey, scaleFactor }) {
  const [hoverIdx, setHoverIdx] = useState(1);
  const series = IMPACT_DISTRIBUTION_DATA[seriesKey] || IMPACT_DISTRIBUTION_DATA.recovery;
  const buckets = series.buckets.map((b) => ({
    ...b,
    scaledCases: Math.max(1, Math.round(b.cases * scaleFactor)),
  }));

  const width = 330;
  const height = 166;
  const padL = 30;
  const padR = 14;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const yMax = Math.max(25, Math.ceil((Math.max(...buckets.map((b) => b.scaledCases)) * 1.2) / 5) * 5);

  const getX = (i) => padL + (i / (buckets.length - 1)) * plotW;
  const getY = (v) => padT + plotH - (v / yMax) * plotH;

  const linePath = buckets
    .map((b, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(b.scaledCases).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${getX(buckets.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;

  const yTicks = [0, Math.round(yMax * 0.33), Math.round(yMax * 0.66), yMax];
  const active = hoverIdx !== null ? buckets[hoverIdx] : null;
  const activeX = hoverIdx !== null ? getX(hoverIdx) : 0;
  const activeY = hoverIdx !== null ? getY(active.scaledCases) : 0;

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}>
        <defs>
          <linearGradient id="iwDistGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#36aec2" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#36aec2" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {yTicks.map((tk) => {
          const y = getY(tk);
          return (
            <g key={tk}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeWidth="0.8" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="var(--text-tertiary)" fontSize="9" fontFamily="Roboto Mono, monospace">
                {tk}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#iwDistGrad)" />
        <path d={linePath} fill="none" stroke="#36aec2" strokeWidth="2.1" />

        {buckets.map((b, i) => {
          const cx = getX(i);
          const cy = getY(b.scaledCases);
          const isHot = hoverIdx === i;
          return (
            <g key={b.range} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(i)}>
              <line
                x1={cx}
                y1={padT}
                x2={cx}
                y2={padT + plotH}
                stroke={isHot ? 'rgba(54, 174, 194, 0.45)' : 'transparent'}
                strokeDasharray="3 3"
              />
              <circle
                cx={cx}
                cy={cy}
                r={isHot ? 4.8 : 3.2}
                fill={isHot ? '#36aec2' : 'var(--bg-card)'}
                stroke="#36aec2"
                strokeWidth="2"
              />
              <rect x={cx - 22} y={padT} width={44} height={plotH} fill="transparent" />
              <text
                x={cx}
                y={padT + plotH + 14}
                textAnchor="middle"
                fill={isHot ? 'var(--text-primary)' : 'var(--text-tertiary)'}
                fontSize="8.5"
                fontFamily="Roboto Mono, monospace"
              >
                {b.range}
              </text>
            </g>
          );
        })}

        <text x={padL + plotW / 2} y={height - 3} textAnchor="middle" fill="var(--text-muted)" fontSize="8.5">
          {series.xLabel}
        </text>
      </svg>

      {active && (
        <div
          style={{
            position: 'absolute',
            left: `${Math.min(62, Math.max(6, (activeX / width) * 100 - 14))}%`,
            top: `${Math.max(4, (activeY / height) * 100 - 34)}%`,
            background: 'var(--bg-tooltip)',
            border: '1px solid var(--border-default)',
            borderRadius: '8px',
            padding: '6px 9px',
            fontSize: '11px',
            color: '#f4f8fa',
            boxShadow: 'var(--shadow-float)',
            pointerEvents: 'none',
            zIndex: 5,
            minWidth: '132px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ color: '#aebcc3' }}>Incident:</span>
            <strong className="mono">{active.scaledCases} cases</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '2px' }}>
            <span style={{ color: '#aebcc3' }}>{series.metricLabel}:</span>
            <strong className="mono" style={{ color: '#36aec2' }}>
              {active.range} {series.unit}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
}

// Dual-Axis Incident Impact Chart (Actual vs Baseline + Rainfall Area + Orange Incident Window)
function IncidentImpactTimeChart({ incident, metricTab, segmentOffset }) {
  const [hoverIdx, setHoverIdx] = useState(4);
  const ts = incident.timeSeries;
  const actualRaw =
    metricTab === 'speed' ? ts.speedActual : metricTab === 'jt' ? ts.jtActual : ts.congestionActual;
  const baseRaw =
    metricTab === 'speed' ? ts.speedBaseline : metricTab === 'jt' ? ts.jtBaseline : ts.congestionBaseline;

  const actual = actualRaw.map((v) => {
    const adj = metricTab === 'speed' ? Math.max(8, v - segmentOffset * 0.45) : Math.max(0.4, v + segmentOffset * 0.05);
    return Number(adj.toFixed(1));
  });
  const baseline = baseRaw;
  const rainfall = ts.rainfall;

  const width = 520;
  const height = 186;
  const padL = 34;
  const padR = 36;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const yMax =
    metricTab === 'speed'
      ? Math.ceil(Math.max(...actual, ...baseline, 50) / 10) * 10
      : metricTab === 'jt'
      ? Math.ceil(Math.max(...actual, ...baseline, 4) * 1.2)
      : 10;
  const rainMax = Math.max(20, Math.ceil(Math.max(...rainfall) / 10) * 10);

  const n = ts.labels.length;
  const getX = (i) => padL + (i / (n - 1)) * plotW;
  const getY = (v) => padT + plotH - (Math.min(yMax, Math.max(0, v)) / yMax) * plotH;
  const getRainY = (r) => padT + plotH - (Math.min(rainMax, Math.max(0, r)) / rainMax) * plotH * 0.65;

  const makePath = (arr) => arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');
  const rainPath =
    rainfall.map((r, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getRainY(r).toFixed(1)}`).join(' ') +
    ` L ${getX(n - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;

  const [winStart, winEnd] = ts.incidentWindow;
  const winX1 = getX(winStart);
  const winX2 = getX(winEnd);
  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax].map((v) => Number(v.toFixed(1)));
  const unit = metricTab === 'speed' ? 'km/h' : metricTab === 'jt' ? 'min/km' : 'idx';

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <defs>
          <linearGradient id="iwRainArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.03" />
          </linearGradient>
        </defs>

        {/* Orange Incident Window Highlight (Figma V1.5) */}
        <rect
          x={winX1}
          y={padT}
          width={Math.max(12, winX2 - winX1)}
          height={plotH}
          fill="rgba(242, 169, 59, 0.16)"
          stroke="rgba(242, 169, 59, 0.55)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <text x={winX1 + 4} y={padT + 10} fill="#f7bc2d" fontSize="8.5" fontWeight="600">
          Incident Window ({ts.labels[winStart]}–{ts.labels[winEnd]})
        </text>

        {/* Y-axis gridlines */}
        {yTicks.map((tk) => {
          const y = getY(tk);
          return (
            <g key={tk}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeWidth="0.7" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
                {tk}
              </text>
            </g>
          );
        })}

        {/* Right Y-axis rainfall labels */}
        {[0, Math.round(rainMax / 2), rainMax].map((r) => (
          <text
            key={r}
            x={padL + plotW + 5}
            y={getRainY(r) + 3}
            textAnchor="start"
            fill="#38bdf8"
            fontSize="8"
            fontFamily="Roboto Mono, monospace"
          >
            {r}mm
          </text>
        ))}

        {/* Rainfall area */}
        <path d={rainPath} fill="url(#iwRainArea)" />

        {/* Baseline dashed purple */}
        <path d={makePath(baseline)} fill="none" stroke="#9381f7" strokeWidth="1.6" strokeDasharray="4 3" />

        {/* Actual solid teal */}
        <path d={makePath(actual)} fill="none" stroke="#36aec2" strokeWidth="2.2" />

        {/* Hover points & hit zones */}
        {ts.labels.map((lbl, i) => {
          const x = getX(i);
          const isHot = hoverIdx === i;
          return (
            <g key={lbl} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(i)}>
              {isHot && (
                <>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--border-strong)" strokeDasharray="2 2" />
                  <circle cx={x} cy={getY(actual[i])} r="4" fill="#36aec2" stroke="#ffffff" strokeWidth="1.5" />
                  <circle cx={x} cy={getY(baseline[i])} r="3.5" fill="#9381f7" stroke="#ffffff" strokeWidth="1.2" />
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

      {/* Legend + Live Hover Readout */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
          fontSize: '11px',
          marginTop: '4px',
          color: 'var(--text-secondary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: 12, height: 2.5, background: '#36aec2', borderRadius: 2 }} /> Actual
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: 12, height: 0, borderTop: '2px dashed #9381f7' }} /> Baseline
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: 10, height: 8, background: 'rgba(56, 189, 248, 0.35)', borderRadius: 2 }} /> Rainfall (mm/h)
          </span>
        </div>
        {hoverIdx !== null && (
          <div className="mono" style={{ fontSize: '11px', color: 'var(--text-primary)' }}>
            {ts.labels[hoverIdx]} · Actual <strong style={{ color: '#36aec2' }}>{actual[hoverIdx]} {unit}</strong> · Base{' '}
            <strong style={{ color: '#9381f7' }}>{baseline[hoverIdx]}</strong> · Rain{' '}
            <strong style={{ color: '#38bdf8' }}>{rainfall[hoverIdx]} mm/h</strong>
          </div>
        )}
      </div>
    </div>
  );
}

const ALL_PRESETS = [
  { id: 'realtime', label: 'Real-time (Live)', isRealtime: true },
  ...INCIDENT_DATE_PRESETS,
];

export default function IncidentsImpactView({
  language,
  effectiveTheme,
  liveIncidents = [],
  stnMeta = null,
  onRefreshStn,
  onOpenRoadDetail,
  initialIncidentId = null,
  onClearInitialIncident,
  onToast,
}) {
  const [selectedType, setSelectedType] = useState('All incident types');
  const [datePresetId, setDatePresetId] = useState('realtime');
  const [searchText, setSearchText] = useState('');
  const [distTab, setDistTab] = useState('recovery');
  const [recoveryMode, setRecoveryMode] = useState('recovery'); // 'recovery' | 'speed'
  const [districtView, setDistrictView] = useState('treemap'); // 'treemap' | 'list'
  const [districtFilter, setDistrictFilter] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);

  // Drill-down state
  const [activeIncidentId, setActiveIncidentId] = useState(initialIncidentId);
  const [activeSegmentIdx, setActiveSegmentIdx] = useState(0);
  const [impactMetricTab, setImpactMetricTab] = useState('congestion');
  const [ptTab, setPtTab] = useState('bus');
  const [checkedPtRoutes, setCheckedPtRoutes] = useState({});
  const [flyTarget, setFlyTarget] = useState(null);
  const [nearbyMapCameras, setNearbyMapCameras] = useState([]);
  const [selectedCamKey, setSelectedCamKey] = useState(null);
  const [snapTick, setSnapTick] = useState(() => Date.now());

  const isRealtime = datePresetId === 'realtime';
  const activeSourceList = isRealtime
    ? liveIncidents.length > 0
      ? liveIncidents
      : INCIDENT_NEWS_LIST
    : INCIDENT_NEWS_LIST;

  useEffect(() => {
    if (initialIncidentId) {
      // Automatically switch preset if the requested incident lives in live vs historical list
      if (liveIncidents.some((i) => i.id === initialIncidentId)) {
        setDatePresetId('realtime');
      }
      setActiveIncidentId(initialIncidentId);
      setActiveSegmentIdx(0);
    }
  }, [initialIncidentId, liveIncidents]);

  const datePreset = INCIDENT_DATE_PRESETS.find((d) => d.id === datePresetId) || INCIDENT_DATE_PRESETS[1];

  const activeIncident = useMemo(() => {
    if (!activeIncidentId) return null;
    return (
      liveIncidents.find((i) => i.id === activeIncidentId) ||
      INCIDENT_NEWS_LIST.find((i) => i.id === activeIncidentId) ||
      null
    );
  }, [activeIncidentId, liveIncidents]);

  // Fetch nearby live FGDB Traffic Snapshot cameras whenever an incident is inspected in 4.1
  useEffect(() => {
    if (!activeIncident) {
      setNearbyMapCameras([]);
      setSelectedCamKey(null);
      return;
    }
    setSelectedCamKey(null);
    setSnapTick(Date.now());
    const presetCams = activeIncident.nearbyCameras || [];
    if (presetCams.length > 0) {
      setNearbyMapCameras(presetCams);
    }
    let cancelled = false;
    fetch(
      `/api/cctv/cameras?lat=${activeIncident.lat}&lng=${activeIncident.lng}&road=${encodeURIComponent(
        activeIncident.roadName || ''
      )}&limit=10`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.cameras?.length) {
          const merged = new Map();
          presetCams.forEach((c) => merged.set(c.key, c));
          data.cameras.forEach((c) => {
            if (!merged.has(c.key)) merged.set(c.key, c);
          });
          setNearbyMapCameras(Array.from(merged.values()));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeIncident?.id]);

  const activeCam = useMemo(() => {
    if (!nearbyMapCameras.length) return null;
    return nearbyMapCameras.find((c) => c.key === selectedCamKey) || nearbyMapCameras[0];
  }, [nearbyMapCameras, selectedCamKey]);

  // Dynamic incident category options (real-time categories + standard categories)
  const availableTypes = useMemo(() => {
    const set = new Set(['All incident types']);
    if (isRealtime) {
      activeSourceList.forEach((inc) => set.add(inc.category || inc.type));
    }
    INCIDENT_TYPES.forEach((t) => set.add(t));
    return Array.from(set);
  }, [isRealtime, activeSourceList]);

  const filteredIncidents = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return activeSourceList.filter((inc) => {
      const cat = inc.category || inc.type || '';
      if (selectedType !== 'All incident types' && cat !== selectedType && inc.type !== selectedType) return false;
      if (districtFilter && inc.district !== districtFilter) return false;
      if (
        q &&
        !(inc.code || inc.incidentNumber || '').toLowerCase().includes(q) &&
        !(inc.incidentId || '').toLowerCase().includes(q) &&
        !(inc.roadName || '').toLowerCase().includes(q) &&
        !(inc.location || '').toLowerCase().includes(q) &&
        !(inc.district || '').toLowerCase().includes(q) &&
        !cat.toLowerCase().includes(q) &&
        !(inc.affectedSegments || []).some((s) => String(s.routeId || s.id).includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [activeSourceList, selectedType, districtFilter, searchText]);

  // Live KPI metrics when in Real-time mode
  const liveKpis = useMemo(() => {
    const activeOnly = activeSourceList.filter((i) => i.ongoing !== false);
    const avgOngoing =
      activeOnly.length > 0
        ? Math.round(activeOnly.reduce((acc, i) => acc + (i.ongoingMinutes || i.recoveryMin || 30), 0) / activeOnly.length)
        : 0;
    const avgSpdDrop =
      activeSourceList.length > 0
        ? (
            activeSourceList.reduce((acc, i) => acc + Number(i.impactKpis?.maxSpeedDrop || 12), 0) /
            activeSourceList.length
          ).toFixed(1)
        : '0.0';
    const avgJt =
      activeSourceList.length > 0
        ? (
            activeSourceList.reduce((acc, i) => acc + Number(i.impactKpis?.jtChange || 0.8), 0) /
            activeSourceList.length
          ).toFixed(1)
        : '0.0';
    const sevHi = activeSourceList.filter((i) => i.severity === 'Severe' || i.severity === 'High').length;
    return {
      activeCount: activeOnly.length,
      sevHi,
      avgOngoing: String(avgOngoing),
      avgSpdDrop,
      avgJt,
    };
  }, [activeSourceList]);

  const openIncidentDetail = (inc) => {
    setActiveIncidentId(inc.id);
    setActiveSegmentIdx(0);
    setImpactMetricTab('congestion');
    setPtTab('bus');
    // Pre-check top affected bus routes for operator dispatch visibility
    const initialChecked = {};
    (inc.affectedPt?.bus || []).slice(0, 3).forEach((b) => {
      initialChecked[b.route] = true;
    });
    setCheckedPtRoutes(initialChecked);
    setFlyTarget({ lat: inc.lat, lng: inc.lng, zoom: 14.5, ts: Date.now() });
  };

  const exitDetail = () => {
    setActiveIncidentId(null);
    onClearInitialIncident?.();
    setFlyTarget({ lat: 22.318, lng: 114.172, zoom: 12, ts: Date.now() });
  };

  const getSevHex = (sev) => {
    if (sev === 'Severe') return '#b90e1f';
    if (sev === 'High') return '#d94f5c';
    if (sev === 'Medium') return '#f2a93b';
    return '#36aec2';
  };

  // Render Leaflet map layers for Overview or Drill-Down
  const renderMapLayers = (L, group) => {
    if (activeIncident) {
      const sevHex = getSevHex(activeIncident.severity);
      const segs = activeIncident.affectedSegments || [];
      const hasGeoSegs = segs.some((s) => Array.isArray(s.coords) && s.coords.length >= 2);

      if (hasGeoSegs) {
        // Draw each real FGDB ROUTE_ID segment separately; highlight active selected ROUTE_ID!
        segs.forEach((seg, idx) => {
          if (!Array.isArray(seg.coords) || seg.coords.length < 2) return;
          const isFocus = idx === activeSegmentIdx;
          L.polyline(seg.coords, {
            color: isFocus ? '#36aec2' : sevHex,
            weight: isFocus ? 14 : 9,
            opacity: isFocus ? 0.45 : 0.25,
            lineCap: 'round',
          }).addTo(group);
          L.polyline(seg.coords, {
            color: isFocus ? '#ff504c' : sevHex,
            weight: isFocus ? 6 : 4,
            opacity: isFocus ? 1 : 0.8,
            lineCap: 'round',
          })
            .bindTooltip(
              `<strong>${seg.roadName}</strong> · ROUTE_ID ${seg.routeId}<br/>Len: ${seg.lengthM || '-'}m · Limit: ${seg.speedLimit || 50} km/h · Drop: -${seg.speedDrop} km/h`,
              { sticky: true }
            )
            .on('click', () => setActiveSegmentIdx(idx))
            .addTo(group);
        });
      } else if (activeIncident.corridorCoords?.length) {
        L.polyline(activeIncident.corridorCoords, {
          color: sevHex,
          weight: 9,
          opacity: 0.35,
        }).addTo(group);
        L.polyline(activeIncident.corridorCoords, {
          color: sevHex,
          weight: 4.5,
          opacity: 0.96,
        })
          .bindTooltip(`${activeIncident.roadName} · ${activeIncident.code}`, { sticky: true })
          .addTo(group);
      }

      // Render clickable live FGDB Traffic Snapshot cameras around this incident
      nearbyMapCameras.forEach((cam) => {
        const isSelCam = activeCam?.key === cam.key;
        const size = isSelCam ? 28 : 23;
        const camIcon = L.divIcon({
          className: 'tdas-cctv-marker',
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${
            isSelCam ? '#0A819B' : 'rgba(24,36,42,0.92)'
          };border:${isSelCam ? 2.5 : 1.6}px solid ${
            isSelCam ? '#26D6B3' : '#F7BC2D'
          };display:flex;align-items:center;justify-content:center;color:#ffffff;box-shadow:${
            isSelCam ? '0 0 0 4px rgba(38,214,179,0.35)' : '0 2px 6px rgba(0,0,0,0.4)'
          };"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/></svg></div>`,
        });
        L.marker([cam.lat, cam.lng], { icon: camIcon, zIndexOffset: isSelCam ? 700 : 300 })
          .bindTooltip(
            `<strong>${cam.key}</strong> (${cam.distanceM < 1000 ? `${cam.distanceM}m` : `${(cam.distanceM / 1000).toFixed(1)}km`})<br/>${cam.description}<br/>Click to view live snapshot`,
            { direction: 'top' }
          )
          .on('click', () => {
            setSelectedCamKey(cam.key);
            setSnapTick(Date.now());
          })
          .addTo(group);
      });

      const warnIcon = L.divIcon({
        className: 'iw-warn-triangle',
        html: `<svg width="28" height="28" viewBox="0 0 28 28"><path d="M14 3 L26 24 L2 24 Z" fill="${sevHex}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><text x="14" y="21" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800">!</text></svg>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([activeIncident.lat, activeIncident.lng], { icon: warnIcon, zIndexOffset: 900 })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45"><strong>${activeIncident.code} · ${activeIncident.category || activeIncident.type}</strong><br/>${activeIncident.location || activeIncident.roadName}<br/>Severity: <strong>${activeIncident.severity}</strong> · ${activeIncident.ongoingText || activeIncident.status}</div>`
        )
        .addTo(group);
      return;
    }

    // Overview: Historical cluster bubbles ONLY for Yesterday / Last 7 / Last 30 days
    if (!isRealtime) {
      INCIDENT_MAP_CLUSTERS.forEach((cl) => {
        const scaled = Math.max(2, Math.round(cl.count * datePreset.scaleFactor));
        const size = cl.count > 40 ? 44 : cl.count > 18 ? 36 : 31;
        const icon = L.divIcon({
          className: 'iw-cluster-pin',
          html: `<span>${scaled}</span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });
        L.marker([cl.lat, cl.lng], { icon })
          .bindTooltip(`${cl.label}: ${scaled} incidents`, { direction: 'top' })
          .on('click', () => {
            setFlyTarget({ lat: cl.lat, lng: cl.lng, zoom: 13, ts: Date.now() });
          })
          .addTo(group);
      });
    } else {
      // Real-time mode: draw affected ROUTE_ID corridor hints for every live incident
      filteredIncidents.forEach((inc) => {
        const sevHex = getSevHex(inc.severity);
        (inc.affectedSegments || []).forEach((seg) => {
          if (Array.isArray(seg.coords) && seg.coords.length >= 2) {
            L.polyline(seg.coords, {
              color: sevHex,
              weight: 5,
              opacity: 0.78,
              lineCap: 'round',
            })
              .bindTooltip(`${inc.code} · ${seg.roadName} (ROUTE_ID ${seg.routeId})`, { sticky: true })
              .on('click', () => openIncidentDetail(inc))
              .addTo(group);
          }
        });
      });
    }

    // Individual incident warning triangles
    filteredIncidents.forEach((inc) => {
      const fill = getSevHex(inc.severity);
      const warnIcon = L.divIcon({
        className: 'iw-warn-triangle',
        html: `<svg width="24" height="24" viewBox="0 0 24 24"><path d="M12 2.5 L22.5 21 L1.5 21 Z" fill="${fill}" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/><text x="12" y="18.2" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800">!</text></svg>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      L.marker([inc.lat, inc.lng], { icon: warnIcon })
        .bindTooltip(
          `${inc.code} · ${inc.location || inc.roadName} (${inc.category || inc.type} · ${inc.severity})`,
          { direction: 'top' }
        )
        .on('click', () => openIncidentDetail(inc))
        .addTo(group);
    });
  };

  // Treemap grid span layout (exact visual weighting for 10 HK districts without narrow truncation)
  const treemapSpans = [
    { col: 'span 3', row: 'span 2' }, // Yau Tsim Mong 20
    { col: 'span 3', row: 'span 2' }, // Yuen Long 19
    { col: 'span 3', row: 'span 1' }, // Kowloon City 17
    { col: 'span 3', row: 'span 1' }, // Central & Western 15
    { col: 'span 2', row: 'span 1' }, // Sha Tin 14
    { col: 'span 2', row: 'span 1' }, // Kwai Tsing 14
    { col: 'span 2', row: 'span 1' }, // Tuen Mun 14
    { col: 'span 2', row: 'span 1' }, // Kwun Tong 13
    { col: 'span 2', row: 'span 1' }, // Other Districts 12
    { col: 'span 2', row: 'span 1' }, // Tsuen Wan 9
  ];

  const activeSegment = activeIncident?.affectedSegments?.[activeSegmentIdx] || activeIncident?.affectedSegments?.[0];

  return (
    <div className="tp-page" id="page-incident-analysis">
      {/* Top Filter Toolbar */}
      <div className="iw-toolbar">
        <div className="iw-toolbar-group">
          {activeIncident ? (
            <button
              type="button"
              id="btn-back-incident-overview"
              className="btn-pill-outline"
              onClick={exitDetail}
              style={{ height: '32px' }}
            >
              <ArrowLeft size={14} />
              <span>Back to Incident Analysis</span>
            </button>
          ) : (
            <>
              <select
                id="incident-type-select"
                className="iw-select"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                aria-label="Filter by incident type"
              >
                {availableTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <div className="tp-time-pills">
                {ALL_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    id={`incident-preset-${preset.id}`}
                    className={`tp-pill ${datePresetId === preset.id ? 'active' : ''}`}
                    onClick={() => {
                      setDatePresetId(preset.id);
                      setSelectedType('All incident types');
                      setDistrictFilter(null);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {isRealtime && (
                <span
                  className="mono"
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '3px 7px',
                    borderRadius: '5px',
                    background: 'rgba(32, 169, 116, 0.2)',
                    color: '#43c78f',
                    border: '1px solid rgba(67, 199, 143, 0.35)',
                  }}
                >
                  LIVE TD XML
                </span>
              )}

              {districtFilter && (
                <button
                  type="button"
                  className="iw-selected-chip"
                  onClick={() => setDistrictFilter(null)}
                  title="Clear district filter"
                >
                  <span>District: {districtFilter}</span>
                  <span>×</span>
                </button>
              )}
            </>
          )}
        </div>

        <div className="iw-toolbar-group">
          {!activeIncident && (
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-tertiary)',
                }}
              />
              <input
                type="text"
                className="iw-search-input"
                placeholder="Search ID, road, ROUTE_ID, district..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
          )}
          {isRealtime && onRefreshStn && (
            <button
              type="button"
              id="btn-refresh-41-stn"
              className="btn-pill-outline"
              style={{ height: '30px', fontSize: '11.5px', padding: '0 10px' }}
              onClick={onRefreshStn}
            >
              <RefreshCw size={12} />
              <span>Refresh</span>
            </button>
          )}
          <span style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
            Showing <strong className="mono" style={{ color: 'var(--text-primary)' }}>{filteredIncidents.length}</strong>{' '}
            {isRealtime ? 'live' : 'historical'} incidents
          </span>
        </div>
      </div>

      {/* Main Split Body */}
      <div className="tp-split">
        <div className={`tp-left-half ${mapExpanded ? 'hidden' : ''}`}>
          {activeIncident ? (
            /* ================= 4.1 DRILL-DOWN: INCIDENT DETAIL & IMPACT ================= */
            <>
              <section className="iw-card" id="incident-detail-summary">
                <div className="iw-card-header">
                  <div className="iw-card-title" style={{ flexWrap: 'wrap' }}>
                    <AlertTriangle size={15} color={getSevHex(activeIncident.severity)} />
                    <span>{activeIncident.category || activeIncident.type}</span>
                    <span className={`tdas-tag ${String(activeIncident.severity || 'Medium').toLowerCase()}`}>
                      ▲ {activeIncident.severity}
                    </span>
                    <span className={`tdas-tag ${activeIncident.isNew || activeIncident.statusTag === 'New' ? 'new' : 'updated'}`}>
                      {activeIncident.statusTag || (activeIncident.isNew ? 'New' : 'Updated')}
                    </span>
                  </div>
                  <span className={activeIncident.ongoing ? 'iw-badge-ongoing' : 'iw-badge-cleared'}>
                    {activeIncident.ongoing ? '● ' : ''}
                    {activeIncident.ongoingText || activeIncident.status}
                  </span>
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {activeIncident.location || activeIncident.roadName}{' '}
                      <span style={{ fontWeight: 500, color: 'var(--text-secondary)', fontSize: '12.5px' }}>
                        | {activeIncident.bound}
                      </span>
                    </div>
                  </div>
                  <p
                    style={{
                      fontSize: '12px',
                      color: 'var(--text-secondary)',
                      lineHeight: '17.5px',
                      marginTop: '6px',
                      whiteSpace: 'pre-line',
                      maxHeight: '110px',
                      overflowY: 'auto',
                    }}
                  >
                    {activeIncident.description || activeIncident.summary}
                  </p>
                </div>

                {/* System-Generated Identifiers + Timing Grid */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '8px',
                    padding: '9px 10px',
                    borderRadius: '9px',
                    background: 'var(--bg-subcard)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>System Incident No.</div>
                    <div className="mono" style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-accent)', marginTop: '2px' }}>
                      {activeIncident.incidentNumber || activeIncident.code}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>System Incident ID</div>
                    <div className="mono" style={{ fontSize: '11px', fontWeight: 600, marginTop: '2px' }}>
                      {activeIncident.incidentId || activeIncident.id}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>First Reported (HKT)</div>
                    <div className="mono" style={{ fontSize: '11px', fontWeight: 600, marginTop: '2px' }}>
                      {activeIncident.startTime}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>Est. Recovery / Ongoing</div>
                    <div className="mono" style={{ fontSize: '12px', fontWeight: 700, color: '#f7bc2d', marginTop: '2px' }}>
                      {activeIncident.ongoing ? `${activeIncident.ongoingMinutes || activeIncident.recoveryMin}m` : `${activeIncident.recoveryMin}m`}
                    </div>
                  </div>
                </div>

                {/* Live Hong Kong Traffic Snapshot Viewer (Traffic_Camera_Locations.gdb) */}
                {(activeCam || activeIncident.cctvImage) && (
                  <div
                    id="incident-41-live-snapshot-card"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      padding: '9px',
                      borderRadius: '9px',
                      background: 'var(--bg-subcard)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '172px 1fr',
                        gap: '10px',
                        alignItems: 'center',
                      }}
                    >
                      <div className="incident-cctv-box" style={{ height: '98px', borderRadius: '7px', position: 'relative' }}>
                        <img
                          id="incident-41-snapshot-img"
                          src={
                            activeCam
                              ? `${activeCam.snapshotUrl || `/api/cctv/snapshot/${encodeURIComponent(activeCam.key)}`}?t=${snapTick}`
                              : activeIncident.cctvImage
                          }
                          alt={activeCam?.description || activeIncident.cctvTitle}
                        />
                        <div className="cctv-caption-overlay" style={{ fontSize: '9px', padding: '2px 5px' }}>
                          <span style={{ color: '#43c78f', fontWeight: 700 }}>
                            {activeCam ? `LIVE · ${activeCam.key}` : 'SNAPSHOT'}
                          </span>
                          {activeCam?.distanceM != null && (
                            <span className="mono">
                              {activeCam.distanceM < 1000
                                ? `${activeCam.distanceM}m`
                                : `${(activeCam.distanceM / 1000).toFixed(1)}km`}
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 600, minWidth: 0 }}>
                            <Camera size={13} color="var(--text-accent)" style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {activeCam?.description || activeIncident.cctvTitle}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSnapTick(Date.now())}
                            title="Refresh live traffic snapshot"
                            style={{ color: 'var(--text-accent)', flexShrink: 0 }}
                          >
                            <RefreshCw size={12} />
                          </button>
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          {activeIncident.lanesAffected || 'Monitoring corridor impact'}
                        </div>
                        <div className="mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                          Live TD Traffic Snapshot · Click a camera chip below or any camera pin on the map
                        </div>
                      </div>
                    </div>

                    {nearbyMapCameras.length > 1 && (
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                        {nearbyMapCameras.slice(0, 6).map((cam) => {
                          const isSel = activeCam?.key === cam.key;
                          return (
                            <button
                              key={cam.key}
                              type="button"
                              id={`inc41-cam-chip-${cam.key}`}
                              className={`iw-seg-chip ${isSel ? 'active' : ''}`}
                              style={{ fontSize: '10px', padding: '2px 8px' }}
                              onClick={() => {
                                setSelectedCamKey(cam.key);
                                setSnapTick(Date.now());
                                setFlyTarget({ lat: cam.lat, lng: cam.lng, zoom: 14.8, ts: Date.now() });
                              }}
                              title={cam.description}
                            >
                              {cam.key} · {cam.distanceM < 1000 ? `${cam.distanceM}m` : `${(cam.distanceM / 1000).toFixed(1)}km`}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Traffic Impact Card */}
              <section className="iw-card" id="incident-traffic-impact">
                <div className="iw-card-header">
                  <div className="iw-card-title">Traffic Impact</div>
                  <div className="iw-tabs">
                    {[
                      { id: 'congestion', label: 'Congestion Index' },
                      { id: 'speed', label: 'Traffic Speed' },
                      { id: 'jt', label: 'Journey Time' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        className={`iw-tab-btn ${impactMetricTab === tab.id ? 'active' : ''}`}
                        onClick={() => setImpactMetricTab(tab.id)}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                      Affected Road Segments — IRN FGDB <strong className="mono" style={{ color: 'var(--text-accent)' }}>ROUTE_ID</strong> ({activeIncident.affectedSegments.length})
                    </span>
                    {activeSegment?.routeId && onOpenRoadDetail && (
                      <button
                        type="button"
                        id="btn-inspect-affected-route-22"
                        className="news-link"
                        style={{ fontSize: '11px' }}
                        onClick={() => onOpenRoadDetail(`irn-${activeSegment.routeId}`, activeSegment.roadName)}
                      >
                        Inspect ROUTE_ID {activeSegment.routeId} in 2.2 <ExternalLink size={11} />
                      </button>
                    )}
                  </div>
                  <div className="iw-seg-chips">
                    {activeIncident.affectedSegments.map((seg, idx) => (
                      <button
                        key={seg.id}
                        type="button"
                        id={`incident-seg-chip-${seg.id}`}
                        className={`iw-seg-chip ${activeSegmentIdx === idx ? 'active' : ''}`}
                        onClick={() => {
                          setActiveSegmentIdx(idx);
                          if (Array.isArray(seg.centroid) && seg.centroid.length === 2) {
                            setFlyTarget({ lat: seg.centroid[0], lng: seg.centroid[1], zoom: 15, ts: Date.now() });
                          }
                        }}
                      >
                        {seg.name}
                      </button>
                    ))}
                  </div>
                  {activeSegment?.routeId && (
                    <div
                      className="mono"
                      style={{
                        marginTop: '7px',
                        padding: '6px 9px',
                        borderRadius: '7px',
                        background: 'var(--bg-subcard)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: '10.5px',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <span>
                        ROUTE_ID: <strong style={{ color: 'var(--text-accent)' }}>{activeSegment.routeId}</strong>
                      </span>
                      {activeSegment.stCode && <span>ST_CODE: <strong>{activeSegment.stCode}</strong></span>}
                      <span>Length: <strong>{activeSegment.lengthM} m</strong></span>
                      <span>
                        Speed Limit: <strong>{activeSegment.speedLimit} km/h</strong>
                        {activeSegment.speedLimitPosted ? ' (Posted)' : ' (Statutory)'}
                      </span>
                      {activeSegment.busLaneCount > 0 && (
                        <span style={{ color: '#43c78f' }}>Bus-Only Lane ({activeSegment.busLaneCount})</span>
                      )}
                    </div>
                  )}
                </div>

                {/* 3 Impact KPI Mini Cards */}
                <div className="iw-kpi-grid">
                  <div className="iw-kpi-card" style={{ background: 'var(--bg-subcard)' }}>
                    <div className="iw-kpi-head">Max Speed Drop</div>
                    <div className="iw-kpi-val-row">
                      <span className="iw-kpi-val mono">
                        {activeSegment ? activeSegment.speedDrop.toFixed(1) : activeIncident.impactKpis.maxSpeedDrop}
                      </span>
                      <span className="iw-kpi-unit">km/h</span>
                    </div>
                    <div className="iw-kpi-meta">
                      <span style={{ color: '#ef6572', fontWeight: 600 }}>{activeIncident.impactKpis.maxSpeedDropPct}</span>
                      <span style={{ color: 'var(--text-tertiary)' }}>vs baseline</span>
                    </div>
                  </div>

                  <div className="iw-kpi-card" style={{ background: 'var(--bg-subcard)' }}>
                    <div className="iw-kpi-head">Recovery Speed</div>
                    <div className="iw-kpi-val-row">
                      <span className="iw-kpi-val mono">{activeIncident.impactKpis.recoverySpeed}</span>
                      <span className="iw-kpi-unit">km/h</span>
                    </div>
                    <div className="iw-kpi-meta">
                      <span style={{ color: '#43c78f', fontWeight: 600 }}>Post-clearance</span>
                    </div>
                  </div>

                  <div className="iw-kpi-card" style={{ background: 'var(--bg-subcard)' }}>
                    <div className="iw-kpi-head">Change of Journey Time</div>
                    <div className="iw-kpi-val-row">
                      <span className="iw-kpi-val mono">
                        +{activeSegment ? activeSegment.jtDelta.toFixed(1) : activeIncident.impactKpis.jtChange}
                      </span>
                      <span className="iw-kpi-unit">min/km</span>
                    </div>
                    <div className="iw-kpi-meta">
                      <span style={{ color: '#f7bc2d', fontWeight: 600 }}>Peak delay</span>
                    </div>
                  </div>
                </div>

                <IncidentImpactTimeChart
                  incident={activeIncident}
                  metricTab={impactMetricTab}
                  segmentOffset={activeSegment?.offset || 0}
                />
              </section>

              {/* Affected PT Services Card */}
              <section className="iw-card" id="incident-affected-pt">
                <div className="iw-card-header">
                  <div>
                    <div className="iw-card-title">
                      <Bus size={15} color="var(--text-accent)" />
                      <span>Affected Public Transport Services</span>
                    </div>
                    {activeIncident.affectedSegments?.some((s) => s.routeId) && (
                      <div className="mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                        Identified via affected ROUTE_IDs:{' '}
                        {activeIncident.affectedSegments
                          .filter((s) => s.routeId)
                          .slice(0, 4)
                          .map((s) => s.routeId)
                          .join(', ')}
                      </div>
                    )}
                  </div>
                  <div className="iw-tabs">
                    <button
                      type="button"
                      id="btn-pt-tab-bus"
                      className={`iw-tab-btn ${ptTab === 'bus' ? 'active' : ''}`}
                      onClick={() => setPtTab('bus')}
                    >
                      Bus ({activeIncident.affectedPt.bus.length})
                    </button>
                    <button
                      type="button"
                      id="btn-pt-tab-gmb"
                      className={`iw-tab-btn ${ptTab === 'gmb' ? 'active' : ''}`}
                      onClick={() => setPtTab('gmb')}
                    >
                      GMB ({activeIncident.affectedPt.gmb.length})
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {(ptTab === 'bus' ? activeIncident.affectedPt.bus : activeIncident.affectedPt.gmb).map((svc) => {
                    const checked = Boolean(checkedPtRoutes[svc.route]);
                    return (
                      <label
                        key={`${svc.op}-${svc.route}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          background: 'var(--bg-subcard)',
                          border: `1px solid ${checked ? 'var(--primary-400)' : 'var(--border-subtle)'}`,
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setCheckedPtRoutes((prev) => ({ ...prev, [svc.route]: !prev[svc.route] }))
                            }
                            style={{ accentColor: 'var(--primary-400)' }}
                          />
                          <span
                            className="pt-route-badge"
                            style={{
                              width: '48px',
                              minWidth: '48px',
                              height: '32px',
                              background: svc.opColor,
                              color: svc.textDark ? '#18242a' : '#ffffff',
                            }}
                          >
                            <span className="pt-route-badge-num" style={{ fontSize: svc.route.length > 4 ? '10px' : '12px' }}>
                              {svc.route}
                            </span>
                            <span className="pt-route-badge-op">{svc.op}</span>
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '12.5px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {svc.dest}
                            </div>
                            <div className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                              Est. delay {svc.delay}
                              {svc.affectedRouteIds?.length ? ` · via ROUTE_ID ${svc.affectedRouteIds.join(', ')}` : ''}
                            </div>
                          </div>
                        </div>
                        <span
                          className={
                            svc.status === 'Rerouting Required'
                              ? 'pt-reroute-pill'
                              : svc.status === 'Residual Delay'
                              ? 'tdas-tag low'
                              : 'tdas-tag medium'
                          }
                        >
                          {svc.status}
                        </span>
                      </label>
                    );
                  })}
                  {(ptTab === 'bus' ? activeIncident.affectedPt.bus : activeIncident.affectedPt.gmb).length === 0 && (
                    <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', padding: '8px 4px' }}>
                      No {ptTab.toUpperCase()} diversions reported for this incident.
                    </div>
                  )}
                </div>
              </section>
            </>
          ) : (
            /* ================= 4.1 OVERVIEW: INCIDENT ANALYSIS ================= */
            <>
              {/* Top 3 KPI Cards — Live STN stats in Real-time mode, Historical Dummy stats in Yesterday / Last 7 / Last 30 */}
              <div className="iw-kpi-grid">
                <div className="iw-kpi-card">
                  <div className="iw-kpi-head">
                    <span>{isRealtime ? 'Live Active Incidents' : 'Avg. Recovery Time'}</span>
                    <Clock size={14} color="var(--text-accent)" />
                  </div>
                  <div className="iw-kpi-val-row">
                    <span className="iw-kpi-val mono">
                      {isRealtime ? liveKpis.activeCount : datePreset.kpis.recovery.value}
                    </span>
                    <span className="iw-kpi-unit">
                      {isRealtime ? `/ ${activeSourceList.length} bulletins` : datePreset.kpis.recovery.unit}
                    </span>
                  </div>
                  <div className="iw-kpi-meta">
                    <span style={{ color: isRealtime && liveKpis.sevHi > 0 ? '#ef6572' : '#43c78f', fontWeight: 600 }}>
                      {isRealtime ? `${liveKpis.sevHi} Severe/High` : datePreset.kpis.recovery.delta}
                    </span>
                    <span className="iw-cv-badge">
                      {isRealtime ? `Avg ${liveKpis.avgOngoing}m` : `CV: ${datePreset.kpis.recovery.cv}`}
                    </span>
                  </div>
                </div>

                <div className="iw-kpi-card">
                  <div className="iw-kpi-head">
                    <span>{isRealtime ? 'Avg. Live Speed Drop' : 'Traffic Speed Change'}</span>
                    <TrendingUp size={14} color="#ef6572" />
                  </div>
                  <div className="iw-kpi-val-row">
                    <span className="iw-kpi-val mono">
                      {isRealtime ? liveKpis.avgSpdDrop : datePreset.kpis.speedChange.value}
                    </span>
                    <span className="iw-kpi-unit">{datePreset.kpis.speedChange.unit}</span>
                  </div>
                  <div className="iw-kpi-meta">
                    <span style={{ color: '#ef6572', fontWeight: 600 }}>
                      {isRealtime ? 'IRN ROUTE_ID Impact' : datePreset.kpis.speedChange.delta}
                    </span>
                    <span className="iw-cv-badge">
                      {isRealtime ? 'Live XML' : `CV: ${datePreset.kpis.speedChange.cv}`}
                    </span>
                  </div>
                </div>

                <div className="iw-kpi-card">
                  <div className="iw-kpi-head">
                    <span>Journey Time Change</span>
                    <TrendingDown size={14} color="#f7bc2d" />
                  </div>
                  <div className="iw-kpi-val-row">
                    <span className="iw-kpi-val mono">
                      {isRealtime ? `+${liveKpis.avgJt}` : datePreset.kpis.jtChange.value}
                    </span>
                    <span className="iw-kpi-unit">{datePreset.kpis.jtChange.unit}</span>
                  </div>
                  <div className="iw-kpi-meta">
                    <span style={{ color: '#43c78f', fontWeight: 600 }}>
                      {isRealtime ? 'Corridor estimate' : datePreset.kpis.jtChange.delta}
                    </span>
                    <span className="iw-cv-badge">
                      {isRealtime ? stnMeta?.fetchedAtHkt?.slice(12) || 'Live' : `CV: ${datePreset.kpis.jtChange.cv}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 1: Impact Distribution + Incident Recovery Time */}
              <div className="tp-grid-2">
                <section className="iw-card">
                  <div className="iw-card-header">
                    <div className="iw-card-title">Impact Distribution</div>
                    <div className="iw-tabs">
                      {[
                        { id: 'recovery', label: 'Recovery' },
                        { id: 'congestion', label: 'Congestion' },
                        { id: 'distance', label: 'Distance' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          className={`iw-tab-btn ${distTab === tab.id ? 'active' : ''}`}
                          onClick={() => setDistTab(tab.id)}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ImpactDistributionChart seriesKey={distTab} scaleFactor={isRealtime ? 0.25 : datePreset.scaleFactor} />
                </section>

                <section className="iw-card">
                  <div className="iw-card-header">
                    <div className="iw-card-title">
                      {recoveryMode === 'recovery' ? 'Incident Recovery Time' : 'Speed Drop by Incident Type'}
                    </div>
                    <div className="iw-tabs">
                      <button
                        type="button"
                        className={`iw-tab-btn ${recoveryMode === 'recovery' ? 'active' : ''}`}
                        onClick={() => setRecoveryMode('recovery')}
                      >
                        Recovery
                      </button>
                      <button
                        type="button"
                        className={`iw-tab-btn ${recoveryMode === 'speed' ? 'active' : ''}`}
                        onClick={() => setRecoveryMode('speed')}
                      >
                        Speed
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {INCIDENT_RECOVERY_BY_TYPE.map((row) => {
                      const val = recoveryMode === 'recovery' ? row.avgMin : row.speedDrop;
                      const maxVal = recoveryMode === 'recovery' ? 245 : 42;
                      const pct = Math.min(100, (val / maxVal) * 100);
                      const isActive = selectedType === row.type;
                      return (
                        <button
                          key={row.type}
                          type="button"
                          onClick={() => {
                            const next =
                              row.type === 'Traffic Accident Happened Earlier'
                                ? 'Traffic Accident'
                                : row.type;
                            setSelectedType((prev) => (prev === next ? 'All incident types' : next));
                          }}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '3px',
                            textAlign: 'left',
                            padding: '2px 4px',
                            borderRadius: '6px',
                            background: isActive ? 'rgba(10, 129, 155, 0.14)' : 'transparent',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', gap: '8px' }}>
                            <span
                              style={{
                                color: 'var(--text-primary)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {row.type}
                            </span>
                            <span className="mono" style={{ fontWeight: 600, color: row.color, flexShrink: 0 }}>
                              {val.toFixed(1)} {recoveryMode === 'recovery' ? 'min' : 'km/h'}
                            </span>
                          </div>
                          <div className="pt-bar-track" style={{ height: '6px' }}>
                            <div className="pt-bar-fill" style={{ width: `${pct}%`, background: row.color }} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Row 2: Incident Statistics (District Treemap / List) + Incident News */}
              <div className="tp-grid-2">
                <section className="iw-card">
                  <div className="iw-card-header">
                    <div className="iw-card-title">Incident Statistics</div>
                    <div className="iw-tabs">
                      <button
                        type="button"
                        className={`iw-tab-btn ${districtView === 'treemap' ? 'active' : ''}`}
                        onClick={() => setDistrictView('treemap')}
                        title="Treemap view"
                      >
                        <LayoutGrid size={12} />
                      </button>
                      <button
                        type="button"
                        className={`iw-tab-btn ${districtView === 'list' ? 'active' : ''}`}
                        onClick={() => setDistrictView('list')}
                        title="List view"
                      >
                        <List size={12} />
                      </button>
                    </div>
                  </div>

                  {districtView === 'treemap' ? (
                    <div className="iw-treemap">
                      {INCIDENT_DISTRICT_STATS.map((d, idx) => {
                        const span = treemapSpans[idx] || { col: 'span 2', row: 'span 1' };
                        const liveCnt = isRealtime
                          ? activeSourceList.filter((i) => i.district === d.name).length
                          : Math.max(2, Math.round(d.count * datePreset.scaleFactor));
                        const isSelected = districtFilter === d.name;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            className="iw-treemap-cell"
                            style={{
                              gridColumn: span.col,
                              gridRow: span.row,
                              background: d.color,
                              opacity: isRealtime && liveCnt === 0 ? 0.45 : 1,
                              outline: isSelected ? '2px solid #ffffff' : 'none',
                            }}
                            onClick={() => {
                              setDistrictFilter((prev) => (prev === d.name ? null : d.name));
                              setFlyTarget({ lat: d.lat, lng: d.lng, zoom: 13, ts: Date.now() });
                            }}
                            title={`${d.name}: ${liveCnt} incidents · Avg recovery ${d.avgRecovery} min`}
                          >
                            <span className="iw-treemap-name">{d.name}</span>
                            <span className="iw-treemap-val">{liveCnt}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '272px', overflowY: 'auto' }}>
                      {INCIDENT_DISTRICT_STATS.map((d) => {
                        const scaled = isRealtime
                          ? activeSourceList.filter((i) => i.district === d.name).length
                          : Math.max(2, Math.round(d.count * datePreset.scaleFactor));
                        return (
                          <button
                            key={d.id}
                            type="button"
                            className="iw-road-rank-row"
                            onClick={() => {
                              setDistrictFilter((prev) => (prev === d.name ? null : d.name));
                              setFlyTarget({ lat: d.lat, lng: d.lng, zoom: 13, ts: Date.now() });
                            }}
                          >
                            <div>
                              <div style={{ fontSize: '12px', fontWeight: 600 }}>{d.name}</div>
                              <div className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                                Avg {d.avgRecovery} min
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <svg width="46" height="16" viewBox="0 0 46 16">
                                <polyline
                                  fill="none"
                                  stroke="#36aec2"
                                  strokeWidth="1.6"
                                  points={d.spark
                                    .map((v, i) => `${(i / 5) * 44 + 1},${15 - ((v - 8) / 14) * 13}`)
                                    .join(' ')}
                                />
                              </svg>
                              <span className="mono" style={{ fontWeight: 700, fontSize: '13px', minWidth: '24px', textAlign: 'right' }}>
                                {scaled}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="iw-card" id="iw-incident-news-section">
                  <div className="iw-card-header">
                    <div className="iw-card-title">
                      <span>{isRealtime ? 'Live Special Traffic News' : 'Historical Incident News'}</span>
                      <span className="iw-count-pill">{filteredIncidents.length}</span>
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Click to inspect ROUTE_ID & PT impact</span>
                  </div>

                  <div className="iw-news-list">
                    {filteredIncidents.map((inc) => (
                      <button
                        key={inc.id}
                        type="button"
                        id={`incident-card-${inc.id}`}
                        className="iw-news-item"
                        onClick={() => openIncidentDetail(inc)}
                      >
                        <div className="iw-news-badges">
                          <span className={`tdas-tag ${String(inc.severity || 'Medium').toLowerCase()}`}>
                            ▲ {inc.severity}
                          </span>
                          <span className={`tdas-tag ${inc.isNew || inc.statusTag === 'New' ? 'new' : 'updated'}`}>
                            {inc.statusTag || (inc.isNew ? 'New' : 'Updated')}
                          </span>
                          <span className={inc.ongoing ? 'iw-badge-ongoing' : 'iw-badge-cleared'}>
                            {inc.ongoing ? '● ' : ''}
                            {inc.ongoingText || inc.status}
                          </span>
                          <span className="mono" style={{ marginLeft: 'auto', fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                            {inc.incidentNumber || inc.code}
                          </span>
                        </div>
                        <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {inc.location || inc.roadName} · {inc.category || inc.type}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: '15.5px' }}>
                          {inc.summary}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginTop: '2px',
                            fontSize: '11px',
                            gap: '8px',
                          }}
                        >
                          <span style={{ color: 'var(--text-tertiary)' }}>
                            {inc.district}
                            {inc.primaryRouteId ? ` · ROUTE_ID ${inc.primaryRouteId}` : ''} · {inc.reportedAt}
                          </span>
                          <span style={{ color: 'var(--text-accent)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                            Impact <ChevronRight size={13} />
                          </span>
                        </div>
                      </button>
                    ))}
                    {filteredIncidents.length === 0 && (
                      <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', padding: '14px 6px', textAlign: 'center' }}>
                        No incidents match the current filter.
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>

        {/* Right Half: Interactive HK CSDI Map (Zoom 12) */}
        <div className="tp-right-map">
          <CsdiMapCanvas
            language={language}
            effectiveTheme={effectiveTheme}
            center={[22.318, 114.172]}
            zoom={12}
            expanded={mapExpanded}
            onToggleExpand={() => setMapExpanded((v) => !v)}
            flyTarget={flyTarget}
            showTrafficToggle={false}
            onRenderLayers={renderMapLayers}
            renderDeps={[
              activeIncidentId,
              activeSegmentIdx,
              nearbyMapCameras.length,
              selectedCamKey,
              selectedType,
              districtFilter,
              datePresetId,
              searchText,
              liveIncidents.length,
            ]}
          >
            {/* Top-left floating map summary chip */}
            <div className="iw-map-float-card" style={{ top: '14px', left: '14px', maxWidth: '285px' }}>
              {activeIncident ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
                    <MapPin size={14} color={getSevHex(activeIncident.severity)} />
                    <span>{activeIncident.incidentNumber || activeIncident.code} · ROUTE_ID Impact</span>
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {activeSegment?.roadName || activeIncident.roadName}
                    {activeSegment?.routeId ? ` (ROUTE_ID ${activeSegment.routeId})` : ''}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '6px', fontSize: '11px' }}>
                    <span className="mono" style={{ color: '#ef6572', fontWeight: 600 }}>
                      -{activeSegment?.speedDrop?.toFixed(1) || activeIncident.impactKpis.maxSpeedDrop} km/h
                    </span>
                    <span className="mono" style={{ color: '#43c78f' }}>
                      {activeIncident.affectedPt?.bus?.length || 0} Bus · {activeIncident.affectedPt?.gmb?.length || 0} GMB
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>
                    {isRealtime ? 'Live Special Traffic News (IRN Map)' : 'Hong Kong Historical Incident Clusters'}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    {isRealtime
                      ? 'Click any live warning pin or highlighted ROUTE_ID segment to inspect traffic & Bus/GMB impact.'
                      : 'Click a red cluster bubble to zoom in, or any warning triangle to inspect historical impact.'}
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
