/**
 * Shared Hong Kong TDAS Live Traffic Metrics & Time-Frame Adjustment Helpers
 *
 * Standardized Formulas:
 * - Congestion Index: CI = Speed Limit / Current Speed
 * - Journey Time / Segment Transit: (lengthM / 1000 / currentSpeed) * 3600 seconds
 * - % Comparison: ((Observed - HistoricBaseline) / HistoricBaseline) * 100
 */

export function computeCI(speedLimit, currentSpeed) {
  const lim = Number(speedLimit) > 0 ? Number(speedLimit) : 50;
  const spd = Math.max(5, Number(currentSpeed) || 5);
  return Number(Math.min(10, Math.max(0.5, lim / spd)).toFixed(2));
}

export function classifyLevel(ci) {
  const v = Number(ci) || 1.0;
  if (v <= 1.20) return 'free';
  if (v <= 1.50) return 'light';
  if (v <= 2.10) return 'slow';
  if (v <= 3.20) return 'congested';
  return 'severe';
}

export function computeTransitSec(lengthM, speedKmh) {
  const len = Math.max(1, Number(lengthM) || 100);
  const spd = Math.max(3, Number(speedKmh) || 3);
  return Math.max(1, Math.round(((len / 1000) / spd) * 3600));
}

export function computeDeltaPct(current, baseline) {
  const cur = Number(current);
  const base = Number(baseline);
  if (!Number.isFinite(cur) || !Number.isFinite(base) || base === 0) return 0;
  return Number((((cur - base) / base) * 100).toFixed(1));
}

export function formatTransitDuration(sec) {
  const s = Math.max(1, Math.round(Number(sec) || 0));
  if (s < 60) return `${s}s`;
  const mins = s / 60;
  if (mins < 10) return `${mins.toFixed(1)} min`;
  return `${Math.round(mins)} min`;
}

function hashSeed(key, salt = 0) {
  const str = String(key ?? 'hk');
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0) / 4294967296;
}

/**
 * Normalize timeMode strings used across 1.0 Dashboard and 2.2 Road Traffic Details.
 */
export function normalizeTimeMode(mode) {
  const m = String(mode || 'realtime').toLowerCase().trim();
  if (m === 'typical' || m === 'historical' || m.includes('hist')) return 'typical';
  if (m === 'yesterday') return 'yesterday';
  if (m.includes('week')) return 'weekAgo';
  if (m === 'forecast15' || m.includes('15')) return 'forecast15';
  if (m === 'forecast30' || m.includes('30')) return 'forecast30';
  return 'realtime';
}

export function getTimeModeLabel(mode) {
  const norm = normalizeTimeMode(mode);
  if (norm === 'typical') return 'Typical / Historical Avg';
  if (norm === 'yesterday') return 'Yesterday (Same Hour)';
  if (norm === 'weekAgo') return 'Same Day 1 Week Before';
  if (norm === 'forecast15') return '+15 min Forecast';
  if (norm === 'forecast30') return '+30 min Forecast';
  return 'Real-time';
}

/**
 * Compute consistent speed, Congestion Index (speedLimit / speed), transit time,
 * and % deltas vs historic average baseline for any selected time frame.
 */
export function applyTimeFrameMetrics({
  speed,
  historicSpeed,
  speedLimit = 50,
  lengthM = 100,
  timeMode = 'realtime',
  seedKey = 0,
}) {
  const spLim = Number(speedLimit) > 0 ? Number(speedLimit) : 50;
  const baseLive = Math.max(5, Number(speed) || spLim * 0.65);
  const histSpd =
    Number(historicSpeed) > 0
      ? Number(historicSpeed)
      : Number(Math.max(8, Math.min(spLim * 0.96, baseLive * 1.05)).toFixed(1));

  const norm = normalizeTimeMode(timeMode);
  const u1 = hashSeed(seedKey, 17);
  const u2 = hashSeed(seedKey, 53);

  let adjSpeed = baseLive;
  if (norm === 'typical') {
    adjSpeed = histSpd;
  } else if (norm === 'yesterday') {
    // Deterministic slight variation around live/historic blend (-7.5% to +5.5%)
    const factor = 0.925 + u1 * 0.13;
    adjSpeed = (baseLive * 0.65 + histSpd * 0.35) * factor;
  } else if (norm === 'weekAgo') {
    // Distinct deterministic variation for 1 week ago (-9% to +6.5%)
    const factor = 0.91 + u2 * 0.155;
    adjSpeed = (baseLive * 0.45 + histSpd * 0.55) * factor;
  } else if (norm === 'forecast15') {
    // +15 min forecast: slight tightening (-2.5% to -6.5%)
    const factor = 0.935 + u1 * 0.04;
    adjSpeed = baseLive * factor;
  } else if (norm === 'forecast30') {
    // +30 min forecast: moderate tightening (-5.5% to -11.5%)
    const factor = 0.885 + u2 * 0.06;
    adjSpeed = baseLive * factor;
  }

  adjSpeed = Number(Math.max(5, Math.min(spLim * 1.12, adjSpeed)).toFixed(1));
  const ci = computeCI(spLim, adjSpeed);
  const histCI = computeCI(spLim, histSpd);
  const level = classifyLevel(ci);
  const transitSec = computeTransitSec(lengthM, adjSpeed);
  const historicTransitSec = computeTransitSec(lengthM, histSpd);
  const freeFlowSec = computeTransitSec(lengthM, spLim);
  const delaySec = Math.max(0, transitSec - freeFlowSec);

  return {
    timeMode: norm,
    timeModeLabel: getTimeModeLabel(norm),
    speedLimit: spLim,
    speed: adjSpeed,
    congestionIndex: ci,
    level,
    transitSec,
    freeFlowSec,
    delaySec,
    historicSpeed: Number(histSpd.toFixed(1)),
    historicCI: histCI,
    historicTransitSec,
    speedDeltaPct: computeDeltaPct(adjSpeed, histSpd),
    ciDeltaPct: computeDeltaPct(ci, histCI),
    jtDeltaPct: computeDeltaPct(transitSec, historicTransitSec),
  };
}
