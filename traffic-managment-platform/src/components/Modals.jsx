import React, { useState, useEffect } from 'react';
import { X, ArrowUp, ArrowDown, RotateCcw, MapPin, Clock, ShieldAlert, Camera, RefreshCw } from 'lucide-react';
import { DEFAULT_KPIS, WIDGET_CATALOG } from '../data/hkData';

export function CustomizeModal({
  visibleKpiIds,
  onToggleKpi,
  widgetOrder,
  visibleWidgetIds,
  onToggleWidget,
  onMoveWidget,
  onResetDefaults,
  onClose,
}) {
  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Customize Dashboard">
        <div className="modal-header">
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: 600 }}>Customize Dashboard</h2>
            <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
              Toggle KPI cards and reorder left-column analytics widgets
            </p>
          </div>
          <button type="button" className="widget-menu-btn" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div>
            <div className="layer-section-title" style={{ marginTop: 0 }}>Top KPI Strip</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {DEFAULT_KPIS.map((kpi) => {
                const on = visibleKpiIds.includes(kpi.id);
                return (
                  <div key={kpi.id} className="customize-row">
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 500 }}>{kpi.title}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        Current: <span className="mono">{kpi.value}{kpi.unit ? ` ${kpi.unit}` : ''}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      className={`tdas-switch ${on ? 'on' : ''}`}
                      onClick={() => onToggleKpi(kpi.id)}
                    >
                      <span className="tdas-switch-thumb" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="layer-section-title">Analytics Widgets (Order & Visibility)</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {widgetOrder.map((id, idx) => {
                const meta = WIDGET_CATALOG.find((w) => w.id === id);
                if (!meta) return null;
                const on = visibleWidgetIds.includes(id);
                return (
                  <div key={id} className="customize-row">
                    <span style={{ fontSize: '13px', fontWeight: 500 }}>{meta.label}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        className="widget-menu-btn"
                        disabled={idx === 0}
                        onClick={() => onMoveWidget(idx, -1)}
                        title="Move up"
                        style={{ opacity: idx === 0 ? 0.35 : 1 }}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="widget-menu-btn"
                        disabled={idx === widgetOrder.length - 1}
                        onClick={() => onMoveWidget(idx, 1)}
                        title="Move down"
                        style={{ opacity: idx === widgetOrder.length - 1 ? 0.35 : 1 }}
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        className={`tdas-switch ${on ? 'on' : ''}`}
                        onClick={() => onToggleWidget(id)}
                      >
                        <span className="tdas-switch-thumb" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-pill-outline"
            onClick={onResetDefaults}
          >
            <RotateCcw size={14} /> Reset Default
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function IncidentDetailModal({ incident, onClose, onOpenIncidentImpact, onOpenRoadDetail }) {
  const [selectedCamKey, setSelectedCamKey] = useState(null);
  const [snapTick, setSnapTick] = useState(() => Date.now());

  useEffect(() => {
    setSelectedCamKey(null);
    setSnapTick(Date.now());
  }, [incident?.id]);

  if (!incident) return null;

  const sevClass = String(incident.severity || 'Medium').toLowerCase();
  const segments = incident.affectedSegments || [];
  const busCount = incident.affectedPt?.bus?.length || 0;
  const gmbCount = incident.affectedPt?.gmb?.length || 0;
  const nearbyCams = incident.nearbyCameras || [];
  const activeCam = nearbyCams.find((c) => c.key === selectedCamKey) || nearbyCams[0] || null;
  const activeSnapUrl = activeCam
    ? `${activeCam.snapshotUrl || `/api/cctv/snapshot/${encodeURIComponent(activeCam.key)}`}?t=${snapTick}`
    : incident.cctvImage;
  const activeCamTitle = activeCam ? activeCam.description : incident.cctvTitle;

  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Incident Detail">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className={`tdas-tag ${sevClass}`}>
              ▲ {incident.severity}
            </span>
            <span className={`tdas-tag ${incident.statusTag === 'New' ? 'new' : 'updated'}`}>
              {incident.statusTag || 'Updated'}
            </span>
            <h2 style={{ fontSize: '16px', fontWeight: 600 }}>{incident.category}</h2>
          </div>
          <button type="button" className="widget-menu-btn" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div className="incident-cctv-box" style={{ height: '235px', position: 'relative' }}>
            <img src={activeSnapUrl} alt={activeCamTitle} />
            <button
              type="button"
              onClick={() => setSnapTick(Date.now())}
              title="Refresh live traffic snapshot"
              style={{
                position: 'absolute',
                top: 8,
                right: 8,
                width: 28,
                height: 28,
                borderRadius: '7px',
                background: 'rgba(13, 21, 26, 0.78)',
                border: '1px solid rgba(255,255,255,0.22)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={13} />
            </button>
            <div className="cctv-caption-overlay">
              <span>{activeCamTitle}</span>
              <span className="mono" style={{ color: '#43c78f' }}>
                {activeCam ? `LIVE TD SNAPSHOT · ${activeCam.key}` : `SNAPSHOT · ${incident.reportedAt}`}
              </span>
            </div>
          </div>

          {nearbyCams.length > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Camera size={12} color="var(--text-accent)" /> Nearby Cameras:
              </span>
              {nearbyCams.map((cam) => {
                const isAct = activeCam?.key === cam.key;
                return (
                  <button
                    key={cam.key}
                    type="button"
                    className={`pill-filter-btn ${isAct ? 'active' : ''}`}
                    style={{ height: '23px', fontSize: '10.5px', fontFamily: 'Roboto Mono, monospace' }}
                    onClick={() => {
                      setSelectedCamKey(cam.key);
                      setSnapTick(Date.now());
                    }}
                    title={cam.description}
                  >
                    {cam.key} ({cam.distanceM < 1000 ? `${cam.distanceM}m` : `${(cam.distanceM / 1000).toFixed(1)}km`})
                  </button>
                );
              })}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <MapPin size={16} color="var(--text-accent)" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '14px', fontWeight: 600 }}>{incident.location}</div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>{incident.subLocation}</div>
              </div>
            </div>
            <span className={incident.ongoing !== false ? 'ongoing-pill' : 'iw-badge-cleared'}>
              {incident.ongoing !== false && <span className="ongoing-dot" />}
              {incident.ongoingText || incident.status}
            </span>
          </div>

          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '20px', whiteSpace: 'pre-line', maxHeight: '140px', overflowY: 'auto' }}>
            {incident.description}
          </p>

          <div className="incident-meta-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', padding: '12px' }}>
            <div>
              <div className="incident-meta-k">System Incident Number</div>
              <div className="incident-meta-v mono">{incident.incidentNumber}</div>
            </div>
            <div>
              <div className="incident-meta-k">System Incident ID</div>
              <div className="incident-meta-v mono">{incident.incidentId}</div>
            </div>
            <div>
              <div className="incident-meta-k" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <ShieldAlert size={12} /> Lane / Service Impact
              </div>
              <div style={{ fontSize: '12.5px', fontWeight: 500, marginTop: '2px' }}>{incident.lanesAffected}</div>
            </div>
            <div>
              <div className="incident-meta-k" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Clock size={12} /> Status / Source
              </div>
              <div className="incident-meta-v" style={{ fontSize: '12px' }}>
                {incident.sourceFeed || 'DATA.GOV.HK TD XML'}
              </div>
            </div>
          </div>

          {segments.length > 0 ? (
            <div>
              <div className="incident-meta-k" style={{ marginBottom: '6px' }}>
                Affected Road Segments (IRN FGDB ROUTE_ID) · {busCount} Bus & {gmbCount} GMB Routes Affected
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {segments.map((seg) => (
                  <button
                    key={seg.routeId || seg.id}
                    type="button"
                    className="pill-filter-btn active"
                    style={{ height: '25px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    onClick={() => {
                      if (seg.routeId && onOpenRoadDetail) {
                        onClose();
                        onOpenRoadDetail(`irn-${seg.routeId}`, seg.roadName);
                      }
                    }}
                    title="Inspect this ROUTE_ID in 2.2 Road Traffic Details"
                  >
                    <span className="mono">ROUTE_ID {seg.routeId}</span>
                    <span>· {seg.roadName}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <div className="incident-meta-k" style={{ marginBottom: '6px' }}>Affected Corridors</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {(incident.affectedCorridors || []).map((c) => (
                  <span key={c} className="pill-filter-btn active" style={{ height: '24px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center' }}>
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          {onOpenIncidentImpact && (
            <button
              type="button"
              className="btn-pill-outline"
              onClick={() => {
                onClose();
                onOpenIncidentImpact(incident.id);
              }}
            >
              Inspect Impact & PT in 4.1
            </button>
          )}
          <button type="button" className="btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
