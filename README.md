# Hong Kong Traffic Data Analytics System (TDAS)

Full-stack web dashboard for the **Hong Kong Transport Department Traffic Management Platform**, located in [`traffic-managment-platform/`](./traffic-managment-platform/).

## Modules Included
- **1.0 Dashboard**: Live KPI strip, interactive CSDI Hong Kong map (Lands Department WGS84 basemap + EN/TC/SC labels), clickable Intelligent Road Network (36,650 `ROUTE_ID`s), Live Traffic Snapshot Images (1,015 CCTV cameras), Live Special Traffic News, Live HKO Weather & Gridded Rainfall Nowcast, Monthly Traffic Calendar, Real-Time Tunnel Tolls (HKeToll), Road & District Watchlist, and 24h Live vs. Historic Trends.
- **2.0 Traffic Performance**: 2.1 Area Traffic Details, 2.2 Road Traffic Details (dual Strategic Route & Individual IRN `ROUTE_ID` views with `CI = Speed Limit / Current Speed` and Historic Baseline comparisons), 2.3 Strategic Road Overview, 2.4 Traffic Infrastructure, and 2.5 Traffic Comparison.
- **3.0 Public Transport**: 3.1 General Public Transport Overview, 3.2 Bus Services, 3.3 GMB Services, and 3.4 Taxi Analytics.
- **4.0 Incident & Weather**: 4.1 Incidents & Impact (live TD Special Traffic News + FGDB `ROUTE_ID` impact & live CCTV snapshots), 4.2 Historic & Accident Risks, and 4.3 Weather & Impact (live HKO weather stations, warnings, & gridded rainfall nowcast).
- **5.0 Data Query & Reports**: 5.1 Flexible Data Analytics Query Builder and 5.2 Report Generation with templates.
- **6.0 Administrative**: 6.1 System Health, 6.2 Accuracy Dashboard, 6.3 User Management, and 6.4 Role Management.

## Live DATA.GOV.HK & HKO Feeds Integrated
- **Road Segment Speeds**: `https://resource.data.one.gov.hk/td/traffic-detectors/irnAvgSpeed-all.xml` (joined by `<segment_id>` = `ROUTE_ID`)
- **Special Traffic News**: `https://resource.data.one.gov.hk/td/en/specialtrafficnews.xml` & `https://www.td.gov.hk/en/special_news/spnews.htm`
- **Traffic Snapshot Images**: 1,015 camera locations from `Traffic_Camera_Locations.gdb` proxied via `/api/cctv/snapshot/:key`
- **Hong Kong Observatory (HKO)**: Current Weather Report (`rhrread`), Weather Warnings (`warnsum` / `warningInfo`), Local Forecast (`flw`), Special Weather Tips (`swt`), 10-min Wind CSV, and Gridded Rainfall Nowcast CSV.

## Quick Start

```bash
cd traffic-managment-platform
npm install
npm run build
node server/index.js
```

The server listens on `http://localhost:3000` by default (set `PORT` env var to customize).
