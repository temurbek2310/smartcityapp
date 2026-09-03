"use client";

import Link from "next/link";
import { Heart, MapPin, ShieldCheck } from "lucide-react";
import { useApp } from "@/context/app-context";
import type { Parking } from "@/lib/types";
import { formatUZS } from "@/lib/format";

export function ParkingCard({ parking, distance }: { parking: Parking; distance?: number }) {
  const { favorites, toggleFavorite } = useApp();
  const favorite = favorites.includes(parking.id);
  return (
    <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className={`h-28 bg-gradient-to-br ${parking.accent} p-4 text-white`}>
        <div className="flex items-start justify-between">
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">{parking.city}</span>
          <button onClick={() => toggleFavorite(parking.id)} className="grid size-10 place-items-center rounded-full bg-white/20 backdrop-blur" aria-label="Toggle favorite">
            <Heart className={`size-5 ${favorite ? "fill-white" : ""}`} />
          </button>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-950">{parking.name}</h3>
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><MapPin className="size-3.5" /> {parking.district}, {parking.city}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${parking.availableSpaces > 5 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{parking.availableSpaces} free</span>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
          <div className="text-slate-500">{distance !== undefined ? `${distance.toFixed(1)} km` : <span className="flex items-center gap-1"><ShieldCheck className="size-4" /> Verified</span>}</div>
          <strong className="text-slate-950">{formatUZS(parking.pricePerHour)} / soat</strong>
        </div>
        <Link href={`/parking/${parking.id}`} className="mt-4 flex h-11 items-center justify-center rounded-2xl bg-slate-950 text-sm font-bold text-white">Parkingni ko'rish</Link>
      </div>
    </article>
  );
}
