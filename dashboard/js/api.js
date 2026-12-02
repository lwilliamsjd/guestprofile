// Every Guest Dashboard database call. Reads only its own tables (dashboard_*) and the
// signed in user's own login row; it shares no guest data with the CRM or Applicants CRM.
import { supabase } from "./supabase-client.js?v=202612021754";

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

// Headline counts. Returns { ready: false } until the Guest Dashboard SQL has been run.
export async function dashboardSummary() {
  const count = (q) => q.then(({ count, error }) => { if (error) throw error; return count || 0; });
  try {
    const base = () => supabase.from("dashboard_people").select("id", { count: "exact", head: true });
    const [people, l1, l2, l3] = await Promise.all([
      count(base()),
      count(base().eq("highest_level", "L1")),
      count(base().eq("highest_level", "L2")),
      count(base().eq("highest_level", "L3")),
    ]);
    const { data: last } = await supabase.from("dashboard_imports").select("created_at, file_name, imported_by_name").is("undone_at", null).order("created_at", { ascending: false }).limit(1);
    return { ready: true, people, l1, l2, l3, lastImport: (last || [])[0] || null };
  } catch (e) {
    if (/dashboard_(people|imports)|schema cache|does not exist/i.test(e.message || "")) return { ready: false };
    throw e;
  }
}
