"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { LocateFixed, Search } from "lucide-react";
import { PARKINGS } from "@/data/parkings";
import { ParkingMap } from "@/components/map/parking-map";
import { useUserLocation } from "@/lib/use-user-location";
import { formatUZS } from "@/lib/format";

export default function MapPage() {
  const [selectedId, setSelectedId] = useState(PARKINGS[0].id);
  const [query, setQuery] = useState("");
  const { location, status, locate } = useUserLocation();
  const onSelect = useCallback((id: string) => setSelectedId(id), []);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PARKINGS.filter((parking) => !q || `${parking.name} ${parking.city} ${parking.district}`.toLowerCase().includes(q));
  }, [query]);
  const selected = PARKINGS.find((parking) => parking.id === selectedId) ?? filtered[0];

  return (
    <div className="space-y-4">
      <div><p className="text-xs font-bold uppercase tracking-[.2em] text-slate-400">Uzbekistan only</p><h1 className="mt-1 text-3xl font-black">Smart Map</h1></div>
      <div className="flex gap-2"><label className="flex h-12 flex-1 items-center gap-3 rounded-2xl border border-slate-200 px-4"><Search className="size-4 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1 text-sm outline-none" placeholder="Search parking" /></label><button onClick={locate} className="grid size-12 place-items-center rounded-2xl bg-slate-950 text-white"><LocateFixed className={`size-5 ${status === "loading" ? "animate-pulse" : ""}`} /></button></div>
      <ParkingMap parkings={filtered} onSelect={onSelect} userLocation={status === "ready" ? location : undefined} />
      {selected && <div className="animate-slide-up rounded-3xl border border-slate-200 bg-white p-4 shadow-lg"><div className="flex items-start justify-between gap-3"><div><Link href={`/parking/${selected.id}`} className="font-black hover:underline">{selected.name}</Link><p className="mt-1 text-xs text-slate-500">{selected.district}, {selected.city}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${selected.availableSpaces > 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{selected.availableSpaces > 0 ? `${selected.availableSpaces} free` : "FULL"}</span></div><p className="mt-3 text-sm font-bold">{formatUZS(selected.pricePerHour)} / soat</p><div className="mt-3 grid grid-cols-2 gap-2"><Link href={`/navigate/parking/${selected.id}`} className="flex h-11 items-center justify-center rounded-xl border border-slate-300 text-sm font-bold">Navigate</Link>{selected.availableSpaces > 0 ? <Link href={`/reserve/${selected.id}`} className="flex h-11 items-center justify-center rounded-xl bg-slate-950 text-sm font-bold text-white">Reserve</Link> : <Link href={`/parking/${selected.id}`} className="flex h-11 items-center justify-center rounded-xl bg-amber-50 text-sm font-bold text-amber-800">Alternative</Link>}</div></div>}
    </div>
  );
}
