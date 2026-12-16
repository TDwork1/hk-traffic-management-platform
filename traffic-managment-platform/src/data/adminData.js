// ============================================================================
// TDAS 6.0 Administrative Module (6.1 - 6.4) Hong Kong Operational Dataset
// System Health, Model Accuracy QA, User Directory & RBAC Role Matrix
// ============================================================================

export const ADMIN_DATA_FEEDS = [
  { id: 'feed-csdi-speed', name: 'CSDI Traffic Speed Map XML', source: 'DATA.GOV.HK / TD', latencyMs: 38, freshness: '8s ago', rate: '420 msg/s', uptime: 99.98, status: 'Healthy', bars: [99, 100, 100, 99, 100, 100, 100, 99] },
  { id: 'feed-detectors', name: 'TD Traffic Detectors (1,240 units)', source: 'CSDI Telemetry', latencyMs: 44, freshness: '12s ago', rate: '1,240 msg/s', uptime: 99.92, status: 'Healthy', bars: [100, 99, 100, 100, 98, 100, 100, 100] },
  { id: 'feed-hko', name: 'HKO Weather Warnings & Rainfall Grid', source: 'Hong Kong Observatory', latencyMs: 29, freshness: '15s ago', rate: '86 msg/s', uptime: 99.99, status: 'Healthy', bars: [100, 100, 100, 100, 100, 100, 100, 100] },
  { id: 'feed-bus', name: 'Franchised Bus Real-Time ETA (KMB/CTB/NLB)', source: 'DATA.GOV.HK API', latencyMs: 64, freshness: '6s ago', rate: '3,180 msg/s', uptime: 99.89, status: 'Healthy', bars: [99, 100, 98, 99, 100, 99, 100, 99] },
  { id: 'feed-gmb', name: 'Green Minibus (GMB) Live GPS Stream', source: 'TD GMB Open Data', latencyMs: 58, freshness: '9s ago', rate: '940 msg/s', uptime: 99.84, status: 'Healthy', bars: [98, 99, 100, 99, 99, 100, 99, 99] },
  { id: 'feed-mtr', name: 'MTR Heavy Rail & Light Rail Schedule Feed', source: 'MTR Open Data', latencyMs: 34, freshness: '11s ago', rate: '510 msg/s', uptime: 99.97, status: 'Healthy', bars: [100, 100, 100, 99, 100, 100, 100, 100] },
  { id: 'feed-parking', name: 'Car Park Vacancy & On-Street Meters', source: 'CSDI / TD Parking', latencyMs: 186, freshness: '42s ago', rate: '215 msg/s', uptime: 97.60, status: 'Degraded', bars: [99, 98, 96, 94, 92, 95, 97, 96] },
  { id: 'feed-stnb', name: 'Special Traffic News Bulletin (STNB)', source: 'ETCC Live Feed', latencyMs: 22, freshness: '4s ago', rate: '18 msg/s', uptime: 100.0, status: 'Healthy', bars: [100, 100, 100, 100, 100, 100, 100, 100] },
  { id: 'feed-lamppost', name: 'Multi-Functional Smart Lampposts (412 units)', source: 'OGCIO / CSDI', latencyMs: 74, freshness: '19s ago', rate: '612 msg/s', uptime: 99.45, status: 'Healthy', bars: [99, 99, 98, 99, 100, 99, 99, 99] },
  { id: 'feed-hketoll', name: 'HKeToll Tunnel Journey Time & Volume', source: 'TD Tunnel Ops', latencyMs: 41, freshness: '5s ago', rate: '780 msg/s', uptime: 99.95, status: 'Healthy', bars: [100, 100, 99, 100, 100, 100, 99, 100] },
];

export const SYSTEM_TELEMETRY_24H = {
  labels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
  latency: [28, 26, 25, 31, 56, 48, 42, 44, 49, 62, 45, 33],
  cpu: [31, 28, 27, 36, 68, 59, 54, 57, 63, 74, 56, 41],
  memory: [58, 57, 57, 59, 66, 65, 64, 65, 67, 71, 66, 61],
  throughput: [4.2, 3.6, 3.4, 7.8, 16.4, 14.8, 13.5, 14.1, 15.6, 18.2, 12.9, 8.4],
};

export const SYSTEM_CLUSTER_NODES = [
  { id: 'node-api', name: 'TDAS API Gateway Cluster', region: 'HK-GovCloud-A', cpu: 44, mem: 61, pods: '12 / 12', status: 'Healthy' },
  { id: 'node-gis', name: 'CSDI Map & GIS Tile Proxy', region: 'HK-GovCloud-A', cpu: 36, mem: 52, pods: '6 / 6', status: 'Healthy' },
  { id: 'node-tsdb', name: 'TimescaleDB Telemetry Store', region: 'HK-GovCloud-B', cpu: 62, mem: 74, pods: '4 / 4', status: 'Healthy' },
  { id: 'node-ml', name: 'ML Forecast & Risk Inference', region: 'HK-GPU-01', cpu: 71, mem: 69, pods: '8 / 8', status: 'Healthy' },
  { id: 'node-rpt', name: 'Report & Scheduled Export Worker', region: 'HK-GovCloud-B', cpu: 29, mem: 46, pods: '4 / 4', status: 'Healthy' },
];

export const SYSTEM_AUDIT_EVENTS = [
  { id: 'ev-1', time: '09:24:12', severity: 'Warning', service: 'Parking Vacancy Feed', message: 'Elevated response time (186ms) on CSDI metered parking endpoint; automatic retry cache active.' },
  { id: 'ev-2', time: '09:10:04', severity: 'Info', service: 'ML Inference Engine', message: 'Completed 15-minute Hong Kong speed & congestion forecast cycle across 2,840 segments (3.1s).' },
  { id: 'ev-3', time: '08:45:00', severity: 'Info', service: 'Report Worker', message: 'Dispatched scheduled Daily Traffic Monitoring Report (TD-RPT-DAILY) to 14 recipients.' },
  { id: 'ev-4', time: '08:12:38', severity: 'Info', service: 'CSDI Tile Proxy', message: 'Cache hit ratio reached 98.4% during AM peak traffic monitoring surge.' },
  { id: 'ev-5', time: '07:30:15', severity: 'Success', service: 'TimescaleDB Store', message: 'Automated overnight partition compression & backup verification passed (0 checksum errors).' },
  { id: 'ev-6', time: '06:55:21', severity: 'Info', service: 'Auth / RBAC Service', message: 'Role policy sync completed across 5 active TDAS roles (28 users).' },
];

// ============================================================================
// 6.2 Accuracy Dashboard Dataset
// ============================================================================

export const ACCURACY_MODELS = [
  { id: 'all', name: 'All TDAS Models', accuracy: 93.8, mape: 6.2, rmse: 2.84, r2: 0.964, precision: 94.6, recall: 91.2, etaWithin2m: 92.1 },
  { id: 'congestion', name: 'Congestion Index Forecast', accuracy: 94.4, mape: 5.6, rmse: 0.41, r2: 0.971, precision: 95.2, recall: 93.0, etaWithin2m: 92.8 },
  { id: 'speed', name: 'Corridor Speed Estimation', accuracy: 93.9, mape: 6.1, rmse: 2.68, r2: 0.968, precision: 94.1, recall: 92.4, etaWithin2m: 91.9 },
  { id: 'incident', name: 'Incident & Recovery Analytics', accuracy: 92.6, mape: 7.4, rmse: 6.12, r2: 0.941, precision: 94.6, recall: 91.2, etaWithin2m: 90.4 },
  { id: 'risk', name: 'Accident Risk Likelihood', accuracy: 91.8, mape: 8.2, rmse: 4.85, r2: 0.932, precision: 90.8, recall: 88.9, etaWithin2m: 89.6 },
  { id: 'pt_eta', name: 'Bus & GMB ETA Predictor', accuracy: 95.1, mape: 4.9, rmse: 1.42, r2: 0.976, precision: 96.0, recall: 94.5, etaWithin2m: 93.4 },
];

export const ACCURACY_CORRIDORS = [
  {
    id: 'cht',
    name: 'Cross-Harbour Tunnel (Hung Hom)',
    roadClass: 'Strategic Tunnel',
    groundTruth: 'HKeToll + Inductive Loop',
    predicted: 24.6,
    observed: 23.8,
    mae: 1.4,
    mape: 4.8,
    status: 'Pass',
    labels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
    predSeries: [52.0, 54.5, 53.8, 44.2, 19.2, 26.8, 31.4, 30.2, 24.5, 17.4, 32.0, 46.5],
    obsSeries: [51.2, 53.9, 54.2, 43.1, 18.1, 25.4, 32.1, 29.6, 23.2, 16.8, 31.0, 45.8],
  },
  {
    id: 'lcr',
    name: 'Lung Cheung Road (Wong Tai Sin)',
    roadClass: 'Primary Distributor',
    groundTruth: 'CSDI Radar Detector #101319',
    predicted: 59.4,
    observed: 57.2,
    mae: 2.1,
    mape: 5.4,
    status: 'Pass',
    labels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
    predSeries: [71.0, 72.4, 71.8, 65.0, 50.2, 58.6, 63.2, 62.0, 56.4, 47.5, 61.2, 68.0],
    obsSeries: [70.2, 71.9, 72.0, 64.1, 48.8, 56.9, 62.5, 60.4, 54.2, 45.9, 59.8, 67.4],
  },
  {
    id: 'tolo',
    name: 'Tolo Highway (Science Park)',
    roadClass: 'Expressway',
    groundTruth: 'TD Autotoll + Loop #108410',
    predicted: 74.2,
    observed: 75.8,
    mae: 1.9,
    mape: 3.9,
    status: 'Pass',
    labels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
    predSeries: [84.0, 85.2, 84.8, 79.5, 62.0, 72.4, 76.2, 75.8, 71.0, 59.8, 74.6, 81.5],
    obsSeries: [84.8, 86.0, 85.2, 80.1, 63.4, 73.9, 77.5, 76.4, 72.2, 61.5, 75.8, 82.2],
  },
  {
    id: 'gloucester',
    name: 'Gloucester Road (Wan Chai)',
    roadClass: 'Trunk Road',
    groundTruth: 'Floating Car + CCTV AI',
    predicted: 27.8,
    observed: 24.1,
    mae: 3.4,
    mape: 9.8,
    status: 'Review Required',
    labels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
    predSeries: [44.0, 45.2, 44.8, 38.0, 22.4, 26.8, 29.5, 28.4, 25.6, 20.8, 29.0, 39.2],
    obsSeries: [43.2, 44.8, 44.0, 36.2, 18.6, 23.4, 26.1, 25.0, 22.1, 17.5, 26.4, 37.8],
  },
  {
    id: 'wkh',
    name: 'West Kowloon Highway (Olympic)',
    roadClass: 'Expressway',
    groundTruth: 'CSDI Radar Detector #100902',
    predicted: 68.5,
    observed: 67.4,
    mae: 1.6,
    mape: 4.1,
    status: 'Pass',
    labels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
    predSeries: [78.0, 79.4, 79.0, 74.0, 58.6, 66.2, 70.4, 69.8, 65.4, 56.2, 69.0, 75.5],
    obsSeries: [77.4, 78.8, 78.6, 73.2, 57.5, 65.0, 69.5, 68.9, 64.2, 55.1, 68.1, 74.8],
  },
  {
    id: 'hirams',
    name: 'Hiram\'s Highway (Pak Sha Wan)',
    roadClass: 'Rural Trunk',
    groundTruth: 'Probe GPS + Manual Count',
    predicted: 41.2,
    observed: 35.8,
    mae: 4.1,
    mape: 11.4,
    status: 'Recalibrate',
    labels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
    predSeries: [52.0, 53.0, 52.5, 48.0, 36.4, 41.0, 43.2, 42.6, 39.8, 34.2, 42.5, 49.0],
    obsSeries: [51.0, 52.2, 51.8, 45.4, 31.2, 36.8, 38.4, 37.9, 34.5, 29.0, 38.2, 47.4],
  },
];

export const ACCURACY_RESIDUAL_BINS = [
  { bin: '<-6', count: 14 },
  { bin: '-6 to -4', count: 38 },
  { bin: '-4 to -2', count: 112 },
  { bin: '-2 to 0', count: 348 },
  { bin: '0 to +2', count: 374 },
  { bin: '+2 to +4', count: 126 },
  { bin: '+4 to +6', count: 41 },
  { bin: '>+6', count: 19 },
];

// ============================================================================
// 6.3 User Management Dataset
// ============================================================================

export const INITIAL_ADMIN_USERS = [
  { id: 'usr-01', name: 'William Chan', email: 'williamchan@td.gov.hk', department: 'Smart Mobility Division', roleId: 'super_admin', status: 'Active', mfa: true, lastLogin: 'Just now', initials: 'WC', color: '#0a819b' },
  { id: 'usr-02', name: 'Dr. Siu-Fong Lam', email: 'sflam@td.gov.hk', department: 'ETCC Operations Centre', roleId: 'etcc_officer', status: 'Active', mfa: true, lastLogin: '14 min ago', initials: 'SL', color: '#ef6572' },
  { id: 'usr-03', name: 'Kenneth Cheung', email: 'kcheung@td.gov.hk', department: 'Traffic Engineering (Kln)', roleId: 'traffic_engineer', status: 'Active', mfa: true, lastLogin: '42 min ago', initials: 'KC', color: '#36aec2' },
  { id: 'usr-04', name: 'Michelle Kwok', email: 'mkwok@td.gov.hk', department: 'Public Transport Branch', roleId: 'pt_analyst', status: 'Active', mfa: true, lastLogin: '1h ago', initials: 'MK', color: '#20a974' },
  { id: 'usr-05', name: 'Raymond Ho', email: 'rho@hko.gov.hk', department: 'Hong Kong Observatory', roleId: 'partner_viewer', status: 'Active', mfa: true, lastLogin: '2h ago', initials: 'RH', color: '#9381f7' },
  { id: 'usr-06', name: 'Claire Wong', email: 'cwong@td.gov.hk', department: 'Traffic Engineering (HK)', roleId: 'traffic_engineer', status: 'Active', mfa: true, lastLogin: '3h ago', initials: 'CW', color: '#38bdf8' },
  { id: 'usr-07', name: 'David Tsang', email: 'dtsang@td.gov.hk', department: 'ETCC Operations Centre', roleId: 'etcc_officer', status: 'Active', mfa: false, lastLogin: 'Yesterday, 22:18', initials: 'DT', color: '#f2a93b' },
  { id: 'usr-08', name: 'Grace Yip', email: 'gyip@td.gov.hk', department: 'Public Transport Branch', roleId: 'pt_analyst', status: 'Pending', mfa: false, lastLogin: 'Invite sent', initials: 'GY', color: '#26d6b3' },
  { id: 'usr-09', name: 'Vincent Leung', email: 'vleung@hyd.gov.hk', department: 'Highways Dept. Liaison', roleId: 'partner_viewer', status: 'Suspended', mfa: true, lastLogin: '12 Nov 2026', initials: 'VL', color: '#6c7d86' },
];

// ============================================================================
// 6.4 Role Management & RBAC Permission Matrix Dataset
// ============================================================================

export const RBAC_MODULES = [
  { id: 'dashboard', code: '1.0', name: 'Main Dashboard & CCTV', desc: 'KPI strip, interactive HK map, AI Mode, live CCTV snapshots' },
  { id: 'traffic', code: '2.0', name: 'Traffic Performance (2.1–2.5)', desc: 'Area/Road details, Strategic routes, CSDI infrastructure, comparison' },
  { id: 'transit', code: '3.0', name: 'Public Transport (3.1–3.4)', desc: 'MTTD stats, Bus/GMB routes, Taxi O-D analytics & live GPS vehicles' },
  { id: 'incident', code: '4.0', name: 'Incident & Weather (4.1–4.3)', desc: 'Incident impact drill-down, accident risk heatmap, HKO weather impact' },
  { id: 'analytics', code: '5.0', name: 'Data Query & Reports (5.1–5.2)', desc: '21-indicator flexible query builder, saved views, PDF/HTML report builder' },
  { id: 'admin', code: '6.0', name: 'Administrative (6.1–6.4)', desc: 'System health telemetry, ML accuracy QA, user accounts & RBAC roles' },
];

export const INITIAL_ADMIN_ROLES = [
  {
    id: 'super_admin',
    name: 'Super Admin',
    tier: 'System Full Access',
    color: '#0a819b',
    builtIn: true,
    geoScope: 'All 18 Hong Kong Districts',
    exportLimit: 'Unlimited (CSV / JSON / PDF / Raw API)',
    desc: 'Unrestricted access across all TDAS analytics, CCTV feeds, ML recalibration, user directory, and RBAC policies.',
    features: { cctv: true, aiMode: true, rawDetectors: true, scheduledReports: true },
    permissions: {
      dashboard: { view: true, analyze: true, export: true, manage: true },
      traffic: { view: true, analyze: true, export: true, manage: true },
      transit: { view: true, analyze: true, export: true, manage: true },
      incident: { view: true, analyze: true, export: true, manage: true },
      analytics: { view: true, analyze: true, export: true, manage: true },
      admin: { view: true, analyze: true, export: true, manage: true },
    },
  },
  {
    id: 'etcc_officer',
    name: 'ETCC Duty Officer',
    tier: 'Operations Command',
    color: '#ef6572',
    builtIn: true,
    geoScope: 'All 18 Hong Kong Districts',
    exportLimit: 'Up to 50,000 rows · Incident & Event PDF',
    desc: 'Emergency Transport Co-ordination Centre duty staff managing live incidents, weather advisories, CCTV, and post-action reports.',
    features: { cctv: true, aiMode: true, rawDetectors: false, scheduledReports: true },
    permissions: {
      dashboard: { view: true, analyze: true, export: true, manage: true },
      traffic: { view: true, analyze: true, export: true, manage: false },
      transit: { view: true, analyze: true, export: true, manage: false },
      incident: { view: true, analyze: true, export: true, manage: true },
      analytics: { view: true, analyze: true, export: true, manage: true },
      admin: { view: true, analyze: false, export: false, manage: false },
    },
  },
  {
    id: 'traffic_engineer',
    name: 'Traffic Engineer',
    tier: 'Technical Analyst',
    color: '#36aec2',
    builtIn: true,
    geoScope: 'All 18 Hong Kong Districts',
    exportLimit: 'Up to 100,000 rows · CSV / JSON / PDF',
    desc: 'Transport Department engineers conducting corridor diagnostics, CSDI infrastructure audits, accuracy QA checks, and flexible queries.',
    features: { cctv: true, aiMode: true, rawDetectors: true, scheduledReports: true },
    permissions: {
      dashboard: { view: true, analyze: true, export: true, manage: false },
      traffic: { view: true, analyze: true, export: true, manage: true },
      transit: { view: true, analyze: true, export: false, manage: false },
      incident: { view: true, analyze: true, export: true, manage: false },
      analytics: { view: true, analyze: true, export: true, manage: true },
      admin: { view: true, analyze: true, export: true, manage: false },
    },
  },
  {
    id: 'pt_analyst',
    name: 'PT Operations Analyst',
    tier: 'Transit Specialist',
    color: '#20a974',
    builtIn: true,
    geoScope: 'All 18 Districts · PT Corridors',
    exportLimit: 'Up to 50,000 rows · PT & MTTD Reports',
    desc: 'Public Transport Branch specialists monitoring franchised bus, GMB, taxi O-D demand, MTR/Light Rail/Tram stats, and service diversions.',
    features: { cctv: false, aiMode: true, rawDetectors: false, scheduledReports: true },
    permissions: {
      dashboard: { view: true, analyze: true, export: false, manage: false },
      traffic: { view: true, analyze: false, export: false, manage: false },
      transit: { view: true, analyze: true, export: true, manage: true },
      incident: { view: true, analyze: true, export: false, manage: false },
      analytics: { view: true, analyze: true, export: true, manage: false },
      admin: { view: false, analyze: false, export: false, manage: false },
    },
  },
  {
    id: 'partner_viewer',
    name: 'External / Partner Viewer',
    tier: 'Read-Only Agency',
    color: '#9381f7',
    builtIn: true,
    geoScope: 'Territory Summary Only (No CCTV)',
    exportLimit: 'Summary PDF Only',
    desc: 'Inter-departmental partners (HKO, Highways Dept, Police liaison) with read-only access to territory traffic & weather summaries.',
    features: { cctv: false, aiMode: false, rawDetectors: false, scheduledReports: false },
    permissions: {
      dashboard: { view: true, analyze: false, export: false, manage: false },
      traffic: { view: true, analyze: false, export: false, manage: false },
      transit: { view: true, analyze: false, export: false, manage: false },
      incident: { view: true, analyze: true, export: false, manage: false },
      analytics: { view: true, analyze: false, export: false, manage: false },
      admin: { view: false, analyze: false, export: false, manage: false },
    },
  },
];
