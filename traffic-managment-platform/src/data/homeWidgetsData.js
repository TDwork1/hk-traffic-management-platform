// ============================================================================
// TDAS 1.0 Dashboard Additional Analytics Widgets Dataset
// 1) Monthly Traffic Calendar (Oct–Dec 2026)
// 2) Real-Time Hong Kong Tunnel Tolls (HKeToll Time-Varying + Vehicle Classes)
// 3) Personal Road & District Watchlist Monitor
// ============================================================================

function generateMonthDays(year, monthIdx, numDays, specialEvents = {}) {
  const days = [];
  for (let d = 1; d <= numDays; d++) {
    const dt = new Date(year, monthIdx, d);
    const dow = dt.getDay(); // 0=Sun, 6=Sat
    const isWeekend = dow === 0 || dow === 6;
    const special = specialEvents[d] || null;
    const seed = (year * 17 + (monthIdx + 1) * 31 + d * 13) % 100;

    let congestion;
    let avgSpeed;
    if (special?.congestion) {
      congestion = special.congestion;
      avgSpeed = special.avgSpeed;
    } else if (isWeekend) {
      congestion = Number((2.1 + (seed % 18) * 0.1).toFixed(1));
      avgSpeed = Number((46.8 - (congestion - 2.0) * 4.4).toFixed(1));
    } else {
      // Friday tends to be slightly busier in HK
      const friBoost = dow === 5 ? 0.65 : dow === 1 ? 0.25 : 0;
      congestion = Number((3.6 + friBoost + (seed % 26) * 0.1).toFixed(1));
      avgSpeed = Number(Math.max(24.5, 48.2 - congestion * 3.1).toFixed(1));
    }

    const level =
      congestion >= 6.8
        ? 'severe'
        : congestion >= 5.5
        ? 'congested'
        : congestion >= 4.0
        ? 'slow'
        : congestion >= 2.6
        ? 'light'
        : 'free';

    days.push({
      day: d,
      dow,
      isWeekend,
      congestion,
      avgSpeed,
      level,
      peakHour: isWeekend ? '15:30' : dow === 5 ? '18:15' : '08:45',
      tag: special?.tag || (isWeekend ? 'Weekend' : 'Weekday'),
      note: special?.note || (isWeekend ? 'Leisure traffic near Sai Kung & CWB' : 'Normal AM/PM cross-harbour commuter peaks'),
    });
  }
  return days;
}

export const TRAFFIC_CALENDAR_MONTHS = [
  {
    id: '2026-10',
    label: 'October 2026',
    shortLabel: 'Oct 2026',
    startDow: new Date(2026, 9, 1).getDay(),
    days: generateMonthDays(2026, 9, 31, {
      1: { congestion: 2.4, avgSpeed: 46.2, tag: 'Public Holiday', note: 'National Day Fireworks — evening harbourfront road closures' },
      9: { congestion: 6.9, avgSpeed: 26.8, tag: 'Amber Rainstorm', note: 'Heavy morning rainstorm delayed cross-harbour tunnels' },
      19: { congestion: 2.6, avgSpeed: 45.4, tag: 'Public Holiday', note: 'Chung Yeung Festival — cemetery road controls in Chai Wan & Tseung Kwan O' },
      23: { congestion: 6.2, avgSpeed: 29.1, tag: 'Incident Surge', note: 'Major breakdown on Tate\'s Cairn Tunnel approach during PM peak' },
    }),
  },
  {
    id: '2026-11',
    label: 'November 2026',
    shortLabel: 'Nov 2026',
    startDow: new Date(2026, 10, 1).getDay(),
    days: generateMonthDays(2026, 10, 30, {
      6: { congestion: 6.4, avgSpeed: 28.4, tag: 'Friday Peak', note: 'Heavy Wan Chai & Central exhibition traffic' },
      8: { congestion: 4.4, avgSpeed: 34.8, tag: 'Query Baseline', note: 'Moderate Sunday retail traffic across Kowloon & HK Island' },
      14: { congestion: 5.8, avgSpeed: 31.2, tag: 'Kai Tak Event', note: 'International concert at Kai Tak Sports Park (50,000 attendees)' },
      20: { congestion: 7.1, avgSpeed: 25.6, tag: 'Signal No.3', note: 'Strong Wind Signal No.3 slowed Tsing Ma & Ting Kau corridors' },
    }),
  },
  {
    id: '2026-12',
    label: 'December 2026',
    shortLabel: 'Dec 2026',
    startDow: new Date(2026, 11, 1).getDay(),
    days: generateMonthDays(2026, 11, 31, {
      4: { congestion: 6.6, avgSpeed: 27.9, tag: 'Holiday Shopping', note: 'Pre-Christmas Friday congestion in Causeway Bay & Tsim Sha Tsui' },
      11: { congestion: 6.8, avgSpeed: 27.1, tag: 'Friday Peak', note: 'WinterFest evening traffic across Central & West Kowloon' },
      14: { congestion: 4.4, avgSpeed: 38.4, tag: 'Today · Red Rain', note: 'Today: Red Rainstorm Warning active; slow approaches at Aberdeen & CHT' },
      24: { congestion: 7.3, avgSpeed: 24.8, tag: 'Christmas Eve', note: 'LKF & TST pedestrianisation road closures from 18:00 HKT' },
      25: { congestion: 2.2, avgSpeed: 47.6, tag: 'Public Holiday', note: 'Christmas Day — light territory-wide traffic' },
      26: { congestion: 2.5, avgSpeed: 46.0, tag: 'Public Holiday', note: 'Boxing Day — moderate shopping district demand' },
      31: { congestion: 7.2, avgSpeed: 25.1, tag: 'NYE Countdown', note: 'Victoria Harbour countdown closures from 19:00 HKT' },
    }),
  },
];

// ============================================================================
// 2) Real-Time Hong Kong Tunnel Tolls (HKeToll Time-Varying Rules)
// ============================================================================

export const TOLL_VEHICLE_TYPES = [
  { id: 'private_car', label: 'Private Car', short: 'Private Car' },
  { id: 'taxi', label: 'Taxi', short: 'Taxi' },
  { id: 'motorcycle', label: 'Motorcycle', short: 'Motorcycle' },
  { id: 'commercial', label: 'Commercial / LGV', short: 'Commercial' },
  { id: 'bus', label: 'Franchised Bus', short: 'Bus' },
];

export const HK_TUNNEL_TOLLS = [
  {
    id: 'whc',
    name: 'Western Harbour Crossing',
    short: 'WHC',
    route: 'Route 3',
    lat: 22.297,
    lng: 114.154,
    mode: 'time-varying',
    prices: {
      private_car: { peak: 60, normal: 30, offpeak: 20, sunNormal: 25, sunOffpeak: 20 },
      motorcycle: { peak: 24, normal: 12, offpeak: 8, sunNormal: 10, sunOffpeak: 8 },
      taxi: { fixed: 25 },
      commercial: { fixed: 50 },
      bus: { fixed: 0 },
    },
  },
  {
    id: 'cht',
    name: 'Cross-Harbour Tunnel',
    short: 'CHT',
    route: 'Route 1',
    lat: 22.292,
    lng: 114.181,
    mode: 'time-varying',
    prices: {
      private_car: { peak: 40, normal: 30, offpeak: 20, sunNormal: 25, sunOffpeak: 20 },
      motorcycle: { peak: 16, normal: 12, offpeak: 8, sunNormal: 10, sunOffpeak: 8 },
      taxi: { fixed: 25 },
      commercial: { fixed: 50 },
      bus: { fixed: 0 },
    },
  },
  {
    id: 'ehc',
    name: 'Eastern Harbour Crossing',
    short: 'EHC',
    route: 'Route 2',
    lat: 22.299,
    lng: 114.228,
    mode: 'time-varying',
    prices: {
      private_car: { peak: 40, normal: 30, offpeak: 20, sunNormal: 25, sunOffpeak: 20 },
      motorcycle: { peak: 16, normal: 12, offpeak: 8, sunNormal: 10, sunOffpeak: 8 },
      taxi: { fixed: 25 },
      commercial: { fixed: 50 },
      bus: { fixed: 0 },
    },
  },
  {
    id: 'tlt',
    name: 'Tai Lam Tunnel',
    short: 'TLT',
    route: 'Route 3 (NT)',
    lat: 22.416,
    lng: 114.072,
    mode: 'time-varying',
    prices: {
      private_car: { peak: 45, normal: 30, offpeak: 18, sunNormal: 18, sunOffpeak: 18 },
      motorcycle: { peak: 18, normal: 12, offpeak: 7.2, sunNormal: 7.2, sunOffpeak: 7.2 },
      taxi: { fixed: 28 },
      commercial: { fixed: 43 },
      bus: { fixed: 0 },
    },
  },
  {
    id: 'tct',
    name: 'Tate\'s Cairn Tunnel',
    short: 'TCT',
    route: 'Route 2',
    lat: 22.356,
    lng: 114.211,
    mode: 'fixed',
    prices: {
      private_car: { fixed: 20 },
      motorcycle: { fixed: 15 },
      taxi: { fixed: 20 },
      commercial: { fixed: 24 },
      bus: { fixed: 0 },
    },
  },
  {
    id: 'lrt',
    name: 'Lion Rock Tunnel',
    short: 'LRT',
    route: 'Route 1',
    lat: 22.353,
    lng: 114.179,
    mode: 'fixed',
    prices: {
      private_car: { fixed: 8 },
      motorcycle: { fixed: 8 },
      taxi: { fixed: 8 },
      commercial: { fixed: 8 },
      bus: { fixed: 0 },
    },
  },
  {
    id: 'abt',
    name: 'Aberdeen Tunnel',
    short: 'ABT',
    route: 'Route 1',
    lat: 22.259,
    lng: 114.178,
    mode: 'fixed',
    prices: {
      private_car: { fixed: 8 },
      motorcycle: { fixed: 8 },
      taxi: { fixed: 8 },
      commercial: { fixed: 8 },
      bus: { fixed: 0 },
    },
  },
  {
    id: 'smt',
    name: 'Shing Mun Tunnels',
    short: 'SMT',
    route: 'Route 9',
    lat: 22.378,
    lng: 114.156,
    mode: 'fixed',
    prices: {
      private_car: { fixed: 8 },
      motorcycle: { fixed: 8 },
      taxi: { fixed: 8 },
      commercial: { fixed: 8 },
      bus: { fixed: 0 },
    },
  },
  {
    id: 'tko',
    name: 'Tseung Kwan O Tunnel',
    short: 'TKO',
    route: 'Route 7',
    lat: 22.315,
    lng: 114.247,
    mode: 'free',
    prices: {
      private_car: { fixed: 0 },
      motorcycle: { fixed: 0 },
      taxi: { fixed: 0 },
      commercial: { fixed: 0 },
      bus: { fixed: 0 },
    },
  },
];

/**
 * Evaluates exact HK HKeToll tariff tier, price (HK$), and next transition
 * for a given tunnel, vehicle class, minute-of-day (0..1439), and day type.
 */
export function evaluateTunnelToll(tunnel, vehicleId, minuteOfDay, isSunday = false) {
  const p = tunnel.prices[vehicleId] || tunnel.prices.private_car;

  if (tunnel.mode === 'free' || p.fixed === 0) {
    return { price: 0, tier: 'Free', tierKey: 'free', nextText: 'Toll-free 24h' };
  }
  if (p.fixed !== undefined) {
    return { price: p.fixed, tier: 'Fixed', tierKey: 'fixed', nextText: 'All-day flat rate' };
  }

  // Time-varying calculation (Private Car & Motorcycle on WHC / CHT / EHC / TLT)
  if (isSunday) {
    // Sundays & Public Holidays: Normal 10:15 - 19:15, Off-Peak otherwise
    const inSunNormal = minuteOfDay >= 615 && minuteOfDay < 1155;
    if (p.sunNormal === p.sunOffpeak) {
      return { price: p.sunOffpeak, tier: 'Off-Peak', tierKey: 'offpeak', nextText: 'Sun/PH all-day flat' };
    }
    return inSunNormal
      ? { price: p.sunNormal, tier: 'Normal', tierKey: 'normal', nextText: `HK$${p.sunOffpeak} at 19:15` }
      : { price: p.sunOffpeak, tier: 'Off-Peak', tierKey: 'offpeak', nextText: `HK$${p.sunNormal} at 10:15` };
  }

  // Mon–Sat official HKeToll windows:
  // AM Peak: 07:30 (450) - 10:15 (615)
  // Normal:  10:15 (615) - 16:30 (990)
  // PM Peak: 16:30 (990) - 19:00 (1140)
  // Off-Peak: 19:00 - 07:30
  if (minuteOfDay >= 450 && minuteOfDay < 615) {
    return { price: p.peak, tier: 'Peak', tierKey: 'peak', nextText: `HK$${p.normal} at 10:15` };
  }
  if (minuteOfDay >= 615 && minuteOfDay < 990) {
    return { price: p.normal, tier: 'Normal', tierKey: 'normal', nextText: `HK$${p.peak} at 16:30` };
  }
  if (minuteOfDay >= 990 && minuteOfDay < 1140) {
    return { price: p.peak, tier: 'Peak', tierKey: 'peak', nextText: `HK$${p.offpeak} at 19:00` };
  }
  return { price: p.offpeak, tier: 'Off-Peak', tierKey: 'offpeak', nextText: `HK$${p.peak} at 07:30` };
}

// ============================================================================
// 3) Personal Road & District Watchlist Monitor Catalog
// ============================================================================

export const WATCHLIST_ITEMS_CATALOG = [
  // Key Hong Kong Roads
  { id: 'road-cht', kind: 'road', refId: 'route-1', name: 'Cross-Harbour Tunnel', subtitle: 'Hung Hom ↔ Causeway Bay', congestion: 7.4, speed: 18.4, speedDelta: -7.8, level: 'congested', lat: 22.292, lng: 114.181, spark: [4.2, 5.1, 6.8, 7.6, 7.2, 7.4] },
  { id: 'road-gloucester', kind: 'road', refId: 'route-4', name: 'Gloucester Road', subtitle: 'Wan Chai Eastbound', congestion: 6.2, speed: 22.6, speedDelta: -4.9, level: 'congested', lat: 22.279, lng: 114.176, spark: [3.8, 4.9, 5.6, 6.0, 6.5, 6.2] },
  { id: 'road-lcr', kind: 'road', refId: 'route-7', name: 'Lung Cheung Road', subtitle: 'Wong Tai Sin ↔ Kwun Tong', congestion: 5.1, speed: 41.2, speedDelta: -4.4, level: 'slow', lat: 22.342, lng: 114.184, spark: [3.4, 4.1, 4.8, 5.3, 5.0, 5.1] },
  { id: 'road-wkh', kind: 'road', refId: 'route-3', name: 'West Kowloon Highway', subtitle: 'Olympic ↔ Western Harbour', congestion: 3.1, speed: 64.5, speedDelta: +3.2, level: 'light', lat: 22.318, lng: 114.158, spark: [2.8, 3.3, 3.6, 3.2, 3.0, 3.1] },
  { id: 'road-tolo', kind: 'road', refId: 'route-9', name: 'Tolo Highway', subtitle: 'Sha Tin ↔ Tai Po', congestion: 3.6, speed: 69.8, speedDelta: +1.6, level: 'light', lat: 22.425, lng: 114.208, spark: [2.9, 3.4, 4.2, 3.9, 3.5, 3.6] },
  { id: 'road-ktb', kind: 'road', refId: 'route-2', name: 'Kwun Tong Bypass', subtitle: 'Kowloon Bay ↔ Yau Tong', congestion: 4.8, speed: 48.2, speedDelta: -3.8, level: 'slow', lat: 22.317, lng: 114.215, spark: [3.5, 4.2, 4.9, 5.1, 4.7, 4.8] },
  { id: 'road-aberdeen', kind: 'road', refId: 'route-1', name: 'Aberdeen Tunnel Approach', subtitle: 'Wong Chuk Hang ↔ Wan Chai', congestion: 5.4, speed: 34.0, speedDelta: -5.2, level: 'slow', lat: 22.256, lng: 114.176, spark: [3.2, 4.4, 5.8, 6.1, 5.6, 5.4] },
  { id: 'road-tmr', kind: 'road', refId: 'route-9', name: 'Tuen Mun Road', subtitle: 'Sham Tseng ↔ Tsuen Wan', congestion: 4.6, speed: 52.4, speedDelta: -2.9, level: 'slow', lat: 22.368, lng: 114.076, spark: [3.8, 4.2, 5.0, 4.8, 4.5, 4.6] },

  // Hong Kong Districts
  { id: 'dist-wc', kind: 'district', refId: 'wc', name: 'Wan Chai District', subtitle: 'Hong Kong Island', congestion: 5.6, speed: 21.9, speedDelta: -3.4, level: 'congested', lat: 22.279, lng: 114.178, spark: [3.6, 4.8, 5.4, 5.9, 5.5, 5.6] },
  { id: 'dist-cw', kind: 'district', refId: 'cw', name: 'Central & Western District', subtitle: 'Hong Kong Island', congestion: 5.2, speed: 19.4, speedDelta: -2.8, level: 'slow', lat: 22.282, lng: 114.156, spark: [3.4, 4.6, 5.1, 5.5, 5.3, 5.2] },
  { id: 'dist-ytm', kind: 'district', refId: 'ytm', name: 'Yau Tsim Mong District', subtitle: 'Kowloon West', congestion: 5.8, speed: 18.2, speedDelta: -4.1, level: 'congested', lat: 22.315, lng: 114.169, spark: [4.1, 4.9, 5.5, 6.1, 5.9, 5.8] },
  { id: 'dist-kt', kind: 'district', refId: 'kt', name: 'Kwun Tong District', subtitle: 'Kowloon East', congestion: 4.9, speed: 22.6, speedDelta: -2.2, level: 'slow', lat: 22.313, lng: 114.226, spark: [3.5, 4.3, 4.8, 5.2, 5.0, 4.9] },
  { id: 'dist-st', kind: 'district', refId: 'st', name: 'Sha Tin District', subtitle: 'New Territories East', congestion: 3.1, speed: 38.4, speedDelta: +1.9, level: 'light', lat: 22.381, lng: 114.188, spark: [2.4, 3.0, 3.5, 3.3, 3.2, 3.1] },
  { id: 'dist-tw', kind: 'district', refId: 'tw', name: 'Tsuen Wan District', subtitle: 'New Territories West', congestion: 2.5, speed: 36.8, speedDelta: +2.4, level: 'free', lat: 22.371, lng: 114.114, spark: [2.1, 2.5, 2.8, 2.7, 2.6, 2.5] },
  { id: 'dist-kc', kind: 'district', refId: 'kc', name: 'Kowloon City District', subtitle: 'Kowloon Central', congestion: 4.3, speed: 24.5, speedDelta: -1.6, level: 'slow', lat: 22.328, lng: 114.192, spark: [3.1, 3.8, 4.4, 4.5, 4.2, 4.3] },
  { id: 'dist-south', kind: 'district', refId: 'south', name: 'Southern District', subtitle: 'Hong Kong Island', congestion: 3.7, speed: 31.2, speedDelta: -0.9, level: 'light', lat: 22.248, lng: 114.167, spark: [2.6, 3.2, 3.9, 4.0, 3.8, 3.7] },
];

export const DEFAULT_WATCHLIST_IDS = ['road-cht', 'dist-wc', 'road-lcr'];
