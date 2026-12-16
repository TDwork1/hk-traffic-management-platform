---
trigger: always_on
description: Architecture, live DATA.GOV.HK & HKO feeds, design system, and local build/run workflow for the Hong Kong TDAS Traffic Management Platform.
---

# Hong Kong TDAS Traffic Management Platform — Project Guide

## Project Structure
All application code lives inside `traffic-managment-platform/`:
- **Frontend (`src/`)**: React 18 + Vite 6 + Leaflet (`leaflet`) + Lucide icons (`lucide-react`). Uses **pure Vanilla CSS** (`src/styles/tokens.css`, `app.css`, `trafficPerf.css`, `publicTransport.css`, `incidentWeather.css`, `analyticsReport.css`, `admin.css`) — **do not introduce TailwindCSS**.
- **Backend (`server/`)**: Zero-dependency Node.js HTTP server (`server/index.js`) serving the built `dist/` SPA plus all `/api/*` endpoints and CSDI map tile proxies on `PORT` (default `3000`).
- **Pre-extracted Datasets (`server/data/`)**:
  - `irn_routes.json`, `irn_map_segments.json`, `irn_search_index.json` — 36,650 Hong Kong Intelligent Road Network (`RdNet_IRNP.gdb`) `ROUTE_ID`s (extraction script: `scripts/build_irn_data.py`).
  - `traffic_cameras.json` — 1,015 trilingual Hong Kong traffic snapshot CCTV cameras from `Traffic_Camera_Locations.gdb` (extraction script: `scripts/build_cctv_data.py`).

## Dashboard Modules (Parts 1–6)
- **1.0 Dashboard**: `App.jsx`, `Header.jsx`, `Sidebar.jsx`, `KpiStrip.jsx`, `WidgetsColumn.jsx`, `HomeExtraWidgets.jsx`, `HongKongMap.jsx`, `Modals.jsx`, `AiModeView.jsx`.
- **2.0 Traffic Performance**: `AreaTrafficDetail.jsx` (2.1), `RoadTrafficDetail.jsx` + `IndividualRoadDetailPanel.jsx` (2.2 — dual Strategic Route vs. Individual IRN `ROUTE_ID` view; Individual mode omits Traffic Heatmap), `StrategicRoadOverview.jsx` (2.3), `TrafficInfrastructure.jsx` (2.4), `TrafficComparison.jsx` (2.5).
- **3.0 Public Transport**: `PublicTransportOverview.jsx` (3.1), `BusServicesView.jsx` (3.2), `GmbServicesView.jsx` (3.3), `TaxiAnalyticsView.jsx` (3.4).
- **4.0 Incident & Weather**: `IncidentsImpactView.jsx` (4.1 — Real-time uses live TD XML; Yesterday/7d/30d keep dummy historical data), `HistoricAccidentRiskView.jsx` (4.2), `WeatherImpactView.jsx` (4.3).
- **5.0 Data Query & Reports**: `DataAnalyticsView.jsx` (5.1), `ReportGenerationView.jsx` (5.2).
- **6.0 Administrative**: `SystemHealthView.jsx` (6.1), `AccuracyDashboardView.jsx` (6.2), `UserManagementView.jsx` (6.3), `RoleManagementView.jsx` (6.4).

## Live DATA.GOV.HK & HKO Integrations
1. **Road Speeds & Congestion Index** (`server/services/liveTrafficSpeeds.js`, `GET /api/traffic/live-summary`, overlaid onto `/api/irn/*`):
   - Source: `https://resource.data.one.gov.hk/td/traffic-detectors/irnAvgSpeed-all.xml` (`<segment_id>` joins directly to `ROUTE_ID`; skip `<valid>N</valid>`).
   - Roads without live detector coverage keep deterministic dummy speeds (`isLiveSpeed: false`).
   - **Standardized Formulas** (`src/utils/trafficMetrics.js` & `server/services/liveTrafficSpeeds.js`):
     - `Congestion Index = Speed Limit / Current Speed`
     - `Segment Transit (sec) = (lengthM / 1000 / currentSpeed) * 3600`
     - `%` comparisons and 24h baseline bands compare against deterministic dummy historic averages until official historic baselines are available.
     - Time-frame selectors (`Real-time`, `Typical` / `Historical Avg`, `Yesterday`, `Same day 1 week before`, `+15 min Forecast`, `+30 min Forecast`) must apply consistent variations to Speed, CI, and Transit Time.
2. **Special Traffic News** (`server/services/specialTrafficNews.js`, `GET /api/special-traffic-news`):
   - Source: `https://resource.data.one.gov.hk/td/en/specialtrafficnews.xml` + `https://www.td.gov.hk/en/special_news/spnews.htm`.
   - Uses system-generated incident IDs (`TDAS-26-xxxx`), 4-tier severity (`Severe`/`High`/`Medium`/`Low`), `New`/`Updated` status, ongoing time, real IRN `ROUTE_ID` impact matching, and nearest live CCTV snapshots.
3. **Traffic Snapshot Images** (`GET /api/cctv/cameras`, `GET /api/cctv/snapshot/:key`):
   - Serves 1,015 cameras from `server/data/traffic_cameras.json` and proxies live TD JPEGs with 25s cache.
4. **HKO Real-Time Weather** (`server/services/hkoWeather.js`, `GET /api/weather/live`, `GET /api/weather/icon/:code`):
   - Aggregates `rhrread`, `warnsum`, `warningInfo`, `flw`, `swt`, `latest_10min_wind.csv`, and `F3/Gridded_rainfall_nowcast.csv`.
   - Always wrap both `fetch()` and `.json()`/`.text()` body reads in safe try/catch helpers with `AbortSignal.timeout(...)`.
5. **CSDI Basemap Proxy** (`/api/tiles/csdi-base/*`, `/api/tiles/csdi-label/*`, `/api/tiles/csdi-imagery/*`):
   - Proxies Hong Kong Lands Department WGS84 tiles (EN/TC labels) with in-memory LRU cache and transparent PNG fallback.

## Build & Run Workflow (Local macOS / Linux)
```bash
cd traffic-managment-platform
npm install        # first time or after package.json changes
npm run build      # builds React/Vite bundle into dist/
npm start          # starts node server/index.js on http://localhost:3000 (or PORT=3001 npm start)
```

## Coding Conventions
- Preserve existing design tokens (`src/styles/tokens.css`, dark/light themes, grayscale & color-assist modes) and clickable linkages between 1.0 Dashboard, 2.x, 3.x, and 4.x.
- After any frontend edit, run `npm run build` before testing `http://localhost:3000` (since `server/index.js` serves `dist/`).
- Keep `node_modules/`, `dist/`, and `data_raw/` gitignored.
