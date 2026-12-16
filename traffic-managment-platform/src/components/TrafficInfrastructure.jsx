import React, { useState, useCallback, useMemo } from 'react';
import {
  Bike,
  ParkingSquare,
  CircleParking,
  Lightbulb,
  Radio,
  Layers,
  Search,
  Download,
  Zap,
  CheckCircle2,
  AlertCircle,
  MapPin,
  X,
} from 'lucide-react';
import CsdiMapCanvas from './CsdiMapCanvas';
import {
  INFRA_CYCLING_TRACKS,
  INFRA_PARKING_VACANCY,
  INFRA_ONSTREET_PARKING,
  INFRA_SMART_LAMPPOSTS,
  INFRA_TRAFFIC_DETECTORS,
} from '../data/trafficPerfData';
import { getTrafficColor } from '../data/hkData';

const INFRA_CATEGORIES = [
  { id: 'all', label: 'All Infrastructure', icon: Layers, source: 'CSDI Portal & DATA.GOV.HK' },
  { id: 'cycling', label: 'Cycling Tracks', icon: Bike, source: 'CSDI · TD Cycle Track Network' },
  { id: 'parking', label: 'Parking Vacancy', icon: ParkingSquare, source: 'DATA.GOV.HK · Car Park Vacancy API' },
  { id: 'onstreet', label: 'On-Street Parking', icon: CircleParking, source: 'CSDI · TD Metered Parking Spaces' },
  { id: 'lamppost', label: 'Smart Lamp Posts', icon: Lightbulb, source: 'CSDI · OGCIO Multi-functional Lampposts' },
  { id: 'detectors', label: 'Traffic Detectors', icon: Radio, source: 'DATA.GOV.HK · Speed, Vol & Occ Detectors' },
];

export default function TrafficInfrastructure({
  language,
  effectiveTheme,
  colorAssistMode,
  initialCategory = 'all',
  onToast,
}) {
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState('');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [vehicleType, setVehicleType] = useState('privateCar');
  const [selectedItem, setSelectedItem] = useState(null);
  const [flyTarget, setFlyTarget] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false);

  const q = query.trim().toLowerCase();

  const matchesFilter = (text, dist) => {
    const okQ = !q || text.toLowerCase().includes(q) || dist.toLowerCase().includes(q);
    const okD = districtFilter === 'All' || dist.toLowerCase().includes(districtFilter.toLowerCase());
    return okQ && okD;
  };

  const cyclingList = useMemo(
    () => INFRA_CYCLING_TRACKS.filter((c) => matchesFilter(`${c.name} ${c.network}`, c.district)),
    [q, districtFilter]
  );
  const parkingList = useMemo(
    () => INFRA_PARKING_VACANCY.filter((p) => matchesFilter(`${p.name} ${p.address} ${p.id}`, p.district)),
    [q, districtFilter]
  );
  const onstreetList = useMemo(
    () => INFRA_ONSTREET_PARKING.filter((o) => matchesFilter(`${o.street} ${o.id}`, o.district)),
    [q, districtFilter]
  );
  const lamppostList = useMemo(
    () => INFRA_SMART_LAMPPOSTS.filter((l) => matchesFilter(`${l.id} ${l.poleNo} ${l.location} ${l.sensors.join(' ')}`, l.district)),
    [q, districtFilter]
  );
  const detectorList = useMemo(
    () => INFRA_TRAFFIC_DETECTORS.filter((d) => matchesFilter(`${d.id} ${d.road} ${d.type}`, d.district)),
    [q, districtFilter]
  );

  const activeMeta = INFRA_CATEGORIES.find((c) => c.id === category) || INFRA_CATEGORIES[0];

  const focusItem = (item, type, lat, lng, zoom = 14) => {
    setSelectedItem({ type, data: item });
    setFlyTarget({ lat, lng, zoom, ts: Date.now() });
  };

  // Render active CSDI / DATA.GOV.HK infrastructure layers on Hong Kong map
  const renderInfraMap = useCallback(
    (L, group) => {
      const show = (id) => category === 'all' || category === id;

      // 1. Cycling Track Polylines
      if (show('cycling')) {
        cyclingList.forEach((track) => {
          const isSel = selectedItem?.data?.id === track.id;
          const poly = L.polyline(track.coords, {
            color: isSel ? '#FFFFFF' : '#26D6B3',
            weight: isSel ? 7 : 4.5,
            opacity: 0.92,
            dashArray: isSel ? null : '8 4',
            lineCap: 'round',
          }).addTo(group);
          poly.bindTooltip(`<strong>${track.name}</strong><br/>Length: ${track.lengthKm} km · ${track.grade}`, { sticky: true });
          poly.on('click', () => {
            const mid = track.coords[Math.floor(track.coords.length / 2)];
            focusItem(track, 'cycling', mid[0], mid[1], 12.6);
          });
        });
      }

      // 2. Car Park Vacancy Pins
      if (show('parking')) {
        parkingList.forEach((cp) => {
          const slot = cp[vehicleType] || cp.privateCar;
          const pct = slot.vacant / slot.total;
          const bg = pct > 0.3 ? '#00996C' : pct > 0.12 ? '#F2A93B' : '#D94F5C';
          const icon = L.divIcon({
            className: 'infra-pin',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
            html: `<div style="width:28px;height:28px;border-radius:7px;background:${bg};border:2px solid #fff;color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(0,0,0,0.45);">P</div>`,
          });
          L.marker([cp.lat, cp.lng], { icon })
            .bindTooltip(`<strong>${cp.name}</strong><br/>Vacant: <strong class="mono">${slot.vacant}</strong> / ${slot.total} · ${cp.hourlyRate}`)
            .on('click', () => focusItem(cp, 'parking', cp.lat, cp.lng, 14.4))
            .addTo(group);
        });
      }

      // 3. On-Street Metered Parking Zones
      if (show('onstreet')) {
        onstreetList.forEach((os) => {
          L.circleMarker([os.lat, os.lng], {
            radius: 7.5,
            fillColor: '#38BDF8',
            color: '#FFFFFF',
            weight: 2,
            fillOpacity: 0.92,
          })
            .bindTooltip(`<strong>${os.street}</strong><br/>Metered Vacant: <strong class="mono">${os.vacant}/${os.total}</strong> · ${os.tariff}`)
            .on('click', () => focusItem(os, 'onstreet', os.lat, os.lng, 14.6))
            .addTo(group);
        });
      }

      // 4. Multi-functional Smart Lampposts
      if (show('lamppost')) {
        lamppostList.forEach((lp) => {
          const icon = L.divIcon({
            className: 'infra-pin',
            iconSize: [24, 24],
            iconAnchor: [12, 12],
            html: `<div style="width:24px;height:24px;border-radius:50%;background:${lp.status === 'Online' ? '#9381F7' : '#F2A93B'};border:2px solid #fff;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(147,129,247,0.55);">✦</div>`,
          });
          L.marker([lp.lat, lp.lng], { icon })
            .bindTooltip(`<strong>Smart Lamppost ${lp.poleNo}</strong> (${lp.id})<br/>${lp.location}<br/>Flow: ${lp.flowVehHr} veh/h · PM2.5: ${lp.pm25}`)
            .on('click', () => focusItem(lp, 'lamppost', lp.lat, lp.lng, 14.6))
            .addTo(group);
        });
      }

      // 5. Traffic Speed, Volume & Occupancy Detectors
      if (show('detectors')) {
        detectorList.forEach((det) => {
          const col = getTrafficColor(det.level, colorAssistMode);
          L.circleMarker([det.lat, det.lng], {
            radius: 6.5,
            fillColor: col,
            color: '#FFFFFF',
            weight: 2,
            fillOpacity: 0.95,
          })
            .bindTooltip(`<strong>Detector ${det.id}</strong> (${det.type})<br/>${det.road}<br/>Speed: <strong class="mono">${det.speedKmh} km/h</strong> · Vol: ${det.volumeVehHr} veh/h · Occ: ${det.occupancyPct}%`)
            .on('click', () => focusItem(det, 'detectors', det.lat, det.lng, 14.2))
            .addTo(group);
        });
      }
    },
    [category, cyclingList, parkingList, onstreetList, lamppostList, detectorList, vehicleType, selectedItem, colorAssistMode]
  );

  // Category-specific Top KPI Strip
  const kpiCards = useMemo(() => {
    if (category === 'cycling') {
      return [
        { label: 'Total Track Network', val: '248.6', unit: 'km', sub: 'NTCTN + Urban' },
        { label: 'NT Trunk Cycle Track', val: '82.0', unit: 'km', sub: 'Tuen Mun – Ma On Shan' },
        { label: 'Cycle Parking Bays', val: '64,200', unit: 'bays', sub: 'MTR & Parks' },
        { label: 'Active Corridors', val: '14', unit: 'routes', sub: '13 Open · 1 Maint.' },
      ];
    }
    if (category === 'parking') {
      return [
        { label: 'Monitored Car Parks', val: '428', unit: 'sites', sub: 'DATA.GOV.HK Feed' },
        { label: 'Vacant Private Bays', val: '18,462', unit: 'spaces', sub: 'Real-time vacancy' },
        { label: 'Overall Occupancy', val: '68.4%', unit: '', sub: 'Territory-wide avg' },
        { label: 'EV Charging Bays', val: '3,840', unit: 'chargers', sub: 'Medium + Quick' },
      ];
    }
    if (category === 'onstreet') {
      return [
        { label: 'Total Metered Spaces', val: '18,240', unit: 'bays', sub: 'Across 18 Districts' },
        { label: 'Real-Time Vacant', val: '4,195', unit: 'spaces', sub: '23.0% available' },
        { label: 'Smart eMeters Online', val: '99.4%', unit: '', sub: 'HKeMeter Telemetry' },
        { label: 'Avg Daily Turnover', val: '3.4', unit: 'veh/bay', sub: '08:00–20:00 HKT' },
      ];
    }
    if (category === 'lamppost') {
      return [
        { label: 'Smart Lampposts', val: '400', unit: 'poles', sub: 'OGCIO / TD Network' },
        { label: 'Operational Health', val: '98.5%', unit: '', sub: '394 Online · 6 Maint.' },
        { label: 'Traffic/Thermal Nodes', val: '312', unit: 'sensors', sub: 'Live flow & heat' },
        { label: '5G & Air Quality Nodes', val: '286', unit: 'units', sub: 'PM2.5 + Weather' },
      ];
    }
    if (category === 'detectors') {
      return [
        { label: 'Strategic Detectors', val: '1,284', unit: 'units', sub: 'Loop · Video · Radar' },
        { label: 'Online Telemetry', val: '98.8%', unit: '', sub: '1,268 Active' },
        { label: 'Avg Network Volume', val: '2,840', unit: 'veh/h', sub: 'Per strategic link' },
        { label: 'Avg Lane Occupancy', val: '24.6%', unit: '', sub: 'Real-time 2-min poll' },
      ];
    }
    return [
      { label: 'Cycling Network', val: '248.6', unit: 'km', sub: '64.2k bike bays' },
      { label: 'Car Park Vacancy', val: '18,462', unit: 'bays', sub: '428 HK car parks' },
      { label: 'On-Street Vacant', val: '4,195', unit: 'bays', sub: '18,240 eMeters' },
      { label: 'Smart Lampposts', val: '400', unit: 'poles', sub: '98.5% online' },
      { label: 'Traffic Detectors', val: '1,284', unit: 'nodes', sub: '98.8% online' },
    ];
  }, [category]);

  return (
    <div className="tp-page">
      {/* Category Selector Pills + CSDI/DATA.GOV.HK Badge */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <div className="infra-tabs-row">
          {INFRA_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                id={`infra-tab-${cat.id}`}
                className={`infra-cat-pill ${category === cat.id ? 'active' : ''}`}
                onClick={() => {
                  setCategory(cat.id);
                  setSelectedItem(null);
                }}
              >
                <Icon size={14} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        <span className="infra-chip">Source: {activeMeta.source}</span>
      </div>

      {/* Summary KPI Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${kpiCards.length}, minmax(150px, 1fr))`,
          gap: '10px',
          flexShrink: 0,
        }}
      >
        {kpiCards.map((k) => (
          <div key={k.label} className="tp-spark-card" style={{ padding: '10px 14px' }}>
            <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{k.label}</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
              <span className="mono" style={{ fontSize: '21px', fontWeight: 700 }}>{k.val}</span>
              {k.unit && <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{k.unit}</span>}
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{k.sub}</span>
          </div>
        ))}
      </div>

      <div className="tp-split">
        {/* Left Scrollable Infrastructure Explorer (~50%) */}
        <div className={`tp-left-half ${mapExpanded ? 'hidden' : ''}`}>
          {/* Filter & Search Bar */}
          <div className="widget-card" style={{ padding: '10px 12px', flexDirection: 'row', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div className="header-search-box" style={{ height: '32px', flex: 1, minWidth: '170px' }}>
              <Search size={14} className="header-search-icon" />
              <input
                type="text"
                className="header-search-input"
                placeholder="Filter by road, car park, pole ID, or detector..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter infrastructure by district"
              className="widget-select"
              style={{ maxWidth: '170px', height: '32px' }}
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
            >
              <option value="All">All Districts</option>
              <option value="Central">Central & Western</option>
              <option value="Wan Chai">Wan Chai</option>
              <option value="Southern">Southern</option>
              <option value="Eastern">Eastern</option>
              <option value="Yau Tsim Mong">Yau Tsim Mong</option>
              <option value="Kowloon City">Kowloon City</option>
              <option value="Kwun Tong">Kwun Tong</option>
              <option value="Sha Tin">Sha Tin</option>
            </select>

            {category === 'parking' && (
              <select
                aria-label="Filter parking by vehicle type"
                className="widget-select"
                style={{ maxWidth: '130px', height: '32px' }}
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
              >
                <option value="privateCar">Private Car</option>
                <option value="lgv">LGV</option>
                <option value="motorcycle">Motorcycle</option>
              </select>
            )}

            <button
              type="button"
              className="btn-pill-outline"
              style={{ height: '32px', fontSize: '12px', padding: '0 10px' }}
              onClick={() => onToast(`Exported ${activeMeta.label} dataset (${activeMeta.source}) as CSV.`)}
            >
              <Download size={13} /> CSV
            </button>
          </div>

          {/* 1. Cycling Tracks Section */}
          {(category === 'all' || category === 'cycling') && (
            <section className="widget-card">
              <div className="widget-header">
                <div className="widget-title-group">
                  <Bike size={16} color="#26D6B3" />
                  <h2 className="widget-title">Cycling Tracks & Network ({cyclingList.length})</h2>
                </div>
                <span className="infra-chip">CSDI Cycle Track</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {cyclingList.map((track) => {
                  const mid = track.coords[Math.floor(track.coords.length / 2)];
                  return (
                    <div
                      key={track.id}
                      className={`infra-item-card ${selectedItem?.data?.id === track.id ? 'selected' : ''}`}
                      onClick={() => focusItem(track, 'cycling', mid[0], mid[1], 12.6)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '13.5px', fontWeight: 600 }}>{track.name}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
                            {track.district} · {track.network}
                          </div>
                        </div>
                        <span className={`tdas-tag ${track.status === 'Open' ? 'new' : 'medium'}`}>
                          {track.status === 'Open' ? 'Open' : 'Partial Maint.'}
                        </span>
                      </div>
                      <div className="tp-grid-3" style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        <span>Length: <strong className="mono">{track.lengthKm} km</strong></span>
                        <span>Bays: <strong className="mono">{track.parkingBays.toLocaleString()}</strong></span>
                        <span>Kiosks: <strong className="mono">{track.rentalKiosks}</strong></span>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        {track.surface} · {track.lighting}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. Parking Vacancy Section */}
          {(category === 'all' || category === 'parking') && (
            <section className="widget-card">
              <div className="widget-header">
                <div className="widget-title-group">
                  <ParkingSquare size={16} color="#36AEC2" />
                  <h2 className="widget-title">Car Park Vacancy ({parkingList.length})</h2>
                </div>
                <span className="infra-chip">DATA.GOV.HK API</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {parkingList.map((cp) => {
                  const slot = cp[vehicleType] || cp.privateCar;
                  const pct = Math.round((slot.vacant / slot.total) * 100);
                  const barCol = pct > 30 ? '#00996C' : pct > 12 ? '#F2A93B' : '#D94F5C';
                  return (
                    <div
                      key={cp.id}
                      className={`infra-item-card ${selectedItem?.data?.id === cp.id ? 'selected' : ''}`}
                      onClick={() => focusItem(cp, 'parking', cp.lat, cp.lng, 14.4)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '13.5px', fontWeight: 600 }}>{cp.name}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
                            {cp.address} · {cp.district}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span className="mono" style={{ fontSize: '16px', fontWeight: 700, color: barCol }}>
                            {slot.vacant}
                          </span>
                          <span className="mono" style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                            {' '}/ {slot.total}
                          </span>
                        </div>
                      </div>
                      <div className="road-class-bar" style={{ height: '6px' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: barCol, borderRadius: '999px' }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)', flexWrap: 'wrap', gap: '6px' }}>
                        <span>{cp.hourlyRate} · Max Height {cp.heightLimit}</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--text-accent)' }}>
                          <Zap size={12} /> {cp.evChargers} EV Chargers
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. On-Street Metered Parking Section */}
          {(category === 'all' || category === 'onstreet') && (
            <section className="widget-card">
              <div className="widget-header">
                <div className="widget-title-group">
                  <CircleParking size={16} color="#38BDF8" />
                  <h2 className="widget-title">On-Street Metered Parking ({onstreetList.length})</h2>
                </div>
                <span className="infra-chip">CSDI eMeter</span>
              </div>
              <table className="tp-table">
                <thead>
                  <tr>
                    <th>Street & District</th>
                    <th>Vacant / Total</th>
                    <th>Tariff & Period</th>
                    <th style={{ textAlign: 'right' }}>eMeters</th>
                  </tr>
                </thead>
                <tbody>
                  {onstreetList.map((os) => (
                    <tr
                      key={os.id}
                      onClick={() => focusItem(os, 'onstreet', os.lat, os.lng, 14.6)}
                    >
                      <td>
                        <div style={{ fontWeight: 600 }}>{os.street}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{os.district}</div>
                      </td>
                      <td>
                        <span className="mono" style={{ fontWeight: 700, color: '#38BDF8' }}>{os.vacant}</span>
                        <span className="mono" style={{ color: 'var(--text-tertiary)' }}> / {os.total}</span>
                      </td>
                      <td>
                        <div style={{ fontSize: '11.5px' }}>{os.tariff}</div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>Max {os.maxPeriod} · {os.operatingHours}</div>
                      </td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--green-400)' }}>
                        {os.eMeterOnline}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* 4. Multi-functional Smart Lamp Posts Section */}
          {(category === 'all' || category === 'lamppost') && (
            <section className="widget-card">
              <div className="widget-header">
                <div className="widget-title-group">
                  <Lightbulb size={16} color="#9381F7" />
                  <h2 className="widget-title">Multi-functional Smart Lamp Posts ({lamppostList.length})</h2>
                </div>
                <span className="infra-chip">CSDI / OGCIO</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {lamppostList.map((lp) => (
                  <div
                    key={lp.id}
                    className={`infra-item-card ${selectedItem?.data?.id === lp.id ? 'selected' : ''}`}
                    onClick={() => focusItem(lp, 'lamppost', lp.lat, lp.lng, 14.6)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <span className="mono" style={{ fontWeight: 700, color: '#B1A3FF' }}>{lp.poleNo}</span>
                        <span style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginLeft: '8px' }}>{lp.id}</span>
                      </div>
                      <span className={`tdas-tag ${lp.status === 'Online' ? 'new' : 'medium'}`}>
                        {lp.status === 'Online' ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />} {lp.status}
                      </span>
                    </div>
                    <div style={{ fontSize: '12.5px', fontWeight: 500 }}>{lp.location}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                      {lp.sensors.map((s) => (
                        <span key={s} className="infra-chip" style={{ fontSize: '10.5px', padding: '1px 7px' }}>
                          {s}
                        </span>
                      ))}
                    </div>
                    <div className="tp-grid-3" style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                      <span>Traffic: <strong className="mono">{lp.flowVehHr} veh/h</strong></span>
                      <span>PM2.5: <strong className="mono">{lp.pm25} µg/m³</strong></span>
                      <span>Temp: <strong className="mono">{lp.tempC}°C</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 5. Traffic Detectors Section */}
          {(category === 'all' || category === 'detectors') && (
            <section className="widget-card">
              <div className="widget-header">
                <div className="widget-title-group">
                  <Radio size={16} color="#F2A93B" />
                  <h2 className="widget-title">Traffic Speed, Volume & Occupancy Detectors ({detectorList.length})</h2>
                </div>
                <span className="infra-chip">DATA.GOV.HK XML</span>
              </div>
              <table className="tp-table">
                <thead>
                  <tr>
                    <th>Detector ID</th>
                    <th>Location & Type</th>
                    <th style={{ textAlign: 'right' }}>Speed</th>
                    <th style={{ textAlign: 'right' }}>Volume</th>
                    <th style={{ textAlign: 'right' }}>Occ %</th>
                  </tr>
                </thead>
                <tbody>
                  {detectorList.map((det) => (
                    <tr
                      key={det.id}
                      onClick={() => focusItem(det, 'detectors', det.lat, det.lng, 14.4)}
                    >
                      <td>
                        <div className="mono" style={{ fontWeight: 700, color: 'var(--text-accent)' }}>{det.id}</div>
                        <span className={`tdas-tag ${det.status === 'Online' ? 'new' : 'medium'}`} style={{ marginTop: 2 }}>
                          {det.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{det.road}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                          {det.type} · {det.lanes} lanes
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span className={`tp-score-pill ${det.level}`}>{det.speedKmh}</span>
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>{det.volumeVehHr.toLocaleString()}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{det.occupancyPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>

        {/* Right Interactive Hong Kong CSDI Infrastructure Map */}
        <div className="tp-right-map">
          <CsdiMapCanvas
            language={language}
            effectiveTheme={effectiveTheme}
            center={[22.312, 114.175]}
            zoom={11.8}
            expanded={mapExpanded}
            onToggleExpand={() => setMapExpanded((v) => !v)}
            flyTarget={flyTarget}
            onRenderLayers={renderInfraMap}
            renderDeps={[category, query, districtFilter, vehicleType, selectedItem, colorAssistMode]}
            showTrafficToggle={false}
          >
            {/* Floating Infrastructure Legend Pill */}
            <div className="map-legend-tl">
              <div className="map-legend-card" style={{ width: 'auto', padding: '8px 12px', flexDirection: 'row', flexWrap: 'wrap', gap: '10px', fontSize: '11.5px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 3, background: '#26D6B3' }} /> Cycling Tracks
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 14, height: 14, borderRadius: 3, background: '#00996C', color: '#fff', fontSize: 9, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>P</span> Car Parks
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#38BDF8' }} /> Metered
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#9381F7' }} /> Smart Lampposts
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#F2A93B' }} /> Detectors
                </span>
              </div>
            </div>

            {/* Selected Asset Detail Popover */}
            {selectedItem && (
              <div className="cctv-map-popover" style={{ width: '300px', bottom: '50px', left: '16px', right: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span className="infra-chip" style={{ textTransform: 'uppercase' }}>{selectedItem.type}</span>
                  <button type="button" onClick={() => setSelectedItem(null)} style={{ color: 'var(--text-tertiary)' }}>
                    <X size={14} />
                  </button>
                </div>
                <div style={{ fontSize: '13.5px', fontWeight: 600, marginBottom: '4px' }}>
                  {selectedItem.data.name || selectedItem.data.street || selectedItem.data.road || `Lamppost ${selectedItem.data.poleNo}`}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '8px' }}>
                  <MapPin size={12} color="var(--text-accent)" />
                  <span>{selectedItem.data.district}</span>
                </div>
                {selectedItem.type === 'detectors' && (
                  <div className="incident-meta-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    <div><div className="incident-meta-k">Speed</div><div className="incident-meta-v">{selectedItem.data.speedKmh} km/h</div></div>
                    <div><div className="incident-meta-k">Volume</div><div className="incident-meta-v">{selectedItem.data.volumeVehHr}</div></div>
                    <div><div className="incident-meta-k">Occ</div><div className="incident-meta-v">{selectedItem.data.occupancyPct}%</div></div>
                  </div>
                )}
                {selectedItem.type === 'parking' && (
                  <div className="incident-meta-grid">
                    <div><div className="incident-meta-k">Vacant Cars</div><div className="incident-meta-v">{selectedItem.data.privateCar.vacant} / {selectedItem.data.privateCar.total}</div></div>
                    <div><div className="incident-meta-k">EV Chargers</div><div className="incident-meta-v">{selectedItem.data.evChargers} bays</div></div>
                  </div>
                )}
                {selectedItem.type === 'onstreet' && (
                  <div className="incident-meta-grid">
                    <div><div className="incident-meta-k">Vacant Bays</div><div className="incident-meta-v">{selectedItem.data.vacant} / {selectedItem.data.total}</div></div>
                    <div><div className="incident-meta-k">Tariff</div><div className="incident-meta-v">{selectedItem.data.tariff}</div></div>
                  </div>
                )}
                {selectedItem.type === 'lamppost' && (
                  <div className="incident-meta-grid">
                    <div><div className="incident-meta-k">Traffic Flow</div><div className="incident-meta-v">{selectedItem.data.flowVehHr} veh/h</div></div>
                    <div><div className="incident-meta-k">PM2.5</div><div className="incident-meta-v">{selectedItem.data.pm25} µg/m³</div></div>
                  </div>
                )}
                {selectedItem.type === 'cycling' && (
                  <div className="incident-meta-grid">
                    <div><div className="incident-meta-k">Track Length</div><div className="incident-meta-v">{selectedItem.data.lengthKm} km</div></div>
                    <div><div className="incident-meta-k">Bike Bays</div><div className="incident-meta-v">{selectedItem.data.parkingBays.toLocaleString()}</div></div>
                  </div>
                )}
              </div>
            )}
          </CsdiMapCanvas>
        </div>
      </div>
    </div>
  );
}
