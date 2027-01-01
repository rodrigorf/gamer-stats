// The same UI runs as the extension popup and as the page served by src/trophy-server.ts.
// In the extension the NPSSO comes from the browser's Sony session; in the page it is pasted.
// The NPSSO lives only in memory. Only the game list is cached.
const IS_EXTENSION = ["chrome-extension:", "moz-extension:"].includes(location.protocol);
const API = IS_EXTENSION ? "http://127.0.0.1:3001" : "";
const SSO_URL = "https://ca.account.sony.com/api/v1/ssocookie";
const CACHE_KEY = "games";
const TIERS = [["platinum", "platina"], ["gold", "ouro"], ["silver", "prata"], ["bronze", "bronze"]];

const state = {
  view: "loading", // loading | list | game | login | offline | error
  npsso: "", games: [], busy: false, error: "",
  query: "", sort: "recent", scroll: 0,
  game: null, tab: "missing",
};
const trophyCache = new Map();
const app = document.getElementById("app");
document.body.classList.toggle("web", !IS_EXTENSION);

class OfflineError extends Error {}

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cup = (tier) => `<svg class="${tier}" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1h8v1.5h2.5V5A3 3 0 0 1 11.6 8 4 4 0 0 1 9 9.9V12h2.5v2.5h-7V12H7V9.9A4 4 0 0 1 4.4 8 3 3 0 0 1 1.5 5V2.5H4zm0 3H3v1a1.5 1.5 0 0 0 1 1.4zm8 0v2.4A1.5 1.5 0 0 0 13 5V4z"/></svg>`;
const total = (c) => TIERS.reduce((sum, [t]) => sum + (c[t] || 0), 0);
const tiers = (c) => `<div class="tiers">${TIERS.map(([t, label]) =>
  `<span class="tier ${c[t] ? "" : "zero"}" title="${label}">${cup(t)}${c[t] || 0}</span>`).join("")}</div>`;
const bar = (p) => `<div class="bar ${p === 100 ? "full" : ""}"><i style="width:${Number(p) || 0}%"></i></div>`;
const cover = (g) => `<img class="cover" src="${esc(g.iconUrl)}" alt="" loading="lazy" />`;

function when(iso) {
  const date = new Date(iso);
  if (isNaN(date)) return "";
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 864e5);
  if (days === 0) return "hoje";
  if (days === 1) return "ontem";
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return sameYear
    ? date.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(" de ", " ").replace(".", "")
    : date.toLocaleDateString("pt-BR", { month: "2-digit", year: "numeric" });
}

// --- data -------------------------------------------------------------------

async function readSession() {
  if (!IS_EXTENSION) return state.npsso;
  const res = await fetch(SSO_URL, { credentials: "include", cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  return data.npsso || "";
}

async function post(path, body) {
  let res;
  try {
    res = await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ npsso: state.npsso, ...body }),
    });
  } catch {
    throw new OfflineError();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro ${res.status} no servidor local.`);
  return data;
}

async function loadGames() {
  if (state.busy) return;
  state.busy = true;
  state.error = "";
  if (!state.games.length) state.view = "loading";
  render();
  try {
    state.npsso = await readSession();
    if (!state.npsso) {
      state.games = [];
      trophyCache.clear();
      localStorage.removeItem(CACHE_KEY);
      state.view = "login";
      return;
    }
    state.games = (await post("/api/games")).games;
    trophyCache.clear();
    localStorage.setItem(CACHE_KEY, JSON.stringify(state.games));
    if (state.view !== "game") state.view = "list";
  } catch (err) {
    const offline = err instanceof OfflineError;
    state.error = offline ? "Servidor local desligado. Rode npm run trophies." : err.message;
    if (!state.games.length) state.view = offline ? "offline" : IS_EXTENSION ? "error" : "login";
  } finally {
    state.busy = false;
    render();
    if (state.view === "game") loadTrophies(state.game);
  }
}

async function loadTrophies(game) {
  const id = game.npCommunicationId;
  // The cached list can be on screen before the session is read; loadGames calls this again when done.
  if (Array.isArray(trophyCache.get(id)) || trophyCache.get(id) === "loading" || state.busy) return;
  trophyCache.set(id, "loading");
  render();
  let result;
  try {
    result = (await post("/api/games/trophies", { npCommunicationId: id, npServiceName: game.npServiceName })).trophies;
  } catch (err) {
    result = { error: err instanceof OfflineError ? "Servidor local desligado. Rode npm run trophies." : err.message };
  }
  trophyCache.set(id, result);
  if (state.view === "game" && state.game.npCommunicationId === id) render();
}

// --- views ------------------------------------------------------------------

const notice = () => (state.error ? `<div class="notice" role="alert">${esc(state.error)}</div>` : "");

function gameRows() {
  const q = state.query.trim().toLowerCase();
  const order = {
    recent: (a, b) => b.lastUpdated.localeCompare(a.lastUpdated),
    progress: (a, b) => b.progress - a.progress,
    name: (a, b) => a.name.localeCompare(b.name),
  }[state.sort];
  const list = state.games.filter((g) => g.name.toLowerCase().includes(q)).sort(order);
  if (!list.length) return `<p class="message">Nenhum jogo encontrado.</p>`;
  return list.map((g) => `
    <button class="game" data-game="${esc(g.npCommunicationId)}">
      ${cover(g)}
      <div class="mid"><div class="name">${esc(g.name)}</div>${tiers(g.earned)}${bar(g.progress)}</div>
      <div class="end"><b>${g.progress}%</b><small>${esc(g.platform)}</small><small>${when(g.lastUpdated)}</small></div>
    </button>`).join("");
}

function listView() {
  const sum = {};
  for (const g of state.games) for (const [t] of TIERS) sum[t] = (sum[t] || 0) + (g.earned[t] || 0);
  const option = (v, label) => `<option value="${v}" ${state.sort === v ? "selected" : ""}>${label}</option>`;
  return `
    <header>Gamer Stats <span class="status">${state.busy ? "Atualizando…" : state.error ? "" : "Conectado à PSN"}</span>
      <button class="refresh" data-action="refresh" ${state.busy ? "disabled" : ""}>Atualizar</button></header>
    ${notice()}
    <div class="summary"><div><strong>${total(sum).toLocaleString("pt-BR")}</strong><small>troféus em ${state.games.length} jogos</small></div>${tiers(sum)}</div>
    <div class="tools">
      <input id="query" type="search" placeholder="Buscar jogo" aria-label="Buscar jogo" value="${esc(state.query)}" />
      <select id="sort" aria-label="Ordenar">${option("recent", "Recentes")}${option("progress", "Progresso")}${option("name", "Nome")}</select>
    </div>
    <div class="scroll" id="games">${gameRows()}</div>`;
}

function trophyRow(t) {
  const secret = t.hidden && !t.isEarned;
  const rate = Number.isFinite(t.earnedRate)
    ? `<b>${t.earnedRate.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}%</b><small>dos jogadores</small>` : "";
  return `
    <div class="trophy ${t.isEarned ? "" : "locked"}">
      ${cup(TIERS.some(([k]) => k === t.type) ? t.type : "bronze")}
      <div class="mid"><div class="name">${secret ? "Troféu oculto" : esc(t.trophyName)}</div>
        <small>${secret ? "Os detalhes aparecem quando você o obtiver." : esc(t.detail)}</small>
        ${t.isEarned ? `<small>Obtido: ${when(t.earnedOn)}</small>` : ""}</div>
      <div class="end">${rate}</div>
    </div>`;
}

function gameView() {
  const g = state.game;
  const data = trophyCache.get(g.npCommunicationId);
  const earned = total(g.earned), all = total(g.defined);
  const tab = (id, label) => `<button data-tab="${id}" aria-pressed="${state.tab === id}">${label}</button>`;
  let body;
  if (Array.isArray(data)) {
    const list = data.filter((t) => state.tab === "all" || t.isEarned === (state.tab === "earned"));
    body = list.map(trophyRow).join("") ||
      `<p class="message">${state.tab === "missing" ? "Você já obteve todos os troféus deste jogo." : "Nenhum troféu obtido ainda."}</p>`;
  } else if (data?.error) {
    body = `<p class="message">${esc(data.error)}<br><button class="link" data-action="retry">Tentar de novo</button></p>`;
  } else {
    body = `<p class="message">Carregando troféus…</p>`;
  }
  return `
    <header><button class="back" data-action="back">← Todos os jogos</button></header>
    <div class="hero">${cover(g)}<div class="mid"><h2>${esc(g.name)}</h2><small>${esc(g.platform)} · atualizado: ${when(g.lastUpdated)}</small>
      ${tiers(g.earned)}${bar(g.progress)}<small>${g.progress}% concluído</small></div></div>
    <div class="tabs">${tab("missing", `Faltam ${all - earned}`)}${tab("earned", `Obtidos ${earned}`)}${tab("all", `Todos ${all}`)}</div>
    <div class="scroll">${body}</div>`;
}

const emptyView = (content) => `<header>Gamer Stats</header><div class="empty">${cup("platinum")}${content}</div>`;

const views = {
  list: listView,
  game: gameView,
  loading: () => emptyView(`<p role="status">Carregando seus jogos…</p>`),
  offline: () => emptyView(`<h2>Servidor local desligado</h2><p>Na pasta do projeto, rode <code>npm run trophies</code>.</p>
    <button class="cta" data-action="refresh">Tentar de novo</button>`),
  error: () => emptyView(`<h2>Não foi possível carregar os jogos</h2><p>${esc(state.error)}</p>
    <button class="cta" data-action="refresh">Tentar de novo</button>`),
  login: () => IS_EXTENSION
    ? emptyView(`<h2>Entre na PSN para ver seus troféus</h2>
        <p>A extensão usa a sessão já aberta no seu navegador. Você não precisa copiar nenhum código.</p>
        <a class="cta" href="https://www.playstation.com/" target="_blank" rel="noreferrer">Entrar na PlayStation</a>
        <button class="link" data-action="refresh">Já entrei</button>`)
    : emptyView(`<h2>Cole seu NPSSO para ver seus troféus</h2>${notice()}
        <p>Com a PSN aberta neste navegador, copie o valor de <a class="link" href="${SSO_URL}" target="_blank" rel="noreferrer">ssocookie</a>.</p>
        <form class="token"><input name="npsso" type="password" autocomplete="off" placeholder="NPSSO" aria-label="NPSSO" required />
        <button class="cta">Carregar jogos</button></form>`),
};

function render() {
  const focused = document.activeElement?.id;
  const caret = focused === "query" ? document.activeElement.selectionStart : null;
  const oldList = document.getElementById("games");
  if (oldList) state.scroll = oldList.scrollTop;
  app.innerHTML = views[state.view]();
  const list = document.getElementById("games");
  if (list) list.scrollTop = state.scroll;
  if (focused) document.getElementById(focused)?.focus();
  if (caret !== null) document.getElementById("query")?.setSelectionRange(caret, caret);
}

// --- events -----------------------------------------------------------------

app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-game], [data-tab], [data-action]");
  if (!el) return;
  if (el.dataset.game) {
    state.game = state.games.find((g) => g.npCommunicationId === el.dataset.game);
    state.tab = state.game.progress === 100 ? "earned" : "missing";
    state.view = "game";
    render();
    loadTrophies(state.game);
  } else if (el.dataset.tab) {
    state.tab = el.dataset.tab;
    render();
  } else if (el.dataset.action === "back") {
    state.view = "list";
    render();
  } else if (el.dataset.action === "retry") {
    // Without a session yet, start over from the session read.
    if (state.npsso) loadTrophies(state.game); else loadGames();
  } else if (el.dataset.action === "refresh") {
    loadGames();
  }
});

function refreshRows() {
  const list = document.getElementById("games");
  list.innerHTML = gameRows();
  list.scrollTop = 0;
}
app.addEventListener("input", (e) => {
  if (e.target.id === "query") { state.query = e.target.value; refreshRows(); }
  if (e.target.id === "sort") { state.sort = e.target.value; refreshRows(); }
});

app.addEventListener("submit", (e) => {
  e.preventDefault();
  const raw = e.target.npsso.value.trim();
  // Accept the whole {"npsso":"..."} response as well as the bare value.
  state.npsso = raw.match(/"npsso"\s*:\s*"([^"]+)"/)?.[1] ?? raw;
  loadGames();
});

if (IS_EXTENSION) {
  try { state.games = JSON.parse(localStorage.getItem(CACHE_KEY)) || []; } catch { /* rebuilt below */ }
  if (state.games.length) state.view = "list";
  loadGames();
} else {
  state.view = "login";
  render();
}
