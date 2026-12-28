import { supabase } from "./supabase-client.js?v=202612281710";
import { activeSession, markActive, clearLocalData, sendExport } from "./security.js?v=202612281710";

// ---------- auth / account ----------
export async function signIn(email, password) {
  markActive(); // before signing in, so the new login does not count as idle
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signOut() {
  clearLocalData();
  return supabase.auth.signOut();
}

export const getSession = () => activeSession(supabase);
export const logExport = (what, rows, detail) => sendExport(supabase, "Concierge CRM", what, rows, detail);

export async function getCurrentProfile() {
  const session = await getSession();
  if (!session) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .single();
  if (error) {
    return { id: session.user.id, full_name: session.user.email, email: session.user.email, is_admin: false, concierge: null, notify_comments: true, notify_activity: true, last_export_at: null };
  }
  return data;
}

export async function setNotificationPrefs({ notify_comments, notify_activity = false }) {
  const { error } = await supabase.rpc("set_notification_prefs", { p_comments: notify_comments, p_activity: notify_activity });
  if (error) throw error;
}

// ---------- notifications ----------
export async function listNotifications(userId, limit = 100) {
  const { data, error } = await supabase
    .from("notifications")
    .select("*, meisters(name, deleted_at)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.filter((n) => !n.meisters || !n.meisters.deleted_at);
}

export async function listUnreadNotifications(userId) {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, meister_id, kind")
    .eq("user_id", userId)
    .is("read_at", null);
  if (error) return [];
  return data;
}

export async function markNotificationRead(id) {
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId) {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null);
  if (error) throw error;
}

export async function markMeisterNotificationsRead(userId, meisterId) {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("meister_id", meisterId)
    .is("read_at", null);
  if (error) throw error;
}

export async function listTeam() {
  const { data, error } = await supabase.from("profiles").select("id, full_name, concierge, last_export_at").order("full_name");
  if (error) throw error;
  return data;
}

// ---------- analytics (everything the dashboard needs) ----------
// Guest Tracker invites that aren't on any Meister's Activity, shaped like conversations so Analytics counts
// them. One per person: entries sharing an email or merged by hand are one invite (the earliest), and anyone
// whose Meister guest already has the invite logged is skipped. Nothing is written to the CRM.
function trackerInvites(rows, guests, ints) {
  const logged = new Set(ints.filter((i) => i.kind === "guest_invite").map((i) => i.guest_id));
  const seen = new Set();
  const email = (x) => (x.email || "").trim().toLowerCase();
  for (const g of guests) if (logged.has(g.id)) { if (g.inquiry_id) seen.add(g.inquiry_id); if (email(g)) seen.add(email(g)); }
  const keysOf = (r) => [r.id, r.merged_into, email(r)].filter(Boolean);
  // group entries that are the same person
  const groups = [];
  for (const r of rows) {
    const keys = new Set(keysOf(r)), items = [r];
    for (let n = groups.length - 1; n >= 0; n--) if ([...groups[n].keys].some((k) => keys.has(k))) {
      const [g] = groups.splice(n, 1);
      g.keys.forEach((k) => keys.add(k)); items.push(...g.items);
    }
    groups.push({ keys, items });
  }
  return groups.filter((g) => ![...g.keys].some((k) => seen.has(k))).map(({ items }) => {
    const r = items.reduce((a, b) => (b.invite_sent_at < a.invite_sent_at || (b.invite_sent_at === a.invite_sent_at && a.source === "website") ? b : a));
    return {
      id: `invite-${r.id}`, inquiry_id: r.id, inquiry_source: r.source || "direct", kind: "guest_invite", meister_id: null, meisters: null, category_id: null,
      method: "Email", direction: "Outbound", note: `Invite email sent to guest ${r.name} to schedule a time.`,
      occurred_at: r.invite_sent_at, created_by: null, created_by_name: r.invite_sent_by_name, guest_id: null, guest_name: r.name,
    };
  }).sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

export async function fetchAnalyticsData() {
  const live = (q) => q.is("meisters.deleted_at", null);
  const [ints, meisters, guests, fus, team, cats, hist, invites, applicants] = await Promise.all([
    pageAll(() => live(supabase
      .from("interactions")
      .select("id, meister_id, method, direction, note, category_id, occurred_at, created_by, created_by_name, guest_id, guest_name, kind, meisters!inner(name, concierge, dealership, status, deleted_at)"))
      .order("occurred_at", { ascending: false }).order("id")),
    supabase.from("meisters").select("*").is("deleted_at", null).order("name"),
    live(supabase.from("guests").select("*, meisters!inner(name, concierge, deleted_at)")).order("purchase_date", { ascending: false, nullsFirst: false }),
    live(supabase.from("follow_ups").select("*, meisters!inner(name, concierge, deleted_at)")).is("done_at", null).order("due_at", { ascending: true }),
    supabase.from("profiles").select("id, full_name, concierge"),
    supabase.from("question_categories").select("*").order("sort_order"),
    live(supabase.from("status_history").select("*, meisters!inner(name, concierge, dealership, deleted_at)")).order("changed_at", { ascending: false }),
    // "Invite Email Sent" ticked in Guest Tracker (Referrals, Inquiries, Level 3 Data)
    pageAll(() => supabase.from("inquiries").select("id, name, email, source, merged_into, invite_sent_at, invite_sent_by_name").not("invite_sent_at", "is", null).order("id")),
    // Delivery Interest ticked on each Applicant profile in Guest Tracker
    pageAll(() => supabase.from("applicants").select("id, name, city, state, vip, target_quarter, delivery_interest").is("deleted_at", null).order("name").order("id")),
  ]);
  for (const r of [ints, meisters, guests, fus, team, cats, hist, invites]) if (r.error) throw r.error;
  return { interactions: ints.data.concat(trackerInvites(invites.data, guests.data, ints.data)), meisters: meisters.data, guests: guests.data, followUps: fus.data, team: team.data, categories: cats.data, statusHistory: hist.data,
    applicants: applicants.error ? null : applicants.data }; // null = could not be read; only the Delivery interest card is affected
}

export async function setDisplayName(newName) {
  const { error } = await supabase.rpc("set_display_name", { new_name: newName });
  if (error) throw error;
}

export async function changePassword(newPassword) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

// ---------- meisters ----------
export async function listMeisters() {
  const { data, error } = await supabase.from("meisters").select("*").is("deleted_at", null).order("updated_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function listTrashedMeisters() {
  const { data, error } = await supabase.from("meisters").select("*").not("deleted_at", "is", null).order("deleted_at", { ascending: false });
  if (error) throw error;
  return data;
}

// Distinct dealership names already in use (for the autocomplete + rollup page).
export async function listDealerships() {
  const { data, error } = await supabase.from("meisters").select("dealership").is("deleted_at", null).not("dealership", "is", null);
  if (error) throw error;
  const seen = new Map();
  for (const r of data) {
    const d = (r.dealership || "").trim();
    if (d) seen.set(d.toLowerCase(), seen.get(d.toLowerCase()) || d);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

// Possible duplicates of a Meister about to be created (same phone, email, or name at the same dealership).
export async function findDuplicateMeisters({ name, dealership, phone, email }, excludeId = null) {
  const { data, error } = await supabase.from("meisters").select("id, name, dealership, phone, email").is("deleted_at", null);
  if (error) throw error;
  const norm = (v) => (v || "").toLowerCase().replace(/\s+/g, " ").trim();
  const digits = (v) => (v || "").replace(/\D/g, "");
  return data.filter((m) => {
    if (excludeId && m.id === excludeId) return false;
    if (phone && digits(phone).length >= 10 && digits(m.phone) === digits(phone)) return true;
    if (email && norm(m.email) && norm(m.email) === norm(email)) return true;
    if (name && norm(m.name) === norm(name) && norm(m.dealership) === norm(dealership)) return true;
    return false;
  });
}

// Global search: Meisters by any profile field, plus logged notes by text.
// Bulk create from the Import page. Inserts in batches; returns the created rows.
export async function importMeisters(rows, authorName, authorId) {
  const created = [];
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100).map((r) => ({ ...r, created_by: authorId, created_by_name: authorName, updated_by_name: authorName }));
    const { data, error } = await supabase.from("meisters").insert(batch).select();
    if (error) throw error;
    created.push(...data);
  }
  return created;
}

export async function listStatusHistory(meisterId) {
  const { data, error } = await supabase.from("status_history").select("*").eq("meister_id", meisterId).order("changed_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function markExported() {
  const { error } = await supabase.rpc("mark_exported");
  if (error) throw error;
}

// Every row past Supabase's 1000 row cap, as { data, error } like a single query.
async function pageAll(build, pageSize = 1000) {
  const out = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build().range(from, from + pageSize - 1);
    if (error) return { data: null, error };
    out.push(...(data || []));
    if (!data || data.length < pageSize) return { data: out, error: null };
  }
}

// Lightweight per-meister rollups for the dashboard (last contact, counts,
// and the signed-in user's own next pending follow-up).
export async function listMeisterRollups(userId, name = null) {
  const [ints, gs, fus] = await Promise.all([
    pageAll(() => supabase.from("interactions").select("meister_id, occurred_at, guest_id").order("id")).then((r) => (r.error ? pageAll(() => supabase.from("interactions").select("meister_id, occurred_at").order("id")) : r)),
    pageAll(() => supabase.from("guests").select("meister_id").order("id")),
    withFallback((n) => mineFilter(supabase.from("follow_ups").select("id, meister_id, title, due_at"), userId, n).is("done_at", null), userId, name),
  ]);
  if (ints.error) throw ints.error;
  if (gs.error) throw gs.error;
  if (fus.error) throw fus.error;

  const blank = () => ({ last_contact: null, interaction_count: 0, guest_count: 0, my_follow_up: null });
  const rollup = {};
  for (const i of ints.data) {
    const r = (rollup[i.meister_id] ||= blank());
    r.interaction_count += 1;
    if (i.guest_id) continue; // a conversation with the Meister's guest isn't contact with the Meister
    if (!r.last_contact || i.occurred_at > r.last_contact) r.last_contact = i.occurred_at;
  }
  for (const g of gs.data) (rollup[g.meister_id] ||= blank()).guest_count += 1;
  for (const f of fus.data) {
    const r = (rollup[f.meister_id] ||= blank());
    if (!r.my_follow_up || f.due_at < r.my_follow_up.due_at) r.my_follow_up = f;
  }
  return rollup;
}

// ---------- follow-ups ----------
// "Mine" = assigned to my concierge name, or (older rows with no assignee) created by me.
// If the assigned_to column isn't there yet (SQL not run), fall back to creator only.
function mineFilter(q, userId, name) {
  return name ? q.or(`assigned_to.eq.${name},and(assigned_to.is.null,user_id.eq.${userId})`) : q.eq("user_id", userId);
}
async function withFallback(build, userId, name) {
  let res = await build(name);
  if (res.error && name && /assigned_to/.test(res.error.message || "")) res = await build(null);
  return res;
}
export async function listFollowUpsForMeister(meisterId) {
  const { data, error } = await supabase
    .from("follow_ups")
    .select("*")
    .eq("meister_id", meisterId)
    .order("due_at", { ascending: true });
  if (error) throw error;
  return data;
}

export async function listMyFollowUps(userId, name = null) {
  const { data, error } = await withFallback((n) => mineFilter(supabase
    .from("follow_ups")
    .select("*, meisters!inner(name, concierge, deleted_at)")
    .is("meisters.deleted_at", null), userId, n)
    .order("due_at", { ascending: true }), userId, name);
  if (error) throw error;
  return data;
}

export async function listRecentDoneFollowUps(limit = 300) {
  const { data, error } = await supabase
    .from("follow_ups")
    .select("*, meisters!inner(name, concierge, deleted_at)")
    .is("meisters.deleted_at", null)
    .not("done_at", "is", null)
    .order("done_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

export async function countMyDueFollowUps(userId, name = null) {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const { count, error } = await withFallback((n) => mineFilter(supabase
    .from("follow_ups")
    .select("id, meisters!inner(deleted_at)", { count: "exact", head: true })
    .is("meisters.deleted_at", null), userId, n)
    .is("done_at", null)
    .lte("due_at", endOfToday.toISOString()), userId, name);
  if (error) return 0;
  return count || 0;
}

export async function addFollowUp({ meister_id, interaction_id = null, title, due_at, assigned_to = null }, userName, userId) {
  const row = { meister_id, interaction_id, title, due_at, user_id: userId, user_name: userName };
  if (assigned_to) row.assigned_to = assigned_to;
  let { data, error } = await supabase.from("follow_ups").insert([row]).select().single();
  if (error && row.assigned_to && /assigned_to/.test(error.message || "")) {
    delete row.assigned_to; // column not added yet: save without the assignee rather than fail
    ({ data, error } = await supabase.from("follow_ups").insert([row]).select().single());
  }
  if (error) throw error;
  return data;
}

export async function updateFollowUp(id, fields) {
  let { data, error } = await supabase.from("follow_ups").update(fields).eq("id", id).select().single();
  if (error && "assigned_to" in fields && /assigned_to/.test(error.message || "")) {
    const { assigned_to, ...rest } = fields;
    ({ data, error } = await supabase.from("follow_ups").update(rest).eq("id", id).select().single());
  }
  if (error) throw error;
  return data;
}

export async function deleteFollowUp(id) {
  const { error } = await supabase.from("follow_ups").delete().eq("id", id);
  if (error) throw error;
}

// ---------- comments ----------
export async function listCommentsForInteractions(interactionIds) {
  if (!interactionIds.length) return [];
  const { data, error } = await supabase
    .from("interaction_comments")
    .select("*")
    .in("interaction_id", interactionIds)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}

export async function listCommentCounts() {
  const { data, error } = await supabase.from("interaction_comments").select("interaction_id");
  if (error) throw error;
  const counts = {};
  for (const c of data) counts[c.interaction_id] = (counts[c.interaction_id] || 0) + 1;
  return counts;
}

export async function addComment(interactionId, body, authorName, authorId) {
  const { data, error } = await supabase
    .from("interaction_comments")
    .insert([{ interaction_id: interactionId, body, created_by: authorId, created_by_name: authorName }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateComment(id, body) {
  const { data, error } = await supabase
    .from("interaction_comments")
    .update({ body, edited_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteComment(id) {
  const { error } = await supabase.from("interaction_comments").delete().eq("id", id);
  if (error) throw error;
}

// ---------- departed Meisters ----------
export async function setMeisterDeparted(id, departed, note = null, whenIso = null, closeFollowUps = true) {
  const { error } = await supabase.rpc("set_meister_departed", { p_id: id, p_departed: departed, p_note: note, p_when: whenIso, p_close_follow_ups: closeFollowUps });
  if (error) {
    if (/set_meister_departed/.test(error.message || "")) throw new Error("The Departed feature needs its database update. Run the DEPARTED MEISTERS block of crm_schema.sql in Supabase first.");
    throw error;
  }
}
export async function moveGuests(fromMeisterId, toMeisterId) {
  const { error } = await supabase.from("guests").update({ meister_id: toMeisterId }).eq("meister_id", fromMeisterId);
  if (error) throw error;
}

export async function getMeister(id) {
  const { data, error } = await supabase.from("meisters").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

// Until the dealer_code column is added in Supabase, save everything else instead of failing.
const missingDealerCode = (error, fields) => error && "dealer_code" in fields && /dealer_code/.test(error.message || "");
const withoutDealerCode = ({ dealer_code, ...rest }) => rest;
const missingPrevious = (error, fields) => error && "previous_meister_id" in fields && /previous_meister_id/.test(error.message || "");

export async function createMeister(fields, authorName, authorId) {
  const ins = (f) => supabase
    .from("meisters")
    .insert([{ ...f, created_by: authorId, created_by_name: authorName, updated_by_name: authorName }])
    .select()
    .single();
  let { data, error } = await ins(fields);
  if (missingDealerCode(error, fields)) ({ data, error } = await ins(withoutDealerCode(fields)));
  if (missingPrevious(error, fields)) { const { previous_meister_id, ...rest } = fields; ({ data, error } = await ins(rest)); }
  if (error) throw error;
  return data;
}

// expectedUpdatedAt: pass the updated_at you loaded; if someone saved in between,
// the update matches nothing and a CONFLICT error is thrown instead of overwriting.
export async function updateMeister(id, fields, authorName, expectedUpdatedAt = null) {
  const upd = (f) => { let q = supabase.from("meisters").update({ ...f, updated_by_name: authorName }).eq("id", id); if (expectedUpdatedAt) q = q.eq("updated_at", expectedUpdatedAt); return q.select(); };
  let { data, error } = await upd(fields);
  if (missingDealerCode(error, fields)) ({ data, error } = await upd(withoutDealerCode(fields)));
  if (error) throw error;
  if (!data || !data.length) {
    const err = new Error("This profile was changed by someone else while you were editing.");
    err.code = "CONFLICT";
    throw err;
  }
  return data[0];
}

// Soft delete: the Meister moves to the Trash (Account page) and can be restored.
export async function deleteMeister(id, byName) {
  const { data, error } = await supabase
    .from("meisters")
    .update({ deleted_at: new Date().toISOString(), deleted_by_name: byName || null })
    .eq("id", id)
    .select();
  if (error) throw error;
  if (!data || !data.length) throw new Error("Could not delete (not found or no permission)");
}

export async function restoreMeister(id) {
  const { data, error } = await supabase.from("meisters").update({ deleted_at: null, deleted_by_name: null }).eq("id", id).select();
  if (error) throw error;
  if (!data || !data.length) throw new Error("Could not restore");
}

// Permanent delete (admin only, from the Trash). Everything under the Meister goes with it.
export async function purgeMeister(id) {
  const { error } = await supabase.from("meisters").delete().eq("id", id);
  if (error) throw error;
}

// ---------- question categories ----------
export async function listCategories() {
  const { data, error } = await supabase.from("question_categories").select("*").order("sort_order").order("name");
  if (error) throw error;
  return data;
}

export async function addCategory(name) {
  const { data, error } = await supabase.from("question_categories").insert([{ name }]).select().single();
  if (error) throw error;
  return data;
}

export async function updateCategory(id, fields) {
  const { data, error } = await supabase.from("question_categories").update(fields).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteCategory(id) {
  const { error } = await supabase.from("question_categories").delete().eq("id", id);
  if (error) throw error;
}

export async function countCategoryUses(id) {
  const { count, error } = await supabase.from("interactions").select("id", { count: "exact", head: true }).eq("category_id", id);
  if (error) throw error;
  return count || 0;
}

export async function setInteractionCategory(interactionId, categoryId) {
  const { error } = await supabase.rpc("set_interaction_category", { p_id: interactionId, p_category_id: categoryId });
  if (error) throw error;
}

// Logged entries stay locked; this fixes only the method, direction and date/time.
export async function setInteractionDetails(interactionId, method, direction, occurredAt) {
  const { error } = await supabase.rpc("set_interaction_details", { p_id: interactionId, p_method: method, p_direction: direction, p_occurred_at: occurredAt });
  if (error) throw error;
}

// Everything needed for the Insights page in one go.
export async function listInteractionsForInsights() {
  const { data, error } = await supabase
    .from("interactions")
    .select("id, meister_id, method, note, category_id, occurred_at, created_by_name, meisters(name, concierge, dealership)")
    .order("occurred_at", { ascending: false });
  if (error) throw error;
  return data;
}

// ---------- interactions ----------
export async function listInteractions(meisterId) {
  const { data, error } = await supabase
    .from("interactions")
    .select("*")
    .eq("meister_id", meisterId)
    .order("occurred_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function addInteraction(meisterId, { method, note, occurred_at, category_id = null, direction = null }, authorName, authorId) {
  const { data, error } = await supabase
    .from("interactions")
    .insert([{ meister_id: meisterId, method, note, occurred_at, category_id, direction, created_by: authorId, created_by_name: authorName }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteInteraction(id) {
  const { error } = await supabase.from("interactions").delete().eq("id", id);
  if (error) throw error;
}

// ---------- guests ----------
// Every guest on every active Meister (name, status, Meister), for spotting the same guest nominated twice.
export async function listAllGuestNames() {
  const { data, error } = await supabase.from("guests").select("id, guest_name, guest_status, meister_id, meisters!inner(name, dealership, deleted_at)").is("meisters.deleted_at", null);
  return error ? [] : data || [];
}

// ---- guest ↔ inquiry merge ----
export async function getInquiriesByIds(ids) {
  if (!ids.length) return [];
  const { data, error } = await supabase.from("inquiries").select("id, name, email, phone, zip, source, received_on, gih_levels, status").in("id", ids);
  if (error) throw error;
  return data || [];
}
export async function guestInquiryCandidates(guestIds) {
  if (!guestIds.length) return [];
  const { data, error } = await supabase.rpc("guest_inquiry_candidates", { p_guests: guestIds });
  if (error) throw error;
  return data || [];
}
export async function searchInquiriesForMerge(q) {
  const { data, error } = await supabase.rpc("search_inquiries_for_merge", { p_q: q });
  if (error) throw error;
  return data || [];
}
export async function mergeGuestInquiry(guestId, inquiryId) {
  const { data, error } = await supabase.rpc("merge_guest_inquiry", { p_guest: guestId, p_inquiry: inquiryId || null });
  if (error) throw error;
  return data || {};
}

// Level 3 guests on active Meisters who haven't been sent the invite email yet
export async function listLevel3InvitesPending() {
  const { data, error } = await supabase.from("guests")
    .select("id, guest_name, guest_status, vip, email, meister_id, meisters!inner(name, dealership, deleted_at)")
    .eq("gih_level3", true).is("invite_sent_at", null).is("meisters.deleted_at", null);
  if (error) throw error;
  return data || [];
}

export async function listGuests(meisterId) {
  const { data, error } = await supabase
    .from("guests")
    .select("*")
    .eq("meister_id", meisterId)
    .order("purchase_date", { ascending: false, nullsFirst: false });
  if (error) throw error;
  return data;
}

export async function addGuest(meisterId, fields, authorName, authorId) {
  const { data, error } = await supabase
    .from("guests")
    .insert([{ meister_id: meisterId, ...fields, created_by: authorId, created_by_name: authorName }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateGuest(id, fields) {
  const { data, error } = await supabase.from("guests").update(fields).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteGuest(id) {
  const { data: g } = await supabase.from("guests").select("pdf_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("guests").delete().eq("id", id);
  if (error) throw error;
  if (g?.pdf_path) await supabase.storage.from(GUEST_BUCKET).remove([g.pdf_path]).catch(() => {});
}

// Status changes for a Meister's guests, oldest first (empty if the table isn't set up yet).
export async function listGuestHistory(guestIds) {
  if (!guestIds.length) return [];
  const { data, error } = await supabase.from("guest_status_history").select("*").in("guest_id", guestIds).order("changed_at", { ascending: true });
  return error ? [] : data || [];
}

// Applicant Profiles a guest can be linked to.
export async function searchApplicants(q) {
  let req = supabase.from("applicants").select("id, name, city, state, vip, interview_date, deleted_at").is("deleted_at", null).order("name").limit(8);
  if (q) req = req.ilike("name", `%${q.replace(/[%_,()]/g, " ").trim()}%`);
  const { data, error } = await req;
  if (error) throw error;
  return data || [];
}
export async function getApplicantsByIds(ids) {
  if (!ids.length) return [];
  const { data, error } = await supabase.from("applicants").select("id, name, city, state, vip, status, deleted_at").in("id", ids);
  return error ? [] : data || [];
}

// Uploaded profile PDFs live in the private "guest-files" bucket.
const GUEST_BUCKET = "guest-files";
export async function uploadGuestPdf(guestId, file) {
  const safe = file.name.replace(/[^\w.\- ]+/g, "_").slice(-80);
  const path = `${guestId}/${Date.now()}-${safe}`;
  const { error } = await supabase.storage.from(GUEST_BUCKET).upload(path, file, { contentType: file.type || "application/pdf", upsert: false });
  if (error) throw error;
  return { pdf_path: path, pdf_name: file.name };
}
export async function removeGuestPdf(path) {
  if (path) await supabase.storage.from(GUEST_BUCKET).remove([path]);
}
export async function guestPdfUrl(g, download = false) {
  const { data, error } = await supabase.storage.from(GUEST_BUCKET).createSignedUrl(g.pdf_path, 120, download ? { download: g.pdf_name || "profile.pdf" } : undefined);
  if (error) throw error;
  return data.signedUrl;
}

// ---------- activity feed (recent across everything) ----------
export async function listRecentActivity(limit = 300) {
  const { data, error } = await supabase
    .from("interactions")
    .select("*, meisters!inner(name, concierge, deleted_at)")
    .is("meisters.deleted_at", null)
    .order("occurred_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

// ---------- realtime ----------
export function subscribeToChanges(onChange, onStatus) {
  const channel = supabase
    .channel("crm-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "meisters" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "interactions" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "guests" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "follow_ups" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "interaction_comments" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "question_categories" }, onChange)
    .subscribe((status) => onStatus && onStatus(status));
  return () => supabase.removeChannel(channel);
}

// Fires on sign-in / sign-out / token refresh so the app can react to a dropped session.
export function onAuthChange(cb) {
  const { data } = supabase.auth.onAuthStateChange((event, session) => cb(event, session));
  return () => data.subscription.unsubscribe();
}

// ---------- export helper ----------
export async function fetchAllForExport() {
  const live = (q) => q.is("meisters.deleted_at", null);
  const [meisters, interactions, guests, followUps, comments, categories, history] = await Promise.all([
    supabase.from("meisters").select("*").is("deleted_at", null).order("name"),
    live(supabase.from("interactions").select("*, meisters!inner(name, deleted_at)")).order("occurred_at", { ascending: false }),
    live(supabase.from("guests").select("*, meisters!inner(name, deleted_at)")).order("purchase_date", { ascending: false, nullsFirst: false }),
    live(supabase.from("follow_ups").select("*, meisters!inner(name, deleted_at)")).order("due_at", { ascending: true }),
    supabase.from("interaction_comments").select("*").order("created_at", { ascending: true }),
    supabase.from("question_categories").select("*").order("sort_order"),
    live(supabase.from("status_history").select("*, meisters!inner(name, deleted_at)")).order("changed_at", { ascending: false }),
  ]);
  for (const r of [meisters, interactions, guests, followUps, comments, categories, history]) if (r.error) throw r.error;
  return { meisters: meisters.data, interactions: interactions.data, guests: guests.data, followUps: followUps.data, comments: comments.data, categories: categories.data, statusHistory: history.data };
}

// ---------- one time import of the old CRM's Excel export ----------
export async function importCrmExport(payload, allowExisting = false) {
  const { data, error } = await supabase.rpc("import_crm_export", { p: payload, p_allow_existing: allowExisting });
  if (error) throw error;
  return data;
}
