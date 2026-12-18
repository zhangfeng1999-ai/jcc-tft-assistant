const REMOTE_URL = "data/comps.json";
const STORE_KEY = "jcc_remote_comp_data_v1";
const FAV_KEY = "jcc_favorites_v1";
const FILTERS = [
  { id: "all", label: "全部" },
  { id: "S", label: "S 级" },
  { id: "A", label: "A 级" },
  { id: "B", label: "B 级" },
  { id: "赌狗", label: "赌狗" },
  { id: "速八", label: "速八/速九" },
  { id: "fav", label: "收藏" }
];

const state = {
  data: { version: "加载中", generatedAt: "", sample: "", source: "", comps: [] },
  filter: "all",
  favorites: new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]"))
};

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (v) => v === null || v === undefined || Number.isNaN(v) ? "—" : Number(v).toFixed(2) + "%";
const num = (v, d = 2) => v === null || v === undefined || Number.isNaN(v) ? "—" : Number(v).toFixed(d);
const int = (v) => v === null || v === undefined || Number.isNaN(v) ? "—" : Math.round(v).toLocaleString("zh-CN");

function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 1800);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
    else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    toast("阵容码已复制");
  } catch {
    toast("复制失败，请长按代码复制");
  }
}

function normalizeData(obj) {
  if (!obj || !Array.isArray(obj.comps)) throw new Error("JSON 缺少 comps 数组");
  return {
    version: obj.version || "未知版本",
    generatedAt: obj.generatedAt || "",
    sample: obj.sample || "",
    source: obj.source || "",
    updatedAt: obj.updatedAt || "",
    fetchStatus: obj.fetchStatus || "",
    comps: obj.comps
  };
}

function readCache() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return false;
    const obj = normalizeData(JSON.parse(raw));
    state.data = obj;
    return true;
  } catch {
    return false;
  }
}

async function loadRemote(manual = false) {
  const btn = $("refreshBtn");
  btn.disabled = true;
  btn.textContent = "刷新中…";
  try {
    const res = await fetch(`${REMOTE_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const obj = normalizeData(await res.json());
    if (!obj.comps.length) throw new Error("远程数据为空");
    state.data = obj;
    localStorage.setItem(STORE_KEY, JSON.stringify(obj));
    renderMeta(false);
    renderCards();
    $("statusNotice").className = "notice";
    $("statusNotice").textContent = obj.fetchStatus
      ? `已读取云端数据。状态：${obj.fetchStatus}`
      : `已读取云端最新数据，共 ${obj.comps.length} 套。`;
    if (manual) toast("云端数据已更新");
  } catch (err) {
    const hasCache = readCache();
    renderMeta(true);
    renderCards();
    $("statusNotice").className = "notice error";
    $("statusNotice").textContent = hasCache
      ? `云端读取失败（${err.message}），已显示本地缓存；自动抓取任务仍会在云端继续运行。`
      : `云端读取失败（${err.message}）。请检查部署地址、网络或 GitHub Pages。`;
    if (manual) toast("刷新失败，已保留现有数据");
  } finally {
    btn.disabled = false;
    btn.textContent = "立即刷新";
  }
}

function renderMeta(fromCache = false) {
  const d = state.data;
  $("version").textContent = d.version || "未知版本";
  const time = d.generatedAt ? new Date(d.generatedAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
  $("updated").textContent = time;
  $("sample").textContent = d.sample || "以 OP.GG 原页为准";
  $("sourceCount").textContent = `${d.comps.length || 0} 套`;
  $("cacheText").textContent = `${fromCache ? "本地缓存" : "云端 JSON"}：${d.generatedAt ? d.generatedAt.replace("T", " ").slice(0, 19) : "未知时间"}`;
}

function renderChips() {
  $("filterChips").innerHTML = FILTERS.map((f) => `
    <button class="chip ${state.filter === f.id ? "active" : ""}" data-filter="${f.id}" type="button">${f.label}</button>
  `).join("");
  $("filterChips").querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filter = btn.dataset.filter;
      renderChips();
      renderCards();
    });
  });
}

function filteredComps() {
  const q = $("search").value.trim().toLowerCase();
  const list = state.data.comps.filter((c) => {
    if (state.filter === "fav" && !state.favorites.has(c.id)) return false;
    if (["S", "A", "B", "C"].includes(state.filter) && c.tier !== state.filter) return false;
    if (state.filter === "赌狗" && c.type !== "赌狗") return false;
    if (state.filter === "速八" && !["速八", "速九"].includes(c.type)) return false;
    if (q) {
      const hay = [c.name, c.tier, c.type, c.level, c.difficulty, c.items, c.early, c.mid, c.late, c.code, c.codeNote, c.source, ...(c.carries || []), ...(c.board || [])].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const sort = $("sort").value;
  list.sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name, "zh-CN");
    const av = a[sort], bv = b[sort];
    if (av === null || av === undefined) return 1;
    if (bv === null || bv === undefined) return -1;
    if (sort === "avg") return av - bv;
    return bv - av;
  });
  return list;
}

function cardHtml(c) {
  const fav = state.favorites.has(c.id);
  const board = (c.board || []).map((x) => `<span class="champ">${esc(x)}</span>`).join("");
  const carries = (c.carries || []).map((x) => `<span class="champ">${esc(x)}</span>`).join("");
  const code = c.code
    ? `<div class="code-box"><div class="code-label"><span>阵容码 / 导入码</span><button class="copy" data-copy="${esc(c.code)}" type="button">复制</button></div><code>${esc(c.code)}</code><div style="color:#b9a96e;font-size:11px;margin-top:7px">${esc(c.codeNote || "")}</div></div>`
    : `<div class="code-box"><div class="code-label"><span>阵容码</span></div><div style="color:#b9a96e;font-size:12px">暂未确认可导入码；可按棋子和运营手动组阵。</div></div>`;
  return `
  <article class="card" id="comp-${esc(c.id)}">
    <div class="top">
      <h2 class="title">${esc(c.name)}</h2>
      <button class="ghost ${fav ? "on" : ""}" data-fav="${esc(c.id)}" type="button">${fav ? "★ 已收藏" : "☆ 收藏"}</button>
    </div>
    <div class="tags">
      <span class="tag">${esc(c.tier || "—")} 级</span>
      <span class="tag ${c.type === "赌狗" ? "reroll" : "fast"}">${esc(c.type || "—")}</span>
      <span class="tag">${esc(c.level || "—")}</span>
      <span class="tag">${esc(c.difficulty || "—")}</span>
    </div>
    <div class="stats">
      <div class="stat win"><b>${pct(c.winRate)}</b><span>登顶率</span></div>
      <div class="stat top4"><b>${pct(c.top4)}</b><span>前四率</span></div>
      <div class="stat avg"><b>${num(c.avg)}</b><span>平均名次</span></div>
      <div class="stat"><b>${int(c.games)}</b><span>样本局数</span></div>
    </div>
    <div class="section"><h3>核心弈子</h3><div class="champs">${carries || "—"}</div></div>
    <div class="section"><h3>推荐棋盘</h3><div class="champs">${board || "—"}</div></div>
    <div class="section"><h3>装备</h3><p>${esc(c.items || "待人工补充")}</p></div>
    <div class="section"><h3>前期</h3><p>${esc(c.early || "待人工补充")}</p></div>
    <div class="section"><h3>中期</h3><p>${esc(c.mid || "待人工补充")}</p></div>
    <div class="section"><h3>后期</h3><p>${esc(c.late || "待人工补充")}</p></div>
    ${code}
    <div class="actions"><span style="color:var(--muted);font-size:11.5px;align-self:center">来源：${esc(c.source || "OP.GG")}</span></div>
  </article>`;
}

function renderCards() {
  const list = filteredComps();
  $("count").textContent = `${list.length} 套`;
  $("cards").innerHTML = list.length
    ? list.map(cardHtml).join("")
    : `<div class="empty">没有匹配阵容。换个关键词或筛选条件试试。</div>`;
  $("cards").querySelectorAll("[data-copy]").forEach((btn) => btn.addEventListener("click", () => copyText(btn.dataset.copy)));
  $("cards").querySelectorAll("[data-fav]").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.fav;
    if (state.favorites.has(id)) state.favorites.delete(id);
    else state.favorites.add(id);
    localStorage.setItem(FAV_KEY, JSON.stringify([...state.favorites]));
    renderCards();
    toast(state.favorites.has(id) ? "已加入收藏" : "已取消收藏");
  }));
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `金铲铲阵容数据_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const obj = normalizeData(JSON.parse(reader.result));
      state.data = obj;
      localStorage.setItem(STORE_KEY, JSON.stringify(obj));
      renderMeta(true);
      renderCards();
      toast("导入成功");
    } catch (e) {
      toast("JSON 格式不正确");
    }
  };
  reader.readAsText(file);
}

$("search").addEventListener("input", renderCards);
$("sort").addEventListener("change", renderCards);
$("refreshBtn").addEventListener("click", () => loadRemote(true));
$("exportBtn").addEventListener("click", exportJson);
$("importBtn").addEventListener("click", () => $("importFile").click());
$("importFile").addEventListener("change", (e) => {
  if (e.target.files[0]) importJson(e.target.files[0]);
});

readCache();
renderMeta(true);
renderChips();
renderCards();
loadRemote(false);
