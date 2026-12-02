// Every Guest Dashboard database call. Reads only its own tables (dashboard_*) and the
// signed in user's own login row; it shares no guest data with the CRM or Applicants CRM.
import { supabase } from "./supabase-client.js?v=202612021826";

export const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password });
export const signOut = () => supabase.auth.signOut();
export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}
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
// Admins always have the dashboard; everyone else needs the Guest Dashboard box ticked.
export const canOpenDashboard = (p) => !!p && (p.is_admin === true || p.dashboard_access === true);

const missing = (e) => /dashboard_(records|imports)|completed_at|schema cache|does not exist/i.test(e?.message || "");
const PAGE = 1000;

// The rows of the latest finished import, as the dashboard reads them.
// { missing: true } until the Guest Dashboard SQL has been run.
export async function loadRecords() {
  const { data: imps, error } = await supabase.from("dashboard_imports").select("*")
    .not("completed_at", "is", null).is("undone_at", null).order("completed_at", { ascending: false }).limit(1);
  if (error) { if (missing(error)) return { missing: true }; throw error; }
  const imp = (imps || [])[0];
  if (!imp) return { objs: [], imp: null };
  const { count, error: cErr } = await supabase.from("dashboard_records").select("id", { count: "exact", head: true }).eq("import_id", imp.id);
  if (cErr) { if (missing(cErr)) return { missing: true }; throw cErr; }
  const pages = Math.ceil((count || 0) / PAGE), out = new Array(pages);
  for (let i = 0; i < pages; i += 6) {
    await Promise.all(Array.from({ length: Math.min(6, pages - i) }, async (_, k) => {
      const p = i + k;
      const { data, error: e } = await supabase.from("dashboard_records").select("rec").eq("import_id", imp.id).order("id").range(p * PAGE, p * PAGE + PAGE - 1);
      if (e) throw e;
      out[p] = (data || []).map((r) => r.rec);
    }));
  }
  return { objs: out.flat(), imp };
}

// Admins only: saves a cleaned export for everyone. The new rows go in first and the import is
// marked complete before the older rows are removed, so a failed import leaves the old list in place.
export async function saveImport({ file_name, rows, people_count, found_count, rtd_removed, data_through }, onProgress) {
  const me = await getCurrentProfile();
  const { data: imp, error } = await supabase.from("dashboard_imports").insert({
    file_name, row_count: rows.length, people_count, found_count, rtd_removed, data_through,
    imported_by: me?.id || null, imported_by_name: me?.full_name || null,
  }).select().single();
  if (error) throw new Error(missing(error) ? "Run the Guest Dashboard SQL in Supabase first." : error.message);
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
  await supabase.from("dashboard_records").delete().neq("import_id", imp.id);
  return imp;
}
