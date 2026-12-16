import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Plus,
  Minus,
  Maximize2,
  Minimize2,
  Layers,
  X,
  MapPin,
  Camera,
  SlidersHorizontal,
  Car,
  TrainFront,
  ParkingSquare,
  RefreshCw,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import {
  HK_ROAD_CORRIDORS,
  MTR_LINES,
  LIVE_TAXIS,
  TRAM_STOPS,
  TAXI_STANDS,
  PARKING_FACILITIES,
  HEATMAP_CELLS,
  TRAFFIC_LEVELS,
  getTrafficColor,
} from '../data/hkData';
import { applyTimeFrameMetrics, formatTransitDuration } from '../utils/trafficMetrics';

function getLocalizedCamDesc(cam, lang = 'EN') {
  if (!cam) return '';
  if (lang === 'TC') return cam.descriptionTc || cam.description || cam.name || '';
  if (lang === 'SC') return cam.descriptionSc || cam.description || cam.name || '';
  return cam.description || cam.name || '';
}

const getBasemaps = (lang = 'EN') => {
  const csdiLang = lang === 'EN' ? 'en' : 'tc';
  return {
    dark: {
      label: 'CSDI Dark (HK)',
      url: '/api/tiles/csdi-base/{z}/{x}/{y}.png',
      labelUrl: `/api/tiles/csdi-label/${csdiLang}/{z}/{x}/{y}.png`,
      subdomains: '',
      isCsdiDark: true,
    },
    light: {
      label: 'CSDI Light (HK)',
      url: '/api/tiles/csdi-base/{z}/{x}/{y}.png',
      labelUrl: `/api/tiles/csdi-label/${csdiLang}/{z}/{x}/{y}.png`,
      subdomains: '',
      isCsdiDark: false,
    },
    esriDark: {
      label: 'Esri Dark Slate',
      url: '/api/tiles/esri-dark/{z}/{y}/{x}',
      labelUrl: '/api/tiles/esri-dark-ref/{z}/{y}/{x}',
      subdomains: '',
      isCsdiDark: false,
    },
    satellite: {
      label: 'CSDI Aerial',
      url: '/api/tiles/csdi-imagery/{z}/{x}/{y}.png',
      labelUrl: `/api/tiles/csdi-label/${csdiLang}/{z}/{x}/{y}.png`,
      subdomains: '',
      isCsdiDark: false,
    },
  };
};

export default function HongKongMap({
  t,
  language = 'EN',
  effectiveTheme,
  colorAssistMode,
  incidents,
  selectedIncident,
  onSelectIncident,
  onOpenIncidentModal,
  onOpenIncidentImpact,
  selectedRoad,
  onSelectRoad,
  onSelectIrnRoute,
  highlightedLevel,
  liveWeather = null,
  liveTrafficSummary = null,
  timeMode: controlledTimeMode,
  onChangeTimeMode,
  mapExpanded,
  onToggleExpand,
  flyTarget,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const canvasRendererRef = useRef(null);
  const tileGroupRef = useRef(null);
  const irnGroupRef = useRef(null);
  const roadsGroupRef = useRef(null);
  const incidentsGroupRef = useRef(null);
  const cctvGroupRef = useRef(null);
  const weatherGroupRef = useRef(null);
  const heatmapGroupRef = useRef(null);
  const mtrGroupRef = useRef(null);
  const taxiGroupRef = useRef(null);
  const tramGroupRef = useRef(null);
  const parkingGroupRef = useRef(null);
  const taxiStandGroupRef = useRef(null);

  const [zoomLevel, setZoomLevel] = useState(12.2);
  const [irnSegments, setIrnSegments] = useState([]);
  const [cctvCameras, setCctvCameras] = useState([]);
  const [cctvStats, setCctvStats] = useState({ total: 1015, inViewport: 0 });
  const [viewportTick, setViewportTick] = useState(0);
  const [basemapId, setBasemapId] = useState(effectiveTheme === 'light' ? 'light' : 'dark');
  const [localTimeMode, setLocalTimeMode] = useState('realtime');
  const timeMode = controlledTimeMode ?? localTimeMode;
  const setTimeMode = (val) => {
    setLocalTimeMode(val);
    if (onChangeTimeMode) onChangeTimeMode(val);
  };
  const [trafficLayerOn, setTrafficLayerOn] = useState(true);
  const [layersDrawerOpen, setLayersDrawerOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [selectedCctv, setSelectedCctv] = useState(null);
  const [incidentCamOverride, setIncidentCamOverride] = useState(null);
  const [snapshotTick, setSnapshotTick] = useState(() => Date.now());

  // Reset camera override whenever user picks a different Special Traffic News incident
  useEffect(() => {
    setIncidentCamOverride(null);
    setSnapshotTick(Date.now());
  }, [selectedIncident?.id]);

  const [layers, setLayers] = useState({
    incidents: true,
    cctv: true,
    weather: false,
    heatmap: false,
    mtr: false,
    liveTaxis: false,
    taxiStands: false,
    fleetTaxi: false,
    tramStops: false,
    parking: false,
  });

  // Auto-sync basemap when user toggles global Dark/Light theme
  useEffect(() => {
    setBasemapId((prev) => {
      if (effectiveTheme === 'light' && (prev === 'dark' || prev === 'esriDark')) return 'light';
      if (effectiveTheme === 'dark' && prev === 'light') return 'dark';
      return prev;
    });
  }, [effectiveTheme]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [22.285, 114.172],
      zoom: 12.2,
      zoomSnap: 0.2,
      zoomDelta: 0.6,
      zoomControl: false,
      attributionControl: false,
      minZoom: 10,
      maxZoom: 18,
    });

    canvasRendererRef.current = L.canvas({ padding: 0.35, tolerance: 9 });
    tileGroupRef.current = L.layerGroup().addTo(map);
    heatmapGroupRef.current = L.layerGroup().addTo(map);
    weatherGroupRef.current = L.layerGroup().addTo(map);
    mtrGroupRef.current = L.layerGroup().addTo(map);
    irnGroupRef.current = L.layerGroup().addTo(map);
    roadsGroupRef.current = L.layerGroup().addTo(map);
    taxiStandGroupRef.current = L.layerGroup().addTo(map);
    tramGroupRef.current = L.layerGroup().addTo(map);
    parkingGroupRef.current = L.layerGroup().addTo(map);
    taxiGroupRef.current = L.layerGroup().addTo(map);
    cctvGroupRef.current = L.layerGroup().addTo(map);
    incidentsGroupRef.current = L.layerGroup().addTo(map);

    map.on('zoomend', () => {
      setZoomLevel(Number(map.getZoom().toFixed(1)));
    });
    map.on('moveend', () => {
      setViewportTick((t) => t + 1);
    });

    mapRef.current = map;
    setViewportTick(1);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Revalidate map size when expanding/collapsing widget column
  useEffect(() => {
    const timer = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 180);
    return () => clearTimeout(timer);
  }, [mapExpanded]);

  // Update Basemap Tile Layer (Lands Dept CSDI + Language Labels, maxNativeZoom: 12 for crisp upscaling)
  useEffect(() => {
    const group = tileGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const basemaps = getBasemaps(language);
    const bm = basemaps[basemapId] || basemaps.dark;
    L.tileLayer(bm.url, {
      subdomains: bm.subdomains,
      maxZoom: 19,
      maxNativeZoom: 12,
    }).addTo(group);

    if (bm.labelUrl) {
      L.tileLayer(bm.labelUrl, {
        maxZoom: 19,
        maxNativeZoom: 12,
        opacity: 0.94,
      }).addTo(group);
    }
  }, [basemapId, language]);

  // Fly to target when requested (search, incident click, tunnel click, IRN route select)
  useEffect(() => {
    if (!flyTarget || !mapRef.current) return;
    mapRef.current.flyTo([flyTarget.lat, flyTarget.lng], flyTarget.zoom || 14, {
      duration: 0.75,
    });
  }, [flyTarget]);

  // Stream real Hong Kong IRN FGDB road segments inside active viewport
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !trafficLayerOn) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const b = map.getBounds();
        const z = map.getZoom();
        const url = `/api/irn/network?minLat=${b.getSouth().toFixed(4)}&maxLat=${b.getNorth().toFixed(4)}&minLng=${b.getWest().toFixed(4)}&maxLng=${b.getEast().toFixed(4)}&zoom=${z.toFixed(1)}`;
        const resp = await fetch(url);
        if (resp.ok && !cancelled) {
          const data = await resp.json();
          setIrnSegments(data.segments || []);
        }
      } catch {
        // ignore transient network errors
      }
    }, 160);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [viewportTick, trafficLayerOn]);

  // Render Clickable Hong Kong IRN Road Network + Selected Road Highlight
  useEffect(() => {
    const irnGroup = irnGroupRef.current;
    const group = roadsGroupRef.current;
    if (!irnGroup || !group) return;
    irnGroup.clearLayers();
    group.clearLayers();
    if (!trafficLayerOn) return;

    const shiftLevel = (lvl, mode) => {
      const order = ['free', 'light', 'slow', 'congested', 'severe'];
      const idx = order.indexOf(lvl);
      if (mode === 'realtime') return lvl;
      if (mode === 'historical') return order[Math.max(0, idx - 1)];
      if (mode === 'forecast15') return order[Math.min(4, idx + (idx < 3 ? 1 : 0))];
      if (mode === 'forecast30') return order[Math.min(4, idx + 1)];
      return lvl;
    };

    const renderer = canvasRendererRef.current;
    const selectedIrnId = selectedRoad?.isIrn ? selectedRoad.routeId : null;

    // 1. Render real IRN FGDB road segments (canvas renderer for 60fps & clickable hit area)
    irnSegments.forEach((seg) => {
      const tf = applyTimeFrameMetrics({
        speed: seg.avgSpeed,
        historicSpeed: seg.historicAvgSpeed,
        speedLimit: seg.speedLimit,
        lengthM: seg.lengthM,
        timeMode,
        seedKey: seg.routeId,
      });
      const levelKey = tf.level;
      const color = getTrafficColor(levelKey, colorAssistMode);
      const isSelected = selectedIrnId === seg.routeId;
      const isDimmed =
        (highlightedLevel && highlightedLevel !== levelKey) ||
        (selectedRoad && !isSelected);
      const livePill =
        seg.isLiveSpeed && timeMode === 'realtime'
          ? '<span style="background:rgba(32,169,116,0.22);color:#43c78f;padding:1px 4px;border-radius:3px;font-size:9px;font-weight:700;margin-left:4px;">LIVE TD</span>'
          : '<span style="background:rgba(242,169,59,0.18);color:#f7bc2d;padding:1px 4px;border-radius:3px;font-size:9px;font-weight:700;margin-left:4px;">EST</span>';

      const poly = L.polyline(seg.coords, {
        renderer,
        color,
        weight: isSelected ? 6 : seg.tier === 1 ? 3.8 : seg.tier === 2 ? 2.6 : 2.0,
        opacity: isDimmed ? 0.18 : seg.tier === 1 ? 0.9 : 0.72,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(irnGroup);

      poly.bindTooltip(
        `<div style="font-family:Roboto,sans-serif;font-size:12px;">
          <strong>${seg.name}</strong> <span style="font-family:Roboto Mono,monospace;color:#36aec2">ID ${seg.routeId}</span>${livePill}<br/>
          <span style="opacity:0.8">Speed:</span> <strong style="font-family:Roboto Mono,monospace">${tf.speed.toFixed(1)} km/h</strong>
          <span style="opacity:0.75">(Limit ${seg.speedLimit})</span> ·
          <span style="opacity:0.8">CI:</span> <strong style="font-family:Roboto Mono,monospace;color:${color}">${tf.congestionIndex.toFixed(2)}</strong><br/>
          <span style="opacity:0.8">Transit:</span> <strong style="font-family:Roboto Mono,monospace">${formatTransitDuration(tf.transitSec)}</strong>
          <span style="opacity:0.72">(${seg.lengthM}m · Hist ${tf.historicSpeed.toFixed(1)} km/h)</span>
        </div>`,
        { sticky: true, direction: 'top', opacity: 0.96 }
      );

      poly.on('click', () => {
        if (onSelectIrnRoute) {
          onSelectIrnRoute(seg.routeId);
        }
      });
    });

    // 2. Render glowing highlight halo for active selected IRN road (always on top!)
    if (selectedRoad?.isIrn && selectedRoad.coords?.length >= 2) {
      const selTf = applyTimeFrameMetrics({
        speed: selectedRoad.avgSpeed,
        historicSpeed: selectedRoad.historicAvgSpeed,
        speedLimit: selectedRoad.speedLimit,
        lengthM: selectedRoad.lengthM,
        timeMode,
        seedKey: selectedRoad.routeId,
      });
      const color = getTrafficColor(selTf.level, colorAssistMode);
      L.polyline(selectedRoad.coords, {
        color: '#36AEC2',
        weight: 14,
        opacity: 0.48,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
      L.polyline(selectedRoad.coords, {
        color,
        weight: 6,
        opacity: 1,
        lineCap: 'round',
        lineJoin: 'round',
      })
        .bindTooltip(
          `<strong>${selectedRoad.name}</strong> (ROUTE_ID ${selectedRoad.routeId}) · ${selTf.speed.toFixed(1)} km/h · CI ${selTf.congestionIndex.toFixed(2)}`,
          { sticky: true }
        )
        .addTo(group);
    }

    // 3. Render Strategic Corridor overlay when selected (or subtle fallback before IRN finishes loading)
    if (selectedRoad && !selectedRoad.isIrn && selectedRoad.coords?.length >= 2) {
      const color = getTrafficColor(shiftLevel(selectedRoad.level, timeMode), colorAssistMode);
      L.polyline(selectedRoad.coords, {
        color: '#36AEC2',
        weight: 14,
        opacity: 0.42,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
      L.polyline(selectedRoad.coords, {
        color,
        weight: 6,
        opacity: 0.98,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
    } else if (irnSegments.length === 0) {
      HK_ROAD_CORRIDORS.forEach((road) => {
        const levelKey = shiftLevel(road.level, timeMode);
        const color = getTrafficColor(levelKey, colorAssistMode);
        const poly = L.polyline(road.coords, {
          color,
          weight: 4,
          opacity: 0.85,
          lineCap: 'round',
        }).addTo(group);
        poly.on('click', () => onSelectRoad(road));
      });
    }
  }, [irnSegments, trafficLayerOn, timeMode, colorAssistMode, selectedRoad, highlightedLevel, onSelectRoad, onSelectIrnRoute]);

  // Render Incident Markers
  useEffect(() => {
    const group = incidentsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.incidents) return;

    const getSevHex = (sev) => {
      if (sev === 'Severe') return '#B90E1F';
      if (sev === 'High') return '#EF4444';
      if (sev === 'Medium') return '#F2A93B';
      return '#36AEC2';
    };

    // Draw affected FGDB ROUTE_ID corridor polyline when an incident is selected
    if (selectedIncident) {
      const sevHex = getSevHex(selectedIncident.severity);
      const segs = (selectedIncident.affectedSegments || []).filter(
        (s) => Array.isArray(s.coords) && s.coords.length >= 2
      );
      segs.forEach((seg) => {
        L.polyline(seg.coords, {
          color: sevHex,
          weight: 12,
          opacity: 0.32,
          lineCap: 'round',
        }).addTo(group);
        L.polyline(seg.coords, {
          color: sevHex,
          weight: 5,
          opacity: 0.96,
          lineCap: 'round',
        })
          .bindTooltip(
            `<strong>${seg.roadName}</strong> · ROUTE_ID ${seg.routeId} (Impact: -${seg.speedDrop} km/h)`,
            { sticky: true }
          )
          .addTo(group);
      });
    }

    incidents.forEach((inc) => {
      const isSel = selectedIncident?.id === inc.id;
      const fill = getSevHex(inc.severity);
      const icon = L.divIcon({
        className: 'tdas-incident-marker',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        html: `<svg width="30" height="30" viewBox="0 0 32 32">
          <path d="M16 3L29 27H3L16 3Z" fill="${fill}" stroke="${isSel ? '#36AEC2' : '#FFFFFF'}" stroke-width="${isSel ? '2.8' : '2'}" stroke-linejoin="round"/>
          <rect x="14.9" y="11.5" width="2.2" height="8" rx="1" fill="#FFFFFF"/>
          <circle cx="16" cy="22.8" r="1.4" fill="#FFFFFF"/>
        </svg>`,
      });

      const marker = L.marker([inc.lat, inc.lng], { icon })
        .bindTooltip(
          `<strong>${inc.incidentNumber}</strong> · ${inc.category} (${inc.severity})<br/>${inc.location}`,
          { direction: 'top' }
        )
        .addTo(group);
      marker.on('click', () => {
        setSelectedCctv(null);
        onSelectIncident(inc);
      });
    });
  }, [incidents, layers.incidents, selectedIncident, onSelectIncident]);

  // Stream real FGDB Traffic Snapshot Camera Locations inside current viewport
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !layers.cctv) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const b = map.getBounds();
        const z = map.getZoom();
        const url = `/api/cctv/cameras?minLat=${b.getSouth().toFixed(4)}&maxLat=${b.getNorth().toFixed(4)}&minLng=${b.getWest().toFixed(4)}&maxLng=${b.getEast().toFixed(4)}&zoom=${z.toFixed(1)}`;
        const resp = await fetch(url);
        if (resp.ok && !cancelled) {
          const data = await resp.json();
          setCctvCameras(data.cameras || []);
          setCctvStats({ total: data.total || 1015, inViewport: data.inViewport || 0 });
        }
      } catch {
        // ignore transient network errors
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [viewportTick, layers.cctv]);

  // Render Live FGDB Traffic Snapshot Camera Markers (1,015 Locations)
  useEffect(() => {
    const group = cctvGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.cctv) return;

    const nearbySet = new Set((selectedIncident?.nearbyCameras || []).map((c) => c.key));
    const activeIncidentCamKey = incidentCamOverride?.key || selectedIncident?.nearbyCameras?.[0]?.key || selectedIncident?.cctvKey || null;
    const activeStandaloneKey = selectedCctv?.key || null;

    // Merge viewport cameras + guaranteed relevant incident cameras (deduplicated by key)
    const mergedMap = new Map();
    cctvCameras.forEach((c) => mergedMap.set(c.key, c));
    (selectedIncident?.nearbyCameras || []).forEach((c) => {
      if (!mergedMap.has(c.key)) mergedMap.set(c.key, c);
    });
    if (incidentCamOverride && !mergedMap.has(incidentCamOverride.key)) {
      mergedMap.set(incidentCamOverride.key, incidentCamOverride);
    }

    mergedMap.forEach((cam) => {
      const isSelected =
        (selectedIncident && activeIncidentCamKey === cam.key) ||
        (!selectedIncident && activeStandaloneKey === cam.key);
      const isNearby = Boolean(selectedIncident && nearbySet.has(cam.key));
      const size = isSelected ? 30 : isNearby ? 27 : 24;
      const borderCol = isSelected ? '#26D6B3' : isNearby ? '#F7BC2D' : 'rgba(255,255,255,0.85)';
      const bgCol = isSelected ? '#0A819B' : isNearby ? '#1B3A4B' : 'rgba(24, 36, 42, 0.9)';

      const icon = L.divIcon({
        className: 'tdas-cctv-marker',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${bgCol};border:${isSelected ? 2.5 : isNearby ? 2 : 1.5}px solid ${borderCol};display:flex;align-items:center;justify-content:center;color:#ffffff;box-shadow:${isSelected ? '0 0 0 4px rgba(38,214,179,0.35)' : '0 2px 6px rgba(0,0,0,0.45)'};">
          <svg width="${isSelected ? 14 : 12}" height="${isSelected ? 14 : 12}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/>
          </svg>
        </div>`,
      });

      const desc = getLocalizedCamDesc(cam, language);
      const marker = L.marker([cam.lat, cam.lng], {
        icon,
        zIndexOffset: isSelected ? 900 : isNearby ? 500 : 100,
      })
        .bindTooltip(
          `<div style="font-size:11.5px;line-height:1.35">
            <strong>${cam.key}</strong>${isNearby ? ' · <span style="color:#f7bc2d">Near Incident</span>' : ''}<br/>
            ${desc}<br/>
            <span style="opacity:0.75">${selectedIncident ? 'Click to view in incident popup' : 'Click for live traffic snapshot'}</span>
          </div>`,
          { direction: 'top', opacity: 0.96 }
        )
        .addTo(group);

      marker.on('click', () => {
        if (selectedIncident) {
          // Allow selecting ANY map camera to view inside the active Special Traffic News popup!
          setIncidentCamOverride({
            ...cam,
            snapshotUrl: cam.snapshotUrl || `/api/cctv/snapshot/${encodeURIComponent(cam.key)}`,
            fromMapSelection: true,
          });
          setSnapshotTick(Date.now());
        } else {
          setSelectedCctv({
            ...cam,
            snapshotUrl: cam.snapshotUrl || `/api/cctv/snapshot/${encodeURIComponent(cam.key)}`,
          });
          setSnapshotTick(Date.now());
        }
      });
    });
  }, [cctvCameras, layers.cctv, selectedIncident, incidentCamOverride, selectedCctv, language]);

  // Render Live HKO Gridded Rainfall Nowcast & Automatic Weather Stations Layer
  useEffect(() => {
    const group = weatherGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.weather || !liveWeather) return;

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
          fillOpacity: mm >= 5 ? 0.45 : 0.28,
        }
      )
        .bindTooltip(`HKO 30m Rainfall Nowcast: <strong>${mm} mm</strong> (${liveWeather.nowcast?.windowLabel})`, { sticky: true })
        .addTo(group);
    });

    (liveWeather.stations || [])
      .filter((st) => st.lat && st.lng)
      .forEach((st) => {
        const icon = L.divIcon({
          className: 'hko-wx-station-pin',
          iconSize: [54, 22],
          iconAnchor: [27, 11],
          html: `<div style="padding:2px 6px;border-radius:999px;background:rgba(13,26,35,0.9);border:1px solid #38bdf8;color:#e0f2fe;font-family:Roboto Mono,monospace;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.4);">${st.tempC != null ? `${st.tempC}°C` : '--'}</div>`,
        });
        L.marker([st.lat, st.lng], { icon })
          .bindTooltip(
            `<div style="font-size:11.5px;line-height:1.4"><strong>${st.place} (HKO)</strong><br/>Temp: <strong>${st.tempC ?? '--'}°C</strong>${
              st.windSpeedKmh != null ? `<br/>Wind: <strong>${st.windSpeedKmh} km/h ${st.windDirection || ''}</strong> (Gust ${st.windGustKmh ?? '--'})` : ''
            }</div>`,
            { direction: 'top' }
          )
          .addTo(group);
      });
  }, [layers.weather, liveWeather]);

  // Render Congestion Heatmap Grid (1.4.1.4 OpenLegend_Multiple)
  useEffect(() => {
    const group = heatmapGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.heatmap) return;

    HEATMAP_CELLS.forEach((cell) => {
      const fill =
        cell.intensity > 0.8
          ? '#D94F5C'
          : cell.intensity > 0.6
          ? '#F2A93B'
          : cell.intensity > 0.4
          ? '#0EA5E9'
          : '#0A819B';

      L.rectangle(cell.bounds, {
        color: 'rgba(255,255,255,0.16)',
        weight: 1,
        fillColor: fill,
        fillOpacity: 0.34,
      })
        .bindTooltip(`${cell.label} · Density ${(cell.intensity * 100).toFixed(0)}%`, { sticky: true })
        .addTo(group);
    });
  }, [layers.heatmap]);

  // Render MTR Lines & Stations
  useEffect(() => {
    const group = mtrGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.mtr) return;

    MTR_LINES.forEach((line) => {
      L.polyline(line.coords, {
        color: line.color,
        weight: 3.5,
        opacity: 0.85,
        dashArray: '6 4',
      })
        .bindTooltip(`MTR ${line.name}`, { sticky: true })
        .addTo(group);

      line.coords.forEach((pt) => {
        L.circleMarker(pt, {
          radius: 4.5,
          fillColor: '#FFFFFF',
          color: line.color,
          weight: 2.2,
          fillOpacity: 1,
        }).addTo(group);
      });
    });
  }, [layers.mtr]);

  // Render Live Taxis (with gentle live movement simulation when enabled!)
  useEffect(() => {
    const group = taxiGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.liveTaxis) return;

    let step = 0;
    const drawTaxis = () => {
      group.clearLayers();
      LIVE_TAXIS.forEach((tx, idx) => {
        const color =
          tx.type === 'Urban Red' ? '#EF4444' : tx.type === 'NT Green' ? '#20A974' : '#38BDF8';
        const dLat = Math.sin((step + idx * 1.4) * 0.4) * 0.0012;
        const dLng = Math.cos((step + idx * 1.1) * 0.4) * 0.0014;
        L.circleMarker([tx.lat + dLat, tx.lng + dLng], {
          radius: 5.5,
          fillColor: color,
          color: '#FFFFFF',
          weight: 1.5,
          fillOpacity: 0.95,
        })
          .bindTooltip(`${tx.type} Taxi (${tx.plate}) · ${tx.speed} km/h · ${tx.status}`)
          .addTo(group);
      });
    };

    drawTaxis();
    const interval = setInterval(() => {
      step += 1;
      drawTaxis();
    }, 2600);

    return () => clearInterval(interval);
  }, [layers.liveTaxis]);

  // Render Taxi Stands & Fleet Stopping Places
  useEffect(() => {
    const group = taxiStandGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.taxiStands && !layers.fleetTaxi) return;

    TAXI_STANDS.forEach((st) => {
      L.circleMarker([st.lat, st.lng], {
        radius: 6,
        fillColor: '#F7BC2D',
        color: '#18242A',
        weight: 1.5,
        fillOpacity: 0.92,
      })
        .bindTooltip(`${st.name} (${st.bays} taxi bays)`)
        .addTo(group);
    });
  }, [layers.taxiStands, layers.fleetTaxi]);

  // Render Tram Stops
  useEffect(() => {
    const group = tramGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.tramStops) return;

    TRAM_STOPS.forEach((tr) => {
      L.circleMarker([tr.lat, tr.lng], {
        radius: 5,
        fillColor: '#00AD8E',
        color: '#FFFFFF',
        weight: 1.5,
        fillOpacity: 0.95,
      })
        .bindTooltip(`HK Tramways · ${tr.name}`)
        .addTo(group);
    });
  }, [layers.tramStops]);

  // Render Parking Facilities
  useEffect(() => {
    const group = parkingGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!layers.parking) return;

    PARKING_FACILITIES.forEach((pk) => {
      const icon = L.divIcon({
        className: 'tdas-parking-pin',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div style="width:24px;height:24px;border-radius:6px;background:#0A819B;border:1.5px solid #fff;color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.4)">P</div>`,
      });
      L.marker([pk.lat, pk.lng], { icon })
        .bindTooltip(`<strong>${pk.name}</strong><br/>Vacancy: <strong class="mono">${pk.vacant}</strong> / ${pk.total} spaces`)
        .addTo(group);
    });
  }, [layers.parking]);

  const toggleLayer = (key) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const scaleKm = zoomLevel >= 14 ? '500 m' : zoomLevel >= 12 ? '1 km' : '2 km';
  const basemapsObj = getBasemaps(language);
  const showCsdiDarkClass = Boolean(basemapsObj[basemapId]?.isCsdiDark);

  return (
    <section className={`map-stage ${showCsdiDarkClass ? 'csdi-dark-tiles' : ''}`} aria-label="Interactive Hong Kong Traffic Map">
      <div ref={mapElRef} className="leaflet-map-container" />

      {/* Top-Left Legend Toggle Pill (1.4.1.4) — shown when Incident Popover isn't covering top-left */}
      {!selectedIncident && (
        <div className="map-legend-tl">
          <button
            type="button"
            className="map-legend-pill"
            onClick={() => setLegendOpen((v) => !v)}
          >
            <span>Legend</span>
            <SlidersHorizontal size={14} />
          </button>

          {legendOpen && (
            <div className="map-legend-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600 }}>Active Map Legend</span>
                <button type="button" onClick={() => setLegendOpen(false)} style={{ color: 'var(--text-tertiary)' }}>
                  <X size={14} />
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px' }}>
                {TRAFFIC_LEVELS.map((lvl) => (
                  <div key={lvl.key} style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <span
                      style={{
                        width: 14,
                        height: 4,
                        borderRadius: 2,
                        background: getTrafficColor(lvl.key, colorAssistMode),
                      }}
                    />
                    <span style={{ color: 'var(--text-secondary)' }}>{lvl.label}</span>
                  </div>
                ))}
              </div>
              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '7px', display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <span style={{ color: '#EF4444' }}>▲</span> Traffic Incident Alert
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Camera size={12} /> Live TD CCTV Snapshot
                </div>
                {layers.mtr && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <TrainFront size={12} color="#53B7E8" /> MTR Rail Network
                  </div>
                )}
                {layers.liveTaxis && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Car size={12} color="#EF4444" /> Live Taxi GPS (Red / Green / Blue)
                  </div>
                )}
                {layers.parking && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <ParkingSquare size={12} color="#36AEC2" /> Car Park Real-time Vacancy
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 1.2.1.4 Floating Incident Detail Popover on Map with Live Traffic Snapshot Selector */}
      {selectedIncident && (() => {
        const nearbyCams = selectedIncident.nearbyCameras || [];
        const activeCam = incidentCamOverride || nearbyCams[0] || null;
        const activeSnapUrl = activeCam
          ? `${activeCam.snapshotUrl || `/api/cctv/snapshot/${encodeURIComponent(activeCam.key)}`}?t=${snapshotTick}`
          : selectedIncident.cctvImage;
        const activeCamTitle = activeCam
          ? getLocalizedCamDesc(activeCam, language)
          : selectedIncident.cctvTitle;
        const isMapOverride = Boolean(incidentCamOverride?.fromMapSelection);

        return (
          <div className="incident-map-popover" id="map-incident-popover" role="dialog" aria-label={selectedIncident.category}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 600 }}>{selectedIncident.category}</h3>
              <button
                type="button"
                className="widget-menu-btn"
                onClick={() => onSelectIncident(null)}
                aria-label="Close incident popover"
              >
                <X size={16} />
              </button>
            </div>

            <div className="news-top-tags">
              <div className="tag-row">
                <span className={`tdas-tag ${String(selectedIncident.severity || 'Medium').toLowerCase()}`}>
                  ▲ {selectedIncident.severity}
                </span>
                <span className={`tdas-tag ${selectedIncident.statusTag === 'New' ? 'new' : 'updated'}`}>
                  {selectedIncident.statusTag || 'Updated'}
                </span>
              </div>
              <span className={selectedIncident.ongoing !== false ? 'ongoing-pill' : 'iw-badge-cleared'}>
                {selectedIncident.ongoing !== false && <span className="ongoing-dot" />}
                {selectedIncident.ongoingText || selectedIncident.status}
              </span>
            </div>

            <div className="incident-cctv-box" style={{ position: 'relative' }}>
              <img
                id="incident-popover-snapshot-img"
                src={activeSnapUrl}
                alt={activeCamTitle}
              />
              <button
                type="button"
                id="btn-refresh-incident-snap"
                onClick={() => setSnapshotTick(Date.now())}
                title="Refresh live traffic snapshot"
                style={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  width: 24,
                  height: 24,
                  borderRadius: '6px',
                  background: 'rgba(13, 21, 26, 0.78)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={12} />
              </button>
              <div className="cctv-caption-overlay">
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeCamTitle}
                </span>
                <span className="mono" style={{ color: '#43c78f', flexShrink: 0 }}>
                  {activeCam ? `LIVE · ${activeCam.key}` : 'SNAPSHOT'}
                </span>
              </div>
            </div>

            {/* Interactive Camera Switcher (Nearby Relevant Cameras + Map Selection Support) */}
            {(nearbyCams.length > 0 || isMapOverride) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Camera size={11} color="var(--text-accent)" />
                    {isMapOverride
                      ? `Map Camera: ${activeCam?.key}`
                      : `Relevant Snapshots (${nearbyCams.length})`}
                  </span>
                  {isMapOverride ? (
                    <button
                      type="button"
                      id="btn-reset-nearest-cam"
                      onClick={() => {
                        setIncidentCamOverride(null);
                        setSnapshotTick(Date.now());
                      }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '10.5px', color: 'var(--text-accent)', fontWeight: 600 }}
                    >
                      <RotateCcw size={10} /> Nearest
                    </button>
                  ) : (
                    <span>or click map camera</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', paddingBottom: '2px' }}>
                  {nearbyCams.slice(0, 5).map((cam) => {
                    const isAct = activeCam?.key === cam.key;
                    return (
                      <button
                        key={cam.key}
                        type="button"
                        id={`inc-cam-chip-${cam.key}`}
                        onClick={() => {
                          setIncidentCamOverride(cam);
                          setSnapshotTick(Date.now());
                          mapRef.current?.panTo([cam.lat, cam.lng], { animate: true, duration: 0.45 });
                        }}
                        className="mono"
                        style={{
                          fontSize: '10px',
                          padding: '3px 7px',
                          borderRadius: '999px',
                          whiteSpace: 'nowrap',
                          background: isAct ? 'rgba(10, 129, 155, 0.26)' : 'var(--bg-subcard)',
                          border: `1px solid ${isAct ? 'var(--primary-400)' : 'var(--border-default)'}`,
                          color: isAct ? 'var(--text-accent)' : 'var(--text-secondary)',
                          fontWeight: isAct ? 700 : 500,
                          cursor: 'pointer',
                        }}
                        title={getLocalizedCamDesc(cam, language)}
                      >
                        {cam.key} · {cam.distanceM < 1000 ? `${cam.distanceM}m` : `${(cam.distanceM / 1000).toFixed(1)}km`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '7px' }}>
              <MapPin size={15} color="var(--text-accent)" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '12.5px', fontWeight: 600 }}>{selectedIncident.location}</div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  {selectedIncident.subLocation}
                  {selectedIncident.primaryRouteId ? ` · ROUTE_ID ${selectedIncident.primaryRouteId}` : ''}
                </div>
              </div>
            </div>

            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '17px', maxHeight: '64px', overflowY: 'auto' }}>
              {selectedIncident.summary || selectedIncident.description}
            </p>

            <div className="incident-meta-grid">
              <div>
                <div className="incident-meta-k">System Incident No.</div>
                <div className="incident-meta-v mono">{selectedIncident.incidentNumber}</div>
              </div>
              <div>
                <div className="incident-meta-k">System Incident ID</div>
                <div className="incident-meta-v mono">{selectedIncident.incidentId}</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              {onOpenIncidentImpact && (
                <button
                  type="button"
                  id="btn-popover-open-41-impact"
                  className="btn-primary"
                  style={{ flex: 1, fontSize: '12px' }}
                  onClick={() => onOpenIncidentImpact(selectedIncident.id)}
                >
                  Impact & PT (4.1)
                </button>
              )}
              <button
                type="button"
                className={onOpenIncidentImpact ? 'btn-pill-outline' : 'btn-primary'}
                style={{ flex: onOpenIncidentImpact ? 0 : 1, whiteSpace: 'nowrap', fontSize: '12px' }}
                onClick={() => onOpenIncidentModal(selectedIncident)}
              >
                Details
              </button>
            </div>
          </div>
        );
      })()}

      {/* Floating Live Traffic Snapshot Preview Card (1,015 FGDB Locations) */}
      {selectedCctv && !selectedIncident && (
        <div className="cctv-map-popover" id="map-cctv-popover" role="dialog" aria-label={`Traffic Snapshot ${selectedCctv.key}`}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span className="mono" style={{ fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Camera size={13} color="var(--text-accent)" /> {selectedCctv.key}
              <span style={{ fontSize: '9.5px', padding: '1px 5px', borderRadius: '4px', background: 'rgba(32,169,116,0.22)', color: '#43c78f' }}>
                LIVE
              </span>
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <button
                type="button"
                id="btn-refresh-cctv-popover"
                onClick={() => setSnapshotTick(Date.now())}
                title="Refresh snapshot"
                style={{ color: 'var(--text-secondary)', padding: '2px' }}
              >
                <RefreshCw size={13} />
              </button>
              <button type="button" onClick={() => setSelectedCctv(null)} style={{ color: 'var(--text-tertiary)' }}>
                <X size={14} />
              </button>
            </div>
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-primary)', fontWeight: 500, marginBottom: '2px' }}>
            {getLocalizedCamDesc(selectedCctv, language)}
          </div>
          <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', marginBottom: '7px' }}>
            {selectedCctv.region} · {selectedCctv.district}
          </div>
          <div className="incident-cctv-box" style={{ height: '165px' }}>
            <img
              id="standalone-cctv-snapshot-img"
              src={`${selectedCctv.snapshotUrl || `/api/cctv/snapshot/${encodeURIComponent(selectedCctv.key)}`}?t=${snapshotTick}`}
              alt={getLocalizedCamDesc(selectedCctv, language)}
            />
            <div className="cctv-caption-overlay">
              <span className="mono">TD LIVE CCTV · {selectedCctv.key}</span>
              {selectedCctv.url && (
                <a
                  href={selectedCctv.url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: '#68c8d8', display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '10px' }}
                >
                  Source <ExternalLink size={10} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top-Right Circular Glass Map Controls (+, -, Expand, Layers) */}
      <div className="map-controls-tr">
        <div className="map-zoom-group">
          <button
            type="button"
            id="map-zoom-in"
            className="map-ctrl-btn"
            onClick={() => mapRef.current?.zoomIn()}
            title="Zoom in"
          >
            <Plus size={18} />
          </button>
          <div className="map-zoom-divider" />
          <button
            type="button"
            id="map-zoom-out"
            className="map-ctrl-btn"
            onClick={() => mapRef.current?.zoomOut()}
            title="Zoom out"
          >
            <Minus size={18} />
          </button>
        </div>

        <button
          type="button"
          id="map-expand-toggle"
          className={`map-ctrl-circle ${mapExpanded ? 'active' : ''}`}
          onClick={onToggleExpand}
          title={mapExpanded ? 'Show Dashboard Widgets' : 'Expand Map Full Width'}
        >
          {mapExpanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        </button>

        <button
          type="button"
          id="map-layers-btn"
          className={`map-ctrl-circle ${layersDrawerOpen ? 'active' : ''}`}
          onClick={() => setLayersDrawerOpen((v) => !v)}
          title="Map Layers"
        >
          <Layers size={17} />
        </button>
      </div>

      {/* 1.4 Map Layers Floating Drawer */}
      {layersDrawerOpen && (
        <div className="map-layers-drawer">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '14px', fontWeight: 600 }}>Map Layers</span>
            <button type="button" onClick={() => setLayersDrawerOpen(false)} style={{ color: 'var(--text-tertiary)' }}>
              <X size={15} />
            </button>
          </div>

          <div className="layer-section-title">Basemap Style</div>
          <div className="basemap-grid">
            {Object.entries(basemapsObj).map(([id, bm]) => (
              <button
                key={id}
                type="button"
                className={`basemap-chip ${basemapId === id ? 'active' : ''}`}
                onClick={() => setBasemapId(id)}
              >
                {bm.label}
              </button>
            ))}
          </div>

          <div className="layer-section-title">Traffic & Monitoring</div>
          <label className="layer-check-row">
            <input type="checkbox" checked={trafficLayerOn} onChange={() => setTrafficLayerOn((v) => !v)} />
            <span>Live Traffic Speed Corridors</span>
          </label>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.incidents} onChange={() => toggleLayer('incidents')} />
            <span>Special Traffic Incidents</span>
          </label>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.cctv} onChange={() => toggleLayer('cctv')} />
            <span>
              Traffic Snapshot Images ({cctvStats.total.toLocaleString()} Live)
            </span>
          </label>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.weather} onChange={() => toggleLayer('weather')} />
            <span>HKO Weather Stations &amp; Rainfall Nowcast</span>
          </label>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.heatmap} onChange={() => toggleLayer('heatmap')} />
            <span>Congestion Density Heatmap</span>
          </label>

          <div className="layer-section-title">Public Transport & Facilities</div>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.mtr} onChange={() => toggleLayer('mtr')} />
            <span>MTR Lines and Stations</span>
          </label>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.liveTaxis} onChange={() => toggleLayer('liveTaxis')} />
            <span>Live Taxi Locations</span>
          </label>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.taxiStands} onChange={() => toggleLayer('taxiStands')} />
            <span>Taxi Stands & Pick-up/Drop-off Points</span>
          </label>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.fleetTaxi} onChange={() => toggleLayer('fleetTaxi')} />
            <span>Coordinate of Fleet Taxi Stopping Place</span>
          </label>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.tramStops} onChange={() => toggleLayer('tramStops')} />
            <span>Coordinate of Tram Stop Location</span>
          </label>
          <label className="layer-check-row">
            <input type="checkbox" checked={layers.parking} onChange={() => toggleLayer('parking')} />
            <span>Parking Vacancy</span>
          </label>
        </div>
      )}

      {/* Bottom-Center Floating Control & Legend Bar (Exact Figma V1.3 Match) */}
      <div className="map-bottom-bar">
        <div className="map-bar-top">
          <select
            id="map-time-mode"
            className="map-time-select"
            value={timeMode}
            onChange={(e) => setTimeMode(e.target.value)}
            aria-label="Traffic time mode"
          >
            <option value="realtime">Real-time</option>
            <option value="forecast15">+15 min Forecast</option>
            <option value="forecast30">+30 min Forecast</option>
            <option value="historical">Historical Avg</option>
          </select>

          <span className="map-bar-sep" />

          <div className="map-scale-inline">
            <span>Free-flow</span>
            <span className="map-scale-gradient" />
            <span>Congestion</span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={trafficLayerOn}
            aria-label="Toggle traffic flow overlay"
            className={`tdas-switch ${trafficLayerOn ? 'on' : ''}`}
            onClick={() => setTrafficLayerOn((v) => !v)}
          >
            <span className="tdas-switch-thumb" />
          </button>
        </div>

        <div className="map-bar-bottom">
          <span>
            {timeMode === 'realtime'
              ? liveTrafficSummary?.liveDetectorCount
                ? `Live TD Speeds (${liveTrafficSummary.liveDetectorCount.toLocaleString()} detectors) · ${liveTrafficSummary.meta?.updatedAtHkt || t.updatedLabel}`
                : `${t.liveNow} · ${t.updatedLabel}`
              : timeMode === 'historical'
              ? 'Historic average baseline (dummy) · CI = Speed Limit / Speed'
              : `AI Traffic Forecast (${timeMode === 'forecast15' ? '+15m' : '+30m'}) · Confidence 94%`}
          </span>
          {highlightedLevel && (
            <span style={{ color: 'var(--text-accent)', fontWeight: 600 }}>Filtered: {highlightedLevel}</span>
          )}
        </div>
      </div>

      {/* Bottom-Right Lands Department Attribution + Dynamic Scale & Zoom */}
      <div className="map-attribution-br">
        <span>{t.mapAttribution}</span>
        <span className="map-scale-bar">
          <span>{scaleKm}</span>
          <span className="map-scale-line" />
        </span>
        <span className="mono">Zoom {zoomLevel.toFixed(1)}</span>
      </div>
    </section>
  );
}
