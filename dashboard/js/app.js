// Sales Dashboard: the third tool (Rob's buyer list dashboard). Same login as the CRM and
// Guest Tracker, but its own data and its own access (Team and access → Sales Dashboard).
// This file signs the person in and checks access, then loads the screens (buyerlist.js).
import * as api from "./api.js?v=202612082259";

const gate = document.getElementById("gate");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
let started = false;

function showLogin() {
  gate.hidden = false;
  gate.innerHTML = `<div class="gate"><form class="gate-card" id="login-form">
    <h1><i></i>Portal</h1><p>Sign in to continue.</p>
    <label for="lg-email">Email</label><input type="email" id="lg-email" required autocomplete="username">
    <label for="lg-pw">Password</label><input type="password" id="lg-pw" required autocomplete="current-password">
    <div class="gate-err" id="lg-err"></div>
    <button type="submit" class="btn red">Sign In</button></form></div>`;
  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button"), err = document.getElementById("lg-err");
    err.textContent = ""; btn.disabled = true;
    const { error } = await api.signIn(document.getElementById("lg-email").value.trim(), document.getElementById("lg-pw").value);
    if (error) { err.textContent = error.message; btn.disabled = false; }
  });
}

function showNoAccess(p) {
  try { localStorage.setItem("grc-last-tool", "profiles"); } catch {}
  gate.hidden = false;
  gate.innerHTML = `<div class="gate"><div class="gate-card"><h1><i></i>No access</h1>
    <p>${esc(p.full_name || "This login")} can't open Sales Dashboard yet. Ask an admin to tick Sales Dashboard for you under Account, Team and access.</p>
    <a class="btn red" href="../profiles/">Go to Guest Tracker</a>
    <button type="button" class="btn ghost" id="lg-out">Log Out</button></div></div>`;
  document.getElementById("lg-out").addEventListener("click", () => api.signOut());
}

async function boot() {
  const session = await api.getSession();
  if (!session) return showLogin();
  const profile = await api.getCurrentProfile();
  if (!api.canOpenDashboard(profile)) return showNoAccess(profile);
  if (started) return;
  started = true;
  try { localStorage.setItem("grc-last-tool", "dashboard"); } catch {}
  window.GRC = { api, profile, isAdmin: profile.is_admin === true, signOut: () => api.signOut() };
  // Sitewide search (all tools). Ctrl+K stays on this page's own people search.
  try {
    const ss = await import("../../crm/js/sitesearch.js?v=202612082259");
    ss.initSiteSearch({ supabase: api.supabase, getProfile: () => profile, tool: "dashboard", ctrlK: false });
    window.GRC.siteSearchButton = () => ss.triggerHtml(false, "Whole site");
  } catch (e) { /* the page still works without it */ }
  gate.hidden = true; gate.innerHTML = "";
  document.getElementById("topbar").hidden = false;
  document.getElementById("view").hidden = false;
  await import("./buyerlist.js?v=202612082259");
}

// Never await Supabase calls inside the auth callback (supabase-js holds its lock); defer instead.
api.onAuthChange((event) => setTimeout(() => {
  if (event === "SIGNED_IN" && !started) boot();
  else if (event === "SIGNED_OUT") window.location.reload();
}, 0));
boot();
