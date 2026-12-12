"use client";

import {
  Check,
  ChevronDown,
  IceCreamCone,
  LogOut,
  Moon,
  MoreHorizontal,
  RefreshCw,
  Repeat,
  ShoppingBag,
  Sun,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { accentCssVar } from "@/components/place-sheet";
import { applyTheme } from "@/components/theme-toggle";
import type { AccentColor, MealType, ServiceType } from "@/db/schema";
import {
  SERVICE_LABELS,
  SERVICE_TYPES,
  type GroupSummary,
  type PlacePhotoEntry,
  type PlaceWithRatings,
  type ViewMode,
} from "@/lib/domain";

export type SectionKey = ServiceType | "repeat";

/** PocketGuide owns the data, filters and actions for the guide. */
export interface HomeModel {
  currentUser: { id: string; name: string; accentColor: AccentColor };
  groups: GroupSummary[];
  activeGroup: GroupSummary | null;
  selectGroup: (group: GroupSummary) => void;
  section: SectionKey;
  setSection: (section: SectionKey) => void;
  mode: ViewMode;
  setMode: (mode: ViewMode) => void;
  showGapTab: boolean;
  meal: MealType | "all";
  setMeal: (meal: MealType | "all") => void;
  query: string;
  setQuery: (query: string) => void;
  serviceCounts: Record<ServiceType, number>;
  repeatCount: number;
  ratedCount: number;
  pendingCount: number;
  gapCount: number;
  visiblePlaces: PlaceWithRatings[];
  pickedPlace: PlaceWithRatings | null;
  canSpin: boolean;
  spin: () => void;
  openPlace: (placeId: string) => void;
  openAdd: () => void;
  openSocial: (tab: "friends" | "groups") => void;
  pendingReqCount: number;
  refresh: () => Promise<void>;
  refreshing: boolean;
  logout: () => Promise<void>;
  openLightbox: (
    photos: PlacePhotoEntry[],
    index: number,
    placeName: string,
    triggerEl?: HTMLElement | null,
  ) => void;
}

export interface SectionItem {
  key: SectionKey;
  label: string;
  icon: LucideIcon;
  count: number;
}

const SECTION_ICONS: Record<ServiceType, LucideIcon> = {
  dine_in: Utensils,
  delivery: ShoppingBag,
  ice_cream: IceCreamCone,
};

export function sectionItems(m: HomeModel): SectionItem[] {
  return [
    ...SERVICE_TYPES.map((type) => ({
      key: type,
      label: SERVICE_LABELS[type],
      icon: SECTION_ICONS[type],
      count: m.serviceCounts[type],
    })),
    { key: "repeat", label: "A repetir", icon: Repeat, count: m.repeatCount },
  ];
}

export function pickLabel(section: SectionKey): string {
  switch (section) {
    case "repeat":
      return "Para repetir";
    case "delivery":
      return "Próximo pedido";
    case "ice_cream":
      return "Próxima heladería";
    default:
      return "Próxima salida";
  }
}

export function visitsLabel(place: PlaceWithRatings): string | null {
  const n = place.visits.length;
  if (n === 0) return null;
  if (place.serviceType === "delivery") return `${n} ${n === 1 ? "pedido" : "pedidos"}`;
  return `${n} ${n === 1 ? "visita" : "visitas"}`;
}

export function nextOrderPhotosOf(place: PlaceWithRatings): PlacePhotoEntry[] {
  return place.photos.filter((p) => p.kind === "next_order");
}

export function GroupSelect({ m }: { m: HomeModel }) {
  return (
    <label className="font-display relative flex min-w-0 cursor-pointer items-center gap-2 text-lg font-extrabold tracking-tight text-(--badge-bg) focus-within:outline-2 md:text-2xl">
      <svg className="size-8 shrink-0 md:size-9" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="19.5" fill="currentColor" />
        <path d="M12 9v7a4 4 0 0 0 8 0V9m-4 0v22m11 0V9c-3 3-4 8-4 13h4"
          transform="rotate(16 20 20)" fill="none" stroke="var(--badge-fg)" strokeWidth="2.2"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="truncate">{m.activeGroup?.name ?? "Grupo"}</span>
      <ChevronDown className="size-4 shrink-0" />
      <select
        aria-label="Grupo"
        value={m.activeGroup?.id ?? ""}
        className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
        onChange={(event) => {
          const id = event.target.value;
          if (id === "__new") return m.openSocial("groups");
          const group = m.groups.find((g) => g.id === id);
          if (group) m.selectGroup(group);
        }}
      >
        {m.groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name} ({g.isPersonal ? "solo yo" : g.members.length})
          </option>
        ))}
        <option value="__new">Nuevo grupo…</option>
      </select>
    </label>
  );
}

function readTheme(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Overflow menu: friends, refresh, theme and sign out behind one button. */
export function OverflowMenu({ m, align = "right" }: { m: HomeModel; align?: "left" | "right" }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [refreshed, setRefreshed] = useState(false);

  useEffect(() => setTheme(readTheme()), []);

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  function close() {
    if (ref.current) ref.current.open = false;
  }

  const items: { label: string; icon: LucideIcon; onSelect: () => void; badge?: number }[] = [
    {
      label: "Amigos y grupos",
      icon: Users,
      badge: m.pendingReqCount,
      onSelect: () => {
        close();
        m.openSocial("friends");
      },
    },
    {
      label: m.refreshing ? "Actualizando…" : refreshed ? "Actualizado" : "Actualizar",
      icon: refreshed ? Check : RefreshCw,
      onSelect: async () => {
        await m.refresh();
        setRefreshed(true);
        setTimeout(() => setRefreshed(false), 1200);
      },
    },
    {
      label: theme === "dark" ? "Modo claro" : "Modo oscuro",
      icon: theme === "dark" ? Sun : Moon,
      onSelect: () => {
        const next = theme === "dark" ? "light" : "dark";
        applyTheme(next);
        setTheme(next);
      },
    },
    { label: "Salir", icon: LogOut, onSelect: () => void m.logout() },
  ];

  return (
    <details ref={ref} className="relative">
      <summary
        aria-label="Más opciones"
        className="pressable relative inline-flex size-11 cursor-pointer list-none items-center justify-center [&::-webkit-details-marker]:hidden"
      >
        <MoreHorizontal className="h-5 w-5" />
        {m.pendingReqCount > 0 && (
          <span
            className="absolute top-1 right-1 h-3 w-3 rounded-full border-2"
            style={{ backgroundColor: "var(--chip-active-bg)", borderColor: "var(--bg)" }}
            aria-label={`${m.pendingReqCount} solicitudes`}
          />
        )}
      </summary>
      <div
        role="menu"
        className={`zine-modal absolute top-full z-50 mt-2 w-56 overflow-hidden py-1 text-[14px] font-semibold ${align === "right" ? "right-0" : "left-0"}`}
      >
        <div className="truncate px-3 py-2 text-[13px]" style={{ color: "var(--fg-muted)" }}>
          <span
            className="mr-1.5 inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: accentCssVar(m.currentUser.accentColor) }}
          />
          {m.currentUser.name}
        </div>
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            onClick={item.onSelect}
            className="row-hover flex w-full items-center gap-2.5 px-3 py-2.5 text-left"
          >
            <item.icon className="h-4 w-4" style={{ color: "var(--fg-muted)" }} />
            <span className="flex-1">{item.label}</span>
            {item.badge ? (
              <span className="tabular text-[12px] font-semibold" style={{ color: "var(--chip-active-bg)" }}>
                {item.badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </details>
  );
}
