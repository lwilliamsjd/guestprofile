// Fake in-memory Supabase for local UI tests. Data lives in localStorage "fakedb".
const U = new URLSearchParams(location.search).get("u") || "u1";
const USERS = { u1: { id: "u1", email: "logan@test.com", full_name: "Logan", concierge: "Logan", is_admin: true }, u2: { id: "u2", email: "f@test.com", full_name: "Freddie", concierge: "Freddie", is_admin: false }, u3: { id: "u3", email: "client@toyota.com", full_name: "Toyota Client", concierge: null, is_admin: false, crm_access: false } };
const load = () => { try { return JSON.parse(localStorage.getItem("fakedb") || "{}"); } catch { return {}; } };
const save = (d) => localStorage.setItem("fakedb", JSON.stringify(d));
function db() { const d = load(); d.profiles ||= Object.values(USERS).map((u) => ({ crm_access: true, dashboard_access: false, ...u, notify_comments: true, notify_activity: true })); return d; }
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
const get = (r, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), r);
function parseJoins(sel) { const out = []; const re = /(\w+)(!inner)?\(([^)]*)\)/g; let m; while ((m = re.exec(sel || ""))) out.push(m[1]); return out; }
const jget = (r, k) => { const m = k.match(/^(\w+)->>(\w+)$/); return m ? (r[m[1]] || {})[m[2]] : get(r, k); };
function splitTop(x) { const out = []; let d = 0, cur = ""; for (const c of x) { if (c === "(") d++; if (c === ")") d--; if (c === "," && !d) { out.push(cur); cur = ""; } else cur += c; } if (cur) out.push(cur); return out; }
function orTest(expr, all = false) {
  const parts = splitTop(expr).map((p) => {
    const g = p.match(/^(and|or)\((.*)\)$/);
    if (g) return orTest(g[2], g[1] === "and");
    const f = p.match(/^(.+?)\.ilike\.(.*)$/);
    if (f) { const re = new RegExp("^" + f[2].replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$", "i"); return (r) => re.test(String(jget(r, f[1]) ?? "")); }
    return () => true;
  });
  return all ? (r) => parts.every((t) => t(r)) : (r) => parts.some((t) => t(r));
}
class Q {
  constructor(t) { this.t = t; this.f = []; this.op = "select"; this.ord = []; }
  select(sel, opts) { if (this.op === "select") { this.sel = sel; this.opts = opts || {}; } else this.ret = true; return this; }
  insert(v) { this.op = "insert"; this.v = v; return this; }
  update(v) { this.op = "update"; this.v = v; return this; }
  upsert(v) { this.op = "insert"; this.v = v; this.ups = true; return this; }
  delete() { this.op = "delete"; return this; }
  eq(k, v) { this.f.push((r) => get(r, k) === v); return this; }
  neq(k, v) { this.f.push((r) => get(r, k) !== v); return this; }
  is(k, v) { this.f.push((r) => (get(r, k) ?? null) === v); return this; }
  not(k, op, v) { this.f.push((r) => !((get(r, k) ?? null) === v)); return this; }
  in(k, arr) { this.f.push((r) => arr.includes(get(r, k))); return this; }
  lte(k, v) { this.f.push((r) => get(r, k) <= v); return this; }
  gte(k, v) { this.f.push((r) => get(r, k) >= v); return this; }
  lt(k, v) { this.f.push((r) => get(r, k) < v); return this; }
  gt(k, v) { this.f.push((r) => get(r, k) > v); return this; }
  ilike(k, v) { const re = new RegExp("^" + v.replace(/%/g, ".*") + "$", "i"); this.f.push((r) => re.test(get(r, k) || "")); return this; }
  or(expr) {
    const m = expr.match(/^assigned_to\.eq\.(\w+),and\(assigned_to\.is\.null,user_id\.eq\.([^)]+)\)$/);
    if (m) { this.f.push((r) => r.assigned_to === m[1] || (!r.assigned_to && r.user_id === m[2])); return this; }
    // general form used by the sitewide search: a.ilike.%x%,b.ilike.%x%  or  and(or(...),or(...))
    this.f.push(orTest(expr));
    return this;
  }
  order(k, o = {}) { this.ord.push([k, o.ascending !== false]); return this; }
  limit(n) { this.lim = n; return this; }
  range(a, b) { this.rg = [a, b]; return this; }
  single() { this.one = true; return this; }
  maybeSingle() { this.one = true; this.maybe = true; return this; }
  then(res, rej) { return Promise.resolve().then(() => this.run()).then(res, rej); }
  run() {
    const d = db(); d[this.t] ||= [];
    const rows = d[this.t];
    const joins = parseJoins(this.sel);
    const withJoin = (r) => { const o = { ...r }; for (const j of joins) { if (j === "meisters") o.meisters = (d.meisters || []).find((m) => m.id === r.meister_id) || null; } return o; };
    if (this.op === "insert") {
      const arr = (Array.isArray(this.v) ? this.v : [this.v]).map((v) => ({ id: uid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...(this.t === "inquiries" ? { status: "Open" } : {}), ...v }));
      if (this.ups) for (const r of arr) { const k = this.t === "level3_decisions" ? "key" : r.user_id ? "user_id" : r.applicant_id && this.t === "applicant_photos" ? "applicant_id" : "id"; const i = rows.findIndex((x) => x[k] === r[k]); if (i >= 0) rows.splice(i, 1); }
      rows.push(...arr);
      if (this.t === "inquiry_imports") for (const r of arr) { r.imported_by ||= U; r.undone_at ??= null; }
      if (this.t === "inquiries") { d.notifications ||= []; for (const r of arr) if (r.notify_team) for (const pr of (d.profiles || [])) if (pr.id !== r.created_by) d.notifications.push({ id: uid(), user_id: pr.id, actor_name: r.created_by_name, kind: "inquiry", inquiry_id: r.id, meister_id: null, message: `${r.created_by_name || "Someone"} added a new inquiry: ${r.name}${r.vip ? " (VIP)" : ""}`, read_at: null, created_at: new Date().toISOString() }); }
      if (this.t === "guests") { d.guest_status_history ||= []; for (const r of arr) { r.guest_status ||= "Submitted"; d.guest_status_history.push({ id: uid(), guest_id: r.id, status: r.guest_status, changed_at: new Date().toISOString(), changed_by_name: USERS[U].full_name }); } }
      if (this.t === "meisters") for (const r of arr) if (r.previous_meister_id) { const o = rows.find((x) => x.id === r.previous_meister_id); if (o) o.replaced_by_id = r.id; }
      save(d);
      return { data: this.one ? arr[0] : arr, error: null };
    }
    let hit = rows.filter((r) => this.f.every((fn) => fn(withJoin(r))));
    if (this.op === "update") { if (this.t === "guests" && this.v.guest_status) { d.guest_status_history ||= []; hit.forEach((r) => { if (r.guest_status !== this.v.guest_status) d.guest_status_history.push({ id: uid(), guest_id: r.id, status: this.v.guest_status, changed_at: new Date(Date.now() + 1000).toISOString(), changed_by_name: USERS[U].full_name }); }); }
      if (this.t === "guests" && "invite_sent_at" in this.v) { d.interactions ||= []; hit.forEach((r) => {
        if (this.v.invite_sent_at && !r.invite_sent_at) d.interactions.push({ id: uid(), meister_id: r.meister_id, method: "Email", direction: "Outbound", note: `Invite email sent to guest ${r.guest_name} to schedule a time.`, occurred_at: this.v.invite_sent_at, created_by: U, created_by_name: this.v.invite_sent_by_name, guest_id: r.id, guest_name: r.guest_name, kind: "guest_invite", created_at: new Date().toISOString() });
        if (!this.v.invite_sent_at && r.invite_sent_at) d.interactions = d.interactions.filter((i) => !(i.guest_id === r.id && i.kind === "guest_invite"));
      }); }
      hit.forEach((r) => Object.assign(r, this.v, { updated_at: new Date().toISOString() })); save(d); return { data: this.one ? hit[0] || null : hit, error: null }; }
    if (this.op === "delete") { d[this.t] = rows.filter((r) => !hit.includes(r)); save(d); return { data: null, error: null }; }
    let out = hit.map(withJoin);
    if (/->>/.test(this.sel || "")) out = out.map((r) => Object.fromEntries(this.sel.split(",").map((c) => c.trim()).map((c) => [c.split("->>").pop(), jget(r, c)])));
    for (const [k, asc] of this.ord.slice().reverse()) out.sort((a, b) => { const x = get(a, k) ?? "", y = get(b, k) ?? ""; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
    if (this.opts?.head) return { data: null, count: out.length, error: null };
    if (this.one) { if (!out.length && !this.maybe) return { data: null, error: { message: "not found", code: "PGRST116" } }; return { data: out[0] || null, error: null }; }
    if (this.lim) out = out.slice(0, this.lim);
    if (this.rg) out = out.slice(this.rg[0], Math.min(this.rg[1] + 1, this.rg[0] + 1000));
    else if (!this.lim) out = out.slice(0, 1000); // like Supabase: 1,000 rows max per request
    return { data: out, count: out.length, error: null };
  }
}
function rpc(name, a) {
  const d = db();
  const nk = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const z5 = (x) => String(x || "").replace(/\D/g, "").slice(0, 5) || null;
  const meCrm = (((d.profiles || []).find((p) => p.id === U) || USERS[U]).crm_access !== false);
  const liveGuests = () => (d.guests || []).filter((g) => { const m = (d.meisters || []).find((x) => x.id === g.meister_id); return m && !m.deleted_at; });
  if (name === "guest_inquiry_candidates") {
    const out = [];
    for (const g of (d.guests || []).filter((g) => a.p_guests.includes(g.id))) for (const i of d.inquiries || []) {
      const em = g.email && String(i.email || "").toLowerCase() === g.email.toLowerCase(), nm = nk(g.guest_name).length > 2 && nk(i.name) === nk(g.guest_name);
      if ((em || nm) && i.id !== g.inquiry_id) out.push({ guest_id: g.id, inquiry_id: i.id, source: i.source || "direct", name: i.name, email: i.email, phone: i.phone, zip: i.zip, received_on: i.received_on, gih_levels: i.gih_levels || [], status: i.status, why: em ? "email" : z5(g.zip) && z5(i.zip) === z5(g.zip) ? "name_zip" : "name" });
    }
    return { data: out, error: null };
  }
  if (name === "search_inquiries_for_merge") { const q = a.p_q.toLowerCase(); return { data: (d.inquiries || []).filter((i) => (i.name || "").toLowerCase().includes(q) || (i.email || "").toLowerCase().includes(q)).slice(0, 25).map((i) => ({ ...i, source: i.source || "direct" })), error: null }; }
  if (name === "merge_guest_inquiry") {
    const g = (d.guests || []).find((x) => x.id === a.p_guest);
    if (!a.p_inquiry) { Object.assign(g, { inquiry_id: null, merged_at: null, merged_by_name: null }); save(d); return { data: { unmerged: true }, error: null }; }
    const i = d.inquiries.find((x) => x.id === a.p_inquiry);
    const r = { merged: true, guest_email: !g.email && !!i.email, guest_zip: !g.zip && !!z5(i.zip), gih3: !g.gih_level3 && (i.gih_levels || []).includes(3) };
    Object.assign(g, { inquiry_id: i.id, merged_at: new Date().toISOString(), merged_by_name: USERS[U].full_name, email: g.email || i.email || null, zip: g.zip || z5(i.zip), gih_level3: g.gih_level3 || (i.gih_levels || []).includes(3) });
    if (!i.email && g.email) i.email = g.email; if (!i.zip && g.zip) i.zip = g.zip;
    save(d); return { data: r, error: null };
  }
  if (name === "undo_referral_import") { const inq = d.inquiries || []; const gone = inq.filter((q) => q.import_batch === a.p_batch && q.source === "referral" && q.status !== "Moved"); d.inquiries = inq.filter((q) => !gone.includes(q)); d.inquiries.forEach((q) => { if (q.import_batch === a.p_batch) q.import_batch = null; }); (d.referral_imports || []).forEach((r) => { if (r.id === a.p_batch) r.undone_at = new Date().toISOString(); }); save(d); return { data: { deleted: gone.length, kept: 0, paths: [] }, error: null }; }
  if (name === "inquiry_email_siblings") { const out = []; const inq = d.inquiries || []; const lo = (x) => String(x || "").toLowerCase(); for (const a2 of inq) for (const b2 of inq) { if (a2.id === b2.id) continue; const se = !!a2.email && lo(a2.email) === lo(b2.email), hand = (a2.merged_into || a2.id) === (b2.merged_into || b2.id); if (se || hand) out.push({ inquiry_id: a2.id, sibling_id: b2.id, sibling_source: b2.source || "direct", sibling_name: b2.name, same_email: se, merged_by_name: a2.merged_into === b2.id ? a2.merged_by_name : b2.merged_into === a2.id ? b2.merged_by_name : null }); } return { data: out, error: null }; }
  // MERGE TWO ENTRIES BY HAND (the real one also keeps GIH 3, invite, ZIP, phone and moved status in step)
  if (name === "merge_inquiries") {
    const inq = d.inquiries || [], get = (id) => inq.find((x) => x.id === id);
    let a2 = get(a.p_a), b2 = get(a.p_b); if (a2.merged_into) a2 = get(a2.merged_into); if (b2.merged_into) b2 = get(b2.merged_into);
    if (a2.id === b2.id) return { data: { merged: true, already: true }, error: null };
    const rank = (x) => ["direct", "referral", "website"].indexOf(x.source || "direct");
    const [m, o] = rank(b2) < rank(a2) || (rank(b2) === rank(a2) && b2.created_at < a2.created_at) ? [b2, a2] : [a2, b2];
    Object.assign(o, { merged_into: m.id, merged_at: new Date().toISOString(), merged_by_name: USERS[U].full_name });
    inq.forEach((x) => { if (x.merged_into === o.id) x.merged_into = m.id; });
    let filled = false; if (!m.email && o.email) { m.email = o.email; filled = true; } else if (!o.email && m.email) { o.email = m.email; filled = true; }
    const l3 = (x) => (x.gih_levels || []).includes(3); if (l3(m) !== l3(o)) [m, o].forEach((x) => { if (!l3(x)) x.gih_levels = [...(x.gih_levels || []), 3]; });
    for (const [x, y] of [[m, o], [o, m]]) { if (!x.zip && y.zip) x.zip = y.zip; if (!x.phone && y.phone) x.phone = y.phone; if (!x.invite_sent_at && y.invite_sent_at) Object.assign(x, { invite_sent_at: y.invite_sent_at, invite_sent_by_name: y.invite_sent_by_name }); }
    save(d); return { data: { merged: true, main: m.id, email_filled: filled }, error: null };
  }
  if (name === "login_history") return USERS[U].is_admin ? { data: d.login_log || [], error: null } : { data: null, error: { message: "Admins only" } };
  if (name === "log_export") { (d.export_log ||= []).push({ id: d.export_log.length + 1, at: new Date().toISOString(), user_id: U, user_name: USERS[U].full_name, user_email: USERS[U].email, tool: a.p_tool, what: a.p_what, row_count: a.p_rows, detail: a.p_detail }); save(d); return { data: null, error: null }; }
  if (name === "unmerge_inquiry") { const r = (d.inquiries || []).find((x) => x.id === a.p_id); if (r) Object.assign(r, { merged_into: null, merged_at: null, merged_by_name: null }); save(d); return { data: { unmerged: !!r }, error: null }; }
  // Pipeline GIH levels: seed d.pipeline_gih = [{ email, levels }] (the real one reads the Sales Dashboard buyer list)
  // participating dealers (Concierge CRM Meisters with a dealership and ZIP)
  if (name === "dealer_locations") { const seen = new Set(); return { data: (d.meisters || []).filter((m) => !m.deleted_at && !m.departed_at && m.dealership && m.zip).filter((m) => { const k = m.dealership.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).map((m) => ({ dealership: m.dealership.trim(), city: m.city || "", state: m.state || "", zip: String(m.zip) })), error: null }; }
  if (name === "pipeline_gih_levels") { if (!d.pipeline_gih) return { data: null, error: { message: "Could not find the function public.pipeline_gih_levels in the schema cache" } }; return { data: d.pipeline_gih, error: null }; }
  if (name === "pipeline_applicant_guests") return { data: liveGuests().filter((g) => g.applicant_id).map((g) => ({ applicant_id: g.applicant_id, vip: !!g.vip, gih_level3: !!g.gih_level3 })), error: null };
  // PIPELINE MEISTER GUESTS (levels are just [3] here; the real one reads the buyer list)
  if (name === "pipeline_meister_guests") {
    const lo = (x) => String(x || "").trim().toLowerCase(), shown = (d.inquiries || []).filter((q) => q.applicant_id || q.status === "Moved" || q.source !== "referral" || (q.gih_levels || []).includes(3)), seen = new Set();
    return { data: liveGuests().filter((g) => g.gih_level3 && !g.applicant_id && !shown.some((q) => q.id === g.inquiry_id || (g.email && lo(q.email) === lo(g.email)) || (nk(q.name) === nk(g.guest_name) && z5(g.zip) && z5(q.zip) === z5(g.zip))))
      .filter((g) => { const k = lo(g.email) || g.id; if (seen.has(k)) return false; seen.add(k); return true; })
      .map((g) => { const m = d.meisters.find((x) => x.id === g.meister_id); return { guest_name: g.guest_name, zip: g.zip, vip: !!g.vip, levels: [3], l3_on: String(g.gih3_added_at || g.created_at || "").slice(0, 10), invite_sent: !!g.invite_sent_at, guest_id: meCrm ? g.id : null, guest_status: meCrm ? g.guest_status : null, meister_id: meCrm ? m.id : null, meister_name: meCrm ? m.name : null, dealership: meCrm ? m.dealership : null }; }), error: null };
  }
  if (name === "inquiry_guest_links") {
    const out = [];
    for (const g of liveGuests()) { const m = d.meisters.find((x) => x.id === g.meister_id); for (const i of d.inquiries || []) {
      if (a.p_inquiry && i.id !== a.p_inquiry) continue;
      const how = g.inquiry_id === i.id ? "merged" : g.email && String(i.email || "").toLowerCase() === g.email.toLowerCase() ? "email" : nk(g.guest_name).length > 2 && nk(i.name) === nk(g.guest_name) && z5(g.zip) && z5(g.zip) === z5(i.zip) ? "name_zip" : null;
      if (how) out.push({ same_email: !!(g.email && String(i.email || "").toLowerCase() === g.email.toLowerCase()), inquiry_id: i.id, how, guest_name: g.guest_name, invite_sent_at: g.invite_sent_at || null, invite_sent_by_name: g.invite_sent_by_name || null, guest_id: meCrm ? g.id : null, guest_status: meCrm ? g.guest_status : null, meister_id: meCrm ? m.id : null, meister_name: meCrm ? m.name : null, dealership: meCrm ? m.dealership : null });
    } }
    return { data: out, error: null };
  }
  if (name === "meister_guest_matches") { const nk = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); const keys = new Set(a.p_names.map(nk)); const me = (d.profiles || []).find((p) => p.id === U) || USERS[U]; const crm = me.crm_access !== false; return { data: (d.guests || []).filter((g) => keys.has(nk(g.guest_name))).map((g) => { const m = (d.meisters || []).find((x) => x.id === g.meister_id) || {}; return { name_key: nk(g.guest_name), guest_name: g.guest_name, guest_status: crm ? g.guest_status : null, meister_id: crm ? m.id : null, meister_name: crm ? m.name : null, dealership: crm ? m.dealership : null, guest_id: crm ? g.id : null, merged_inquiry_id: g.inquiry_id || null }; }), error: null }; }
  if (name === "level3_candidates") { const nk = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); const ph = (x) => String(x || "").replace(/\D/g, "").slice(-10); const E = new Set(a.p_emails.map((x) => x.toLowerCase())), N = new Set(a.p_names.map(nk)), P = new Set(a.p_phones.map(ph).filter((x) => x.length >= 10)); const me = (d.profiles || []).find((p) => p.id === U) || USERS[U]; const crm = me.crm_access !== false;
    return { data: { inquiries: (d.inquiries || []).filter((q) => E.has(String(q.email || "").toLowerCase()) || N.has(nk(q.name)) || P.has(ph(q.phone))).map((q) => ({ id: q.id, source: q.source || "direct", name: q.name, email: q.email, phone: q.phone, zip: q.zip, received_on: q.received_on, gih_levels: q.gih_levels || [], status: q.status })),
      guests: (d.guests || []).filter((g) => E.has(String(g.email || "").toLowerCase()) || N.has(nk(g.guest_name))).map((g) => { const m = (d.meisters || []).find((x) => x.id === g.meister_id) || {}; return { id: g.id, name: g.guest_name, email: g.email, zip: g.zip, gih_level3: !!g.gih_level3, status: crm ? g.guest_status : null, meister_id: crm ? m.id : null, meister_name: crm ? m.name : null }; }),
      applicants: (d.applicants || []).filter((x) => !x.deleted_at && N.has(nk(x.name))).map((x) => ({ id: x.id, name: x.name, city: x.city, state: x.state })) }, error: null }; }
  if (name === "level3_mark") { let nf = 0; (a.p_fill || []).forEach((f) => { const t = f.kind === "guest" ? (d.guests || []).find((g) => g.id === f.id) : (d.inquiries || []).find((q) => q.id === f.id); if (!t) return; let any = false; for (const k of f.kind === "guest" ? ["email", "zip"] : ["email", "zip", "phone"]) if (!t[k] && f[k]) { t[k] = f[k]; any = true; } if (any) nf++; }); a.__nf = nf;
    let ni = 0, ng = 0; (d.inquiries || []).forEach((q) => { if (a.p_inquiry_ids.includes(q.id) && !(q.gih_levels || []).includes(3)) { q.gih_levels = [...new Set([...(q.gih_levels || []), 3])].sort(); q.gih3_added_at = new Date().toISOString(); q.gih3_batch = a.p_batch; if (q.source === "referral") { q.source = "direct"; q.was_referral = true; q.l3_moved_at = q.gih3_added_at; q.l3_moved_batch = a.p_batch; } ni++; } }); (d.guests || []).forEach((g) => { if (a.p_guest_ids.includes(g.id) && !g.gih_level3) { g.gih_level3 = true; g.gih3_added_at = new Date().toISOString(); g.gih3_batch = a.p_batch; ng++; } }); save(d); return { data: { inquiries: ni, guests: ng, filled: a.__nf || 0 }, error: null }; }
  if (name === "undo_inquiry_import") { const log = (d.inquiry_imports || []).filter((x) => !x.undone_at).sort((x, y) => String(y.imported_at).localeCompare(String(x.imported_at)))[0]; if (!log || log.id !== a.p_batch) return { error: { message: "Only the most recent import can be undone" } }; const me = USERS[U]; if (!me.is_admin && log.imported_by !== U) return { error: { message: "Only the person who ran this import, or an admin, can undo it" } }; const keep = d.inquiries.filter((q) => q.import_batch !== a.p_batch || q.status === "Moved"); const del = d.inquiries.length - keep.length; const kept = keep.filter((q) => q.import_batch === a.p_batch).length; keep.forEach((q) => { if (q.import_batch === a.p_batch) q.import_batch = null; }); let um = 0; keep.forEach((q) => { if (q.gih3_batch === a.p_batch) { q.gih_levels = (q.gih_levels || []).filter((x) => x !== 3); q.gih3_added_at = null; q.gih3_batch = null; um++; } }); (d.guests || []).forEach((g) => { if (g.gih3_batch === a.p_batch) { g.gih_level3 = false; g.gih3_added_at = null; g.gih3_batch = null; um++; } }); d.inquiries = keep; log.undone_at = new Date().toISOString(); save(d); return { data: { deleted: del, kept, unmarked: um, paths: [] }, error: null }; }
  if (name === "set_user_access") { if (!USERS[U].is_admin) return { error: { message: "Only admins can change access" } }; if (a.p_user === U) return { error: { message: "You can't change your own access" } }; const p = d.profiles.find((x) => x.id === a.p_user); p.is_admin = a.p_level === "admin"; p.crm_access = a.p_level !== "profiles"; save(d); return { data: null, error: null }; }
  if (name === "set_dashboard_access") { if (!USERS[U].is_admin) return { error: { message: "Only admins can change Sales Dashboard access" } }; const p = d.profiles.find((x) => x.id === a.p_user); p.dashboard_access = !!a.p_access; save(d); return { data: null, error: null }; }
  if (name === "set_crm_access") { const p = d.profiles.find((x) => x.id === a.p_user); if (!USERS[U].is_admin) return { error: { message: "Only admins can change CRM access" } }; p.crm_access = a.p_access; save(d); return { data: null, error: null }; }
  if (name === "set_meister_departed") {
    const m = (d.meisters || []).find((x) => x.id === a.p_id); if (!m) return { error: { message: "Meister not found" } };
    const who = USERS[U].full_name; d.status_history ||= [];
    if (a.p_departed) {
      const was = m.departed_at; Object.assign(m, { departed_at: a.p_when || m.departed_at || new Date().toISOString(), departed_note: (a.p_note || "").trim() || null, departed_by_name: who });
      if (!was) d.status_history.push({ id: uid(), meister_id: m.id, from_status: m.status, to_status: "Departed", changed_by_name: who, changed_at: new Date().toISOString() });
      if (a.p_close_follow_ups) (d.follow_ups || []).forEach((f) => { if (f.meister_id === m.id && !f.done_at) f.done_at = new Date().toISOString(); });
    } else {
      const was = m.departed_at; Object.assign(m, { departed_at: null, departed_note: null, departed_by_name: null });
      if (was) d.status_history.push({ id: uid(), meister_id: m.id, from_status: "Departed", to_status: m.status, changed_by_name: who, changed_at: new Date().toISOString() });
    }
    save(d); return { data: null, error: null };
  }
  return { data: null, error: null };
}
let session = { user: { id: U, email: USERS[U].email }, access_token: "x" };
// the idle sign out (crm/js/security.js) needs a last activity time; tests can set an old one
if (!localStorage.getItem("grc-last-active")) localStorage.setItem("grc-last-active", String(Date.now()));
export const supabase = {
  from: (t) => new Q(t),
  rpc: async (n, a) => rpc(n, a),
  functions: { invoke: async (n, { body }) => { const d = db(); if (n !== "admin-users") return { error: { message: "Failed to send a request to the Edge Function" } }; if (body.action === "reset_password") { if (localStorage.getItem("oldfn")) return { data: null, error: { message: "non-2xx", context: { status: 400, json: async () => ({ error: "Enter a valid email." }) } } }; d.pwresets = (d.pwresets || []).concat([{ user_id: body.user_id, password: body.password }]); save(d); return { data: { ok: true }, error: null }; } if (d.profiles.some((p) => p.email === body.email)) return { data: null, error: { message: "non-2xx", context: { json: async () => ({ error: "A login with that email already exists." }) } } }; const id = uid(); d.profiles.push({ id, full_name: body.full_name, email: body.email, is_admin: body.level === "admin", crm_access: body.level !== "profiles", dashboard_access: false }); save(d); return { data: { id }, error: null }; } },
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signInWithPassword: async () => { session = { user: { id: U, email: USERS[U].email }, access_token: "x" }; return { data: { session }, error: null }; },
    signOut: async () => { session = null; return { error: null }; },
    updateUser: async () => ({ error: null }),
  },
  channel: () => { const c = { on: () => c, subscribe: (cb) => { if (typeof cb === "function") setTimeout(() => cb("SUBSCRIBED"), 0); return c; }, track: async () => {}, presenceState: () => ({}) }; return c; },
  removeChannel: () => {},
  storage: { from: (b) => ({
    upload: async (path, file) => { const d = db(); d.__files ||= {}; d.__files[path] = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file); }); save(d); return { data: { path }, error: null }; },
    createSignedUrl: async (path) => ({ data: { signedUrl: db().__files?.[path] || "about:blank" }, error: null }),
    download: async (path) => { const u = db().__files?.[path]; if (!u) return { data: null, error: { message: "Object not found" } }; return { data: await (await fetch(u)).blob(), error: null }; },
    remove: async (paths) => { const d = db(); paths.forEach((p) => delete (d.__files || {})[p]); save(d); return { error: null }; },
  }) },
};
