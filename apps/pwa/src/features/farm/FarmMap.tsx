import { useState } from 'react';
import { MapContainer, Marker, Polygon, TileLayer, useMap } from 'react-leaflet';
import { divIcon, latLngBounds } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { clsx } from 'clsx';
import { Maximize, Navigation } from 'lucide-react';
import type { Field } from '@/types';
import { CROPS } from '@/data/crops';

export const STATUS_COLOR: Record<Field['status'], string> = {
  healthy: '#5ee05a',
  monitoring: '#f5d33b',
  'medium-risk': '#ef5a3c',
  attention: '#ef4444',
};

const TILES = {
  map: { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attr: '&copy; OpenStreetMap' },
  satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attr: '&copy; Esri' },
  terrain: { url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', attr: '&copy; OpenTopoMap' },
};

const centroid = (pts: [number, number][]): [number, number] => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];

function label(f: Field, variant: 'full' | 'mini') {
  const crop = CROPS[f.crop].name.split(' ')[0];
  const area = variant === 'full' ? `${f.area.toFixed(2)} ac` : `${f.area} ac`;
  const ok = f.status === 'healthy';
  const html =
    variant === 'full'
      ? `<div class="fl-full"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="white" stroke-width="2"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg><span><b>${f.code}</b>${crop}<br/>${area}</span></div>`
      : `<div class="fl-mini"><i style="background:${ok ? '#22a447' : '#f0a020'}">${ok ? '✓' : '!'}</i><b>${f.code}</b>${crop}<br/>${area}</div>`;
  return divIcon({ html, className: '', iconSize: [0, 0] });
}

function Controls({ fields }: { fields: Field[] }) {
  const map = useMap();
  return (
    <button
      onClick={() => map.fitBounds(latLngBounds(fields.flatMap((f) => f.polygon)), { padding: [16, 16], maxZoom: 17 })}
      className="absolute bottom-3 left-3 z-[400] grid h-9 w-9 place-items-center rounded-lg bg-white text-slate-700 shadow"
      aria-label="Fit all fields"
    >
      <Navigation size={16} />
    </button>
  );
}

export function FarmMap({
  fields,
  selected,
  onSelect,
  className,
  variant = 'full',
}: {
  fields: Field[];
  selected?: string;
  onSelect?: (id: string) => void;
  className?: string;
  variant?: 'full' | 'mini';
}) {
  const [layer, setLayer] = useState<keyof typeof TILES>('satellite');
  const [big, setBig] = useState(false);
  const bounds = latLngBounds(fields.flatMap((f) => f.polygon));
  const mini = variant === 'mini';

  return (
    <div className={clsx('relative overflow-hidden rounded-xl', big ? 'fixed inset-4 z-[60] shadow-2xl' : className)}>
      <MapContainer
        key={String(big)}
        bounds={bounds}
        boundsOptions={{ padding: mini ? [30, 30] : [16, 16], maxZoom: 17 }}
        zoomSnap={0.25}
        scrollWheelZoom={false}
        zoomControl={!mini}
        dragging={!mini}
        doubleClickZoom={!mini}
        attributionControl={!mini}
        className="h-full w-full"
      >
        <TileLayer key={layer} url={TILES[layer].url} attribution={TILES[layer].attr} maxZoom={19} />
        {fields.map((f) => (
          <Polygon
            key={f.id}
            positions={f.polygon}
            pathOptions={{
              color: STATUS_COLOR[f.status],
              weight: selected === f.id ? 4 : 3,
              fillColor: STATUS_COLOR[f.status],
              fillOpacity: selected === f.id ? 0.42 : 0.3,
            }}
            eventHandlers={{ click: () => onSelect?.(f.id) }}
          />
        ))}
        {fields.map((f) => (
          <Marker key={f.id} position={centroid(f.polygon)} icon={label(f, variant)} eventHandlers={{ click: () => onSelect?.(f.id) }} />
        ))}
        {!mini && <Controls fields={fields} />}
      </MapContainer>
      {!mini && (
        <>
          <div className="absolute right-14 top-3 z-[400] flex rounded-lg bg-white p-1 text-[12px] font-medium shadow">
            {(['map', 'satellite', 'terrain'] as const).map((l) => (
              <button key={l} onClick={() => setLayer(l)} className={clsx('rounded-md px-3 py-1 capitalize', layer === l ? 'bg-forest-600 text-white' : 'text-slate-600')}>
                {l}
              </button>
            ))}
          </div>
          <button onClick={() => setBig((b) => !b)} className="absolute right-3 top-3 z-[400] grid h-9 w-9 place-items-center rounded-lg bg-white text-slate-700 shadow" aria-label="Full screen map">
            <Maximize size={16} />
          </button>
        </>
      )}
    </div>
  );
}
