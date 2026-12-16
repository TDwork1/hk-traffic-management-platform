import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Download,
  ChevronRight,
  Sun,
  Moon,
  Clock,
  X,
  Search,
  Route,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import IndividualRoadDetailPanel from './IndividualRoadDetailPanel';
import { HK_STRATEGIC_ROUTES } from '../data/trafficPerfData';
import {
  HK_ROAD_CORRIDORS,
  SPECIAL_TRAFFIC_NEWS,
  CONGESTION_TREND_24H,
  AVG_SPEED_TREND_24H,
  TIME_LABELS,
  NOW_INDEX,
  getTrafficColor,
} from '../data/hkData';
import {
  applyTimeFrameMetrics,
  computeCI,
  computeDeltaPct,
  formatTransitDuration,
} from '../utils/trafficMetrics';

const TIME_MODES = ['Real-time', 'Typical', 'Yesterday', 'Same day 1 week before'];
const HEATMAP_LEVEL_KEYS = ['free', 'light', 'slow', 'congested', 'severe'];

function parseRouteSpeedLimit(route) {
  if (Number(route.freeFlowSpeed) > 0) return Number(route.freeFlowSpeed);
  const m = String(route.speedLimit || '').match(/(\d+)\s*km/i);
  return m ? Number(m[1]) : 70;
}

function MiniSparkline({ points, color = '#20A974' }) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = Math.max(1, max - min);
  const path = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * 120;
      const y = 28 - ((v - min) / span) * 20;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  const area = `${path} L 120 34 L 0 34 Z`;

  return (
    <svg viewBox="0 0 120 34" style={{ width: '100%', height: '30px', display: 'block' }}>
      <defs>
        <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#grad-${color.replace('#', '')})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="1.8" />
    </svg>
  );
}

export default function RoadTrafficDetail({
  language,
  effectiveTheme,
  colorAssistMode,
  selectedRouteId,
  onSelectRouteId,
  selectedIrnRoute = null,
  onSelectIrnRoute,
  onClearIrnRoute,
  liveTrafficSummary = null,
  onOpenIncidentModal,
  onToast,
}) {
  const [timeMode, setTimeMode] = useState('Real-time');
  const [reversed, setReversed] = useState(false);
  const [fromIdx, setFromIdx] = useState(0);
  const [toIdx, setToIdx] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [segmentsOpen, setSegmentsOpen] = useState(false);
  const [activeExitPopup, setActiveExitPopup] = useState(null);
  const [trendTab, setTrendTab] = useState('Traffic Speed');
  const [heatmapHover, setHeatmapHover] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [trafficLayerOn, setTrafficLayerOn] = useState(true);

  // Individual Road (IRN FGDB) search picker & nearby segments state
  const [irnQuery, setIrnQuery] = useState('');
  const [irnDropdownOpen, setIrnDropdownOpen] = useState(false);
  const [irnOptions, setIrnOptions] = useState([]);
  const [nearbyIrnSegments, setNearbyIrnSegments] = useState([]);
  const pickerRef = useRef(null);

  const isIndividualMode = Boolean(selectedIrnRoute);

  useEffect(() => {
    const closeOut = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setIrnDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOut);
    return () => document.removeEventListener('mousedown', closeOut);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const resp = await fetch(`/api/irn/search?q=${encodeURIComponent(irnQuery.trim())}&limit=12`);
        if (resp.ok && !cancelled) {
          const data = await resp.json();
          setIrnOptions(data.items || []);
        }
      } catch {
        // ignore transient error
      }
    }, irnQuery.trim() ? 140 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [irnQuery]);

  // Load nearby IRN network context around selected individual road so adjacent roads are clickable on map
  useEffect(() => {
    if (!selectedIrnRoute?.centroid) return;
    let cancelled = false;
    const [lat, lng] = selectedIrnRoute.centroid;
    const padLat = 0.018;
    const padLng = 0.024;
    fetch(
      `/api/irn/network?minLat=${(lat - padLat).toFixed(4)}&maxLat=${(lat + padLat).toFixed(4)}&minLng=${(lng - padLng).toFixed(4)}&maxLng=${(lng + padLng).toFixed(4)}&zoom=14`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.segments) {
          setNearbyIrnSegments(data.segments.slice(0, 600));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedIrnRoute?.routeId]);

  // Match either a strategic route ID or a Dashboard corridor roadId
  const route = useMemo(() => {
    const byRoute = HK_STRATEGIC_ROUTES.find((r) => r.id === selectedRouteId || r.roadId === selectedRouteId);
    if (byRoute) return byRoute;
    const byRoad = HK_ROAD_CORRIDORS.find((c) => c.id === selectedRouteId || c.roadId === selectedRouteId);
    if (byRoad) {
      return (
        HK_STRATEGIC_ROUTES.find((r) => r.roadId === byRoad.roadId) || HK_STRATEGIC_ROUTES[0]
      );
    }
    return HK_STRATEGIC_ROUTES[0];
  }, [selectedRouteId]);

  const exits = route.exits;
  const effectiveFrom = Math.min(fromIdx, exits.length - 2);
  const effectiveTo =
    toIdx === null || toIdx >= exits.length || toIdx <= effectiveFrom
      ? exits.length - 1
      : toIdx;

  const activeDir = reversed ? route.dirB : route.dirA;
  const routeSpeedLim = parseRouteSpeedLimit(route);
  const subLength = Number(Math.abs(exits[effectiveTo].km - exits[effectiveFrom].km).toFixed(1));

  // Apply time-frame variation & exact CI = SpeedLimit / Speed + Journey Time for Strategic Route
  const routeTf = useMemo(() => {
    const histSpd = Number(Math.min(routeSpeedLim * 0.94, activeDir.speed * 1.07).toFixed(1));
    return applyTimeFrameMetrics({
      speed: activeDir.speed,
      historicSpeed: histSpd,
      speedLimit: routeSpeedLim,
      lengthM: Math.max(200, subLength * 1000),
      timeMode,
      seedKey: `${route.id}-${reversed ? 'B' : 'A'}`,
    });
  }, [activeDir.speed, routeSpeedLim, subLength, timeMode, route.id, reversed]);

  const subJourneyMin = Number((routeTf.transitSec / 60).toFixed(1));
  const subFreeFlowMin = Number((routeTf.freeFlowSec / 60).toFixed(1));
  const subHistJourneyMin = Number((routeTf.historicTransitSec / 60).toFixed(1));
  const subDelayMin = Number(Math.max(0, subJourneyMin - subFreeFlowMin).toFixed(1));
  const subHistDelayMin = Number(Math.max(0.1, subHistJourneyMin - subFreeFlowMin).toFixed(1));
  const subDelayDeltaPct = computeDeltaPct(subDelayMin, subHistDelayMin);

  // Build selected sub-segments table (Strategic Route mode) adjusted by timeMode
  const subSegments = useMemo(() => {
    const arr = [];
    for (let i = effectiveFrom; i < effectiveTo; i++) {
      const a = exits[i];
      const b = exits[i + 1];
      const dist = Number(Math.abs(b.km - a.km).toFixed(1));
      const baseSegSpd = (a.speed + b.speed) / 2;
      const segTf = applyTimeFrameMetrics({
        speed: baseSegSpd,
        historicSpeed: Math.min(routeSpeedLim * 0.94, baseSegSpd * 1.06),
        speedLimit: routeSpeedLim,
        lengthM: Math.max(100, dist * 1000),
        timeMode,
        seedKey: `${route.id}-seg-${i}`,
      });
      const mins = Number((segTf.transitSec / 60).toFixed(1));
      arr.push({
        from: a,
        to: b,
        dist,
        spd: Number(segTf.speed.toFixed(1)),
        ci: segTf.congestionIndex,
        mins,
        level: segTf.level,
      });
    }
    return arr;
  }, [exits, effectiveFrom, effectiveTo, routeSpeedLim, timeMode, route.id]);

  const renderRouteOnMap = useCallback(
    (L, group) => {
      if (!trafficLayerOn) return;

      if (isIndividualMode && selectedIrnRoute) {
        // Render clickable nearby Hong Kong IRN roads around the selected individual road
        nearbyIrnSegments.forEach((seg) => {
          if (seg.routeId === selectedIrnRoute.routeId) return;
          const nTf = applyTimeFrameMetrics({
            speed: seg.avgSpeed,
            historicSpeed: seg.historicAvgSpeed,
            speedLimit: seg.speedLimit,
            lengthM: seg.lengthM,
            timeMode,
            seedKey: seg.routeId,
          });
          const p = L.polyline(seg.coords, {
            color: getTrafficColor(nTf.level, colorAssistMode),
            weight: seg.tier === 1 ? 3 : 2,
            opacity: 0.45,
          }).addTo(group);
          p.bindTooltip(
            `${seg.name} (ROUTE_ID ${seg.routeId}) · ${nTf.speed.toFixed(1)} km/h · CI ${nTf.congestionIndex.toFixed(2)}`,
            { sticky: true }
          );
          p.on('click', () => onSelectIrnRoute?.(seg.routeId));
        });

        // Highlight the selected individual IRN road segment with glowing cyan halo + endpoints
        if (selectedIrnRoute.coords?.length >= 2) {
          const selTf = applyTimeFrameMetrics({
            speed: selectedIrnRoute.avgSpeed,
            historicSpeed: selectedIrnRoute.historicAvgSpeed,
            speedLimit: selectedIrnRoute.speedLimit,
            lengthM: selectedIrnRoute.lengthM,
            timeMode,
            seedKey: selectedIrnRoute.routeId,
          });
          const roadColor = getTrafficColor(selTf.level, colorAssistMode);
          L.polyline(selectedIrnRoute.coords, {
            color: '#36AEC2',
            weight: 14,
            opacity: 0.45,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(group);
          L.polyline(selectedIrnRoute.coords, {
            color: roadColor,
            weight: 6.5,
            opacity: 1,
            lineCap: 'round',
            lineJoin: 'round',
          })
            .bindTooltip(
              `<strong>${selectedIrnRoute.name}</strong> (ROUTE_ID ${selectedIrnRoute.routeId}) · ${selTf.speed.toFixed(1)} km/h · CI ${selTf.congestionIndex.toFixed(2)} · Transit ${formatTransitDuration(selTf.transitSec)}`,
              { sticky: true }
            )
            .addTo(group);

          const startPt = selectedIrnRoute.coords[0];
          const endPt = selectedIrnRoute.coords[selectedIrnRoute.coords.length - 1];
          [startPt, endPt].forEach((pt, i) => {
            L.circleMarker(pt, {
              radius: 6.5,
              fillColor: i === 0 ? '#26D6B3' : '#FFFFFF',
              color: '#18242A',
              weight: 2,
              fillOpacity: 1,
            })
              .bindTooltip(i === 0 ? 'Segment Start' : 'Segment End', { direction: 'top' })
              .addTo(group);
          });
        }
        return;
      }

      // Strategic Route Mode: colors & speeds reflect selected timeMode
      HK_ROAD_CORRIDORS.forEach((road) => {
        L.polyline(road.coords, {
          color: getTrafficColor(road.level, colorAssistMode),
          weight: 2.5,
          opacity: 0.35,
        }).addTo(group);
      });

      const allCoords = exits.map((ex) => [ex.lat, ex.lng]);
      L.polyline(allCoords, {
        color: '#FFFFFF',
        weight: 10,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);

      for (let i = 0; i < exits.length - 1; i++) {
        const inRange = i >= effectiveFrom && i < effectiveTo;
        const segTf = applyTimeFrameMetrics({
          speed: exits[i].speed,
          historicSpeed: Math.min(routeSpeedLim * 0.94, exits[i].speed * 1.06),
          speedLimit: routeSpeedLim,
          lengthM: 1000,
          timeMode,
          seedKey: `${route.id}-seg-${i}`,
        });
        L.polyline(
          [
            [exits[i].lat, exits[i].lng],
            [exits[i + 1].lat, exits[i + 1].lng],
          ],
          {
            color: getTrafficColor(segTf.level, colorAssistMode),
            weight: inRange ? 6 : 4,
            opacity: inRange ? 0.98 : 0.35,
            lineCap: 'round',
          }
        ).addTo(group);
      }

      exits.forEach((ex, idx) => {
        const isEndpoint = idx === effectiveFrom || idx === effectiveTo;
        const exTf = applyTimeFrameMetrics({
          speed: ex.speed,
          historicSpeed: Math.min(routeSpeedLim * 0.94, ex.speed * 1.06),
          speedLimit: routeSpeedLim,
          lengthM: 1000,
          timeMode,
          seedKey: `${route.id}-seg-${idx}`,
        });
        const marker = L.circleMarker([ex.lat, ex.lng], {
          radius: isEndpoint ? 7.5 : 5.5,
          fillColor: isEndpoint ? '#26D6B3' : '#18242A',
          color: '#FFFFFF',
          weight: 2.5,
          fillOpacity: 1,
        }).addTo(group);

        marker.bindTooltip(
          `EXIT ${ex.code} · ${ex.name} (${exTf.speed.toFixed(1)} km/h · CI ${exTf.congestionIndex.toFixed(2)})`,
          { direction: 'top' }
        );
        marker.on('click', () => {
          setActiveExitPopup({ exit: { ...ex, speed: exTf.speed }, idx });
        });
      });
    },
    [
      isIndividualMode,
      selectedIrnRoute,
      nearbyIrnSegments,
      onSelectIrnRoute,
      exits,
      effectiveFrom,
      effectiveTo,
      routeSpeedLim,
      route.id,
      timeMode,
      colorAssistMode,
      trafficLayerOn,
    ]
  );

  const midExit = exits[Math.floor(exits.length / 2)];
  const mapCenter =
    isIndividualMode && selectedIrnRoute?.centroid
      ? selectedIrnRoute.centroid
      : [midExit.lat, midExit.lng];
  const mapFlyTarget =
    isIndividualMode && selectedIrnRoute?.centroid
      ? { lat: selectedIrnRoute.centroid[0], lng: selectedIrnRoute.centroid[1], zoom: 14, ts: `irn-${selectedIrnRoute.routeId}` }
      : { lat: midExit.lat, lng: midExit.lng, zoom: 12.0, ts: route.id };

  const shownSegs = segmentsOpen ? route.segmentIds : route.segmentIds.slice(0, 12);

  return (
    <div className="tp-page" id="page-road-traffic-detail">
      {/* Top Bar: Strategic vs Individual Road Mode + Header + Search/Selector */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Mode Switcher: Strategic Route vs Individual Road (IRN) */}
          <div className="iw-tabs">
            <button
              type="button"
              id="btn-road-mode-strategic"
              className={`iw-tab-btn ${!isIndividualMode ? 'active' : ''}`}
              onClick={() => onClearIrnRoute?.()}
            >
              Strategic Route
            </button>
            <button
              type="button"
              id="btn-road-mode-individual"
              className={`iw-tab-btn ${isIndividualMode ? 'active' : ''}`}
              onClick={() => {
                if (!isIndividualMode) {
                  const firstRid = irnOptions[0]?.rid || 5292;
                  onSelectIrnRoute?.(firstRid);
                }
              }}
            >
              Individual Road (IRN)
            </button>
          </div>

          {isIndividualMode && selectedIrnRoute ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className="iw-count-pill" style={{ fontSize: '11.5px', padding: '3px 9px' }}>
                ROUTE_ID {selectedIrnRoute.routeId}
              </span>
              <h2 style={{ fontSize: '17px', fontWeight: 700 }}>
                {selectedIrnRoute.name}
                {selectedIrnRoute.cname ? ` (${selectedIrnRoute.cname})` : ''}
              </h2>
            </div>
          ) : (
            <>
              <span className="route-shield" style={{ background: route.badgeColor }}>{route.routeNo}</span>
              <h2 style={{ fontSize: '17px', fontWeight: 700 }}>
                {route.name} ({activeDir.label})
              </h2>
              <button
                type="button"
                className="widget-menu-btn"
                style={{ border: '1px solid var(--border-default)' }}
                onClick={() => setReversed((v) => !v)}
                title="Swap route direction"
              >
                <ArrowLeftRight size={14} />
              </button>
            </>
          )}

          <div className="tp-time-pills" style={{ marginLeft: '4px' }}>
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
        </div>

        {/* Right Selector: Live IRN Road / ROUTE_ID Search Picker OR Strategic Route Dropdown */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ position: 'relative' }} ref={pickerRef}>
            <Search
              size={13}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-tertiary)',
                pointerEvents: 'none',
              }}
            />
            <input
              id="road-detail-irn-search"
              type="text"
              className="iw-search-input"
              style={{ width: '245px', height: '31px' }}
              placeholder="Find road name or ROUTE_ID..."
              value={irnQuery}
              onFocus={() => setIrnDropdownOpen(true)}
              onChange={(e) => {
                setIrnQuery(e.target.value);
                setIrnDropdownOpen(true);
              }}
            />
            {irnDropdownOpen && (
              <div
                className="dq-popover dq-popover-right"
                style={{ minWidth: '330px', maxHeight: '320px', overflowY: 'auto' }}
              >
                <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
                  Select Individual IRN Road (36,650 ROUTE_IDs)
                </div>
                {irnOptions.map((opt) => (
                  <button
                    key={opt.rid}
                    type="button"
                    id={`road-irn-opt-${opt.rid}`}
                    className={`dq-indicator-item ${selectedIrnRoute?.routeId === opt.rid ? 'active' : ''}`}
                    onClick={() => {
                      onSelectIrnRoute?.(opt.rid);
                      setIrnDropdownOpen(false);
                      setIrnQuery('');
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '7px' }}>
                      <Route size={13} color="#38bdf8" style={{ marginTop: '2px', flexShrink: 0 }} />
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: 600 }}>
                          {opt.n} {opt.cn ? <span style={{ fontWeight: 400, opacity: 0.75 }}>{opt.cn}</span> : null}
                        </div>
                        <div className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                          ID {opt.rid} · {opt.d} · {opt.lm}m · Limit {opt.sp} km/h · CI {opt.ci}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                      {opt.live && (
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
                      <span className="mono" style={{ fontSize: '11px', color: 'var(--text-accent)' }}>
                        {opt.as} km/h
                      </span>
                    </div>
                  </button>
                ))}
                {irnOptions.length === 0 && (
                  <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', padding: '8px' }}>
                    No matching road or ROUTE_ID found.
                  </div>
                )}
              </div>
            )}
          </div>

          {!isIndividualMode && (
            <select
              aria-label="Select Strategic Route"
              className="widget-select"
              style={{ maxWidth: '200px', height: '31px' }}
              value={route.id}
              onChange={(e) => {
                onSelectRouteId(e.target.value);
                setFromIdx(0);
                setToIdx(null);
                setActiveExitPopup(null);
              }}
            >
              {HK_STRATEGIC_ROUTES.map((r) => (
                <option key={r.id} value={r.id}>
                  Route {r.routeNo} — {r.dirA.from} ↔ {r.dirA.to}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="tp-split">
        {/* Left Analytics Column (~50%): Individual IRN Road vs Existing Strategic Route Format */}
        <div className={`tp-left-half ${mapExpanded ? 'hidden' : ''}`}>
          {isIndividualMode ? (
            <IndividualRoadDetailPanel
              road={selectedIrnRoute}
              timeMode={timeMode}
              colorAssistMode={colorAssistMode}
              onSelectIrnRouteId={onSelectIrnRoute}
              onToast={onToast}
            />
          ) : (
            <>
              {/* Traffic Condition Corridor & Exit Selector Card (step_104_shot_1) */}
              <section className="widget-card">
            <div className="widget-header">
              <div className="widget-title-group">
                <h3 className="widget-title">Traffic Condition</h3>
                <span className="info-trigger" title="Select any From/To exits along the corridor or click an Exit pin on the map">
                  <HelpCircle size={14} />
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 32px 1fr', gap: '8px', alignItems: 'center' }}>
              <div className="cmp-filter-box" style={{ background: 'var(--bg-subcard)' }}>
                <span className="cmp-filter-label">From</span>
                <select
                  className="cmp-filter-select"
                  value={effectiveFrom}
                  onChange={(e) => setFromIdx(Number(e.target.value))}
                >
                  {exits.slice(0, -1).map((ex, idx) => (
                    <option key={ex.code} value={idx}>
                      Exit {ex.code} - {ex.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="widget-menu-btn"
                style={{ border: '1px solid var(--border-default)' }}
                onClick={() => setReversed((v) => !v)}
                title="Swap direction"
              >
                <ArrowLeftRight size={14} />
              </button>
              <div className="cmp-filter-box" style={{ background: 'var(--bg-subcard)' }}>
                <span className="cmp-filter-label">To</span>
                <select
                  className="cmp-filter-select"
                  value={effectiveTo}
                  onChange={(e) => setToIdx(Number(e.target.value))}
                >
                  {exits.map((ex, idx) =>
                    idx > effectiveFrom ? (
                      <option key={ex.code} value={idx}>
                        Exit {ex.code} - {ex.name}
                      </option>
                    ) : null
                  )}
                </select>
              </div>
            </div>

            <div className="corridor-bar-wrap">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                <span>{exits[effectiveFrom].name.split('/')[0]}</span>
                <span className="mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  Length: {subLength} / {route.lengthKm} km · {subJourneyMin} min
                </span>
                <span>{exits[effectiveTo].name.split('/')[0]}</span>
              </div>
              <div className="corridor-segments">
                {subSegments.map((seg, i) => (
                  <div
                    key={i}
                    style={{
                      flex: Math.max(0.5, seg.dist),
                      background: getTrafficColor(seg.level, colorAssistMode),
                    }}
                    title={`Exit ${seg.from.code} → ${seg.to.code}: ${seg.spd} km/h (${seg.mins} min)`}
                  />
                ))}
              </div>
              <div className="corridor-exits-row">
                {exits.map((ex, idx) => (
                  <button
                    key={ex.code}
                    type="button"
                    className={`corridor-exit-tick ${idx >= effectiveFrom && idx <= effectiveTo ? 'active' : ''}`}
                    onClick={() => setActiveExitPopup({ exit: ex, idx })}
                    title={`Click to set Exit ${ex.code} (${ex.name})`}
                  >
                    {ex.code}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDetailsOpen((v) => !v)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 10px',
                background: 'var(--bg-subcard)',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 500,
              }}
            >
              <span>Selection road details ({subSegments.length} segments)</span>
              {detailsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {detailsOpen && (
              <table className="tp-table">
                <thead>
                  <tr>
                    <th>From</th>
                    <th>To</th>
                    <th>Dist (km)</th>
                    <th>Speed</th>
                    <th style={{ textAlign: 'right' }}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {subSegments.map((seg, idx) => (
                    <tr key={idx}>
                      <td>Exit {seg.from.code}</td>
                      <td>Exit {seg.to.code}</td>
                      <td className="mono">{seg.dist}</td>
                      <td className="mono">{seg.spd} km/h</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{seg.mins} min</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* 4 KPI Sparkline Cards (Dynamic by timeMode + CI = SpeedLimit / Speed + % vs Historic) */}
          <div className="tp-grid-4" id="strategic-kpi-cards">
            <div className="tp-spark-card" title={`CI = Speed Limit (${routeSpeedLim} km/h) / Speed (${routeTf.speed} km/h). Historic avg: ${routeTf.historicCI.toFixed(2)}`}>
              <div className="tp-spark-title"><span>Congestion Index</span><HelpCircle size={12} /></div>
              <div className="tp-spark-val-row">
                <span className="tp-spark-val" id="strategic-kpi-ci">{routeTf.congestionIndex.toFixed(2)}</span>
                <span
                  className={`kpi-card-delta ${
                    routeTf.timeMode === 'typical'
                      ? 'neutral'
                      : routeTf.ciDeltaPct <= 0
                      ? 'positive'
                      : 'negative'
                  }`}
                >
                  {routeTf.timeMode === 'typical'
                    ? 'Baseline'
                    : `${routeTf.ciDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(routeTf.ciDeltaPct).toFixed(1)}%`}
                </span>
              </div>
              <MiniSparkline
                points={[
                  Number((routeTf.historicCI * 1.15).toFixed(2)),
                  Number((routeTf.historicCI * 1.09).toFixed(2)),
                  Number((routeTf.historicCI * 1.04).toFixed(2)),
                  routeTf.historicCI,
                  Number(((routeTf.historicCI + routeTf.congestionIndex) / 2).toFixed(2)),
                  routeTf.congestionIndex,
                ]}
                color={getTrafficColor(routeTf.level, colorAssistMode)}
              />
            </div>
            <div className="tp-spark-card" title={`Observed Speed (${routeTf.timeModeLabel}): ${routeTf.speed} km/h vs Historic Avg ${routeTf.historicSpeed} km/h`}>
              <div className="tp-spark-title"><span>Average Speed</span><HelpCircle size={12} /></div>
              <div className="tp-spark-val-row">
                <span className="tp-spark-val" id="strategic-kpi-speed">{routeTf.speed.toFixed(1)}</span>
                <span
                  className={`kpi-card-delta ${
                    routeTf.timeMode === 'typical'
                      ? 'neutral'
                      : routeTf.speedDeltaPct >= 0
                      ? 'positive'
                      : 'negative'
                  }`}
                >
                  {routeTf.timeMode === 'typical'
                    ? 'Baseline'
                    : `${routeTf.speedDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(routeTf.speedDeltaPct).toFixed(1)}%`}
                </span>
              </div>
              <MiniSparkline
                points={[
                  Number((routeTf.historicSpeed * 0.88).toFixed(1)),
                  Number((routeTf.historicSpeed * 0.93).toFixed(1)),
                  Number((routeTf.historicSpeed * 0.91).toFixed(1)),
                  Number((routeTf.historicSpeed * 0.97).toFixed(1)),
                  routeTf.historicSpeed,
                  routeTf.speed,
                ]}
                color="#36AEC2"
              />
            </div>
            <div className="tp-spark-card" title={`Calculated from ${subLength} km ÷ ${routeTf.speed} km/h. Historic avg: ${subHistJourneyMin} min`}>
              <div className="tp-spark-title"><span>Journey Time (min)</span><HelpCircle size={12} /></div>
              <div className="tp-spark-val-row">
                <span className="tp-spark-val" id="strategic-kpi-jt">{subJourneyMin.toFixed(1)}</span>
                <span
                  className={`kpi-card-delta ${
                    routeTf.timeMode === 'typical'
                      ? 'neutral'
                      : routeTf.jtDeltaPct <= 0
                      ? 'positive'
                      : 'negative'
                  }`}
                >
                  {routeTf.timeMode === 'typical'
                    ? 'Baseline'
                    : `${routeTf.jtDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(routeTf.jtDeltaPct).toFixed(1)}%`}
                </span>
              </div>
              <MiniSparkline
                points={[
                  Number((subHistJourneyMin * 1.18).toFixed(1)),
                  Number((subHistJourneyMin * 1.12).toFixed(1)),
                  Number((subHistJourneyMin * 1.07).toFixed(1)),
                  subHistJourneyMin,
                  Number(((subHistJourneyMin + subJourneyMin) / 2).toFixed(1)),
                  subJourneyMin,
                ]}
                color="#20A974"
              />
            </div>
            <div className="tp-spark-card" title={`Delay vs Free-flow (${subFreeFlowMin} min at ${routeSpeedLim} km/h). Historic avg delay: ${subHistDelayMin.toFixed(1)} min`}>
              <div className="tp-spark-title"><span>Traffic Delay (min)</span><HelpCircle size={12} /></div>
              <div className="tp-spark-val-row">
                <span className="tp-spark-val" id="strategic-kpi-delay">{subDelayMin.toFixed(1)}</span>
                <span
                  className={`kpi-card-delta ${
                    routeTf.timeMode === 'typical'
                      ? 'neutral'
                      : subDelayDeltaPct <= 0
                      ? 'positive'
                      : 'negative'
                  }`}
                >
                  {routeTf.timeMode === 'typical'
                    ? 'Baseline'
                    : `${subDelayDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(subDelayDeltaPct).toFixed(1)}%`}
                </span>
              </div>
              <MiniSparkline
                points={[
                  Number((subHistDelayMin * 1.25).toFixed(1)),
                  Number((subHistDelayMin * 1.15).toFixed(1)),
                  Number((subHistDelayMin * 1.08).toFixed(1)),
                  subHistDelayMin,
                  Number(((subHistDelayMin + subDelayMin) / 2).toFixed(1)),
                  subDelayMin,
                ]}
                color="#F2A93B"
              />
            </div>
          </div>

          {/* Road Info + Segment IDs (step_104_shot_1) */}
          <section className="widget-card">
            <div className="widget-header">
              <h3 className="widget-title">Road Info</h3>
              <span className="infra-chip">Strategic Route ID: {route.routeNo}</span>
            </div>
            <div className="tp-grid-3">
              <div>
                <div className="incident-meta-k">Free Flow Speed</div>
                <div className="mono" style={{ fontSize: '18px', fontWeight: 700, marginTop: 2 }}>
                  {route.freeFlowSpeed} <span style={{ fontSize: '11px', fontWeight: 400 }}>km/h</span>
                </div>
              </div>
              <div>
                <div className="incident-meta-k">Length</div>
                <div className="mono" style={{ fontSize: '18px', fontWeight: 700, marginTop: 2 }}>
                  {route.lengthKm} <span style={{ fontSize: '11px', fontWeight: 400 }}>km</span>
                </div>
              </div>
              <div>
                <div className="incident-meta-k">Speed Limit Range</div>
                <div className="mono" style={{ fontSize: '15px', fontWeight: 700, marginTop: 4 }}>
                  {route.speedLimit}
                </div>
              </div>
            </div>
            <div style={{ background: 'var(--bg-subcard)', padding: '10px 12px', borderRadius: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>Segment ID ({route.segmentIds.length})</span>
                {route.segmentIds.length > 12 && (
                  <button
                    type="button"
                    className="segment-toggle-btn"
                    onClick={() => setSegmentsOpen((v) => !v)}
                  >
                    {segmentsOpen ? 'Show fewer ^' : `Show ${route.segmentIds.length - 12} more v`}
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 8px', fontFamily: 'Roboto Mono, monospace', fontSize: '11px', color: 'var(--text-accent)' }}>
                {shownSegs.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
            </div>
          </section>

          {/* Peak Traffic + Incidents & Roadworks */}
          <div className="tp-grid-2">
            <section className="widget-card">
              <h3 className="widget-title">Peak Traffic</h3>
              <div className="tp-grid-3">
                <div className="tp-gauge-box" style={{ background: 'var(--bg-subcard)', padding: '10px', borderRadius: '8px' }}>
                  <Sun size={16} color="var(--primary-400)" />
                  <span className="tp-gauge-sub">Morning</span>
                  <span className="mono" style={{ fontSize: '17px', fontWeight: 700 }}>4.5</span>
                  <span className="kpi-card-delta positive">↓ 41.3%</span>
                </div>
                <div className="tp-gauge-box" style={{ background: 'var(--bg-subcard)', padding: '10px', borderRadius: '8px' }}>
                  <Moon size={16} color="var(--primary-400)" />
                  <span className="tp-gauge-sub">Evening</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: 4 }}>17:00</span>
                </div>
                <div className="tp-gauge-box" style={{ background: 'var(--bg-subcard)', padding: '10px', borderRadius: '8px' }}>
                  <Clock size={16} color="var(--primary-400)" />
                  <span className="tp-gauge-sub">Off Peak</span>
                  <span className="mono" style={{ fontSize: '17px', fontWeight: 700 }}>4.3</span>
                  <span className="kpi-card-delta positive">↓ 41.7%</span>
                </div>
              </div>
            </section>

            <section className="widget-card">
              <h3 className="widget-title">Incidents & Roadworks</h3>
              <div className="news-item" style={{ padding: '9px' }} onClick={() => onOpenIncidentModal(SPECIAL_TRAFFIC_NEWS[0])}>
                <div className="news-body">
                  <div className="news-top-tags">
                    <div className="tag-row">
                      <span className="tdas-tag high">▲ High</span>
                      <span className="tdas-tag new">New</span>
                    </div>
                    <span className="ongoing-pill"><span className="ongoing-dot" /> 1h 20m</span>
                  </div>
                  <div className="news-title">Traffic Accident — {route.exits[1]?.name}</div>
                  <div className="news-footer">
                    <span className="news-time mono">28 Jul 2026 14:42</span>
                    <span className="news-link">View details <ChevronRight size={12} /></span>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Traffic Heatmap 24h Matrix (step_212.png) */}
          <section className="widget-card">
            <div className="widget-header">
              <h3 className="widget-title">Traffic Heatmap</h3>
              <button
                type="button"
                className="btn-pill-outline"
                style={{ height: '27px', fontSize: '11.5px', padding: '0 10px' }}
                onClick={() => onToast(`Exported ${route.name} Traffic Heatmap CSV.`)}
              >
                <Download size={12} /> Download CSV
              </button>
            </div>
            <div className="chart-legend-inline">
              {['Free-flow', 'Basically Free-flow', 'Slow-moving', 'Congested', 'Severely Congested'].map((lbl, idx) => (
                <span key={lbl} className="chart-legend-item">
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 2,
                      background: getTrafficColor(HEATMAP_LEVEL_KEYS[idx], colorAssistMode),
                    }}
                  />
                  {lbl}
                </span>
              ))}
            </div>
            <div style={{ position: 'relative' }} onMouseLeave={() => setHeatmapHover(null)}>
              {route.heatmapSegments.map((seg) => (
                <div key={seg.name} className="heatmap-grid-row">
                  <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {seg.name}
                  </span>
                  <span
                    className="mono"
                    style={{
                      fontSize: '10px',
                      background: 'var(--bg-subcard)',
                      border: '1px solid var(--border-default)',
                      borderRadius: '4px',
                      textAlign: 'center',
                      padding: '1px 3px',
                    }}
                  >
                    {seg.exit}
                  </span>
                  <div className="heatmap-cells">
                    {seg.levels.map((lvlIdx, hrIdx) => (
                      <div
                        key={hrIdx}
                        className="heatmap-cell"
                        style={{ background: getTrafficColor(HEATMAP_LEVEL_KEYS[lvlIdx], colorAssistMode) }}
                        onMouseEnter={() =>
                          setHeatmapHover({
                            road: seg.name,
                            time: `${String(hrIdx).padStart(2, '0')}:00`,
                            status: HEATMAP_LEVEL_KEYS[lvlIdx],
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div className="heatmap-grid-row" style={{ marginTop: 2 }}>
                <span />
                <span />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', color: 'var(--text-tertiary)', fontFamily: 'Roboto Mono, monospace' }}>
                  <span>00:00</span><span>04:00</span><span>08:00</span><span>12:00</span><span>16:00</span>
                </div>
              </div>
              {heatmapHover && (
                <div className="chart-tooltip" style={{ top: -8, right: 8 }}>
                  <strong>{heatmapHover.road}</strong> · <span className="mono">{heatmapHover.time}</span> · {heatmapHover.status}
                </div>
              )}
            </div>
          </section>

          {/* Traffic Trends Section (Live/Observed vs Historic Average Baseline & Forecast) */}
          <section className="widget-card" id="strategic-traffic-trends">
            <div className="widget-header">
              <h3 className="widget-title">Traffic Trends</h3>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {['Traffic Speed', 'Congestion Index', 'Journey Time'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTrendTab(tab)}
                    style={{
                      fontSize: '12px',
                      fontWeight: trendTab === tab ? 600 : 400,
                      color: trendTab === tab ? 'var(--text-accent)' : 'var(--text-tertiary)',
                      borderBottom: trendTab === tab ? '2px solid var(--primary-400)' : 'none',
                    }}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
            <div className="chart-legend-inline" style={{ marginBottom: '4px' }}>
              <span className="chart-legend-item"><span className="legend-dash-teal" /> {routeTf.timeModeLabel}</span>
              <span className="chart-legend-item"><span className="legend-dash-purple" /> Forecast</span>
              <span className="chart-legend-item"><span className="legend-box-hist" /> Historic Avg Baseline</span>
              {routeTf.timeMode === 'realtime' && (
                <span className="chart-legend-item"><span className="legend-dash-now" /> Now</span>
              )}
            </div>
            <svg viewBox="0 0 540 124" style={{ width: '100%', height: 'auto' }}>
              {(() => {
                // Anchor 48-slot speed profile to this route's speed & historic baseline
                const baseNowSpd = AVG_SPEED_TREND_24H.realtime[NOW_INDEX] || 38;
                const histNowSpd = AVG_SPEED_TREND_24H.historical[NOW_INDEX] || 40;
                const obsSpdScale = routeTf.speed / Math.max(10, baseNowSpd);
                const histSpdScale = routeTf.historicSpeed / Math.max(10, histNowSpd);

                const histSpd48 = AVG_SPEED_TREND_24H.historical.map((v) =>
                  Number(Math.max(10, Math.min(routeSpeedLim * 1.02, v * histSpdScale)).toFixed(1))
                );
                const fullSpd48 = AVG_SPEED_TREND_24H.forecast.map((v, i) => {
                  if (routeTf.timeMode === 'typical') return histSpd48[i];
                  return Number(Math.max(8, Math.min(routeSpeedLim * 1.08, v * obsSpdScale)).toFixed(1));
                });
                const rtSpd = fullSpd48.slice(0, NOW_INDEX + 1);

                let histSeries;
                let fcSeries;
                let rtSeries;
                let yMax;
                let yLabels;

                if (trendTab === 'Traffic Speed') {
                  histSeries = histSpd48;
                  fcSeries = fullSpd48;
                  rtSeries = rtSpd;
                  yMax = Math.max(routeSpeedLim + 10, 80);
                  yLabels = [0, Math.round(yMax / 2), yMax];
                } else if (trendTab === 'Congestion Index') {
                  histSeries = histSpd48.map((s) => computeCI(routeSpeedLim, s));
                  fcSeries = fullSpd48.map((s) => computeCI(routeSpeedLim, s));
                  rtSeries = rtSpd.map((s) => computeCI(routeSpeedLim, s));
                  yMax = Math.min(10, Math.max(3.5, Math.ceil(Math.max(...histSeries, ...fcSeries) * 1.15)));
                  yLabels = [0, Number((yMax / 2).toFixed(1)), yMax];
                } else {
                  // Journey Time (minutes) = (subLength / speed) * 60
                  histSeries = histSpd48.map((s) => Number(((subLength / Math.max(8, s)) * 60).toFixed(1)));
                  fcSeries = fullSpd48.map((s) => Number(((subLength / Math.max(8, s)) * 60).toFixed(1)));
                  rtSeries = rtSpd.map((s) => Number(((subLength / Math.max(8, s)) * 60).toFixed(1)));
                  yMax = Math.max(10, Math.ceil(Math.max(...histSeries, ...fcSeries) * 1.15));
                  yLabels = [0, Math.round(yMax / 2), yMax];
                }

                const padL = 28;
                const plotW = 500;
                const getX = (i) => padL + (i / 47) * plotW;
                const getY = (v) => 100 - (Math.min(yMax, Math.max(0, v)) / yMax) * 84;
                const toPath = (arr) =>
                  arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');

                const histMin = histSeries.map((v) => v * 0.91);
                const histMax = histSeries.map((v) => Math.min(yMax, v * 1.09));
                const histBand = `${histMax
                  .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
                  .join(' ')} ${histMin
                  .map((_, i) => `L ${getX(47 - i).toFixed(1)} ${getY(histMin[47 - i]).toFixed(1)}`)
                  .join(' ')} Z`;

                return (
                  <>
                    {yLabels.map((lbl, idx) => {
                      const y = 100 - (idx / 2) * 84;
                      return (
                        <g key={idx}>
                          <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeWidth="0.8" />
                          <text x={padL - 5} y={y + 3} textAnchor="end" fontSize="8.5" fill="var(--text-tertiary)" fontFamily="Roboto Mono, monospace">
                            {lbl}
                          </text>
                        </g>
                      );
                    })}
                    {/* Historic Average Baseline band + dashed line */}
                    <path d={histBand} fill="rgba(148, 163, 184, 0.18)" />
                    <path d={toPath(histSeries)} fill="none" stroke="rgba(148, 163, 184, 0.85)" strokeWidth="1.35" strokeDasharray="3 2" />
                    {/* Forecast dashed purple line */}
                    <path d={toPath(fcSeries)} fill="none" stroke="#9381F7" strokeWidth="1.45" strokeDasharray="4 3" />
                    {/* Observed solid teal line */}
                    <path d={toPath(routeTf.timeMode === 'realtime' ? rtSeries : fcSeries)} fill="none" stroke="#36AEC2" strokeWidth="2.1" />
                    {routeTf.timeMode === 'realtime' && (
                      <line x1={getX(NOW_INDEX)} y1="14" x2={getX(NOW_INDEX)} y2="100" stroke="#E06C9F" strokeWidth="1.2" />
                    )}
                    {[0, 8, 16, 24, 32, 40, 47].map((i) => (
                      <text key={i} x={getX(i)} y="116" textAnchor="middle" fontSize="8.5" fill="var(--text-tertiary)" fontFamily="Roboto Mono, monospace">
                        {TIME_LABELS[i]}
                      </text>
                    ))}
                  </>
                );
              })()}
            </svg>
          </section>
          </>
          )}
        </div>

        {/* Right Interactive Route Map with Exit Popover */}
        <div className="tp-right-map">
          <CsdiMapCanvas
            language={language}
            effectiveTheme={effectiveTheme}
            center={mapCenter}
            zoom={isIndividualMode ? 14 : 12.0}
            expanded={mapExpanded}
            onToggleExpand={() => setMapExpanded((v) => !v)}
            flyTarget={mapFlyTarget}
            onRenderLayers={renderRouteOnMap}
            renderDeps={[
              isIndividualMode,
              selectedIrnRoute?.routeId,
              nearbyIrnSegments.length,
              route.id,
              effectiveFrom,
              effectiveTo,
              timeMode,
              colorAssistMode,
            ]}
            trafficLayerOn={trafficLayerOn}
            onToggleTrafficLayer={() => setTrafficLayerOn((v) => !v)}
          >
            {!isIndividualMode && activeExitPopup && (
              <div className="exit-map-popover">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="exit-sign-badge">EXIT {activeExitPopup.exit.code}</span>
                  <button type="button" onClick={() => setActiveExitPopup(null)} style={{ color: 'var(--text-tertiary)' }}>
                    <X size={15} />
                  </button>
                </div>
                <div style={{ fontSize: '13px', fontWeight: 600 }}>{activeExitPopup.exit.name}</div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  Km {activeExitPopup.exit.km} · Live Speed <strong className="mono">{activeExitPopup.exit.speed} km/h</strong>
                </div>
                <button
                  type="button"
                  className="btn-pill-outline"
                  style={{ width: '100%', justifyContent: 'center', height: '32px' }}
                  disabled={activeExitPopup.idx >= exits.length - 1}
                  onClick={() => {
                    setFromIdx(activeExitPopup.idx);
                    if (effectiveTo <= activeExitPopup.idx) setToIdx(exits.length - 1);
                    setActiveExitPopup(null);
                  }}
                >
                  Set From
                </button>
                <button
                  type="button"
                  className="btn-pill-outline"
                  style={{ width: '100%', justifyContent: 'center', height: '32px' }}
                  disabled={activeExitPopup.idx <= effectiveFrom}
                  onClick={() => {
                    setToIdx(activeExitPopup.idx);
                    setActiveExitPopup(null);
                  }}
                >
                  Set To
                </button>
              </div>
            )}
          </CsdiMapCanvas>
        </div>
      </div>
    </div>
  );
}
