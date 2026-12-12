"use client";

import {
  ArrowUpRight, Bookmark, Camera, ChevronDown, Dices, MapPin, Plus,
  Repeat, Search, SlidersHorizontal, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { accentCssVar } from "@/components/place-sheet";
import {
  buildGoogleMapsUrl, computeAverage, computeGap, MEAL_LABELS, MEALS,
  type PlaceWithRatings, type ViewMode,
} from "@/lib/domain";
import {
  GroupSelect, nextOrderPhotosOf, OverflowMenu, pickLabel, sectionItems, visitsLabel,
  type HomeModel,
} from "./home-shared";
import styles from "./home.module.css";

const scoreFormat = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function Header({ m }: { m: HomeModel }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function closeSearch() {
    setSearchOpen(false);
    m.setQuery("");
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (event.target instanceof HTMLElement && event.target.closest("input,textarea,select,[contenteditable]")) return;
      event.preventDefault();
      setSearchOpen(true);
      input.current?.focus();
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    if (searchOpen) input.current?.focus();
  }, [searchOpen]);

  return (
    <header className={styles.header}>
      <GroupSelect m={m} />
      <div className={styles.search} data-open={searchOpen || !!m.query}>
        <Search size={17} />
        <input
          type="search"
          aria-label="Buscar lugar, dirección o plato"
          placeholder="Lugar, dirección o plato"
          ref={input}
          value={m.query}
          onChange={(event) => m.setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeSearch();
              input.current?.blur();
            }
          }}
        />
        {!m.query && <kbd>/</kbd>}
      </div>
      <button
        className="pressable ml-auto inline-flex size-11 shrink-0 items-center justify-center md:hidden"
        aria-label={searchOpen || m.query ? "Cerrar búsqueda" : "Buscar"}
        onClick={() => searchOpen || m.query ? closeSearch() : setSearchOpen(true)}
      >
        {searchOpen || m.query ? <X size={21} /> : <Search size={21} />}
      </button>
      <button
        className="pressable hidden pl-2 min-[1001px]:flex"
        aria-label="Ver grupo"
        onClick={() => m.openSocial("groups")}
      >
        {m.activeGroup?.members.slice(0, 4).map((member) => (
          <span
            key={member.id}
            className="-ml-2 grid size-8 place-items-center rounded-full border-2 border-(--bg) text-xs font-extrabold text-(--accent-on-solid)"
            style={{ background: accentCssVar(member.accentColor) }}
          >
            {member.name.charAt(0)}
          </span>
        ))}
      </button>
      <OverflowMenu m={m} />
      <button className={`pressable ${styles.add}`} aria-label="Sumar lugar" onClick={m.openAdd}>
        <Plus className="size-6 md:size-5" />
        <span className="hidden md:inline">Sumar lugar</span>
      </button>
    </header>
  );
}

function DiceSeal() {
  return (
    <svg viewBox="0 0 146 146" stroke="currentColor" fill="none" className={styles.seal} aria-hidden="true">
      <defs><path id="seal-arc" d="M20 73a53 53 0 1 1 106 0a53 53 0 1 1 -106 0" /></defs>
      <circle cx="73" cy="73" r="69" strokeWidth="1.8" />
      <circle cx="73" cy="73" r="65" />
      <circle cx="73" cy="73" r="47" />
      <text fill="currentColor" stroke="none" fontSize="11" fontWeight="900" letterSpacing="1.7">
        <textPath href="#seal-arc" textLength="331">QUE DECIDA LA SUERTE ✦ QUE DECIDA LA SUERTE ✦</textPath>
      </text>
      <g strokeWidth="3.5" strokeLinejoin="round" transform="rotate(-13 73 73)">
        <path d="M42 54 73 38 104 54 104 89 73 108 42 90Z M42 54 73 71 104 54 M73 71V108" />
        <g fill="currentColor" stroke="none">
          <ellipse cx="73" cy="54" rx="6" ry="4" />
          <ellipse cx="51" cy="69" rx="3.6" ry="5" />
          <ellipse cx="58" cy="79" rx="3.6" ry="5" />
          <ellipse cx="65" cy="89" rx="3.6" ry="5" />
          <ellipse cx="82" cy="76" rx="3.6" ry="4.6" />
          <ellipse cx="95" cy="69" rx="3.6" ry="4.6" />
          <ellipse cx="82" cy="92" rx="3.6" ry="4.6" />
          <ellipse cx="95" cy="85" rx="3.6" ry="4.6" />
        </g>
      </g>
    </svg>
  );
}

function Pick({ m }: { m: HomeModel }) {
  const place = m.pickedPlace;
  if (!place) return null;
  const next = m.section === "repeat" && place.nextOrder.trim();
  const open = () => m.openPlace(place.id);
  return (
    <section className={styles.ticket} aria-label={pickLabel(m.section)}>
      <div className="flex min-w-0 flex-col items-start">
        <span className="text-[10px] font-bold tracking-widest uppercase md:text-xs">{pickLabel(m.section)}</span>
        <button className={styles.picked} onClick={open}>
          {place.name}<ArrowUpRight className="hidden shrink-0 md:inline" size={19} />
        </button>
        {next ? (
          <button className="text-left text-xs wrap-anywhere md:text-sm" onClick={open}>{next}</button>
        ) : (
          <a href={buildGoogleMapsUrl(place)} target="_blank" rel="noreferrer"
            className="flex items-center gap-1 text-xs wrap-anywhere hover:underline md:text-sm">
            <MapPin size={14} className="hidden shrink-0 md:inline" />
            {place.address || place.meals.map((meal) => MEAL_LABELS[meal]).join(" · ")}
          </a>
        )}
        <button
          className={`pressable ${styles.draw}`}
          onClick={m.canSpin ? m.spin : open}
          aria-label={m.canSpin ? "Sortear otro lugar" : "Ver ficha"}
        >
          {m.canSpin ? <><Dices size={18} /> Sortear otro</> : "Ver ficha"}
        </button>
      </div>
      <DiceSeal />
    </section>
  );
}

function Filters({ m }: { m: HomeModel }) {
  const modes: { key: ViewMode; label: string; count: number }[] = [
    { key: "ranking", label: "Top", count: m.ratedCount },
    { key: "pending", label: "Pendientes", count: m.pendingCount },
    { key: "gap", label: "Polémicos", count: m.gapCount },
  ];

  return (
    <div className={styles.filters}>
      {m.section === "repeat" ? (
        <h2>Para volver <small>{m.ratedCount}</small></h2>
      ) : modes.map(({ key, label, count }) => key === "gap" && !m.showGapTab ? null : (
        <button key={key} aria-pressed={key === m.mode} onClick={() => m.setMode(key)}>
          {label} <small>{count}</small>
        </button>
      ))}
      <label className={styles.meal} data-filtered={m.meal !== "all"}>
        <SlidersHorizontal size={17} />
        <span>{m.meal === "all" ? "Todos los momentos" : MEAL_LABELS[m.meal]}</span>
        <ChevronDown size={15} />
        <select
          aria-label="Filtrar por momento"
          value={m.meal}
          onChange={(event) => m.setMeal(MEALS.find((meal) => meal === event.target.value) ?? "all")}
        >
          <option value="all">Todos los momentos</option>
          {MEALS.map((meal) => <option key={meal} value={meal}>{MEAL_LABELS[meal]}</option>)}
        </select>
      </label>
    </div>
  );
}

function PlaceRow({ m, place, rank }: { m: HomeModel; place: PlaceWithRatings; rank: number }) {
  const repeat = m.section === "repeat";
  const gap = !repeat && m.mode === "gap";
  const score = gap ? computeGap(place.ratings) : computeAverage(place.ratings);
  const nextPhotos = place.repeatMarked ? nextOrderPhotosOf(place) : [];
  const address = score === null ? place.address : place.address.split(", ").at(-1);
  const meta = repeat && place.nextOrder.trim()
    ? `Próxima vez · ${place.nextOrder}`
    : [...place.meals.map((meal) => MEAL_LABELS[meal]), visitsLabel(place), address].filter(Boolean).join(" · ");

  return (
    <li className={styles.row}>
      <button className={styles.entry} onClick={() => m.openPlace(place.id)}>
        <span className={styles.rank}>
          {score !== null ? String(rank).padStart(2, "0") : place.id === m.pickedPlace?.id
            ? <Dices size={17} className={styles.pickedIcon} aria-label="Sorteado" /> : <Bookmark size={16} />}
        </span>
        <span className={styles.info}>
          <span className={styles.name}>{place.name}</span>
          <span className={styles.meta}>
            {place.repeatMarked && !repeat && <Repeat size={13} aria-label="A repetir" />}
            {meta}
          </span>
          <span className={styles.people}>
            {place.ratings.map((rating) => (
              <span key={rating.id}>
                <i style={{ background: accentCssVar(rating.userAccent) }} />
                {rating.userName} <b>{scoreFormat.format(rating.score)}</b>
              </span>
            ))}
          </span>
        </span>
        <span className={styles.leaders} />
        {score === null ? <span className={styles.rate}>Puntuar</span> : (
          <span className={styles.score}>{gap && <small>Dif. </small>}{scoreFormat.format(score)}</span>
        )}
      </button>
      {nextPhotos.length > 0 && (
        <button
          className={styles.photos}
          onClick={(event) => m.openLightbox(nextPhotos, 0, place.name, event.currentTarget)}
          aria-label={`Ver fotos para la próxima vez en ${place.name}`}
        >
          <Camera size={15} /> Próxima vez · {nextPhotos.length} {nextPhotos.length === 1 ? "foto" : "fotos"}
        </button>
      )}
    </li>
  );
}

function EmptyList({ m }: { m: HomeModel }) {
  const filtered = !!m.query || m.meal !== "all";
  const message = m.section === "repeat" ? "Marcá un lugar para repetir desde su ficha."
    : m.mode === "pending" ? "No quedan pendientes."
    : m.mode === "gap" ? "Faltan puntajes de dos personas en un mismo lugar."
    : "Todavía no hay puntajes.";
  return (
    <div className="py-10 text-center text-sm text-(--fg-muted)">
      <p>{filtered ? "No hay coincidencias." : message}</p>
      <button
        className="mt-2 min-h-11 font-bold text-(--badge-bg)"
        onClick={() => {
          if (!filtered) return m.openAdd();
          m.setQuery("");
          m.setMeal("all");
        }}
      >
        {filtered ? "Limpiar filtros" : "Sumar lugar"}
      </button>
    </div>
  );
}

export function Home({ m }: { m: HomeModel }) {
  const sections = sectionItems(m);
  const current = sections.find(({ key }) => key === m.section);
  return (
    <div className={styles.guide}>
      <Header m={m} />
      <nav className={styles.sections} aria-label="Apartado">
        {sections.map(({ key, label, count, icon: Icon }) => (
          <button key={key} aria-pressed={key === m.section} onClick={() => m.setSection(key)}>
            <Icon size={20} className="md:hidden" />{label}<sup>{count}</sup>
          </button>
        ))}
      </nav>
      <h1 className={styles.heading}>{current?.label} <small>{current?.count}</small></h1>
      <Pick m={m} />
      <Filters m={m} />
      {m.visiblePlaces.length ? (
        <ol className={styles.list} aria-label="Lugares">
          {m.visiblePlaces.map((place, index) => <PlaceRow key={place.id} m={m} place={place} rank={index + 1} />)}
        </ol>
      ) : <EmptyList m={m} />}
    </div>
  );
}
