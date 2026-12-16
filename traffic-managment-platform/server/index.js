import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLiveSpecialTrafficNews, findRelevantCameras } from './services/specialTrafficNews.js';
import { getLiveHkoWeather } from './services/hkoWeather.js';
import {
  syncLiveSpeeds,
  getLiveTrafficSummary,
  buildRoute24hProfile,
} from './services/liveTrafficSpeeds.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// 1x1 transparent PNG fallback for label tiles if upstream rate-limits
const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

// Bounded in-memory tile cache (up to 1200 tiles)
const tileCache = new Map();
const MAX_CACHE = 1200;

function cacheSet(key, entry) {
  if (tileCache.size >= MAX_CACHE) {
    const oldest = tileCache.keys().next().value;
    tileCache.delete(oldest);
  }
  tileCache.set(key, entry);
}

// Gentle upstream concurrency limiter to prevent CSDI burst rate-limiting
let activeFetches = 0;
const MAX_CONCURRENT = 4;
const queue = [];

function runLimited(fn) {
  return new Promise((resolve, reject) => {
    const execute = async () => {
      activeFetches += 1;
      try {
        resolve(await fn());
      } catch (err) {
        reject(err);
      } finally {
        activeFetches -= 1;
        if (queue.length > 0) {
          const next = queue.shift();
          next();
        }
      }
    };
    if (activeFetches < MAX_CONCURRENT) {
      execute();
    } else {
      queue.push(execute);
    }
  });
}

async function fetchWithRetry(url, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
        Accept: 'image/png,image/jpeg,image/*;q=0.9,*/*;q=0.8',
      },
    });
    if (resp.ok) {
      return {
        buffer: Buffer.from(await resp.arrayBuffer()),
        contentType: resp.headers.get('content-type') || 'image/png',
      };
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 180 * (attempt + 1)));
    }
  }
  return null;
}

function resolveTileSpec(pathname) {
  let m = pathname.match(/^\/api\/tiles\/csdi-base\/(\d+)\/(\d+)\/(\d+)\.png$/);
  if (m) {
    return {
      primary: `https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/basemap/WGS84/${m[1]}/${m[2]}/${m[3]}.png`,
      fallback: `https://tile.openstreetmap.org/${m[1]}/${m[2]}/${m[3]}.png`,
      isLabel: false,
    };
  }
  m = pathname.match(/^\/api\/tiles\/csdi-label\/(en|tc)\/(\d+)\/(\d+)\/(\d+)\.png$/);
  if (m) {
    return {
      primary: `https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/label/hk/${m[1]}/WGS84/${m[2]}/${m[3]}/${m[4]}.png`,
      fallback: null,
      isLabel: true,
    };
  }
  m = pathname.match(/^\/api\/tiles\/csdi-imagery\/(\d+)\/(\d+)\/(\d+)\.png$/);
  if (m) {
    return {
      primary: `https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/${m[1]}/${m[2]}/${m[3]}.png`,
      fallback: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${m[1]}/${m[3]}/${m[2]}`,
      isLabel: false,
    };
  }
  m = pathname.match(/^\/api\/tiles\/esri-dark\/(\d+)\/(\d+)\/(\d+)$/);
  if (m) {
    return {
      primary: `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${m[1]}/${m[2]}/${m[3]}`,
      fallback: null,
      isLabel: false,
    };
  }
  m = pathname.match(/^\/api\/tiles\/esri-dark-ref\/(\d+)\/(\d+)\/(\d+)$/);
  if (m) {
    return {
      primary: `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/${m[1]}/${m[2]}/${m[3]}`,
      fallback: null,
      isLabel: true,
    };
  }
  return null;
}

async function handleTileProxy(spec, res) {
  const cached = tileCache.get(spec.primary);
  if (cached) {
    res.writeHead(200, {
      'Content-Type': cached.contentType,
      'Cache-Control': 'public, max-age=3600',
    });
    res.end(cached.buffer);
    return;
  }

  try {
    let result = await runLimited(() => fetchWithRetry(spec.primary, 2));
    if (!result && spec.fallback) {
      result = await runLimited(() => fetchWithRetry(spec.fallback, 1));
    }
    if (result) {
      cacheSet(spec.primary, result);
      res.writeHead(200, {
        'Content-Type': result.contentType,
        'Cache-Control': 'public, max-age=3600',
      });
      res.end(result.buffer);
      return;
    }
  } catch {
    // Fall through to transparent PNG so map never logs 403/502 errors
  }

  res.writeHead(200, {
    'Content-Type': 'image/png',
    'Cache-Control': 'no-cache',
  });
  res.end(TRANSPARENT_PNG);
}

// ============================================================================
// Hong Kong Intelligent Road Network (RdNet_IRNP.gdb) In-Memory Index & APIs
// ============================================================================
const IRN_DATA_DIR = path.resolve(__dirname, 'data');
let irnRoutes = {};
let irnSearchIndex = [];
let irnMapSegments = [];
let irnSiblingsByStCode = new Map();
let irnPopularList = [];

function loadIrnDatasets() {
  try {
    const routesFile = path.join(IRN_DATA_DIR, 'irn_routes.json');
    const searchFile = path.join(IRN_DATA_DIR, 'irn_search_index.json');
    const mapFile = path.join(IRN_DATA_DIR, 'irn_map_segments.json');
    if (!fs.existsSync(routesFile)) {
      console.warn('IRN datasets not found in server/data — /api/irn endpoints will return empty.');
      return;
    }
    irnRoutes = JSON.parse(fs.readFileSync(routesFile, 'utf8'));
    irnSearchIndex = JSON.parse(fs.readFileSync(searchFile, 'utf8'));
    irnMapSegments = JSON.parse(fs.readFileSync(mapFile, 'utf8'));

    // Build sibling lookup by ST_CODE so individual road details can list adjacent segments
    irnSiblingsByStCode = new Map();
    for (const r of Object.values(irnRoutes)) {
      if (r.stCode && r.stCode < 40000) {
        let arr = irnSiblingsByStCode.get(r.stCode);
        if (!arr) {
          arr = [];
          irnSiblingsByStCode.set(r.stCode, arr);
        }
        arr.push({
          routeId: r.routeId,
          lengthM: r.lengthM,
          speedLimit: r.speedLimit,
          avgSpeed: r.avgSpeed,
          congestionIndex: r.congestionIndex,
          level: r.level,
          elevation: r.elevation,
          travelDirection: r.travelDirection,
        });
      }
    }

    // Curated notable Hong Kong roads (picking longest/most prominent segment per iconic street)
    const notableKeywords = [
      'HENNESSY ROAD',
      'NATHAN ROAD',
      'GLOUCESTER ROAD',
      'LUNG CHEUNG ROAD',
      'CONNAUGHT ROAD CENTRAL',
      "QUEEN'S ROAD CENTRAL",
      'TOLO HIGHWAY',
      'TUEN MUN ROAD',
      'KWUN TONG ROAD',
      'PRINCE EDWARD ROAD WEST',
      'WEST KOWLOON HIGHWAY',
      'ISLAND EASTERN CORRIDOR',
      'ABERDEEN TUNNEL',
      "KING'S ROAD",
      'CASTLE PEAK ROAD',
      'ARGYLE STREET',
    ];
    const picked = [];
    const seenNames = new Set();
    for (const kw of notableKeywords) {
      const match = irnSearchIndex.find(
        (item) => item.n.toUpperCase() === kw && !seenNames.has(item.n.toUpperCase())
      );
      if (match) {
        seenNames.add(match.n.toUpperCase());
        picked.push(match);
      }
    }
    irnPopularList = picked.length > 0 ? picked : irnSearchIndex.slice(0, 16);
    console.log(`Loaded ${Object.keys(irnRoutes).length.toLocaleString()} Hong Kong IRN ROUTE_IDs into memory.`);
  } catch (err) {
    console.error('Failed loading IRN datasets:', err);
  }
}

loadIrnDatasets();

// Immediately overlay live TD detector speeds from irnAvgSpeed-all.xml and refresh every 2 minutes
syncLiveSpeeds(irnRoutes, irnMapSegments, irnSearchIndex, irnSiblingsByStCode, true).catch((err) => {
  console.warn('[LiveSpeeds] Initial sync error:', err?.message || err);
});
setInterval(() => {
  syncLiveSpeeds(irnRoutes, irnMapSegments, irnSearchIndex, irnSiblingsByStCode, true).catch((err) => {
    console.warn('[LiveSpeeds] Scheduled sync error:', err?.message || err);
  });
}, 120 * 1000);

function sendJson(res, status, payload, cacheControl = 'public, max-age=30') {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': cacheControl,
  });
  res.end(body);
}

function handleIrnApi(pathname, searchParams, res) {
  if (pathname === '/api/irn/stats') {
    const summary = getLiveTrafficSummary();
    sendJson(res, 200, {
      totalRoutes: Object.keys(irnRoutes).length,
      source: 'RdNet_IRNP.gdb (VASP Geodatabase v10.8)',
      popularCount: irnPopularList.length,
      liveDetectorCount: summary?.liveDetectorCount || 0,
      liveUpdatedAtHkt: summary?.meta?.updatedAtHkt || null,
    }, 'no-cache');
    return true;
  }

  if (pathname === '/api/irn/popular') {
    sendJson(res, 200, { items: irnPopularList }, 'no-cache');
    return true;
  }

  if (pathname === '/api/irn/search') {
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const limit = Math.min(50, Math.max(5, Number(searchParams.get('limit') || 24)));
    if (!q) {
      sendJson(res, 200, { query: '', total: irnPopularList.length, items: irnPopularList.slice(0, limit) }, 'no-cache');
      return true;
    }

    const isNum = /^\d+$/.test(q);
    const exactMatches = [];
    const prefixMatches = [];
    const containsMatches = [];

    for (let i = 0; i < irnSearchIndex.length; i++) {
      const item = irnSearchIndex[i];
      const ridStr = String(item.rid);
      const nameL = item.n.toLowerCase();
      const cnL = item.cn ? item.cn.toLowerCase() : '';
      const alL = item.al ? item.al.toLowerCase() : '';

      if (isNum) {
        if (ridStr === q) {
          exactMatches.push(item);
        } else if (ridStr.startsWith(q)) {
          if (prefixMatches.length < limit) prefixMatches.push(item);
        } else if (item.rn && String(item.rn) === q) {
          if (containsMatches.length < limit) containsMatches.push(item);
        }
      } else {
        if (nameL === q || cnL === q) {
          if (exactMatches.length < limit) exactMatches.push(item);
        } else if (nameL.startsWith(q) || cnL.startsWith(q) || alL.startsWith(q)) {
          if (prefixMatches.length < limit) prefixMatches.push(item);
        } else if (nameL.includes(q) || cnL.includes(q) || alL.includes(q) || ridStr.includes(q)) {
          if (containsMatches.length < limit) containsMatches.push(item);
        }
      }
      if (exactMatches.length + prefixMatches.length >= limit * 2 && !isNum) break;
    }

    const merged = [...exactMatches, ...prefixMatches, ...containsMatches].slice(0, limit);
    sendJson(res, 200, { query: q, total: merged.length, items: merged }, 'no-cache');
    return true;
  }

  const routeMatch = pathname.match(/^\/api\/irn\/route\/(\d+)$/);
  if (routeMatch) {
    const rid = routeMatch[1];
    const rec = irnRoutes[rid];
    if (!rec) {
      sendJson(res, 404, { error: `ROUTE_ID ${rid} not found in IRN dataset.` }, 'no-cache');
      return true;
    }
    const siblings = (rec.stCode ? irnSiblingsByStCode.get(rec.stCode) || [] : [])
      .filter((s) => s.routeId !== rec.routeId)
      .slice(0, 14);

    // Strip internal helper keys (_dummySpeed, _baselineInitialized)
    const { _dummySpeed, _baselineInitialized, ...publicRec } = rec;
    sendJson(res, 200, {
      ...publicRec,
      siblings,
      trend24h: buildRoute24hProfile(rec),
    }, 'no-cache');
    return true;
  }

  if (pathname === '/api/irn/network') {
    const minLat = Number(searchParams.get('minLat') ?? 22.14);
    const maxLat = Number(searchParams.get('maxLat') ?? 22.58);
    const minLng = Number(searchParams.get('minLng') ?? 113.82);
    const maxLng = Number(searchParams.get('maxLng') ?? 114.45);
    const zoom = Number(searchParams.get('zoom') ?? 12);

    const maxTier = zoom >= 15.2 ? 4 : zoom >= 13.8 ? 3 : zoom >= 12.5 ? 2 : 1;
    const cap = zoom >= 14 ? 1500 : 1200;
    const results = [];

    // First pass: Tier 1 inside viewport, then Tier 2..maxTier up to cap
    for (let targetTier = 1; targetTier <= maxTier && results.length < cap; targetTier++) {
      for (let i = 0; i < irnMapSegments.length; i++) {
        const seg = irnMapSegments[i];
        if (seg[2] !== targetTier) continue;
        // Bbox intersection test: [7]=minLat, [8]=minLng, [9]=maxLat, [10]=maxLng
        if (seg[9] < minLat || seg[7] > maxLat || seg[10] < minLng || seg[8] > maxLng) continue;
        results.push({
          routeId: seg[0],
          name: seg[1],
          tier: seg[2],
          level: seg[3],
          avgSpeed: seg[4],
          speedLimit: seg[5],
          lengthM: seg[6],
          coords: seg[11],
          routeNum: seg[12],
          district: seg[13],
          congestionIndex: seg[14],
          isLiveSpeed: Boolean(seg[15]),
          historicAvgSpeed: seg[16] ?? null,
          historicAvgCI: seg[17] ?? null,
          transitSec: seg[18] ?? null,
        });
        if (results.length >= cap) break;
      }
    }

    sendJson(res, 200, { count: results.length, maxTier, segments: results }, 'no-cache');
    return true;
  }

  return false;
}

// ============================================================================
// Hong Kong Traffic Snapshot Camera Locations (Traffic_Camera_Locations.gdb)
// ============================================================================
let trafficCameras = [];
let trafficCameraByKey = new Map();
const cctvSnapshotCache = new Map(); // key -> { buf, contentType, lastModified, fetchedAt }

function loadTrafficCameras() {
  try {
    const camFile = path.join(IRN_DATA_DIR, 'traffic_cameras.json');
    if (!fs.existsSync(camFile)) {
      console.warn('traffic_cameras.json not found — /api/cctv endpoints will return empty.');
      return;
    }
    trafficCameras = JSON.parse(fs.readFileSync(camFile, 'utf8'));
    trafficCameraByKey = new Map(trafficCameras.map((c) => [c.key.toUpperCase(), c]));
    console.log(`Loaded ${trafficCameras.length.toLocaleString()} Hong Kong Traffic Snapshot CCTV cameras into memory.`);
  } catch (err) {
    console.error('Failed loading traffic_cameras.json:', err);
  }
}

loadTrafficCameras();

async function handleCctvSnapshotProxy(camKey, forceBust, res) {
  const cam = trafficCameraByKey.get(String(camKey || '').toUpperCase());
  if (!cam || !cam.url) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: `Camera ${camKey} not found` }));
    return;
  }

  const now = Date.now();
  const cached = cctvSnapshotCache.get(cam.key);
  if (!forceBust && cached && now - cached.fetchedAt < 25000) {
    res.writeHead(200, {
      'Content-Type': cached.contentType,
      'Cache-Control': 'public, max-age=20',
      'X-Snapshot-Last-Modified': cached.lastModified || '',
    });
    res.end(cached.buf);
    return;
  }

  try {
    const upstream = await fetch(cam.url, {
      headers: {
        'User-Agent': 'HK-TDAS-Platform/1.5',
        Accept: 'image/jpeg,image/*,*/*',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (upstream.ok) {
      const buf = Buffer.from(await upstream.arrayBuffer());
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      const lastModified = upstream.headers.get('last-modified') || new Date(now).toUTCString();
      if (buf.length > 500) {
        if (cctvSnapshotCache.size > 240) {
          const firstKey = cctvSnapshotCache.keys().next().value;
          cctvSnapshotCache.delete(firstKey);
        }
        cctvSnapshotCache.set(cam.key, { buf, contentType, lastModified, fetchedAt: now });
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=20',
          'X-Snapshot-Last-Modified': lastModified,
        });
        res.end(buf);
        return;
      }
    }
  } catch {
    // Fall back to last cached frame if available
  }

  if (cached) {
    res.writeHead(200, {
      'Content-Type': cached.contentType,
      'Cache-Control': 'no-cache',
      'X-Snapshot-Last-Modified': cached.lastModified || '',
    });
    res.end(cached.buf);
    return;
  }

  res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Upstream traffic snapshot unavailable' }));
}

function handleCctvCamerasList(searchParams, res) {
  const latParam = searchParams.get('lat');
  const lngParam = searchParams.get('lng');

  // Nearest/relevant cameras mode (for incidents or map drill-down)
  if (latParam !== null && lngParam !== null) {
    const lat = Number(latParam);
    const lng = Number(lngParam);
    const road = searchParams.get('road') || '';
    const limit = Math.min(30, Math.max(1, Number(searchParams.get('limit') || 8)));
    const items = findRelevantCameras(trafficCameras, lat, lng, road ? [road] : [], limit);
    sendJson(res, 200, { total: trafficCameras.length, count: items.length, cameras: items });
    return;
  }

  // Full list mode
  if (searchParams.get('all') === '1') {
    const items = trafficCameras.map((c) => ({
      ...c,
      snapshotUrl: `/api/cctv/snapshot/${encodeURIComponent(c.key)}`,
    }));
    sendJson(res, 200, { total: trafficCameras.length, count: items.length, cameras: items });
    return;
  }

  // Viewport-filtered mode for smooth Leaflet rendering of all 1,015 cameras
  const minLat = Number(searchParams.get('minLat') ?? 22.14);
  const maxLat = Number(searchParams.get('maxLat') ?? 22.58);
  const minLng = Number(searchParams.get('minLng') ?? 113.82);
  const maxLng = Number(searchParams.get('maxLng') ?? 114.45);
  const zoom = Number(searchParams.get('zoom') ?? 12);

  const inView = trafficCameras.filter(
    (c) => c.lat >= minLat && c.lat <= maxLat && c.lng >= minLng && c.lng <= maxLng
  );

  let selected = inView;
  // At low territory-wide zoom, spatially thin markers on a micro-grid so markers stay readable;
  // zooming to >= 13.4 displays every single camera in the viewport!
  if (zoom < 13.4 && inView.length > 160) {
    const cellDeg = zoom < 11.5 ? 0.016 : zoom < 12.5 ? 0.008 : 0.0035;
    const seenCells = new Set();
    selected = [];
    for (const c of inView) {
      const gx = Math.floor(c.lat / cellDeg);
      const gy = Math.floor(c.lng / cellDeg);
      const cellKey = `${gx}:${gy}`;
      if (!seenCells.has(cellKey)) {
        seenCells.add(cellKey);
        selected.push(c);
      }
    }
  }

  const cameras = selected.slice(0, 600).map((c) => ({
    ...c,
    snapshotUrl: `/api/cctv/snapshot/${encodeURIComponent(c.key)}`,
  }));

  sendJson(res, 200, {
    total: trafficCameras.length,
    inViewport: inView.length,
    count: cameras.length,
    cameras,
  });
}

const hkoIconCache = new Map();

async function handleHkoIconProxy(code, res) {
  const cleanCode = String(code || '').replace(/[^\d]/g, '');
  if (!cleanCode) {
    res.writeHead(400);
    res.end('Invalid icon code');
    return;
  }
  if (hkoIconCache.has(cleanCode)) {
    res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
    res.end(hkoIconCache.get(cleanCode));
    return;
  }
  try {
    const upstream = await fetch(`https://www.hko.gov.hk/images/HKOWxIconOutline/pic${cleanCode}.png`, {
      headers: { 'User-Agent': 'HK-TDAS-Platform/1.5' },
      signal: AbortSignal.timeout(8000),
    });
    if (upstream.ok) {
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 200) {
        hkoIconCache.set(cleanCode, buf);
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
        res.end(buf);
        return;
      }
    }
  } catch {
    // fallback transparent PNG
  }
  res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' });
  res.end(TRANSPARENT_PNG);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  if (pathname === '/api/traffic/live-summary') {
    try {
      const force = urlObj.searchParams.get('refresh') === '1';
      const payload = await syncLiveSpeeds(
        irnRoutes,
        irnMapSegments,
        irnSearchIndex,
        irnSiblingsByStCode,
        force
      );
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-cache',
      });
      res.end(JSON.stringify(payload));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Failed to load live traffic speeds', detail: String(err?.message || err) }));
    }
    return;
  }

  if (pathname === '/api/weather/live') {
    try {
      const force = urlObj.searchParams.get('refresh') === '1';
      const payload = await getLiveHkoWeather(force);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-cache',
      });
      res.end(JSON.stringify(payload));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Failed to fetch live HKO weather', detail: String(err?.message || err) }));
    }
    return;
  }

  const hkoIconMatch = pathname.match(/^\/api\/weather\/icon\/(\d+)$/);
  if (hkoIconMatch) {
    await handleHkoIconProxy(hkoIconMatch[1], res);
    return;
  }

  if (pathname === '/api/cctv/cameras') {
    handleCctvCamerasList(urlObj.searchParams, res);
    return;
  }

  const cctvSnapMatch = pathname.match(/^\/api\/cctv\/snapshot\/([A-Za-z0-9_-]+)$/);
  if (cctvSnapMatch) {
    const forceBust = urlObj.searchParams.has('t');
    await handleCctvSnapshotProxy(cctvSnapMatch[1], forceBust, res);
    return;
  }

  if (pathname === '/api/special-traffic-news') {
    try {
      const force = urlObj.searchParams.get('refresh') === '1';
      const payload = await getLiveSpecialTrafficNews(irnRoutes, trafficCameras, force);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-cache',
      });
      res.end(JSON.stringify(payload));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Failed to load Special Traffic News', detail: String(err?.message || err) }));
    }
    return;
  }

  if (pathname.startsWith('/api/irn/')) {
    if (handleIrnApi(pathname, urlObj.searchParams, res)) return;
  }

  if (pathname.startsWith('/api/tiles/')) {
    const spec = resolveTileSpec(pathname);
    if (!spec) {
      res.writeHead(400);
      res.end('Invalid tile path');
      return;
    }
    await handleTileProxy(spec, res);
    return;
  }

  const relPath = pathname === '/' ? '/index.html' : pathname;
  let filePath = path.join(DIST_DIR, relPath);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': mime });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TDAS 1.0 Dashboard server running at http://localhost:${PORT}`);
});
