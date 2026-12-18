import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { MapContainer, TileLayer, CircleMarker, Popup, GeoJSON, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';
import { getFoodPlaces, createFoodPlace } from './api';
const blank = {
  restaurant: '',
  meal: '',
  vendor: 'Food cart',
  price: '',
  comment: '',
  halal: false,
  vegetarian: false,
  vegan: false
};
const diets = ['halal', 'vegetarian', 'vegan'];
const color = p => p <= 5 ? '#28744b' : p <= 10 ? '#d4aa36' : '#b85b43';
function insideRing(x, y, ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [c, d] = ring[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a)
      hit = !hit;
  }
  return hit;
}
function insideBoundary(lat, lng, data) {
  return data.features.some(({ geometry: g }) => {
    if (!g)
      return false;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    return polys.some(p => insideRing(lng, lat, p[0]) && !p.slice(1).some(r => insideRing(lng, lat, r)));
  });
}
function Picker({ active, onPick }) {
  useMapEvents({
    click: e => {
      if (active)
        onPick(e.latlng);
    }
  });
  return null;
}
function App() {
  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [databaseError, setDatabaseError] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadFoodPlaces() {
    setLoading(true);
    try {
      setFoods(await getFoodPlaces());
      setDatabaseError('');
    } catch (error) {
      console.error(error);
      setDatabaseError('Unable to load food places. Please refresh to retry.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFoodPlaces();
  }, []);

  const [max, setMax] = useState(10),
    [filters, setFilters] = useState({}),
    [stage, setStage] = useState('idle'),
    [location, setLocation] = useState(null),
    [form, setForm] = useState(blank),
    [boundary, setBoundary] = useState(null),
    [boundaryStatus, setBoundaryStatus] = useState('Loading city boundary…'),
    [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const url = 'https://services.arcgis.com/fLeGjb7u4uXqeF9q/arcgis/rest/services/City_Limits/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=geojson';
    (async () => {
      for (const source of [`${import.meta.env.BASE_URL}data/philadelphia.geojson`, url]) {
        try {
          const r = await fetch(source, { signal: controller.signal });
          if (!r.ok)
            continue;
          const g = await r.json();
          if (g.type !== 'FeatureCollection' || !g.features?.some(f => ['Polygon', 'MultiPolygon'].includes(f.geometry?.type)))
            continue;
          setBoundary(g);
          setBoundaryStatus('');
          return;
        }
        catch (e) {
          if (e.name === 'AbortError')
            return;
        }
      }
      setBoundaryStatus('City boundary unavailable. Map still works; city-limit boundaries are temporarily disabled.');
    })();
    return () => controller.abort();
  }, []);
  const visible = foods.filter(f => f.price <= max && diets.every(d => !filters[d] || f[d]));
  const groups = Object.values(visible.reduce((a, f) => { const k = `${f.lat.toFixed(5)},${f.lng.toFixed(5)}`; (a[k] ??= []).push(f); return a; }, {}));
  function pick(p) {
    if (boundary && !insideBoundary(p.lat, p.lng, boundary)) {
      setError('Choose a location within Philadelphia.');
      return;
    }
    setLocation(p);
    setStage('form');
    setError('');
  }
  async function save(e) {
    e.preventDefault();
    if (saving) return;
    const p = Number(form.price);
    if (!location || !form.restaurant.trim() || !form.meal.trim() || !Number.isFinite(p) || p <= 0) {
      setError('Enter a restaurant, meal, and price.');
      return;
    }
    const newPlace = {
      ...form,
      restaurant: form.restaurant.trim(),
      meal: form.meal.trim(),
      price: p,
      lat: location.lat,
      lng: location.lng
    };

    setSaving(true);
    setError('');
    try {
      await createFoodPlace(newPlace);
    } catch (error) {
      console.error(error);
      setError(error.message || 'Unable to save food place.');
      setSaving(false);
      return;
    }
    await loadFoodPlaces();
    setSaving(false);
    setMax(v => Math.max(v, Math.ceil(p)));
    setFilters({});
    cancel();
  }
  function cancel() {
    setStage('idle');
    setLocation(null);
    setForm(blank);
    setError('');
  }
  function field(k, v) { setForm(f => ({ ...f, [k]: v })); }
  return <div className="app">
    <header>
      <h1>Affordable Lunches in University City</h1>
      <p>Need a cheap lunch? Check out the resturants below, or add your favorite one!</p>
    </header>
    <main>
      <aside>
        <section>
          <h2>Maximum price</h2>
          <output>${max.toFixed(2)}</output>
          <input
            aria-label="Maximum price"
            type="range"
            min="1"
            max={Math.max(25, max)}
            step="1"
            value={max}
            onChange={e => setMax(+e.target.value)}
          />
          <div className="range">
            <span>$1</span>
            <span>${Math.max(25, max)}</span>
          </div>
        </section>
        <section>
          <h2>Dietary options</h2>
          {diets.map(d => <label className="check" key={d}>
            <input
              type="checkbox"
              checked={!!filters[d]}
              onChange={e => setFilters({ ...filters, [d]: e.target.checked })}
            />
            {d}
          </label>)}
        </section>
        <section>
          <h2>{groups.length} food places</h2>
          <p>{visible.length} matching meals</p>
          {loading && <p>Loading food places…</p>}
          {databaseError && <p role="alert">{databaseError}</p>}
          {!loading && !databaseError && !foods.length && <p>No submissions yet. Add your first affordable meal!</p>}
          {visible.map(f => <article key={f.id}>
            <strong>
              {f.restaurant}
            </strong>
            <div>{f.meal} · ${f.price.toFixed(2)}</div>
          </article>)}
        </section>
        <footer>Community-sourced prices.<br />Shared with all map users.</footer>
      </aside>
      <div className="map-area">
        <MapContainer center={[39.9522, -75.1932]} zoom={16} minZoom={11} maxZoom={19} className="map">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Picker active={stage === 'pick'} onPick={pick} />{boundary && <GeoJSON
            data={boundary}
            style={{ color: '#000', weight: 2, fill: false }}
            interactive={false}
          />} {groups.map(g => <CircleMarker
            key={g[0].id}
            center={[g[0].lat, g[0].lng]}
            radius={8}
            pathOptions={{ color: '#111', weight: 1.5, fillColor: color(Math.min(...g.map(f => f.price))), fillOpacity: 1 }}
          >
            <Popup>
              <strong>
                {g[0].restaurant}
              </strong>
              {g.map(f => <div className="popup-meal" key={f.id}>
                <b>{f.meal} — ${f.price.toFixed(2)}</b>
                <p>
                  {f.vendor}
                </p>
                <p>
                  {diets.filter(d => f[d]).join(' · ')}
                </p>
                <p>
                  {f.comment}
                </p>
                <small>Reported {new Date(f.date).toLocaleDateString()}</small>
              </div>)}
            </Popup>
          </CircleMarker>)}
          {location && <CircleMarker
            center={location}
            radius={9}
            pathOptions={{ color: '#000', fillColor: '#fff', fillOpacity: 1 }}
          />}
        </MapContainer>
        {boundaryStatus && <div className="notice">
          {boundaryStatus}
        </div>}
        {stage === 'pick' && <div className="pick">Click the map to select a food location. <button onClick={cancel}>Cancel</button>
          {error && <p role="alert">
            {error}
          </p>}
        </div>}
        <button className="add" disabled={saving} onClick={() => { setStage('pick'); setError(''); }}>+ Add new food place</button>
        {stage === 'form' && <div className="overlay">
          <form onSubmit={save} className="form">
            <div className="form-title">
              <h2>Add new food place</h2>
              <button type="button" onClick={cancel} disabled={saving} aria-label="Close">×</button>
            </div>
            <p>Location: {location.lat.toFixed(5)}, {location.lng.toFixed(5)} <button type="button" disabled={saving} onClick={() => setStage('pick')}>Change</button></p>
            <label>Restaurant name<input required value={form.restaurant} onChange={e => field('restaurant', e.target.value)} /></label>
            <label>Meal name<input required value={form.meal} onChange={e => field('meal', e.target.value)} /></label>
            <label>Vendor type<select value={form.vendor} onChange={e => field('vendor', e.target.value)}>
              {['Food cart', 'Food truck', 'Restaurant', 'Cafe', 'Deli', 'Grocery store', 'Other'].map(v => <option key={v}>
                {v}
              </option>)}
            </select></label>
            <label>Price ($)<input
              required
              type="number"
              min="0.01"
              step="0.01"
              value={form.price}
              onChange={e => field('price', e.target.value)}
            /></label>
            <label>Comment<textarea rows="3" value={form.comment} onChange={e => field('comment', e.target.value)} /></label>
            <div className="diet-row">
              {diets.map(d => <label className="check" key={d}>
                <input type="checkbox" checked={form[d]} onChange={e => field(d, e.target.checked)} />
                {d}
              </label>)}
            </div>
            {error && <p role="alert">
              {error}
            </p>}
            <button className="primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Submit food place'}</button>
          </form>
        </div>}
      </div>
    </main>
    <div className="legend">
      {[[5, '$5 or less'], [10, '$5.01–$10'], [11, 'Over $10']].map(([p, t]) => <span key={p}>
        <i style={{ background: color(p) }} />
        {t}
      </span>)}
    </div>
  </div>;
}
createRoot(document.getElementById('root')).render(<App />);
