# University City Eats

React + Vite + Leaflet. Requires Node.js 18+ (Node 22 recommended).

```sh
npm install
npm run dev
```
Open the localhost URL printed by Vite. Click Add new food place, select a point, fill out the form and submit. No sample submissions are included. Data persists in the same browser and origin only.

The map requires internet access for CARTO tiles. The app attempts to fetch Philadelphia city limits from an ArcGIS endpoint (not verified). For reliable boundary loading, download a Philadelphia city limits GeoJSON FeatureCollection in WGS84 (EPSG:4326) from OpenDataPhilly and save it as `public/data/philadelphia.geojson`. The app prefers this local file. If both sources fail, the map remains usable but city boundary validation is disabled and a warning appears.

Dietary labels are user-reported, not verified. Multiple meals at nearly identical coordinates share a marker. Marker color represents the cheapest currently matching meal. No server or shared database is included.
