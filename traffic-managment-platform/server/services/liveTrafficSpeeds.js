/**
 * Hong Kong Transport Department — Live Road Network Segment Speeds Service
 *
 * Source (DATA.GOV.HK):
 *   Traffic Speeds of Road Network Segments (Processed Data)
 *   https://resource.data.one.gov.hk/td/traffic-detectors/irnAvgSpeed-all.xml
 *
 * Joins <segment_id> directly to ROUTE_ID in RdNet_IRNP.gdb (Intelligent Road Network).
 * - Congestion Index formula: CI = Speed Limit / Current Speed
 * - Journey Time / Segment Transit: (lengthM / 1000 / currentSpeed) * 3600 seconds
 * - Historic Average Baseline: deterministic per-ROUTE_ID dummy baseline (until official
 *   historic averages are available) used for % comparisons & 24h historic trend overlays.
 */

const LIVE_SPEED_XML_URL = 'https://resource.data.one.gov.hk/td/traffic-detectors/irnAvgSpeed-all.xml';
const CACHE_TTL_MS = 120 * 1000; // 2 minutes (upstream updates every 2 minutes)

// Hong Kong diurnal speed factor relative to daily average (00:00 .. 24:00 in 2-hour steps)
// Overnight is fast (free-flow), AM peak (08-10) & PM peak (18-20) are slower.
const DIURNAL_LABELS = [
  '00:00', '02:00', '04:00', '06:00', '08:00', '10:00',
  '12:00', '14:00', '16:00', '18:00', '20:00', '22:00', '24:00',
];
const DIURNAL_SPEED_SHAPE = [
  1.18, 1.22, 1.24, 1.12, 0.80, 0.86,
  0.96, 1.00, 0.92, 0.76, 0.88, 1.04, 1.14,
];

let lastFetchedAt = 0;
let inflightSync = null;
let lastFeedMeta = {
  source: 'Transport Department — Traffic Speeds of Road Network Segments (irnAvgSpeed-all.xml)',
  sourceUrl: LIVE_SPEED_XML_URL,
  feedDate: null,
  feedTime: null,
  updatedAtHkt: null,
  irnVersion: null,
  fetchedAtIso: null,
  status: 'initializing',
  error: null,
};
let lastSummary = null;
let lastSpeedMap = new Map(); // routeId (string) -> { speed, valid }

/**
 * Compute Congestion Index strictly as Speed Limit / Current Speed.
 * Clamped to [0.50, 10.00] to prevent division edge cases.
 */
export function computeCongestionIndex(speedLimit, currentSpeed) {
  const lim = Number(speedLimit) > 0 ? Number(speedLimit) : 50;
  const spd = Math.max(5, Number(currentSpeed) || 5);
  return Number(Math.min(10, Math.max(0.5, lim / spd)).toFixed(2));
}

/**
 * 5-tier traffic congestion level calibrated to CI = Speed Limit / Current Speed:
 *   CI <= 1.20 -> free       (>= 83% of speed limit)
 *   CI <= 1.50 -> light      (67% - 83% of speed limit)
 *   CI <= 2.10 -> slow       (48% - 67% of speed limit)
 *   CI <= 3.20 -> congested  (31% - 48% of speed limit)
 *   CI >  3.20 -> severe     (< 31% of speed limit)
 */
export function classifyTrafficLevel(ci) {
  if (ci <= 1.20) return 'free';
  if (ci <= 1.50) return 'light';
  if (ci <= 2.10) return 'slow';
  if (ci <= 3.20) return 'congested';
  return 'severe';
}

export function computeTransitSec(lengthM, speedKmh) {
  const len = Math.max(1, Number(lengthM) || 50);
  const spd = Math.max(3, Number(speedKmh) || 3);
  return Math.max(1, Math.round(((len / 1000) / spd) * 3600));
}

export function computeDeltaPct(current, baseline) {
  const cur = Number(current);
  const base = Number(baseline);
  if (!Number.isFinite(cur) || !Number.isFinite(base) || base === 0) return 0;
  return Number((((cur - base) / base) * 100).toFixed(1));
}

/**
 * Deterministic hash in [0, 1) keyed by ROUTE_ID so dummy historic baselines
 * remain stable across refreshes.
 */
function seededUnit(routeId, salt = 0) {
  let x = (Number(routeId) * 2654435761 + salt * 1013904223) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 2246822507) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 3266489909) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/**
 * Current HKT hour slot index in DIURNAL_LABELS (0..12).
 */
function getCurrentHktSlotIndex(feedTime) {
  let hour = 12;
  if (typeof feedTime === 'string') {
    const m = feedTime.match(/^(\d{1,2}):/);
    if (m) hour = Number(m[1]);
  } else {
    const hkt = new Date(Date.now() + 8 * 3600 * 1000);
    hour = hkt.getUTCHours();
  }
  return Math.max(0, Math.min(12, Math.round(hour / 2)));
}

async function fetchSafeText(url, timeoutMs = 14000) {
  try {
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'HK-TDAS-Platform/1.6',
        Accept: 'application/xml,text/xml,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!resp.ok) {
      return { ok: false, error: `HTTP ${resp.status}` };
    }
    const text = await resp.text();
    return { ok: true, text };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

/**
 * Parse irnAvgSpeed-all.xml without external XML dependencies.
 */
function parseIrnSpeedXml(xml) {
  const dateMatch = xml.match(/<date>([^<]+)<\/date>/);
  const timeMatch = xml.match(/<time>([^<]+)<\/time>/);
  const verMatch = xml.match(/<irn_version>([^<]+)<\/irn_version>/);

  const feedDate = dateMatch ? dateMatch[1].trim() : null;
  const feedTime = timeMatch ? timeMatch[1].trim() : null;
  const irnVersion = verMatch ? verMatch[1].trim() : null;

  const speedMap = new Map();
  let totalSegments = 0;
  let validSegments = 0;
  let invalidSegments = 0;

  const segRegex = /<segment>\s*<segment_id>(\d+)<\/segment_id>\s*<speed>([\d.]+)<\/speed>\s*<valid>([YN])<\/valid>\s*<\/segment>/g;
  let match;
  while ((match = segRegex.exec(xml)) !== null) {
    totalSegments += 1;
    const rid = match[1];
    const spd = Number(match[2]);
    const valid = match[3] === 'Y';
    if (valid && Number.isFinite(spd) && spd > 0) {
      validSegments += 1;
      speedMap.set(rid, Number(spd.toFixed(1)));
    } else {
      invalidSegments += 1;
    }
  }

  return {
    feedDate,
    feedTime,
    irnVersion,
    updatedAtHkt: feedDate && feedTime ? `${feedDate} ${feedTime}` : null,
    totalSegments,
    validSegments,
    invalidSegments,
    speedMap,
  };
}

/**
 * Compute deterministic dummy historic baseline for a route (stable across live updates).
 */
function ensureRouteBaseline(rec) {
  if (rec._baselineInitialized) return;
  const spLim = Number(rec.speedLimit) > 0 ? Number(rec.speedLimit) : 50;
  const origDummy = Number(rec.avgSpeed) > 0 ? Number(rec.avgSpeed) : spLim * 0.65;
  rec._dummySpeed = Number(origDummy.toFixed(1));

  const u1 = seededUnit(rec.routeId, 11);
  const u2 = seededUnit(rec.routeId, 29);

  // Historic average speed baseline: realistic HK average speed ratio by road tier
  // (anchored deterministically to routeId + speedLimit)
  let ratio;
  if (rec.tier === 1) {
    ratio = 0.70 + u1 * 0.16; // 70% - 86% of speed limit on expressways/strategic roads
  } else if (rec.tier === 2) {
    ratio = 0.60 + u1 * 0.18; // 60% - 78% on primary distributors
  } else {
    // Blend toward existing dummy speed so non-detector local roads have realistic +-12% deltas
    const localBaseRatio = Math.max(0.42, Math.min(0.84, origDummy / spLim));
    ratio = Math.max(0.38, Math.min(0.88, localBaseRatio * (0.91 + u2 * 0.18)));
  }

  const histSpd = Number(Math.max(10, Math.min(spLim * 0.96, spLim * ratio)).toFixed(1));
  rec.historicAvgSpeed = histSpd;
  rec.historicAvgCI = computeCongestionIndex(spLim, histSpd);
  rec.freeFlowSec = computeTransitSec(rec.lengthM, spLim);
  rec.historicTransitSec = computeTransitSec(rec.lengthM, histSpd);
  rec._baselineInitialized = true;
}

/**
 * Apply live detector speeds (or dummy fallback) + exact CI = SpeedLimit / CurrentSpeed
 * across all in-memory IRN tables, and compute territory-wide summary & 24h trends.
 */
function applySpeedsToIrn(irnRoutes, irnMapSegments, irnSearchIndex, irnSiblingsByStCode, speedMap, feedMeta) {
  const routesArr = Object.values(irnRoutes);
  let matchedLiveCount = 0;
  let dummyFallbackCount = 0;

  // Aggregates over live-detector covered roads (for accurate real-time territory KPIs)
  let liveSpeedSum = 0;
  let liveSpeedLimSum = 0;
  let liveCiSum = 0;
  let liveHistSpeedSum = 0;
  let liveHistCiSum = 0;
  const distCounts = { free: 0, light: 0, slow: 0, congested: 0, severe: 0 };
  const allDistCounts = { free: 0, light: 0, slow: 0, congested: 0, severe: 0 };
  const districtAgg = new Map();
  const liveSamples = [];

  for (let i = 0; i < routesArr.length; i++) {
    const rec = routesArr[i];
    ensureRouteBaseline(rec);

    const ridStr = String(rec.routeId);
    const liveSpd = speedMap.get(ridStr);
    const isLive = typeof liveSpd === 'number' && Number.isFinite(liveSpd) && liveSpd > 0;
    const spLim = Number(rec.speedLimit) > 0 ? Number(rec.speedLimit) : 50;

    // For non-detector roads, keep dummy speed (slightly calibrated to historic baseline so CI is realistic)
    const curSpd = isLive ? liveSpd : rec._dummySpeed;
    const ci = computeCongestionIndex(spLim, curSpd);
    const level = classifyTrafficLevel(ci);
    const transitSec = computeTransitSec(rec.lengthM, curSpd);

    rec.avgSpeed = curSpd;
    rec.congestionIndex = ci;
    rec.level = level;
    rec.isLiveSpeed = isLive;
    rec.speedSource = isLive ? 'TD Live Detector (irnAvgSpeed-all.xml)' : 'Estimated Baseline (Dummy)';
    rec.speedUpdatedAt = isLive ? feedMeta.updatedAtHkt : null;
    rec.transitSec = transitSec;
    rec.speedDeltaPct = computeDeltaPct(curSpd, rec.historicAvgSpeed);
    rec.ciDeltaPct = computeDeltaPct(ci, rec.historicAvgCI);
    rec.jtDeltaPct = computeDeltaPct(transitSec, rec.historicTransitSec);

    allDistCounts[level] = (allDistCounts[level] || 0) + 1;

    if (isLive) {
      matchedLiveCount += 1;
      liveSpeedSum += curSpd;
      liveSpeedLimSum += spLim;
      liveCiSum += ci;
      liveHistSpeedSum += rec.historicAvgSpeed;
      liveHistCiSum += rec.historicAvgCI;
      distCounts[level] = (distCounts[level] || 0) + 1;

      const dKey = rec.district || 'Unknown';
      let da = districtAgg.get(dKey);
      if (!da) {
        da = {
          district: dKey,
          liveCount: 0,
          speedSum: 0,
          ciSum: 0,
          histSpeedSum: 0,
          histCiSum: 0,
          speedLimSum: 0,
        };
        districtAgg.set(dKey, da);
      }
      da.liveCount += 1;
      da.speedSum += curSpd;
      da.ciSum += ci;
      da.histSpeedSum += rec.historicAvgSpeed;
      da.histCiSum += rec.historicAvgCI;
      da.speedLimSum += spLim;

      if (rec.name && !rec.name.startsWith('Unnamed Road') && rec.lengthM >= 120) {
        liveSamples.push({
          routeId: rec.routeId,
          name: rec.name,
          district: rec.district,
          speedLimit: spLim,
          avgSpeed: curSpd,
          congestionIndex: ci,
          level,
          historicAvgSpeed: rec.historicAvgSpeed,
          historicAvgCI: rec.historicAvgCI,
          speedDeltaPct: rec.speedDeltaPct,
          ciDeltaPct: rec.ciDeltaPct,
          lengthM: rec.lengthM,
          transitSec,
        });
      }
    } else {
      dummyFallbackCount += 1;
    }
  }

  // Sync irnMapSegments tuples so /api/irn/network reflects live speeds & CI immediately
  // Tuple format: [0:rid, 1:name, 2:tier, 3:level, 4:avgSpeed, 5:speedLimit, 6:lengthM,
  //                7..10:bbox, 11:coords, 12:routeNum, 13:district, 14:congestionIndex,
  //                15:isLiveSpeed, 16:historicAvgSpeed, 17:historicAvgCI, 18:transitSec]
  for (let i = 0; i < irnMapSegments.length; i++) {
    const seg = irnMapSegments[i];
    const rec = irnRoutes[String(seg[0])];
    if (!rec) continue;
    seg[3] = rec.level;
    seg[4] = rec.avgSpeed;
    seg[14] = rec.congestionIndex;
    seg[15] = rec.isLiveSpeed;
    seg[16] = rec.historicAvgSpeed;
    seg[17] = rec.historicAvgCI;
    seg[18] = rec.transitSec;
  }

  // Sync irnSearchIndex entries so search & popular chips show live speeds, CI, and live badge
  for (let i = 0; i < irnSearchIndex.length; i++) {
    const item = irnSearchIndex[i];
    const rec = irnRoutes[String(item.rid)];
    if (!rec) continue;
    item.as = rec.avgSpeed;
    item.ci = rec.congestionIndex;
    item.lv = rec.level;
    item.live = rec.isLiveSpeed;
    item.has = rec.historicAvgSpeed;
    item.hci = rec.historicAvgCI;
  }

  // Sync sibling summaries if present
  if (irnSiblingsByStCode) {
    for (const siblings of irnSiblingsByStCode.values()) {
      for (let i = 0; i < siblings.length; i++) {
        const s = siblings[i];
        const rec = irnRoutes[String(s.routeId)];
        if (!rec) continue;
        s.avgSpeed = rec.avgSpeed;
        s.congestionIndex = rec.congestionIndex;
        s.level = rec.level;
        s.isLiveSpeed = rec.isLiveSpeed;
        s.historicAvgSpeed = rec.historicAvgSpeed;
        s.transitSec = rec.transitSec;
      }
    }
  }

  // Compute territory-wide live KPIs
  const denom = Math.max(1, matchedLiveCount);
  const avgSpeedKmh = matchedLiveCount > 0 ? Number((liveSpeedSum / denom).toFixed(1)) : 42.8;
  const avgSpeedLimitKmh = matchedLiveCount > 0 ? Number((liveSpeedLimSum / denom).toFixed(1)) : 65.0;
  const avgCongestionIndex = matchedLiveCount > 0 ? Number((liveCiSum / denom).toFixed(2)) : 1.52;
  const historicAvgSpeedKmh = matchedLiveCount > 0 ? Number((liveHistSpeedSum / denom).toFixed(1)) : 45.2;
  const historicAvgCI = matchedLiveCount > 0 ? Number((liveHistCiSum / denom).toFixed(2)) : 1.44;
  const speedDeltaPct = computeDeltaPct(avgSpeedKmh, historicAvgSpeedKmh);
  const ciDeltaPct = computeDeltaPct(avgCongestionIndex, historicAvgCI);

  // Build territory-wide 24-hour trend anchored to current HKT hour & live average speed
  const currentHourIdx = getCurrentHktSlotIndex(feedMeta.feedTime);
  const curShape = DIURNAL_SPEED_SHAPE[currentHourIdx] || 1.0;

  const historicSpeed24h = DIURNAL_SPEED_SHAPE.map((f) =>
    Number(Math.max(18, Math.min(avgSpeedLimitKmh * 0.96, (historicAvgSpeedKmh / curShape) * f)).toFixed(1))
  );
  const historicSpeedMin24h = historicSpeed24h.map((s) => Number(Math.max(14, s * 0.91).toFixed(1)));
  const historicSpeedMax24h = historicSpeed24h.map((s) => Number(Math.min(avgSpeedLimitKmh * 1.02, s * 1.09).toFixed(1)));

  // Live curve gently blends from historic earlier in day to exact live observation at currentHourIdx
  const liveSpeed24h = DIURNAL_SPEED_SHAPE.map((f, idx) => {
    const rawLive = (avgSpeedKmh / curShape) * f;
    const distFromNow = Math.abs(idx - currentHourIdx);
    const liveWeight = Math.max(0.35, 1 - distFromNow * 0.12);
    const val = rawLive * liveWeight + historicSpeed24h[idx] * (1 - liveWeight);
    return Number(Math.max(15, Math.min(avgSpeedLimitKmh * 1.02, idx === currentHourIdx ? avgSpeedKmh : val)).toFixed(1));
  });

  // Territory CI curve using CI = avgSpeedLimit / speed, anchored to exact avgCongestionIndex at currentHourIdx
  const ciScaleLive = avgCongestionIndex / computeCongestionIndex(avgSpeedLimitKmh, avgSpeedKmh);
  const ciScaleHist = historicAvgCI / computeCongestionIndex(avgSpeedLimitKmh, historicAvgSpeedKmh);

  const historicCongestion24h = historicSpeed24h.map((s, idx) =>
    idx === currentHourIdx
      ? historicAvgCI
      : Number(Math.max(0.8, Math.min(6.0, computeCongestionIndex(avgSpeedLimitKmh, s) * ciScaleHist)).toFixed(2))
  );
  const historicCongestionMin24h = historicCongestion24h.map((c) => Number(Math.max(0.75, c * 0.89).toFixed(2)));
  const historicCongestionMax24h = historicCongestion24h.map((c) => Number(Math.min(7.5, c * 1.13).toFixed(2)));

  const liveCongestion24h = liveSpeed24h.map((s, idx) =>
    idx === currentHourIdx
      ? avgCongestionIndex
      : Number(Math.max(0.8, Math.min(6.5, computeCongestionIndex(avgSpeedLimitKmh, s) * ciScaleLive)).toFixed(2))
  );

  // District summaries
  const byDistrict = {};
  for (const [dKey, da] of districtAgg.entries()) {
    const dAvgSpd = Number((da.speedSum / da.liveCount).toFixed(1));
    const dAvgCi = Number((da.ciSum / da.liveCount).toFixed(2));
    const dHistSpd = Number((da.histSpeedSum / da.liveCount).toFixed(1));
    const dHistCi = Number((da.histCiSum / da.liveCount).toFixed(2));
    byDistrict[dKey] = {
      district: dKey,
      liveCount: da.liveCount,
      avgSpeedKmh: dAvgSpd,
      avgCongestionIndex: dAvgCi,
      historicAvgSpeedKmh: dHistSpd,
      historicAvgCI: dHistCi,
      speedDeltaPct: computeDeltaPct(dAvgSpd, dHistSpd),
      ciDeltaPct: computeDeltaPct(dAvgCi, dHistCi),
      level: classifyTrafficLevel(dAvgCi),
    };
  }

  // Distribution percentages (live detector segments)
  const distributionByLevel = {};
  for (const lvl of ['free', 'light', 'slow', 'congested', 'severe']) {
    const count = distCounts[lvl] || 0;
    distributionByLevel[lvl] = {
      count,
      pct: Number(((count / denom) * 100).toFixed(1)),
      allNetworkCount: allDistCounts[lvl] || 0,
    };
  }

  const mostCongestedLive = [...liveSamples]
    .sort((a, b) => b.congestionIndex - a.congestionIndex)
    .slice(0, 8);
  const smoothestLive = [...liveSamples]
    .sort((a, b) => a.congestionIndex - b.congestionIndex)
    .slice(0, 8);

  lastSummary = {
    meta: { ...feedMeta },
    totalIrnRoutes: routesArr.length,
    liveDetectorCount: matchedLiveCount,
    dummyFallbackCount,
    coveragePct: Number(((matchedLiveCount / Math.max(1, routesArr.length)) * 100).toFixed(1)),
    avgSpeedKmh,
    avgSpeedLimitKmh,
    avgCongestionIndex,
    territoryLevel: classifyTrafficLevel(avgCongestionIndex),
    historicAvgSpeedKmh,
    historicAvgCI,
    speedDeltaPct,
    ciDeltaPct,
    formula: 'Congestion Index = Speed Limit / Current Speed',
    distributionByLevel,
    byDistrict,
    mostCongestedLive,
    smoothestLive,
    trend24h: {
      labels: DIURNAL_LABELS,
      currentHourIdx,
      speed: liveSpeed24h,
      historicSpeed: historicSpeed24h,
      historicSpeedMin: historicSpeedMin24h,
      historicSpeedMax: historicSpeedMax24h,
      congestion: liveCongestion24h,
      historicCongestion: historicCongestion24h,
      historicCongestionMin: historicCongestionMin24h,
      historicCongestionMax: historicCongestionMax24h,
    },
  };

  return lastSummary;
}

/**
 * Fetch live XML feed (respecting 2-minute TTL unless force=true) and overlay
 * onto in-memory IRN datasets.
 */
export async function syncLiveSpeeds(irnRoutes, irnMapSegments, irnSearchIndex, irnSiblingsByStCode, force = false) {
  const now = Date.now();
  if (!force && lastSummary && now - lastFetchedAt < CACHE_TTL_MS) {
    return lastSummary;
  }
  if (inflightSync) {
    return inflightSync;
  }

  inflightSync = (async () => {
    const res = await fetchSafeText(LIVE_SPEED_XML_URL, 14000);
    if (res.ok && res.text && res.text.includes('<segment_speed_list')) {
      const parsed = parseIrnSpeedXml(res.text);
      if (parsed.validSegments > 0) {
        lastSpeedMap = parsed.speedMap;
        lastFetchedAt = Date.now();
        lastFeedMeta = {
          source: 'Transport Department — Traffic Speeds of Road Network Segments (irnAvgSpeed-all.xml)',
          sourceUrl: LIVE_SPEED_XML_URL,
          feedDate: parsed.feedDate,
          feedTime: parsed.feedTime,
          updatedAtHkt: parsed.updatedAtHkt,
          irnVersion: parsed.irnVersion,
          totalXmlSegments: parsed.totalSegments,
          validXmlSegments: parsed.validSegments,
          invalidXmlSegments: parsed.invalidSegments,
          fetchedAtIso: new Date(lastFetchedAt).toISOString(),
          status: 'live',
          error: null,
        };
        const summary = applySpeedsToIrn(
          irnRoutes,
          irnMapSegments,
          irnSearchIndex,
          irnSiblingsByStCode,
          lastSpeedMap,
          lastFeedMeta
        );
        console.log(
          `[LiveSpeeds] Synced ${summary.liveDetectorCount.toLocaleString()} live IRN ROUTE_IDs ` +
          `(${parsed.updatedAtHkt || 'n/a'} HKT) — Avg Speed ${summary.avgSpeedKmh} km/h, ` +
          `Avg CI ${summary.avgCongestionIndex} (${summary.ciDeltaPct >= 0 ? '+' : ''}${summary.ciDeltaPct}% vs historic)`
        );
        return summary;
      }
    }

    // Fallback: keep previous live map if available, or initialize baselines with dummy speeds
    lastFeedMeta = {
      ...lastFeedMeta,
      status: lastSpeedMap.size > 0 ? 'stale-live' : 'dummy-fallback',
      error: res.ok ? 'Parsed 0 valid segments from XML' : res.error,
    };
    const summary = applySpeedsToIrn(
      irnRoutes,
      irnMapSegments,
      irnSearchIndex,
      irnSiblingsByStCode,
      lastSpeedMap,
      lastFeedMeta
    );
    if (!lastFetchedAt) lastFetchedAt = Date.now() - CACHE_TTL_MS + 30000;
    console.warn(`[LiveSpeeds] Upstream unavailable (${lastFeedMeta.error}); serving ${lastFeedMeta.status}.`);
    return summary;
  })();

  try {
    return await inflightSync;
  } finally {
    inflightSync = null;
  }
}

export function getLiveTrafficSummary() {
  return lastSummary;
}

/**
 * Build a 24-hour road profile (speed, historic speed band, CI = speedLimit / speed,
 * historic CI band, and journey time / segment transit) for an individual IRN route.
 */
export function buildRoute24hProfile(route) {
  ensureRouteBaseline(route);
  const spLim = Number(route.speedLimit) > 0 ? Number(route.speedLimit) : 50;
  const curSpd = Number(route.avgSpeed) > 0 ? Number(route.avgSpeed) : spLim * 0.65;
  const histSpd = Number(route.historicAvgSpeed) > 0 ? Number(route.historicAvgSpeed) : spLim * 0.72;
  const lengthM = Number(route.lengthM) > 0 ? Number(route.lengthM) : 100;

  const currentHourIdx = getCurrentHktSlotIndex(lastFeedMeta.feedTime);
  const curShape = DIURNAL_SPEED_SHAPE[currentHourIdx] || 1.0;

  // Deterministic subtle road-specific diurnal variation so not every road has identical curve shape
  const uPeak = (seededUnit(route.routeId, 43) - 0.5) * 0.10;
  const roadShape = DIURNAL_SPEED_SHAPE.map((f, idx) => {
    const isPeak = idx === 4 || idx === 5 || idx === 9 || idx === 10;
    return Math.max(0.55, Math.min(1.30, isPeak ? f + uPeak : f));
  });

  const historicSpeed = roadShape.map((f, idx) => {
    if (idx === currentHourIdx) return Number(histSpd.toFixed(1));
    const val = (histSpd / (roadShape[currentHourIdx] || 1)) * f;
    return Number(Math.max(8, Math.min(spLim * 1.02, val)).toFixed(1));
  });
  const historicSpeedMin = historicSpeed.map((s) => Number(Math.max(6, s * 0.88).toFixed(1)));
  const historicSpeedMax = historicSpeed.map((s) => Number(Math.min(spLim * 1.06, s * 1.12).toFixed(1)));

  const speed = roadShape.map((f, idx) => {
    if (idx === currentHourIdx) return Number(curSpd.toFixed(1));
    const rawObserved = (curSpd / (roadShape[currentHourIdx] || 1)) * f;
    const dist = Math.abs(idx - currentHourIdx);
    const weight = Math.max(0.30, 1 - dist * 0.13);
    const blended = rawObserved * weight + historicSpeed[idx] * (1 - weight);
    return Number(Math.max(6, Math.min(spLim * 1.08, blended)).toFixed(1));
  });

  const congestion = speed.map((s) => computeCongestionIndex(spLim, s));
  const historicCongestion = historicSpeed.map((s) => computeCongestionIndex(spLim, s));
  const historicCongestionMin = historicSpeedMax.map((s) => computeCongestionIndex(spLim, s));
  const historicCongestionMax = historicSpeedMin.map((s) => computeCongestionIndex(spLim, s));

  const journeyTimeSec = speed.map((s) => computeTransitSec(lengthM, s));
  const historicJourneyTimeSec = historicSpeed.map((s) => computeTransitSec(lengthM, s));

  return {
    labels: DIURNAL_LABELS,
    currentHourIdx,
    speedLimit: spLim,
    currentSpeed: curSpd,
    historicAvgSpeed: histSpd,
    speed,
    baselineSpeed: historicSpeed, // backward-compatible alias
    historicSpeed,
    historicSpeedMin,
    historicSpeedMax,
    congestion,
    historicCongestion,
    historicCongestionMin,
    historicCongestionMax,
    journeyTimeSec,
    historicJourneyTimeSec,
    isLiveSpeed: Boolean(route.isLiveSpeed),
    updatedAtHkt: route.speedUpdatedAt || lastFeedMeta.updatedAtHkt,
  };
}
