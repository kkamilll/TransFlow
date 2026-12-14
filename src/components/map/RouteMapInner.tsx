'use client';

import 'leaflet/dist/leaflet.css';
import { Fragment, useEffect, useMemo } from 'react';
import L from 'leaflet';
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import type { Driver, LatLng, TransportOrder, Vehicle } from '@/types/fleet';
import { lookupCity } from '@/lib/cities';
import { formatDate } from '@/lib/date-utils';
import { formatDuration, ratePerKm } from '@/lib/finance';
import { lookup, orderStatus } from '@/lib/labels';
import { TILES } from '@/lib/map-config';
import { useIsDark } from '@/lib/theme';

export interface RouteMapProps {
  orders: TransportOrder[];
  vehicles: Vehicle[];
  drivers: Driver[];
  selectedId?: string | null;
  onSelect?: (order: TransportOrder) => void;
  className?: string;
}

interface Route {
  order: TransportOrder;
  path: LatLng[];
  onRoad: boolean; // true = real road geometry, false = straight-line fallback
  truck: LatLng | null;
  gpsAt?: string; // set when the truck position comes from a GPS tracker
}

/** GPS reading counts as live for 3 hours. */
const GPS_MAX_AGE_MS = 3 * 60 * 60 * 1000;
const freshGps = (v?: Vehicle) => (v?.position && Date.now() - new Date(v.position.at).getTime() < GPS_MAX_AGE_MS ? v.position : undefined);

/** Point at fraction p (0..1) of the path length. */
function along(path: LatLng[], p: number): LatLng {
  const seg = path.slice(1).map((pt, i) => Math.hypot(pt[0] - path[i][0], pt[1] - path[i][1]));
  let target = seg.reduce((a, b) => a + b, 0) * p;
  for (let i = 0; i < seg.length; i++) {
    if (target <= seg[i] || i === seg.length - 1) {
      const t = seg[i] ? Math.min(1, target / seg[i]) : 0;
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t];
    }
    target -= seg[i];
  }
  return path[path.length - 1];
}

/** Estimated progress between loading (08:00) and unloading (16:00) — not GPS. */
function progress(o: TransportOrder): number | null {
  if (o.status !== 'in_transit') return null;
  const start = new Date(`${o.loadingDate}T08:00`).getTime();
  const end = new Date(`${o.unloadingDate}T16:00`).getTime();
  const t = end > start ? (Date.now() - start) / (end - start) : 0.5;
  return Math.min(0.95, Math.max(0.05, t));
}

const truckIcon = (selected: boolean) =>
  L.divIcon({
    className: '',
    html: `<div class="map-truck${selected ? ' map-truck-selected' : ''}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

function Fit({ routes, selectedId }: { routes: Route[]; selectedId?: string | null }) {
  const map = useMap();
  useEffect(() => {
    const target = routes.filter((r) => !selectedId || r.order.id === selectedId);
    const pts = (target.length ? target : routes).flatMap((r) => r.path);
    if (pts.length) map.flyToBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 9, duration: 0.6 });
  }, [map, routes, selectedId]);
  return null;
}

export default function RouteMapInner({ orders, vehicles, drivers, selectedId, onSelect, className }: RouteMapProps) {
  const dark = useIsDark();

  const routes = useMemo<Route[]>(
    () =>
      orders.flatMap((order) => {
        const from = order.loadingCoords ?? lookupCity(order.loadingPlace);
        const to = order.unloadingCoords ?? lookupCity(order.unloadingPlace);
        if (!from || !to) return [];
        const onRoad = !!order.route?.geometry?.length;
        const path = onRoad ? order.route!.geometry : [from, to];
        const gps = order.status === 'in_transit' ? freshGps(vehicles.find((v) => v.id === order.assignedVehicleId)) : undefined;
        if (gps) return [{ order, path, onRoad, truck: [gps.lat, gps.lng] as LatLng, gpsAt: gps.at }];
        const p = progress(order);
        return [{ order, path, onRoad, truck: p === null ? null : along(path, p) }];
      }),
    [orders, vehicles],
  );

  const gpsLabel = (o: TransportOrder) => {
    const at = routes.find((r) => r.order.id === o.id)?.gpsAt;
    return at ? `GPS · ${new Date(at).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}` : 'Pozycja szacowana z dat, nie GPS';
  };

  const label = (o: TransportOrder) => {
    const v = vehicles.find((x) => x.id === o.assignedVehicleId);
    const d = drivers.find((x) => x.id === o.assignedDriverId);
    const perKm = ratePerKm(o);
    return (
      <div className="min-w-44 text-xs leading-5">
        <div className="font-semibold">{o.loadingPlace} → {o.unloadingPlace}</div>
        <div className="text-slate-500">{o.orderNumber} · {lookup(orderStatus, o.status).label}</div>
        <div>{formatDate(o.loadingDate)} – {formatDate(o.unloadingDate)}</div>
        {o.route && <div>{o.route.distanceKm.toLocaleString('pl-PL')} km · ok. {formatDuration(o.route.durationH)} jazdy{perKm ? ` · ${perKm}` : ''}</div>}
        {v && <div>{v.registration}{d ? ` · ${d.firstName} ${d.lastName}` : ''}</div>}
        {o.status === 'in_transit' && <div className="text-slate-500">{gpsLabel(o)}</div>}
      </div>
    );
  };

  // draw the selected route last so it sits on top
  const ordered = [...routes].sort((a, b) => Number(a.order.id === selectedId) - Number(b.order.id === selectedId));

  return (
    <div className={`isolate ${className ?? ''}`}>
      <MapContainer center={[51.5, 15]} zoom={5} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer
          key={dark ? 'dark' : 'light'}
          url={dark && TILES.dark ? TILES.dark : TILES.light}
          className={dark && !TILES.dark ? 'map-tiles-dark' : undefined}
          attribution={TILES.attribution}
          maxZoom={19}
        />
        <Fit routes={routes} selectedId={selectedId} />
        {ordered.map(({ order, path, onRoad, truck }) => {
          const selected = order.id === selectedId;
          const dim = !!selectedId && !selected;
          const active = order.status === 'in_transit';
          const handlers = onSelect ? { click: () => onSelect(order) } : undefined;
          const cls = ['map-route', selected ? 'map-route-selected' : active ? 'map-route-active' : 'map-route-planned', dim && 'map-dim'].filter(Boolean).join(' ');
          const from = path[0];
          const to = path[path.length - 1];
          return (
            <Fragment key={order.id}>
              {/* casing under the line for contrast on any background */}
              <Polyline positions={path} pathOptions={{ className: `map-casing${dim ? ' map-dim' : ''}`, weight: selected ? 9 : 6 }} interactive={false} />
              <Polyline positions={path} pathOptions={{ className: cls, weight: selected ? 5 : 3, dashArray: onRoad ? undefined : '6 8' }} eventHandlers={handlers}>
                <Tooltip sticky>{label(order)}</Tooltip>
              </Polyline>
              <CircleMarker center={from} radius={selected ? 7 : 5} pathOptions={{ className: `map-stop-load${dim ? ' map-dim' : ''}`, weight: 2 }} eventHandlers={handlers}>
                <Tooltip direction="top">Załadunek: {order.loadingPlace}</Tooltip>
              </CircleMarker>
              <CircleMarker center={to} radius={selected ? 7 : 5} pathOptions={{ className: `map-stop-unload${dim ? ' map-dim' : ''}`, weight: 2 }} eventHandlers={handlers}>
                <Tooltip direction="top">Rozładunek: {order.unloadingPlace}</Tooltip>
              </CircleMarker>
              {truck && !dim && (
                <Marker position={truck} icon={truckIcon(selected)} eventHandlers={handlers} zIndexOffset={selected ? 1000 : 0}>
                  <Tooltip direction="top" offset={[0, -14]}>{label(order)}</Tooltip>
                </Marker>
              )}
            </Fragment>
          );
        })}
      </MapContainer>
    </div>
  );
}
