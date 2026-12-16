import React from 'react';

// Exact TDAS teal geometric monogram logo seen in top-left of Figma 1.0 Dashboard
export function TdasLogo({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label="TDAS Logo">
      <path
        d="M8 14.5C12.5 11.5 27.5 11.5 32 14.5"
        stroke="#26D6B3"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M20 12.5V31"
        stroke="#0A819B"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M11 23C11 28 15 31 20 31C25 31 29 28 29 23"
        stroke="#36AEC2"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="20" cy="8.5" r="2.2" fill="#26D6B3" />
    </svg>
  );
}

// Authentic Hong Kong Observatory Red Rainstorm Warning Badge ("Red 紅")
export function RedRainstormBadge() {
  return (
    <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-label="Red Rainstorm Warning">
      <rect x="1" y="1" width="26" height="26" rx="4" fill="#FFFFFF" stroke="#D94F5C" strokeWidth="1.4" />
      <path
        d="M7.5 13.5C6.1 13.5 5 12.4 5 11C5 9.8 5.9 8.8 7.1 8.6C7.6 6.8 9.2 5.5 11.2 5.5C13.2 5.5 14.8 6.8 15.3 8.5C15.6 8.4 16 8.3 16.4 8.3C18.4 8.3 20 9.9 20 11.8C20 12.8 19.2 13.5 18.2 13.5H7.5Z"
        fill="#D61F26"
      />
      <line x1="8.5" y1="15" x2="7.5" y2="17.5" stroke="#D61F26" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="12.5" y1="15" x2="11.5" y2="17.5" stroke="#D61F26" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="16.5" y1="15" x2="15.5" y2="17.5" stroke="#D61F26" strokeWidth="1.5" strokeLinecap="round" />
      <text x="14" y="24.5" textAnchor="middle" fill="#D61F26" fontSize="6.5" fontWeight="700" fontFamily="Roboto, sans-serif">
        Red 紅
      </text>
    </svg>
  );
}

// 5-segment Congestion Index semi-circular gauge with tick marks and needle (matching Figma)
export function TrafficGauge({ value = 4.4, max = 10, colorAssist = false }) {
  const ratio = Math.max(0, Math.min(1, value / max));
  const angleDeg = -90 + ratio * 180;
  const segments = colorAssist
    ? ['#0072B2', '#56B4E9', '#F0E442', '#E69F00', '#D55E00']
    : ['#00996C', '#00DA89', '#FFC44E', '#FF504C', '#B90E1F'];

  const r = 30;
  const cx = 42;
  const cy = 40;
  const arcPath = (startDeg, endDeg) => {
    const s = ((startDeg - 180) * Math.PI) / 180;
    const e = ((endDeg - 180) * Math.PI) / 180;
    const x1 = cx + r * Math.cos(s);
    const y1 = cy + r * Math.sin(s);
    const x2 = cx + r * Math.cos(e);
    const y2 = cy + r * Math.sin(e);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };

  return (
    <svg width="84" height="48" viewBox="0 0 84 48" aria-hidden="true">
      {segments.map((col, idx) => (
        <path
          key={col}
          d={arcPath(idx * 36 + 2, (idx + 1) * 36 - 2)}
          stroke={col}
          strokeWidth="5.5"
          strokeLinecap="butt"
          fill="none"
        />
      ))}
      {/* Subtle tick marks */}
      {[0, 30, 60, 90, 120, 150, 180].map((deg) => {
        const rad = ((deg - 180) * Math.PI) / 180;
        const x1 = cx + 21 * Math.cos(rad);
        const y1 = cy + 21 * Math.sin(rad);
        const x2 = cx + 24.5 * Math.cos(rad);
        const y2 = cy + 24.5 * Math.sin(rad);
        return (
          <line
            key={deg}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="currentColor"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
        );
      })}
      {/* Needle */}
      <g transform={`rotate(${angleDeg} ${cx} ${cy})`}>
        <polygon points={`${cx - 2.2},${cy} ${cx + 2.2},${cy} ${cx},${cy - 24}`} fill="var(--text-primary)" />
        <circle cx={cx} cy={cy} r="3.4" fill="var(--text-primary)" />
      </g>
    </svg>
  );
}

// Teal-to-slate Average Speed / V/C semi-circular gauge with needle (matching Figma)
export function SpeedGauge({ value = 38.4, max = 70 }) {
  const ratio = Math.max(0, Math.min(1, value / max));
  const angleDeg = -90 + ratio * 180;
  const r = 30;
  const cx = 42;
  const cy = 40;
  const arcPath = (startDeg, endDeg) => {
    const s = ((startDeg - 180) * Math.PI) / 180;
    const e = ((endDeg - 180) * Math.PI) / 180;
    const x1 = cx + r * Math.cos(s);
    const y1 = cy + r * Math.sin(s);
    const x2 = cx + r * Math.cos(e);
    const y2 = cy + r * Math.sin(e);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };
  const fillEnd = Math.max(6, ratio * 180);

  return (
    <svg width="84" height="48" viewBox="0 0 84 48" aria-hidden="true">
      <path d={arcPath(0, 180)} stroke="var(--border-default)" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      <path d={arcPath(0, fillEnd)} stroke="#0A819B" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      {[0, 30, 60, 90, 120, 150, 180].map((deg) => {
        const rad = ((deg - 180) * Math.PI) / 180;
        const x1 = cx + 21 * Math.cos(rad);
        const y1 = cy + 21 * Math.sin(rad);
        const x2 = cx + 24.5 * Math.cos(rad);
        const y2 = cy + 24.5 * Math.sin(rad);
        return (
          <line
            key={deg}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="currentColor"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
        );
      })}
      <g transform={`rotate(${angleDeg} ${cx} ${cy})`}>
        <polygon points={`${cx - 2.2},${cy} ${cx + 2.2},${cy} ${cx},${cy - 24}`} fill="var(--text-primary)" />
        <circle cx={cx} cy={cy} r="3.4" fill="var(--text-primary)" />
      </g>
    </svg>
  );
}

// Morning Peak Index Icon: Sun rising behind car (exact Figma visual)
export function MorningCarIcon() {
  return (
    <svg width="52" height="46" viewBox="0 0 56 48" fill="none" aria-hidden="true">
      {/* Sun rays */}
      <g stroke="#0A819B" strokeWidth="2.2" strokeLinecap="round">
        <line x1="28" y1="5" x2="28" y2="9" />
        <line x1="16" y1="9" x2="18.8" y2="11.8" />
        <line x1="40" y1="9" x2="37.2" y2="11.8" />
        <line x1="10" y1="18" x2="14" y2="18" />
        <line x1="46" y1="18" x2="42" y2="18" />
      </g>
      {/* Sun semicircle */}
      <path d="M18 22C18 16.5 22.5 12 28 12C33.5 12 38 16.5 38 22" fill="#0A819B" fillOpacity="0.35" stroke="#36AEC2" strokeWidth="1.6" />
      {/* Car silhouette */}
      <path
        d="M15 28L18.5 20.5C19.2 19 20.6 18 22.2 18H33.8C35.4 18 36.8 19 37.5 20.5L41 28H15Z"
        fill="#CBD5DA"
      />
      <rect x="13" y="27" width="30" height="10" rx="3" fill="#CBD5DA" />
      <rect x="17" y="29.8" width="5" height="3.2" rx="1" fill="#1E2C33" />
      <rect x="34" y="29.8" width="5" height="3.2" rx="1" fill="#1E2C33" />
      <rect x="19" y="20.5" width="18" height="5.5" rx="1.5" fill="#1E2C33" />
      <rect x="16" y="37" width="4.5" height="3.5" rx="1.2" fill="#94A3B8" />
      <rect x="35.5" y="37" width="4.5" height="3.5" rx="1.2" fill="#94A3B8" />
    </svg>
  );
}

// Evening Peak Index Icon: Crescent moon & stars behind car (exact Figma visual)
export function EveningCarIcon() {
  return (
    <svg width="52" height="46" viewBox="0 0 56 48" fill="none" aria-hidden="true">
      {/* Crescent Moon */}
      <path
        d="M37 8C34.2 9.4 33.4 13.2 35.4 16.2C37.4 19.2 41.2 19.8 44 18.2C41.2 21.8 35.8 22 32.2 18.6C28.6 15.2 28.8 9.6 32.6 6.8C34 5.8 35.6 5.4 37 8Z"
        fill="#0A819B"
        stroke="#36AEC2"
        strokeWidth="1.2"
      />
      <circle cx="43" cy="9" r="1.4" fill="#36AEC2" />
      <circle cx="19" cy="12" r="1.2" fill="#36AEC2" />
      {/* Car silhouette */}
      <path
        d="M15 28L18.5 20.5C19.2 19 20.6 18 22.2 18H33.8C35.4 18 36.8 19 37.5 20.5L41 28H15Z"
        fill="#CBD5DA"
      />
      <rect x="13" y="27" width="30" height="10" rx="3" fill="#CBD5DA" />
      <rect x="17" y="29.8" width="5" height="3.2" rx="1" fill="#1E2C33" />
      <rect x="34" y="29.8" width="5" height="3.2" rx="1" fill="#1E2C33" />
      <rect x="19" y="20.5" width="18" height="5.5" rx="1.5" fill="#1E2C33" />
      <rect x="16" y="37" width="4.5" height="3.5" rx="1.2" fill="#94A3B8" />
      <rect x="35.5" y="37" width="4.5" height="3.5" rx="1.2" fill="#94A3B8" />
    </svg>
  );
}
