// Guest Dashboard: the third tool (Rob's buyer list dashboard). Same login and look as the
// CRM and Applicants CRM, but its own data and its own access (Team and access → Guest Dashboard).
import { signIn, signOut, getSession, onAuthChange, getCurrentProfile, canOpenDashboard, dashboardSummary } from "./api.js?v=202612021754";

const app = document.getElementById("app");
let currentProfile = null;
let renderSeq = 0;

const I = {
  chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15v-4M12 15V7M17 15v-2"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
};
const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const initials = (n) => String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const fmt0 = (n) => Number(n || 0).toLocaleString("en-US");
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

function parseRoute() {
  const h = (window.location.hash || "#/").replace(/^#\/?/, "");
  if (h === "login") return { name: "login" };
  return { name: "overview" };
}

try { localStorage.setItem("grc-last-tool", "dashboard"); } catch {}

function shell(active, inner) {
  const p = currentProfile || {};
  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="tool-switch" role="tablist" aria-label="Switch tool">
          <span class="brand-dot"></span>
          ${p.crm_access === false ? "" : `<a href="../crm/" class="ts-opt" data-tool="crm" role="tab" aria-selected="false"><span class="ts-long">Concierge </span>CRM</a>`}
          <a href="../profiles/" class="ts-opt" data-tool="profiles" role="tab" aria-selected="false">Applicants<span class="ts-long"> CRM</span></a>
          <a href="../dashboard/" class="ts-opt on" data-tool="dashboard" role="tab" aria-selected="true"><span class="ts-long">Guest </span>Dashboard</a>
        </div>
        <nav class="nav">
          <a href="#/" class="${active === "overview" ? "active" : ""}">Overview</a>
        </nav>
        <div class="user-area">
          <a href="../profiles/#/account" class="user-chip" title="Account">
            <span class="user-avatar">${escapeHtml(initials(p.full_name))}</span>
            <span class="user-name">${escapeHtml(p.full_name || "")}</span>
            ${p.is_admin ? `<span class="admin-tag">Admin</span>` : ""}
          </a>
          <button id="logout-btn" class="btn btn-ghost" title="Log out" aria-label="Log out">Log Out</button>
        </div>
      </header>
      <main class="main-content" id="main">${inner}</main>
    </div>`;
  document.getElementById("logout-btn").addEventListener("click", () => signOut());
  app.querySelectorAll(".ts-opt[data-tool]").forEach((a) => a.addEventListener("click", () => {
    try { localStorage.setItem("grc-last-tool", a.dataset.tool); } catch {}
  }));
  return document.getElementById("main");
}

function renderLogin() {
  app.innerHTML = `
    <div class="login-wrap">
      <form id="login-form" class="login-card">
        <div class="brand brand-lg"><span class="brand-dot"></span><span>Portal</span></div>
        <p class="login-sub">Sign in to continue.</p>
        <label>Email</label>
        <input type="email" id="login-email" required autocomplete="username" />
        <label>Password</label>
        <input type="password" id="login-password" required autocomplete="current-password" />
        <div id="login-error" class="error-text"></div>
        <button type="submit" class="btn btn-primary btn-full">Sign In</button>
      </form>
    </div>`;
  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button"), err = document.getElementById("login-error");
    err.textContent = ""; btn.disabled = true;
    const { error } = await signIn(document.getElementById("login-email").value.trim(), document.getElementById("login-password").value);
    if (error) { err.textContent = error.message; btn.disabled = false; }
  });
}

function renderNoAccess() {
  try { localStorage.setItem("grc-last-tool", "profiles"); } catch {}
  shell("", `<div class="card dash-empty dash-noaccess">${I.lock}<h3>No access to Guest Dashboard</h3><p>Ask an admin to tick Guest Dashboard for you under Account, Team and access.</p><p style="margin-top:14px"><a href="../profiles/" class="btn">Go to Applicants CRM</a></p></div>`);
}

async function renderOverview(seq) {
  const main = shell("overview", `<div class="loading">Loading…</div>`);
  let s;
  try { s = await dashboardSummary(); } catch (e) { s = { error: e.message }; }
  if (seq !== renderSeq) return;
  const head = `<div class="page-header"><div><h1>Guest Dashboard</h1><p class="muted">The GR GT buyer list from the FileMaker (GIH) export: Website Handraiser, My GR Account and My GR Ready to Buy.</p></div></div>`;
  if (s.error) { main.innerHTML = head + `<div class="card dash-empty"><h3>Couldn't load the dashboard</h3><p>${escapeHtml(s.error)}</p></div>`; return; }
  if (!s.ready) { main.innerHTML = head + `<div class="card dash-empty">${I.chart}<h3>Almost ready</h3><p>Run the Guest Dashboard SQL in Supabase first, then refresh this page.</p></div>`; return; }
  const tile = (n, label, cls = "") => `<div class="dash-tile ${cls}"><div class="big">${fmt0(n)}</div><div class="tl">${label}</div></div>`;
  main.innerHTML = head + `
    <div class="dash-tiles">${tile(s.people, "People on the list")}${tile(s.l1, "Level 1 · Website Handraiser", "l1")}${tile(s.l2, "Level 2 · My GR Account", "l2")}${tile(s.l3, "Level 3 · My GR Ready to Buy", "l3")}</div>
    ${s.people ? `<p class="muted">Last import ${escapeHtml(fmtDate(s.lastImport?.created_at))}${s.lastImport?.imported_by_name ? ` by ${escapeHtml(s.lastImport.imported_by_name)}` : ""}.</p>`
      : `<div class="card dash-empty">${I.chart}<h3>No buyer list data yet</h3><p>Trends, geography and the people list will appear here once the first FileMaker export is imported. The import is the next step being built.</p></div>`}`;
}

async function render() {
  const seq = ++renderSeq, route = parseRoute();
  const session = await getSession();
  if (seq !== renderSeq) return;
  if (!session) { if (route.name !== "login") { window.location.hash = "#/login"; return; } return renderLogin(); }
  if (route.name === "login") { window.location.hash = "#/"; return; }
  if (!currentProfile) currentProfile = await getCurrentProfile();
  if (seq !== renderSeq) return;
  if (!canOpenDashboard(currentProfile)) return renderNoAccess();
  return renderOverview(seq);
}

window.addEventListener("hashchange", render);
// Never await Supabase calls inside the auth callback (supabase-js holds its lock); defer instead.
onAuthChange((event) => setTimeout(async () => {
  if (event === "SIGNED_IN") { currentProfile = await getCurrentProfile(); render(); }
  else if (event === "SIGNED_OUT") { currentProfile = null; window.location.hash = "#/login"; render(); }
}, 0));
render();
