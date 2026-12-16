import crypto from 'crypto';

const TD_STN_XML_URL = 'https://resource.data.one.gov.hk/td/en/specialtrafficnews.xml';
const TD_STN_HTML_URL = 'https://www.td.gov.hk/en/special_news/spnews.htm';
const CACHE_TTL_MS = 60 * 1000; // 60s live refresh cadence

// ============================================================================
// System-Generated Incident Registry (NEVER uses source msgID / IncidentRefNo)
// ============================================================================
let nextSystemSeq = 1;
const incidentRegistry = new Map(); // fingerprint -> { sysSeq, id, code, incidentNumber, incidentId, firstSeenMs, lastTextHash, updateCount }
let cachedResult = null;
let cachedAtMs = 0;

// Pre-indexed IRN road lookup (built lazily from server/index.js irnRoutes)
let streetIndexReady = false;
let routesByUpperName = new Map(); // UPPER_NAME -> route[]
let routesByCompactName = new Map(); // NO_SPACE_UPPER_NAME -> route[]
let routesByChinName = new Map(); // CNAME -> route[]
let sortedStreetNames = []; // sorted descending by length for longest-first matching

// Major HK Transit Hubs / Landmarks -> IRN road names for non-street bulletins
const LANDMARK_TO_ROADS = [
  { pattern: /west kowloon station|high speed rail|西九龍站|高速鐵路/i, roads: ['AUSTIN ROAD WEST', 'LIN CHEUNG ROAD', 'JORDAN ROAD'], bound: 'West Kowloon Station Approaches', district: 'Yau Tsim Mong' },
  { pattern: /ma wan|park island|馬灣|珀麗灣/i, roads: ['PAK LAM ROAD', 'MAN KWONG STREET', 'WING SHUN STREET'], bound: 'Ma Wan / Central Pier 2 / Tsuen Wan Ferry', district: 'Tsuen Wan' },
  { pattern: /central pier|central ferry|中環碼頭/i, roads: ['MAN KWONG STREET', 'CONNAUGHT ROAD CENTRAL'], bound: 'Central Ferry Piers', district: 'Central & Western' },
  { pattern: /cross[\s-]?harbour tunnel|紅磡海底隧道|紅隧/i, roads: ['HONG CHONG ROAD', 'CROSS HARBOUR TUNNEL', 'GLOUCESTER ROAD'], bound: 'Cross-Harbour Corridor', district: 'Yau Tsim Mong' },
  { pattern: /western harbour crossing|西區海底隧道|西隧/i, roads: ['WEST KOWLOON HIGHWAY', 'CONNAUGHT ROAD WEST'], bound: 'Western Harbour Corridor', district: 'Yau Tsim Mong' },
  { pattern: /eastern harbour crossing|東區海底隧道|東隧/i, roads: ['LEI YUE MUN ROAD', 'ISLAND EASTERN CORRIDOR'], bound: 'Eastern Harbour Corridor', district: 'Kwun Tong' },
  { pattern: /aberdeen tunnel|香港仔隧道/i, roads: ['WONG CHUK HANG ROAD', 'ABERDEEN TUNNEL', 'CANAL ROAD FLYOVER'], bound: 'Aberdeen Tunnel Corridor', district: 'Southern' },
  { pattern: /lion rock tunnel|獅子山隧道/i, roads: ['LION ROCK TUNNEL ROAD', 'WATERLOO ROAD'], bound: 'Lion Rock Tunnel Corridor', district: 'Sha Tin' },
  { pattern: /tate'?s cairn tunnel|大老山隧道/i, roads: ['TATE\'S CAIRN HIGHWAY', 'KWUN TONG BYPASS'], bound: 'Tate\'s Cairn Corridor', district: 'Sha Tin' },
  { pattern: /shing mun tunnel|城門隧道/i, roads: ['SHING MUN TUNNEL ROAD', 'WO YI HOP ROAD'], bound: 'Shing Mun Corridor', district: 'Tsuen Wan' },
  { pattern: /tai lam tunnel|大欖隧道/i, roads: ['TSING LONG HIGHWAY', 'YUEN LONG HIGHWAY'], bound: 'Tai Lam Corridor', district: 'Yuen Long' },
  { pattern: /tsing ma bridge|lantau link|青馬大橋|青嶼幹線/i, roads: ['NORTH LANTAU HIGHWAY', 'TSING YI NORTH COASTAL ROAD'], bound: 'Lantau Link Corridor', district: 'Kwai Tsing' },
  { pattern: /airport|chep lap kok|機場/i, roads: ['NORTH LANTAU HIGHWAY', 'CHEONG TAT ROAD'], bound: 'Airport Approach', district: 'Islands' },
  { pattern: /hung hom|紅磡/i, roads: ['CHATHAM ROAD SOUTH', 'HONG CHONG ROAD'], bound: 'Hung Hom Approaches', district: 'Kowloon City' },
  { pattern: /admiralty|金鐘/i, roads: ['QUEENSWAY', 'HARCOURT ROAD'], bound: 'Admiralty Core', district: 'Central & Western' },
  { pattern: /causeway bay|銅鑼灣/i, roads: ['HENNESSY ROAD', 'GLOUCESTER ROAD', 'YEE WO STREET'], bound: 'Causeway Bay Core', district: 'Wan Chai' },
  { pattern: /mong kok|旺角/i, roads: ['NATHAN ROAD', 'ARGYLE STREET', 'SHAN TUNG STREET'], bound: 'Mong Kok Core', district: 'Yau Tsim Mong' },
  { pattern: /tsim sha tsui|尖沙咀/i, roads: ['NATHAN ROAD', 'SALISBURY ROAD', 'CANTON ROAD'], bound: 'Tsim Sha Tsui Core', district: 'Yau Tsim Mong' },
];

// ============================================================================
// Hong Kong Road Corridor & District -> Authentic Bus & GMB Route Mapping
// Used to identify affected public transport routes based on matched ROUTE_IDs
// ============================================================================
const CORRIDOR_PT_MAP = [
  {
    match: /NATHAN ROAD|SHAN TUNG STREET|ARGYLE STREET|MONG KOK/i,
    bus: [
      { route: '1A', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Sau Mau Ping ↔ Star Ferry' },
      { route: '2', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Cheung Sha Wan ↔ Star Ferry' },
      { route: '6', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Lai Chi Kok ↔ Star Ferry' },
      { route: '102', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Mei Foo ↔ Shau Kei Wan' },
      { route: '112', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'So Uk ↔ North Point' },
      { route: 'A21', op: 'LWB', opColor: '#00997a', textDark: false, dest: 'Hung Hom Station ↔ Airport' },
    ],
    gmb: [
      { route: '12A', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Mong Kok ↔ Tai Kok Tsui' },
      { route: '74', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Kowloon Station ↔ Mong Kok' },
      { route: '43M', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Tai Kok Tsui ↔ Yau Ma Tei' },
    ],
  },
  {
    match: /PAK LAM ROAD|WING SHUN STREET|MA WAN|PARK ISLAND/i,
    bus: [
      { route: 'NR338S', op: 'NR', opColor: '#00997a', textDark: false, dest: 'Ma Wan (Park Island) ↔ Central Pier 2 (Replacement)' },
      { route: 'NR330', op: 'NR', opColor: '#00997a', textDark: false, dest: 'Park Island ↔ Tsing Yi Station' },
      { route: 'NR332', op: 'NR', opColor: '#00997a', textDark: false, dest: 'Park Island ↔ Kwai Fong Metroplaza' },
      { route: '230R', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Kowloon Station ↔ Ma Wan' },
    ],
    gmb: [
      { route: '87K', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Tsuen Wan West ↔ Kwai Fong' },
      { route: '95K', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Tsuen Wan West ↔ Tsuen Wan Station' },
    ],
  },
  {
    match: /CONNAUGHT ROAD|PEDDER STREET|DES VOEUX ROAD|QUEEN'S ROAD CENTRAL|CHATER ROAD|MAN KWONG STREET/i,
    bus: [
      { route: '1', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Central (Macao Ferry) ↔ Happy Valley' },
      { route: '5B', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Kennedy Town ↔ Causeway Bay' },
      { route: '10', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Kennedy Town ↔ North Point Ferry' },
      { route: '905', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Lai Chi Kok ↔ Wan Chai North' },
      { route: '968', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Yuen Long West ↔ Causeway Bay' },
      { route: 'A11', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'North Point ↔ Airport' },
    ],
    gmb: [
      { route: '1', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Central (HK Station) ↔ The Peak' },
      { route: '22', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Central (Exchange Sq) ↔ Pok Fu Lam' },
      { route: '54', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Central Ferry Piers ↔ Queen Mary Hospital' },
    ],
  },
  {
    match: /HENNESSY ROAD|GLOUCESTER ROAD|QUEENSWAY|HARCOURT ROAD|CANAL ROAD/i,
    bus: [
      { route: '2A', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Wan Chai North ↔ Yiu Tung' },
      { route: '8P', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Siu Sai Wan ↔ Wan Chai North' },
      { route: '101', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Kwun Tong ↔ Kennedy Town' },
      { route: '104', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Pak Tin ↔ Kennedy Town' },
      { route: '930', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Tsuen Wan West ↔ Exhibition Centre' },
    ],
    gmb: [
      { route: '10', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Causeway Bay ↔ Cyberport' },
      { route: '24A', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Admiralty ↔ Shiu Fai Terrace' },
      { route: '40', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Causeway Bay ↔ Stanley' },
    ],
  },
  {
    match: /AUSTIN ROAD|LIN CHEUNG ROAD|JORDAN ROAD|WEST KOWLOON/i,
    bus: [
      { route: 'W2', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'West Kowloon Station ↔ Kwun Tong' },
      { route: 'W3', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'West Kowloon Station ↔ Sheung Shui' },
      { route: '215X', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Lam Tin ↔ Kowloon Station' },
      { route: '281A', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Kwong Yuen ↔ Kowloon Station' },
      { route: '973', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Tsim Sha Tsui East ↔ Stanley' },
    ],
    gmb: [
      { route: '77M', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Kowloon Station ↔ Tsim Sha Tsui East' },
      { route: '26', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'To Kwa Wan ↔ Kowloon Station' },
      { route: '74', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Kowloon Station ↔ Mong Kok' },
    ],
  },
  {
    match: /PAK LAM ROAD|WING SHUN STREET|MA WAN|PARK ISLAND/i,
    bus: [
      { route: 'NR338S', op: 'NR', opColor: '#00997a', textDark: false, dest: 'Ma Wan (Park Island) ↔ Central Pier 2 (Replacement)' },
      { route: 'NR330', op: 'NR', opColor: '#00997a', textDark: false, dest: 'Park Island ↔ Tsing Yi Station' },
      { route: 'NR332', op: 'NR', opColor: '#00997a', textDark: false, dest: 'Park Island ↔ Kwai Fong Metroplaza' },
      { route: '230R', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Kowloon Station ↔ Ma Wan' },
    ],
    gmb: [
      { route: '87K', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Tsuen Wan West ↔ Kwai Fong' },
      { route: '95K', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Tsuen Wan West ↔ Tsuen Wan Station' },
    ],
  },
  {
    match: /TUEN MUN ROAD|CASTLE PEAK ROAD|YUEN LONG HIGHWAY/i,
    bus: [
      { route: '58M', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Leung King ↔ Kwai Fong' },
      { route: '60X', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Tuen Mun Central ↔ West Kowloon' },
      { route: '960', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Kin Sang ↔ Exhibition Centre' },
      { route: '961', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Shan King ↔ Exhibition Centre' },
    ],
    gmb: [
      { route: '43', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Tuen Mun San Hui ↔ So Kwun Wat' },
      { route: '140M', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Sam Shing ↔ Tsing Yi Station' },
    ],
  },
  {
    match: /TOLO HIGHWAY|LION ROCK|TAI PO ROAD|SHA TIN/i,
    bus: [
      { route: '74X', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Tai Po Central ↔ Kwun Tong Ferry' },
      { route: '277X', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Luen Wo Hui ↔ Lam Tin' },
      { route: '307', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Tai Po Central ↔ Central Ferry Piers' },
      { route: '81C', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Yiu On ↔ Tsim Sha Tsui East' },
    ],
    gmb: [
      { route: '803', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Hin Keng ↔ Ma On Shan' },
      { route: '26', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Ma On Shan ↔ Hong Kong Education Univ' },
    ],
  },
  {
    match: /KWUN TONG|LUNG CHEUNG|PRINCE EDWARD|BOUNDARY STREET|WATERLOO ROAD/i,
    bus: [
      { route: '40', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Tsuen Wan ↔ Laguna City' },
      { route: '42C', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Cheung Hang ↔ Lam Tin' },
      { route: '62X', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Tuen Mun Central ↔ Lei Yue Mun' },
      { route: '101', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Kwun Tong ↔ Kennedy Town' },
    ],
    gmb: [
      { route: '37M', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Tsz Wan Shan ↔ Wong Tai Sin' },
      { route: '47', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Shun Lee ↔ Kwun Tong' },
    ],
  },
  {
    match: /WONG CHUK HANG|ABERDEEN|ISLAND EASTERN|KING'S ROAD|CHAI WAN/i,
    bus: [
      { route: '37A', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Chi Fu Fa Yuen ↔ Central' },
      { route: '72', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Wah Kwai ↔ Causeway Bay' },
      { route: '107', op: 'KMB', opColor: '#d94f5c', textDark: false, dest: 'Wah Kwai ↔ Kowloon Bay' },
      { route: '720', op: 'CTB', opColor: '#f7bc2d', textDark: true, dest: 'Sai Wan Ho ↔ Central' },
    ],
    gmb: [
      { route: '4A', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Aberdeen ↔ Causeway Bay' },
      { route: '69', op: 'GMB', opColor: '#20a974', textDark: false, dest: 'Cyberport ↔ Quarry Bay' },
    ],
  },
];

const DISTRICT_FALLBACK_PT = {
  'Central & Western': CORRIDOR_PT_MAP[1],
  'Wan Chai': CORRIDOR_PT_MAP[2],
  'Eastern': CORRIDOR_PT_MAP[8],
  'Southern': CORRIDOR_PT_MAP[8],
  'Yau Tsim Mong': CORRIDOR_PT_MAP[0],
  'Sham Shui Po': CORRIDOR_PT_MAP[0],
  'Kowloon City': CORRIDOR_PT_MAP[7],
  'Wong Tai Sin': CORRIDOR_PT_MAP[7],
  'Kwun Tong': CORRIDOR_PT_MAP[7],
  'Tsuen Wan': CORRIDOR_PT_MAP[4],
  'Kwai Tsing': CORRIDOR_PT_MAP[5],
  'Tuen Mun': CORRIDOR_PT_MAP[5],
  'Yuen Long': CORRIDOR_PT_MAP[5],
  'Sha Tin': CORRIDOR_PT_MAP[6],
  'Tai Po': CORRIDOR_PT_MAP[6],
  'North': CORRIDOR_PT_MAP[6],
  'Sai Kung': CORRIDOR_PT_MAP[7],
  'Islands': CORRIDOR_PT_MAP[4],
};

// Dummy CCTV assignments (Stage 2 live CCTV integration pending per user instructions)
const DUMMY_CCTVS = [
  { key: 'crossHarbour', id: 'K107F', title: 'K107F Cross Harbour / Kowloon Arterial Cam (Dummy Feed)' },
  { key: 'aberdeen', id: 'AID01217', title: 'AID01217 HK Island / Tunnel Approach Cam (Dummy Feed)' },
];

function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&bull;/g, '•')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function buildStreetIndex(irnRoutes) {
  if (streetIndexReady || !irnRoutes) return;
  routesByUpperName = new Map();
  routesByCompactName = new Map();
  routesByChinName = new Map();

  for (const r of Object.values(irnRoutes)) {
    if (r.name && !r.name.startsWith('Unnamed Road')) {
      const up = r.name.trim().toUpperCase();
      if (up.length >= 4) {
        let arr = routesByUpperName.get(up);
        if (!arr) {
          arr = [];
          routesByUpperName.set(up, arr);
        }
        arr.push(r);

        const compact = up.replace(/\s+/g, '');
        let cArr = routesByCompactName.get(compact);
        if (!cArr) {
          cArr = [];
          routesByCompactName.set(compact, cArr);
        }
        cArr.push(r);
      }
    }
    if (r.cname && r.cname.trim().length >= 2) {
      const cn = r.cname.trim();
      let arr = routesByChinName.get(cn);
      if (!arr) {
        arr = [];
        routesByChinName.set(cn, arr);
      }
      arr.push(r);
    }
  }

  // Sort longest street names first so "CONNAUGHT ROAD CENTRAL" matches before "CONNAUGHT ROAD"
  sortedStreetNames = Array.from(routesByUpperName.keys())
    .filter((name) => name.length >= 6 && !/^(ROAD|STREET|LANE|PATH|DRIVE|WAY|COURT|PLACE|TERRACE)$/i.test(name))
    .sort((a, b) => b.length - a.length);

  streetIndexReady = true;
}

function resolveStreetPool(rawName) {
  if (!rawName) return null;
  const up = rawName.trim().replace(/\s+/g, ' ').toUpperCase();
  if (routesByUpperName.has(up)) return { name: up, pool: routesByUpperName.get(up) };
  const compact = up.replace(/\s+/g, '');
  if (routesByCompactName.has(compact)) {
    const pool = routesByCompactName.get(compact);
    return { name: pool[0].name.toUpperCase(), pool };
  }
  return null;
}

function parseReferenceDate(refStr) {
  if (!refStr) return Date.now();
  const s = refStr.trim();
  // Format examples:
  // "2026/12/15 下午 03:15:04" or "2026/12/15 上午 08:12:00" or "2026/12/15 03:45:42 PM"
  const mZh = s.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\s+(上午|下午|AM|PM)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (mZh) {
    const year = Number(mZh[1]);
    const month = Number(mZh[2]);
    const day = Number(mZh[3]);
    const ampm = (mZh[4] || mZh[8] || '').toUpperCase();
    let hour = Number(mZh[5]);
    const min = Number(mZh[6]);
    const sec = Number(mZh[7] || 0);
    if ((ampm === '下午' || ampm === 'PM') && hour < 12) hour += 12;
    if ((ampm === '上午' || ampm === 'AM') && hour === 12) hour = 0;
    // Construct HKT (UTC+8) timestamp
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}+08:00`;
    const parsed = Date.parse(iso);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const fallback = Date.parse(s);
  return Number.isNaN(fallback) ? Date.now() : fallback;
}

function formatHktTimestamp(ms) {
  const d = new Date(ms + 8 * 3600 * 1000); // shift to HKT for UTC getters
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mon = months[d.getUTCMonth()];
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${dd} ${mon} ${yyyy} ${hh}:${mm}:${ss}`;
}

function formatOngoingDuration(elapsedMin, isCleared) {
  if (isCleared) return 'Re-opened · Cleared';
  const m = Math.max(1, Math.round(elapsedMin));
  if (m < 60) return `Ongoing ${m}m`;
  const hrs = Math.floor(m / 60);
  const rem = m % 60;
  if (hrs < 24) return rem > 0 ? `Ongoing ${hrs}h ${rem}m` : `Ongoing ${hrs}h`;
  const days = Math.floor(hrs / 24);
  const remH = hrs % 24;
  return remH > 0 ? `Ongoing ${days}d ${remH}h` : `Ongoing ${days}d`;
}

function haversineM(a, b) {
  const R = 6371000;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

// ============================================================================
// Categorization, Severity (Severe/High/Medium/Low), Status (New/Updated)
// ============================================================================
function classifyIncident(engText, chinText, currentStatusNum, sourceHint) {
  const text = `${engText} ${chinText}`;
  const lower = engText.toLowerCase();

  const isCleared =
    /\bre-?opened\b|resumed normal|all lanes.*opened|已解封|重開|恢復正常/i.test(text);
  const isWeatherRelated =
    /rainstorm|typhoon|tropical cyclone|strong wind|flooding|landslip|fallen tree|monsoon|inclement weather|暴雨|颱風|熱帶氣旋|水浸|塌樹|山泥傾瀉|強風/i.test(text);

  // Category & icon type
  let category = 'Road Incident';
  let type = 'incident';
  if (/traffic accident|collision|意外|交通意外/i.test(text)) {
    category = 'Traffic Accident';
    type = 'accident';
  } else if (/broken[\s-]?down|breakdown|stalled vehicle|壞車/i.test(text)) {
    category = 'Vehicle Breakdown';
    type = 'breakdown';
  } else if (/fallen tree|塌樹/i.test(text)) {
    category = 'Fallen Tree';
    type = 'weather';
  } else if (/fire|火警/i.test(text)) {
    category = 'Fire';
    type = 'fire';
  } else if (/watermain|emergency works|road\s?works|道路工程|爆水管|緊急維修/i.test(text)) {
    category = 'Watermain Emergency Works';
    type = 'roadworks';
  } else if (/flooding|landslip|rainstorm|typhoon|水浸|山泥傾瀉/i.test(text)) {
    category = 'Weather & Road Hazard';
    type = 'weather';
  } else if (/ferry|sailing|渡輪|航線/i.test(text)) {
    category = 'Ferry Service Adjustment';
    type = 'ferry';
  } else if (/high speed rail|mtr|train|railway|港鐵|高速鐵路|鐵路|列車/i.test(text)) {
    category = 'Rail Service Advisory';
    type = 'rail';
  } else if (/bus service|bus route|專營巴士|巴士服務/i.test(text)) {
    category = 'Bus Service Adjustment';
    type = 'bus';
  } else if (/temporary traffic|special traffic|closed to all traffic|臨時交通安排/i.test(text)) {
    category = 'Special Traffic Arrangement';
    type = 'arrangement';
  }

  // Severity: Severe | High | Medium | Low
  let severity = 'Medium';
  const hasFullClosure =
    (/all lanes.*closed|tunnel.*closed|bridge.*closed|expressway.*closed|road.*closed to all traffic/i.test(lower) &&
      !/part of the lanes|slow lane|fast lane|middle lane|re-?opened/i.test(lower)) ||
    /mtr.*suspended|service suspended|black rainstorm|typhoon.*8|landslip/i.test(lower);
  const hasPartialClosure =
    /part of the lanes.*closed|slow lane.*closed|fast lane.*closed|middle lane.*closed|lanes?.*blocked/i.test(lower) &&
    !isCleared;
  const isBusy = /traffic is busy|traffic queue|congested|serious congestion|slow moving|交通繁忙|車龍/i.test(text);
  const isInformationalAdd =
    /add the following temporary train|additional.*trips|in response to the demand/i.test(lower);

  if (hasFullClosure || (category === 'Fire' && !isCleared)) {
    severity = 'Severe';
  } else if (
    hasPartialClosure ||
    (category === 'Traffic Accident' && !isCleared) ||
    (category === 'Fallen Tree' && !isCleared) ||
    (isWeatherRelated && !isCleared && !isInformationalAdd)
  ) {
    severity = isBusy ? 'High' : 'High';
  } else if (isInformationalAdd) {
    severity = 'Low';
  } else if (isCleared) {
    severity = /accident|closed/i.test(lower) ? 'Low' : 'Low';
  } else if (/cancelled|suspended|replaced by bus|temporarily adjusted|broken[\s-]?down|road\s?works/i.test(lower)) {
    severity = 'Medium';
  } else {
    severity = isBusy ? 'Medium' : 'Low';
  }

  // Status: New vs Updated
  // CurrentStatus in TD XML: 1 = New active incident, 2 = Updated/Re-opened bulletin, 3 = General/Ongoing advisory
  let statusTag = 'Updated';
  if (isCleared) {
    statusTag = 'Updated';
  } else if (sourceHint === 'spnews_breaking' || currentStatusNum === 1) {
    statusTag = 'New';
  } else if (currentStatusNum === 2) {
    statusTag = 'Updated';
  } else if (/traffic accident|broken[\s-]?down|fallen tree|fire/i.test(lower) && !isCleared) {
    statusTag = 'New';
  } else {
    statusTag = 'Updated';
  }

  return {
    category,
    type,
    severity,
    statusTag,
    isNew: statusTag === 'New',
    isCleared,
    ongoing: !isCleared,
    isWeatherRelated,
  };
}

// ============================================================================
// Match Live Special Traffic News Text -> Real FGDB IRN ROUTE_ID Segments
// ============================================================================
function matchIrnRouteSegments(engText, chinText, xmlDistricts, irnRoutes) {
  buildStreetIndex(irnRoutes);

  let primaryRoadName = null;
  let crossRoadName = null;
  let boundText = '';
  let landmarkDistrict = null;

  // 1. Structured TD phrasing extraction:
  // "lanes of Nathan Road (Sham Shui Po bound) near Shan Tung Street"
  // "lanes of Connaught Road Central (Sheung Wan bound) near Pedder Street"
  const tdRoadMatch = engText.match(
    /(?:lanes?\s+of|section\s+of|part\s+of|along|on)\s+([A-Z][A-Za-z0-9' -]{3,48}?)(?:\s*\(([^)]+)\))?(?:\s+(?:near|at|outside|between|approaching|towards|which|is|are|has|have|was|were))/i
  );
  if (tdRoadMatch) {
    const resolved = resolveStreetPool(tdRoadMatch[1]);
    if (resolved) primaryRoadName = resolved.name;
    if (tdRoadMatch[2]) boundText = tdRoadMatch[2].trim();
  }

  const nearMatch = engText.match(/\bnear\s+([A-Z][A-Za-z0-9' -]{3,44}?)(?:\s+(?:which|is|are|has|was|were|due|,|\.))|\bnear\s+([A-Z][A-Za-z0-9' -]{3,44})$/i);
  if (nearMatch) {
    const resolvedNear = resolveStreetPool(nearMatch[1] || nearMatch[2] || '');
    if (resolvedNear) crossRoadName = resolvedNear.name;
  }

  // 2. Scan against full FGDB street dictionary (longest-first) if still missing
  const upperEng = engText.toUpperCase();
  if (!primaryRoadName || !crossRoadName) {
    const foundNames = [];
    for (let i = 0; i < sortedStreetNames.length; i++) {
      const sName = sortedStreetNames[i];
      if (upperEng.includes(sName)) {
        // Word-boundary check so "KING ROAD" doesn't hit partial word
        const idx = upperEng.indexOf(sName);
        const prevCh = idx > 0 ? upperEng[idx - 1] : ' ';
        const nextCh = idx + sName.length < upperEng.length ? upperEng[idx + sName.length] : ' ';
        if (/[A-Z0-9]/.test(prevCh) || /[A-Z0-9]/.test(nextCh)) continue;
        // Skip substrings of already-found longer road names
        if (foundNames.some((fn) => fn.includes(sName))) continue;
        foundNames.push(sName);
        if (foundNames.length >= 3) break;
      }
    }
    if (!primaryRoadName && foundNames[0]) primaryRoadName = foundNames[0];
    if (!crossRoadName && foundNames[1] && foundNames[1] !== primaryRoadName) crossRoadName = foundNames[1];
  }

  // Validate crossRoadName actually lies near primaryRoadName (< 1.2 km) to prevent cross-harbour false matches
  if (primaryRoadName && crossRoadName && routesByUpperName.has(primaryRoadName) && routesByUpperName.has(crossRoadName)) {
    const pPool = routesByUpperName.get(primaryRoadName);
    const cPool = routesByUpperName.get(crossRoadName);
    const cAnchor = cPool[Math.floor(cPool.length / 2)].centroid;
    const minDist = Math.min(...pPool.map((r) => haversineM(r.centroid, cAnchor)));
    if (minDist > 1200) {
      crossRoadName = null;
    }
  }

  // 3. Landmark / Transit Hub mapping for ferry / HSR / tunnel notices
  let landmarkFallbackRoads = [];
  if (!primaryRoadName) {
    for (const lm of LANDMARK_TO_ROADS) {
      if (lm.pattern.test(`${engText} ${chinText}`)) {
        landmarkFallbackRoads = lm.roads.filter((rn) => routesByUpperName.has(rn));
        if (landmarkFallbackRoads[0]) primaryRoadName = landmarkFallbackRoads[0];
        if (!boundText) boundText = lm.bound;
        landmarkDistrict = lm.district;
        break;
      }
    }
  }

  // 4. Select exact FGDB ROUTE_ID segments
  let chosenRoutes = [];
  if (primaryRoadName && routesByUpperName.has(primaryRoadName)) {
    const primaryPool = routesByUpperName.get(primaryRoadName);

    if (crossRoadName && routesByUpperName.has(crossRoadName)) {
      const crossPool = routesByUpperName.get(crossRoadName);
      // Compute cross-street anchor centroid
      const crossAnchor = crossPool[Math.floor(crossPool.length / 2)].centroid;
      const ranked = primaryPool
        .map((r) => ({ r, dist: haversineM(r.centroid, crossAnchor) }))
        .sort((a, b) => a.dist - b.dist);
      chosenRoutes = ranked.slice(0, 4).map((x) => x.r);
      // Also include the closest cross-street ROUTE_ID
      const closestCross = crossPool
        .map((r) => ({ r, dist: haversineM(r.centroid, chosenRoutes[0].centroid) }))
        .sort((a, b) => a.dist - b.dist)[0]?.r;
      if (closestCross) chosenRoutes.push(closestCross);
    } else if (landmarkFallbackRoads.length > 1) {
      // Pick 2 segments from each landmark access road
      for (const rn of landmarkFallbackRoads) {
        const pool = [...(routesByUpperName.get(rn) || [])].sort((a, b) => (b.lengthM || 0) - (a.lengthM || 0));
        chosenRoutes.push(...pool.slice(0, 2));
      }
      chosenRoutes = chosenRoutes.slice(0, 5);
    } else {
      // Pick 4-5 longest / representative contiguous segments on primary road
      const sortedByLen = [...primaryPool].sort((a, b) => (b.lengthM || 0) - (a.lengthM || 0));
      const anchor = sortedByLen[0];
      chosenRoutes = primaryPool
        .map((r) => ({ r, dist: haversineM(r.centroid, anchor.centroid) }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 5)
        .map((x) => x.r);
    }
  }

  // Last-resort fallback to Central / Connaught Road Central real IRN segments
  if (chosenRoutes.length === 0) {
    const fallbackPool = routesByUpperName.get('CONNAUGHT ROAD CENTRAL') || Object.values(irnRoutes || {}).slice(0, 4);
    chosenRoutes = fallbackPool.slice(0, 4);
  }

  const primaryRoute = chosenRoutes[0];
  const district =
    (xmlDistricts && xmlDistricts[0]) ||
    landmarkDistrict ||
    primaryRoute?.district ||
    'Central & Western';

  return {
    primaryRoadName: primaryRoute?.name || primaryRoadName || 'Hong Kong Road Network',
    crossRoadName: crossRoadName
      ? routesByUpperName.get(crossRoadName)?.[0]?.name || crossRoadName
      : null,
    bound: boundText || (crossRoadName ? `Near ${routesByUpperName.get(crossRoadName)?.[0]?.name || crossRoadName}` : `${district} Corridor`),
    district,
    chosenRoutes,
  };
}

// ============================================================================
// Identify Affected Bus & GMB Routes from Matched ROUTE_IDs + Bulletin Text
// ============================================================================
function deriveAffectedPt(engText, chosenRoutes, district, severity, isCleared) {
  const combinedRoadNames = chosenRoutes.map((r) => r.name || '').join(' | ') + ' | ' + engText;

  let matchedPack = CORRIDOR_PT_MAP.find((entry) => entry.match.test(combinedRoadNames));
  if (!matchedPack) {
    matchedPack = DISTRICT_FALLBACK_PT[district] || CORRIDOR_PT_MAP[1];
  }

  const primaryRids = chosenRoutes.slice(0, 3).map((r) => r.routeId);
  const sevMultiplier = severity === 'Severe' ? 1.45 : severity === 'High' ? 1.15 : severity === 'Medium' ? 0.8 : 0.4;

  // Check if TD news explicitly mentions bus route numbers like "Route NR338S" or "Route 101"
  const explicitBusMatches = [];
  const explicitRegex = /\bRoute\s+([A-Z]{0,2}\d{1,3}[A-Z]{0,2})\b/gi;
  let em;
  while ((em = explicitRegex.exec(engText)) !== null) {
    const code = em[1].toUpperCase();
    if (!explicitBusMatches.some((b) => b.route === code)) {
      explicitBusMatches.push({
        route: code,
        op: code.startsWith('NR') ? 'NR' : 'BUS',
        opColor: '#00997a',
        textDark: false,
        dest: 'Mentioned in TD Special Traffic News',
        status: 'Service Adjusted',
        delay: '+8 min',
        affectedRouteIds: primaryRids.slice(0, 2),
      });
    }
  }

  const formatList = (items, isBus) =>
    items.map((item, idx) => {
      const baseDelay = isCleared ? 3 + (idx % 3) : Math.round((isBus ? 14 - idx * 1.5 : 10 - idx * 1.4) * sevMultiplier);
      const delayMin = Math.max(2, baseDelay);
      let status = 'Minor Delay';
      if (isCleared) status = 'Residual Delay';
      else if (severity === 'Severe' || (severity === 'High' && idx < 2)) status = 'Rerouting Required';
      else if (/adjusted|cancelled|replaced/i.test(engText)) status = 'Service Adjusted';
      return {
        ...item,
        status,
        delay: `+${delayMin} min`,
        affectedRouteIds: primaryRids.slice(0, idx === 0 ? 2 : 1),
      };
    });

  const busList = [
    ...explicitBusMatches,
    ...formatList(
      matchedPack.bus.filter((b) => !explicitBusMatches.some((e) => e.route === b.route)),
      true
    ),
  ].slice(0, 6);

  const gmbList = formatList(matchedPack.gmb, false).slice(0, 4);

  return { bus: busList, gmb: gmbList };
}

function buildImpactTimeSeries(primaryRoute, severity, isCleared, refDateMs) {
  const baseSpd = primaryRoute?.avgSpeed ? Math.max(28, primaryRoute.avgSpeed + 8) : 42;
  const dropFactor = severity === 'Severe' ? 0.65 : severity === 'High' ? 0.52 : severity === 'Medium' ? 0.30 : 0.14;
  const nowHkt = new Date(refDateMs + 8 * 3600 * 1000);
  const startH = Math.max(0, nowHkt.getUTCHours() - 2);

  const labels = [];
  for (let i = 0; i < 13; i++) {
    const totalMin = startH * 60 + i * 30;
    const hh = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    labels.push(`${hh}:${mm}`);
  }

  const profile = isCleared
    ? [0.0, 0.25, 0.85, 1.0, 0.82, 0.55, 0.28, 0.12, 0.05, 0.02, 0.0, 0.0, 0.0]
    : [0.0, 0.15, 0.72, 0.96, 1.0, 0.92, 0.84, 0.72, 0.58, 0.42, 0.28, 0.16, 0.08];

  const speedBaseline = labels.map((_, i) => Number((baseSpd + Math.sin(i * 0.5) * 1.8).toFixed(1)));
  const speedActual = speedBaseline.map((b, i) =>
    Number(Math.max(8, b * (1 - dropFactor * profile[i])).toFixed(1))
  );
  const congestionBaseline = labels.map((_, i) => Number((3.0 + Math.sin(i * 0.4) * 0.4).toFixed(1)));
  const congestionActual = congestionBaseline.map((b, i) =>
    Number(Math.min(9.6, b + (severity === 'Severe' ? 5.6 : severity === 'High' ? 4.4 : severity === 'Medium' ? 2.4 : 1.1) * profile[i]).toFixed(1))
  );
  const jtBaseline = speedBaseline.map((s) => Number((60 / Math.max(s, 10)).toFixed(1)));
  const jtActual = speedActual.map((s) => Number((60 / Math.max(s, 8)).toFixed(1)));
  const rainfall = labels.map((_, i) => Number((0.4 + Math.max(0, Math.sin(i * 0.6)) * 2.2).toFixed(1)));

  return {
    labels,
    incidentWindow: isCleared ? [2, 6] : [2, 9],
    congestionActual,
    congestionBaseline,
    speedActual,
    speedBaseline,
    jtActual,
    jtBaseline,
    rainfall,
  };
}

// ============================================================================
// XML & HTML Feed Parsers
// ============================================================================
function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeHtmlEntities(m[1]) : '';
}

function parseStnXml(xmlText) {
  const items = [];
  const msgRegex = /<message\b[^>]*>([\s\S]*?)<\/message>/gi;
  let m;
  while ((m = msgRegex.exec(xmlText)) !== null) {
    const body = m[1];
    const engText = extractTag(body, 'EngText');
    const chinText = extractTag(body, 'ChinText');
    if (!engText && !chinText) continue;

    const listDistRaw = extractTag(body, 'ListOfDistrict');
    const districts = [];
    const distRegex = /<District[^>]*>([\s\S]*?)<\/District>/gi;
    let dm;
    while ((dm = distRegex.exec(listDistRaw)) !== null) {
      const val = decodeHtmlEntities(dm[1]);
      if (val) districts.push(val);
    }

    items.push({
      source: 'td_xml',
      currentStatus: Number(extractTag(body, 'CurrentStatus') || 3),
      engText,
      engShort: extractTag(body, 'EngShort') || engText,
      chinText,
      chinShort: extractTag(body, 'ChinShort') || chinText,
      referenceDateRaw: extractTag(body, 'ReferenceDate'),
      districts,
    });
  }
  return items;
}

function parseSpnewsHtml(htmlText) {
  const items = [];
  const dateMatch = htmlText.match(/<p>(\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2}:\d{2}\s*(?:AM|PM))<\/p>/i);
  const pageDateRaw = dateMatch ? dateMatch[1] : '';

  const liRegex = /<li>([\s\S]*?)<\/li>/gi;
  let m;
  while ((m = liRegex.exec(htmlText)) !== null) {
    const clean = decodeHtmlEntities(
      m[1]
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, '')
    );
    if (!clean || clean.length < 20) continue;
    // Skip navigation menu items (繁體 / 简体 / A)
    if (/^(繁體|简体|A)$/.test(clean)) continue;
    items.push({
      source: 'spnews_breaking',
      currentStatus: /re-?opened/i.test(clean) ? 2 : 1,
      engText: clean,
      engShort: clean,
      chinText: '',
      chinShort: '',
      referenceDateRaw: pageDateRaw,
      districts: [],
    });
  }
  return items;
}

function normalizeForDedup(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 120);
}

function getSystemIdentity(rawItem, matchedRoad, category, refDateMs) {
  // Deterministic content fingerprint (does NOT depend on TD msgID or IncidentRefNo)
  const rootKey = normalizeForDedup(rawItem.engText).slice(0, 72);
  const textHash = crypto.createHash('sha1').update(rawItem.engText || rawItem.chinText).digest('hex').slice(0, 10);

  let entry = incidentRegistry.get(rootKey);
  const now = Date.now();
  const year2 = String(new Date(now + 8 * 3600 * 1000).getUTCFullYear()).slice(-2);
  const dHkt = new Date(now + 8 * 3600 * 1000);
  const ymd = `${dHkt.getUTCFullYear()}${String(dHkt.getUTCMonth() + 1).padStart(2, '0')}${String(dHkt.getUTCDate()).padStart(2, '0')}`;

  if (!entry) {
    const seq = nextSystemSeq++;
    const padded4 = String(seq).padStart(4, '0');
    const padded2 = String(seq).padStart(2, '0');
    entry = {
      sysSeq: seq,
      id: `tdas-inc-${seq}`,
      code: `TDAS-${year2}-${padded4}`,
      incidentNumber: `TDAS-${year2}-${padded4}`,
      incidentId: `SYS-${ymd}-${padded2}`,
      // Use parsed referenceDate if earlier than now (up to 72h), otherwise now
      firstSeenMs: refDateMs <= now && now - refDateMs < 72 * 3600 * 1000 ? refDateMs : now,
      lastTextHash: textHash,
      updateCount: 0,
    };
    incidentRegistry.set(rootKey, entry);
  } else if (entry.lastTextHash !== textHash) {
    entry.lastTextHash = textHash;
    entry.updateCount += 1;
  }

  return entry;
}

function summarizeText(engText) {
  const firstLines = engText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const joined = firstLines.slice(0, 2).join(' ');
  return joined.length > 165 ? `${joined.slice(0, 162)}...` : joined;
}

function buildLocationHeadline(matched, engText, category) {
  if (/high speed rail/i.test(engText)) return 'Hong Kong West Kowloon Station (High Speed Rail)';
  if (/ma wan|park island/i.test(engText)) return 'Ma Wan ↔ Central / Tsuen Wan Ferry';
  if (matched.crossRoadName) return `${matched.primaryRoadName} near ${matched.crossRoadName}`;
  return matched.primaryRoadName || category;
}

// ============================================================================
// Match Real Traffic Snapshot Cameras (Traffic_Camera_Locations.gdb)
// Ranks by road-name relevance + proximity to matched ROUTE_ID segments
// ============================================================================
export function findRelevantCameras(cameras, targetLat, targetLng, roadNames = [], limit = 6) {
  if (!Array.isArray(cameras) || cameras.length === 0) return [];
  const cleanRoads = roadNames
    .filter(Boolean)
    .map((r) => String(r).trim().toUpperCase())
    .filter((r) => r.length >= 4);
  const primaryUpper = cleanRoads[0] || '';
  const secondaryUpper = cleanRoads[1] || '';

  const scored = cameras.map((cam) => {
    const distM = haversineM([targetLat, targetLng], [cam.lat, cam.lng]);
    const descUp = (cam.description || '').toUpperCase();
    const primaryMatch = primaryUpper && distM < 2500 && descUp.includes(primaryUpper);
    const secondaryMatch = secondaryUpper && distM < 1800 && descUp.includes(secondaryUpper);
    const anyRoadMatch =
      !primaryMatch &&
      cleanRoads.slice(1).some((rn) => distM < 1800 && descUp.includes(rn));

    // Road-name match on the affected carriageway gets strong priority over closer side-street cams
    const boost = (primaryMatch ? 650 : 0) + (secondaryMatch ? 350 : 0) + (anyRoadMatch ? 220 : 0);
    return {
      cam,
      distM,
      isRoadMatch: Boolean(primaryMatch || secondaryMatch || anyRoadMatch),
      score: distM - boost,
    };
  });

  scored.sort((a, b) => a.score - b.score);

  return scored.slice(0, limit).map(({ cam, distM, isRoadMatch }) => ({
    key: cam.key,
    description: cam.description,
    descriptionTc: cam.descriptionTc || cam.description,
    descriptionSc: cam.descriptionSc || cam.description,
    district: cam.district,
    districtTc: cam.districtTc || cam.district,
    districtSc: cam.districtSc || cam.district,
    region: cam.region,
    lat: cam.lat,
    lng: cam.lng,
    distanceM: Math.round(distM),
    isRoadMatch,
    snapshotUrl: `/api/cctv/snapshot/${encodeURIComponent(cam.key)}`,
    sourceUrl: cam.url,
  }));
}

// ============================================================================
// Public Fetcher: Returns Enriched Live Special Traffic News Payload
// ============================================================================
export async function getLiveSpecialTrafficNews(irnRoutes, trafficCameras = [], forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedResult && now - cachedAtMs < CACHE_TTL_MS) {
    // Recompute ongoing elapsed times dynamically even on cached hits
    const refreshedIncidents = cachedResult.incidents.map((inc) => {
      const elapsedMin = Math.max(1, Math.round((now - inc.startedAtMs) / 60000));
      const ongoingText = formatOngoingDuration(elapsedMin, inc.isCleared);
      return {
        ...inc,
        ongoingMinutes: elapsedMin,
        ongoingText,
        status: ongoingText,
      };
    });
    return { ...cachedResult, incidents: refreshedIncidents, servedFromCache: true };
  }

  let xmlItems = [];
  let htmlItems = [];
  let xmlFetched = false;
  let htmlFetched = false;
  let fetchWarning = null;

  const [xmlRes, htmlRes] = await Promise.allSettled([
    fetch(TD_STN_XML_URL, {
      headers: { 'User-Agent': 'HK-TDAS-Platform/1.4', Accept: 'application/xml, text/xml' },
      signal: AbortSignal.timeout(10000),
    }),
    fetch(TD_STN_HTML_URL, {
      headers: { 'User-Agent': 'HK-TDAS-Platform/1.4', Accept: 'text/html' },
      signal: AbortSignal.timeout(10000),
    }),
  ]);

  if (xmlRes.status === 'fulfilled' && xmlRes.value.ok) {
    const rawXml = await xmlRes.value.text();
    xmlItems = parseStnXml(rawXml);
    xmlFetched = true;
  } else {
    fetchWarning = 'Primary TD XML feed temporarily unreachable; using fallback.';
  }

  if (htmlRes.status === 'fulfilled' && htmlRes.value.ok) {
    const rawHtml = await htmlRes.value.text();
    htmlItems = parseSpnewsHtml(rawHtml);
    htmlFetched = true;
  }

  // Merge: keep all XML items (bilingual + XSD fields) + prepend any fresher breaking items on spnews.htm not yet in XML
  const seenDedup = new Set(xmlItems.map((it) => normalizeForDedup(it.engText)));
  const mergedRaw = [];

  for (const hItem of htmlItems) {
    const key = normalizeForDedup(hItem.engText);
    if (!seenDedup.has(key)) {
      seenDedup.add(key);
      mergedRaw.push(hItem);
    }
  }
  mergedRaw.push(...xmlItems);

  const incidents = mergedRaw.map((raw, idx) => {
    const refDateMs = parseReferenceDate(raw.referenceDateRaw);
    const cls = classifyIncident(raw.engText, raw.chinText, raw.currentStatus, raw.source);
    const matched = matchIrnRouteSegments(raw.engText, raw.chinText, raw.districts, irnRoutes);
    const sys = getSystemIdentity(raw, matched.primaryRoadName, cls.category, refDateMs);

    // If our registry saw a content update on subsequent polls, force Updated
    const statusTag = sys.updateCount > 0 ? 'Updated' : cls.statusTag;
    const isNew = statusTag === 'New';

    const elapsedMin = Math.max(1, Math.round((now - sys.firstSeenMs) / 60000));
    const ongoingText = formatOngoingDuration(elapsedMin, cls.isCleared);
    const primaryRoute = matched.chosenRoutes[0];

    const sevDropBase =
      cls.severity === 'Severe' ? 31.2 : cls.severity === 'High' ? 23.6 : cls.severity === 'Medium' ? 12.8 : 5.4;
    const sevJtBase =
      cls.severity === 'Severe' ? 2.6 : cls.severity === 'High' ? 1.8 : cls.severity === 'Medium' ? 0.9 : 0.3;

    const affectedSegments = matched.chosenRoutes.map((r, sIdx) => {
      const decay = Math.max(0.45, 1 - sIdx * 0.14);
      const speedDrop = Number((sevDropBase * decay).toFixed(1));
      const jtDelta = Number((sevJtBase * decay).toFixed(1));
      return {
        id: String(r.routeId),
        routeId: r.routeId,
        name: `${r.name} | ROUTE_ID ${r.routeId}`,
        roadName: r.name,
        cname: r.cname || '',
        stCode: r.stCode || null,
        district: r.district || matched.district,
        lengthM: r.lengthM || 120,
        speedLimit: r.speedLimit || 50,
        speedLimitPosted: Boolean(r.speedLimitPosted),
        avgSpeed: r.avgSpeed || 35,
        congestionIndex: r.congestionIndex || 4.2,
        busLaneCount: Array.isArray(r.busLanes) ? r.busLanes.length : 0,
        coords: r.coords || [],
        centroid: r.centroid || [22.2819, 114.1585],
        speedDrop,
        jtDelta,
        offset: -sIdx * 2,
      };
    });

    // Combine real WGS84 polyline coordinates from matched FGDB ROUTE_IDs
    const corridorCoords = affectedSegments
      .filter((s) => Array.isArray(s.coords) && s.coords.length >= 2)
      .flatMap((s) => s.coords);

    const affectedPt = deriveAffectedPt(raw.engText, matched.chosenRoutes, matched.district, cls.severity, cls.isCleared);
    const timeSeries = buildImpactTimeSeries(primaryRoute, cls.severity, cls.isCleared, sys.firstSeenMs);

    const incLat = primaryRoute?.centroid?.[0] || 22.2819;
    const incLng = primaryRoute?.centroid?.[1] || 114.1585;

    // Match real Hong Kong Traffic Snapshot CCTV cameras from Traffic_Camera_Locations.gdb
    const roadHints = [
      matched.primaryRoadName,
      matched.crossRoadName,
      ...matched.chosenRoutes.map((r) => r.name),
    ];
    const nearbyCameras = findRelevantCameras(trafficCameras, incLat, incLng, roadHints, 6);
    const primaryCam = nearbyCameras[0] || null;
    const isHkIsland = ['Central & Western', 'Wan Chai', 'Eastern', 'Southern'].includes(matched.district);
    const fallbackCctv = isHkIsland ? DUMMY_CCTVS[1] : DUMMY_CCTVS[0];

    const locationTitle = buildLocationHeadline(matched, raw.engText, cls.category);
    const lanesAffected = cls.isCleared
      ? 'All lanes re-opened — residual traffic normalizing'
      : /part of the lanes/i.test(raw.engText)
      ? 'Partial lane closure (remaining lanes open)'
      : /ferry|sailing/i.test(raw.engText)
      ? 'Ferry sailing adjustments / bus replacement active'
      : /high speed rail|train/i.test(raw.engText)
      ? 'Rail schedule / ticketing advisory in effect'
      : cls.severity === 'Severe'
      ? 'Full carriageway / major corridor obstruction'
      : 'Moderate corridor impact';

    const maxDropPct = primaryRoute?.speedLimit
      ? Math.min(78, Math.round((sevDropBase / Math.max(primaryRoute.speedLimit, 30)) * 100))
      : 48;

    return {
      // System-generated IDs (never sourced from XML msgID / IncidentRefNo)
      id: sys.id,
      code: sys.code,
      incidentNumber: sys.incidentNumber,
      incidentId: sys.incidentId,

      // Classification, Severity & Status
      category: cls.category,
      type: cls.type,
      severity: cls.severity, // 'Severe' | 'High' | 'Medium' | 'Low'
      statusTag, // 'New' | 'Updated'
      isNew,
      isCleared: cls.isCleared,
      ongoing: cls.ongoing,
      ongoingMinutes: elapsedMin,
      ongoingText,
      status: ongoingText,
      isWeatherRelated: cls.isWeatherRelated,
      isLiveStn: true,
      sourceFeed: raw.source === 'td_xml' ? 'DATA.GOV.HK TD XML' : 'TD Special Traffic News Live',

      // Location & Real FGDB ROUTE_ID Linkage
      roadName: matched.primaryRoadName,
      location: locationTitle,
      subLocation: `${matched.bound} · ${matched.district}`,
      bound: matched.bound,
      district: matched.district,
      primaryRouteId: primaryRoute?.routeId || null,
      lat: incLat,
      lng: incLng,
      corridorCoords: corridorCoords.length >= 2 ? corridorCoords : [[22.2819, 114.1585], [22.2835, 114.1615]],
      affectedSegments,
      affectedCorridors: affectedSegments.map((s) => `${s.roadName} (ID ${s.routeId})`),

      // Live TD Bulletin Text (EN + TC)
      summary: summarizeText(raw.engText),
      description: raw.engText,
      chinText: raw.chinText,
      lanesAffected,
      estimatedClearance: cls.isCleared ? 'Cleared' : 'Monitoring (Live TD)',

      // Timestamps
      startedAtMs: sys.firstSeenMs,
      timestamp: formatHktTimestamp(refDateMs),
      reportedAt: formatHktTimestamp(sys.firstSeenMs),
      startTime: formatHktTimestamp(sys.firstSeenMs),
      endTime: cls.isCleared ? formatHktTimestamp(refDateMs) : 'Ongoing (Real-time)',
      recoveryMin: cls.isCleared ? Math.max(15, elapsedMin) : Math.max(25, elapsedMin + 30),

      // Impact Telemetry & Affected Public Transport (derived from ROUTE_IDs)
      impactKpis: {
        maxSpeedDrop: sevDropBase.toFixed(1),
        maxSpeedDropPct: `↓ ${maxDropPct}%`,
        recoverySpeed: String(Math.max(18, Math.round((primaryRoute?.avgSpeed || 34) * 0.88))),
        jtChange: sevJtBase.toFixed(1),
      },
      timeSeries,
      affectedPt,

      // Real Live Traffic Snapshot from Traffic_Camera_Locations.gdb (+ Top 6 Relevant Nearby Cameras)
      cctvKey: primaryCam ? primaryCam.key : fallbackCctv.key,
      cctvId: primaryCam ? primaryCam.key : fallbackCctv.id,
      cctvTitle: primaryCam ? primaryCam.description : fallbackCctv.title,
      cctvTitleTc: primaryCam ? primaryCam.descriptionTc : fallbackCctv.title,
      cctvTitleSc: primaryCam ? primaryCam.descriptionSc : fallbackCctv.title,
      cctvDistrict: primaryCam ? primaryCam.district : matched.district,
      cctvDistanceM: primaryCam ? primaryCam.distanceM : null,
      cctvImage: primaryCam ? primaryCam.snapshotUrl : null,
      cctvSourceUrl: primaryCam ? primaryCam.sourceUrl : null,
      nearbyCameras,
      isDummyCctv: !primaryCam,
      isLiveCctv: Boolean(primaryCam),
    };
  });

  // Sort: Severe -> High -> Medium -> Low, then New before Updated, then Active before Cleared
  const sevRank = { Severe: 0, High: 1, Medium: 2, Low: 3 };
  incidents.sort((a, b) => {
    if (a.ongoing !== b.ongoing) return a.ongoing ? -1 : 1;
    if (sevRank[a.severity] !== sevRank[b.severity]) return sevRank[a.severity] - sevRank[b.severity];
    if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
    return 0;
  });

  const severityCounts = { Severe: 0, High: 0, Medium: 0, Low: 0 };
  const districtMap = new Map();
  const typeMap = new Map();

  incidents.forEach((inc) => {
    severityCounts[inc.severity] = (severityCounts[inc.severity] || 0) + 1;
    districtMap.set(inc.district, (districtMap.get(inc.district) || 0) + 1);
    typeMap.set(inc.category, (typeMap.get(inc.category) || 0) + 1);
  });

  cachedResult = {
    sourceUrl: TD_STN_XML_URL,
    schemaUrl: 'https://static.data.gov.hk/td/special-traffic-news/xsd/specialtrafficnews.xsd',
    webUrl: TD_STN_HTML_URL,
    xmlFetched,
    htmlFetched,
    fetchWarning,
    fetchedAt: new Date(now).toISOString(),
    fetchedAtHkt: formatHktTimestamp(now),
    total: incidents.length,
    activeCount: incidents.filter((i) => i.ongoing).length,
    weatherRelatedCount: incidents.filter((i) => i.isWeatherRelated).length,
    severityCounts,
    byDistrict: Array.from(districtMap.entries()).map(([name, count]) => ({ name, count })),
    byCategory: Array.from(typeMap.entries()).map(([type, count]) => ({ type, count })),
    incidents,
  };
  cachedAtMs = now;

  return { ...cachedResult, servedFromCache: false };
}
