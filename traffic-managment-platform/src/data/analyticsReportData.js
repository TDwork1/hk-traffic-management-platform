// ============================================================================
// TDAS 5.0 Analytics & Report Generation (5.1 & 5.2) Hong Kong Dataset
// Unifies all indicators from Parts 1–4 + 4 Premade TDAS Report Templates
// ============================================================================

export const QUERY_DOMAINS = [
  { id: 'network', label: 'Network Performance', count: 9 },
  { id: 'transit', label: 'Public Transport', count: 6 },
  { id: 'external', label: 'External Data', count: 6 },
];

export const QUERY_INDICATORS = {
  network: [
    { id: 'congestion_index', name: 'Congestion Index', unit: '/ 10', scaleMax: 10, defaultChart: 'gauge', cityAvg: 4.4, status: 'Slow-moving', desc: 'Composite 0–10 territory & district congestion index' },
    { id: 'avg_speed', name: 'Average Speed', unit: 'km/h', scaleMax: 65, defaultChart: 'bars', cityAvg: 34.8, status: 'Moderate', desc: 'Harmonic mean traffic speed across monitored segments' },
    { id: 'journey_time', name: 'Journey Time', unit: 'min/km', scaleMax: 4.5, defaultChart: 'bars', cityAvg: 1.9, status: 'Normal', desc: 'Average travel time per kilometre along corridors' },
    { id: 'congestion_dist', name: 'Congestion Distance', unit: 'km', scaleMax: 80, defaultChart: 'bars', cityAvg: 41.2, status: 'Elevated', desc: 'Total road length operating below 20 km/h' },
    { id: 'delay_time', name: 'Delay Time', unit: 'min', scaleMax: 25, defaultChart: 'trend', cityAvg: 9.4, status: 'Moderate', desc: 'Excess travel time compared to free-flow baseline' },
    { id: 'vc_ratio', name: 'V/C Ratio', unit: 'ratio', scaleMax: 1.2, defaultChart: 'bars', cityAvg: 0.84, status: 'Near Capacity', desc: 'Volume-to-capacity saturation ratio from traffic detectors' },
    { id: 'spatial_temporal', name: 'Spatial-Temporal Profile', unit: 'tier', scaleMax: 5, defaultChart: 'matrix', cityAvg: 3.1, status: 'Corridor Matrix', desc: 'Hourly road-segment congestion profile along strategic routes' },
    { id: 'tunnel_travel_time', name: 'Travel Time (Tunnel/Bridge)', unit: 'min', scaleMax: 35, defaultChart: 'bars', cityAvg: 16.4, status: 'Peak Delay', desc: 'Cross-harbour & strategic tunnel/bridge crossing times' },
    { id: 'road_class_speed', name: 'Regional Road Class Speed (Road)', unit: 'km/h', scaleMax: 85, defaultChart: 'bars', cityAvg: 46.2, status: 'Expressway / Trunk', desc: 'Speed segmented by Expressway, Trunk, Primary & District Distributor' },
  ],
  transit: [
    { id: 'bus_speed', name: 'Franchised Bus Speed & Delay', unit: 'km/h', scaleMax: 35, defaultChart: 'bars', cityAvg: 19.6, status: 'KMB · CTB · NLB', desc: 'Operating speed across 712 franchised bus routes' },
    { id: 'gmb_speed', name: 'GMB Speed & Headway Adherence', unit: 'km/h', scaleMax: 35, defaultChart: 'bars', cityAvg: 22.8, status: '91.4% On-Time', desc: 'Green Minibus corridor performance across 354 routes' },
    { id: 'taxi_occupancy', name: 'Taxi Availability & Occupancy', unit: '%', scaleMax: 100, defaultChart: 'gauge', cityAvg: 68.4, status: 'Active Fleet', desc: 'Share of hired vs. vacant Urban, NT & Lantau taxis' },
    { id: 'taxi_od_volume', name: 'Taxi Cross-District O-D Trips', unit: 'k trips', scaleMax: 45, defaultChart: 'bars', cityAvg: 24.6, status: 'Daily Volume', desc: 'Origin-Destination taxi demand across 18 districts' },
    { id: 'mttd_ridership', name: 'MTTD Daily Passenger Patronage', unit: 'M pax', scaleMax: 6.0, defaultChart: 'trend', cityAvg: 4.82, status: 'MTR · Bus · Tram', desc: 'Monthly Traffic & Transport Digest multi-modal patronage' },
    { id: 'pt_stop_coverage', name: 'Public Transport Stop Density', unit: 'stops/km²', scaleMax: 40, defaultChart: 'bars', cityAvg: 21.4, status: 'All 6 Modes', desc: 'Spatial density of Bus, GMB, MTR, Light Rail, Tram & Taxi stands' },
  ],
  external: [
    { id: 'incident_recovery', name: 'Incident Avg. Recovery Time', unit: 'min', scaleMax: 180, defaultChart: 'bars', cityAvg: 80.5, status: 'CV: 150.3', desc: 'Mean duration from incident onset to speed recovery' },
    { id: 'accident_likelihood', name: 'Accident Risk Likelihood', unit: 'score', scaleMax: 100, defaultChart: 'gauge', cityAvg: 64.2, status: 'Predictive Model', desc: 'ML-estimated accident probability across HK road segments' },
    { id: 'weather_speed_impact', name: 'HKO Weather Speed Impact', unit: '% Δ', scaleMax: 25, defaultChart: 'trend', cityAvg: -12.4, status: 'Rainstorm / Wind', desc: 'Percentage traffic speed reduction under HKO weather warnings' },
    { id: 'parking_vacancy', name: 'Car Park & Metered Vacancy', unit: '% free', scaleMax: 100, defaultChart: 'gauge', cityAvg: 34.2, status: 'CSDI Live Feed', desc: 'Real-time vacancy rate across HK car parks & on-street meters' },
    { id: 'detector_flow', name: 'Traffic Detector Flow Volume', unit: 'veh/hr', scaleMax: 4500, defaultChart: 'trend', cityAvg: 2480, status: '1,240 Detectors', desc: 'Hourly vehicle throughput measured by TD inductive/radar detectors' },
    { id: 'cycling_lamppost', name: 'Smart Lamppost & Cycling Activity', unit: 'idx', scaleMax: 100, defaultChart: 'bars', cityAvg: 76.5, status: '400+ Lampposts', desc: 'CSDI multi-function smart lamppost & NT cycling track utilization' },
  ],
};

export const QUERY_DISTRICTS = [
  { id: 'wc', name: 'Wan Chai District', short: 'Wan Chai', lat: 22.279, lng: 114.178, congestion: 4.6, speed: 21.9, jt: 2.3, vc: 0.91, busSpeed: 16.8, taxiOcc: 76.2, incidents: 15, risk: 78, parking: 24 },
  { id: 'tw', name: 'Tsuen Wan District', short: 'Tsuen Wan', lat: 22.371, lng: 114.114, congestion: 1.5, speed: 17.9, jt: 1.8, vc: 0.72, busSpeed: 20.4, taxiOcc: 61.5, incidents: 9, risk: 62, parking: 42 },
  { id: 'cw', name: 'Central & Western District', short: 'Central & West', lat: 22.282, lng: 114.156, congestion: 5.2, speed: 19.4, jt: 2.6, vc: 0.94, busSpeed: 15.2, taxiOcc: 81.4, incidents: 15, risk: 82, parking: 19 },
  { id: 'ytm', name: 'Yau Tsim Mong District', short: 'Yau Tsim Mong', lat: 22.315, lng: 114.169, congestion: 5.8, speed: 18.2, jt: 2.7, vc: 0.96, busSpeed: 14.9, taxiOcc: 84.0, incidents: 20, risk: 89, parking: 21 },
  { id: 'kt', name: 'Kwun Tong District', short: 'Kwun Tong', lat: 22.313, lng: 114.226, congestion: 4.9, speed: 22.6, jt: 2.1, vc: 0.89, busSpeed: 17.5, taxiOcc: 69.8, incidents: 13, risk: 74, parking: 29 },
  { id: 'st', name: 'Sha Tin District', short: 'Sha Tin', lat: 22.381, lng: 114.188, congestion: 3.1, speed: 38.4, jt: 1.4, vc: 0.78, busSpeed: 23.6, taxiOcc: 63.2, incidents: 14, risk: 64, parking: 46 },
  { id: 'kc', name: 'Kowloon City District', short: 'Kowloon City', lat: 22.328, lng: 114.192, congestion: 4.3, speed: 24.5, jt: 2.0, vc: 0.85, busSpeed: 18.2, taxiOcc: 71.0, incidents: 17, risk: 72, parking: 33 },
  { id: 'yl', name: 'Yuen Long District', short: 'Yuen Long', lat: 22.444, lng: 114.022, congestion: 3.4, speed: 36.2, jt: 1.5, vc: 0.79, busSpeed: 24.1, taxiOcc: 58.4, incidents: 19, risk: 68, parking: 51 },
  { id: 'tm', name: 'Tuen Mun District', short: 'Tuen Mun', lat: 22.391, lng: 113.973, congestion: 3.2, speed: 41.0, jt: 1.3, vc: 0.76, busSpeed: 25.4, taxiOcc: 56.8, incidents: 14, risk: 61, parking: 54 },
  { id: 'south', name: 'Southern District', short: 'Southern', lat: 22.248, lng: 114.167, congestion: 3.7, speed: 31.2, jt: 1.7, vc: 0.81, busSpeed: 21.8, taxiOcc: 64.5, incidents: 11, risk: 58, parking: 39 },
];

export const QUERY_STRATEGIC_ROUTES = [
  {
    id: 'route-1',
    name: 'Route 1 (To Aberdeen)',
    corridor: [
      [22.381, 114.187],
      [22.342, 114.178],
      [22.301, 114.181],
      [22.278, 114.181],
      [22.248, 114.168],
    ],
    segments: [
      { code: '01', name: 'Sha Tin Road', hours: [1, 1, 2, 2, 2, 2, 2, 3, 4, 3, 2] },
      { code: '02', name: 'Lion Rock Tunnel', hours: [1, 2, 3, 3, 2, 2, 3, 4, 5, 4, 3] },
      { code: '04', name: 'Princess Margaret Rd', hours: [1, 2, 2, 2, 2, 2, 3, 3, 4, 4, 2] },
      { code: '06', name: 'Cross-Harbour Tunnel', hours: [2, 3, 4, 4, 3, 3, 4, 5, 5, 4, 3] },
      { code: '08', name: 'Aberdeen Tunnel', hours: [1, 2, 2, 2, 1, 2, 2, 3, 4, 3, 2] },
    ],
  },
  {
    id: 'route-2',
    name: 'Route 2 (Kwun Tong / Tate\'s Cairn)',
    corridor: [
      [22.381, 114.212],
      [22.345, 114.209],
      [22.317, 114.214],
      [22.299, 114.229],
      [22.288, 114.212],
    ],
    segments: [
      { code: '01', name: 'Kwun Tong Bypass', hours: [1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 1] },
      { code: '04', name: 'Eastern Harbour Crossing', hours: [1, 2, 2, 2, 2, 2, 2, 3, 3, 2, 2] },
      { code: '07', name: 'Tate\'s Cairn Highway', hours: [1, 1, 2, 2, 2, 2, 2, 4, 5, 3, 3] },
    ],
  },
  {
    id: 'route-3',
    name: 'Route 3 (West Kowloon / WHT)',
    corridor: [
      [22.369, 114.095],
      [22.338, 114.132],
      [22.317, 114.158],
      [22.298, 114.156],
      [22.285, 114.146],
    ],
    segments: [
      { code: '01', name: 'Ting Kau Bridge', hours: [1, 1, 2, 2, 1, 1, 2, 2, 3, 2, 1] },
      { code: '03', name: 'Tsing Kwai Highway', hours: [1, 2, 3, 2, 2, 2, 2, 3, 4, 3, 2] },
      { code: '05', name: 'West Kowloon Highway', hours: [1, 2, 2, 2, 2, 2, 3, 3, 4, 3, 2] },
      { code: '08', name: 'Western Harbour Crossing', hours: [2, 3, 3, 2, 2, 2, 3, 4, 4, 3, 2] },
    ],
  },
];

export const SPATIAL_TEMPORAL_HOURS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

export const DEFAULT_SAVED_VIEWS = [
  {
    id: 'sv-1',
    name: 'HK Congestion Index Gauge',
    domain: 'network',
    indicator: 'congestion_index',
    spatialType: 'hk',
    districts: ['wc', 'tw'],
    routeId: 'route-1',
    granularity: 'Day',
    aggregation: 'Average',
    dateLabel: '8 Nov 2026',
    timeOfDay: 'All day',
  },
  {
    id: 'sv-2',
    name: 'Wan Chai vs Tsuen Wan Speed',
    domain: 'network',
    indicator: 'avg_speed',
    spatialType: 'district',
    districts: ['wc', 'tw'],
    routeId: 'route-1',
    granularity: 'Day',
    aggregation: 'Average',
    dateLabel: '8 Nov 2026',
    timeOfDay: 'All day',
  },
  {
    id: 'sv-3',
    name: 'Route 2 Spatial-Temporal Matrix',
    domain: 'network',
    indicator: 'spatial_temporal',
    spatialType: 'route',
    districts: ['kt'],
    routeId: 'route-2',
    granularity: 'Hour',
    aggregation: 'Average',
    dateLabel: '8 Nov 2026',
    timeOfDay: 'All day',
  },
];

// ============================================================================
// 5.2 Report Generation — 4 Premade Hong Kong TDAS Templates
// ============================================================================

export const REPORT_TEMPLATES = [
  {
    id: 'daily_monitoring',
    code: 'TD-RPT-DAILY',
    name: 'Daily Traffic Monitoring Report',
    category: 'Operations',
    accent: '#0a819b',
    badge: 'Daily Briefing',
    defaultTitle: 'Hong Kong Daily Traffic Performance & Mobility Monitoring Report',
    defaultScope: 'Hong Kong Territory-Wide (18 Districts)',
    defaultSchedule: 'Daily · 08:00 HKT',
    defaultSummary:
      'Territory-wide road network operated at Slow-moving conditions during AM/PM peaks (Citywide Congestion Index 4.4 / 10; Mean Speed 34.8 km/h). Cross-Harbour Tunnel Hong Kong-bound experienced peak queues of 2.6 km between 08:15–09:30, while Western Harbour Crossing maintained free-flow speeds above 54 km/h following HKeToll time-varying toll stabilization.',
    kpis: [
      { label: 'Citywide Congestion Index', value: '4.4', unit: '/ 10', delta: '-3.2% vs 7d avg', positive: true },
      { label: 'Network Average Speed', value: '34.8', unit: 'km/h', delta: '+1.4 km/h', positive: true },
      { label: 'Cross-Harbour Peak JT', value: '18.5', unit: 'min', delta: '+2.1 min AM', positive: false },
      { label: 'PT On-Time Adherence', value: '92.4', unit: '%', delta: 'Bus & GMB', positive: true },
    ],
    sections: [
      { id: 'exec_summary', title: 'Executive Summary & Network Status', enabled: true, type: 'summary' },
      { id: 'kpi_highlights', title: 'Territory-Wide Key Performance Indicators', enabled: true, type: 'kpis' },
      { id: 'corridor_chart', title: '24-Hour Congestion & Speed Profile', enabled: true, type: 'chart_trend' },
      { id: 'tunnel_table', title: 'Cross-Harbour Tunnel & Strategic Bridge Journey Times', enabled: true, type: 'table_tunnels' },
      { id: 'pt_ops', title: 'Public Transport & Taxi Availability Summary', enabled: true, type: 'table_pt' },
      { id: 'infra_status', title: 'Smart Parking Vacancy & Traffic Detector Health', enabled: true, type: 'notes_recs' },
    ],
    trendLabels: ['00:00', '04:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
    trendPrimary: [1.8, 1.5, 6.4, 5.1, 4.3, 4.5, 5.2, 7.1, 4.6, 2.7],
    trendBaseline: [1.9, 1.6, 6.8, 5.4, 4.5, 4.6, 5.5, 7.4, 4.9, 2.9],
    trendMetric: 'Congestion Index (0–10)',
    tableColumns: ['Strategic Crossing / Corridor', 'Peak Speed', 'Avg. Journey Time', 'vs. Baseline', 'Status'],
    tableRows: [
      ['Cross-Harbour Tunnel (HK Bound)', '18.4 km/h', '18.5 min', '+2.4 min', 'Congested'],
      ['Eastern Harbour Crossing (HK Bound)', '29.2 km/h', '13.2 min', '+0.9 min', 'Slow-moving'],
      ['Western Harbour Crossing (HK Bound)', '54.6 km/h', '7.8 min', '-0.4 min', 'Free-flow'],
      ['Lion Rock Tunnel (Kln Bound)', '24.8 km/h', '14.6 min', '+1.5 min', 'Slow-moving'],
      ['Tate\'s Cairn Tunnel (Kln Bound)', '46.2 km/h', '9.4 min', '+0.3 min', 'Light'],
      ['Aberdeen Tunnel (Wan Chai Bound)', '38.5 km/h', '10.8 min', '+0.6 min', 'Light'],
    ],
    secondaryColumns: ['Public Transport Mode', 'Active Routes / Fleet', 'Avg. Speed / On-Time', 'Daily Patronage (MTTD)'],
    secondaryRows: [
      ['Franchised Bus (KMB / CTB / NLB)', '712 routes', '19.6 km/h · 91.8%', '3.68M trips'],
      ['Green Minibus (GMB)', '354 routes', '22.8 km/h · 93.1%', '1.31M trips'],
      ['MTR Heavy Rail & Light Rail', '10 + 12 lines', '99.9% punctuality', '5.14M trips'],
      ['Urban / NT / Lantau Taxis', '18,163 licensed', '68.4% hired', '0.89M trips'],
    ],
    recommendations: [
      'Maintain variable message sign (VMS) diversion advisory on Princess Margaret Road directing HK-bound drivers to Western Harbour Crossing during 08:15–09:15.',
      'Monitor Wan Chai & Central smart car park vacancy (currently 19–24% free) and trigger real-time HKeMobility guidance alerts.',
      'All 1,240 CSDI traffic detectors and 412 smart lampposts reported 99.4% telemetry uptime.',
    ],
  },
  {
    id: 'event_traffic',
    code: 'TD-RPT-EVENT',
    name: 'Event Traffic Report',
    category: 'Special Events',
    accent: '#9381f7',
    badge: 'Major Venue Ops',
    defaultTitle: 'Kai Tak Sports Park International Concert — Special Event Traffic & Crowd Dispersal Report',
    defaultScope: 'Kowloon City · Kai Tak · Sung Wong Toi · Kwun Tong',
    defaultSchedule: 'On-Demand · Post-Event',
    defaultSummary:
      'Approximately 50,000 spectators attended the Kai Tak Sports Park main stadium event (19:30–22:15 HKT). Pre-event ingress peaked at 18:45 with Prince Edward Road East speeds dipping to 21.4 km/h. Post-event dispersal cleared 86% of attendees within 42 minutes via enhanced MTR Tuen Ma Line (2.5-min headways) and 11 special franchised bus dispersal routes.',
    kpis: [
      { label: 'Est. Venue Attendance', value: '50,000', unit: 'pax', delta: '98% capacity', positive: true },
      { label: 'Dispersal Clearance Time', value: '42', unit: 'min', delta: '-8 min vs target', positive: true },
      { label: 'Corridor Min Speed', value: '21.4', unit: 'km/h', delta: '-28.6% at 18:45', positive: false },
      { label: 'Special Bus / Taxi Trips', value: '148', unit: 'departures', delta: '11 SP routes', positive: true },
    ],
    sections: [
      { id: 'exec_summary', title: 'Event Overview & Traffic Management Summary', enabled: true, type: 'summary' },
      { id: 'kpi_highlights', title: 'Ingress & Dispersal Performance KPIs', enabled: true, type: 'kpis' },
      { id: 'corridor_chart', title: 'Pre / During / Post Event Speed Profile (16:00–24:00)', enabled: true, type: 'chart_trend' },
      { id: 'tunnel_table', title: 'Surrounding Road Corridors & Temporary Closures', enabled: true, type: 'table_tunnels' },
      { id: 'pt_ops', title: 'Special MTR, Bus & Taxi Queue Dispersal Metrics', enabled: true, type: 'table_pt' },
      { id: 'infra_status', title: 'ETCC Debrief & Lessons Learned', enabled: true, type: 'notes_recs' },
    ],
    trendLabels: ['16:00', '17:00', '18:00', '18:45', '19:30', '20:30', '21:30', '22:15', '23:00', '23:45'],
    trendPrimary: [38.0, 33.4, 26.2, 21.4, 31.8, 39.5, 37.2, 23.6, 30.4, 41.2],
    trendBaseline: [39.5, 36.0, 32.5, 30.0, 34.0, 39.0, 40.5, 41.0, 42.5, 44.0],
    trendMetric: 'Approach Speed (km/h)',
    tableColumns: ['Approach Road / Closure Zone', 'Ingress Min Speed', 'Dispersal Min Speed', 'Control Measure', 'Recovery'],
    tableRows: [
      ['Shing Kai Road (Venue Frontage)', 'Closed (PT Only)', 'Closed (PT Only)', 'Full Traffic Ban 17:00–23:30', '23:35 HKT'],
      ['Prince Edward Road East (E/B)', '21.4 km/h', '23.6 km/h', 'Signal Priority + Police Point', '23:10 HKT'],
      ['Sung Wong Toi Road', '18.9 km/h', '20.2 km/h', 'Taxi Pick-up Bay Marshalling', '23:15 HKT'],
      ['Kwun Tong Bypass (Kln Bay)', '46.5 km/h', '49.8 km/h', 'VMS Diversion Advisory', 'Normal'],
      ['Ma Tau Chung Road', '24.2 km/h', '25.8 km/h', 'Bus Lane Enforcement', '23:05 HKT'],
    ],
    secondaryColumns: ['Dispersal Mode / Hub', 'Service Enhancement', 'Peak Queue Wait', 'Share of Crowd'],
    secondaryRows: [
      ['MTR Kai Tak & Sung Wong Toi Stn', '2.5 min Tuen Ma Line headway', '6–9 min', '68% (34,000 pax)'],
      ['Special Bus Routes (SP1–SP11)', '148 departures (Cross-Harbour & NT)', '11 min', '19% (9,500 pax)'],
      ['Designated Taxi Pick-up Zone', '620 taxis dispatched / hr', '14 min', '9% (4,500 pax)'],
      ['Coach & Private Drop-off', 'Pre-booked bays only', '4 min', '4% (2,000 pax)'],
    ],
    recommendations: [
      'Retain 2.5-minute MTR Tuen Ma Line dispersal trains for 50k+ stadium events; queue length outside Gate D never exceeded 120 metres.',
      'Expand real-time taxi driver supply broadcast via TDAS Taxi Hub API 20 minutes prior to encore to trim taxi wait times below 10 minutes.',
      'Keep Shing Kai Road restricted to franchised buses & emergency vehicles until 23:30 HKT.',
    ],
  },
  {
    id: 'incident_report',
    code: 'TD-RPT-INCIDENT',
    name: 'Incident Report',
    category: 'Incident Response',
    accent: '#ef6572',
    badge: 'ETCC Case File',
    defaultTitle: 'Major Road Incident Post-Action & Traffic Impact Report — IN-26-06882 (Tsz Wan Shan Road)',
    defaultScope: 'Wong Tai Sin · Tsz Wan Shan Road (Seg 103282–103339)',
    defaultSchedule: 'Triggered · Post-Clearance',
    defaultSummary:
      'At 00:15 HKT on 21 Sep 2026, a multi-vehicle traffic accident (Case IN-26-06882) blocked uphill lanes of Tsz Wan Shan Road near Yuk Wah Street. Traffic speed dropped by 23.4 km/h (-61.9% vs. baseline) with queue spillback along Po Kong Village Road. Full recovery was confirmed at 04:55 HKT (280 min total duration); 5 bus routes and 3 GMB routes required temporary rerouting.',
    kpis: [
      { label: 'Total Recovery Time', value: '280', unit: 'min', delta: '00:15 – 04:55 HKT', positive: false },
      { label: 'Max Speed Drop', value: '-23.4', unit: 'km/h', delta: '↓ 61.9% vs base', positive: false },
      { label: 'Journey Time Surge', value: '+1.7', unit: 'min/km', delta: '5 road segments', positive: false },
      { label: 'Affected PT Routes', value: '8', unit: 'routes', delta: '5 Bus · 3 GMB', positive: false },
    ],
    sections: [
      { id: 'exec_summary', title: 'Incident Chronology & Response Summary', enabled: true, type: 'summary' },
      { id: 'kpi_highlights', title: 'Quantified Traffic Impact Metrics', enabled: true, type: 'kpis' },
      { id: 'corridor_chart', title: 'Actual vs. Baseline Speed & Recovery Curve', enabled: true, type: 'chart_trend' },
      { id: 'tunnel_table', title: 'Affected Road Segments Breakdown', enabled: true, type: 'table_tunnels' },
      { id: 'pt_ops', title: 'Affected Franchised Bus & GMB Diversions', enabled: true, type: 'table_pt' },
      { id: 'infra_status', title: 'Follow-Up Actions & Safety Review', enabled: true, type: 'notes_recs' },
    ],
    trendLabels: ['00:00', '00:30', '01:00', '01:30', '02:00', '02:30', '03:00', '03:30', '04:00', '05:00'],
    trendPrimary: [41.2, 24.0, 17.8, 15.6, 16.4, 19.5, 22.8, 26.4, 30.2, 39.4],
    trendBaseline: [42.0, 42.4, 43.0, 43.2, 43.1, 42.8, 42.5, 42.0, 41.4, 40.6],
    trendMetric: 'Corridor Speed (km/h)',
    tableColumns: ['Road Segment & ID', 'Baseline Speed', 'Min Observed', 'Max Speed Drop', 'JT Increase'],
    tableRows: [
      ['Yuk Wah Street | 103282', '37.8 km/h', '14.4 km/h', '-23.4 km/h', '+1.7 min/km'],
      ['Tsz Wan Shan Road | 103317', '39.2 km/h', '17.4 km/h', '-21.8 km/h', '+1.5 min/km'],
      ['Tsz Wan Shan Road | 103327', '40.5 km/h', '21.3 km/h', '-19.2 km/h', '+1.4 min/km'],
      ['Po Kong Village Road | 103335', '42.0 km/h', '26.4 km/h', '-15.6 km/h', '+1.1 min/km'],
      ['Po Kong Village Road | 103339', '43.4 km/h', '31.3 km/h', '-12.1 km/h', '+0.8 min/km'],
    ],
    secondaryColumns: ['Route & Operator', 'Destination', 'Operational Action', 'Peak Delay'],
    secondaryRows: [
      ['37A (CTB)', 'To North Point Ferry Pier', 'Rerouting Required', '+16 min'],
      ['3B (KMB)', 'To Hung Hom Ferry', 'Rerouting Required', '+14 min'],
      ['116 (CTB/KMB)', 'To Quarry Bay', 'Rerouting Required', '+18 min'],
      ['37M (GMB)', 'To Wong Tai Sin Station', 'Rerouting Required', '+12 min'],
    ],
    recommendations: [
      'Coordinate with Hong Kong Police Force and Highways Department to inspect road surface skid resistance on Tsz Wan Shan Road uphill curve during wet conditions.',
      'Pre-stage Special Traffic News push templates for Po Kong Village Road feeder routes so CTB/KMB receive automated diversion triggers within 5 minutes.',
      'Verify CCTV camera WT-114 night-vision illumination near Yuk Wah Street junction.',
    ],
  },
  {
    id: 'weather_report',
    code: 'TD-RPT-WEATHER',
    name: 'Weather Report',
    category: 'Adverse Weather',
    accent: '#38bdf8',
    badge: 'HKO Signal Impact',
    defaultTitle: 'Hong Kong Rainstorm & Severe Weather Traffic Impact Assessment — Sep 2026',
    defaultScope: 'Hong Kong Territory-Wide · Red / Amber Rainstorm',
    defaultSchedule: 'Monthly · HKO Event Summary',
    defaultSummary:
      'During September 2026 rainstorm warnings (including Red Rainstorm >50 mm/h and Amber Rainstorm episodes), territory-wide daytime average speed fell to 32.0 km/h (-20.0% vs. dry weekdays) while journey times rose +15.0%. Evening peak Red/Black Rainstorm windows produced the sharpest degradation (-18.3% speed), led by Lung Cheung Road (ID 101319), Bailey Street (102139), and On Chun Street (116420).',
    kpis: [
      { label: 'Avg. Speed (Weather)', value: '32.0', unit: 'km/h', delta: '↓ 20.0% · CV 12.6', positive: false },
      { label: 'Congestion Index', value: '3.6', unit: '/ 10', delta: '↑ 0.6% · CV 9.6', positive: false },
      { label: 'Journey Time Change', value: '+15.0', unit: '%', delta: '↑ 16.8% · CV 17.5', positive: false },
      { label: 'Peak Rainfall Rate', value: '56.2', unit: 'mm/h', delta: 'HKO Red Signal', positive: false },
    ],
    sections: [
      { id: 'exec_summary', title: 'HKO Weather Warnings & Network Impact Overview', enabled: true, type: 'summary' },
      { id: 'kpi_highlights', title: 'Weather-Adjusted Mobility KPIs', enabled: true, type: 'kpis' },
      { id: 'corridor_chart', title: 'Hourly Speed vs. Rainfall Intensity (Lung Cheung Road 101319)', enabled: true, type: 'chart_trend' },
      { id: 'tunnel_table', title: 'Top Affected Road Segments & Speed Reduction', enabled: true, type: 'table_tunnels' },
      { id: 'pt_ops', title: 'Impact Summary Across HKO Warning Categories', enabled: true, type: 'table_pt' },
      { id: 'infra_status', title: 'Flooding, Landslip & Drainage Advisories', enabled: true, type: 'notes_recs' },
    ],
    trendLabels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00'],
    trendPrimary: [71.2, 72.8, 72.0, 66.5, 51.4, 59.8, 64.7, 63.2, 57.5, 48.2],
    trendBaseline: [72.0, 73.1, 72.5, 68.0, 58.2, 62.5, 63.9, 64.5, 61.8, 56.4],
    trendMetric: 'Lung Cheung Rd Speed (km/h)',
    tableColumns: ['Road Segment & ID', 'District', 'Primary Warning', 'Speed Δ', 'JT Impact'],
    tableRows: [
      ['Lung Cheung Road | 101319', 'Wong Tai Sin', 'Amber Rainstorm', '-4.4 km/h', '8.1 min (-1.2%)'],
      ['Bailey Street | 102139', 'Kowloon City', 'Red / Black Rainstorm', '-4.2 km/h', '+0.9 min (+18.4%)'],
      ['On Chun Street | 116420', 'Sha Tin', 'Red / Black Rainstorm', '-4.1 km/h', '+0.9 min (+16.4%)'],
      ['Kwun Tong Bypass | 101800', 'Kwun Tong', 'Heavy Rain >30 mm/h', '-3.8 km/h', '+0.7 min (+10.1%)'],
      ['Wylie Road | 104690', 'Yau Tsim Mong', 'Amber Rainstorm', '-3.7 km/h', '+0.6 min (+13.0%)'],
      ['Hiram\'s Highway | 101290', 'Sai Kung', 'Heavy Rain >30 mm/h', '-3.6 km/h', '+0.9 min (+10.6%)'],
    ],
    secondaryColumns: ['HKO Weather Warning', 'Avg. Speed Δ', 'Journey Time Δ', 'Evening Peak Speed Δ'],
    secondaryRows: [
      ['Red / Black Rainstorm', '-3.9 km/h', '+3.6 min', '-18.3%'],
      ['Gale to Hurricane (≥63 km/h)', '-3.7 km/h', '+3.3 min', '-16.9%'],
      ['Pre No.8 Special Announcement', '-3.5 km/h', '+3.1 min', '-17.8%'],
      ['Flooding in Northern NT', '-3.4 km/h', '+2.8 min', '-15.2%'],
      ['Amber Rainstorm', '-2.5 km/h', '+1.7 min', '-12.1%'],
    ],
    recommendations: [
      'Activate automated DSD flood-sensor cross-checks along Lung Cheung Road (Wong Tai Sin), Chai Wan roundabout, and Northern NT low-lying corridors whenever rainfall exceeds 30 mm/h.',
      'Pre-issue HKeMobility rainstorm travel-time alerts 30 minutes before Evening Peak when HKO hoists Amber or Red Rainstorm signals.',
      'Maintain high-wind speed restrictions on Tsing Ma Bridge and Ting Kau Bridge during Strong Wind Signal No.3 and Gale gusts.',
    ],
  },
];

export const SAVED_REPORTS_HISTORY = [
  { id: 'rep-101', templateId: 'daily_monitoring', title: 'Daily Traffic Monitoring — 14 Dec 2026', date: '14 Dec 2026, 08:00', status: 'Scheduled Daily', format: 'PDF' },
  { id: 'rep-102', templateId: 'event_traffic', title: 'Kai Tak Sports Park Dispersal Brief', date: '12 Dec 2026, 23:45', status: 'Ready', format: 'PDF + CSV' },
  { id: 'rep-103', templateId: 'incident_report', title: 'ETCC Incident IN-26-06882 Summary', date: '21 Sep 2026, 05:30', status: 'Ready', format: 'PDF' },
  { id: 'rep-104', templateId: 'weather_report', title: 'Sep 2026 Red Rainstorm Impact Review', date: '01 Oct 2026, 09:15', status: 'Archived', format: 'HTML + CSV' },
];
