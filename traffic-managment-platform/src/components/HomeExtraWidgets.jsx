import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  X,
  MapPin,
  Route,
  Calendar,
  Car,
} from 'lucide-react';
import { getTrafficColor } from '../data/hkData';
import {
  TRAFFIC_CALENDAR_MONTHS,
  TOLL_VEHICLE_TYPES,
  HK_TUNNEL_TOLLS,
  evaluateTunnelToll,
  WATCHLIST_ITEMS_CATALOG,
  DEFAULT_WATCHLIST_IDS,
} from '../data/homeWidgetsData';

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatMinuteOfDay(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/* ============================================================================
   Widget 1: Monthly Traffic Calendar (Congestion Index or Average Speed)
   ============================================================================ */
export function TrafficCalendarBody({ colorAssistMode }) {
  const [monthIdx, setMonthIdx] = useState(TRAFFIC_CALENDAR_MONTHS.length - 1); // Dec 2026 default
  const [metric, setMetric] = useState('congestion'); // 'congestion' | 'speed'
  const [selectedDayNum, setSelectedDayNum] = useState(14); // 14 Dec 2026 default

  const monthObj = TRAFFIC_CALENDAR_MONTHS[monthIdx] || TRAFFIC_CALENDAR_MONTHS[0];
  const selectedDay =
    monthObj.days.find((d) => d.day === selectedDayNum) || monthObj.days[0];

  const handleStepMonth = (dir) => {
    const next = Math.max(0, Math.min(TRAFFIC_CALENDAR_MONTHS.length - 1, monthIdx + dir));
    setMonthIdx(next);
    setSelectedDayNum(14);
  };

  const monthAvgCong = (
    monthObj.days.reduce((s, d) => s + d.congestion, 0) / monthObj.days.length
  ).toFixed(1);
  const monthAvgSpeed = (
    monthObj.days.reduce((s, d) => s + d.avgSpeed, 0) / monthObj.days.length
  ).toFixed(1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }} id="widget-traffic-calendar">
      {/* Month Navigator + Metric Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            id="btn-cal-prev-month"
            className="widget-menu-btn"
            onClick={() => handleStepMonth(-1)}
            disabled={monthIdx === 0}
            title="Previous month"
          >
            <ChevronLeft size={14} />
          </button>
          <span
            id="cal-month-label"
            style={{ fontSize: '12.5px', fontWeight: 700, minWidth: '94px', textAlign: 'center' }}
          >
            {monthObj.label}
          </span>
          <button
            type="button"
            id="btn-cal-next-month"
            className="widget-menu-btn"
            onClick={() => handleStepMonth(1)}
            disabled={monthIdx === TRAFFIC_CALENDAR_MONTHS.length - 1}
            title="Next month"
          >
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="iw-tabs">
          <button
            type="button"
            id="btn-cal-metric-congestion"
            className={`iw-tab-btn ${metric === 'congestion' ? 'active' : ''}`}
            onClick={() => setMetric('congestion')}
            style={{ padding: '3px 8px', fontSize: '11px' }}
          >
            Index
          </button>
          <button
            type="button"
            id="btn-cal-metric-speed"
            className={`iw-tab-btn ${metric === 'speed' ? 'active' : ''}`}
            onClick={() => setMetric('speed')}
            style={{ padding: '3px 8px', fontSize: '11px' }}
          >
            Avg Speed
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="hw-cal-weekdays">
        {WEEKDAY_HEADERS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      {/* Calendar Day Cells */}
      <div className="hw-cal-grid">
        {Array.from({ length: monthObj.startDow }).map((_, idx) => (
          <div key={`pad-${idx}`} />
        ))}
        {monthObj.days.map((d) => {
          const hex = getTrafficColor(d.level, colorAssistMode);
          const isSel = selectedDay?.day === d.day;
          const darkText = d.level === 'slow' || d.level === 'light';
          return (
            <button
              key={d.day}
              type="button"
              id={`cal-day-${monthObj.id}-${d.day}`}
              className={`hw-cal-cell ${isSel ? 'selected' : ''}`}
              style={{
                background: `${hex}cc`,
                color: darkText ? '#121c21' : '#f8fafb',
              }}
              onClick={() => setSelectedDayNum(d.day)}
              title={`${d.day} ${monthObj.shortLabel}: Index ${d.congestion} · Avg ${d.avgSpeed} km/h (${d.tag})`}
            >
              <span className="hw-cal-day">{d.day}</span>
              <span className="hw-cal-val">
                {metric === 'congestion' ? d.congestion.toFixed(1) : Math.round(d.avgSpeed)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Day Detail Callout */}
      {selectedDay && (
        <div
          style={{
            background: 'var(--bg-subcard)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '8px',
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Calendar size={12} color="var(--text-accent)" />
              {selectedDay.day} {monthObj.label}
            </span>
            <span className="iw-count-pill" style={{ fontSize: '10px' }}>
              {selectedDay.tag}
            </span>
          </div>
          <div className="mono" style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--text-primary)' }}>
            <span>
              Index: <strong>{selectedDay.congestion}</strong>
            </span>
            <span>
              Avg Speed: <strong>{selectedDay.avgSpeed} km/h</strong>
            </span>
            <span style={{ color: 'var(--text-tertiary)' }}>Peak {selectedDay.peakHour}</span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '15px' }}>
            {selectedDay.note}
          </div>
        </div>
      )}

      {/* Monthly Footer Summary */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
        <span>
          Month Avg: <strong className="mono" style={{ color: 'var(--text-primary)' }}>{monthAvgCong}</strong> idx ·{' '}
          <strong className="mono" style={{ color: 'var(--text-primary)' }}>{monthAvgSpeed} km/h</strong>
        </span>
        <span>{metric === 'congestion' ? 'Scale: 0–10 Index' : 'Unit: km/h'}</span>
      </div>
    </div>
  );
}

/* ============================================================================
   Widget 2: Real-Time Hong Kong Tunnel Tolls (HKeToll Time-Varying + Vehicle Class)
   ============================================================================ */
export function TunnelTollBody({ onFlyToLocation }) {
  const [vehicleId, setVehicleId] = useState('private_car');
  const [dayType, setDayType] = useState('weekday'); // 'weekday' | 'sunday'
  const [minuteOfDay, setMinuteOfDay] = useState(510); // 08:30 AM Peak default to immediately showcase time-varying rates!

  const isSunday = dayType === 'sunday';

  const evaluatedTunnels = useMemo(
    () =>
      HK_TUNNEL_TOLLS.map((t) => ({
        ...t,
        toll: evaluateTunnelToll(t, vehicleId, minuteOfDay, isSunday),
      })),
    [vehicleId, minuteOfDay, isSunday]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }} id="widget-tunnel-tolls">
      {/* Vehicle Class + Day Type Controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flex: 1 }}>
          <Car size={13} color="var(--text-accent)" />
          <select
            id="toll-vehicle-select"
            className="widget-select"
            style={{ width: '100%', maxWidth: 'none', height: '28px', fontSize: '11.5px' }}
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            aria-label="Vehicle class for Hong Kong tunnel toll"
          >
            {TOLL_VEHICLE_TYPES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>

        <div className="iw-tabs">
          <button
            type="button"
            className={`iw-tab-btn ${dayType === 'weekday' ? 'active' : ''}`}
            onClick={() => setDayType('weekday')}
            style={{ padding: '3px 7px', fontSize: '10.5px' }}
          >
            Mon–Sat
          </button>
          <button
            type="button"
            className={`iw-tab-btn ${dayType === 'sunday' ? 'active' : ''}`}
            onClick={() => setDayType('sunday')}
            style={{ padding: '3px 7px', fontSize: '10.5px' }}
          >
            Sun/PH
          </button>
        </div>
      </div>

      {/* Time-of-Day Scrubber + Quick Time Slot Presets */}
      <div
        style={{
          background: 'var(--bg-subcard)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '8px',
          padding: '7px 9px',
          display: 'flex',
          flexDirection: 'column',
          gap: '5px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--text-secondary)' }}>
            <Clock size={12} color="var(--text-accent)" /> HKeToll Time
          </span>
          <strong id="toll-time-display" className="mono" style={{ color: 'var(--text-primary)' }}>
            {formatMinuteOfDay(minuteOfDay)} HKT
          </strong>
        </div>
        <input
          id="toll-time-slider"
          type="range"
          min="0"
          max="1425"
          step="15"
          value={minuteOfDay}
          onChange={(e) => setMinuteOfDay(Number(e.target.value))}
          className="iw-range-input"
          aria-label="Tunnel toll time of day"
        />
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
          {[
            { label: '08:30 Peak', mins: 510 },
            { label: '12:00 Normal', mins: 720 },
            { label: '17:30 Peak', mins: 1050 },
            { label: '21:00 Off-Peak', mins: 1260 },
          ].map((slot) => (
            <button
              key={slot.label}
              type="button"
              className={`iw-seg-chip ${minuteOfDay === slot.mins ? 'active' : ''}`}
              style={{ padding: '2px 7px', fontSize: '10px' }}
              onClick={() => setMinuteOfDay(slot.mins)}
            >
              {slot.label}
            </button>
          ))}
        </div>
      </div>

      {/* Real-Time Tunnel Price List */}
      <div className="hw-toll-list">
        {evaluatedTunnels.map((t) => (
          <button
            key={t.id}
            type="button"
            id={`toll-row-${t.id}`}
            className="hw-toll-row"
            onClick={() => onFlyToLocation?.(t.lat, t.lng, 13, t.name)}
            title={`Click to focus map on ${t.name}`}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{t.name}</span>
                <span className={`hw-toll-tier ${t.toll.tierKey}`}>{t.toll.tier}</span>
              </div>
              <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                {t.route} · {t.toll.nextText}
              </div>
            </div>

            <div className="mono" style={{ textAlign: 'right', flexShrink: 0 }}>
              <div
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: t.toll.price === 0 ? '#43c78f' : t.toll.tierKey === 'peak' ? '#fa8b94' : 'var(--text-primary)',
                }}
              >
                {t.toll.price === 0 ? 'FREE' : `HK$${Number.isInteger(t.toll.price) ? t.toll.price : t.toll.price.toFixed(1)}`}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
   Widget 3: My Road & District Watchlist Monitor
   ============================================================================ */
export function WatchlistMonitorBody({
  colorAssistMode,
  onFlyToLocation,
  onOpenAreaDetail,
  onOpenRoadDetail,
  onToast,
}) {
  const [watchedIds, setWatchedIds] = useState(DEFAULT_WATCHLIST_IDS);
  const [pickerVal, setPickerVal] = useState('');

  const watchedItems = useMemo(
    () => watchedIds.map((id) => WATCHLIST_ITEMS_CATALOG.find((x) => x.id === id)).filter(Boolean),
    [watchedIds]
  );

  const availableOptions = useMemo(
    () => WATCHLIST_ITEMS_CATALOG.filter((x) => !watchedIds.includes(x.id)),
    [watchedIds]
  );

  const handleAddWatched = (id) => {
    if (!id || watchedIds.includes(id)) return;
    const item = WATCHLIST_ITEMS_CATALOG.find((x) => x.id === id);
    setWatchedIds((prev) => [id, ...prev]);
    setPickerVal('');
    onToast?.(`Added "${item?.name}" to your Watchlist monitor.`);
  };

  const handleRemoveWatched = (id) => {
    setWatchedIds((prev) => prev.filter((x) => x !== id));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }} id="widget-watchlist-monitor">
      {/* Add Road or District Selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <select
          id="watchlist-add-select"
          className="widget-select"
          style={{ flex: 1, minWidth: 0, maxWidth: 'none', width: '100%', height: '30px', fontSize: '11.5px' }}
          value={pickerVal}
          onChange={(e) => {
            setPickerVal(e.target.value);
            if (e.target.value) handleAddWatched(e.target.value);
          }}
          aria-label="Add a Hong Kong road or district to monitor"
        >
          <option value="">+ Select road or district to monitor...</option>
          <optgroup label="Hong Kong Strategic Roads">
            {availableOptions
              .filter((x) => x.kind === 'road')
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.subtitle})
                </option>
              ))}
          </optgroup>
          <optgroup label="Hong Kong Districts">
            {availableOptions
              .filter((x) => x.kind === 'district')
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
          </optgroup>
        </select>
        <button
          type="button"
          className="btn-pill-outline"
          style={{ height: '30px', padding: '0 9px', fontSize: '11px' }}
          disabled={!availableOptions.length}
          onClick={() => {
            if (availableOptions[0]) handleAddWatched(availableOptions[0].id);
          }}
          title="Quick-add next suggested corridor"
        >
          <Plus size={13} />
        </button>
      </div>

      {/* Monitored Road & District Cards */}
      <div className="hw-watch-list">
        {watchedItems.map((item) => {
          const hex = getTrafficColor(item.level, colorAssistMode);
          const barPct = Math.min(100, (item.congestion / 10) * 100);
          return (
            <div key={item.id} className="hw-watch-card" id={`watch-card-${item.id}`}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => onFlyToLocation?.(item.lat, item.lng, 13, item.name)}
                  style={{ display: 'flex', alignItems: 'center', gap: '7px', textAlign: 'left', minWidth: 0 }}
                  title="Focus on Hong Kong map"
                >
                  {item.kind === 'road' ? (
                    <Route size={14} color="var(--text-accent)" style={{ flexShrink: 0 }} />
                  ) : (
                    <MapPin size={14} color="#43c78f" style={{ flexShrink: 0 }} />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>{item.subtitle}</div>
                  </div>
                </button>

                <button
                  type="button"
                  className="widget-menu-btn"
                  onClick={() => handleRemoveWatched(item.id)}
                  title={`Remove ${item.name} from watchlist`}
                  aria-label={`Remove ${item.name}`}
                >
                  <X size={13} />
                </button>
              </div>

              {/* Congestion Index + Speed Metrics + Mini Sparkline */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', alignItems: 'center', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>Congestion Index</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
                    <span className="mono" style={{ fontSize: '16px', fontWeight: 700, color: hex }}>
                      {item.congestion.toFixed(1)}
                    </span>
                    <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>/ 10</span>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>Avg. Speed</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                    <span className="mono" style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {item.speed.toFixed(1)}
                    </span>
                    <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>km/h</span>
                    <span
                      className="mono"
                      style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        color: item.speedDelta >= 0 ? '#43c78f' : '#ef6572',
                      }}
                    >
                      {item.speedDelta >= 0 ? '+' : ''}
                      {item.speedDelta.toFixed(1)}
                    </span>
                  </div>
                </div>

                <svg width="52" height="22" viewBox="0 0 52 22" aria-hidden="true">
                  <polyline
                    fill="none"
                    stroke={hex}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={item.spark
                      .map((v, i) => `${(i / (item.spark.length - 1)) * 48 + 2},${20 - (v / 8.5) * 18}`)
                      .join(' ')}
                  />
                </svg>
              </div>

              {/* Bottom Progress + Deep Link */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div className="pt-bar-track" style={{ flex: 1, height: '5px' }}>
                  <div className="pt-bar-fill" style={{ width: `${barPct}%`, background: hex }} />
                </div>
                <button
                  type="button"
                  className="news-link"
                  style={{ fontSize: '11px', whiteSpace: 'nowrap' }}
                  onClick={() =>
                    item.kind === 'district'
                      ? onOpenAreaDetail?.(item.refId)
                      : onOpenRoadDetail?.(item.refId, item.name)
                  }
                >
                  Details <ChevronRight size={12} />
                </button>
              </div>
            </div>
          );
        })}

        {watchedItems.length === 0 && (
          <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', textAlign: 'center', padding: '12px 6px' }}>
            Select any Hong Kong road or district above to pin it to your live watchlist.
          </div>
        )}
      </div>
    </div>
  );
}
