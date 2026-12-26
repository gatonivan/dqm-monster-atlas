import React, { useState, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  GitBranch,
  Map,
  Search,
  ArrowUpRight,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Minus,
  Check,
  Heart,
  Backpack,
  Sparkles,
  SlidersHorizontal,
  Download,
  Upload,
  Info,
  X,
  MapPin,
  Egg,
  Crown,
  ExternalLink,
  Leaf,
  LayoutGrid,
} from "lucide-react";
import {
  RANKS,
  FAMILIES,
  concretePairs,
  canMake,
  offspringFor,
  pairOutcomes,
  emptySave,
  validateSave,
  searchMonsters,
} from "./engine.js";
import "./style.css";

const SAVE_KEY = "dqm-monster-atlas-v1";
// Vite supplies '/' locally and '/dqm-monster-atlas/' on GitHub Pages.
const assetUrl = (path) => import.meta.env.BASE_URL + path.replace(/^\/+/, "");
const prettyType = {
  specific: "Specific pairing",
  family: "Family & rank",
  grandparent: "Four-grandparent recipe",
};
const familyColor = {
  Slime: "#438bb3",
  Dragon: "#8c70ad",
  Nature: "#6e9464",
  Beast: "#b58552",
  Material: "#7e8b99",
  Demon: "#b86d78",
  Undead: "#8e81a1",
  "???": "#b49a57",
};
function Portrait({ monster, className = "" }) {
  return (
    <img
      className={"portrait " + className}
      src={assetUrl(monster.image || "/assets/Sprites/slime-thumb.png")}
      alt={monster.name}
      loading="lazy"
    />
  );
}
function Rank({ rank }) {
  return <span className={"rank rank-" + rank}>{rank}</span>;
}
function GlobalSearch({ monsters, onSelect, onSeeAll }) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef(null);
  const matches = useMemo(
    () => searchMonsters(monsters, query),
    [monsters, query],
  );
  const results = matches.slice(0, 8);
  const visible = expanded && query.trim().length > 0;
  const select = (id) => {
    setExpanded(false);
    setQuery("");
    onSelect(id);
  };
  useEffect(() => {
    const shortcut = (e) => {
      const editing =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          e.target.closest("input, textarea, select"));
      if (e.key === "/" && !editing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    if (visible)
      document
        .getElementById("global-result-" + active)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, visible]);
  return (
    <div
      className="global-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false);
      }}
    >
      <div className="global-search-input">
        <Search size={17} />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-label="Search all monsters"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={visible ? "global-monster-results" : undefined}
          aria-activedescendant={
            visible && results.length ? "global-result-" + active : undefined
          }
          placeholder="Search any monster…"
          value={query}
          autoComplete="off"
          onFocus={() => setExpanded(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setExpanded(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setExpanded(false);
              e.preventDefault();
            } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setExpanded(true);
              setActive((i) =>
                results.length
                  ? (i + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                    results.length
                  : 0,
              );
            } else if (e.key === "Enter" && visible && results[active]) {
              e.preventDefault();
              select(results[active].id);
            }
          }}
        />
        <kbd aria-hidden="true">/</kbd>
      </div>
      {visible && (
        <div className="global-search-popover">
          <div className="global-search-caption">
            {matches.length} match{matches.length === 1 ? "" : "es"} · All
            monsters
          </div>
          <div
            id="global-monster-results"
            role="listbox"
            aria-label="Monster search results"
          >
            {results.map((m, i) => (
              <div
                key={m.id}
                id={"global-result-" + i}
                role="option"
                aria-selected={i === active}
                className={
                  "global-search-result " + (i === active ? "highlighted" : "")
                }
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(m.id)}
              >
                <Portrait monster={m} />
                <span>
                  <b>{m.name}</b>
                  <small>
                    #{String(m.number).padStart(3, "0")} · {m.family}
                  </small>
                </span>
                <Rank rank={m.rank} />
                <ArrowUpRight size={14} />
              </div>
            ))}
          </div>
          {!results.length ? (
            <p role="status" className="global-search-empty">
              No monsters found. Try a name, talent or number.
            </p>
          ) : (
            <button
              className="global-search-all"
              onClick={() => {
                onSeeAll(query.trim());
                setExpanded(false);
                setQuery("");
              }}
            >
              Show all {matches.length} in the atlas <ArrowUpRight size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function loadInitialSave(db) {
  let raw;
  try {
    raw = localStorage.getItem(SAVE_KEY);
    return {
      save: raw
        ? validateSave(JSON.parse(raw), new Set(db.monsters.map((m) => m.id)))
        : emptySave(),
    };
  } catch {
    if (raw) {
      try {
        localStorage.setItem(SAVE_KEY + "-recovery-" + Date.now(), raw);
      } catch {
        return {
          save: emptySave(),
          blocked: true,
          warning:
            "Existing browser data could not be read or backed up. Automatic saving is disabled to protect it. Export new progress before closing.",
        };
      }
      return {
        save: emptySave(),
        warning:
          "Existing browser data was unreadable. The original was preserved under a recovery key in browser storage; a fresh collection is shown.",
      };
    }
    return {
      save: emptySave(),
      warning:
        "Browser storage could not be read. Use Backup to keep a copy of your progress.",
    };
  }
}
function App({ db, initial }) {
  const monsters = db.monsters;
  const byId = useMemo(
    () => Object.fromEntries(monsters.map((m) => [m.id, m])),
    [monsters],
  );
  const [notice, setNotice] = useState(initial.warning || "");
  const [save, setSave] = useState(initial.save);
  const [storageError, setStorageError] = useState("");
  useEffect(() => {
    if (initial.blocked) {
      setStorageError(initial.warning);
      return;
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
      setStorageError("");
    } catch {
      setStorageError(
        "Browser storage is unavailable. Export a backup before closing.",
      );
    }
  }, [save, initial]);
  const route = () => {
    try {
      const id = decodeURIComponent(location.hash.slice(1));
      return byId[id] ? id : null;
    } catch {
      return null;
    }
  };
  const [selected, setSelected] = useState(route);
  const [view, setView] = useState("atlas");
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("");
  const [rank, setRank] = useState("");
  const [method, setMethod] = useState("");
  const [sort, setSort] = useState("number");
  const [page, setPage] = useState(1);
  const importRef = useRef();
  useEffect(() => {
    const fn = () => {
      setSelected(route());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  const open = (id) => {
    location.hash = id;
    setSelected(id);
    window.scrollTo(0, 0);
  };
  const navigate = (v) => {
    history.pushState(null, "", location.pathname);
    setSelected(null);
    setView(v);
    setPage(1);
    setQuery("");
    setFamily("");
    setRank("");
    setMethod("");
    window.scrollTo(0, 0);
  };
  const updateCount = (id, delta) =>
    setSave((s) => ({
      ...s,
      owned: {
        ...s.owned,
        [id]: Math.max(0, Math.min(999, (s.owned[id] || 0) + delta)),
      },
      discovered: { ...s.discovered, [id]: s.discovered[id] || delta > 0 },
    }));
  const toggleWish = (id) =>
    setSave((s) => ({
      ...s,
      wishlist: { ...s.wishlist, [id]: !s.wishlist[id] },
    }));
  const ownedCount = Object.values(save.owned).filter((n) => n > 0).length;
  const readyIds = useMemo(
    () =>
      new Set(
        monsters
          .filter((m) => canMake(m, monsters, save.owned))
          .map((m) => m.id),
      ),
    [save.owned, monsters],
  );
  const filtered = useMemo(
    () =>
      searchMonsters(monsters, query)
        .filter(
          (m) =>
            (!family || m.family === family) &&
            (!rank || m.rank === rank) &&
            (!method ||
              (method === "scout"
                ? m.locations.length > 0
                : method === "egg"
                  ? m.eggs.length > 0
                  : method === "synth"
                    ? m.recipes.length > 0
                    : m.event)) &&
            (view === "collection"
              ? save.owned[m.id] > 0
              : view === "wishlist"
                ? save.wishlist[m.id]
                : view === "ready"
                  ? readyIds.has(m.id)
                  : true),
        )
        .sort((a, b) =>
          sort === "name"
            ? a.name.localeCompare(b.name)
            : sort === "rank"
              ? RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank) ||
                a.number - b.number
              : a.number - b.number,
        ),
    [
      monsters,
      query,
      family,
      rank,
      method,
      view,
      save.owned,
      save.wishlist,
      readyIds,
      sort,
    ],
  );
  useEffect(() => setPage(1), [query, family, rank, method, view, sort]);
  useEffect(
    () =>
      setPage((p) => Math.min(p, Math.max(1, Math.ceil(filtered.length / 30)))),
    [filtered.length],
  );
  const download = () => {
    const a = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(save, null, 2)], { type: "application/json" }),
    );
    a.href = url;
    a.download = "monster-atlas-backup.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const restore = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw Error("Backup is too large.");
      const next = validateSave(
        JSON.parse(await file.text()),
        new Set(Object.keys(byId)),
      );
      if (
        confirm(
          "Replace your collection, wishlist and map notes with this backup?",
        )
      ) {
        setSave(next);
        setNotice("Backup restored.");
      }
    } catch (err) {
      setNotice("Could not import: " + err.message);
    }
    e.target.value = "";
  };
  const ctx = {
    monsters,
    byId,
    save,
    setSave,
    open,
    updateCount,
    toggleWish,
    readyIds,
  };
  const navItems = [
    { id: "atlas", label: "Monster atlas", icon: BookOpen },
    {
      id: "collection",
      label: "My collection",
      icon: Backpack,
      count: ownedCount,
    },
    {
      id: "ready",
      label: "Ready to synthesize",
      icon: GitBranch,
      count: readyIds.size,
    },
    {
      id: "wishlist",
      label: "Wishlist",
      icon: Heart,
      count: Object.values(save.wishlist).filter(Boolean).length,
    },
  ];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          href="#"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            navigate("atlas");
          }}
        >
          <span className="brand-mark">
            <Sparkles size={24} />
          </span>
          <span>
            MONSTER<span className="brand-bottom">ATLAS</span>
          </span>
        </a>
        <div className="game-label">
          THE DARK PRINCE <span>PERSONAL EDITION</span>
        </div>
        <div className="nav-label">YOUR FIELD GUIDE</div>
        <nav>
          {navItems.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              className={"nav-item " + (view === id ? "active" : "")}
              onClick={() => navigate(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {count !== undefined && <small>{count}</small>}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <span className="small-caps">
            <Crown size={15} /> ALL DLC OWNED
          </span>
          <p>
            A little less searching.
            <br />A lot more synthesizing.
          </p>
          <button onClick={() => navigate("about")}>
            Data & DLC coverage <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="collection-progress">
          <div>
            <span>YOUR COLLECTION</span>
            <b>{Math.round((ownedCount / monsters.length) * 100)}%</b>
          </div>
          <div className="progress-track">
            <i style={{ width: `${(ownedCount / monsters.length) * 100}%` }} />
          </div>
          <small>
            {ownedCount} of {monsters.length} species owned
          </small>
        </div>
        <div className="sidebar-bottom">
          <span className="online-dot" /> PERSONAL WORKSPACE{" "}
          <span className="local-sub">
            Your adventure. Saved on this browser.
          </span>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <div className="breadcrumb">
            Field guide <ChevronRight size={13} />{" "}
            <b>
              {selected
                ? byId[selected].name
                : view === "about"
                  ? "Sources & coverage"
                  : navItems.find((n) => n.id === view)?.label}
            </b>
          </div>
          <GlobalSearch
            monsters={monsters}
            onSelect={open}
            onSeeAll={(term) => {
              navigate("atlas");
              setQuery(term);
            }}
          />
          <div className="top-actions">
            <button
              onClick={download}
              title="Export collection, wishlist and map notes"
            >
              <Download size={16} />
              <span>Backup</span>
            </button>
            <button
              onClick={() => importRef.current.click()}
              title="Import backup"
            >
              <Upload size={16} />
              <span>Restore</span>
            </button>
            <span className="local-pill">
              <span className="online-dot" /> Saved on this device
            </span>
            <input
              hidden
              ref={importRef}
              type="file"
              accept="application/json,.json"
              onChange={restore}
            />
          </div>
        </header>
        {(notice || storageError) && (
          <div className="notice" role="status">
            {storageError || notice}
            <button aria-label="Dismiss message" onClick={() => setNotice("")}>
              <X size={16} />
            </button>
          </div>
        )}
        <div className="main-content">
          {view === "about" && !selected ? (
            <About db={db} />
          ) : selected ? (
            <MonsterDetail
              key={selected}
              monster={byId[selected]}
              ctx={ctx}
              back={() => {
                history.pushState(null, "", location.pathname);
                setSelected(null);
              }}
            />
          ) : (
            <>
              <section className="hero">
                <div className="hero-copy">
                  <span className="eyebrow">
                    <span /> THE DARK PRINCE COMPANION
                  </span>
                  <h1>
                    {view === "atlas" ? (
                      <>
                        Every monster.
                        <br />
                        <em>A new possibility.</em>
                      </>
                    ) : view === "collection" ? (
                      <>
                        Your unlikely
                        <br />
                        <em>dream team.</em>
                      </>
                    ) : view === "ready" ? (
                      <>
                        Your next
                        <br />
                        <em>great synthesis.</em>
                      </>
                    ) : (
                      <>
                        A little ambition.
                        <br />
                        <em>A legendary team.</em>
                      </>
                    )}
                  </h1>
                  <p>
                    {view === "atlas"
                      ? "Find your next companion. Trace its lineage. Plan what comes next."
                      : view === "collection"
                        ? "Keep track of your paddock, one companion at a time."
                        : view === "ready"
                          ? "Recipe matches from the monsters you currently own."
                          : "The monsters you’re working towards, all in one place."}
                  </p>
                  <div className="hero-stats">
                    <div>
                      <b>{monsters.length}</b>
                      <span>MONSTERS</span>
                    </div>
                    <div>
                      <b>{db.metadata.recipeCount}</b>
                      <span>RECIPE RULES</span>
                    </div>
                    <div>
                      <b>{db.metadata.mapCount}</b>
                      <span>REGION MAPS</span>
                    </div>
                  </div>
                </div>
                <div className="hero-art">
                  <div className="orbit orbit-one" />
                  <div className="orbit orbit-two" />
                  <span className="art-star s1">✧</span>
                  <span className="art-star s2">✧</span>
                  <img
                    className="hero-slime"
                    src={assetUrl("/assets/Sprites/king-slime-thumb.png")}
                    alt="King Slime"
                  />
                  <img
                    className="hero-small"
                    src={assetUrl("/assets/Sprites/slime-thumb.png")}
                    alt="Slime"
                  />
                  <span className="art-tag">
                    <Sparkles size={13} /> Great things start small.
                  </span>
                </div>
              </section>
              <div className="section-heading">
                <div>
                  <span className="eyebrow">THE MONSTERPEDIA</span>
                  <h2>
                    {view === "atlas"
                      ? "Meet your next companion"
                      : view === "collection"
                        ? "In your paddock"
                        : view === "ready"
                          ? "Possible with your collection"
                          : "On your wishlist"}{" "}
                    <span>{filtered.length}</span>
                  </h2>
                </div>
                <span className="subtle desktop-only">
                  <LayoutGrid size={15} /> Click a card to explore
                </span>
              </div>
              {view === "ready" && (
                <p className="hint">
                  <Info size={15} /> Species matches only: both parents must be
                  level 10+ in-game. Grandparent lineage is not inferred from
                  ownership. Parents are consumed by synthesis.
                </p>
              )}
              <div className="filters">
                <label className="search">
                  <Search size={18} />
                  <input
                    aria-label="Search monsters"
                    placeholder="Search monsters, talents or a monster number…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button
                      onClick={() => setQuery("")}
                      aria-label="Clear search"
                    >
                      <X size={16} />
                    </button>
                  )}
                </label>
                <label className="filter-select">
                  <SlidersHorizontal size={15} />
                  <select
                    aria-label="Filter by family"
                    value={family}
                    onChange={(e) => setFamily(e.target.value)}
                  >
                    <option value="">All families</option>
                    {FAMILIES.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <select
                  aria-label="Filter by rank"
                  value={rank}
                  onChange={(e) => setRank(e.target.value)}
                >
                  <option value="">All ranks</option>
                  {RANKS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <select
                  aria-label="Filter acquisition"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  <option value="">Any acquisition</option>
                  <option value="scout">Wild scouting</option>
                  <option value="egg">Eggs listed</option>
                  <option value="synth">Synthesis</option>
                  <option value="event">Event entries</option>
                </select>
              </div>
              <div className="results-line">
                <span>
                  {filtered.length
                    ? `Showing ${Math.min((page - 1) * 30 + 1, filtered.length)}–${Math.min(page * 30, filtered.length)} of ${filtered.length} monsters`
                    : "No monsters found"}
                  {(family || rank || method) && (
                    <button
                      className="text-button"
                      onClick={() => {
                        setFamily("");
                        setRank("");
                        setMethod("");
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </span>
                <label>
                  Sort by{" "}
                  <select
                    aria-label="Sort monsters"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="number">Monster number</option>
                    <option value="name">Name A–Z</option>
                    <option value="rank">Highest rank</option>
                  </select>
                </label>
              </div>
              <div className="monster-grid">
                {filtered.slice((page - 1) * 30, page * 30).map((m) => (
                  <MonsterCard key={m.id} monster={m} ctx={ctx} />
                ))}
              </div>
              {!filtered.length && (
                <div className="empty">
                  <Search size={30} />
                  <h3>
                    {view === "collection"
                      ? "Your collection starts here"
                      : view === "ready"
                        ? "No matching recipes yet"
                        : "Nothing here just yet"}
                  </h3>
                  <p>
                    {view === "collection" || view === "ready"
                      ? "Open a monster and add the copies you own to your collection."
                      : "Try a different search or add monsters to your wishlist."}
                  </p>
                  <button className="primary" onClick={() => navigate("atlas")}>
                    Browse all monsters
                  </button>
                </div>
              )}
              {filtered.length > 30 && (
                <div className="pagination">
                  <button
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    ← Previous
                  </button>
                  <span>
                    Page {page} of {Math.ceil(filtered.length / 30)}
                  </span>
                  <button
                    disabled={page * 30 >= filtered.length}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
          <footer>
            <span>Made for the journey, not the endless tabs.</span>
            <button onClick={() => navigate("about")}>
              Community data · Sources & limitations <ArrowUpRight size={12} />
            </button>
          </footer>
        </div>
      </main>
    </div>
  );
}
function MonsterCard({ monster: m, ctx }) {
  const count = ctx.save.owned[m.id] || 0;
  return (
    <article
      className={"monster-card " + (count ? "is-owned" : "")}
      style={{ "--family-color": familyColor[m.family] }}
    >
      <div className="card-top">
        <span>#{String(m.number).padStart(3, "0")}</span>
        <button
          className={
            "icon-button wish " + (ctx.save.wishlist[m.id] ? "wished" : "")
          }
          aria-label={
            (ctx.save.wishlist[m.id] ? "Remove " : "Wishlist ") + m.name
          }
          onClick={() => ctx.toggleWish(m.id)}
        >
          <Heart
            size={16}
            fill={ctx.save.wishlist[m.id] ? "currentColor" : "none"}
          />
        </button>
      </div>
      <button className="card-main" onClick={() => ctx.open(m.id)}>
        <div className="portrait-stage">
          <div className="portrait-halo" />
          <Portrait monster={m} />
          {count > 0 && (
            <span className="owned-dot" title={`${count} owned`}>
              <Check size={12} />
            </span>
          )}
        </div>
        <h3>{m.name}</h3>
        <div className="card-family">
          <span className="family-dot" />
          {m.family}
          <Rank rank={m.rank} />
        </div>
      </button>
      <div className="card-bottom">
        <span>
          {m.locations.length ? (
            <>
              <MapPin size={12} /> Scoutable
            </>
          ) : m.event ? (
            <>
              <Crown size={12} /> Event entry
            </>
          ) : m.eggs.length ? (
            <>
              <Egg size={12} /> Eggs{m.recipes.length ? " + synthesis" : ""}
            </>
          ) : m.recipes.length ? (
            <>
              <GitBranch size={12} /> Synthesis listed
            </>
          ) : (
            <>Acquisition unlisted</>
          )}
        </span>
        <button onClick={() => ctx.open(m.id)} aria-label={"Explore " + m.name}>
          <ArrowUpRight size={16} />
        </button>
      </div>
    </article>
  );
}
function MiniMonster({ monster, ctx, small = false }) {
  if (!monster) return <span>Unknown monster</span>;
  return (
    <button
      className={"mini-monster " + (small ? "small" : "")}
      onClick={() => ctx.open(monster.id)}
    >
      <Portrait monster={monster} />
      <span>
        <b>{monster.name}</b>
        <small>
          {monster.family} · Rank {monster.rank}
        </small>
      </span>
      {ctx.save.owned[monster.id] > 0 && <Check className="green" size={14} />}
      <ChevronRight size={14} />
    </button>
  );
}
function MonsterDetail({ monster: m, ctx, back }) {
  const [tab, setTab] = useState("parents");
  const [recipeIndex, setRecipeIndex] = useState(0);
  const routes = useMemo(
    () => offspringFor(m, ctx.monsters),
    [m, ctx.monsters],
  );
  return (
    <>
      <button className="back-button" onClick={back}>
        <ArrowLeft size={15} /> Back to monsters
      </button>
      <section
        className="detail-hero"
        style={{ "--family-color": familyColor[m.family] }}
      >
        <div className="detail-portrait">
          <Portrait monster={m} />
        </div>
        <div className="detail-title">
          <span className="eyebrow">
            MONSTER #{String(m.number).padStart(3, "0")}{" "}
            <span className="dot-separator">·</span> {m.family.toUpperCase()}{" "}
            FAMILY
          </span>
          <h1>
            {m.name} <Rank rank={m.rank} />
          </h1>
          <div className="detail-tags">
            {m.locations.length > 0 && (
              <span>
                <MapPin size={13} /> Wild scouting
              </span>
            )}
            {m.recipes.length > 0 && (
              <span>
                <GitBranch size={13} /> {m.recipes.length} recipe
                {m.recipes.length === 1 ? "" : "s"}
              </span>
            )}
            {m.eggs.length > 0 && (
              <span>
                <Egg size={13} /> Egg pool listed
              </span>
            )}
            {m.event && <span>Expired event entry</span>}
          </div>
          <p className="subtle">
            Innate talents: {m.talents.join(" · ") || "Not listed"}
          </p>
        </div>
        <div className="detail-collection">
          <button
            className={"outline " + (ctx.save.wishlist[m.id] ? "wished" : "")}
            onClick={() => ctx.toggleWish(m.id)}
          >
            <Heart
              size={16}
              fill={ctx.save.wishlist[m.id] ? "currentColor" : "none"}
            />
            {ctx.save.wishlist[m.id] ? "On your wishlist" : "Add to wishlist"}
          </button>
          <div className="count-control">
            <button
              aria-label="Remove owned copy"
              disabled={!ctx.save.owned[m.id]}
              onClick={() => ctx.updateCount(m.id, -1)}
            >
              <Minus size={16} />
            </button>
            <span>
              <b>{ctx.save.owned[m.id] || 0}</b> owned
            </span>
            <button
              aria-label="Add owned copy"
              onClick={() => ctx.updateCount(m.id, 1)}
            >
              <Plus size={16} />
            </button>
          </div>
          <label className="discovered">
            <input
              type="checkbox"
              checked={!!ctx.save.discovered[m.id]}
              onChange={(e) =>
                ctx.setSave((s) => ({
                  ...s,
                  discovered: { ...s.discovered, [m.id]: e.target.checked },
                }))
              }
            />{" "}
            Previously obtained
          </label>
        </div>
      </section>
      <div className="detail-tabs" role="tablist">
        {[
          {
            id: "parents",
            label: "Parents & synthesis tree",
            icon: GitBranch,
            count: m.recipes.length,
          },
          {
            id: "offspring",
            label: "What it can become",
            icon: Sparkles,
            count: new Set(routes.map((r) => r.result.id)).size,
          },
          {
            id: "scouting",
            label: "Scouting & maps",
            icon: Map,
            count: m.locations.length,
          },
        ].map(({ id, label, icon: Icon, count }) => (
          <button
            role="tab"
            aria-selected={tab === id}
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            <Icon size={17} />
            {label}
            <small>{count}</small>
          </button>
        ))}
      </div>
      {tab === "parents" && (
        <div role="tabpanel">
          <div className="section-heading compact">
            <div>
              <span className="eyebrow">FOLLOW THE LINEAGE</span>
              <h2>A recipe for {m.name}</h2>
            </div>
            {m.recipes.length > 0 && (
              <select
                aria-label="Tree recipe"
                value={recipeIndex}
                onChange={(e) => setRecipeIndex(Number(e.target.value))}
              >
                {m.recipes.map((r, i) => (
                  <option key={r.id} value={i}>
                    Route {i + 1} · {prettyType[r.type]}
                  </option>
                ))}
              </select>
            )}
          </div>
          {m.recipes.length ? (
            <>
              <div className="tree-canvas">
                <div className="tree-canvas-label">
                  <GitBranch size={14} /> SYNTHESIS TREE{" "}
                  <span>Expand a parent to explore its ancestry</span>
                </div>
                <Branch
                  key={m.id + recipeIndex}
                  monster={m}
                  ctx={ctx}
                  forcedRecipe={recipeIndex}
                  depth={0}
                  path={[]}
                />
              </div>
              <p className="hint">
                <Info size={15} /> Family rules: at least one parent must meet
                the shown rank; the other can be any rank, unless “both ranks
                required” is noted. Parents must be level 10+.
              </p>
              <h3 className="recipe-heading">
                All recipe rules <span>{m.recipes.length}</span>
              </h3>
              <div className="recipes">
                {m.recipes.map((r, i) => (
                  <RecipeCard
                    key={r.id}
                    recipe={r}
                    index={i}
                    ctx={ctx}
                    active={i === recipeIndex}
                    showTree={() => setRecipeIndex(i)}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="empty">
              <Leaf size={30} />
              <h3>No first-acquisition recipe recorded</h3>
              <p>
                You can retain this species by synthesizing a copy you already
                own with another parent. For your first copy, check scouting,
                eggs and special acquisition notes.
              </p>
              <button className="outline" onClick={() => setTab("scouting")}>
                View acquisition methods
              </button>
            </div>
          )}
        </div>
      )}
      {tab === "offspring" && (
        <Offspring monster={m} routes={routes} ctx={ctx} />
      )}
      {tab === "scouting" && <Scouting monster={m} ctx={ctx} />}
      <div className="source-line">
        <Info size={13} /> Community records, not an exhaustive in-game
        simulator.{" "}
        <a
          target="_blank"
          rel="noreferrer"
          href={"https://dev.metalkid.info/DQM3/Monsterpedia/Details/" + m.id}
        >
          Cross-check this monster <ExternalLink size={12} />
        </a>
      </div>
    </>
  );
}
function FamilySlot({ slot, ctx, bothRanks }) {
  const candidates = ctx.monsters.filter((m) => m.family === slot.value);
  return (
    <details className="family-slot">
      <summary>
        <span
          className="family-symbol"
          style={{ color: familyColor[slot.value] }}
        >
          <Sparkles size={23} />
        </span>
        <b>{slot.value} family</b>
        <small>
          {slot.rank
            ? "Rank " + slot.rank + (bothRanks ? " required" : " on ≥1 parent")
            : "Any rank"}
        </small>
        <span className="text-button">
          Browse {candidates.length} members <ChevronDown size={12} />
        </span>
      </summary>
      <div className="family-members">
        {candidates.map((m) => (
          <MiniMonster small key={m.id} monster={m} ctx={ctx} />
        ))}
      </div>
    </details>
  );
}
function Branch({ monster: m, ctx, forcedRecipe, depth, path }) {
  const [expanded, setExpanded] = useState(depth === 0);
  const [chosen, setChosen] = useState(0);
  const idx = forcedRecipe ?? chosen;
  const cycle = path.includes(m.id);
  const r = m.recipes[idx];
  return (
    <div className="branch">
      <div className="tree-node">
        <Portrait monster={m} />
        <button onClick={() => ctx.open(m.id)}>
          <b>{m.name}</b>
          <small>
            {m.family} · Rank {m.rank}
          </small>
        </button>
        {ctx.save.owned[m.id] > 0 && <Check size={14} className="green" />}
        {depth > 0 && r && !cycle && depth < 5 && (
          <button
            className="expand-button"
            onClick={() => setExpanded(!expanded)}
            aria-label={(expanded ? "Collapse " : "Expand ") + m.name}
          >
            {expanded ? <Minus size={14} /> : <Plus size={14} />}
          </button>
        )}
      </div>
      {cycle && (
        <span className="tree-end">Cycle — open monster to explore</span>
      )}
      {depth >= 5 && (
        <span className="tree-end">Open monster to continue this branch</span>
      )}
      {expanded && r && !cycle && depth < 5 && (
        <>
          {forcedRecipe === undefined && m.recipes.length > 1 && (
            <select
              className="branch-select"
              aria-label={"Recipe for " + m.name}
              value={chosen}
              onChange={(e) => setChosen(Number(e.target.value))}
            >
              {m.recipes.map((x, i) => (
                <option value={i} key={x.id}>
                  Route {i + 1}: {prettyType[x.type]}
                </option>
              ))}
            </select>
          )}
          <div className="tree-connector" />
          <span className="tree-recipe-type">
            {prettyType[r.type]}
            {r.bothRanks ? " · both ranks required" : ""}
          </span>
          <div
            className={
              "branches " +
              (r.type === "grandparent" ? "grandparent-branches" : "")
            }
          >
            {r.type === "grandparent"
              ? [0, 2].map((start) => (
                  <div className="gp-pair" key={start}>
                    <span className="intermediate">
                      Intermediate parent · any species
                    </span>
                    <div className="branches">
                      {r.grandparents.slice(start, start + 2).map((id, i) => (
                        <Branch
                          key={id + i}
                          monster={ctx.byId[id]}
                          ctx={ctx}
                          depth={depth + 1}
                          path={[...path, m.id]}
                        />
                      ))}
                    </div>
                  </div>
                ))
              : r.parents.map((p, i) => (
                  <div className="branch-slot" key={i}>
                    {p.kind === "monster" ? (
                      <Branch
                        monster={ctx.byId[p.value]}
                        ctx={ctx}
                        depth={depth + 1}
                        path={[...path, m.id]}
                      />
                    ) : (
                      <FamilySlot slot={p} ctx={ctx} bothRanks={r.bothRanks} />
                    )}
                  </div>
                ))}
          </div>
          {r.type === "grandparent" && (
            <p className="tree-end">
              Synthesize each pair first, then combine their children. One
              pairing arrangement is shown.
            </p>
          )}
        </>
      )}
    </div>
  );
}
function RecipeCard({ recipe: r, index, ctx, active, showTree }) {
  const [showPairs, setShowPairs] = useState(false),
    [limit, setLimit] = useState(30),
    [onlyOwned, setOnlyOwned] = useState(false);
  const pairs = useMemo(
    () =>
      showPairs
        ? concretePairs(r, ctx.monsters, onlyOwned ? ctx.save.owned : null)
        : [],
    [showPairs, r, ctx.monsters, ctx.save.owned, onlyOwned],
  );
  const label = (p) =>
    p.kind === "monster"
      ? ctx.byId[p.value].name
      : `${p.value} family${p.rank ? " (" + p.rank + ")" : ""}`;
  return (
    <article className={"recipe-card " + (active ? "selected-recipe" : "")}>
      <div className="recipe-card-top">
        <span className="route-number">
          {String(index + 1).padStart(2, "0")}
        </span>
        <div>
          <b>{prettyType[r.type]}</b>
          <small>
            {r.type === "grandparent"
              ? "Ancestry requirement · 3 synthesis steps"
              : r.bothRanks
                ? "Both family parents must meet their specified ranks"
                : "Parents are interchangeable"}
          </small>
        </div>
        <button className="text-button" onClick={showTree}>
          View tree <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="recipe-formula">
        {(r.type === "grandparent"
          ? r.grandparents.map((id) => ({ kind: "monster", value: id }))
          : r.parents
        ).map((p, i) => (
          <React.Fragment key={i}>
            {i > 0 && (
              <span className="formula-plus">
                {r.type === "grandparent" && i === 2 ? "→ + ←" : "+"}
              </span>
            )}
            {p.kind === "monster" ? (
              <MiniMonster monster={ctx.byId[p.value]} ctx={ctx} />
            ) : (
              <span className="family-chip">
                <Sparkles size={17} />
                {label(p)}
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
      {r.type === "grandparent" ? (
        <p className="hint">
          Own the four grandparents, synthesize them into two parents, then
          combine those parents. Ownership alone does not verify lineage.
        </p>
      ) : (
        <>
          <button
            className="text-button pair-toggle"
            onClick={() => setShowPairs(!showPairs)}
          >
            {showPairs ? "Hide" : "Show all concrete"} combinations{" "}
            <ChevronDown size={14} />
          </button>
          {showPairs && (
            <div className="concrete-pairs">
              <div className="results-line">
                <b>{pairs.length} possible pairings</b>
                <label>
                  <input
                    type="checkbox"
                    checked={onlyOwned}
                    onChange={(e) => {
                      setOnlyOwned(e.target.checked);
                      setLimit(30);
                    }}
                  />{" "}
                  Only my owned copies
                </label>
              </div>
              {pairs.slice(0, limit).map(([a, b]) => (
                <div className="pair-row" key={[a.id, b.id].sort().join("|")}>
                  <MiniMonster small monster={a} ctx={ctx} />
                  <Plus size={13} />
                  <MiniMonster small monster={b} ctx={ctx} />
                </div>
              ))}
              {!pairs.length && (
                <p className="subtle">
                  No pairings match your current collection. Duplicate parents
                  require two copies.
                </p>
              )}
              {pairs.length > limit && (
                <button
                  className="outline"
                  onClick={() => setLimit((l) => l + 60)}
                >
                  Show 60 more ({pairs.length - limit} remaining)
                </button>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}
function Offspring({ monster, routes, ctx }) {
  const [query, setQuery] = useState(""),
    [onlyOwned, setOnlyOwned] = useState(false),
    [limit, setLimit] = useState(30);
  const partnerOwned = (p) =>
    (ctx.save.owned[p.id] || 0) > (p.id === monster.id ? 1 : 0);
  const visible = routes.filter(
    (r) =>
      r.result.name.toLowerCase().includes(query.toLowerCase()) &&
      (!onlyOwned || (!r.grandparent && r.partners.some(partnerOwned))),
  );
  return (
    <div>
      <div className="section-heading compact">
        <div>
          <span className="eyebrow">LOOK A LITTLE FURTHER</span>
          <h2>What {monster.name} can become</h2>
        </div>
      </div>
      <p className="hint">
        Direct parent routes and grandparent contributions are shown separately.
        Use the pair calculator to include ordinary parent-species inheritance
        choices.
      </p>
      <PairCalculator monster={monster} ctx={ctx} />
      <div className="filters">
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search offspring"
            placeholder="Find an offspring…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(30);
            }}
          />
        </label>
        <label className="checkbox-filter">
          <input
            type="checkbox"
            checked={onlyOwned}
            onChange={(e) => {
              setOnlyOwned(e.target.checked);
              setLimit(30);
            }}
          />{" "}
          I own the other parent
        </label>
      </div>
      <div className="offspring-list">
        {visible
          .slice(0, limit)
          .map(({ result, recipe, partners, grandparent }) => (
            <article className="offspring-card" key={result.id + recipe.id}>
              <div className="offspring-result">
                <span className="eyebrow">
                  {grandparent ? "AS A GRANDPARENT" : "POSSIBLE OFFSPRING"}
                </span>
                <MiniMonster monster={result} ctx={ctx} />
                <span className="badge">{prettyType[recipe.type]}</span>
              </div>
              <div className="offspring-partners">
                {grandparent ? (
                  <>
                    <b>Also requires these grandparents</b>
                    <div className="partner-chips">
                      {(() => {
                        const gps = [...recipe.grandparents];
                        gps.splice(gps.indexOf(monster.id), 1);
                        return gps.map((id, i) => (
                          <MiniMonster
                            small
                            key={id + i}
                            monster={ctx.byId[id]}
                            ctx={ctx}
                          />
                        ));
                      })()}
                    </div>
                    <small>
                      Two intermediate parents must carry this ancestry.
                    </small>
                  </>
                ) : (
                  <>
                    <b>
                      Combine with{" "}
                      {partners.length === 1
                        ? "this parent"
                        : `one of ${partners.length} partners`}
                    </b>
                    <PartnerList
                      partners={
                        onlyOwned ? partners.filter(partnerOwned) : partners
                      }
                      ctx={ctx}
                    />
                  </>
                )}
              </div>
            </article>
          ))}
      </div>
      {!visible.length && (
        <div className="empty">
          <GitBranch size={28} />
          <h3>No matching offspring routes</h3>
          <p>
            Try removing the partner filter or searching for a different name.
          </p>
        </div>
      )}
      {visible.length > limit && (
        <button className="outline" onClick={() => setLimit((l) => l + 30)}>
          Show more routes ({visible.length - limit} remaining)
        </button>
      )}
    </div>
  );
}
function PairCalculator({ monster, ctx }) {
  const [partnerId, setPartnerId] = useState("");
  const partner = ctx.byId[partnerId];
  const results = partner ? pairOutcomes(monster, partner, ctx.monsters) : [];
  return (
    <section className="pair-calculator">
      <div>
        <span className="eyebrow">TRY A PAIR</span>
        <h3>What happens if I combine…</h3>
        <label className="pair-select">
          <span>{monster.name} +</span>
          <select
            aria-label="Choose synthesis partner"
            value={partnerId}
            onChange={(e) => setPartnerId(e.target.value)}
          >
            <option value="">Choose another parent</option>
            {[...ctx.monsters]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.rank}
                  {ctx.save.owned[m.id] ? " · owned" : ""}
                </option>
              ))}
          </select>
        </label>
      </div>
      {partner && (
        <div className="calculator-results">
          <b>{results.length} species choices</b>
          <div className="partner-chips">
            {results.map((m) => (
              <MiniMonster key={m.id} monster={m} ctx={ctx} />
            ))}
          </div>
          <p>
            Includes retaining either parent’s species. Both parents must be
            level 10+. Four-grandparent outcomes require verified ancestry and
            are not inferred here.
            {monster.id === partner.id
              ? " You need two copies of this species."
              : ""}
          </p>
        </div>
      )}
    </section>
  );
}
function PartnerList({ partners, ctx }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <div className="partner-chips">
        {partners.slice(0, expanded ? partners.length : 4).map((m) => (
          <MiniMonster small key={m.id} monster={m} ctx={ctx} />
        ))}
      </div>
      {partners.length > 4 && (
        <button className="text-button" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show fewer" : `Show all ${partners.length} partners`}{" "}
          <ChevronDown size={13} />
        </button>
      )}
    </>
  );
}
function Scouting({ monster: m, ctx }) {
  return (
    <>
      <div className="section-heading compact">
        <div>
          <span className="eyebrow">OUT IN THE WORLD</span>
          <h2>Where to find {m.name}</h2>
        </div>
        <span className="badge">Base game + DLC notes</span>
      </div>
      <div className="acquisition-grid">
        <div className="info-card">
          <MapPin size={20} />
          <h3>Wild scouting</h3>
          <p>
            {m.locations.length
              ? `${m.locations.length} region${m.locations.length === 1 ? "" : "s"} recorded. Check the season and weather below.`
              : "No wild scouting record in this dataset. This does not establish synthesis-only availability."}
          </p>
        </div>
        <div className="info-card">
          <Egg size={20} />
          <h3>Eggs & special sources</h3>
          <p>
            {m.event
              ? "Expired real-world event entry. Egg-pool data for this species may be outdated; current availability is unverified."
              : m.eggs.length
                ? m.eggs.join(" · ") +
                  " eggs listed. Region-specific odds are not imported."
                : "No egg record imported."}{" "}
            {m.notes || ""}
          </p>
        </div>
        <div className="info-card dlc-card">
          <Crown size={20} />
          <h3>
            The Mole Hole <span>DLC</span>
          </h3>
          <p>
            {ctx.save.discovered[m.id]
              ? "Marked previously obtained: check the relevant floor for repeat scouting. Individual eligibility is not verified here."
              : "The Mole Hole lets you re-scout previously befriended species; it is not a first-acquisition shortcut. Mark this monster obtained after you get it."}
          </p>
          <small>
            DLC reward tables and exceptions are not yet fully catalogued.
          </small>
        </div>
      </div>
      {m.locations.length > 0 && (
        <p className="hint">
          <Info size={15} /> These are regional reference maps, not verified
          spawn pins. Add your own scouting notes by clicking a map; personal
          pins are included in backups.
        </p>
      )}
      {m.locations.map((loc) => (
        <LocationCard key={loc.id} location={loc} monster={m} ctx={ctx} />
      ))}
    </>
  );
}
function LocationCard({ location: loc, monster, ctx }) {
  const key = monster.id + "|" + loc.id;
  const pins = ctx.save.pins[key] || [];
  const [adding, setAdding] = useState(false),
    [label, setLabel] = useState("Spotted here");
  const addPin = (e) => {
    if (!adding || pins.length >= 100) return;
    const box = e.currentTarget.getBoundingClientRect();
    const pin = {
      x: (100 * (e.clientX - box.left)) / box.width,
      y: (100 * (e.clientY - box.top)) / box.height,
      label: label.trim() || "Spotted here",
    };
    ctx.setSave((s) => ({
      ...s,
      pins: { ...s.pins, [key]: [...(s.pins[key] || []), pin] },
    }));
    setAdding(false);
  };
  const conditions = [
    ...new Set(
      loc.conditions.map(
        (c) => c.season + " · " + c.weather + (c.boss ? " · Roaming boss" : ""),
      ),
    ),
  ];
  return (
    <article className="location-card">
      <div className="location-header">
        <span className="location-icon">
          <MapPin size={20} />
        </span>
        <div>
          <h3>{loc.name}</h3>
          <small>Recorded scouting region</small>
        </div>
        {loc.map && (
          <a
            className="text-button"
            href={assetUrl(loc.map)}
            target="_blank"
            rel="noreferrer"
          >
            Open full map <ArrowUpRight size={14} />
          </a>
        )}
      </div>
      <div className="conditions">
        {conditions.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      {loc.map ? (
        <>
          <div
            className={"map-image " + (adding ? "adding-pin" : "")}
            onClick={addPin}
          >
            <img
              src={assetUrl(loc.map)}
              alt={"Regional reference map of " + loc.name}
              loading="lazy"
            />
            {pins.map((p, i) => (
              <span
                key={i}
                className="map-pin"
                style={{ left: p.x + "%", top: p.y + "%" }}
                title={p.label}
              >
                {i + 1}
              </span>
            ))}
            <span className="map-watermark">
              REGIONAL REFERENCE · PERSONAL PINS ONLY
            </span>
          </div>
          <div className="map-toolbar">
            <button
              className={adding ? "primary" : "outline"}
              onClick={() => setAdding(!adding)}
            >
              <Plus size={14} />
              {adding ? "Cancel pin" : "Add personal pin"}
            </button>
            {adding && (
              <>
                <input
                  aria-label="Pin label"
                  maxLength={150}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                />
                <small>Click the map to place your note.</small>
              </>
            )}
          </div>
          {pins.length > 0 && (
            <ol className="pin-list">
              {pins.map((p, i) => (
                <li key={i}>
                  <span>
                    {i + 1}. {p.label}
                  </span>
                  <button
                    aria-label={"Delete pin " + (i + 1)}
                    onClick={() =>
                      ctx.setSave((s) => ({
                        ...s,
                        pins: {
                          ...s.pins,
                          [key]: (s.pins[key] || []).filter((_, j) => j !== i),
                        },
                      }))
                    }
                  >
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      ) : (
        <div className="map-unavailable">
          <Map size={24} />
          <p>
            No map image available for this area. Location and conditions are
            still listed above.
          </p>
        </div>
      )}
    </article>
  );
}
function About({ db }) {
  return (
    <div className="about">
      <span className="eyebrow">A FIELD GUIDE YOU CAN TRUST</span>
      <h1>Sources & coverage</h1>
      <p>
        This is a personal, local-first companion—not an official game database.
        Missing information is kept visible rather than invented.
      </p>
      <section>
        <h2>What’s in the database</h2>
        <p>
          <b>
            {db.monsters.length} monsters · {db.metadata.recipeCount} recipe
            rules · {db.metadata.mapCount} regional maps.
          </b>{" "}
          All imported specific, family/rank and four-grandparent rules are
          available, including expansion into concrete two-parent pairings.
        </p>
        <p>
          Source:{" "}
          <a href={db.metadata.source} target="_blank" rel="noreferrer">
            MetalKid / DQM3_Database
          </a>
          . Imported {new Date(db.metadata.imported).toLocaleDateString()}.
          Snapshot <code>{db.metadata.commit.slice(0, 12)}</code>.{" "}
          <a
            href={assetUrl("/licenses/MetalKid-MIT.txt")}
            target="_blank"
            rel="noreferrer"
          >
            MIT license notice
          </a>
          .
        </p>
        <p>
          Family/rank semantics and parent-species inheritance are cross-checked
          against{" "}
          <a
            href="https://dev.metalkid.info/DQM3/Monsterpedia/Details/shell-slime"
            target="_blank"
            rel="noreferrer"
          >
            MetalKid’s Monsterpedia
          </a>
          : one parent must meet the specified rank, unless the source
          explicitly requires both. The importer preserves that exception.
        </p>
        <p>
          Game8 is your original reference, but its automated-access challenge
          prevented import. This snapshot has not been independently verified
          against every Game8 entry. Game names and artwork belong to their
          respective rights holders.
        </p>
      </section>
      <section>
        <h2>DLC & acquisition coverage</h2>
        <p>
          All three DLC packs are acknowledged: <b>The Mole Hole</b> (repeat
          scouting), <b>Coach Joe’s Dungeon Gym</b> and <b>Treasure Trunks</b>.
          Complete Gym reward tables, DLC maps and per-monster Mole Hole
          eligibility are not imported yet. The app does not claim these gaps
          are complete.
        </p>
        <p>
          Wild scouting, eggs and expired event entries are distinguished. “No
          scouting record” is not treated as “synthesis-only.” Regional maps do
          not include verified monster spawn coordinates. You can add your own
          annotated scouting pins.
        </p>
      </section>
      <section>
        <h2>What “ready” means</h2>
        <p>
          A two-parent recipe matches your owned species and copy counts. Both
          parents must be level 10+ in-game. The app does not track level, size,
          sex or actual pedigree. Four-grandparent recipes are not marked ready
          based solely on owning their ingredients. The pair calculator includes
          retaining either parent’s species. The ready list focuses on imported
          recipe rules rather than these ordinary inheritance options.
        </p>
        <p>
          The tree is browsable, not a shortest-path solver. Cycle detection and
          a five-level expansion limit prevent endless branches; open a monster
          to continue exploring.
        </p>
      </section>
      <section>
        <h2>Your data stays here</h2>
        <p>
          Collection counts, previously obtained species, wishlists and personal
          map pins are stored only in this browser for this site. Back up
          regularly using the header buttons. Your phone, computer and localhost
          each have separate storage; use Backup and Restore to transfer
          progress. There is no automatic sync, account or analytics. On GitHub
          Pages, site files are downloaded from GitHub; your personal collection
          is not uploaded.
        </p>
        <p>
          To update the community snapshot, run{" "}
          <code>npm run data:refresh</code>. Imported JSON and assets live
          locally; this requires internet access only during refresh.
        </p>
      </section>
    </div>
  );
}

fetch(assetUrl("/database.json"))
  .then((r) => {
    if (!r.ok) throw Error("Database not found");
    return r.json();
  })
  .then((db) =>
    createRoot(document.getElementById("root")).render(
      <App db={db} initial={loadInitialSave(db)} />,
    ),
  )
  .catch((err) =>
    createRoot(document.getElementById("root")).render(
      <div className="boot-error">
        <h1>Could not load the monster atlas</h1>
        <p>
          {err.message}. Run <code>npm run data:refresh</code> and reload.
        </p>
      </div>,
    ),
  );
