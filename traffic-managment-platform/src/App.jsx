import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import KpiStrip from './components/KpiStrip';
import WidgetsColumn from './components/WidgetsColumn';
import HongKongMap from './components/HongKongMap';
import AiModeView from './components/AiModeView';
import AreaTrafficDetail from './components/AreaTrafficDetail';
import RoadTrafficDetail from './components/RoadTrafficDetail';
import StrategicRoadOverview from './components/StrategicRoadOverview';
import TrafficInfrastructure from './components/TrafficInfrastructure';
import TrafficComparison from './components/TrafficComparison';
import PublicTransportOverview from './components/PublicTransportOverview';
import BusServicesView from './components/BusServicesView';
import GmbServicesView from './components/GmbServicesView';
import TaxiAnalyticsView from './components/TaxiAnalyticsView';
import IncidentsImpactView from './components/IncidentsImpactView';
import HistoricAccidentRiskView from './components/HistoricAccidentRiskView';
import WeatherImpactView from './components/WeatherImpactView';
import DataAnalyticsView from './components/DataAnalyticsView';
import ReportGenerationView from './components/ReportGenerationView';
import SystemHealthView from './components/SystemHealthView';
import AccuracyDashboardView from './components/AccuracyDashboardView';
import UserManagementView from './components/UserManagementView';
import RoleManagementView from './components/RoleManagementView';
import { CustomizeModal, IncidentDetailModal } from './components/Modals';
import {
  I18N,
  DEFAULT_KPIS,
  SPECIAL_TRAFFIC_NEWS,
  NOTIFICATIONS_LIST,
  WIDGET_CATALOG,
  attachDummyCctvImage,
} from './data/hkData';
import { HK_18_DISTRICTS, HK_STRATEGIC_ROUTES } from './data/trafficPerfData';
import { INITIAL_ADMIN_USERS, INITIAL_ADMIN_ROLES } from './data/adminData';
import { applyTimeFrameMetrics, getTimeModeLabel } from './utils/trafficMetrics';

const DEFAULT_KPI_IDS = DEFAULT_KPIS.map((k) => k.id);
const DEFAULT_WIDGET_ORDER = WIDGET_CATALOG.map((w) => w.id);

const TP_TABS = [
  { id: 'area', code: '2.1', label: 'Area Traffic Details' },
  { id: 'road', code: '2.2', label: 'Road Traffic Details' },
  { id: 'strategic', code: '2.3', label: 'Strategic Road Overview' },
  { id: 'infrastructure', code: '2.4', label: 'Traffic Infrastructure' },
  { id: 'comparison', code: '2.5', label: 'Traffic Comparison' },
];

const PT_TABS = [
  { id: 'overview', code: '3.1', label: 'General Public Transport Overview' },
  { id: 'bus', code: '3.2', label: 'Bus Services' },
  { id: 'gmb', code: '3.3', label: 'GMB Services' },
  { id: 'taxi', code: '3.4', label: 'Taxi Analytics' },
];

const INCIDENT_TABS = [
  { id: 'incidents', code: '4.1', label: 'Incidents & Impact' },
  { id: 'risk', code: '4.2', label: 'Historic & Accident Risks' },
  { id: 'weather', code: '4.3', label: 'Weather & Impact' },
];

const ANALYTICS_TABS = [
  { id: 'query', code: '5.1', label: 'Data Analytics (Query)' },
  { id: 'reports', code: '5.2', label: 'Report Generation' },
];

const ADMIN_TABS = [
  { id: 'health', code: '6.1', label: 'System Health' },
  { id: 'accuracy', code: '6.2', label: 'Accuracy Dashboard' },
  { id: 'users', code: '6.3', label: 'User Management' },
  { id: 'roles', code: '6.4', label: 'Role Management' },
];

function mapSearchDistrictToId(distName = '') {
  const n = distName.toLowerCase();
  if (n.includes('wan chai')) return 'wc';
  if (n.includes('central')) return 'cw';
  if (n.includes('southern') || n.includes('aberdeen') || n.includes('wong chuk hang')) return 'south';
  if (n.includes('eastern')) return 'east';
  if (n.includes('yau tsim')) return 'ytm';
  if (n.includes('kowloon city')) return 'kc';
  if (n.includes('kwun tong')) return 'kt';
  if (n.includes('sha tin')) return 'st';
  return 'wc';
}

export default function App() {
  const [activeNav, setActiveNav] = useState('dashboard'); // 'dashboard' | 'traffic' | 'transit' | 'incident' | 'analytics' | 'admin'
  const [activeTrafficTab, setActiveTrafficTab] = useState('area');
  const [activePtTab, setActivePtTab] = useState('overview');
  const [activeIncidentTab, setActiveIncidentTab] = useState('incidents');
  const [activeAnalyticsTab, setActiveAnalyticsTab] = useState('query');
  const [activeAdminTab, setActiveAdminTab] = useState('health');
  const [incidentDrilldownId, setIncidentDrilldownId] = useState(null);
  const [reportCustomBlock, setReportCustomBlock] = useState(null);
  const [adminUsers, setAdminUsers] = useState(INITIAL_ADMIN_USERS);
  const [adminRoles, setAdminRoles] = useState(INITIAL_ADMIN_ROLES);
  const [tpDistrictId, setTpDistrictId] = useState('wc');
  const [tpRouteId, setTpRouteId] = useState('route-1');
  const [tpInfraCategory, setTpInfraCategory] = useState('all');

  const [language, setLanguage] = useState('EN');
  const [themeMode, setThemeMode] = useState('dark');
  const [grayscaleMode, setGrayscaleMode] = useState(false);
  const [colorAssistMode, setColorAssistMode] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoad, setSelectedRoad] = useState(null);
  const [selectedIrnRoute, setSelectedIrnRoute] = useState(null);
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [modalIncident, setModalIncident] = useState(null);
  const [highlightedLevel, setHighlightedLevel] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [flyTarget, setFlyTarget] = useState(null);

  const [aiModeOpen, setAiModeOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [visibleKpiIds, setVisibleKpiIds] = useState(DEFAULT_KPI_IDS);
  const [widgetOrder, setWidgetOrder] = useState(DEFAULT_WIDGET_ORDER);
  const [visibleWidgetIds, setVisibleWidgetIds] = useState(DEFAULT_WIDGET_ORDER);
  const [notifications, setNotifications] = useState(NOTIFICATIONS_LIST);
  const [toastMsg, setToastMsg] = useState(null);

  // Live Hong Kong Transport Department Special Traffic News (Real-time XML feed)
  const [liveIncidents, setLiveIncidents] = useState(SPECIAL_TRAFFIC_NEWS);
  const [stnMeta, setStnMeta] = useState({
    total: SPECIAL_TRAFFIC_NEWS.length,
    activeCount: SPECIAL_TRAFFIC_NEWS.length,
    xmlFetched: false,
    fetchedAtHkt: '',
    severityCounts: {},
  });

  const effectiveTheme =
    themeMode === 'system'
      ? window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : themeMode;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', effectiveTheme);
  }, [effectiveTheme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-color-assist', String(colorAssistMode));
  }, [colorAssistMode]);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const tmr = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(tmr);
  }, [toastMsg]);

  const fetchLiveStn = useCallback(
    async (force = false) => {
      try {
        const res = await fetch(`/api/special-traffic-news${force ? '?refresh=1' : ''}`);
        if (!res.ok) return;
        const data = await res.json();
        const hydrated = (data.incidents || []).map(attachDummyCctvImage);
        if (hydrated.length > 0) {
          setLiveIncidents(hydrated);
          setStnMeta({
            total: data.total ?? hydrated.length,
            activeCount: data.activeCount ?? hydrated.filter((i) => i.ongoing).length,
            xmlFetched: Boolean(data.xmlFetched),
            fetchedAtHkt: data.fetchedAtHkt || '',
            severityCounts: data.severityCounts || {},
          });
          // Sync top live Special Traffic News items into Sidebar notifications
          const liveNotifs = hydrated.slice(0, 3).map((inc) => ({
            id: `live-notif-${inc.id}`,
            title: `${inc.incidentNumber} · ${inc.category} (${inc.severity})`,
            body: `${inc.location} — ${inc.summary}`,
            time: inc.ongoingText,
            unread: inc.isNew,
            incidentId: inc.id,
          }));
          setNotifications((prev) => {
            const staticTail = prev.filter((n) => !String(n.id).startsWith('live-notif-'));
            return [...liveNotifs, ...staticTail];
          });
          if (force) {
            showToast(`Refreshed ${hydrated.length} live Special Traffic News bulletins from TD XML.`);
          }
        }
      } catch {
        // Keep last loaded incidents if transient network issue occurs
      }
    },
    [showToast]
  );

  // Live Hong Kong Observatory (HKO) Weather & Gridded Rainfall Nowcast
  const [liveWeather, setLiveWeather] = useState(null);

  const fetchLiveWeather = useCallback(
    async (force = false) => {
      try {
        const res = await fetch(`/api/weather/live${force ? '?refresh=1' : ''}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data?.current) {
          setLiveWeather(data);
          // Sync actual active HKO weather warnings into Sidebar notifications (remove stale dummy Red Rainstorm)
          const wxNotifs = (data.warnings || []).map((w) => ({
            id: `live-wx-${w.key}`,
            title: `HKO Warning: ${w.name}`,
            body: w.contents || `Active ${w.name} issued by Hong Kong Observatory.`,
            time: w.updateTime || data.current.updateTimeHkt,
            unread: true,
          }));
          setNotifications((prev) => {
            const cleaned = prev.filter(
              (n) =>
                !String(n.id).startsWith('live-wx-') &&
                !String(n.title || '').includes('Red Rainstorm Warning Signal Issued by HKO')
            );
            return [...wxNotifs, ...cleaned];
          });
          if (force) {
            showToast(
              `Synced live HKO weather: ${data.current.condition} ${data.current.tempC}°C (${data.warningCount} active warnings).`
            );
          }
        }
      } catch {
        // Keep last loaded weather if transient error occurs
      }
    },
    [showToast]
  );

  // Live Hong Kong TD Traffic Detector Road Speeds (irnAvgSpeed-all.xml) & Dashboard Time Mode
  const [liveTrafficSummary, setLiveTrafficSummary] = useState(null);
  const [dashboardTimeMode, setDashboardTimeMode] = useState('realtime');

  const fetchLiveTrafficSummary = useCallback(
    async (force = false) => {
      try {
        const res = await fetch(`/api/traffic/live-summary${force ? '?refresh=1' : ''}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data?.avgSpeedKmh) {
          setLiveTrafficSummary(data);
          if (force) {
            showToast(
              `Synced ${data.liveDetectorCount?.toLocaleString()} live TD speed detectors (${data.meta?.updatedAtHkt || 'HKT'}) — Avg ${data.avgSpeedKmh} km/h, CI ${data.avgCongestionIndex}`
            );
          }
        }
      } catch {
        // Keep last loaded summary on transient error
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchLiveTrafficSummary(false);
    const timer = setInterval(() => fetchLiveTrafficSummary(false), 120000);
    return () => clearInterval(timer);
  }, [fetchLiveTrafficSummary]);

  useEffect(() => {
    fetchLiveWeather(false);
    const timer = setInterval(() => fetchLiveWeather(false), 120000);
    return () => clearInterval(timer);
  }, [fetchLiveWeather]);

  useEffect(() => {
    fetchLiveStn(false);
    const timer = setInterval(() => fetchLiveStn(false), 60000);
    return () => clearInterval(timer);
  }, [fetchLiveStn]);

  // Dynamically update Territory KPI cards from live TD speed detectors (irnAvgSpeed-all.xml) + live STN
  const liveKpis = useMemo(() => {
    const activeCount = stnMeta.activeCount ?? liveIncidents.filter((i) => i.ongoing !== false).length;
    const sevHi = liveIncidents.filter((i) => i.severity === 'Severe' || i.severity === 'High').length;

    const baseSpd = liveTrafficSummary?.avgSpeedKmh ?? 53.5;
    const baseHistSpd = liveTrafficSummary?.historicAvgSpeedKmh ?? 48.5;
    const baseSpdLim = liveTrafficSummary?.avgSpeedLimitKmh ?? 65.1;
    const liveCount = liveTrafficSummary?.liveDetectorCount ?? 0;
    const feedHkt = liveTrafficSummary?.meta?.updatedAtHkt || '';

    const tf = applyTimeFrameMetrics({
      speed: baseSpd,
      historicSpeed: baseHistSpd,
      speedLimit: baseSpdLim,
      lengthM: 1000,
      timeMode: dashboardTimeMode,
      seedKey: 'hk-territory',
    });

    // Preserve network-level mean(limit/speed) Jensen ratio so forecast speed drops raise CI monotonically
    const liveMeanCI = liveTrafficSummary?.avgCongestionIndex ?? tf.congestionIndex;
    const histMeanCI = liveTrafficSummary?.historicAvgCI ?? tf.historicCI;
    const jensenScale = liveMeanCI / Math.max(0.5, baseSpdLim / Math.max(baseSpd, 5));

    const displayCI =
      dashboardTimeMode === 'realtime'
        ? liveMeanCI
        : dashboardTimeMode === 'historical'
        ? histMeanCI
        : Number(Math.min(10, Math.max(0.5, tf.congestionIndex * jensenScale)).toFixed(2));
    const displayCiDelta =
      dashboardTimeMode === 'realtime' && liveTrafficSummary?.ciDeltaPct != null
        ? liveTrafficSummary.ciDeltaPct
        : dashboardTimeMode === 'historical'
        ? 0
        : Number((((displayCI - histMeanCI) / Math.max(histMeanCI, 0.1)) * 100).toFixed(1));
    const displaySpd = tf.speed;
    const displaySpdDelta = dashboardTimeMode === 'historical' ? 0 : tf.speedDeltaPct;
    const modeTag = dashboardTimeMode === 'realtime' ? 'Live TD' : getTimeModeLabel(dashboardTimeMode);

    const amPeakCI = liveTrafficSummary?.trend24h?.congestion?.[4] ?? Number((displayCI * 1.18).toFixed(2));
    const amHistCI = liveTrafficSummary?.trend24h?.historicCongestion?.[4] ?? Number((histMeanCI * 1.15).toFixed(2));
    const amDelta = Number((((amPeakCI - amHistCI) / Math.max(amHistCI, 0.1)) * 100).toFixed(1));

    return DEFAULT_KPIS.map((k) => {
      if (k.id === 'congestion-index') {
        return {
          ...k,
          title: dashboardTimeMode === 'realtime' ? 'Congestion Index (Live)' : `Congestion Index (${modeTag})`,
          value: displayCI.toFixed(2),
          numericValue: displayCI,
          max: 4.0,
          delta:
            dashboardTimeMode === 'historical'
              ? 'Baseline'
              : `${Math.abs(displayCiDelta).toFixed(1)}%`,
          direction: dashboardTimeMode === 'historical' ? null : displayCiDelta >= 0 ? 'up' : 'down',
          sentiment:
            dashboardTimeMode === 'historical'
              ? 'neutral'
              : displayCiDelta >= 0
              ? 'negative'
              : 'positive',
          info: `Congestion Index = Speed Limit / Current Speed (${modeTag}). Derived from ${liveCount.toLocaleString()} live TD IRN traffic detectors (${feedHkt || 'HKT'}) vs historic baseline ${histMeanCI.toFixed(2)}.`,
        };
      }
      if (k.id === 'avg-speed') {
        return {
          ...k,
          title: dashboardTimeMode === 'realtime' ? 'Average Speed (Live)' : `Avg Speed (${modeTag})`,
          value: displaySpd.toFixed(1),
          unit: 'km/h',
          numericValue: displaySpd,
          max: 80,
          delta:
            dashboardTimeMode === 'historical'
              ? 'Baseline'
              : `${Math.abs(displaySpdDelta).toFixed(1)}%`,
          direction: dashboardTimeMode === 'historical' ? null : displaySpdDelta >= 0 ? 'up' : 'down',
          sentiment:
            dashboardTimeMode === 'historical'
              ? 'neutral'
              : displaySpdDelta >= 0
              ? 'positive'
              : 'negative',
          info: `Mean vehicle speed across ${liveCount.toLocaleString()} live TD detector segments (${feedHkt || 'HKT'}). Historic average baseline: ${tf.historicSpeed.toFixed(1)} km/h (avg limit ${baseSpdLim.toFixed(0)} km/h).`,
        };
      }
      if (k.id === 'morning-peak') {
        return {
          ...k,
          value: amPeakCI.toFixed(2),
          numericValue: amPeakCI,
          delta: `${Math.abs(amDelta).toFixed(1)}%`,
          direction: amDelta >= 0 ? 'up' : 'down',
          sentiment: amDelta >= 0 ? 'negative' : 'positive',
          info: `Morning Peak (08:00 HKT) Congestion Index (Speed Limit / Speed) = ${amPeakCI.toFixed(2)} vs historic average ${amHistCI.toFixed(2)}.`,
        };
      }
      if (k.id === 'active-incidents') {
        return {
          ...k,
          title: 'Active Incidents (Live)',
          value: String(activeCount),
          numericValue: activeCount,
          delta: sevHi > 0 ? `${sevHi} High/Sev` : 'Live TD XML',
          direction: sevHi > 0 ? 'up' : 'down',
          sentiment: sevHi > 0 ? 'negative' : 'positive',
          info: `Real-time Hong Kong Transport Department Special Traffic News (${liveIncidents.length} total bulletins, ${activeCount} ongoing, ${sevHi} Severe/High).`,
        };
      }
      return k;
    });
  }, [liveIncidents, stnMeta.activeCount, liveTrafficSummary, dashboardTimeMode]);

  const t = I18N[language] || I18N.EN;

  // Fetch & select a real Hong Kong IRN FGDB route by ROUTE_ID
  const handleSelectIrnRoute = useCallback(
    async (routeId, opts = {}) => {
      if (routeId == null) return;
      try {
        const res = await fetch(`/api/irn/route/${encodeURIComponent(routeId)}`);
        if (!res.ok) {
          showToast(`IRN ROUTE_ID ${routeId} not found.`);
          return;
        }
        const data = await res.json();
        const enriched = { ...data, isIrn: true };

        if (opts.openDetail || activeNav === 'traffic') {
          setSelectedIrnRoute(enriched);
          setActiveNav('traffic');
          setActiveTrafficTab('road');
          setAiModeOpen(false);
          setSearchQuery(`${enriched.name} (ID ${enriched.routeId})`);
          showToast(`Opened 2.2 Road Traffic Details for ${enriched.name} (ROUTE_ID ${enriched.routeId})`);
        } else {
          setActiveNav('dashboard');
          setAiModeOpen(false);
          setSelectedIncident(null);
          setSelectedDistrict(null);
          setSelectedRoad(enriched);
          setSearchQuery(`${enriched.name} (ID ${enriched.routeId})`);
          if (Array.isArray(enriched.centroid) && enriched.centroid.length === 2) {
            setFlyTarget({
              lat: enriched.centroid[0],
              lng: enriched.centroid[1],
              zoom: 14.5,
              ts: Date.now(),
            });
          }
          showToast(`Selected ${enriched.name} (ROUTE_ID ${enriched.routeId}) — click "More Details" to inspect full FGDB attributes`);
        }
      } catch {
        showToast(`Failed to load IRN ROUTE_ID ${routeId}.`);
      }
    },
    [activeNav, showToast]
  );

  // Deep-link helpers across Part 1, Part 2, and Part 3
  const openAreaDetail = useCallback((districtIdOrName) => {
    const found =
      HK_18_DISTRICTS.find((d) => d.id === districtIdOrName)?.id ||
      mapSearchDistrictToId(districtIdOrName);
    setTpDistrictId(found);
    setActiveNav('traffic');
    setActiveTrafficTab('area');
    setAiModeOpen(false);
  }, []);

  const openRoadDetail = useCallback(
    (roadOrRouteId, label, irnRouteObj = null) => {
      if (irnRouteObj) {
        setSelectedIrnRoute({ ...irnRouteObj, isIrn: true });
        setActiveNav('traffic');
        setActiveTrafficTab('road');
        setAiModeOpen(false);
        showToast(`Opened 2.2 Road Traffic Details for ${irnRouteObj.name} (ROUTE_ID ${irnRouteObj.routeId})`);
        return;
      }
      if (typeof roadOrRouteId === 'string' && roadOrRouteId.startsWith('irn-')) {
        handleSelectIrnRoute(Number(roadOrRouteId.slice(4)), { openDetail: true });
        return;
      }
      setSelectedIrnRoute(null);
      setTpRouteId(roadOrRouteId || 'route-1');
      setActiveNav('traffic');
      setActiveTrafficTab('road');
      setAiModeOpen(false);
      if (label) {
        showToast(`Opened 2.2 Road Traffic Details for ${label}`);
      }
    },
    [handleSelectIrnRoute, showToast]
  );

  const openStrategicOverview = useCallback(() => {
    setActiveNav('traffic');
    setActiveTrafficTab('strategic');
    setAiModeOpen(false);
  }, []);

  const openInfrastructure = useCallback((cat = 'all') => {
    setTpInfraCategory(cat);
    setActiveNav('traffic');
    setActiveTrafficTab('infrastructure');
    setAiModeOpen(false);
  }, []);

  const handleSelectTrafficTab = useCallback((tabId) => {
    setActiveNav('traffic');
    setActiveTrafficTab(tabId);
    setAiModeOpen(false);
    setSearchQuery('');
  }, []);

  const handleSelectPtTab = useCallback((tabId = 'overview') => {
    setActiveNav('transit');
    setActivePtTab(tabId);
    setAiModeOpen(false);
    setSearchQuery('');
  }, []);

  const handleSelectIncidentTab = useCallback((tabId = 'incidents', drilldownId = null) => {
    setActiveNav('incident');
    setActiveIncidentTab(tabId);
    setIncidentDrilldownId(drilldownId);
    setAiModeOpen(false);
    setSearchQuery('');
  }, []);

  const handleSelectAnalyticsTab = useCallback((tabId = 'query') => {
    setActiveNav('analytics');
    setActiveAnalyticsTab(tabId);
    setAiModeOpen(false);
    setSearchQuery('');
  }, []);

  const handleOpenReportWithQuery = useCallback((customBlock) => {
    setReportCustomBlock(customBlock);
    setActiveNav('analytics');
    setActiveAnalyticsTab('reports');
    setAiModeOpen(false);
    showToast(`Added "${customBlock.indicatorName}" to 5.2 Report Builder.`);
  }, [showToast]);

  const handleSelectAdminTab = useCallback((tabId = 'health') => {
    setActiveNav('admin');
    setActiveAdminTab(tabId);
    setAiModeOpen(false);
    setSearchQuery('');
  }, []);

  const handleSaveAdminUser = useCallback((userObj, isEdit) => {
    setAdminUsers((prev) =>
      isEdit ? prev.map((u) => (u.id === userObj.id ? userObj : u)) : [userObj, ...prev]
    );
    showToast(isEdit ? `Updated user account "${userObj.name}".` : `Created user account "${userObj.name}".`);
  }, [showToast]);

  const handleToggleUserStatus = useCallback((userId) => {
    setAdminUsers((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, status: u.status === 'Suspended' ? 'Active' : 'Suspended' } : u
      )
    );
    showToast('Updated user account access status.');
  }, [showToast]);

  const handleDeleteAdminUser = useCallback((userId) => {
    setAdminUsers((prev) => prev.filter((u) => u.id !== userId));
    showToast('Removed user account from TDAS directory.');
  }, [showToast]);

  const handleUpdateAdminRole = useCallback((roleObj) => {
    setAdminRoles((prev) => prev.map((r) => (r.id === roleObj.id ? roleObj : r)));
  }, []);

  const handleCreateAdminRole = useCallback((roleObj) => {
    setAdminRoles((prev) => [...prev, roleObj]);
  }, []);

  const handleDeleteAdminRole = useCallback((roleId) => {
    setAdminRoles((prev) => prev.filter((r) => r.id !== roleId));
    showToast('Deleted custom role.');
  }, [showToast]);

  const handleSelectNav = (navId) => {
    if (navId === 'dashboard') {
      setActiveNav('dashboard');
      setAiModeOpen(false);
      setSearchQuery('');
      return;
    }
    const partNames = {
      analytics: 'Part 5 — Analytics',
    };
    showToast(`${partNames[navId] || navId} is ready to be built once you share its Figma link!`);
  };

  const handleSelectRoad = useCallback(
    (road) => {
      setAiModeOpen(false);
      setSelectedIncident(null);
      setSelectedDistrict(null);
      setSearchQuery(road.name);
      if (activeNav === 'traffic') {
        openRoadDetail(road.roadId, road.name);
        return;
      }
      setActiveNav('dashboard');
      setSelectedRoad(road);
      const mid = road.coords[Math.floor(road.coords.length / 2)];
      setFlyTarget({ lat: mid[0], lng: mid[1], zoom: 13.8, ts: Date.now() });
    },
    [activeNav, openRoadDetail]
  );

  const handleSelectDistrict = useCallback(
    (dist) => {
      setAiModeOpen(false);
      setSelectedRoad(null);
      setSearchQuery(dist.name);
      if (activeNav === 'traffic') {
        openAreaDetail(dist.name);
        return;
      }
      setActiveNav('dashboard');
      setSelectedDistrict(dist);
      setFlyTarget({ lat: dist.lat, lng: dist.lng, zoom: dist.zoom, ts: Date.now() });
      showToast(`Focused map on ${dist.name} — click "More Details" to open 2.1 Area Traffic Details`);
    },
    [activeNav, openAreaDetail, showToast]
  );

  const handleSelectIncident = useCallback((inc) => {
    setSelectedIncident(inc);
    if (inc) {
      setFlyTarget({ lat: inc.lat, lng: inc.lng, zoom: 14.2, ts: Date.now() });
    }
  }, []);

  const handleSelectNotification = (notif) => {
    setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, unread: false } : n)));
    if (notif.incidentId) {
      const found =
        liveIncidents.find((i) => i.id === notif.incidentId) ||
        SPECIAL_TRAFFIC_NEWS.find((i) => i.id === notif.incidentId);
      if (found) {
        setActiveNav('dashboard');
        setAiModeOpen(false);
        handleSelectIncident(found);
        return;
      }
    }
    showToast(notif.title);
  };

  const handleToggleHighlightLevel = (levelKey) => {
    setHighlightedLevel((prev) => (prev === levelKey ? null : levelKey));
  };

  const handleHideWidget = (id) => {
    setVisibleWidgetIds((prev) => prev.filter((x) => x !== id));
    showToast('Widget hidden. Re-enable anytime via Customize.');
  };

  const handleMoveWidget = (idx, dir) => {
    setWidgetOrder((prev) => {
      const next = [...prev];
      const swap = idx + dir;
      if (swap < 0 || swap >= next.length) return prev;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };

  const handleFlyToLocation = (lat, lng, zoom, label) => {
    setFlyTarget({ lat, lng, zoom, ts: Date.now() });
    showToast(`Focused map on ${label}`);
  };

  // Compute dynamic header breadcrumb & page title
  const currentDistrictObj = HK_18_DISTRICTS.find((d) => d.id === tpDistrictId) || HK_18_DISTRICTS[0];
  const currentRouteObj =
    HK_STRATEGIC_ROUTES.find((r) => r.id === tpRouteId || r.roadId === tpRouteId) || HK_STRATEGIC_ROUTES[0];

  let headerBreadcrumb = t.systemSubtitle;
  let headerTitle = t.dashboard;
  if (activeNav === 'traffic') {
    if (activeTrafficTab === 'area') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Area Traffic Detail  /  ${currentDistrictObj.name}`;
      headerTitle = currentDistrictObj.name;
    } else if (activeTrafficTab === 'road') {
      headerBreadcrumb = selectedIrnRoute
        ? `${t.systemSubtitle}  /  Road Traffic Detail  /  ${selectedIrnRoute.name} (ROUTE_ID ${selectedIrnRoute.routeId})`
        : `${t.systemSubtitle}  /  Road Traffic Detail  /  ${currentRouteObj.name}`;
      headerTitle = 'Road Traffic Details';
    } else if (activeTrafficTab === 'strategic') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Traffic Performance`;
      headerTitle = 'Strategic Route';
    } else if (activeTrafficTab === 'infrastructure') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Traffic Performance`;
      headerTitle = 'Traffic Infrastructure';
    } else if (activeTrafficTab === 'comparison') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Traffic Performance`;
      headerTitle = 'Traffic Comparison';
    }
  } else if (activeNav === 'transit') {
    if (activePtTab === 'overview') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Public Transport`;
      headerTitle = 'General Public Transport Overview';
    } else if (activePtTab === 'bus') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Bus Service`;
      headerTitle = 'Bus Service';
    } else if (activePtTab === 'gmb') {
      headerBreadcrumb = `${t.systemSubtitle}  /  GMB Service`;
      headerTitle = 'GMB Service';
    } else if (activePtTab === 'taxi') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Public Transport`;
      headerTitle = 'Taxi Service Analytics';
    }
  } else if (activeNav === 'incident') {
    if (activeIncidentTab === 'incidents') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Incident & Weather`;
      headerTitle = 'Incident Analysis';
    } else if (activeIncidentTab === 'risk') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Incident & Weather`;
      headerTitle = 'Historic & Accident Risks';
    } else if (activeIncidentTab === 'weather') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Incident & Weather`;
      headerTitle = 'Weather Impact';
    }
  } else if (activeNav === 'analytics') {
    if (activeAnalyticsTab === 'query') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Data Query`;
      headerTitle = 'Data Query';
    } else if (activeAnalyticsTab === 'reports') {
      headerBreadcrumb = `${t.systemSubtitle}  /  Analytics & Reports`;
      headerTitle = 'Report Generation';
    }
  } else if (activeNav === 'admin') {
    headerBreadcrumb = `${t.systemSubtitle}  /  Administrative`;
    if (activeAdminTab === 'health') headerTitle = 'System Health Dashboard';
    else if (activeAdminTab === 'accuracy') headerTitle = 'Accuracy Dashboard';
    else if (activeAdminTab === 'users') headerTitle = 'User Management';
    else if (activeAdminTab === 'roles') headerTitle = 'Role Management';
  }

  return (
    <div className={`app-shell ${grayscaleMode ? 'grayscale-mode' : ''}`}>
      <Sidebar
        t={t}
        activeNav={activeNav}
        activeTrafficTab={activeTrafficTab}
        activePtTab={activePtTab}
        activeIncidentTab={activeIncidentTab}
        activeAnalyticsTab={activeAnalyticsTab}
        activeAdminTab={activeAdminTab}
        onSelectNav={handleSelectNav}
        onSelectTrafficTab={handleSelectTrafficTab}
        onSelectPtTab={handleSelectPtTab}
        onSelectIncidentTab={handleSelectIncidentTab}
        onSelectAnalyticsTab={handleSelectAnalyticsTab}
        onSelectAdminTab={handleSelectAdminTab}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
        }
        onSelectNotification={handleSelectNotification}
        onToast={showToast}
      />

      <div className="main-workspace">
        <Header
          t={t}
          breadcrumb={headerBreadcrumb}
          pageTitle={headerTitle}
          showCustomize={activeNav === 'dashboard'}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onSelectRoad={handleSelectRoad}
          onSelectIrnRoute={handleSelectIrnRoute}
          onSelectDistrict={handleSelectDistrict}
          selectedRoad={selectedRoad}
          onClearRoad={() => {
            setSelectedRoad(null);
            setSelectedDistrict(null);
            setFlyTarget({ lat: 22.264, lng: 114.172, zoom: 12.2, ts: Date.now() });
          }}
          aiModeOpen={aiModeOpen}
          onToggleAiMode={() => setAiModeOpen((v) => !v)}
          onOpenCustomize={() => setCustomizeOpen(true)}
          language={language}
          onChangeLanguage={(lang) => {
            setLanguage(lang);
            showToast(`Language switched to ${lang === 'EN' ? 'English' : lang === 'TC' ? '繁體中文' : '简体中文'}`);
          }}
          themeMode={themeMode}
          onChangeThemeMode={setThemeMode}
          grayscaleMode={grayscaleMode}
          onToggleGrayscale={() => setGrayscaleMode((v) => !v)}
          colorAssistMode={colorAssistMode}
          onToggleColorAssist={() => setColorAssistMode((v) => !v)}
          liveWeather={liveWeather}
          onRefreshWeather={() => fetchLiveWeather(true)}
          onOpenWeatherImpact={() => handleSelectIncidentTab('weather')}
          onToast={showToast}
        />

        {/* Quick Sub-Navigation Tab Strip for 2.0 Traffic Performance */}
        {!aiModeOpen && activeNav === 'traffic' && (
          <nav className="tp-subnav-bar" aria-label="Traffic Performance Sections">
            <div className="tp-subnav-tabs">
              {TP_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  id={`tp-tab-${tab.id}`}
                  className={`tp-subnav-tab ${activeTrafficTab === tab.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTrafficTab(tab.id);
                    setSearchQuery('');
                  }}
                >
                  <span className="tp-subnav-code">{tab.code}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="news-link"
              onClick={() => {
                setActiveNav('dashboard');
                setSearchQuery('');
              }}
              style={{ fontSize: '12px', whiteSpace: 'nowrap' }}
            >
              ← Back to 1.0 Dashboard
            </button>
          </nav>
        )}

        {/* Quick Sub-Navigation Tab Strip for 3.0 Public Transport */}
        {!aiModeOpen && activeNav === 'transit' && (
          <nav className="tp-subnav-bar" aria-label="Public Transport Sections">
            <div className="tp-subnav-tabs">
              {PT_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  id={`pt-tab-${tab.id}`}
                  className={`tp-subnav-tab ${activePtTab === tab.id ? 'active' : ''}`}
                  onClick={() => {
                    setActivePtTab(tab.id);
                    setSearchQuery('');
                  }}
                >
                  <span className="tp-subnav-code">{tab.code}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="news-link"
              onClick={() => {
                setActiveNav('dashboard');
                setSearchQuery('');
              }}
              style={{ fontSize: '12px', whiteSpace: 'nowrap' }}
            >
              ← Back to 1.0 Dashboard
            </button>
          </nav>
        )}

        {/* Quick Sub-Navigation Tab Strip for 4.0 Incident & Weather */}
        {!aiModeOpen && activeNav === 'incident' && (
          <nav className="tp-subnav-bar" aria-label="Incident and Weather Sections">
            <div className="tp-subnav-tabs">
              {INCIDENT_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  id={`iw-tab-${tab.id}`}
                  className={`tp-subnav-tab ${activeIncidentTab === tab.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveIncidentTab(tab.id);
                    setSearchQuery('');
                  }}
                >
                  <span className="tp-subnav-code">{tab.code}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="news-link"
              onClick={() => {
                setActiveNav('dashboard');
                setSearchQuery('');
              }}
              style={{ fontSize: '12px', whiteSpace: 'nowrap' }}
            >
              ← Back to 1.0 Dashboard
            </button>
          </nav>
        )}

        {/* Quick Sub-Navigation Tab Strip for 5.0 Data Query & Report Generation */}
        {!aiModeOpen && activeNav === 'analytics' && (
          <nav className="tp-subnav-bar" aria-label="Analytics and Reports Sections">
            <div className="tp-subnav-tabs">
              {ANALYTICS_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  id={`an-tab-${tab.id}`}
                  className={`tp-subnav-tab ${activeAnalyticsTab === tab.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveAnalyticsTab(tab.id);
                    setSearchQuery('');
                  }}
                >
                  <span className="tp-subnav-code">{tab.code}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="news-link"
              onClick={() => {
                setActiveNav('dashboard');
                setSearchQuery('');
              }}
              style={{ fontSize: '12px', whiteSpace: 'nowrap' }}
            >
              ← Back to 1.0 Dashboard
            </button>
          </nav>
        )}

        {/* Quick Sub-Navigation Tab Strip for 6.0 Administrative */}
        {!aiModeOpen && activeNav === 'admin' && (
          <nav className="tp-subnav-bar" aria-label="Administrative Sections">
            <div className="tp-subnav-tabs">
              {ADMIN_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  id={`adm-tab-${tab.id}`}
                  className={`tp-subnav-tab ${activeAdminTab === tab.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveAdminTab(tab.id);
                    setSearchQuery('');
                  }}
                >
                  <span className="tp-subnav-code">{tab.code}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="news-link"
              onClick={() => {
                setActiveNav('dashboard');
                setSearchQuery('');
              }}
              style={{ fontSize: '12px', whiteSpace: 'nowrap' }}
            >
              ← Back to 1.0 Dashboard
            </button>
          </nav>
        )}

        {aiModeOpen ? (
          <AiModeView onExitAiMode={() => setAiModeOpen(false)} />
        ) : activeNav === 'traffic' ? (
          <>
            {activeTrafficTab === 'area' && (
              <AreaTrafficDetail
                language={language}
                effectiveTheme={effectiveTheme}
                colorAssistMode={colorAssistMode}
                selectedDistrictId={tpDistrictId}
                onSelectDistrictId={setTpDistrictId}
                onOpenRoadDetail={openRoadDetail}
                onOpenIncidentModal={(inc) => setModalIncident(inc)}
                onOpenInfrastructure={openInfrastructure}
                onToast={showToast}
              />
            )}
            {activeTrafficTab === 'road' && (
              <RoadTrafficDetail
                language={language}
                effectiveTheme={effectiveTheme}
                colorAssistMode={colorAssistMode}
                selectedRouteId={tpRouteId}
                onSelectRouteId={(rid) => {
                  setSelectedIrnRoute(null);
                  setTpRouteId(rid);
                }}
                selectedIrnRoute={selectedIrnRoute}
                onSelectIrnRoute={(rid) => handleSelectIrnRoute(rid, { openDetail: true })}
                onClearIrnRoute={() => setSelectedIrnRoute(null)}
                liveTrafficSummary={liveTrafficSummary}
                onOpenIncidentModal={(inc) => setModalIncident(inc)}
                onToast={showToast}
              />
            )}
            {activeTrafficTab === 'strategic' && (
              <StrategicRoadOverview
                language={language}
                effectiveTheme={effectiveTheme}
                colorAssistMode={colorAssistMode}
                onOpenRouteDetail={openRoadDetail}
                onOpenIncidentModal={(inc) => setModalIncident(inc)}
                onToast={showToast}
              />
            )}
            {activeTrafficTab === 'infrastructure' && (
              <TrafficInfrastructure
                language={language}
                effectiveTheme={effectiveTheme}
                colorAssistMode={colorAssistMode}
                initialCategory={tpInfraCategory}
                onToast={showToast}
              />
            )}
            {activeTrafficTab === 'comparison' && (
              <TrafficComparison
                language={language}
                effectiveTheme={effectiveTheme}
                colorAssistMode={colorAssistMode}
                onOpenAreaDetail={openAreaDetail}
                onOpenRoadDetail={openRoadDetail}
                onOpenIncidentModal={(inc) => setModalIncident(inc)}
              />
            )}
          </>
        ) : activeNav === 'transit' ? (
          <>
            {activePtTab === 'overview' && (
              <PublicTransportOverview
                language={language}
                effectiveTheme={effectiveTheme}
                onSelectPtTab={handleSelectPtTab}
                onToast={showToast}
              />
            )}
            {activePtTab === 'bus' && (
              <BusServicesView
                language={language}
                effectiveTheme={effectiveTheme}
                onToast={showToast}
              />
            )}
            {activePtTab === 'gmb' && (
              <GmbServicesView
                language={language}
                effectiveTheme={effectiveTheme}
                onToast={showToast}
              />
            )}
            {activePtTab === 'taxi' && (
              <TaxiAnalyticsView
                language={language}
                effectiveTheme={effectiveTheme}
                onToast={showToast}
              />
            )}
          </>
        ) : activeNav === 'incident' ? (
          <>
            {activeIncidentTab === 'incidents' && (
              <IncidentsImpactView
                language={language}
                effectiveTheme={effectiveTheme}
                liveIncidents={liveIncidents}
                stnMeta={stnMeta}
                onRefreshStn={() => fetchLiveStn(true)}
                onOpenRoadDetail={openRoadDetail}
                initialIncidentId={incidentDrilldownId}
                onClearInitialIncident={() => setIncidentDrilldownId(null)}
                onToast={showToast}
              />
            )}
            {activeIncidentTab === 'risk' && (
              <HistoricAccidentRiskView
                language={language}
                effectiveTheme={effectiveTheme}
                onToast={showToast}
              />
            )}
            {activeIncidentTab === 'weather' && (
              <WeatherImpactView
                language={language}
                effectiveTheme={effectiveTheme}
                liveIncidents={liveIncidents}
                stnMeta={stnMeta}
                liveWeather={liveWeather}
                onRefreshWeather={() => fetchLiveWeather(true)}
                onOpenIncidentAnalysis={handleSelectIncidentTab}
                onToast={showToast}
              />
            )}
          </>
        ) : activeNav === 'analytics' ? (
          <>
            {activeAnalyticsTab === 'query' && (
              <DataAnalyticsView
                language={language}
                effectiveTheme={effectiveTheme}
                onOpenReportBuilder={handleOpenReportWithQuery}
                onToast={showToast}
              />
            )}
            {activeAnalyticsTab === 'reports' && (
              <ReportGenerationView
                initialCustomBlock={reportCustomBlock}
                onClearInitialCustomBlock={() => setReportCustomBlock(null)}
                onToast={showToast}
              />
            )}
          </>
        ) : activeNav === 'admin' ? (
          <>
            {activeAdminTab === 'health' && <SystemHealthView onToast={showToast} />}
            {activeAdminTab === 'accuracy' && <AccuracyDashboardView onToast={showToast} />}
            {activeAdminTab === 'users' && (
              <UserManagementView
                users={adminUsers}
                roles={adminRoles}
                onSaveUser={handleSaveAdminUser}
                onToggleStatus={handleToggleUserStatus}
                onDeleteUser={handleDeleteAdminUser}
                onOpenRoleManagement={() => setActiveAdminTab('roles')}
                onToast={showToast}
              />
            )}
            {activeAdminTab === 'roles' && (
              <RoleManagementView
                roles={adminRoles}
                users={adminUsers}
                onUpdateRole={handleUpdateAdminRole}
                onCreateRole={handleCreateAdminRole}
                onDeleteRole={handleDeleteAdminRole}
                onToast={showToast}
              />
            )}
          </>
        ) : (
          <main className="dashboard-content">
            <KpiStrip
              kpis={liveKpis}
              visibleKpiIds={visibleKpiIds}
              selectedRoad={selectedRoad}
              timeMode={dashboardTimeMode}
              colorAssistMode={colorAssistMode}
              onToast={showToast}
            />

            <div className="dashboard-split">
              <WidgetsColumn
                t={t}
                hidden={mapExpanded}
                widgetOrder={widgetOrder}
                visibleWidgetIds={visibleWidgetIds}
                onHideWidget={handleHideWidget}
                incidents={liveIncidents}
                stnMeta={stnMeta}
                onRefreshStn={() => fetchLiveStn(true)}
                liveTrafficSummary={liveTrafficSummary}
                timeMode={dashboardTimeMode}
                onRefreshLiveSpeeds={() => fetchLiveTrafficSummary(true)}
                selectedIncident={selectedIncident}
                onSelectIncident={handleSelectIncident}
                highlightedLevel={highlightedLevel}
                onToggleHighlightLevel={handleToggleHighlightLevel}
                selectedRoad={selectedRoad}
                onClearRoad={() => {
                  setSelectedRoad(null);
                  setSearchQuery('');
                  setFlyTarget({ lat: 22.264, lng: 114.172, zoom: 12.2, ts: Date.now() });
                }}
                selectedDistrict={selectedDistrict}
                onClearDistrict={() => {
                  setSelectedDistrict(null);
                  setSearchQuery('');
                  setFlyTarget({ lat: 22.264, lng: 114.172, zoom: 12.2, ts: Date.now() });
                }}
                onOpenAreaDetail={openAreaDetail}
                onOpenRoadDetail={openRoadDetail}
                onOpenStrategicOverview={openStrategicOverview}
                onOpenPublicTransport={handleSelectPtTab}
                onOpenIncidentAnalysis={handleSelectIncidentTab}
                onFlyToLocation={handleFlyToLocation}
                colorAssistMode={colorAssistMode}
                onToast={showToast}
              />

              <HongKongMap
                t={t}
                language={language}
                effectiveTheme={effectiveTheme}
                colorAssistMode={colorAssistMode}
                incidents={liveIncidents}
                selectedIncident={selectedIncident}
                onSelectIncident={handleSelectIncident}
                onOpenIncidentModal={(inc) => setModalIncident(inc)}
                onOpenIncidentImpact={(incId) => handleSelectIncidentTab('incidents', incId)}
                selectedRoad={selectedRoad}
                onSelectRoad={handleSelectRoad}
                onSelectIrnRoute={handleSelectIrnRoute}
                highlightedLevel={highlightedLevel}
                liveWeather={liveWeather}
                liveTrafficSummary={liveTrafficSummary}
                timeMode={dashboardTimeMode}
                onChangeTimeMode={setDashboardTimeMode}
                mapExpanded={mapExpanded}
                onToggleExpand={() => setMapExpanded((v) => !v)}
                flyTarget={flyTarget}
              />
            </div>
          </main>
        )}
      </div>

      {customizeOpen && (
        <CustomizeModal
          visibleKpiIds={visibleKpiIds}
          onToggleKpi={(id) =>
            setVisibleKpiIds((prev) =>
              prev.includes(id)
                ? prev.length > 1
                  ? prev.filter((x) => x !== id)
                  : prev
                : [...prev, id]
            )
          }
          widgetOrder={widgetOrder}
          visibleWidgetIds={visibleWidgetIds}
          onToggleWidget={(id) =>
            setVisibleWidgetIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
          onMoveWidget={handleMoveWidget}
          onResetDefaults={() => {
            setVisibleKpiIds(DEFAULT_KPI_IDS);
            setWidgetOrder(DEFAULT_WIDGET_ORDER);
            setVisibleWidgetIds(DEFAULT_WIDGET_ORDER);
            showToast('Dashboard layout reset to default.');
          }}
          onClose={() => setCustomizeOpen(false)}
        />
      )}

      {modalIncident && (
        <IncidentDetailModal
          incident={modalIncident}
          onClose={() => setModalIncident(null)}
          onOpenIncidentImpact={(incId) => handleSelectIncidentTab('incidents', incId)}
          onOpenRoadDetail={openRoadDetail}
        />
      )}

      {toastMsg && (
        <div className="tdas-toast" role="status">
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: 'var(--primary-400)',
              flexShrink: 0,
            }}
          />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
