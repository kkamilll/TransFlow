'use client';

import dynamic from 'next/dynamic';
import { MapPinOff } from 'lucide-react';
import type { RouteMapProps } from './RouteMapInner';
import { lookupCity } from '@/lib/cities';

const Inner = dynamic(() => import('./RouteMapInner'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-b-xl bg-slate-100" />,
});

/** Map of order routes (Leaflet + OpenStreetMap), with a legend. */
export function RouteMap(props: RouteMapProps & { height?: string }) {
  const mapped = props.orders.filter(
    (o) => (o.loadingCoords ?? lookupCity(o.loadingPlace)) && (o.unloadingCoords ?? lookupCity(o.unloadingPlace)),
  ).length;
  const missing = props.orders.length - mapped;

  return (
    <div>
      {props.orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-14 text-sm text-slate-500">
          <MapPinOff className="h-8 w-8 text-slate-300" />
          Brak tras do pokazania.
        </div>
      ) : (
        <Inner {...props} className={props.height ?? 'h-80 sm:h-96'} />
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">
        <span className="flex items-center gap-2"><span className="h-1 w-5 rounded bg-series-1" />W trasie</span>
        <span className="flex items-center gap-2"><span className="h-1 w-5 rounded bg-slate-500" />Zaplanowane</span>
        <span className="flex items-center gap-2"><span className="h-0 w-5 border-t-2 border-dashed border-slate-400" />Bez trasy drogowej</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full border-2 border-slate-700 bg-surface" />Załadunek</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-slate-700" />Rozładunek</span>
        {missing > 0 && <span className="ml-auto">{missing} bez lokalizacji</span>}
      </div>
    </div>
  );
}
