import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Plus, Minus, Maximize2, Minimize2 } from 'lucide-react';

/**
 * Reusable Hong Kong Lands Department CSDI Leaflet Map Canvas for Part 2 pages (2.1 - 2.5)
 * Uses same-origin /api/tiles proxy with Dark/Light theme & EN/TC label synchronization.
 */
export default function CsdiMapCanvas({
  language = 'EN',
  effectiveTheme = 'dark',
  center = [22.2755, 114.1815],
  zoom = 12.2,
  expanded = false,
  onToggleExpand,
  onRenderLayers,
  renderDeps = [],
  flyTarget = null,
  bottomLegendLabel = 'Traffic Congestion',
  showTrafficToggle = true,
  trafficLayerOn = true,
  onToggleTrafficLayer,
  children,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const tileGroupRef = useRef(null);
  const overlayGroupRef = useRef(null);
  const [zoomLevel, setZoomLevel] = useState(zoom);

  const lastFlyKeyRef = useRef(null);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center,
      zoom: Math.round(zoom),
      zoomSnap: 1,
      zoomDelta: 1,
      zoomControl: false,
      attributionControl: false,
      minZoom: 10,
      maxZoom: 16,
    });
    tileGroupRef.current = L.layerGroup().addTo(map);
    overlayGroupRef.current = L.layerGroup().addTo(map);
    map.on('zoomend', () => setZoomLevel(Number(map.getZoom().toFixed(1))));
    mapRef.current = map;
    if (flyTarget?.ts) {
      lastFlyKeyRef.current = String(flyTarget.ts);
    }
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const tmr = setTimeout(() => mapRef.current?.invalidateSize(), 180);
    return () => clearTimeout(tmr);
  }, [expanded]);

  useEffect(() => {
    const group = tileGroupRef.current;
    if (!group) return;
    group.clearLayers();
    const csdiLang = language === 'EN' ? 'en' : 'tc';
    const tileOpts = {
      maxZoom: 16,
      maxNativeZoom: 12,
      keepBuffer: 1,
      updateWhenIdle: true,
      updateWhenZooming: false,
    };
    L.tileLayer('/api/tiles/csdi-base/{z}/{x}/{y}.png', tileOpts).addTo(group);
    L.tileLayer(`/api/tiles/csdi-label/${csdiLang}/{z}/{x}/{y}.png`, { ...tileOpts, opacity: 0.94 }).addTo(group);
  }, [language]);

  useEffect(() => {
    if (!flyTarget || !mapRef.current) return;
    const key = String(flyTarget.ts ?? `${flyTarget.lat},${flyTarget.lng},${flyTarget.zoom}`);
    if (lastFlyKeyRef.current === key) return;
    lastFlyKeyRef.current = key;
    mapRef.current.setView([flyTarget.lat, flyTarget.lng], Math.round(flyTarget.zoom || 13), { animate: true });
  }, [flyTarget]);

  useEffect(() => {
    const group = overlayGroupRef.current;
    const map = mapRef.current;
    if (!group || !map || !onRenderLayers) return;
    group.clearLayers();
    onRenderLayers(L, group, map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trafficLayerOn, ...renderDeps]);

  const scaleKm = zoomLevel >= 14 ? '500 m' : zoomLevel >= 12 ? '1 km' : '2 km';

  return (
    <div className={`map-stage ${effectiveTheme === 'dark' ? 'csdi-dark-tiles' : ''}`}>
      <div ref={mapElRef} className="leaflet-map-container" />

      {children}

      {/* Top-Right Glass Map Controls */}
      <div className="map-controls-tr">
        <div className="map-zoom-group">
          <button
            type="button"
            className="map-ctrl-btn"
            onClick={() => mapRef.current?.zoomIn()}
            title="Zoom in"
          >
            <Plus size={18} />
          </button>
          <div className="map-zoom-divider" />
          <button
            type="button"
            className="map-ctrl-btn"
            onClick={() => mapRef.current?.zoomOut()}
            title="Zoom out"
          >
            <Minus size={18} />
          </button>
        </div>
        {onToggleExpand && (
          <button
            type="button"
            className={`map-ctrl-circle ${expanded ? 'active' : ''}`}
            onClick={onToggleExpand}
            title={expanded ? 'Show Analytics Panel' : 'Expand Map'}
          >
            {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        )}
      </div>

      {/* Bottom-Center Floating Legend Bar */}
      {showTrafficToggle && (
        <div className="map-bottom-bar" style={{ minWidth: '330px' }}>
          <div className="map-bar-top" style={{ borderBottom: 'none' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 500, whiteSpace: 'nowrap' }}>
              {bottomLegendLabel}
            </span>
            <span className="map-bar-sep" />
            <div className="map-scale-inline">
              <span>Free-flow</span>
              <span className="map-scale-gradient" />
              <span>Congestion</span>
            </div>
            {onToggleTrafficLayer && (
              <button
                type="button"
                role="switch"
                aria-checked={trafficLayerOn}
                className={`tdas-switch ${trafficLayerOn ? 'on' : ''}`}
                onClick={onToggleTrafficLayer}
              >
                <span className="tdas-switch-thumb" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom-Right Attribution */}
      <div className="map-attribution-br">
        <span>© Map information from Lands Department</span>
        <span className="map-scale-bar">
          <span>{scaleKm}</span>
          <span className="map-scale-line" />
        </span>
        <span className="mono">Zoom {zoomLevel.toFixed(1)}</span>
      </div>
    </div>
  );
}
