// ============================================================================
// Live Hong Kong Observatory (HKO) Real-Time Weather Service (DATA.GOV.HK)
// Aggregates:
//   1. Current Weather Report (rhrread) — 27 station temps, humidity, UV, 18-district rain, icon
//   2. Weather Warning Summary & Info (warnsum, warningInfo, swt)
//   3. Local Weather Forecast (flw)
//   4. Gridded Rainfall Nowcast in Hong Kong (F3/Gridded_rainfall_nowcast.csv)
//   5. Regional 10-Minute Mean Wind Speed & Gusts (latest_10min_wind.csv)
// ============================================================================

const HKO_RHRREAD_URL = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=en';
const HKO_WARNSUM_URL = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=en';
const HKO_WARNINFO_URL = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warningInfo&lang=en';
const HKO_FLW_URL = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=flw&lang=en';
const HKO_SWT_URL = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=swt&lang=en';
const HKO_WIND_CSV_URL = 'https://data.weather.gov.hk/weatherAPI/hko_data/regional-weather/latest_10min_wind.csv';
const HKO_GRIDDED_NOWCAST_URL = 'https://data.weather.gov.hk/weatherAPI/hko_data/F3/Gridded_rainfall_nowcast.csv';

const CACHE_TTL_MS = 2 * 60 * 1000; // 2-minute live cache
let cachedWeather = null;
let cachedAtMs = 0;

// Official HKO Weather Condition Icon Code -> Human-Readable Condition
const HKO_ICON_MAP = {
  50: 'Sunny',
  51: 'Sunny Periods',
  52: 'Sunny Intervals',
  53: 'Sunny Periods with A Few Showers',
  54: 'Sunny Intervals with Showers',
  60: 'Cloudy',
  61: 'Overcast',
  62: 'Light Rain',
  63: 'Rain',
  64: 'Heavy Rain',
  65: 'Thunderstorms',
  70: 'Fine (Night)',
  71: 'Fine (Night)',
  72: 'Fine (Night)',
  73: 'Fine (Night)',
  74: 'Fine (Night)',
  75: 'Fine (Night)',
  76: 'Mainly Cloudy (Night)',
  77: 'Mainly Fine (Night)',
  80: 'Windy',
  81: 'Dry',
  82: 'Humid',
  83: 'Fog',
  84: 'Mist',
  85: 'Haze',
  90: 'Hot',
  91: 'Warm',
  92: 'Cool',
  93: 'Cold',
};

// Known WGS84 coordinates for HKO Automatic Weather Stations (for map plotting)
const HKO_STATION_COORDS = {
  "King's Park": [22.3119, 114.1728],
  'Hong Kong Observatory': [22.3019, 114.1742],
  'Wong Chuk Hang': [22.2478, 114.1736],
  'Ta Kwu Ling': [22.5286, 114.1567],
  'Lau Fau Shan': [22.4689, 113.9836],
  'Tai Po': [22.4461, 114.1789],
  'Sha Tin': [22.4025, 114.2100],
  'Tuen Mun': [22.3858, 113.9642],
  'Tseung Kwan O': [22.3158, 114.2556],
  'Sai Kung': [22.3756, 114.2744],
  'Cheung Chau': [22.2011, 114.0267],
  'Chek Lap Kok': [22.3094, 113.9219],
  'Tsing Yi': [22.3442, 114.1100],
  'Shek Kong': [22.4361, 114.0847],
  'Tsuen Wan Ho Koon': [22.3836, 114.1078],
  'Tsuen Wan Shing Mun Valley': [22.3756, 114.1267],
  'Hong Kong Park': [22.2783, 114.1622],
  'Shau Kei Wan': [22.2817, 114.2361],
  'Kowloon City': [22.3350, 114.1847],
  'Happy Valley': [22.2706, 114.1836],
  'Wong Tai Sin': [22.3394, 114.2053],
  'Stanley': [22.2142, 114.2186],
  'Kwun Tong': [22.3186, 114.2247],
  'Sham Shui Po': [22.3358, 114.1369],
  'Kai Tak Runway Park': [22.3097, 114.2133],
  'Kai Tak': [22.3097, 114.2133],
  'Yuen Long Park': [22.4408, 114.0183],
  'Tai Mei Tuk': [22.4753, 114.2375],
  'Central Pier': [22.2889, 114.1558],
  'Green Island': [22.2850, 114.1128],
  'Star Ferry': [22.2933, 114.1686],
  'North Point': [22.2944, 114.1997],
  "Tate's Cairn": [22.3578, 114.2178],
  'Waglan Island': [22.1822, 114.3033],
  'Tap Mun': [22.4714, 114.3606],
  'Wetland Park': [22.4667, 114.0089],
};

// Approximate WGS84 centroids for the 18 HKO rainfall districts
const HKO_DISTRICT_COORDS = {
  'Central & Western District': [22.2819, 114.1550],
  'Eastern District': [22.2841, 114.2241],
  'Kwai Tsing': [22.3549, 114.1261],
  'Islands District': [22.2611, 113.9461],
  'North District': [22.4947, 114.1381],
  'Sai Kung': [22.3814, 114.2705],
  'Sha Tin': [22.3871, 114.1953],
  'Southern District': [22.2473, 114.1588],
  'Tai Po': [22.4508, 114.1642],
  'Tsuen Wan': [22.3713, 114.1141],
  'Tuen Mun': [22.3908, 113.9725],
  'Wan Chai': [22.2797, 114.1717],
  'Yuen Long': [22.4445, 114.0222],
  'Yau Tsim Mong': [22.3125, 114.1705],
  'Sham Shui Po': [22.3307, 114.1622],
  'Kowloon City': [22.3282, 114.1916],
  'Wong Tai Sin': [22.3420, 114.1938],
  'Kwun Tong': [22.3133, 114.2258],
};

function formatHktTime(isoOrMs) {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (Number.isNaN(ms)) return '';
  const d = new Date(ms + 8 * 3600 * 1000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mon = months[d.getUTCMonth()];
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${dd} ${mon} ${yyyy} ${hh}:${mm}`;
}

function formatCompactYmdHm(str = '') {
  // e.g. 202612161112 -> 11:12
  const m = String(str).trim().match(/^\d{8}(\d{2})(\d{2})$/);
  return m ? `${m[1]}:${m[2]}` : str;
}

function getWarningMeta(code = '', name = '') {
  const up = `${code} ${name}`.toUpperCase();
  if (up.includes('WRAINB') || up.includes('BLACK RAINSTORM')) return { severity: 'Severe', color: '#1e1b4b', badge: 'Black Rain' };
  if (up.includes('WRAINR') || up.includes('RED RAINSTORM')) return { severity: 'Severe', color: '#dc2626', badge: 'Red Rain' };
  if (up.includes('WRAINA') || up.includes('AMBER RAINSTORM')) return { severity: 'High', color: '#d97706', badge: 'Amber Rain' };
  if (up.includes('TC8') || up.includes('TC9') || up.includes('TC10') || up.includes('NO. 8') || up.includes('NO. 9') || up.includes('NO. 10')) {
    return { severity: 'Severe', color: '#b90e1f', badge: code || 'Typhoon' };
  }
  if (up.includes('TC3') || up.includes('TC1') || up.includes('TYPHOON') || up.includes('TROPICAL CYCLONE')) {
    return { severity: 'High', color: '#ea580c', badge: code || 'T1/T3' };
  }
  if (up.includes('WFNTSA') || up.includes('FLOODING') || up.includes('WL') || up.includes('LANDSLIP')) {
    return { severity: 'High', color: '#dc2626', badge: 'Hazard' };
  }
  if (up.includes('WTS') || up.includes('THUNDERSTORM') || up.includes('WMSGNL') || up.includes('MONSOON')) {
    return { severity: 'Medium', color: '#f59e0b', badge: 'Advisory' };
  }
  if (up.includes('WFIRE') || up.includes('FIRE DANGER')) {
    return { severity: 'Medium', color: '#ea580c', badge: 'Fire Danger' };
  }
  if (up.includes('WHOT') || up.includes('WCOLD')) {
    return { severity: 'Low', color: '#0284c7', badge: 'Temp' };
  }
  return { severity: 'Medium', color: '#36aec2', badge: 'Warning' };
}

function parseWindCsv(csvText) {
  const lines = String(csvText || '').split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',').map((s) => s.trim());
    if (parts.length < 5) continue;
    const [dateTime, station, direction, speedRaw, gustRaw] = parts;
    const speedKmh = Number(speedRaw);
    const gustKmh = Number(gustRaw);
    if (!station) continue;
    const coords = HKO_STATION_COORDS[station] || null;
    out.push({
      dateTime,
      timeLabel: formatCompactYmdHm(dateTime),
      station,
      direction: direction || 'Variable',
      speedKmh: Number.isFinite(speedKmh) ? speedKmh : null,
      gustKmh: Number.isFinite(gustKmh) ? gustKmh : null,
      lat: coords ? coords[0] : null,
      lng: coords ? coords[1] : null,
    });
  }
  return out;
}

function parseGriddedNowcastCsv(csvText) {
  const lines = String(csvText || '').split(/\r?\n/);
  let updatedRaw = '';
  let endingRaw = '';
  let hkGridCount = 0;
  let wetGridCount = 0;
  let maxNowcastMm = 0;
  let sumMm = 0;
  const wetCells = [];
  const sampleDryCells = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const parts = line.split(',');
    if (parts.length < 5) continue;
    const lat = Number(parts[2]);
    const lng = Number(parts[3]);
    // Filter tightly to Hong Kong territory bounding box
    if (lat < 22.13 || lat > 22.58 || lng < 113.80 || lng > 114.46) continue;

    if (!updatedRaw) {
      updatedRaw = parts[0].trim();
      endingRaw = parts[1].trim();
    }
    const mm = Number(parts[4]);
    const val = Number.isFinite(mm) ? mm : 0;
    hkGridCount++;
    sumMm += val;
    if (val > maxNowcastMm) maxNowcastMm = val;

    if (val > 0) {
      wetGridCount++;
      wetCells.push([Number(lat.toFixed(3)), Number(lng.toFixed(3)), Number(val.toFixed(2))]);
    } else if (hkGridCount % 12 === 0) {
      // Lightweight sample of dry grid coverage for map confirmation
      sampleDryCells.push([Number(lat.toFixed(3)), Number(lng.toFixed(3)), 0]);
    }
  }

  return {
    updatedRaw,
    endingRaw,
    windowLabel: updatedRaw && endingRaw ? `${formatCompactYmdHm(updatedRaw)}–${formatCompactYmdHm(endingRaw)} HKT` : 'Live 30-min Window',
    hkGridCount,
    wetGridCount,
    maxNowcastMm: Number(maxNowcastMm.toFixed(2)),
    avgNowcastMm: hkGridCount > 0 ? Number((sumMm / hkGridCount).toFixed(2)) : 0,
    // Cap wet cells at 450 highest-intensity points if torrential storm covers all HK
    wetCells: wetCells.sort((a, b) => b[2] - a[2]).slice(0, 450),
    sampleDryCells: sampleDryCells.slice(0, 60),
  };
}

async function fetchSafeJson(url, headers, timeoutMs = 12000) {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchSafeText(url, headers, timeoutMs = 22000) {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return '';
    return await res.text();
  } catch {
    return '';
  }
}

export async function getLiveHkoWeather(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedWeather && now - cachedAtMs < CACHE_TTL_MS) {
    return { ...cachedWeather, servedFromCache: true };
  }

  const headers = { 'User-Agent': 'HK-TDAS-Platform/1.5', Accept: 'application/json,text/csv,*/*' };
  const [rhr, warnSumRaw, warnInfoRaw, flw, swt, windCsv, nowcastCsv] = await Promise.all([
    fetchSafeJson(HKO_RHRREAD_URL, headers, 12000),
    fetchSafeJson(HKO_WARNSUM_URL, headers, 12000),
    fetchSafeJson(HKO_WARNINFO_URL, headers, 12000),
    fetchSafeJson(HKO_FLW_URL, headers, 12000),
    fetchSafeJson(HKO_SWT_URL, headers, 12000),
    fetchSafeText(HKO_WIND_CSV_URL, headers, 12000),
    fetchSafeText(HKO_GRIDDED_NOWCAST_URL, headers, 24000),
  ]);
  const warnSum = warnSumRaw || {};
  const warnInfo = warnInfoRaw || {};

  // 1. Temperatures across 27 stations
  const tempData = rhr?.temperature?.data || [];
  const hkoTempObj =
    tempData.find((t) => t.place === 'Hong Kong Observatory') ||
    tempData.find((t) => t.place === "King's Park") ||
    tempData[0] ||
    null;
  const primaryTempC = hkoTempObj ? Number(hkoTempObj.value) : null;
  const tempValues = tempData.map((t) => Number(t.value)).filter(Number.isFinite);
  const minTempC = tempValues.length ? Math.min(...tempValues) : primaryTempC;
  const maxTempC = tempValues.length ? Math.max(...tempValues) : primaryTempC;

  // 2. Wind stations (10-min mean speed, direction, gust)
  const windStations = parseWindCsv(windCsv);
  const windByStation = new Map(windStations.map((w) => [w.station.toLowerCase(), w]));
  const primaryWind =
    windStations.find((w) => w.station === 'Central Pier') ||
    windStations.find((w) => w.station === 'Kai Tak') ||
    windStations.find((w) => w.station === 'Star Ferry') ||
    windStations.find((w) => w.speedKmh != null) ||
    null;
  const peakGustStation = [...windStations]
    .filter((w) => w.gustKmh != null)
    .sort((a, b) => (b.gustKmh || 0) - (a.gustKmh || 0))[0] || null;

  // Merge temperature + wind into map-ready weather stations
  const stations = tempData.map((t) => {
    const coords = HKO_STATION_COORDS[t.place] || null;
    const wMatch = windByStation.get(t.place.toLowerCase()) || null;
    return {
      place: t.place,
      tempC: Number(t.value),
      lat: coords ? coords[0] : null,
      lng: coords ? coords[1] : null,
      windSpeedKmh: wMatch?.speedKmh ?? null,
      windDirection: wMatch?.direction ?? null,
      windGustKmh: wMatch?.gustKmh ?? null,
    };
  });
  // Append major harbour/bridge wind stations (e.g., Central Pier, Green Island, Tate's Cairn) if not already in temp list
  ['Central Pier', 'Green Island', 'Kai Tak', "Tate's Cairn"].forEach((stName) => {
    const w = windByStation.get(stName.toLowerCase());
    if (w && w.lat && !stations.some((s) => s.place.toLowerCase() === stName.toLowerCase())) {
      stations.push({
        place: w.station,
        tempC: primaryTempC,
        lat: w.lat,
        lng: w.lng,
        windSpeedKmh: w.speedKmh,
        windDirection: w.direction,
        windGustKmh: w.gustKmh,
      });
    }
  });

  // 3. District Rainfall (18 HK Districts)
  const districtRainfall = (rhr?.rainfall?.data || []).map((d) => {
    const coords = HKO_DISTRICT_COORDS[d.place] || [22.30, 114.17];
    return {
      place: d.place,
      shortName: d.place.replace(/ District$/i, ''),
      maxMm: Number(d.max ?? 0),
      minMm: Number(d.min ?? 0),
      main: d.main === 'TRUE',
      lat: coords[0],
      lng: coords[1],
    };
  });
  const maxDistrictRainMm = districtRainfall.length
    ? Math.max(...districtRainfall.map((d) => d.maxMm))
    : 0;
  const wetDistrictsCount = districtRainfall.filter((d) => d.maxMm > 0).length;

  // 4. Humidity, UV, Weather Icon
  const humidityPct = rhr?.humidity?.data?.[0]?.value ?? null;
  const uvObj = rhr?.uvindex?.data?.[0] || null;
  const iconCode = Array.isArray(rhr?.icon) && rhr.icon.length > 0 ? Number(rhr.icon[0]) : 60;
  const conditionLabel = HKO_ICON_MAP[iconCode] || 'Cloudy';

  // 5. Active Warnings (combining warnsum + warningInfo detailed text)
  const detailsByCode = new Map();
  if (Array.isArray(warnInfo?.details)) {
    warnInfo.details.forEach((item) => {
      const key = item.subtype || item.warningStatementCode;
      if (key) detailsByCode.set(key, item);
    });
  }

  const activeWarnings = [];
  if (warnSum && typeof warnSum === 'object') {
    for (const [k, w] of Object.entries(warnSum)) {
      if (!w || typeof w !== 'object') continue;
      if (String(w.actionCode || '').toUpperCase() === 'CANCEL') continue;
      const detail = detailsByCode.get(w.code) || detailsByCode.get(k) || null;
      const meta = getWarningMeta(w.code || k, w.name || '');
      activeWarnings.push({
        key: k,
        code: w.code || k,
        name: w.name || k,
        type: w.type || '',
        actionCode: w.actionCode || 'ISSUE',
        issueTime: w.issueTime ? formatHktTime(w.issueTime) : '',
        updateTime: w.updateTime ? formatHktTime(w.updateTime) : '',
        contents: Array.isArray(detail?.contents) ? detail.contents.join(' ') : '',
        ...meta,
      });
    }
  }

  // Special Weather Tips (swt + rhrread specialWxTips)
  const specialTips = [];
  if (Array.isArray(swt?.swt)) {
    swt.swt.forEach((tip) => {
      if (tip?.desc) specialTips.push({ desc: tip.desc, updateTime: formatHktTime(tip.updateTime) });
    });
  }
  if (Array.isArray(rhr?.specialWxTips)) {
    rhr.specialWxTips.forEach((desc) => {
      if (desc && !specialTips.some((t) => t.desc === desc)) {
        specialTips.push({ desc, updateTime: formatHktTime(rhr.updateTime) });
      }
    });
  }

  // 6. Gridded Rainfall Nowcast (30-min radar grid over HK)
  const nowcast = parseGriddedNowcastCsv(nowcastCsv);

  // 7. Traffic Impact Advisory derived from LIVE HKO conditions
  const hasSevereWarn = activeWarnings.some((w) => w.severity === 'Severe');
  const hasHighWarn = activeWarnings.some((w) => w.severity === 'High');
  const trafficWeatherStatus = hasSevereWarn
    ? 'Severe Weather Traffic Disruption'
    : hasHighWarn || maxDistrictRainMm >= 20 || nowcast.maxNowcastMm >= 15
    ? 'Moderate Rain / Wet-Road Advisory'
    : maxDistrictRainMm > 0 || nowcast.maxNowcastMm > 1 || (primaryWind?.speedKmh || 0) >= 35
    ? 'Light Rain / Breezy Conditions'
    : 'Normal Road Weather Conditions';

  cachedWeather = {
    source: 'Hong Kong Observatory (DATA.GOV.HK Open Data)',
    liveConnected: Boolean(rhr),
    fetchedAt: new Date(now).toISOString(),
    fetchedAtHkt: formatHktTime(now),
    current: {
      tempC: primaryTempC,
      minTempC,
      maxTempC,
      stationName: hkoTempObj?.place || 'Hong Kong Observatory',
      humidityPct,
      iconCode,
      iconUrl: `/api/weather/icon/${iconCode}`,
      condition: conditionLabel,
      uvValue: uvObj?.value ?? null,
      uvDesc: uvObj?.desc ?? null,
      updateTimeRaw: rhr?.updateTime || '',
      updateTimeHkt: rhr?.updateTime ? formatHktTime(rhr.updateTime) : formatHktTime(now),
      maxDistrictRainMm,
      wetDistrictsCount,
      rainStartTime: rhr?.rainfall?.startTime ? formatHktTime(rhr.rainfall.startTime) : '',
      rainEndTime: rhr?.rainfall?.endTime ? formatHktTime(rhr.rainfall.endTime) : '',
      trafficWeatherStatus,
    },
    wind: {
      station: primaryWind?.station || 'Central Pier',
      direction: primaryWind?.direction || 'East',
      speedKmh: primaryWind?.speedKmh ?? 0,
      gustKmh: primaryWind?.gustKmh ?? 0,
      timeLabel: primaryWind?.timeLabel || '',
      peakGustStation: peakGustStation?.station || '',
      peakGustKmh: peakGustStation?.gustKmh ?? 0,
      stations: windStations,
    },
    warnings: activeWarnings,
    warningCount: activeWarnings.length,
    specialTips,
    forecast: {
      generalSituation: flw?.generalSituation || '',
      forecastPeriod: flw?.forecastPeriod || '',
      forecastDesc: flw?.forecastDesc || '',
      outlook: flw?.outlook || '',
      tcInfo: flw?.tcInfo || '',
      fireDangerWarning: flw?.fireDangerWarning || '',
      updateTimeHkt: flw?.updateTime ? formatHktTime(flw.updateTime) : '',
    },
    districtRainfall,
    stations,
    nowcast,
  };
  cachedAtMs = now;

  return { ...cachedWeather, servedFromCache: false };
}
