import React, { useRef } from 'react';
import { ChevronRight, Clock, AlertTriangle } from 'lucide-react';
import { TrafficGauge, SpeedGauge, MorningCarIcon, EveningCarIcon } from './Icons';
import { applyTimeFrameMetrics, formatTransitDuration } from '../utils/trafficMetrics';

export default function KpiStrip({
  kpis,
  visibleKpiIds,
  selectedRoad,
  timeMode = 'realtime',
  colorAssistMode,
  onToast,
}) {
  const scrollRef = useRef(null);

  // When a road is selected via Search or IRN map click, swap KPI strip to road-specific telemetry
  const displayKpis = selectedRoad
    ? (() => {
        const spLim = Number(selectedRoad.speedLimit ?? 50) || 50;
        const lengthM = Number(selectedRoad.lengthM ?? (selectedRoad.lengthKm ? selectedRoad.lengthKm * 1000 : 1200));
        const tf = applyTimeFrameMetrics({
          speed: Number(selectedRoad.avgSpeed ?? 38.0),
          historicSpeed: selectedRoad.historicAvgSpeed,
          speedLimit: spLim,
          lengthM,
          timeMode,
          seedKey: selectedRoad.routeId ?? selectedRoad.roadId ?? selectedRoad.name,
        });
        const isLive = Boolean(selectedRoad.isLiveSpeed) && tf.timeMode === 'realtime';
        const isHist = tf.timeMode === 'typical';
        const sourceTag = isLive
          ? 'Live TD Detector'
          : selectedRoad.isIrn
          ? 'Estimated (Dummy)'
          : 'Corridor';
        const vc = Number(selectedRoad.vcRatio ?? Math.min(1.2, Math.max(0.22, tf.congestionIndex * 0.42)));

        return [
          {
            id: 'road-ci',
            title: `Congestion Index (${sourceTag})`,
            value: tf.congestionIndex.toFixed(2),
            numericValue: tf.congestionIndex,
            max: 4.0,
            delta: isHist ? 'Baseline' : `${Math.abs(tf.ciDeltaPct).toFixed(1)}%`,
            direction: isHist ? null : tf.ciDeltaPct >= 0 ? 'up' : 'down',
            sentiment: isHist ? 'neutral' : tf.ciDeltaPct >= 0 ? 'negative' : 'positive',
            type: 'gauge-traffic',
            info: `Congestion Index = Speed Limit (${spLim} km/h) / Speed (${tf.speed} km/h) = ${tf.congestionIndex.toFixed(2)}. Historic avg baseline: ${tf.historicCI.toFixed(2)} (${tf.ciDeltaPct >= 0 ? '+' : ''}${tf.ciDeltaPct}%).`,
          },
          {
            id: 'road-speed',
            title: `Speed (Limit ${spLim} km/h)`,
            value: tf.speed.toFixed(1),
            unit: 'km/h',
            numericValue: tf.speed,
            max: Math.max(90, spLim + 10),
            delta: isHist ? 'Baseline' : `${Math.abs(tf.speedDeltaPct).toFixed(1)}%`,
            direction: isHist ? null : tf.speedDeltaPct >= 0 ? 'up' : 'down',
            sentiment: isHist ? 'neutral' : tf.speedDeltaPct >= 0 ? 'positive' : 'negative',
            type: 'gauge-speed',
            info: `${isLive ? 'Live TD detector speed (irnAvgSpeed-all.xml)' : 'Estimated baseline speed'} = ${tf.speed} km/h vs historic average ${tf.historicSpeed} km/h (${tf.speedDeltaPct >= 0 ? '+' : ''}${tf.speedDeltaPct}%).`,
          },
          {
            id: 'road-jt',
            title: selectedRoad.isIrn ? 'Segment Transit' : 'Journey Time',
            value: formatTransitDuration(tf.transitSec),
            numericValue: tf.transitSec,
            delta: isHist ? 'Baseline' : `${Math.abs(tf.jtDeltaPct).toFixed(1)}%`,
            direction: isHist ? null : tf.jtDeltaPct >= 0 ? 'up' : 'down',
            sentiment: isHist ? 'neutral' : tf.jtDeltaPct <= 0 ? 'positive' : 'negative',
            type: 'icon-clock',
            info: `Calculated from road length (${Math.round(lengthM)} m) ÷ speed (${tf.speed} km/h). Historic avg transit: ${formatTransitDuration(tf.historicTransitSec)} · Free-flow: ${formatTransitDuration(tf.freeFlowSec)}.`,
          },
          {
            id: 'road-vc',
            title: 'Historic Baseline',
            value: `${tf.historicSpeed.toFixed(1)}`,
            unit: 'km/h',
            numericValue: vc,
            max: 1.2,
            delta: `CI ${tf.historicCI.toFixed(2)}`,
            direction: null,
            sentiment: 'neutral',
            type: 'gauge-speed',
            info: `Historic average speed baseline (${tf.historicSpeed.toFixed(1)} km/h, CI ${tf.historicCI.toFixed(2)}, V/C ${vc.toFixed(2)}) used for % comparisons.`,
          },
        ];
      })()
    : kpis.filter((k) => visibleKpiIds.includes(k.id));

  const handleScrollRight = () => {
    if (!scrollRef.current) return;
    const el = scrollRef.current;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 10) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: 270, behavior: 'smooth' });
    }
  };

  const renderVisual = (kpi) => {
    switch (kpi.type) {
      case 'gauge-traffic':
        return <TrafficGauge value={kpi.numericValue ?? 0} max={kpi.max || 10} colorAssist={colorAssistMode} />;
      case 'gauge-speed':
        return <SpeedGauge value={kpi.numericValue ?? 0} max={kpi.max || 70} />;
      case 'icon-morning':
        return <MorningCarIcon />;
      case 'icon-evening':
        return <EveningCarIcon />;
      case 'icon-clock':
        return (
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '12px',
              background: 'rgba(10, 129, 155, 0.14)',
              color: 'var(--primary-300)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Clock size={22} />
          </div>
        );
      case 'icon-incident':
        return (
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '12px',
              background: 'rgba(239, 101, 114, 0.16)',
              color: 'var(--red-500)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AlertTriangle size={22} />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <section className="kpi-strip-wrapper" aria-label="Key Traffic Performance Indicators">
      <div className="kpi-strip" ref={scrollRef}>
        {displayKpis.map((kpi) => (
          <div
            key={kpi.id}
            className="kpi-card"
            title={kpi.info || kpi.title}
            onClick={() => kpi.info && onToast(`${kpi.title}: ${kpi.info}`)}
            style={{ cursor: kpi.info ? 'pointer' : 'default' }}
          >
            <div className="kpi-card-info">
              <span className="kpi-card-title">{kpi.title}</span>
              <div className="kpi-card-value-row">
                <span className={`kpi-card-value ${kpi.value === 'N/A' ? 'muted' : ''}`}>
                  {kpi.value}
                </span>
                {kpi.unit && <span className="kpi-card-unit">{kpi.unit}</span>}
                {kpi.delta && (
                  <span className={`kpi-card-delta ${kpi.sentiment}`} style={{ whiteSpace: 'nowrap' }}>
                    {kpi.direction ? (kpi.direction === 'up' ? '↑ ' : '↓ ') : ''}
                    {kpi.delta}
                  </span>
                )}
              </div>
            </div>
            <div className="kpi-card-visual">{renderVisual(kpi)}</div>
          </div>
        ))}
      </div>

      {displayKpis.length > 4 && (
        <button
          type="button"
          className="kpi-scroll-btn"
          onClick={handleScrollRight}
          aria-label="Scroll KPI cards"
          title="More KPIs"
        >
          <ChevronRight size={18} />
        </button>
      )}
    </section>
  );
}
