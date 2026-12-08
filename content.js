// PdubFantasy Custom UI
//  - Inside a league (/fantasy/leagues/<id>...): the site's league nav (.lnav-stack) is hidden and
//    replaced with a 4-slot bar: Team, Matchup, plus two slots reserved for later.
//  - Entering a league lands on the Team page.
// The site is a client-rendered SPA, so everything is rebuilt/checked on DOM changes.
document.documentElement.classList.add("pf-custom");
// The trade page is shown in a same-origin frame on the Transactions page; inside it we only theme (CSS), nothing else.
const IS_FRAME = window !== window.top;
if (IS_FRAME) document.documentElement.classList.add("pf-frame");

const LEAGUE_RE = /^\/fantasy\/leagues\/(\d+)(?:\/|$)/;

// ---- Page definitions (edit here to add the other two pages later) ----
const PAGES = [
  {
    key: "team",
    label: "Team",
    icon: "fa-clipboard-list",
    // Team page = the site's roster page for your team; its URL needs your team id,
    // which we read from the site's own (hidden) "myteam" tab.
    find: () => document.querySelector('a.league-tab[data-tab-key="myteam"]'),
    path: (lid, teamHref) => teamHref,
    isActive: (p, h) => /\/\d+\/\d+\/(roster|lineup)\/?$/.test(p) && h !== TX_HASH,
  },
  {
    key: "matchup",
    label: "Matchup",
    icon: "fa-hockey-puck",
    find: () => document.querySelector('a.league-tab[data-tab-key="matchup"]'),
    path: (lid) => `/fantasy/leagues/${lid}/matchup`,
    isActive: (p) => /\/matchup\/?$/.test(p),
  },
  {
    // Transactions = the site's roster page in "transactions mode" (URL hash #tx): the lineup is hidden,
    // the site's own Free Agents card is shown, and the site's own trade page sits beside it.
    key: "tx",
    label: "Transactions",
    icon: "fa-exchange-alt",
    hash: true,
    path: (lid, teamHref) => teamHref,
    isActive: (p, h) => /\/\d+\/\d+\/(roster|lineup)\/?$/.test(p) && h === TX_HASH,
  },
  {
    // League = the site's league overview (standings, this week's lineups/matchups, schedule, activity)
    // plus a sub-menu to the site's other league-wide pages (see LEAGUE_LINKS).
    key: "league",
    label: "League",
    icon: "fa-trophy",
    path: (lid) => `/fantasy/leagues/${lid}`,
    isActive: (p) => LEAGUE_PAGE_RE.test(p),
  },
];
const LEAGUE_PAGE_RE = /^\/fantasy\/leagues\/\d+(\/(schedule|stats|leaderboard|players|scoring-rules|league-settings))?\/?$/;
// Sub-menu of the League page: [label, icon, path from the league root ("" = overview; {team} = your team id)]
const LEAGUE_LINKS = [
  ["Overview", "fa-flag-checkered", ""],
  ["Rosters", "fa-users", "/{team}/roster"],
  ["Schedule", "fa-calendar-alt", "/schedule"],
  ["Stats", "fa-chart-bar", "/stats"],
  ["Leaderboard", "fa-medal", "/leaderboard"],
  ["Players", "fa-user-friends", "/players"],
  ["Scoring Rules", "fa-list-ol", "/scoring-rules"],
  ["Settings", "fa-cog", "/league-settings"],
];
const TX_HASH = "#tx";
const onRosterPath = (p = location.pathname) => /\/\d+\/\d+\/(roster|lineup)\/?$/.test(p);
const inTxMode = () => onRosterPath() && location.hash === TX_HASH;

// Storage can throw (blocked, full, private mode); never let that break the page.
function safeStore(store, op, key, val) {
  try { return op === "get" ? store.getItem(key) : store.setItem(key, val); } catch { return null; }
}

function leagueId() {
  const m = location.pathname.match(LEAGUE_RE);
  return m ? m[1] : null;
}

// SPA navigation: click the site's own link when we have it, else push state for the router.
function go(path, origEl) {
  if (origEl) { origEl.click(); return; }
  history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

// Remember your team page per league so the bar works even before the site's tabs render.
function teamHref(lid) {
  const a = document.querySelector('a.league-tab[data-tab-key="myteam"]');
  const key = "pf-team-" + lid;
  const ok = (h) => typeof h === "string" && /^\/fantasy\/leagues\/\d+\/\d+\/(roster|lineup)\/?$/.test(h); // only our own route shape
  if (a && ok(a.getAttribute("href"))) { safeStore(localStorage, "set", key, a.getAttribute("href")); return a.getAttribute("href"); }
  const saved = safeStore(localStorage, "get", key);
  return ok(saved) ? saved : null;
}

// ---------------- League bar ----------------
function renderLeagueBar() {
  const lid = leagueId();
  const existing = document.getElementById("pf-bar");
  const lnav = document.querySelector(".lnav-stack");

  if (!lid) {
    if (existing) existing.remove();
    document.documentElement.classList.remove("pf-in-league");
    return;
  }
  document.documentElement.classList.add("pf-in-league");
  if (lnav) lnav.classList.add("pf-hide-lnav");

  const team = teamHref(lid);
  const state = PAGES.map((pg) => {
    if (pg.placeholder) return pg.label + "x";
    const href = pg.key === "team" ? team : pg.path(lid, team);
    return pg.key + (href || "none") + pg.isActive(location.pathname, location.hash);
  }).join("|");

  if (existing && existing.dataset.state === state) return;

  const bar = existing || document.createElement("div");
  bar.id = "pf-bar";
  bar.dataset.state = state;
  bar.textContent = "";

  for (const pg of PAGES) {
    const btn = document.createElement("a");
    btn.className = "pf-tab";
    if (pg.placeholder) {
      btn.classList.add("pf-tab-disabled");
      btn.textContent = pg.label;
      btn.title = "Coming soon";
    } else {
      const href = pg.key === "team" ? team : pg.path(lid, team);
      const icon = document.createElement("i");
      icon.className = "fas " + pg.icon;
      btn.append(icon, document.createTextNode(" " + pg.label));
      if (!href) {
        btn.classList.add("pf-tab-disabled");
        btn.title = "Not available for this league";
      } else {
        btn.href = href;
        if (pg.isActive(location.pathname, location.hash)) btn.classList.add("active");
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          if (pg.hash) {
            // Transactions: same route as Team, with #tx
            if (onRosterPath()) { location.hash = TX_HASH; return; }
            history.pushState({}, "", href + TX_HASH);
            window.dispatchEvent(new PopStateEvent("popstate"));
            tick();
          } else if (pg.key === "team" && onRosterPath() && location.hash) {
            history.pushState({}, "", location.pathname + location.search);
            tick();
          } else {
            go(href, pg.find && pg.find());
          }
        });
      }
    }
    bar.appendChild(btn);
  }

  if (!existing) {
    // Sit right under the site's top navbar, in normal flow of the page.
    const anchor = lnav || document.querySelector(".pwhl-navbar") || document.body.firstChild;
    if (lnav && lnav.parentNode) lnav.parentNode.insertBefore(bar, lnav);
    else if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor.nextSibling);
    else document.body.prepend(bar);
  }
}

// ---------------- League page sub-menu ----------------
function renderLeagueSub() {
  const lid = leagueId();
  let sub = document.getElementById("pf-sub");
  const bar = document.getElementById("pf-bar");
  const on = lid && LEAGUE_PAGE_RE.test(location.pathname);
  document.documentElement.classList.toggle("pf-page-league", !!on);
  if (!on || !bar) { if (sub) sub.remove(); return; }

  const team = myTeamId(lid);
  const base = `/fantasy/leagues/${lid}`;
  const here = location.pathname.replace(/\/+$/, "");
  const sig = lid + "|" + team + "|" + here;
  if (sub && sub.dataset.sig === sig) { if (sub.previousElementSibling !== bar) bar.insertAdjacentElement("afterend", sub); return; }
  if (!sub) { sub = document.createElement("div"); sub.id = "pf-sub"; }
  sub.dataset.sig = sig;
  sub.textContent = "";
  for (const [label, icon, rel] of LEAGUE_LINKS) {
    if (rel.includes("{team}") && !team) continue;
    const path = base + rel.replace("{team}", team);
    const a = document.createElement("a");
    a.className = "pf-subtab" + (here === path ? " active" : "");
    a.href = path;
    const i = document.createElement("i"); i.className = "fas " + icon;
    a.append(i, document.createTextNode(" " + label));
    a.addEventListener("click", (e) => { e.preventDefault(); go(path); });
    sub.appendChild(a);
  }
  bar.insertAdjacentElement("afterend", sub);
}

// ---------------- Land on Team page when entering a league ----------------
let curPath = null, prevPath = null, landingPending = false;

function trackPath() {
  if (location.pathname !== curPath) {
    prevPath = curPath;
    curPath = location.pathname;
    const lid = leagueId();
    const overview = lid && curPath.replace(/\/+$/, "") === `/fantasy/leagues/${lid}`;
    const prevInSameLeague = prevPath && (prevPath.match(LEAGUE_RE) || [])[1] === lid;
    landingPending = !!(overview && !prevInSameLeague);
  }
  if (landingPending) {
    const lid = leagueId();
    const a = document.querySelector('a.league-tab[data-tab-key="myteam"]');
    if (lid && a) { landingPending = false; a.click(); }
  }
}

// ---------------- Team page: season stats next to each rostered player ----------------
// Uses the same endpoint the site's own player page uses (GET /players/<id>/gamelog), requested
// from the page's origin so it carries your normal session. Nothing is sent anywhere else.
const API = "https://api.pdubfantasy.com/api/v1";
const STATS_TTL = 5 * 60 * 1000;
const statsPromises = new Map(); // playerId -> Promise<{total, gp, avg} | null>
const statsCache = new Map();    // playerId -> {total, gp, avg} | null (resolved)

function summarize(games) {
  const all = games || [];
  // The player's current team = the side of their most recent game that is not the opponent.
  let team = null;
  if (all.length) {
    const g = all.reduce((a, b) => (b.date > a.date ? b : a));
    team = g.opponent === g.home_team ? g.away_team : g.home_team;
  }
  const regular = all.filter((g) => !/preseason/i.test(g.season || ""));
  if (!regular.length) return { total: 0, gp: 0, avg: null, sd: null, team };
  // current season = season of the most recent regular-season game
  const latest = regular.reduce((a, b) => (b.date > a.date ? b : a));
  const cur = regular.filter((g) => g.season === latest.season);
  const pts = cur.map((g) => Number(g.fantasy_points) || 0);
  const total = pts.reduce((s, v) => s + v, 0);
  const avg = cur.length ? total / cur.length : null;
  // sample standard deviation of points per game (how swingy the player is); needs 2+ games
  const sd = cur.length >= 2 ? Math.sqrt(pts.reduce((s, v) => s + (v - avg) ** 2, 0) / (cur.length - 1)) : null;
  return { total, gp: cur.length, avg, sd, team };
}

// Limit simultaneous requests: a full matchup page (active + bench, both teams) is ~40 players, and a burst
// can get throttled by the API (a throttled reply carries no CORS headers, which shows up as "Failed to fetch").
let netActive = 0;
const netQueue = [];
function throttled(fn) {
  return new Promise((resolve, reject) => {
    const run = () => {
      netActive++;
      fn().then(resolve, reject).finally(() => { netActive--; const next = netQueue.shift(); if (next) next(); });
    };
    if (netActive < 4) run(); else netQueue.push(run);
  });
}

async function fetchGamelog(id) {
  return throttled(() => fetchGamelogNow(id));
}

async function fetchGamelogNow(id) {
  const tryFetch = async (qs) => {
    const r = await fetch(`${API}/players/${encodeURIComponent(id)}/gamelog${qs}`, {
      credentials: "include",
      headers: { "X-PDub-Client": "web" }, // same header the site's own client sends
    });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  };
  let data;
  try { data = await tryFetch("?scoring=me"); } catch { data = await tryFetch(""); }
  return summarize(data && data.games);
}

// Anything read back from storage is untrusted (the site's own scripts share that storage), so it is
// shape-checked before use. Only numbers and a short team code are accepted.
const numOrNull = (x) => x === null || (typeof x === "number" && Number.isFinite(x));
function validStats(v) {
  return !!v && typeof v === "object"
    && typeof v.total === "number" && Number.isFinite(v.total)
    && Number.isInteger(v.gp) && v.gp >= 0
    && numOrNull(v.avg) && numOrNull(v.sd)
    && (v.team === null || (typeof v.team === "string" && /^[A-Za-z]{1,5}$/.test(v.team)));
}

function loadStats(id) {
  if (!/^\d{1,12}$/.test(String(id))) return Promise.resolve(null); // ids are numeric; anything else is never requested
  if (statsPromises.has(id)) return statsPromises.get(id);
  const cached = safeStore(sessionStorage, "get", "pf-stats-" + id);
  if (cached) {
    try {
      const { t, v } = JSON.parse(cached);
      if (Date.now() - t < STATS_TTL && validStats(v)) { statsCache.set(id, v); const p = Promise.resolve(v); statsPromises.set(id, p); return p; }
    } catch {}
  }
  const p = fetchGamelog(id)
    .then((v) => { if (!validStats(v)) throw new Error("bad stats"); statsCache.set(id, v); safeStore(sessionStorage, "set", "pf-stats-" + id, JSON.stringify({ t: Date.now(), v })); return v; })
    .catch(() => {
      // Remember the failure (negative cache) so renders don't re-request it in a loop; retry once a minute.
      statsCache.set(id, null);
      setTimeout(() => {
        if (statsCache.get(id) === null) { statsCache.delete(id); statsPromises.delete(id); }
      }, 60 * 1000);
      return null;
    });
  statsPromises.set(id, p);
  return p;
}

// Ask for a player's stats and re-render when they arrive. At most one waiter per player at a time,
// so repeated renders can't pile up requests or callbacks.
const statsWatching = new Set();
function watchStats(id, onDone) {
  if (statsCache.has(id) || statsWatching.has(id)) return;
  statsWatching.add(id);
  loadStats(id).finally(() => {
    statsWatching.delete(id);
    try { onDone(); } catch (e) { console.warn("[PdubUI] render after stats failed:", e); }
  });
}

function fmt(v) {
  if (!v) return null;
  return {
    total: v.total.toFixed(1),
    avg: v.avg == null ? "—" : v.avg.toFixed(2),
    gp: v.gp,
  };
}

function paintStats(row, id) {
  const cell = row.querySelector('[data-testid="lineup-player-name-cell"]');
  if (!cell) return;
  // Exactly one chip per row: keep the first, drop any strays (re-renders / other layouts).
  const chips = row.querySelectorAll(".pf-stats");
  for (let i = 1; i < chips.length; i++) chips[i].remove();
  let chip = chips[0];
  const f = fmt(statsCache.get(id));
  if (!f) {
    const text = statsCache.has(id) ? "—" : "…"; // "—" = lookup failed, "…" = still loading
    if (!chip) { chip = document.createElement("span"); cell.appendChild(chip); }
    chip.className = "pf-stats pf-stats-loading";
    if (chip.textContent !== text) { delete chip.dataset.v; chip.textContent = text; }
    return;
  }
  const key = `${f.total}|${f.avg}|${f.gp}`;
  if (!chip) { chip = document.createElement("span"); cell.appendChild(chip); }
  chip.className = "pf-stats";
  if (chip.dataset.v !== key) {
    chip.dataset.v = key;
    // built from text nodes only (no HTML parsing)
    const b1 = document.createElement("b"); b1.textContent = f.total;
    const b2 = document.createElement("b"); b2.textContent = f.avg;
    chip.replaceChildren(b1, document.createTextNode(" pts · "), b2, document.createTextNode(` avg · ${f.gp} GP`));
  }
}

// Team page: with the Free Agents column gone, center the whole lineup block (plan-ahead strip + roster).
// Finds the container shared by the lineup and the Free Agents card, hides the Free Agents column, centers the rest.
function centerTeam(on) {
  if (!on) {
    document.querySelectorAll(".pf-team-center").forEach((n) => n.classList.remove("pf-team-center"));
    document.querySelectorAll(".pf-team-hide").forEach((n) => n.classList.remove("pf-team-hide"));
    return;
  }
  const fa = document.querySelector('[data-testid="player-list-card"]');
  const slot = document.querySelector("[data-slot-key]");
  if (!fa || !slot) return;
  let c = fa.parentElement;
  while (c && !c.contains(slot)) c = c.parentElement;
  if (!c || c === document.body) return;
  c.classList.add("pf-team-center");
  for (const kid of c.children) {
    if (kid.contains(fa) && !kid.contains(slot)) kid.classList.add("pf-team-hide"); // empty Free Agents column
  }
}

function renderTeamStats() {
  const onTeam = onRosterPath() && !inTxMode();
  document.documentElement.classList.toggle("pf-page-team", onTeam);
  centerTeam(onTeam);
  if (!onTeam) return;
  for (const nameEl of document.querySelectorAll('[data-testid="lineup-player-name"]')) {
    const row = nameEl.closest("[data-slot-key]");
    if (!row) continue;
    const handle = row.querySelector("[data-kb-handle-player]");
    const id = handle && handle.getAttribute("data-kb-handle-player");
    if (!id) continue;
    paintStats(row, id);
    watchStats(id, () => { if (document.contains(row)) paintStats(row, id); });
  }
  renderTeamXp();
}

// ---------------- Team page: expected points on "This week's lineup" ----------------
// Expected points are the site's own: its "week-projection-total" figure under the lineup. We only copy that
// number into our heading chip (no calculation of our own).
function findLineupHeading() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) {
    const el = n.parentElement;
    if (!el || el.closest("#pf-bar, #pf-sub, #pf-picker")) continue;
    if (/^\s*this week.s lineup/i.test(n.nodeValue)) return el;
  }
  return null;
}

// First number in an element's text ("Proj 12.3", "45.6 Fantasy Points"), or null.
function siteNumber(el) {
  const m = el && el.textContent ? el.textContent.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/) : null;
  return m ? parseFloat(m[0]) : null;
}

function renderTeamXp() {
  let chip = document.getElementById("pf-team-xp");
  const heading = onRosterPath() && !inTxMode() ? findLineupHeading() : null;
  const total = heading ? siteNumber(document.querySelector('[data-testid="week-projection-total"] strong')) : null;
  if (!heading || total === null) { if (chip) chip.remove(); return; }

  const text = "Expected: " + total.toFixed(1) + " pts";
  const title = "Expected fantasy points for this week's lineup, as calculated by PdubFantasy";
  if (!chip) { chip = document.createElement("span"); chip.id = "pf-team-xp"; }
  if (chip.parentElement !== heading) heading.appendChild(chip);
  if (chip.textContent !== text) chip.textContent = text;
  if (chip.title !== title) chip.title = title;
}

// ---------------- Team page: pick any team's roster ----------------
const leagueTeams = new Map(); // lid -> {state, teams:[{id,name}]}
function loadLeagueTeams(lid) {
  let e = leagueTeams.get(lid);
  if (e) return e;
  e = { state: "loading", teams: [] };
  leagueTeams.set(lid, e);
  fetch(`${API}/fantasy/leagues/${lid}/teams`, { credentials: "include", headers: { "X-PDub-Client": "web" } })
    .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then((d) => {
      const arr = Array.isArray(d) ? d : d && Array.isArray(d.data) ? d.data : [];
      e.teams = arr.filter((t) => t && /^\d{1,12}$/.test(String(t.id))).map((t) => ({ id: String(t.id), name: String(t.name || "Team " + t.id) }));
      e.state = "ok";
    })
    .catch((err) => { e.state = "err"; console.warn("[PdubUI] teams failed:", err);
      setTimeout(() => leagueTeams.delete(lid), 60000); })
    .finally(() => { try { renderTeamPicker(); } catch {} });
  return e;
}

function renderTeamPicker() {
  const lid = leagueId();
  const onTeam = lid && onRosterPath() && !inTxMode();
  let pick = document.getElementById("pf-picker");
  const bar = document.getElementById("pf-bar");
  if (!onTeam || !bar) { if (pick) pick.remove(); return; }
  const info = loadLeagueTeams(lid);
  if (info.state !== "ok" || !info.teams.length) { if (pick) pick.remove(); return; }

  const cur = (location.pathname.match(/\/(\d+)\/(?:roster|lineup)\/?$/) || [])[1];
  const mine = String(myTeamId(lid) || "");
  const sig = lid + "|" + cur + "|" + mine + "|" + info.teams.length;
  if (pick && pick.dataset.sig === sig) { if (pick.previousElementSibling !== bar) bar.insertAdjacentElement("afterend", pick); return; }
  if (!pick) { pick = document.createElement("div"); pick.id = "pf-picker"; }
  pick.dataset.sig = sig;
  pick.textContent = "";
  const label = document.createElement("label");
  label.textContent = "Roster: ";
  const sel = document.createElement("select");
  for (const t of info.teams) {
    const o = document.createElement("option");
    o.value = t.id;
    o.textContent = t.name + (t.id === mine ? " (you)" : "");
    if (t.id === cur) o.selected = true;
    sel.appendChild(o);
  }
  sel.addEventListener("change", () => {
    const path = location.pathname.replace(/\/\d+(\/(?:roster|lineup)\/?)$/, "/" + sel.value + "$1");
    go(path);
  });
  label.appendChild(sel);
  pick.appendChild(label);
  bar.insertAdjacentElement("afterend", pick);
}

// ---------------- Matchup page: Expected Points + win-probability bar ----------------
// Expected points are the site's own: each player's projection is shown by the site under their score, and each
// team's projected total (points so far + projection for games left) is read from the site's matchup header.
// We calculate no expected points ourselves; the win bar below only reads the site's team totals.
function cellPlayerId(cell) {
  const a = cell.querySelector('a.matchup-player[href*="/player/"]');
  const m = a && a.getAttribute("href").match(/\/player\/(\d+)/);
  return m ? m[1] : null;
}
function cellPoints(cell) {
  const el = cell.querySelector('[data-testid="matchup-points"]');
  const v = el ? parseFloat(el.textContent) : NaN;
  return Number.isFinite(v) ? v : 0;
}

// The site spells some teams several ways across its data (e.g. Vegas = LV / VGS / VEG / LVG) and
// normalizes before comparing. We do the same so a team's players match that team's games.
const TEAM_ALIASES = { VGS: "LV", VEG: "LV", LVG: "LV", MON: "MTL" };
const normTeam = (t) => {
  const u = String(t || "").trim().toUpperCase();
  return TEAM_ALIASES[u] || u;
};

// --- Schedule for the displayed week (the same calls the site's own client makes) ---
const SCHEDULE_TTL = 60 * 1000; // games finish during the day, so re-read the schedule regularly
const scheduleCache = new Map(); // key -> {state:"loading"|"ok"|"err", teams:Map<team,{total,remaining}>, isFinal, at}

function loadSchedule(lid, week) {
  const key = lid + "|" + (week || "current");
  let entry = scheduleCache.get(key);
  if (entry) {
    if (entry.state === "loading" || entry.refreshing) return entry;
    if (Date.now() - entry.at < SCHEDULE_TTL) return entry;
  }
  const first = !entry;
  if (first) { entry = { state: "loading", teams: null, isFinal: false, at: 0 }; scheduleCache.set(key, entry); }
  else entry.refreshing = true;
  (async () => {
    // one quick retry on a network-level failure (throttling / blip) before giving up
    for (let attempt = 0; ; attempt++) {
      try { await fetchSchedule(); return; }
      catch (e) { if (attempt >= 1) throw e; await new Promise((r) => setTimeout(r, 1500)); }
    }
  })()
    .catch((e) => {
      if (first) entry.state = "err";
      console.warn("[PdubUI] schedule failed:", e);
    })
    .finally(() => {
      entry.at = Date.now(); entry.refreshing = false;
      try { renderMatchup(); renderTeamStats(); } catch (e) { console.warn("[PdubUI] render after schedule failed:", e); }
    });
  return entry;

  async function fetchSchedule() {
    // 1) the week's date range and whether it is over, from the site's own matchup endpoint
    const r = await fetch(`${API}/fantasy/leagues/${lid}/matchup/me${week ? "?week=" + encodeURIComponent(week) : ""}`, {
      credentials: "include",
      headers: { "X-PDub-Client": "web" },
    });
    if (!r.ok) throw new Error("matchup " + r.status);
    const md = await r.json();
    const start = String(md.week_start || "").slice(0, 10);
    const end = String(md.week_end || "").slice(0, 10);
    if (!start || !end) throw new Error("no week range");
    // 2) all games in that range (public, same call the site's lineup uses)
    const q = new URLSearchParams({ include_mvps: "false", limit: "200", from_date: start, to_date: end });
    const gr = await fetch(`${API}/games?${q}`, { credentials: "omit" }); // public data: no cookies sent
    if (!gr.ok) throw new Error("games " + gr.status);
    const games = await gr.json();
    // per team: games this week, and games still to play (a live game counts as half left)
    const teams = new Map();
    const isFinal = md.is_final === true;
    for (const g of Array.isArray(games) ? games : []) {
      if (!g || g.status === "cancelled") continue;
      const d = String(g.game_date || "").slice(0, 10);
      if (d && (d < start || d > end)) continue;
      const left = isFinal || g.status === "final" ? 0 : g.status === "live" ? 0.5 : 1;
      for (const t of [g.home_team, g.away_team]) {
        const k = normTeam(t);
        if (!k) continue;
        const e = teams.get(k) || { total: 0, remaining: 0 };
        e.total += 1;
        e.remaining += left;
        teams.set(k, e);
      }
    }
    entry.teams = teams;
    entry.isFinal = isFinal;
    entry.state = "ok";
  }
}

// Standard normal CDF (Abramowitz & Stegun 26.2.17).
function normCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

const DEFAULT_SD = 1.5; // per-game spread assumed for a player with too little history
const MIN_SD = 0.5;

function renderMatchup() {
  const on = /\/fantasy\/leagues\/\d+\/matchup\/?$/.test(location.pathname);
  document.documentElement.classList.toggle("pf-page-matchup", on);
  const old = document.getElementById("pf-winbar");
  if (!on) { if (old) old.remove(); return; }

  let active = [...document.querySelectorAll('[data-testid="matchup-sub-active"] .matchup-cell')];
  if (!active.length) active = [...document.querySelectorAll(".matchup-row:not(.is-bench) .matchup-cell")];
  active = active.filter((c) => !c.querySelector(".matchup-empty-cell"));
  if (!active.length) return;
  // Bench cells get projections too, but never count toward the win probability.
  const activeSet = new Set(active);
  const bench = [...document.querySelectorAll(".matchup-cell")]
    .filter((c) => !activeSet.has(c) && !c.querySelector(".matchup-empty-cell") && cellPlayerId(c));
  const cells = [...active, ...bench];

  const lid = (location.pathname.match(LEAGUE_RE) || [])[1];
  const rawWeek = new URLSearchParams(location.search).get("week");
  const week = rawWeek && /^\d{1,3}$/.test(rawWeek) ? rawWeek : null; // numeric weeks only
  const schedule = loadSchedule(lid, week);
  const ready = schedule.state === "ok";

  const info = cells.map((c) => ({
    c,
    side: c.classList.contains("is-mine") ? "me" : "opp",
    id: cellPlayerId(c),
    pts: cellPoints(c),
    bench: !activeSet.has(c),
  }));

  let pending = schedule.state === "loading";
  for (const x of info) {
    if (x.id && !statsCache.has(x.id)) { if (!x.bench) pending = true; watchStats(x.id, renderMatchup); }
  }

  // Per side: points already scored, plus the spread of what is still to come (used for the win odds).
  const side = { me: { scored: 0, v: 0 }, opp: { scored: 0, v: 0 } };
  for (const x of info) {
    if (x.bench) continue;
    const s = x.id ? statsCache.get(x.id) : null;
    side[x.side].scored += x.pts;
    let remaining = 0;
    if (ready && s && s.team) {
      const key = normTeam(s.team);
      const t = schedule.teams.get(key);
      if (!t && !(schedule.warned && schedule.warned.has(key))) {
        (schedule.warned ||= new Set()).add(key);
        console.warn(`[PdubUI] No games found for team code "${s.team}" (normalized "${key}"). Codes in schedule:`, [...schedule.teams.keys()]);
      }
      remaining = t ? t.remaining : 0;
    }
    const sd = s && Number.isFinite(s.sd) ? Math.max(s.sd, MIN_SD) : DEFAULT_SD;
    side[x.side].v += remaining * sd * sd;
  }
  // Expected final score per side = the site's own projected total. If the site shows none (e.g. the week is
  // over), the points scored are the final score.
  const siteTotal = (k) => siteNumber(document.querySelector(`[data-testid="matchup-proj-${k}"]`));
  const siteMe = siteTotal("me");
  const siteOpp = siteTotal("opp") ?? siteTotal("other");
  const mean = {
    me: Math.max(siteMe ?? 0, side.me.scored),
    opp: Math.max(siteOpp ?? 0, side.opp.scored),
  };
  side.me.proj = mean.me - side.me.scored;
  side.opp.proj = mean.opp - side.opp.scored;

  // ---- win probability ----
  // Remaining points are treated as normally distributed around the site's expected final scores, so
  //   P(you win) = Phi( (expected_you - expected_opp) / sqrt(var_you + var_opp) ).
  const variance = side.me.v + side.opp.v;
  const diff = mean.me - mean.opp;
  const pMe = variance < 1e-9 ? (diff > 0 ? 1 : diff < 0 ? 0 : 0.5) : normCdf(diff / Math.sqrt(variance));

  const unavailable = schedule.state === "err";
  const title = schedule.isFinal ? "Final" : "Win probability";
  const sig = [title, pending, unavailable, mean.me.toFixed(1), mean.opp.toFixed(1), variance.toFixed(1),
    side.me.scored.toFixed(1), side.opp.scored.toFixed(1)].join("|");
  let bar = old;
  if (!bar) { bar = document.createElement("div"); bar.id = "pf-winbar"; }
  const anchor = document.querySelector('[data-testid="matchup-card"]');
  if (anchor && bar.previousElementSibling !== anchor) anchor.insertAdjacentElement("afterend", bar);
  else if (!anchor && !bar.parentNode) document.body.prepend(bar);
  if (bar.dataset.sig === sig) return;
  bar.dataset.sig = sig;

  if (unavailable) { bar.innerHTML = `<div class="pf-wb-title">${title}</div><div class="pf-wb-sub">Schedule unavailable \u2014 can't project games left.</div>`; return; }
  if (pending) { bar.innerHTML = `<div class="pf-wb-title">${title}</div><div class="pf-wb-sub">Calculating\u2026</div>`; return; }

  // never show a flat 0/100 unless the result is actually decided
  let pct = Math.round(pMe * 100);
  if (variance >= 1e-9) pct = Math.min(99, Math.max(1, pct));
  const detail = (s) => `<span class="pf-wb-detail">${s.scored.toFixed(1)} scored + ${s.proj.toFixed(1)} projected</span>`;
  bar.innerHTML = `<div class="pf-wb-title">${title}</div>
    <div class="pf-wb-row">
      <span class="pf-wb-pct pf-me">${pct}%</span>
      <div class="pf-wb-track"><div class="pf-wb-fill" style="width:${pct}%"></div></div>
      <span class="pf-wb-pct pf-opp">${100 - pct}%</span>
    </div>
    <div class="pf-wb-cols">
      <div><b class="pf-me">You ${mean.me.toFixed(1)}</b>${detail(side.me)}</div>
      <div><b class="pf-opp">Opponent ${mean.opp.toFixed(1)}</b>${detail(side.opp)}</div>
    </div>`;
}

// ---------------- Matchup page: "Other matchups" (view leaguemates' matchups of the week) ----------------
// UI is in place (button + team list from the league's team list). What is NOT known yet is how the site
// loads another team's matchup. Fill in otherMatchupPath() once that is confirmed (see the Network tab on
// the matchup page). It returns a same-origin path for the given team, or null while unknown.
function otherMatchupPath(lid, teamId) {
  return null; // TODO: e.g. `/fantasy/leagues/${lid}/matchup?team=${teamId}` if the site supports it
}

function renderOtherMatchups() {
  const lid = leagueId();
  const on = !!lid && /\/matchup\/?$/.test(location.pathname);
  let box = document.getElementById("pf-others");
  const bar = document.getElementById("pf-bar");
  if (!on || !bar) { if (box) box.remove(); return; }
  const info = loadLeagueTeams(lid);
  if (info.state !== "ok" || !info.teams.length) { if (box) box.remove(); return; }

  const mine = String(myTeamId(lid) || "");
  const sig = lid + "|" + mine + "|" + info.teams.length + "|" + location.search;
  if (box && box.dataset.sig === sig) { if (box.previousElementSibling !== bar) bar.insertAdjacentElement("afterend", box); return; }
  if (!box) { box = document.createElement("div"); box.id = "pf-others"; }
  box.dataset.sig = sig;
  box.textContent = "";

  const probe = otherMatchupPath(lid, info.teams[0].id);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "pf-others-btn";
  btn.textContent = "Other matchups";
  if (!probe) { btn.disabled = true; btn.title = "Coming soon"; }
  const sel = document.createElement("select");
  sel.hidden = true;
  for (const t of info.teams) {
    if (String(t.id) === mine) continue;
    const o = document.createElement("option");
    o.value = t.id;
    o.textContent = t.name;
    sel.appendChild(o);
  }
  btn.addEventListener("click", () => { sel.hidden = !sel.hidden; });
  sel.addEventListener("change", () => {
    const path = otherMatchupPath(lid, sel.value);
    if (path) go(path);
  });
  box.append(btn, sel);
  bar.insertAdjacentElement("afterend", box);
}

// ---------------- Transactions page: Free Agents (site's own card) + the site's own Trade page ----------------
// Both halves are the original site's UI: the Free Agents card is the one from the roster page, and the
// trade side is the site's real trade page (/fantasy/leagues/<id>/<team>/trade) shown in a frame, so
// proposing, accepting and responding to trades all go through the site's own code.
const myTeamId = (lid) => { const m = (teamHref(lid) || "").match(/\/fantasy\/leagues\/\d+\/(\d+)\//); return m ? Number(m[1]) : null; };

function renderTransactions() {
  const on = inTxMode();
  document.documentElement.classList.toggle("pf-page-tx", on);
  let panel = document.getElementById("pf-trade");
  const fa = document.querySelector('[data-testid="player-list-card"]');
  if (!on) {
    if (panel) panel.remove();
    document.querySelectorAll(".pf-tx-hide").forEach((n) => n.classList.remove("pf-tx-hide"));
    document.querySelectorAll(".pf-tx-grid").forEach((n) => n.classList.remove("pf-tx-grid"));
    document.querySelectorAll(".pf-tx-wide").forEach((n) => n.classList.remove("pf-tx-wide"));
    return;
  }
  if (!fa || !fa.parentElement) return;
  const parent = fa.parentElement;
  parent.classList.add("pf-tx-grid");
  // Lift width caps up the tree, and hide any side column (e.g. the lineup column) that would keep eating width.
  for (let el = parent; el && el.parentElement && el !== document.body; el = el.parentElement) {
    if (el !== parent) el.classList.add("pf-tx-wide");
    for (const sib of el.parentElement.children) {
      if (sib !== el && sib.id !== "pf-trade" && sib.querySelector("[data-slot-key]")) sib.classList.add("pf-tx-hide");
    }
  }
  for (const kid of parent.children) {
    if (kid !== fa && kid.id !== "pf-trade" && kid.querySelector("[data-slot-key]")) kid.classList.add("pf-tx-hide"); // lineup stays out of this page
  }
  const lid = leagueId();
  const team = lid && myTeamId(lid);
  if (!panel) {
    panel = document.createElement("section");
    panel.id = "pf-trade";
    fa.insertAdjacentElement("afterend", panel);
  } else if (panel.previousElementSibling !== fa) fa.insertAdjacentElement("afterend", panel);
  const src = team ? `/fantasy/leagues/${lid}/${team}/trade` : "";
  if (panel.dataset.src !== src) {
    panel.dataset.src = src;
    panel.textContent = "";
    if (!src) { panel.textContent = "Open the Team page once so your team can be found, then come back."; return; }
    const f = document.createElement("iframe");
    f.src = src;
    f.title = "Trades";
    f.referrerPolicy = "same-origin";
    panel.appendChild(f);
  }
}

function tick() {
  if (!document.body) return;
  // Each step is isolated so one failing can never take down the others (or the page).
  for (const step of [trackPath, renderTeamStats, renderTransactions, renderMatchup, renderLeagueBar, renderLeagueSub, renderTeamPicker, renderOtherMatchups]) {
    try { step(); } catch (e) { console.warn("[PdubUI]", step.name, "failed:", e); }
  }
}

window.addEventListener("hashchange", () => tick());
let scheduled = false;
new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; tick(); });
}).observe(document.documentElement, { childList: true, subtree: true });
