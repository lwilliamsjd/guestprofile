// Guest Pipeline: everyone in Guest Tracker in one list, grouped by how far along they are.
//   Applicants  = interviewed by the Concierge Team (applicant profiles)
//   Inquiries   = direct contact (phone, email, referral), not yet interviewed
//   Level 3     = everyone else who reached Level 3: Level 3 Data entries, Level 3 guests who are only on a
//                 Meister's guest list, and Level 3 referrals. Each is marked with where they came from.
// assemblePipeline() builds the rows (used by the Pipeline tab); buildPipelineReport() turns
// them into a printable landscape PDF. Dealer details only come through for Concierge CRM users
// (the database nulls them for everyone else).
import { REGION_OF, STATE_NAMES } from "../../crm/js/guestmap.js";
import { ZIP3 } from "../../crm/js/zip3.js";
import { GRGT_LOGO } from "./logo.js?v=202612281710";

export const AREAS = ["South", "Northeast", "West", "Midwest"];
// Concierge Recommendation (concierge_rec). The stored value for Green stays "Approve", but it is shown as
// "Recommended": approval comes later (Meister nomination, then internal review). Rob, Dec 2026
export const RECS = [
  { key: "Approve", label: "Green", word: "Recommended", color: "#1f9d55" },
  { key: "Waitlist", label: "Yellow", word: "Waitlist", color: "#d4a20b" },
  { key: "Decline", label: "Red", word: "Decline", color: "#d42a3f" },
  { key: "", label: "Not set", word: "", color: "#a1a1aa" },
];
export const STAGES = [
  { key: "app", title: "Applicants", sub: "Interviewed by the Concierge Team", color: "#18181b" },
  { key: "inq", title: "Inquiries", sub: "Direct contact by phone, email or referral", color: "#e0263f" },
  { key: "l3", title: "Level 3", sub: "Reached Level 3, not yet an inquiry or applicant", color: "#1f9d55" },
];

const low = (s) => String(s || "").trim().toLowerCase();
const has = (s) => String(s || "").trim().length > 0;
const NONE = /^(none|n\/a|na|no|-|—)$/i;
// Toyota / Lexus owner from the interview: a vehicle listed under Toyota / Lexus History, or (older
// profiles) a Previous Toyota / Lexus note that isn't "none"
const tlHistory = (a) => (Array.isArray(a.toyota_history) && a.toyota_history.some((h) => has(h && h.model)))
  || (has(a.previous_toyota_lexus) && !/^\s*(none|no|nope|n\/?a|0|nothing)\b/i.test(a.previous_toyota_lexus));

function place(r) {
  let st = String(r.state || "").trim().toUpperCase();
  let city = String(r.city || "").trim();
  if (!STATE_NAMES[st]) {
    const z = ZIP3[String(r.zip || "").replace(/\D/g, "").slice(0, 3)];
    st = z ? z[3] : "";
    if (!city && z) city = z[2];
  }
  return { city, state: st, area: REGION_OF[st] || "No location", loc: [city, st].filter(Boolean).join(", ") };
}

// Meister guest links → a dealer relationship. Links without a Meister mean "nominated, but not
// shown to this user".
function dealerFrom(links, fallback, fallbackKind) {
  const withM = links.find((l) => l.meister_id || l.meister_name || l.dealership);
  if (withM) return { kind: "nominated", text: withM.dealership || withM.meister_name || "Dealer", meister: withM.meister_name || "", status: withM.guest_status || "" };
  if (links.length) return { kind: "hidden", text: "Dealer nominated", meister: "", status: "" };
  if (has(fallback) && !NONE.test(String(fallback).trim())) return { kind: fallbackKind, text: String(fallback).trim(), meister: "", status: "" };
  return { kind: "none", text: "", meister: "", status: "" };
}

// applicants, inquiries: raw rows. appGuests: guests rows with applicant_id (CRM users only).
// inqLinks: inquiry_guest_links() rows.
export function assemblePipeline({ applicants = [], inquiries = [], appGuests = [], inqLinks = [], gihLevels = [], meisterGuests = [] }) {
  // GIH levels reached in the Sales Dashboard buyer list, by email (Level 3 Data entries only carry Level 3)
  const gihByEmail = new Map(gihLevels.map((g) => [low(g.email), (g.levels || []).map(Number)]));
  const gihOf = (...emails) => emails.flatMap((e) => gihByEmail.get(low(e)) || []);
  const linksByInq = new Map();
  inqLinks.forEach((l) => { if (!linksByInq.has(l.inquiry_id)) linksByInq.set(l.inquiry_id, []); linksByInq.get(l.inquiry_id).push(l); });
  const inqByApp = new Map();
  inquiries.forEach((q) => { if (q.applicant_id) { if (!inqByApp.has(q.applicant_id)) inqByApp.set(q.applicant_id, []); inqByApp.get(q.applicant_id).push(q); } });
  const inqById = new Map(inquiries.map((q) => [q.id, q]));
  const guestsByApp = new Map();
  appGuests.forEach((g) => {
    if (!g.applicant_id) return;
    if (!guestsByApp.has(g.applicant_id)) guestsByApp.set(g.applicant_id, []);
    guestsByApp.get(g.applicant_id).push({ email: g.email || "", meister_id: g.meister_id, meister_name: g.meisters?.name || "", dealership: g.meisters?.dealership || "", guest_status: g.guest_status || "", vip: !!g.vip, gih3: !!g.gih_level3, inquiry_id: g.inquiry_id || null });
  });

  const app = applicants.map((a) => {
    const gs = guestsByApp.get(a.id) || [];
    // the applicant's inquiries: moved to this profile, or merged into their Meister guest
    const qs = [...new Set([...(inqByApp.get(a.id) || []), ...gs.map((g) => inqById.get(g.inquiry_id)).filter(Boolean)])];
    const links = [...gs, ...qs.flatMap((q) => linksByInq.get(q.id) || [])];
    const ag = qs.find((q) => q.vip && q.ag_approved);
    const handler = (ag || qs.find((q) => q.vip && has(q.handler)))?.handler || "";
    return {
      stage: "app", id: a.id, href: `#/p/${a.id}`, name: a.name || "(no name)", no: a.profile_no || null, ...place(a),
      vip: !!a.vip || qs.some((q) => q.vip) || gs.some((g) => g.vip), ag: !!ag, handler: String(handler).trim(),
      dnc: qs.some((q) => q.vip && q.do_not_contact), existing: qs.some((q) => q.existing_customer) || tlHistory(a), le: !!a.launch_edition, lfa: a.lfa_status === "Owned" || !!a.lfa_owner || qs.some((q) => q.lfa_owner), me: !!a.me_list || qs.some((q) => q.me_list), agl: !!a.ag_list || qs.some((q) => q.ag_list),
      gih: [...new Set([...qs.flatMap((q) => q.gih_levels || []), ...(gs.some((g) => g.gih3) ? [3] : []), ...gihOf(...qs.map((q) => q.email), ...gs.map((g) => g.email))].map(Number))].sort(),
      dealer: dealerFrom(links, a.preferred_dealer, "preferred"),
      rec: RECS.some((r) => r.key && r.key === a.concierge_rec) ? a.concierge_rec : "",
      ref: qs.some((q) => q.was_referral || q.source === "referral"), mg: links.length > 0,
      timing: has(a.target_quarter) ? String(a.target_quarter).trim() : "",
      date: a.interview_date || "", profileStatus: a.status || "",
    };
  });

  const open = inquiries.filter((q) => q.status !== "Moved" && !q.applicant_id);
  const direct = open.filter((q) => q.source !== "website" && q.source !== "referral"); // Referrals (not engaged yet) aren't a Pipeline stage
  const directEmails = new Set(direct.map((q) => low(q.email)).filter(Boolean));
  const mapInq = (q, stage) => ({
    stage, id: q.id, href: `#/${stage === "l3" ? "level3" : "inquiries"}/${q.id}`, name: q.name || "(no name)", ...place(q),
    vip: !!q.vip, ag: !!(q.vip && q.ag_approved), handler: String(q.handler || "").trim(), dnc: !!(q.vip && q.do_not_contact),
    lfa: !!q.lfa_owner, me: !!q.me_list, agl: !!q.ag_list, existing: !!q.existing_customer, gih: [...new Set([...(q.gih_levels || []), ...(stage === "l3" ? [3] : []), ...gihOf(q.email)].map(Number))].sort(),
    dealer: dealerFrom(linksByInq.get(q.id) || [], q.closest_dealer, "nearest"),
    method: q.method || "", referred: String(q.referred_by || "").trim(), response: q.customer_response || "",
    ref: !!q.was_referral || q.source === "referral", mg: (linksByInq.get(q.id) || []).length > 0,
    timing: has(q.purchase_timeframe) ? String(q.purchase_timeframe).trim() : "",
    date: q.received_on || "", invite: !!q.invite_sent_at || (linksByInq.get(q.id) || []).some((l) => l.invite_sent_at),
  });
  // a Level 3 entry folded into an open inquiry (same email, or merged by hand) keeps its tags on the inquiry row
  const l3Twins = (q) => open.filter((w) => w.source === "website" && ((q.email && low(w.email) === low(q.email)) || w.merged_into === q.id || q.merged_into === w.id));
  const inq = direct.map((q) => {
    const r = mapInq(q, "inq"), tw = l3Twins(q);
    if (tw.length) { r.lfa ||= tw.some((w) => w.lfa_owner); r.me ||= tw.some((w) => w.me_list); r.agl ||= tw.some((w) => w.ag_list); }
    return r;
  });
  // someone on both lists (same email) has already been in touch: count them once, under Inquiries
  // (same for a Level 3 entry merged by hand with an open inquiry)
  const directIds = new Set(direct.map((q) => q.id)), mergedIntoL3 = new Set(direct.map((q) => q.merged_into).filter(Boolean));
  const web = open.filter((q) => q.source === "website" && !(q.email && directEmails.has(low(q.email))) && !(q.merged_into && directIds.has(q.merged_into)) && !mergedIntoL3.has(q.id));
  // Referrals who reached Level 3 are in this stage too, marked Referral. One who also has a Level 3 entry
  // (same email, or merged) is that entry; one who is also an open inquiry stays there.
  const same = (a, b) => !!(a.email && low(a.email) === low(b.email)) || a.merged_into === b.id || b.merged_into === a.id;
  const refs = open.filter((q) => q.source === "referral" && (q.gih_levels || []).map(Number).includes(3) && !direct.some((d) => same(q, d)));
  const l3 = web.map((q) => {
    const r = mapInq(q, "l3");
    refs.filter((w) => same(w, q)).forEach((w) => {
      const t = mapInq(w, "l3");
      ["vip", "ag", "dnc", "lfa", "me", "agl", "existing", "ref", "mg", "invite"].forEach((k) => { r[k] = r[k] || t[k]; });
      r.handler = r.handler || t.handler;
      if (["none", "nearest"].includes(r.dealer.kind) && ["nominated", "hidden"].includes(t.dealer.kind)) r.dealer = t.dealer;
    });
    return r;
  });
  const usedRef = new Set(refs.filter((w) => web.some((q) => same(w, q))).map((w) => w.id));
  // dated by when they were marked Level 3, not when they were referred
  refs.filter((w) => !usedRef.has(w.id)).forEach((w) => l3.push({ ...mapInq(w, "l3"), href: `#/referrals/${w.id}`, date: String(w.gih3_added_at || w.received_on || "").slice(0, 10) }));
  // Level 3 guests who are only on a Meister's guest list (pipeline_meister_guests()). One with the same name
  // and state as a profile that isn't linked to a guest yet is counted once, on the profile.
  const nameKey = (s) => low(s).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  meisterGuests.forEach((g, i) => {
    const pl = place({ zip: g.zip }), dealer = dealerFrom([g], "", ""), key = nameKey(g.guest_name);
    const twin = pl.state && app.find((a) => a.state === pl.state && nameKey(a.name) === key);
    if (twin) {
      twin.gih = [...new Set([...twin.gih, ...(g.levels || []).map(Number), 3])].sort(); twin.mg = true; twin.vip = twin.vip || !!g.vip;
      if (!["nominated", "hidden"].includes(twin.dealer.kind)) twin.dealer = dealer;
      return;
    }
    l3.push({
      stage: "l3", id: g.guest_id || `mg${i}`, href: g.guest_id ? `../crm/#/meister/${g.meister_id}/guests/${g.guest_id}` : "", name: g.guest_name || "(no name)", ...pl,
      vip: !!g.vip, ag: false, handler: "", dnc: false, lfa: false, me: false, agl: false, existing: false,
      gih: [...new Set([...(g.levels || []).map(Number), 3])].sort(), dealer, ref: false, mg: true,
      method: "", referred: "", response: "", timing: "", date: String(g.l3_on || "").slice(0, 10), invite: !!g.invite_sent,
    });
  });

  const recOrder = (r) => ["Approve", "Waitlist", "", "Decline"].indexOf(r.rec);
  app.sort((a, b) => recOrder(a) - recOrder(b) || (b.vip - a.vip) || a.name.localeCompare(b.name));
  inq.sort((a, b) => (b.ag - a.ag) || (b.vip - a.vip) || a.name.localeCompare(b.name));
  l3.sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.name.localeCompare(b.name));
  return { app, inq, l3, all: [...app, ...inq, ...l3], dupes: open.filter((q) => q.source === "website").length - web.length };
}

export function pipelineStats(P) {
  const all = P.all;
  const days = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const byArea = [...AREAS, "No location"].map((a) => ({ area: a, app: P.app.filter((r) => r.area === a).length, inq: P.inq.filter((r) => r.area === a).length, l3: P.l3.filter((r) => r.area === a).length }))
    .map((x) => ({ ...x, n: x.app + x.inq + x.l3 })).filter((x) => x.area !== "No location" || x.n);
  const states = new Map();
  all.forEach((r) => { if (!r.state) return; const s = states.get(r.state) || { st: r.state, name: STATE_NAMES[r.state] || r.state, n: 0, app: 0, inq: 0, l3: 0 }; s.n++; s[r.stage]++; states.set(r.state, s); });
  const timing = new Map();
  [...P.app, ...P.inq].forEach((r) => { if (r.timing) timing.set(r.timing, (timing.get(r.timing) || 0) + 1); });
  const tOrder = (k) => (k === "ASAP" ? "0" : /^Q[1-4]\s+\d{4}$/.test(k) ? "1" + k.slice(-4) + k.slice(1, 2) : /^\d{4}$/.test(k) ? "1" + k + "9" : "9" + k);
  return {
    total: all.length,
    vip: all.filter((r) => r.vip).length,
    ag: all.filter((r) => r.ag).length,
    nominated: all.filter((r) => r.dealer.kind === "nominated" || r.dealer.kind === "hidden").length,
    gih3: all.filter((r) => r.gih.includes(3)).length,
    l3Mg: P.l3.filter((r) => r.mg).length,
    l3Ref: P.l3.filter((r) => r.ref).length,
    lfa: all.filter((r) => r.lfa).length,
    me: all.filter((r) => r.me).length,
    agl: all.filter((r) => r.agl).length,
    gihLv: [1, 2, 3].map((n) => ({ n, c: all.filter((r) => r.gih.includes(n)).length })).concat([{ n: 0, c: all.filter((r) => !r.gih.length).length }]),
    rec: RECS.map((x) => ({ ...x, n: P.app.filter((r) => r.rec === x.key).length })),
    l3Week: P.l3.filter((r) => (r.date || "") >= days(7)).length,
    l3Month: P.l3.filter((r) => (r.date || "") >= days(30)).length,
    inqMonth: P.inq.filter((r) => (r.date || "") >= days(30)).length,
    byArea, states: [...states.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)),
    timing: [...timing.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => tOrder(a.k).localeCompare(tOrder(b.k))),
  };
}

// ---------------------------------------------------------------- PDF
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtD = (d) => (d ? new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "2-digit" }) : "");
const pctS = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : "—");
const recOf = (k) => RECS.find((r) => r.key === k) || RECS[3];

// Tags in order of importance, so a narrow cell trims the least important. LFA Owner, ME List and AG List
// show on every stage (applicants also get them from a linked inquiry).
// When the full labels won't fit the cell (about 160px), they shorten (AGL, AGA, ME, LFA, DNC) instead of being cut off.
// AG List (an HQ referral from AG) and AG Approved are different things, so neither is ever just "AG".
function tags(r) {
  const t = [];
  if (r.vip) t.push(["vip", "VIP", "VIP"]);
  if (r.ag) t.push(["ag", "AG Approved", "AGA"]);
  if (r.agl) t.push(["agl", "AG List", "AGL"]);
  if (r.me) t.push(["me", "ME List", "ME"]);
  if (r.lfa) t.push(["lfa", "LFA Owner", "LFA"]);
  if (r.dnc) t.push(["dnc", "Do not contact", "DNC"]);
  if (r.le) t.push(["le", "Launch Ed.", "LE"]);
  if (r.existing) t.push(["", "Toyota/Lexus owner", "T/L"]);
  const width = (i) => t.reduce((w, x) => w + x[i].length * 6.4 + 15, 0);
  const i = width(1) > 160 ? 2 : 1;
  return t.map((x) => `<span class="tg ${x[0]}"${i === 2 ? ` title="${x[1]}"` : ""}>${x[i]}</span>`).join("");
}
export const TAG_KEY = "AGA = AG Approved · AGL = AG List (HQ referral) · ME = ME List · LFA = LFA Owner · T/L = Toyota/Lexus owner · LE = Launch Edition · DNC = Do not contact";
// Level 3 stage: how they got here. Short labels when someone is both.
export const FROM_KEY = "Meister (MG) = on a Meister's guest list · REF = Referral";
const fromCell = (r) => {
  if (!r.mg && !r.ref) return `<span class="mut">Online</span>`;
  const both = r.mg && r.ref;
  return `${r.mg ? `<span class="tg mg" title="On a Meister's guest list">${both ? "MG" : "Meister"}</span>` : ""}${r.ref ? `<span class="tg ref" title="Referral">${both ? "REF" : "Referral"}</span>` : ""}`;
};
// GIH profile levels done: three boxes, filled when that level is complete
const gihCell = (r) => (r.gih.length ? `<span class="gl">${[1, 2, 3].map((n) => `<i class="${r.gih.includes(n) ? "on" : ""}">${n}</i>`).join("")}</span>` : `<span class="mut">—</span>`);
function dealerCell(d) {
  if (d.kind === "nominated") return `<b>${esc(d.text)}</b>${d.meister ? `<span class="mut"> · ${esc(d.meister)}</span>` : ""}`;
  if (d.kind === "hidden") return `<b>${esc(d.text)}</b>`;
  if (d.kind === "preferred") return `${esc(d.text)}<span class="mut"> · preferred</span>`;
  if (d.kind === "nearest") return `<span class="mut">Nearest: ${esc(d.text)}</span>`;
  return `<span class="mut">—</span>`;
}

const COLS = {
  app: [
    { h: "Rec.", w: 70, c: (r) => `<i class="rd" style="background:${recOf(r.rec).color}"></i><span style="color:${recOf(r.rec).color};font-weight:700">${recOf(r.rec).label}</span>` },
    { h: "Name", w: 165, c: (r) => `<b>${esc(r.name)}</b>${r.no ? `<span class="mut"> #${r.no}</span>` : ""}` },
    { h: "Location", w: 112, c: (r) => esc(r.loc) || `<span class="mut">—</span>` },
    { h: "Dealer relationship", w: 200, c: (r) => dealerCell(r.dealer) },
    { h: "Tags", w: 160, c: tags },
    { h: "GIH", w: 62, c: gihCell },
    { h: "Toyota contact", w: 100, c: (r) => esc(r.handler) || `<span class="mut">—</span>` },
    { h: "Delivery", w: 62, c: (r) => esc(r.timing) || `<span class="mut">—</span>` },
  ],
  inq: [
    { h: "Name", w: 150, c: (r) => `<b>${esc(r.name)}</b>` },
    { h: "Location", w: 100, c: (r) => esc(r.loc) || `<span class="mut">—</span>` },
    { h: "Dealer relationship", w: 165, c: (r) => dealerCell(r.dealer) },
    { h: "Tags", w: 175, c: tags },
    { h: "GIH", w: 60, c: gihCell },
    { h: "Toyota contact", w: 100, c: (r) => esc(r.handler) || `<span class="mut">—</span>` },
    { h: "How", w: 100, c: (r) => `${esc(r.method)}${r.referred ? `<span class="mut"> · ${esc(r.referred)}</span>` : ""}` },
    { h: "Timing", w: 68, c: (r) => esc(r.timing) || `<span class="mut">—</span>` },
    { h: "Received", w: 54, c: (r) => esc(fmtD(r.date)) },
  ],
  l3: [
    { h: "Name", w: 108, c: (r) => `<span class="nt"><span class="ntg">${r.vip ? `<span class="tg vip">VIP</span>` : ""}${r.agl ? `<span class="tg agl" title="AG List (HQ referral)">AGL</span>` : ""}${r.me ? `<span class="tg me" title="ME List">ME</span>` : ""}${r.lfa ? `<span class="tg lfa" title="LFA Owner">LFA</span>` : ""}</span><b>${esc(r.name)}</b></span>` },
    { h: "From", w: 64, c: fromCell },
    { h: "Location", w: 74, c: (r) => esc(r.loc) || `<span class="mut">—</span>` },
    { h: "Dealer", w: 82, c: (r) => dealerCell(r.dealer) },
    { h: "GIH", w: 56, c: gihCell },
    { h: "Level 3", w: 54, c: (r) => esc(fmtD(r.date)) },
    { h: "Invite", w: 36, c: (r) => (r.invite ? `<span class="ok">Sent</span>` : `<span class="mut">—</span>`) },
  ],
};
export const PIPELINE_COLS = COLS;

const ROWS = { app: 23, inq: 23, l3: 23 };

export function buildPipelineReport(P, opts = {}) {
  const S = pipelineStats(P);
  const generated = new Date().toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  const title = opts.title || "GR GT Guest Pipeline";
  const pages = [];

  // ---- page 1: summary
  const stageN = { app: P.app.length, inq: P.inq.length, l3: P.l3.length };
  const maxArea = Math.max(1, ...S.byArea.map((x) => x.n));
  const recTotal = Math.max(1, P.app.length);
  const take = [];
  take.push(`<b>${S.total} people</b> are in the pipeline: ${stageN.app} interviewed, ${stageN.inq} in direct contact and ${stageN.l3} at Level 3 who are not yet an inquiry or applicant.`);
  if (P.app.length) take.push(`<b>${S.rec[0].n} of ${P.app.length} applicants</b> are Green (Recommended), ${S.rec[1].n} Yellow (Waitlist)${S.rec[2].n ? ` and ${S.rec[2].n} Red (Decline)` : ""}${S.rec[3].n ? `; ${S.rec[3].n} not set yet` : ""}.`);
  if (S.vip) take.push(`<b>${S.vip} VIP${S.vip === 1 ? "" : "s"}</b> across the pipeline, ${S.ag} AG Approved.`);
  if (S.agl) take.push(`<b>${S.agl} ${S.agl === 1 ? "person" : "people"}</b> on the AG List (HQ referrals from AG).`);
  if (S.l3Month) take.push(`<b>${S.l3Month} new Level 3 profiles</b> in the last 30 days (${S.l3Week} in the last 7).`);
  const topA = S.byArea.filter((x) => x.area !== "No location").sort((a, b) => b.n - a.n)[0];
  if (topA && topA.n) take.push(`The <b>${topA.area}</b> leads with ${topA.n} people (${pctS(topA.n, S.total)}); top states ${S.states.slice(0, 3).map((s) => `${s.name} (${s.n})`).join(", ")}.`);
  if (S.nominated) take.push(`<b>${S.nominated}</b> ${S.nominated === 1 ? "is" : "are"} on a dealer's guest list, <b>${S.l3Mg}</b> of them at Level 3.${S.l3Ref ? ` <b>${S.l3Ref}</b> at Level 3 ${S.l3Ref === 1 ? "is a referral" : "are referrals"}.` : ""}`);

  pages.push(`
  <section class="page">
    <header class="band"><div><div class="eyebrow">GR GT CONCIERGE</div><h1>${esc(title)}</h1><div class="sub">${opts.filter ? `<b style="color:#fff">${esc(opts.filter)}</b> · ` : "Everyone in Guest Tracker, by stage · "}data as of ${esc(generated)}</div></div><img src="${GRGT_LOGO}" alt="GR GT"></header>
    <div class="stages">${STAGES.map((s, i) => `
      <div class="stage" style="--c:${s.color}"><div class="sn">${stageN[s.key]}</div><div class="st">${s.title}</div><div class="ss">${s.sub}</div><div class="sp"><i style="width:${(stageN[s.key] / Math.max(1, S.total)) * 100}%"></i></div><div class="sx">${pctS(stageN[s.key], S.total)} of the pipeline</div></div>${i < 2 ? `<div class="arrow">›</div>` : ""}`).join("")}
      <div class="stage total"><div class="sn">${S.total}</div><div class="st">Total</div><div class="ss">People in the pipeline</div></div>
    </div>
    <div class="kpis">
      <div class="k"><b class="gold">${S.vip}</b><span>VIP</span></div>
      <div class="k"><b>${S.ag}</b><span>AG Approved</span></div>
      <div class="k"><b>${S.nominated}</b><span>Dealer nominated</span></div>
      <div class="k"><b>${S.gih3}</b><span>Reached GIH Level 3</span></div>
      <div class="k"><b>${S.lfa}</b><span>LFA owners</span></div>
      <div class="k"><b>${S.agl}</b><span>AG List</span></div>
      <div class="k"><b>${S.me}</b><span>ME List</span></div>
      <div class="k"><b>${S.l3Month}</b><span>New Level 3, 30 days</span></div>
    </div>
    <div class="three">
      <div><h3>By area</h3>
        <table class="t sm"><thead><tr><th>Area</th><th class="r">Applicants</th><th class="r">Inquiries</th><th class="r">Level 3</th><th class="r">Total</th><th></th></tr></thead>
        <tbody>${S.byArea.map((x) => `<tr><td><b>${x.area}</b></td><td class="r">${x.app}</td><td class="r">${x.inq}</td><td class="r">${x.l3}</td><td class="r"><b>${x.n}</b></td><td><span class="bar"><i style="width:${(x.n / maxArea) * 100}%"></i></span>${pctS(x.n, S.total)}</td></tr>`).join("")}
        <tr class="tot"><td>Total</td><td class="r">${stageN.app}</td><td class="r">${stageN.inq}</td><td class="r">${stageN.l3}</td><td class="r">${S.total}</td><td></td></tr></tbody></table>
        <h3 style="margin-top:14px">Top states</h3>
        <div class="states">${S.states.slice(0, 8).map((s) => `<div><b>${esc(s.st)}</b><span>${esc(s.name)}</span><em>${s.n}</em></div>`).join("") || `<span class="mut">No locations yet</span>`}</div>
      </div>
      <div><h3>Applicant recommendation</h3>
        <div class="recbar">${S.rec.filter((x) => x.n).map((x) => `<i style="flex:${x.n};background:${x.color}"></i>`).join("") || `<i style="flex:1;background:#e3e3e7"></i>`}</div>
        <div class="reclist">${S.rec.map((x) => `<div><i class="rd" style="background:${x.color}"></i><span>${x.label}${x.word ? ` · ${x.word}` : ""}</span><b>${x.n}</b><em>${pctS(x.n, recTotal)}</em></div>`).join("")}</div>
        <h3 style="margin-top:14px">Delivery timing</h3>
        <div class="timing">${S.timing.slice(0, 7).map((x) => `<div><span>${esc(x.k)}</span><span class="bar"><i style="width:${(x.n / Math.max(1, ...S.timing.map((y) => y.n))) * 100}%"></i></span><b>${x.n}</b></div>`).join("") || `<span class="mut small">No timing recorded yet</span>`}</div>
        <p class="mut small">Target delivery (applicants) and purchase timeframe (inquiries).</p>
      </div>
      <div><h3>Key takeaways</h3><ul class="take">${take.map((t) => `<li>${t}</li>`).join("")}</ul>
        <h3 style="margin-top:14px">GIH profile levels done</h3><div class="timing">${S.gihLv.map((x) => `<div><span>${x.n ? `Level ${x.n}` : "Not recorded"}</span><span class="bar"><i style="width:${(x.c / Math.max(1, S.total)) * 100}%"></i></span><b>${x.c}</b></div>`).join("")}</div>
      </div>
    </div>
  </section>`);

  // ---- section pages
  const legend = {
    app: `<span class="lg"><i class="rd" style="background:${RECS[0].color}"></i>Green = Recommended</span><span class="lg"><i class="rd" style="background:${RECS[1].color}"></i>Yellow = Waitlist</span><span class="lg"><i class="rd" style="background:${RECS[2].color}"></i>Red = Decline</span><span class="lg"><i class="rd" style="background:${RECS[3].color}"></i>Not set</span><br><span class="mut">Short tags: ${TAG_KEY}</span>`,
    inq: `${P.inq.some((r) => r.agl) ? `<span class="tg agl">AG List</span> ${P.inq.filter((r) => r.agl).length} · ` : ""}${P.inq.some((r) => r.me) ? `<span class="tg me">ME List</span> ${P.inq.filter((r) => r.me).length} · ` : ""}Sorted AG Approved, then VIP, then name<br><span class="mut">Short tags: ${TAG_KEY}</span>`,
    l3: `Newest Level 3 first${P.l3.some((r) => r.agl) ? ` · <span class="tg agl">AGL</span> AG List` : ""}${P.l3.some((r) => r.me) ? ` · <span class="tg me">ME</span> ME List` : ""}${P.l3.some((r) => r.lfa) ? ` · <span class="tg lfa">LFA</span> LFA Owner` : ""}<br><span class="mut">From: ${FROM_KEY}<br>Nearest = closest dealer by ZIP, not a relationship</span>`,
  };
  const table = (key, rows) => `<table class="t list"><colgroup>${COLS[key].map((c) => `<col style="width:${c.w}px">`).join("")}</colgroup><thead><tr>${COLS[key].map((c) => `<th>${c.h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${COLS[key].map((c) => `<td>${c.c(r)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  STAGES.forEach((s) => {
    const rows = P[s.key];
    const max = s.key === "l3" ? ROWS.l3 * 2 : ROWS[s.key];
    const n = Math.max(1, Math.ceil(rows.length / max));
    const per = Math.ceil(rows.length / n) || max; // spread rows evenly, so the last page isn't a single row
    for (let i = 0; i < n; i++) {
      const chunk = rows.slice(i * per, (i + 1) * per);
      const body = !rows.length ? `<p class="mut">No one at this stage right now.</p>`
        : s.key === "l3" ? `<div class="split">${table("l3", chunk.slice(0, Math.ceil(chunk.length / 2)))}${chunk.length > 1 ? table("l3", chunk.slice(Math.ceil(chunk.length / 2))) : "<div></div>"}</div>`
        : table(s.key, chunk);
      pages.push(`
  <section class="page">
    <header class="hd" style="--c:${s.color}"><div><div class="eyebrow">GR GT GUEST PIPELINE${n > 1 ? ` · ${i + 1} OF ${n}` : ""}</div><h2><i class="sw"></i>${s.title} <span>${rows.length}</span></h2><div class="sub">${s.sub}</div></div><div class="legend">${legend[s.key]}</div></header>
    ${body}
  </section>`);
    }
  });

  const N = pages.length;
  const html = pages.map((p, i) => p.replace(/<\/section>$/, `<footer class="ft"><span>${esc(title)} · ${esc(generated)}${opts.by ? ` · ${esc(opts.by)}` : ""} · Confidential</span><span>Page ${i + 1} of ${N}</span></footer></section>`)).join("");

  const css = `
@page { size: letter landscape; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; background: #6b6b70; font-family: Inter, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #18181b; }
.tb { position: sticky; top: 0; z-index: 2; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 18px; background: #0a0a0b; color: #f2f2f3; font-size: 13px; margin-bottom: 20px; }
.tb button { background: #e0263f; color: #fff; border: 0; border-radius: 7px; padding: 9px 16px; font: 700 13px Inter, sans-serif; cursor: pointer; }
.page { width: 1056px; height: 816px; margin: 0 auto 24px; background: #fff; padding: 30px 38px 22px; display: flex; flex-direction: column; overflow: hidden; position: relative; }
@media print { html, body { background: #fff; } .tb { display: none; } .page { margin: 0; break-after: page; } .page:last-child { break-after: auto; } }
.band { display: flex; justify-content: space-between; align-items: center; background: #0a0a0b; color: #fff; margin: -30px -38px 16px; padding: 22px 38px 20px; border-bottom: 4px solid #e0263f; }
.band img { height: 30px; }
.band h1 { margin: 3px 0 2px; font-size: 30px; font-weight: 800; letter-spacing: -.01em; }
.band .sub { font-size: 11.5px; color: #b4b4bb; }
.eyebrow { font-size: 10px; font-weight: 800; letter-spacing: .16em; color: #e0263f; }
.hd { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #111; padding-bottom: 8px; margin-bottom: 10px; gap: 20px; }
.hd h2 { margin: 3px 0 1px; font-size: 22px; font-weight: 800; display: flex; align-items: center; gap: 9px; }
.hd h2 span { font-size: 14px; font-weight: 700; color: #fff; background: var(--c); border-radius: 20px; padding: 2px 10px; }
.hd .sw { width: 6px; height: 22px; border-radius: 2px; background: var(--c); }
.hd .sub { font-size: 11px; color: #5c5c64; }
.legend { font-size: 10px; color: #5c5c64; text-align: right; max-width: 460px; }
.lg { display: inline-flex; align-items: center; gap: 4px; margin-left: 10px; white-space: nowrap; }
h3 { font-size: 10px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; margin: 0 0 7px; color: #5c5c64; }
.stages { display: flex; align-items: stretch; gap: 8px; margin-bottom: 12px; }
.stage { flex: 1; border: 1px solid #e3e3e7; border-top: 4px solid var(--c); border-radius: 8px; padding: 10px 14px 10px; }
.stage.total { flex: .7; background: #0a0a0b; color: #fff; border-color: #0a0a0b; border-top-color: #e0263f; }
.stage.total .ss { color: #b4b4bb; }
.sn { font-size: 34px; font-weight: 800; line-height: 1; }
.st { font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; margin-top: 5px; }
.ss { font-size: 10.5px; color: #5c5c64; margin-top: 2px; line-height: 1.3; min-height: 27px; }
.sp { height: 6px; background: #f1f1f3; border-radius: 3px; overflow: hidden; margin-top: 6px; } .sp i { display: block; height: 100%; background: var(--c); }
.sx { font-size: 10px; color: #8a8a92; margin-top: 3px; }
.arrow { align-self: center; font-size: 26px; color: #c4c4ca; font-weight: 300; }
.kpis { display: grid; grid-template-columns: repeat(8, 1fr); gap: 8px; margin-bottom: 14px; }
.k { border: 1px solid #e3e3e7; border-radius: 8px; padding: 8px 12px; }
.k b { display: block; font-size: 22px; font-weight: 800; line-height: 1.1; } .k b.gold { color: #b88a1e; }
.k span { font-size: 10.5px; color: #5c5c64; }
.three { display: grid; grid-template-columns: 1.25fr 1fr 1.1fr; gap: 24px; flex: 1; min-height: 0; }
.three > div + div { border-left: 1px solid #ececef; padding-left: 22px; }
.t { width: 100%; border-collapse: collapse; font-size: 11px; table-layout: fixed; }
.t th { text-align: left; font-size: 9px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #8a8a92; padding: 0 6px 5px 0; border-bottom: 2px solid #111; white-space: nowrap; }
.t td { padding: 0 6px 0 0; height: 27px; border-bottom: 1px solid #ececef; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.t.sm { table-layout: auto; } .t.sm td { height: 24px; }
.t .r { text-align: right; } .t .tot td { font-weight: 800; border-top: 2px solid #111; border-bottom: none; }
.t.list tbody tr:nth-child(even) td { background: #fafafb; }
.split .nt { display: flex; flex-direction: column-reverse; line-height: 1.1; } .split .nt b { overflow: hidden; text-overflow: ellipsis; }
.split .nt .tg { font-size: 7px; padding: 0 3px; margin-top: 1px; vertical-align: top; } .split .tg.mg, .split .tg.ref { font-size: 7.5px; padding: 1px 4px; }
.split { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
.mut { color: #8a8a92; } .small { font-size: 10px; margin: 6px 0 0; } .ok { color: #1f9d55; font-weight: 700; }
.bar { display: inline-block; width: 60px; height: 7px; background: #f1f1f3; border-radius: 4px; margin-right: 6px; vertical-align: middle; overflow: hidden; }
.bar i { display: block; height: 100%; background: #e0263f; }
.rd { display: inline-block; width: 10px; height: 10px; border-radius: 50%; vertical-align: -1px; margin-right: 5px; }
.tg { display: inline-block; font-size: 8.5px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; border: 1px solid #d4d4d8; color: #3f3f46; border-radius: 4px; padding: 1px 5px; margin-right: 3px; vertical-align: 1px; }
.tg.vip { background: #fbf3df; border-color: #d4a94a; color: #8a6a1c; } .tg.ag { background: #e8f6ee; border-color: #6cc596; color: #0e5c31; }
.tg.lfa { background: #fdecee; border-color: #e0263f; color: #a01c30; }
.tg.me { background: #eaf1ff; border-color: #7aa6f5; color: #1d4fb8; }
.tg.agl { background: #fbeafd; border-color: #d98ae4; color: #85208f; }
.tg.mg { background: #e6f6f5; border-color: #58b9b2; color: #0d5f59; } .tg.ref { background: #fff1e3; border-color: #eba765; color: #8f4a0c; }
.gl { display: inline-flex; gap: 2px; vertical-align: middle; } .gl i { font-style: normal; width: 14px; height: 14px; border-radius: 3px; border: 1px solid #d4d4d8; color: #a1a1aa; font-size: 8.5px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
.gl i.on { background: #18181b; border-color: #18181b; color: #fff; }
.tg.dnc { background: #fdecee; border-color: #e88d99; color: #a01c30; } .tg.le { background: #18181b; border-color: #18181b; color: #fff; } .tg.gih { color: #5c5c64; }
.states { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
.states div { display: grid; grid-template-columns: 26px 1fr auto; font-size: 11px; padding: 4px 0; border-bottom: 1px solid #f0f0f2; } .states b { color: #e0263f; } .states span { color: #5c5c64; } .states em { font-style: normal; font-weight: 800; }
.recbar { display: flex; height: 14px; border-radius: 7px; overflow: hidden; gap: 2px; margin-bottom: 8px; }
.reclist div { display: grid; grid-template-columns: 16px 1fr 30px 36px; align-items: center; font-size: 11.5px; padding: 4px 0; border-bottom: 1px solid #f0f0f2; } .reclist b { text-align: right; } .reclist em { font-style: normal; color: #8a8a92; text-align: right; font-size: 10.5px; }
.timing div { display: grid; grid-template-columns: 1fr 70px 26px; align-items: center; font-size: 11px; padding: 3px 0; } .timing b { text-align: right; } .timing .bar { width: 64px; }
.take { margin: 0; padding-left: 15px; font-size: 11px; line-height: 1.45; color: #3a3a40; } .take li { margin-bottom: 6px; } .take li::marker { color: #e0263f; }
.ft { display: flex; justify-content: space-between; font-size: 9.5px; color: #8a8a92; border-top: 1px solid #e3e3e7; padding-top: 7px; margin-top: auto; }`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)} ${new Date().toISOString().slice(0, 10)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${css}</style></head><body><div class="tb"><span>${esc(title)} · ${N} pages, landscape · ${S.total} people</span><button onclick="window.print()">Save as PDF</button></div>${html}</body></html>`;
}
