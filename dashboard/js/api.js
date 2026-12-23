// Every Sales Dashboard database call. Reads only its own tables (dashboard_*) and the
// signed in user's own login row; it shares no guest data with the CRM or Guest Tracker, except the
// Level 3 hand off list (level3_handoffs) that Guest Tracker → Level 3 Data reads.
import { supabase } from "./supabase-client.js?v=202612231903";
import { activeSession, markActive, sendExport } from "../../crm/js/security.js?v=202612231903";
export { supabase };

export const signIn = (email, password) => (markActive(), supabase.auth.signInWithPassword({ email, password }));
export const signOut = () => { clearCache(); return supabase.auth.signOut(); };
export const getSession = () => activeSession(supabase);
export const logExport = (what, rows, detail) => sendExport(supabase, "Sales Dashboard", what, rows, detail);
export function onAuthChange(cb) {
  const { data } = supabase.auth.onAuthStateChange((event, session) => cb(event, session));
  return () => data.subscription.unsubscribe();
}
export async function getCurrentProfile() {
  const session = await getSession();
  if (!session) return null;
  const { data, error } = await supabase.from("profiles").select("*").eq("id", session.user.id).single();
  if (error) return { id: session.user.id, full_name: session.user.email, email: session.user.email, is_admin: false };
  return data;
}
// Admins always have the dashboard; everyone else needs the Sales Dashboard box ticked.
export const canOpenDashboard = (p) => !!p && (p.is_admin === true || p.dashboard_access === true);

const missing = (e) => /dashboard_(records|imports)|completed_at|schema cache|does not exist/i.test(e?.message || "");
const PAGE = 1000;

// The rows of the latest finished import, as the dashboard reads them.
// { missing: true } until the Sales Dashboard SQL has been run.
// The list is cached in this browser (IndexedDB) under its import id, so after the first
// load the page only asks the database which import is current. Cleared on sign out.
const IDB = "grc-guest-dashboard", STORE = "lists";
function idb() {
  return new Promise((res) => {
    try {
      const rq = indexedDB.open(IDB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => res(null);
    } catch (e) { res(null); }
  });
}
async function cacheGet(key) {
  const db = await idb(); if (!db) return null;
  return new Promise((res) => {
    try { const g = db.transaction(STORE).objectStore(STORE).get(key); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); }
    catch (e) { res(null); }
  });
}
export async function cachePut(key, objs) {
  const db = await idb(); if (!db) return;
  return new Promise((res) => {
    try { const t = db.transaction(STORE, "readwrite"), st = t.objectStore(STORE); st.clear(); st.put(objs, key); t.oncomplete = t.onerror = t.onabort = () => res(); }
    catch (e) { res(); }
  });
}
export function clearCache() { try { indexedDB.deleteDatabase(IDB); } catch (e) {} }

// Tries a read up to 3 times, waiting a little longer each time (a busy moment on the server passes).
async function retry(fn) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) { if (i >= 2) throw e; await new Promise((r) => setTimeout(r, 600 * (i + 1) ** 2)); }
  }
}

export async function loadRecords() {
  const { data: imps, error } = await supabase.from("dashboard_imports").select("*")
    .not("completed_at", "is", null).is("undone_at", null).order("completed_at", { ascending: false }).limit(1);
  if (error) { if (missing(error)) return { missing: true }; throw error; }
  const imp = (imps || [])[0];
  if (!imp) { clearCache(); return { objs: [], imp: null }; }
  const key = String(imp.id), hit = await cacheGet(key);
  if (Array.isArray(hit) && hit.length === imp.row_count) return { objs: hit, imp, cached: true };
  // Supabase sends at most 1000 rows per request, so the list comes in pages. Each page asks for its own
  // span of ids and goes straight to those rows. (Skipping with an offset re-read everything before the
  // page, for every page at once, and timed out as the list grew.) A few at a time, with retries.
  const edge = (asc) => retry(async () => {
    const { data, error: e } = await supabase.from("dashboard_records").select("id").eq("import_id", imp.id).order("id", { ascending: asc }).limit(1);
    if (e) throw e;
    return data?.[0]?.id;
  });
  const [lo, hi] = await Promise.all([edge(true), edge(false)]);
  const out = [];
  if (lo != null) {
    const pages = Math.floor((hi - lo) / PAGE) + 1;
    let next = 0;
    const worker = async () => {
      while (next < pages) {
        const p = next++;
        out[p] = await retry(async () => {
          const { data, error: e } = await supabase.from("dashboard_records").select("rec").eq("import_id", imp.id)
            .gte("id", lo + p * PAGE).lt("id", lo + (p + 1) * PAGE).order("id").limit(PAGE);
          if (e) throw e;
          return (data || []).map((r) => r.rec);
        });
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
  }
  const objs = out.flat();
  if (objs.length === imp.row_count) cachePut(key, objs);
  return { objs, imp };
}

// Admins only: saves a cleaned export for everyone. The new rows go in first and the import is
// marked complete before the older rows are removed, so a failed import leaves the old list in place.
export async function saveImport({ file_name, rows, people_count, found_count, rtd_removed, data_through }, onProgress) {
  const me = await getCurrentProfile();
  const { data: imp, error } = await supabase.from("dashboard_imports").insert({
    file_name, row_count: rows.length, people_count, found_count, rtd_removed, data_through,
    imported_by: me?.id || null, imported_by_name: me?.full_name || null,
  }).select().single();
  if (error) throw new Error(missing(error) ? "Run the Sales Dashboard SQL in Supabase first." : error.message);
  try {
    const CHUNK = 500;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const { error: e } = await supabase.from("dashboard_records").insert(rows.slice(i, i + CHUNK).map((rec) => ({ import_id: imp.id, rec })));
      if (e) throw e;
      onProgress?.(Math.min(i + CHUNK, rows.length), rows.length);
    }
    const done = new Date().toISOString();
    const { error: e2 } = await supabase.from("dashboard_imports").update({ completed_at: done }).eq("id", imp.id);
    if (e2) throw e2;
    imp.completed_at = done;
  } catch (e) {
    await supabase.from("dashboard_imports").delete().eq("id", imp.id); // its rows go with it
    throw new Error("The import didn't finish, so nothing changed: " + (e.message || e));
  }
  // who was on the previous list but is missing from this one (kept for review), then tidy up
  imp.dropped = await checkDropoffs();
  await pruneOldRecords(imp.id);
  await cachePut(String(imp.id), rows);
  return imp;
}

// Removes the older lists' rows. One big delete ran past the 8 second limit and failed silently,
// so this goes in batches through the SALES DASHBOARD: REMOVE OLDER LISTS IN BATCHES SQL; until
// that has run it falls back to one delete per older import.
async function pruneOldRecords(keepId) {
  for (let i = 0, failed = 0; i < 100; i++) {
    const { data: left, error } = await supabase.rpc("dashboard_prune_old_records");
    if (!error) { if (!left) return; continue; }
    if (!/dashboard_prune_old_records|function|schema cache/i.test(error.message || "")) { if (++failed > 3) return; await new Promise((r) => setTimeout(r, 1500)); continue; }
    const { data: old } = await supabase.from("dashboard_imports").select("id").neq("id", keepId);
    for (const o of old || []) await supabase.from("dashboard_records").delete().eq("import_id", o.id);
    return;
  }
}

// People on the previous list who are missing from the new one go to dashboard_dropped for an
// admin to review. Returns how many newly dropped off (0 until the KEEP THE LAST 3 LISTS SQL has run).
// Tries twice (the second run is quicker once the lists are in memory); null = it could not run.
async function checkDropoffs() {
  try { await supabase.rpc("dashboard_refresh_stats"); } catch { /* only makes the check quicker */ }
  for (let i = 0; i < 2; i++) {
    try {
      const { data, error } = await supabase.rpc("dashboard_check_dropoffs");
      if (!error) return data || 0;
      if (/dashboard_check_dropoffs|schema cache/i.test(error.message || "")) return 0; // SQL not run yet
    } catch { /* try again */ }
  }
  return null;
}
const noDropped = (e) => /dashboard_dropped|schema cache|does not exist/i.test(e?.message || "");
// [] with .missing = true until the KEEP THE LAST 3 LISTS SQL has been run.
export async function listDropped() {
  const { data, error } = await supabase.from("dashboard_dropped").select("*").order("detected_at", { ascending: false });
  if (error) { const out = []; out.missing = noDropped(error); out.error = out.missing ? "" : error.message; return out; }
  return data || [];
}
export async function reviewDropped(id, profile, reviewed = true) {
  const { data, error } = await supabase.from("dashboard_dropped")
    .update(reviewed ? { status: "reviewed", reviewed_by_name: profile?.full_name || null, reviewed_at: new Date().toISOString() } : { status: "open", reviewed_by_name: null, reviewed_at: null })
    .eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}
// For a Right to Delete request: removes the person from the dropped off list for good.
export async function deleteDropped(id) {
  const { error } = await supabase.from("dashboard_dropped").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// Saves this import's Level 3 list (the hand off to Guest Tracker) so the Level 3 review can be
// reopened later by anyone with Sales Dashboard access. Returns its id, or null until the
// "LEVEL 3 HAND OFF: SAVED FOR LATER REVIEW" SQL has been run.
export async function saveLevel3Handoff(file_name, rows) {
  const me = await getCurrentProfile();
  const { data, error } = await supabase.from("level3_handoffs")
    .insert({ file_name, rows, people: rows.length, created_by_name: me?.full_name || null }).select("id").single();
  return error ? null : data?.id || null;
}

// ----- Dealer list for the map overlay (dashboard_dealers; admins change it) -----
const noDealers = (e) => /dashboard_dealers|schema cache|does not exist/i.test(e?.message || "");
// [] with .missing = true until the DEALER LIST SQL has been run.
export async function listDealers() {
  const { data, error } = await supabase.from("dashboard_dealers").select("id, name, city, state, zip").order("name");
  if (error) { const out = []; out.missing = noDealers(error); out.error = out.missing ? "" : error.message; return out; }
  return data || [];
}
export async function addDealers(rows, profile) {
  const { data, error } = await supabase.from("dashboard_dealers")
    .insert(rows.map((r) => ({ name: r.name, city: r.city || null, state: r.state || null, zip: r.zip || null, created_by: profile?.id || null, created_by_name: profile?.full_name || null })))
    .select("id, name, city, state, zip");
  if (error) throw new Error(noDealers(error) ? "Run the DEALER LIST SQL in Supabase first." : error.message);
  return data || [];
}
export async function deleteDealer(id) {
  const { error } = await supabase.from("dashboard_dealers").delete().eq("id", id);
  if (error) throw error;
}
export async function deleteAllDealers() {
  const { error } = await supabase.from("dashboard_dealers").delete().not("id", "is", null);
  if (error) throw error;
}
// Participating dealers from the Concierge CRM (dealership, city, state, ZIP), for a one click add.
export async function crmDealers() {
  const { data, error } = await supabase.rpc("dealer_locations");
  if (error) throw error;
  return (data || []).map((d) => ({ name: d.dealership, city: d.city || "", state: d.state || "", zip: String(d.zip || "") }));
}
