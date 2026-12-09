// Search the whole site (all three tools) from one box. Used by the Concierge CRM, Guest Tracker
// and Sales Dashboard top bars. Each tool passes its own Supabase client and the signed in profile.
// Only the tools that person can open are searched, and Row Level Security still decides what
// comes back (clients never get CRM rows). Every word typed must match (in any order), so
// "smith john" finds John Smith.
const LIMIT = 10;
const ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const place = (city, st) => [city, st].filter(Boolean).join(", ");
const fmtDay = (d) => { if (!d) return ""; const t = new Date(String(d).length === 10 ? d + "T12:00:00" : d); return isNaN(t) ? "" : t.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };
const ini = (n) => String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";

let S = null; // { supabase, getProfile, tool }
const st = { open: false, q: "", res: null, active: 0, seq: 0 };
let timer = null;

export const SEARCH_ICON = ICON;
export function triggerHtml(kbd = true, label = "Search") {
  return `<button type="button" class="search-trigger ss-trigger${kbd ? "" : " ss-keep"}" data-site-search title="Search the whole site${kbd ? " (Ctrl+K)" : ""}" aria-label="Search the whole site">${ICON}<span class="ss-trigger-text">${esc(label)}</span>${kbd ? `<span class="search-kbd">Ctrl K</span>` : ""}</button>`;
}

// tool: "crm" | "profiles" | "dashboard". ctrlK: bind Ctrl+K / Cmd+K to open it.
export function initSiteSearch({ supabase, getProfile, tool, ctrlK = true }) {
  if (S) return;
  S = { supabase, getProfile, tool };
  injectCss();
  document.addEventListener("click", (e) => { if (e.target.closest("[data-site-search]")) { e.preventDefault(); openSiteSearch(); } });
  document.addEventListener("keydown", (e) => {
    if (ctrlK && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { if (S.getProfile()) { e.preventDefault(); openSiteSearch(); } }
    else if (e.key === "Escape" && st.open) closeSiteSearch();
  });
}

export function openSiteSearch() {
  st.open = true; st.active = 0;
  draw();
  const i = document.getElementById("ss-input");
  if (i) { i.focus(); i.select(); }
}
export function closeSiteSearch() {
  st.open = false;
  const r = document.getElementById("ss-root");
  if (r) r.innerHTML = "";
}

// ---------- what each person can search ----------
function access() {
  const p = S.getProfile() || {};
  return { crm: p.is_admin === true || p.crm_access !== false, dash: p.is_admin === true || p.dashboard_access === true };
}
function words(q) {
  return String(q || "").replace(/[,()%*\\":.;]/g, " ").split(/\s+/).filter(Boolean).slice(0, 5);
}
// every word must match one of the fields: or(...) per word, all of them and(...)ed
function wordFilter(ws, fields) {
  const one = (w) => fields.map((f) => `${f}.ilike.%${w}%`).join(",");
  return ws.length === 1 ? one(ws[0]) : `and(${ws.map((w) => `or(${one(w)})`).join(",")})`;
}
function href(tool, hash) { return `../${tool}/${hash}`; }

async function runSearch(q) {
  const sb = S.supabase, ws = words(q), a = access();
  if (!ws.length) return [];
  const phrase = ws.join(" ");
  const jobs = [];
  const add = (key, label, toolName, run) => jobs.push(run().then((rows) => ({ key, label, toolName, rows })).catch((e) => ({ key, label, toolName, rows: [], error: e.message || String(e) })));
  const data = (r) => { if (r.error) throw r.error; return r.data || []; };

  // Guest Tracker (everyone)
  add("applicants", "Applicants", "Guest Tracker", async () => data(await sb.from("applicants")
    .select("id, name, city, state, status, interview_date, concierge_rec").is("deleted_at", null)
    .or(wordFilter(ws, ["name", "city"])).order("updated_at", { ascending: false }).limit(LIMIT))
    .map((r) => ({ href: href("profiles", `#/p/${r.id}`), tool: "profiles", title: r.name, sub: ["Applicant profile", place(r.city, r.state), r.interview_date ? "Interviewed " + fmtDay(r.interview_date) : ""], tag: r.status === "Draft" ? "Draft" : "" })));
  const inq = (src) => async () => data(await sb.from("inquiries")
    .select("id, name, preferred_name, email, city, state, status, received_on, source").eq("source", src)
    .or(wordFilter(ws, ["name", "preferred_name", "email", "phone", "city"])).order("received_on", { ascending: false }).limit(LIMIT))
    .map((r) => ({ href: href("profiles", `#/${src === "website" ? "level3" : src === "referral" ? "referrals" : "inquiries"}/${r.id}`), tool: "profiles", title: r.name + (r.preferred_name && r.preferred_name !== r.name ? ` (${r.preferred_name})` : ""), sub: [r.email, place(r.city, r.state), r.received_on ? fmtDay(r.received_on) : ""], tag: r.status === "Moved" ? "Moved to profiles" : "" }));
  add("inquiries", "Inquiries", "Guest Tracker", inq("direct"));
  add("level3", "Level 3 Data", "Guest Tracker", inq("website"));
  add("referrals", "Referrals", "Guest Tracker", inq("referral"));

  // Concierge CRM (Admin and Full access only)
  if (a.crm) {
    add("meisters", "Meisters", "Concierge CRM", async () => data(await sb.from("meisters")
      .select("id, name, dealership, job_title, city, state, status").is("deleted_at", null)
      .or(wordFilter(ws, ["name", "dealership", "job_title", "city", "email", "phone"])).limit(LIMIT))
      .map((r) => ({ href: href("crm", `#/meister/${r.id}`), tool: "crm", title: r.name, sub: [r.job_title, r.dealership, place(r.city, r.state)], tag: r.status || "" })));
    add("guests", "Meister guests", "Concierge CRM", async () => data(await sb.from("guests")
      .select("id, meister_id, guest_name, email, guest_status, meisters!inner(name, dealership, deleted_at)").is("meisters.deleted_at", null)
      .or(wordFilter(ws, ["guest_name", "email"])).limit(LIMIT))
      .map((r) => ({ href: href("crm", `#/meister/${r.meister_id}/guests/${r.id}`), tool: "crm", title: r.guest_name, sub: ["Guest of " + (r.meisters?.name || "a Meister"), r.meisters?.dealership, r.email], tag: r.guest_status || "" })));
    add("notes", "Logged conversations", "Concierge CRM", async () => data(await sb.from("interactions")
      .select("id, meister_id, note, occurred_at, created_by_name, meisters!inner(name, deleted_at)").is("meisters.deleted_at", null)
      .ilike("note", `%${phrase}%`).order("occurred_at", { ascending: false }).limit(LIMIT))
      .map((r) => ({ href: href("crm", `#/meister/${r.meister_id}`), tool: "crm", title: r.meisters?.name || "", sub: [r.created_by_name, fmtDay(r.occurred_at)], snippet: r.note })));
  }

  // Sales Dashboard (admins and anyone with it ticked). One row per export row, so several rows
  // can be the same person: keep one per email.
  if (a.dash) {
    add("dashboard", "Buyer list", "Sales Dashboard", async () => {
      // only the current list (the last few imports are kept as a safety copy)
      const cur = data(await sb.from("dashboard_imports").select("id").not("completed_at", "is", null).is("undone_at", null)
        .order("completed_at", { ascending: false }).limit(1))[0];
      if (!cur) return [];
      const rows = data(await sb.from("dashboard_records").select("rec->>fn, rec->>ln, rec->>em, rec->>city, rec->>st").eq("import_id", cur.id)
        .or(wordFilter(ws, ["rec->>fn", "rec->>ln", "rec->>em", "rec->>city"])).limit(300));
      const seen = new Map();
      for (const r of rows) {
        const em = String(r.em || "").trim().toLowerCase(), k = em || [r.fn, r.ln, r.city].join("|").toLowerCase();
        if (!seen.has(k)) seen.set(k, { ...r, em });
      }
      return [...seen.values()].slice(0, LIMIT).map((r) => ({ href: href("dashboard", r.em ? `#person=${encodeURIComponent(r.em)}` : "#"), tool: "dashboard", title: [r.fn, r.ln].filter(Boolean).join(" ") || r.em || "(no name)", sub: [r.em, place(r.city, r.st)] }));
    });
  }
  const out = await Promise.all(jobs);
  // the tool you are in comes first
  const order = { [S.tool]: 0 };
  const rank = (g) => order[{ "Guest Tracker": "profiles", "Concierge CRM": "crm", "Sales Dashboard": "dashboard" }[g.toolName]] ?? 1;
  return out.map((g, i) => ({ ...g, i })).sort((x, y) => rank(x) - rank(y) || x.i - y.i);
}

// ---------- drawing ----------
function highlight(text, q) {
  const t = String(text || ""), term = words(q).join(" ");
  const idx = t.toLowerCase().indexOf(term.toLowerCase());
  const start = Math.max(0, idx - 60);
  const snip = (start > 0 ? "…" : "") + t.slice(start, start + 160) + (start + 160 < t.length ? "…" : "");
  const safe = esc(snip);
  if (idx < 0 || !term) return safe;
  const re = new RegExp(esc(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig");
  return safe.replace(re, (m) => `<mark>${m}</mark>`);
}
function resultsHtml() {
  const q = st.q.trim(), r = st.res;
  if (!q) return `<div class="ss-hint">Type a name, email or city. Searches ${searchedText()}.</div>`;
  if (!r) return `<div class="ss-hint">Searching…</div>`;
  const groups = r.filter((g) => g.rows.length || g.error);
  if (!groups.some((g) => g.rows.length)) return `<div class="ss-hint">Nothing found for "${esc(q)}" in ${searchedText()}.</div>` + groups.filter((g) => g.error).map(errHtml).join("");
  let i = 0, h = "";
  for (const g of groups) {
    h += `<div class="ss-group">${esc(g.label)} <span>${esc(g.toolName)}</span></div>`;
    if (g.error) { h += errHtml(g); continue; }
    for (const row of g.rows) {
      h += `<a href="${esc(row.href)}" class="ss-row ${i === st.active ? "active" : ""}" data-i="${i}" data-tool="${row.tool}">
        <span class="ss-av">${esc(ini(row.title))}</span>
        <span class="ss-body"><span class="ss-title">${esc(row.title)}</span>${row.snippet ? `<span class="ss-sub">${esc(row.sub.filter(Boolean).join(" · "))}</span><span class="ss-snip">${highlight(row.snippet, q)}</span>` : `<span class="ss-sub">${esc(row.sub.filter(Boolean).join(" · "))}</span>`}</span>
        ${row.tag ? `<span class="ss-tag">${esc(row.tag)}</span>` : ""}
      </a>`;
      i++;
    }
    if (g.rows.length >= LIMIT && g.key !== "dashboard") h += `<div class="ss-more">Showing the first ${LIMIT}. Type more of the name to narrow it.</div>`;
  }
  return h;
}
const errHtml = (g) => `<div class="ss-more">Couldn't search ${esc(g.label)}: ${esc(g.error)}</div>`;
function searchedText() {
  const a = access(), t = ["Guest Tracker"];
  if (a.crm) t.unshift("Concierge CRM");
  if (a.dash) t.push("Sales Dashboard");
  return t.length === 1 ? t[0] : t.slice(0, -1).join(", ") + " and " + t[t.length - 1];
}
function draw() {
  let root = document.getElementById("ss-root");
  if (!root) { root = document.createElement("div"); root.id = "ss-root"; document.body.appendChild(root); }
  if (!st.open) { root.innerHTML = ""; return; }
  root.innerHTML = `
    <div class="ss-backdrop"></div>
    <div class="ss-box" role="dialog" aria-label="Search the whole site">
      <div class="ss-input-wrap">${ICON}<input id="ss-input" type="text" placeholder="Search everyone on the site by name…" value="${esc(st.q)}" autocomplete="off" spellcheck="false" /><button type="button" class="ss-esc" aria-label="Close">Esc</button></div>
      <div class="ss-results" id="ss-results">${resultsHtml()}</div>
    </div>`;
  root.querySelector(".ss-backdrop").addEventListener("click", closeSiteSearch);
  root.querySelector(".ss-esc").addEventListener("click", closeSiteSearch);
  const input = root.querySelector("#ss-input");
  input.addEventListener("input", () => {
    st.q = input.value; st.res = null; st.active = 0;
    clearTimeout(timer);
    if (st.q.trim()) {
      const q = st.q, seq = ++st.seq;
      timer = setTimeout(async () => {
        const res = await runSearch(q).catch((e) => [{ key: "x", label: "the site", toolName: "", rows: [], error: e.message }]);
        if (seq === st.seq) { st.res = res; redrawResults(); }
      }, 250);
    }
    redrawResults();
  });
  input.addEventListener("keydown", (e) => {
    const rows = root.querySelectorAll(".ss-row");
    if (e.key === "ArrowDown") { e.preventDefault(); st.active = Math.min(rows.length - 1, st.active + 1); redrawResults(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); st.active = Math.max(0, st.active - 1); redrawResults(); }
    else if (e.key === "Enter") { const row = rows[st.active]; if (row) { e.preventDefault(); go(row); } }
  });
  root.querySelector("#ss-results").addEventListener("click", (e) => {
    const row = e.target.closest(".ss-row"); if (!row || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault(); go(row);
  });
}
function go(row) {
  try { localStorage.setItem("grc-last-tool", row.dataset.tool); } catch {}
  closeSiteSearch();
  window.location.href = row.getAttribute("href");
}
function redrawResults() {
  const box = document.getElementById("ss-results"); if (!box) return;
  box.innerHTML = resultsHtml();
  box.querySelector(".ss-row.active")?.scrollIntoView({ block: "nearest" });
}

function injectCss() {
  if (document.getElementById("ss-css")) return;
  const s = document.createElement("style");
  s.id = "ss-css";
  s.textContent = `
#ss-root .ss-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:90}
.ss-box{position:fixed;top:10vh;left:50%;transform:translateX(-50%);width:min(720px,94vw);background:var(--panel,#151517);border:1px solid var(--border-strong,#3a3a40);border-radius:12px;z-index:91;box-shadow:0 30px 80px rgba(0,0,0,.6);overflow:hidden;color:var(--text,#f2f2f3);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;text-align:left}
.ss-input-wrap{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--border,#2a2a2e)}
.ss-input-wrap svg{width:18px;height:18px;color:var(--red,#e0263f);flex-shrink:0}
.ss-input-wrap input{flex:1;min-width:0;background:transparent;border:0;color:var(--text,#f2f2f3);font-size:16px;outline:none;box-shadow:none;padding:0;height:auto}
.ss-esc{font-size:10px;color:var(--grey-dim,#6b6b73);background:transparent;border:1px solid var(--border-strong,#3a3a40);border-radius:4px;padding:1px 5px;letter-spacing:.04em;cursor:pointer}
.ss-results{max-height:62vh;overflow:auto;padding:6px}
.ss-hint{padding:18px 12px;font-size:13px;color:var(--grey-dim,#6b6b73)}
.ss-group{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--grey,#9a9aa2);padding:12px 10px 4px;font-weight:600}
.ss-group span{color:var(--grey-dim,#6b6b73);font-weight:400;margin-left:4px}
.ss-row{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:8px;color:var(--text,#f2f2f3);text-decoration:none}
.ss-row:hover,.ss-row.active{background:var(--panel-3,#232327);text-decoration:none}
.ss-av{width:30px;height:30px;border-radius:50%;background:var(--panel-2,#1c1c1f);border:1px solid var(--border-strong,#3a3a40);display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:var(--grey,#9a9aa2);flex-shrink:0}
.ss-body{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
.ss-title{font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ss-sub,.ss-snip{font-size:12.5px;color:var(--grey,#9a9aa2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ss-snip mark{background:rgba(224,38,63,.3);color:var(--text,#f2f2f3);border-radius:3px;padding:0 2px}
.ss-tag{font-size:11px;color:var(--grey,#9a9aa2);border:1px solid var(--border-strong,#3a3a40);border-radius:999px;padding:2px 8px;white-space:nowrap;flex-shrink:0}
.ss-more{font-size:12px;color:var(--grey-dim,#6b6b73);padding:4px 10px 8px 52px}
.ss-trigger{display:inline-flex;align-items:center;gap:8px;background:var(--panel-2,#1c1c1f);border:1px solid var(--border,#2a2a2e);color:var(--grey,#9a9aa2);border-radius:8px;padding:6px 10px;font-size:13px;cursor:pointer;font-family:inherit;line-height:1.2}
.ss-trigger:hover{border-color:var(--border-strong,#3a3a40);color:var(--text,#f2f2f3)}
.ss-trigger svg{width:14px;height:14px}
.ss-trigger .search-kbd{font-size:10px;color:var(--grey-dim,#6b6b73);border:1px solid var(--border-strong,#3a3a40);border-radius:4px;padding:1px 5px;letter-spacing:.04em}
@media (max-width:1440px){.ss-trigger .search-kbd{display:none}}
@media (max-width:1600px){.ss-trigger:not(.ss-keep) .ss-trigger-text{display:none}}
@media (max-width:900px){.ss-trigger .ss-trigger-text{display:none}}
`;
  document.head.appendChild(s);
}
