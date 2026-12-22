// Sign in safety shared by all three tools (Rob, Dec 2026):
//  1. Idle sign out: a login ends after IDLE_HOURS with no clicks, typing or scrolling in any of the
//     tools on that computer. The time of the last activity is kept in localStorage, so it also
//     applies when the laptop was closed or asleep. A login with no recorded activity counts as idle.
//  2. Export history: sendExport() records downloads, copies and PDFs through log_export()
//     (EXPORT HISTORY SQL). Never pass guest names in it. If it fails, the export still goes ahead.
export const IDLE_HOURS = 12;
const LIMIT = IDLE_HOURS * 3600 * 1000, KEY = "grc-last-active", NOTE = "grc-idle-out";
let mem = 0, lastWrite = 0, watching = false, ending = null;

const lastActive = () => { try { return Number(localStorage.getItem(KEY)) || mem; } catch { return mem; } };
export function markActive() {
  mem = lastWrite = Date.now();
  try { localStorage.setItem(KEY, String(mem)); } catch { /* kept in memory */ }
}
export const isIdle = () => Date.now() - lastActive() > LIMIT;

// The Sales Dashboard keeps a copy of the buyer list in the browser; it goes when the login does.
export function clearLocalData() { try { indexedDB.deleteDatabase("grc-guest-dashboard"); } catch { /* none */ } }

function endIdleSession(supabase) {
  ending ||= (async () => {
    try { sessionStorage.setItem(NOTE, "1"); } catch { /* no message */ }
    clearLocalData();
    try { await supabase.auth.signOut({ scope: "local" }); } catch { /* offline: cleared below */ }
    try { Object.keys(localStorage).filter((k) => /^sb-.+-auth-token/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch { /* none */ }
  })();
  return ending;
}

// The current login, or null when there is none or it has been idle too long.
export async function activeSession(supabase) {
  if (ending) { await ending; ending = null; }
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  if (isIdle()) { await endIdleSession(supabase); ending = null; showNote(); return null; }
  watch(supabase);
  return data.session;
}

function watch(supabase) {
  if (watching) return;
  watching = true;
  const check = async () => {
    if (!isIdle()) return false;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return false; // already on the sign in page
    await endIdleSession(supabase);
    window.location.reload();
    return true;
  };
  const onUse = () => { if (isIdle()) check(); else if (Date.now() - lastWrite > 30000) markActive(); };
  ["pointerdown", "keydown", "wheel", "touchstart"].forEach((e) => window.addEventListener(e, onUse, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
  setInterval(check, 60000);
}

function showNote() {
  try { if (!sessionStorage.getItem(NOTE)) return; sessionStorage.removeItem(NOTE); } catch { return; }
  const d = document.createElement("div");
  d.setAttribute("role", "status");
  d.style.cssText = "position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:99999;max-width:calc(100vw - 32px);background:#1b1b1f;color:#f2f2f3;border:1px solid #3a3a40;border-left:3px solid #e0263c;border-radius:9px;padding:12px 16px;font:500 14px/1.45 Inter,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.45)";
  d.textContent = `Please sign in again. For security, logins end after ${IDLE_HOURS} hours without activity.`;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 12000);
}
showNote(); // after the reload that follows an idle sign out

export function sendExport(supabase, tool, what, rows = null, detail = "") {
  try { supabase.rpc("log_export", { p_tool: tool, p_what: what, p_rows: Number.isFinite(rows) ? rows : null, p_detail: detail || null }).then(() => {}, () => {}); } catch { /* the export goes ahead */ }
}
