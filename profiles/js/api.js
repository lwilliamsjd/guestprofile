import { supabase } from "./supabase-client.js?v=202612281023";
import { activeSession, markActive, clearLocalData, sendExport } from "../../crm/js/security.js?v=202612281023";

// ---------- auth ----------
export async function signIn(email, password) {
  markActive(); // before signing in, so the new login does not count as idle
  return supabase.auth.signInWithPassword({ email, password });
}
export async function signOut() {
  clearLocalData();
  return supabase.auth.signOut();
}
export const getSession = () => activeSession(supabase);
export const logExport = (what, rows, detail) => sendExport(supabase, "Guest Tracker", what, rows, detail);
// Login history (admins only; LOGIN HISTORY SQL)
export async function listLogins(limit = 200) {
  const { data, error } = await supabase.rpc("login_history", { p_limit: limit });
  if (error) throw error;
  return data || [];
}
// Export history (admins only; EXPORT HISTORY SQL)
export async function listExports(limit = 200) {
  const { data, error } = await supabase.from("export_log").select("*").order("at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data || [];
}
export function onAuthChange(cb) {
  return supabase.auth.onAuthStateChange((_event, session) => cb(session));
}
// Team list with CRM access, for the admin "Team access" box.
export async function listTeamAccess() {
  const { data, error } = await supabase.from("profiles").select("*").order("full_name");
  if (error) throw error;
  return data || [];
}
export async function setUserAccess(userId, level) {
  const { error } = await supabase.rpc("set_user_access", { p_user: userId, p_level: level });
  if (error) throw new Error(/set_user_access/.test(error.message) ? "Run crm-access.sql in Supabase first." : error.message);
}
// Creates a login through the admin-users Edge Function (needs the service key, so it can't run in the browser).
// Sales Dashboard checkbox in Team and access (admins only).
export async function setDashboardAccess(userId, on) {
  const { error } = await supabase.rpc("set_dashboard_access", { p_user: userId, p_access: !!on });
  if (error) throw new Error(/set_dashboard_access/.test(error.message) ? "Run the Sales Dashboard SQL in Supabase first." : error.message);
}
export async function createUserLogin({ full_name, email, password, level }) {
  return callAdminUsers({ full_name, email, password, level }, "Couldn't create the login");
}
// Sets a new temporary password for a user who forgot theirs (admins only, same Edge Function).
export async function resetUserPassword(userId, password) {
  const redeploy = "The admin-users function needs its latest code before it can reset passwords. Redeploy it in Supabase (Edge Functions → admin-users → Code).";
  let r;
  try { r = await callAdminUsers({ action: "reset_password", user_id: userId, password }, "Couldn't reset the password"); }
  catch (e) { throw /valid email|their name/i.test(e.message) ? new Error(redeploy) : e; }
  if (!r?.ok) throw new Error(redeploy);
  return r;
}
async function callAdminUsers(body, fallback) {
  const { data, error } = await supabase.functions.invoke("admin-users", { body });
  if (error) {
    let msg = "";
    try { msg = (await error.context.json()).error; } catch {}
    let status = 0;
    try { status = error.context?.status || 0; } catch {}
    if (!msg && status === 404) msg = "Supabase can't find a function named admin-users. Check the name on the Edge Functions page.";
    if (!msg && /Failed to send/i.test(error.message || "")) msg = "Couldn't reach the admin-users function (blocked before it answered). Redeploy it with the latest code.";
    if (!msg && status) msg = `The admin-users function answered with an error (${status}). Check its Logs tab in Supabase.`;
    throw new Error(msg || error.message || fallback);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}
export async function getCurrentProfile() {
  const session = await getSession();
  if (!session) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .single();
  if (error) return { id: session.user.id, full_name: session.user.email, email: session.user.email, is_admin: false, job_title: "" };
  return data;
}
export async function setDisplayName(name) {
  const { error } = await supabase.rpc("set_display_name", { new_name: name });
  if (error) throw error;
}
export async function setJobTitle(title) {
  const { error } = await supabase.rpc("set_job_title", { new_title: title });
  if (error) throw error;
}
export async function changePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

// ---------- applicants ----------
export async function listApplicants() {
  const { data, error } = await supabase
    .from("applicants")
    .select("*")
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data;
}
export async function getApplicant(id) {
  const { data, error } = await supabase.from("applicants").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}
// ME List on applicants needs the APPLICANT ME LIST SQL
const meErr = (error) => (/me_list/.test(error.message || "") ? new Error("Run the APPLICANT ME LIST SQL in Supabase first to save ME List.")
  : /ag_list/.test(error.message || "") ? new Error("Run the AG LIST SQL in Supabase first to save AG List.")
  : /delivery_interest/.test(error.message || "") ? new Error("Run the DELIVERY INTEREST SQL in Supabase first to save Delivery Interest.")
  : /occupation/.test(error.message || "") ? new Error("Run the APPLICANT OCCUPATION SQL in Supabase first to save Employment / Occupation.")
  : /future_gr_lead/.test(error.message || "") ? new Error("Run the FUTURE GR LEAD SQL in Supabase first to save Future GR Lead.") : error);
// Inquiry tags (ME List, AG List, LFA Owner, AG Approved, Do Not Contact) from the inquiries moved to this profile, for the PDF
export async function applicantInquiryTags(applicantId) {
  const { data, error } = await supabase.from("inquiries").select("*").eq("applicant_id", applicantId);
  if (error) return [];
  return data || [];
}
export async function createApplicant(fields, profile) {
  fields = { ...fields }; const fromInq = fields._fromInquiry; delete fields._fromInquiry;
  const row = (f) => ({ ...f, created_by: profile.id, created_by_name: profile.full_name, updated_by: profile.id, updated_by_name: profile.full_name });
  let { data, error } = await supabase.from("applicants").insert(row(fields)).select().single();
  if (error && /me_list|ag_list/.test(error.message || "") && (fields.me_list || fields.ag_list) && fromInq) {
    // started from an ME List / AG List inquiry before the SQL ran: save the profile without the tags rather than failing
    const { me_list, ag_list, ...rest } = fields;
    ({ data, error } = await supabase.from("applicants").insert(row(rest)).select().single());
  }
  if (error) throw meErr(error);
  return data;
}
export async function updateApplicant(id, fields, profile, expectedUpdatedAt) {
  // refuse to overwrite a teammate's newer save
  if (expectedUpdatedAt) {
    const { data: cur } = await supabase.from("applicants").select("updated_at, updated_by_name").eq("id", id).single();
    if (cur && new Date(cur.updated_at).getTime() > new Date(expectedUpdatedAt).getTime() + 500) {
      const err = new Error(`${cur.updated_by_name || "A teammate"} saved this profile while you were editing.`);
      err.code = "CONFLICT";
      throw err;
    }
  }
  const { data, error } = await supabase
    .from("applicants")
    .update({ ...fields, updated_by: profile.id, updated_by_name: profile.full_name })
    .eq("id", id)
    .select()
    .single();
  if (error) throw meErr(error);
  return data;
}
export async function trashApplicant(id) {
  const { error } = await supabase.from("applicants").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}
export async function listTrash() {
  const { data, error } = await supabase.from("applicants").select("id, name, deleted_at").not("deleted_at", "is", null).order("deleted_at", { ascending: false });
  if (error) throw error;
  return data;
}
export async function restoreApplicant(id) {
  const { error } = await supabase.from("applicants").update({ deleted_at: null }).eq("id", id);
  if (error) throw error;
}
export async function deleteApplicantForever(id) {
  const photo = await getApplicantPhotoRow(id).catch(() => null);
  const { error } = await supabase.from("applicants").delete().eq("id", id);
  if (error) throw error;
  if (photo?.path) await supabase.storage.from(PHOTO_BUCKET).remove([photo.path]).catch(() => {});
}

// ---------- applicant photo (Outputs page / Buyer Profile PDF) ----------
const PHOTO_BUCKET = "applicant-photos";
async function getApplicantPhotoRow(applicantId) {
  const { data, error } = await supabase.from("applicant_photos").select("*").eq("applicant_id", applicantId).maybeSingle();
  if (error) throw error;
  return data;
}
// Returns { url (data URL, so it prints), uploaded_by_name, uploaded_at } or null. Null until the SQL is run.
export async function getApplicantPhoto(applicantId) {
  let row;
  try { row = await getApplicantPhotoRow(applicantId); } catch { return null; }
  if (!row) return null;
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).download(row.path);
  if (error || !data) return null;
  const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(data); });
  return url ? { url, uploaded_by_name: row.uploaded_by_name, uploaded_at: row.uploaded_at } : null;
}
export async function saveApplicantPhoto(applicantId, blob, profile) {
  const old = await getApplicantPhotoRow(applicantId);
  const path = `${applicantId}/${Date.now()}.jpg`;
  const { error: upErr } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (upErr) throw upErr;
  const { error } = await supabase.from("applicant_photos").upsert({ applicant_id: applicantId, path, uploaded_by: profile.id, uploaded_by_name: profile.full_name, uploaded_at: new Date().toISOString() });
  if (error) { await supabase.storage.from(PHOTO_BUCKET).remove([path]).catch(() => {}); throw error; }
  if (old?.path && old.path !== path) await supabase.storage.from(PHOTO_BUCKET).remove([old.path]).catch(() => {});
}
export async function removeApplicantPhoto(applicantId) {
  const old = await getApplicantPhotoRow(applicantId);
  if (!old) return;
  const { error } = await supabase.from("applicant_photos").delete().eq("applicant_id", applicantId);
  if (error) throw error;
  await supabase.storage.from(PHOTO_BUCKET).remove([old.path]).catch(() => {});
}

// ---------- notifications (shared with the CRM: one bell, per person) ----------
export async function listMyNotifications(userId, limit = 150) {
  let r = await supabase.from("notifications").select("*, meisters(name, deleted_at), inquiries(name)").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit);
  if (r.error) r = await supabase.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit);
  if (r.error) throw r.error;
  return (r.data || []).filter((n) => !n.meisters || !n.meisters.deleted_at);
}
export async function countMyUnread(userId) {
  const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  return error ? 0 : count || 0;
}
export async function markNotificationRead(id) {
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
}
export async function markAllNotificationsRead(userId) {
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  if (error) throw error;
}
export async function markInquiryNotificationsRead(userId, inquiryId) {
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).eq("inquiry_id", inquiryId).is("read_at", null);
}
export function subscribeMyNotifications(userId, cb) {
  const ch = supabase.channel("my-notifications")
    .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, (p) => cb(p))
    .subscribe();
  return () => supabase.removeChannel(ch);
}

export function subscribeApplicants(cb, onStatus) {
  const ch = supabase
    .channel("applicants-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "applicants" }, (p) => cb(p))
    .subscribe((status) => onStatus && onStatus(status));
  return () => supabase.removeChannel(ch);
}

// ---------- who has which profile open (live, nothing stored) ----------
let presenceCh = null;
let presenceMeta = { name: "", applicant: null };
export function joinPresence(profile, onSync) {
  if (presenceCh) return;
  presenceMeta.name = profile.full_name;
  presenceCh = supabase.channel("who-is-editing", { config: { presence: { key: profile.id } } });
  presenceCh
    .on("presence", { event: "sync" }, () => onSync(presenceCh.presenceState()))
    .subscribe(async (status) => { if (status === "SUBSCRIBED") await presenceCh.track({ ...presenceMeta }); });
}
export function setEditing(applicantId) {
  if (presenceMeta.applicant === applicantId) return;
  presenceMeta.applicant = applicantId;
  if (presenceCh) presenceCh.track({ ...presenceMeta }).catch(() => {});
}
export function leavePresence() {
  if (presenceCh) { supabase.removeChannel(presenceCh); presenceCh = null; }
  presenceMeta.applicant = null;
}

// ---------- team ----------
export async function listTeam() {
  const { data, error } = await supabase.from("profiles").select("id, full_name, job_title").order("full_name");
  if (error) return [];
  return data;
}

// ---------- change history ----------
export async function listChanges(applicantId) {
  const { data, error } = await supabase
    .from("applicant_changes")
    .select("*")
    .eq("applicant_id", applicantId)
    .order("changed_at", { ascending: false });
  if (error) return [];
  return data;
}
export async function addChange(applicantId, changes, profile) {
  if (!changes || !changes.length) return null;
  const { data, error } = await supabase.from("applicant_changes").insert({
    applicant_id: applicantId,
    changed_by: profile.id,
    changed_by_name: profile.full_name,
    changes,
  }).select("id").single();
  if (error) { console.warn("History not recorded:", error.message); return null; }
  return data.id;
}
// one editing session = one history entry, kept up to date as autosave runs
export async function updateChange(id, changes) {
  const { error } = await supabase.from("applicant_changes").update({ changes, changed_at: new Date().toISOString() }).eq("id", id);
  if (error) console.warn("History not updated:", error.message);
  return !error;
}

// ---------- backups ----------
export async function markExported() {
  const { error } = await supabase.rpc("mark_exported");
  if (error) console.warn("Export not recorded:", error.message);
}
export async function lastExportAt() {
  const { data, error } = await supabase
    .from("profiles")
    .select("last_export_at, full_name")
    .not("last_export_at", "is", null)
    .order("last_export_at", { ascending: false })
    .limit(1);
  if (error || !data || !data.length) return null;
  return data[0];
}

// ---------- inquiries (guests who reach out to us directly, not through a dealer) ----------
const NO_INQ = "The Inquiries list needs its database update. Run the INQUIRIES block of sql/schema.sql in Supabase first.";
const inqErr = (error) => (/was_referral|inquiries_source_check/.test(error.message || "") ? new Error("Run the REFERRALS SQL in Supabase first.")
  : /lfa_owner|me_list/.test(error.message || "") ? new Error("Run the INQUIRY TAGS SQL in Supabase first to save LFA Owner and ME List.")
  : /ag_list/.test(error.message || "") ? new Error("Run the AG LIST SQL in Supabase first to save AG List.")
  : /inquiries/.test(error.message || "") && /exist|schema cache|relation/i.test(error.message || "") ? new Error(NO_INQ) : error);
// Many at once (the Level 3 Data import). Rows go in chunks so a big file doesn't time out.
export async function createInquiries(rows, profile) {
  const out = [];
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200).map((f) => ({ ...f, created_by: profile.id, created_by_name: profile.full_name, updated_by_name: profile.full_name }));
    const { data, error } = await supabase.from("inquiries").insert(chunk).select();
    if (error) throw inqErr(error);
    out.push(...(data || []));
  }
  return out;
}
// Undo the most recent Level 3 import (the database checks it's the latest and who's asking).
export async function undoInquiryImport(batch) {
  // returns { deleted, kept, unmarked }
  const { data, error } = await supabase.rpc("undo_inquiry_import", { p_batch: batch });
  if (error) throw new Error(/undo_inquiry_import|function/i.test(error.message) && /exist|find/i.test(error.message) ? "Run level-3-undo.sql in Supabase first." : error.message);
  if (data?.paths?.length) await supabase.storage.from("inquiry-files").remove(data.paths).catch(() => {});
  return data || { deleted: 0, kept: 0 };
}
// Supabase hands back at most 1,000 rows per request, so big tables are read in pages.
async function fetchAll(build, pageSize = 1000) {
  const out = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build().range(from, from + pageSize - 1);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < pageSize) return out;
  }
}
// All inquiries, or one page's worth: { source: "direct" | "website" | "referral" }.
export async function listInquiries(opts = {}) {
  try {
    return await fetchAll(() => {
      let q = supabase.from("inquiries").select("*");
      if (opts.source === "website") q = q.eq("source", "website");
      else if (opts.source === "referral") q = q.eq("source", "referral");
      else if (opts.source === "direct") q = q.neq("source", "website").neq("source", "referral");
      return q.order("received_on", { ascending: false }).order("created_at", { ascending: false }).order("id");
    });
  } catch (error) {
    if (opts.source && /source/.test(error.message || "")) return listInquiries(); // before level-3-data.sql
    throw inqErr(error);
  }
}
// Referrals <-> Inquiries: change which page the records are on. Anyone put on Referrals keeps was_referral = true for good.
export async function moveInquiriesTo(ids, source, profile) {
  const fields = { source, updated_by_name: profile.full_name, ...(source === "referral" ? { was_referral: true } : {}) };
  let n = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase.from("inquiries").update(fields).in("id", ids.slice(i, i + 200)).select("id");
    if (error) throw inqErr(error);
    n += (data || []).length;
  }
  return n;
}
// Just enough of every inquiry to spot duplicates across both pages.
export async function listInquiryKeys() {
  try { return await fetchAll(() => supabase.from("inquiries").select("id, name, email, phone, source, received_on, status, merged_into, merged_by_name").order("id")); } catch {}
  try { return await fetchAll(() => supabase.from("inquiries").select("id, name, email, phone, source, received_on, status").order("id")); }
  catch { return fetchAll(() => supabase.from("inquiries").select("id, name, email, phone, received_on, status").order("id")); }
}

// ---------- Level 3 import matching (done in the database so it scales) ----------
export async function level3Candidates(emails, names, phones) {
  const { data, error } = await supabase.rpc("level3_candidates", { p_emails: emails, p_names: names, p_phones: phones });
  if (error) throw new Error(/level3_candidates/.test(error.message) ? "Run level-3-matching.sql in Supabase first." : error.message);
  return data || { inquiries: [], guests: [], applicants: [] };
}
// Marks GIH 3 and fills blank email / ZIP / phone on the matched records (fill: [{ kind, id, email, zip, phone }]).
export async function level3Mark(batch, inquiryIds, guestIds, fill = []) {
  if (!inquiryIds.length && !guestIds.length && !fill.length) return { inquiries: 0, guests: 0, filled: 0 };
  let { data, error } = await supabase.rpc("level3_mark", { p_batch: batch, p_inquiry_ids: inquiryIds, p_guest_ids: guestIds, p_fill: fill });
  if (error && /p_fill|function/i.test(error.message)) ({ data, error } = await supabase.rpc("level3_mark", { p_batch: batch, p_inquiry_ids: inquiryIds, p_guest_ids: guestIds })); // before level-3-fill.sql
  if (error) throw error;
  return data;
}
export async function logInquiryImport(row) {
  const { error } = await supabase.from("inquiry_imports").insert(row);
  if (error) throw error;
}
// Referrals Excel imports keep their own log, so they never get in the way of undoing a Level 3 import.
export async function logReferralImport(row) {
  const { error } = await supabase.from("referral_imports").insert(row);
  if (error) throw error;
}
export async function latestReferralImport() {
  const { data, error } = await supabase.from("referral_imports").select("*").is("undone_at", null).order("imported_at", { ascending: false }).limit(1);
  return error ? null : data?.[0] || null;
}
export async function undoReferralImport(batch) {
  const { data, error } = await supabase.rpc("undo_referral_import", { p_batch: batch });
  if (error) throw new Error(/undo_referral_import/i.test(error.message) && /exist|find/i.test(error.message) ? "Run the REFERRALS IMPORT SQL in Supabase first." : error.message);
  if (data?.paths?.length) await supabase.storage.from("inquiry-files").remove(data.paths).catch(() => {});
  return data || { deleted: 0, kept: 0 };
}
export async function latestImportLog() {
  const { data, error } = await supabase.from("inquiry_imports").select("*").is("undone_at", null).order("imported_at", { ascending: false }).limit(1);
  return error ? null : data?.[0] || null;
}
export async function getInquiry(id) {
  const { data, error } = await supabase.from("inquiries").select("*").eq("id", id).single();
  if (error) throw inqErr(error);
  return data;
}
export async function createInquiry(fields, profile) {
  const { data, error } = await supabase.from("inquiries")
    .insert({ ...fields, created_by: profile.id, created_by_name: profile.full_name, updated_by_name: profile.full_name })
    .select().single();
  if (error) throw inqErr(error);
  return data;
}
export async function updateInquiry(id, fields, profile) {
  const { data, error } = await supabase.from("inquiries").update({ ...fields, updated_by_name: profile.full_name }).eq("id", id).select().single();
  if (error) throw inqErr(error);
  return data;
}
export async function deleteInquiry(id) {
  const { error } = await supabase.from("inquiries").delete().eq("id", id);
  if (error) throw inqErr(error);
}
// Participating dealerships (from the Concierge CRM) with a ZIP, for "closest dealer".
// Guests on a Meister's Guests tab whose name matches one of these names. CRM users get the Meister,
// dealership and status; others only learn there is a match. Empty if the SQL isn't set up yet.
export async function meisterGuestMatches(names) {
  const list = [...new Set((names || []).filter((n) => String(n || "").trim().length > 2))];
  if (!list.length) return [];
  const { data, error } = await supabase.rpc("meister_guest_matches", { p_names: list });
  return error ? [] : data || [];
}
// Meister guests tied to inquiries (merged, or same email / same name and ZIP), with when the
// invite email went out. Guest and Meister details only for CRM users. Empty until the SQL is run.
export async function inquiryGuestLinks(inquiryId) {
  const { data, error } = await supabase.rpc("inquiry_guest_links", inquiryId ? { p_inquiry: inquiryId } : {});
  return error ? [] : data || [];
}
// Meister guests linked to an applicant profile, with their Meister and dealership. Only Concierge CRM
// users can read guests (RLS), so this is empty for everyone else.
export async function applicantGuestLinks() {
  const { data, error } = await supabase.from("guests").select("applicant_id, meister_id, guest_status, vip, gih_level3, email, inquiry_id, meisters(name, dealership, deleted_at)").not("applicant_id", "is", null);
  return error ? [] : (data || []).filter((g) => g.meisters && !g.meisters.deleted_at);
}
// GIH levels (1, 2, 3) each email reached in the Sales Dashboard buyer list, for the Pipeline.
// { rows: [{ email, levels }], missing: true } until the PIPELINE GIH LEVELS SQL is run.
export async function pipelineGihLevels() {
  const { data, error } = await supabase.rpc("pipeline_gih_levels");
  if (error) { const missing = /pipeline_gih_levels|function|schema cache/i.test(error.message || ""); return { rows: [], missing, error: missing ? "" : error.message || "unknown error" }; }
  return { rows: data || [], missing: false, error: "" };
}
// Level 3 guests who are only on a Meister's guest list, for the Pipeline's Level 3 stage. The guest, Meister
// and dealership come back only for CRM users. { rows, missing: true } until the PIPELINE MEISTER GUESTS SQL is run.
export async function pipelineMeisterGuests() {
  const { data, error } = await supabase.rpc("pipeline_meister_guests");
  if (error) { const missing = /function|schema cache/i.test(error.message || ""); return { rows: [], missing, error: missing ? "" : error.message || "unknown error" }; }
  return { rows: data || [], missing: false, error: "" };
}
// Which profiles are linked to a Meister guest, for users without CRM access (no names or dealers).
export async function pipelineApplicantGuests() {
  const { data, error } = await supabase.rpc("pipeline_applicant_guests");
  return error ? [] : data || [];
}
// Entries that share an email with another entry (merged automatically). Empty until the SQL is run.
export async function inquiryEmailSiblings() {
  const { data, error } = await supabase.rpc("inquiry_email_siblings");
  return error ? [] : data || [];
}
// Merge two Inquiries / Level 3 / Referrals entries by hand (the database picks the main record); unmerge takes the link off one
export async function mergeInquiries(a, b) {
  const { data, error } = await supabase.rpc("merge_inquiries", { p_a: a, p_b: b });
  if (error) throw new Error(/function|schema cache/i.test(error.message) ? "Run the MERGE TWO ENTRIES BY HAND SQL in Supabase first." : error.message);
  return data || {};
}
export async function unmergeInquiry(id) {
  const { data, error } = await supabase.rpc("unmerge_inquiry", { p_id: id });
  if (error) throw new Error(/function|schema cache/i.test(error.message) ? "Run the MERGE TWO ENTRIES BY HAND SQL in Supabase first." : error.message);
  return data || {};
}
export async function mergeGuestInquiry(guestId, inquiryId) {
  const { data, error } = await supabase.rpc("merge_guest_inquiry", { p_guest: guestId, p_inquiry: inquiryId || null });
  if (error) throw new Error(/function|schema cache/i.test(error.message) ? "Run the GUEST ↔ INQUIRY MERGE SQL in Supabase first." : error.message);
  return data || {};
}
export async function listDealerLocations() {
  const r = await supabase.rpc("dealer_locations");
  if (!r.error) return (r.data || []).map((d) => ({ dealership: d.dealership, zip: String(d.zip), city: d.city || "", state: d.state || "" }));
  const { data, error } = await supabase.from("meisters").select("*").is("deleted_at", null);
  if (error) return [];
  const seen = new Map();
  for (const m of data) {
    if (m.departed_at || !m.dealership || !m.zip) continue;
    const key = m.dealership.trim().toLowerCase();
    if (!seen.has(key)) seen.set(key, { dealership: m.dealership.trim(), zip: String(m.zip), city: m.city || "", state: m.state || "" });
  }
  return [...seen.values()];
}

// ---------- inquiry notes log, attachments, team alerts ----------
export async function listInquiryNotes(inquiryId = null) {
  try {
    return await fetchAll(() => { let q = supabase.from("inquiry_notes").select("*").order("created_at", { ascending: false }).order("id"); if (inquiryId) q = q.eq("inquiry_id", inquiryId); return q; });
  } catch { return []; }
}
export async function addInquiryNote(inquiryId, body, profile) {
  const { data, error } = await supabase.from("inquiry_notes")
    .insert({ inquiry_id: inquiryId, body, author_id: profile.id, author_name: profile.full_name }).select().single();
  if (error) throw inqErr(error);
  return data;
}
export async function deleteInquiryNote(id) {
  const { error } = await supabase.from("inquiry_notes").delete().eq("id", id);
  if (error) throw error;
}
const BUCKET = "inquiry-files";
export async function listInquiryFiles(inquiryId) {
  const { data, error } = await supabase.from("inquiry_files").select("*").eq("inquiry_id", inquiryId).order("created_at", { ascending: false });
  if (error) return [];
  return data;
}
export async function uploadInquiryFile(inquiryId, file, profile) {
  const safe = file.name.replace(/[^\w.\- ]+/g, "_").slice(-120);
  const path = `${inquiryId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
  const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from("inquiry_files").insert({
    inquiry_id: inquiryId, path, file_name: file.name, size_bytes: file.size, content_type: file.type || null, uploaded_by: profile.id, uploaded_by_name: profile.full_name,
  }).select().single();
  if (error) { await supabase.storage.from(BUCKET).remove([path]); throw error; }
  return data;
}
export async function inquiryFileUrl(f, download = true) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(f.path, 120, download ? { download: f.file_name } : undefined);
  if (error) throw error;
  return data.signedUrl;
}
export async function deleteInquiryFile(f) {
  const { error } = await supabase.from("inquiry_files").delete().eq("id", f.id);
  if (error) throw error;
  await supabase.storage.from(BUCKET).remove([f.path]);
}
export async function getInquirySeen(userId) {
  const { data, error } = await supabase.from("inquiry_seen").select("seen_at").eq("user_id", userId).maybeSingle();
  if (error) return { missing: true };
  return { seen_at: data?.seen_at || null };
}
export async function markInquiriesSeen(userId) {
  await supabase.from("inquiry_seen").upsert({ user_id: userId, seen_at: new Date().toISOString() });
}

// ----- Level 3 hand off from Sales Dashboard, saved so its review can be reopened later -----
// (Admins and Sales Dashboard users only. Until the "LEVEL 3 HAND OFF: SAVED FOR LATER REVIEW"
// SQL is run these return nothing and the page works as before.)
const l3Missing = (e) => /level3_(handoffs|decisions)|schema cache|does not exist/i.test(e?.message || "");
export async function latestLevel3Handoff(withRows = false) {
  const { data, error } = await supabase.from("level3_handoffs")
    .select(withRows ? "*" : "id, file_name, people, created_by_name, created_at, done_at, done_by_name")
    .order("created_at", { ascending: false }).limit(1);
  if (error) { if (l3Missing(error)) return null; throw error; }
  return data?.[0] || null;
}
export async function level3Decisions() {
  try { return await fetchAll(() => supabase.from("level3_decisions").select("*").order("key")); }
  catch (e) { if (l3Missing(e)) return []; throw e; }
}
export async function saveLevel3Decisions(rows) {
  if (!rows.length) return;
  const { error } = await supabase.from("level3_decisions").upsert(rows, { onConflict: "key" });
  if (error) throw error;
}
export async function finishLevel3Handoff(id, batch, profile) {
  const { error } = await supabase.from("level3_handoffs").update({ done_at: new Date().toISOString(), done_by_name: profile?.full_name || null, done_batch: batch || null }).eq("id", id);
  if (error) throw error;
}
// After an import is undone: forget its review choices and reopen the list it finished.
export async function forgetLevel3Batch(batch) {
  await supabase.from("level3_decisions").delete().eq("import_batch", batch);
  await supabase.from("level3_handoffs").update({ done_at: null, done_by_name: null, done_batch: null }).eq("done_batch", batch);
}
