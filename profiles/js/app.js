import {
  signIn, signOut, getSession, onAuthChange, getCurrentProfile, setDisplayName, setJobTitle, changePassword,
  listApplicants, getApplicant, getApplicantPhoto, applicantInquiryTags, saveApplicantPhoto, removeApplicantPhoto, createApplicant, updateApplicant, trashApplicant,
  listTrash, restoreApplicant, deleteApplicantForever, subscribeApplicants,
  listTeam, listChanges, addChange, updateChange, markExported, lastExportAt, logExport, listExports, listLogins,
  joinPresence, setEditing, leavePresence,
  listMyNotifications, countMyUnread, markNotificationRead, markAllNotificationsRead, markInquiryNotificationsRead, subscribeMyNotifications,
  listInquiries, listInquiryKeys, moveInquiriesTo, logReferralImport, latestReferralImport, undoReferralImport, level3Candidates, level3Mark, logInquiryImport, latestImportLog, latestLevel3Handoff, level3Decisions, saveLevel3Decisions, finishLevel3Handoff, forgetLevel3Batch, getInquiry, createInquiry, createInquiries, undoInquiryImport, updateInquiry, deleteInquiry, listDealerLocations, meisterGuestMatches, inquiryGuestLinks, mergeGuestInquiry, mergeInquiries, unmergeInquiry, inquiryEmailSiblings, listTeamAccess, setUserAccess, setDashboardAccess, createUserLogin, resetUserPassword,
  applicantGuestLinks, pipelineGihLevels, pipelineMeisterGuests, pipelineApplicantGuests,
  listInquiryNotes, addInquiryNote, deleteInquiryNote, listInquiryFiles, uploadInquiryFile, inquiryFileUrl, deleteInquiryFile, getInquirySeen, markInquiriesSeen,
} from "./api.js?v=202612281023";
import {
  USAGE_OPTIONS, normUsage, HPDE_LEVELS, RACE_LEVELS, LFA_STATUSES, DECISIONS, USAGE_SPLIT, CROSS_STATUSES, TIMING_FLEX, SOCIAL_PLATFORMS,
  escapeHtml, initials, garageOf, totalMiles, fmtDate, profileId, location, lfaStatusOf, rowsOf, usageSplitOf, splitTotal,
  avgOwnership, driverStyleLabel, quarterKey, linesOf, fmtK,
  buildSummaryText, buildPersonaHtml, CODE_PHRASE, PHRASE_MAX, PERSONA_SUGGESTIONS, isCodePhrase, SHORT_BIO_FITS, shortBio, SPEC_OPTIONS, SPEC_LABELS, specLabel, specText,
} from "./outputs.js?v=202612281023";
import { SUPABASE_URL } from "./config.js?v=202612281023";
import { supabase } from "./supabase-client.js?v=202612281023";
import { initSiteSearch, triggerHtml as siteSearchButton } from "../../crm/js/sitesearch.js?v=202612281023";

const app = document.getElementById("app");

// ---------- icons ----------
const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = {
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  back: svg('<path d="m15 18-6-6 6-6"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  print: svg('<path d="M6 9V3h12v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>'),
  download: svg('<path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v3h16v-3"/>'),
  trash: svg('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'),
  doc: svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
  flag: svg('<path d="M4 21V4h11l-1 4h6v9H9l1-4H4"/>'),
  car: svg('<path d="M5 17h14M3 13l2-6h14l2 6v4H3z"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>'),
  target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  text: svg('<path d="M4 6h16M4 12h16M4 18h10"/>'),
  star: svg('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
  excel: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m8 8 8 8m0-8-8 8"/>'),
  warn: svg('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'),
  upload: svg('<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>'),
  ban: svg('<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  notes: svg('<path d="M5 3h10l4 4v14H5z"/><path d="M8 10h8M8 14h8M8 18h5"/>'),
  phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  save: svg('<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>'),
  bell: svg('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
  inbox: svg('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>'),
  reply: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/>'),
  users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.2c2.5.2 4.3 1.7 5 4.8"/>'),
  key: svg('<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 8.8-8.8M16 7l3 3M19 4l2 2"/>'),
  mail: svg('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/>'),
  merge: svg('<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M6 8.5v7M8.3 7.2C11 9 13 11 15.5 12M8.3 16.8C11 15 13 13 15.5 12"/>'),
  image: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>'),
};

// ---------- small helpers ----------
let toastTimer;
function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.innerHTML = `${I.check}<span>${escapeHtml(msg)}</span>`;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
function timeAgo(d) {
  if (!d) return "";
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return fmtDate(d);
}
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function navigate(h) { window.location.hash = h; }

// ---------- form definition ----------
const AGE_RANGES = ["Under 30", "30s", "40s", "50s", "60s", "70+"];
const ALLOCATION_OPTIONS = ["Pending", ...DECISIONS];
const US_STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"];
const RACE_SERIES = ["NASA Competition", "NASA Time Trial", "SCCA Regional", "SCCA National", "SCCA Time Trials", "SCCA Solo", "PCA Club Racing", "Porsche Carrera Cup", "GR Cup", "Lucky Dog", "ChampCar", "WRL", "IMSA", "SRO", "Ferrari Challenge", "Lamborghini Super Trofeo"];
const BIO_FITS = 750; // characters of the full Bio that fit the top right of page 1
const COMMON_MAKES = ["Acura","Alfa Romeo","Aston Martin","Audi","Bentley","BMW","Bugatti","Cadillac","Chevrolet","Dodge","Ferrari","Ford","Honda","Hyundai","Jaguar","Jeep","Koenigsegg","Lamborghini","Land Rover","Lexus","Lotus","Lucid","Maserati","Mazda","McLaren","Mercedes Benz","Nissan","Pagani","Porsche","Ram","Rimac","Rivian","Rolls Royce","Subaru","Tesla","Toyota","Volkswagen","Volvo"];

// garage vehicles: Year, Make and Model are entered separately; "vehicle" is the combined name used everywhere else
function composeVehicle(g) {
  return [g.year, g.make, g.model].map((x) => String(x ?? "").trim()).filter(Boolean).join(" ");
}
function splitVehicle(v) {
  let rest = String(v || "").trim(), year = "", make = "";
  const ym = rest.match(/^'?(\d{4}|\d{2})\s+(.*)$/);
  if (ym) { year = ym[1]; rest = ym[2]; }
  const low = rest.toLowerCase();
  const hit = [...COMMON_MAKES].sort((x, y) => y.length - x.length).find((m) => low.startsWith(m.toLowerCase() + " ") || low === m.toLowerCase() || low.startsWith(m.toLowerCase().replace(" ", "-") + " "));
  if (hit) { make = hit; rest = rest.slice(hit.length).trim(); }
  else {
    const first = low.split(/\s+/)[0];
    const alias = { chevy: "Chevrolet", vw: "Volkswagen", mercedes: "Mercedes Benz", benz: "Mercedes Benz", "mercedes-benz": "Mercedes Benz" }[first];
    if (alias) { make = alias; rest = rest.slice(first.length).trim(); }
    else if (first === "gr") make = "Toyota";
  }
  return { year, make, model: rest };
}

// fields required before a profile can be marked Complete
const REQUIRED_FOR_COMPLETE = [
  ["name", "Name"], ["age_range", "Age Range"], ["state", "State"], ["preferred_dealer", "Preferred Dealer"], ["summary", "Bio"],
  ["hpde_level", "HPDE Level"], ["race_level", "Race Level"], ["garage", "At least one garage vehicle"], ["lfa_status", "LFA Experience"],
  ["has_flips", "Recent flips (Yes or No)"], ["target_quarter", "Target delivery quarter"], ["usage_split", "Intended Usage adding up to 100%"], ["intended_use", "Why the GR GT"],
];
function missingForComplete(a) {
  return REQUIRED_FOR_COMPLETE.filter(([k]) => {
    if (k === "garage") return garageOf(a).length === 0;
    if (k === "usage_split") return splitTotal(a) !== 100;
    if (k === "has_flips") return a.has_flips !== true && a.has_flips !== false;
    return !String(a[k] ?? "").trim();
  }).map(([, label]) => label);
}

// labels used in change history
const FIELD_LABELS = {
  name: "Name", age_range: "Age Range", city: "City", state: "State", preferred_dealer: "Preferred Dealer", social_media: "Social Media (older notes)", socials: "Social Media", tmna_relationship: "TMNA Relationships",
  clubs: "Track and Driving Clubs", vip: "VIP", me_list: "ME List", ag_list: "AG List", summary: "Bio", bio_short: "Short Bio",
  persona_left: "Banner Phrase (left)", persona_center: "Banner Phrase (center)", persona_right: "Banner Phrase (right)", code_phrase: "Banner Center Option", launch_edition: "Launch Edition",
  years_on_track: "Years on Track", track_days: "Track Days", race_series: "Racing Series", driver_style: "Raw Numbers vs Experience", driver_style_note: "Driver Style Note",
  lfa_status: "LFA Experience", lfa_note: "LFA Note", toyota_history: "Toyota / Lexus History", past_cars: "Significant Past Cars",
  usage_split: "Intended Usage", usage_note: "Intended Usage Note", target_quarter: "Target Quarter", timing_flex: "Timing Flexibility", timing_note: "Timing Note", delivery_interest: "Delivery Interest", occupation: "Employment / Occupation",
  spec_tags: "Spec Considerations", cross_shop: "Cross Shopping", concierge_rec: "Concierge Recommendation", future_gr_lead: "Future GR Lead", assessment: "Concierge Assessment", strengths: "Strengths", concerns: "Flags", hpde_level: "HPDE Level", hpde_experience: "HPDE Experience", race_level: "Race Level", race_experience: "Race Experience",
  key_events: "Key Events", garage: "Current Garage",
  previous_toyota_lexus: "Previous Toyota / Lexus", has_flips: "Recent Flips", recent_flips: "Recent Flips Detail", timing: "Timing",
  gt_usage: "Planned GR GT Use", spec_consideration: "Spec Consideration (older notes)", intended_use: "Why the GR GT",
  interviewed_by: "Interviewed By", interview_date: "Interview Date", status: "Status", allocation: "Leadership Decision",
  call_notes: "Call Notes", needs_followup: "Needs Follow Up", followup_note: "Follow Up Note",
};
const LONG_FIELDS = ["call_notes", "followup_note", "summary", "bio_short", "hpde_experience", "race_experience", "key_events", "previous_toyota_lexus", "recent_flips", "spec_consideration", "intended_use", "social_media", "tmna_relationship",
  "clubs", "driver_style_note", "lfa_note", "usage_note", "timing_note", "assessment", "strengths", "concerns"];
const JSON_FIELDS = ["socials", "race_series", "toyota_history", "past_cars", "usage_split", "spec_tags", "cross_shop"];
function fmtVal(k, v) {
  if (v === true) return "Yes";
  if (v === false) return "No";
  if (v == null || v === "" || (Array.isArray(v) && !v.length)) return "(blank)";
  if (k === "gt_usage") return v.join(", ");
  if (k === "garage") return v.map((g) => g.vehicle).join("; ");
  if (k === "race_series" || k === "delivery_interest") return v.join(", ");
  return String(v);
}
function diffFields(before, after) {
  const out = [];
  Object.keys(FIELD_LABELS).forEach((k) => {
    if (!(k in after)) return;
    const b = before[k] ?? null, a = after[k] ?? null;
    const norm = (x) => {
      if (BOOL_FIELDS.includes(k)) return JSON.stringify(!!x);
      if (k === "garage" && Array.isArray(x)) x = x.filter((g) => g.vehicle).map((g) => ({ v: (g.vehicle || "").trim(), u: normUsage(g.usage), m: Number(g.miles) || null, a: String(g.acquired || "") || null, n: (g.use_note || "").trim() || null }));
      if (k === "usage_split" && x && typeof x === "object" && !USAGE_SPLIT.some(([s]) => Number(x[s]))) x = null;
      if (NUM_FIELDS.includes(k)) x = x === "" || x == null ? null : Number(x);
      return JSON.stringify(x === "" ? null : Array.isArray(x) && !x.length ? null : x);
    };
    if (norm(b) === norm(a)) return;
    if (LONG_FIELDS.includes(k) || JSON_FIELDS.includes(k) || k === "garage") out.push({ field: FIELD_LABELS[k], note: "edited" });
    else out.push({ field: FIELD_LABELS[k], from: fmtVal(k, b), to: fmtVal(k, a) });
  });
  return out;
}

const SECTIONS = [
  { id: "bio", title: "Bio", icon: I.user, check: (a) => !!(a.name && a.age_range && a.state && a.preferred_dealer && a.summary) },
  { id: "social", title: "Social & Connections", icon: I.users, check: (a) => rowsOf(a.socials, "handle").length > 0 || !!(a.tmna_relationship || a.clubs) },
  { id: "motorsports", title: "Motorsports / Events", icon: I.flag, check: (a) => !!(a.hpde_level && a.race_level) },
  { id: "car", title: "Car Profile", icon: I.car, check: (a) => garageOf(a).length > 0 && !!a.lfa_status },
  { id: "buyer", title: "Buyer Profile", icon: I.target, check: (a) => !!(a.target_quarter && splitTotal(a) === 100 && a.intended_use) },
  { id: "assess", title: "Assessment", icon: I.check, check: (a) => !!(a.concierge_rec && a.assessment) },
];

const TEXT_FIELDS = [
  "name", "age_range", "city", "state", "preferred_dealer", "social_media", "tmna_relationship", "clubs", "summary",
  "hpde_experience", "race_experience", "key_events", "driver_style_note",
  "lfa_status", "lfa_note", "previous_toyota_lexus", "recent_flips", "timing", "spec_consideration", "intended_use",
  "usage_note", "target_quarter", "timing_flex", "timing_note", "concierge_rec", "assessment", "strengths", "concerns",
  "interviewed_by", "interview_date", "status", "hpde_level", "race_level", "allocation",
  "call_notes", "followup_note", "bio_short", "persona_left", "persona_center", "persona_right", "occupation",
];
const NUM_FIELDS = ["years_on_track", "track_days", "driver_style"];
// Delivery Interest on the profile (Logan, Dec 2026); shown on page 1 of the Buyer Profile PDF
const DELIVERY_INTEREST = ["Japan/Fuji Experience", "Track Experience", "GREC", "Custom Delivery"];
const BOOL_FIELDS = ["vip", "me_list", "ag_list", "needs_followup", "code_phrase", "launch_edition", "future_gr_lead"];

const blankCar = () => ({ year: "", make: "", model: "", vehicle: "", usage: [], miles: "", acquired: "", use_note: "" });
function blankApplicant() {
  return {
    status: "Draft",
    interview_date: todayISO(),
    interviewed_by: currentProfile?.full_name || "",
    name: "", age_range: "", city: "", state: "", preferred_dealer: "", social_media: "", tmna_relationship: "", clubs: "", vip: false, me_list: false,
    summary: "", socials: [{ platform: "Instagram", handle: "", note: "", followers: "" }],
    hpde_experience: "", race_experience: "", key_events: "", delivery_interest: [], occupation: "",
    years_on_track: "", track_days: "", race_series: [], driver_style: null, driver_style_note: "",
    garage: [blankCar()], lfa_owner: false, lfa_status: "", lfa_note: "", previous_toyota_lexus: "", recent_flips: "",
    toyota_history: [], past_cars: [],
    timing: "", spec_consideration: "", intended_use: "", gt_usage: [],
    usage_split: null, usage_note: "", target_quarter: "", timing_flex: "", timing_note: "", spec_tags: [], cross_shop: [],
    concierge_rec: "", assessment: "", strengths: "", concerns: "", future_gr_lead: false,
    hpde_level: "", race_level: "", has_flips: null, allocation: "Pending",
    call_notes: "", needs_followup: false, followup_note: "",
    bio_short: "", persona_left: "", persona_center: "", persona_right: "", code_phrase: false, launch_edition: false,
  };
}

// ---------- app state ----------
let session = null;
let currentProfile = null;
let renderSeq = 0;
let unsubscribeLive = null;
let myUnreadN = 0, unsubNotif = null; // the shared notification bell (same notifications as the CRM)
let dirty = false;
let liveRefresh = null;     // current page's handler for teammate saves
let presenceRefresh = null; // current page's handler for "who has what open"
let editingMap = {};        // applicantId -> [teammate names] with that profile open
// list searches redraw the whole list, so they wait for a short pause in typing
// instead of redrawing on every key (that made the first letters lag on long lists)
let typingTimer;
const afterTyping = (fn, ms = 200) => { clearTimeout(typingTimer); typingTimer = setTimeout(fn, ms); };
let flushHook = null;       // editor: start an autosave before leaving; returns true if it did
let reconnectHook = null;   // editor: called when the connection comes back
let pageCleanup = null;     // current page's teardown (timers, listeners)
let restoreDraftFor = null; // editor: reopen with the unsaved local copy

function buildEditingMap(state) {
  const map = {};
  Object.entries(state || {}).forEach(([userId, metas]) => {
    if (currentProfile && userId === currentProfile.id) return;
    (metas || []).forEach((m) => {
      if (!m.applicant) return;
      (map[m.applicant] = map[m.applicant] || []);
      if (m.name && !map[m.applicant].includes(m.name)) map[m.applicant].push(m.name);
    });
  });
  return map;
}
function editingText(id) {
  const names = editingMap[id] || [];
  if (!names.length) return "";
  return `${names.join(" and ")} ${names.length > 1 ? "are" : "is"} editing`;
}

// ---------- connection banner ----------
const conn = { net: navigator.onLine, realtime: true, fetch: true, rtTimer: null, wasDown: false };
function connDown() { return !!session && (!conn.net || !conn.realtime || !conn.fetch); }
function paintConn() {
  let el = document.getElementById("conn-banner");
  if (!el) {
    el = document.createElement("div");
    el.id = "conn-banner";
    el.className = "conn-banner";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  const down = connDown();
  el.innerHTML = `${I.warn}<span><b>Connection lost.</b> Keep this tab open and keep typing. Changes are kept on this computer and save automatically when the connection is back.</span>`;
  el.classList.toggle("show", down);
  if (conn.wasDown && !down) { toast("Back online"); if (reconnectHook) reconnectHook(); }
  conn.wasDown = down;
}
window.addEventListener("online", () => { conn.net = true; conn.fetch = true; paintConn(); });
window.addEventListener("offline", () => { conn.net = false; paintConn(); });
function realtimeStatus(status) {
  clearTimeout(conn.rtTimer);
  if (status === "SUBSCRIBED") { conn.realtime = true; paintConn(); return; }
  if (!session) return;
  // give the live connection a few seconds to recover before warning
  if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) conn.rtTimer = setTimeout(() => { conn.realtime = false; paintConn(); }, 4000);
}
function noteFetchResult(ok, err) {
  if (ok) { if (!conn.fetch) { conn.fetch = true; paintConn(); } return; }
  if (err && /fetch|network|load failed/i.test(err.message || String(err))) { conn.fetch = false; paintConn(); }
}
setInterval(() => { if (!conn.fetch && navigator.onLine) { conn.fetch = true; paintConn(); } }, 20000);

window.addEventListener("beforeunload", (e) => {
  if (dirty) { e.preventDefault(); e.returnValue = ""; }
});

function parseRoute() {
  const parts = (window.location.hash || "#/").replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "login") return { name: "login" };
  if (parts[0] === "new") return { name: "editor", id: null };
  if (parts[0] === "p" && parts[1] && parts[2] === "outputs") return { name: "outputs", id: parts[1] };
  if (parts[0] === "p" && parts[1]) return { name: "editor", id: parts[1] };
  if (parts[0] === "account") return { name: "account" };
  if (parts[0] === "notifications") return { name: "notifications" };
  if (parts[0] === "analytics") return { name: "analytics" };
  if (parts[0] === "pipeline") return { name: "pipeline" };
  if (parts[0] === "inquiries" && parts[1]) return { name: "inquiry", id: parts[1] === "new" ? null : parts[1], src: "direct" };
  if (parts[0] === "inquiries") return { name: "inquiries", src: "direct" };
  if (parts[0] === "referrals" && parts[1] === "import") return { name: "refimport" };
  if (parts[0] === "referrals" && parts[1]) return { name: "inquiry", id: parts[1] === "new" ? null : parts[1], src: "referral" };
  if (parts[0] === "referrals") return { name: "inquiries", src: "referral" };
  if (parts[0] === "level3" && parts[1] === "import") return { name: "l3import", pending: parts[2] === "pending" };
  if (parts[0] === "level3" && parts[1]) return { name: "inquiry", id: parts[1] === "new" ? null : parts[1], src: "website" };
  if (parts[0] === "level3") return { name: "inquiries", src: "website" };
  return { name: "list" };
}

let lastHash = window.location.hash;
window.addEventListener("hashchange", () => {
  if (dirty && flushHook && flushHook()) { dirty = false; }
  if (dirty && !confirm("You have unsaved changes on this profile. Leave anyway? (A local copy is kept and offered next time you open it.)")) {
    history.replaceState(null, "", lastHash);
    return;
  }
  dirty = false;
  lastHash = window.location.hash;
  render();
});

async function render() {
  const seq = ++renderSeq;
  if (pageCleanup) { pageCleanup(); pageCleanup = null; }
  liveRefresh = null;
  presenceRefresh = null;
  flushHook = null;
  reconnectHook = null;
  if (SUPABASE_URL.startsWith("PASTE")) return renderNotConfigured();
  const route = parseRoute();
  if (!session) session = await getSession();
  if (!session && route.name !== "login") return navigate("#/login");
  if (session && route.name === "login") return navigate("#/");
  if (route.name === "login") return renderLogin();
  if (!currentProfile) { currentProfile = await getCurrentProfile(); if (currentProfile) refreshInquiryAlert(); }
  if (!unsubscribeLive) {
    unsubscribeLive = subscribeApplicants((p) => liveRefresh && liveRefresh(p), realtimeStatus);
    joinPresence(currentProfile, (state) => { editingMap = buildEditingMap(state); if (presenceRefresh) presenceRefresh(); });
  }
  if (route.name !== "editor") setEditing(null);
  setTimeout(paintInquiryBadge, 0);
  if (!unsubNotif && currentProfile) unsubNotif = subscribeMyNotifications(currentProfile.id, (p) => {
    refreshBell();
    if (p.eventType === "INSERT" && p.new?.kind === "inquiry") toast(p.new.message);
    if (parseRoute().name === "notifications") render();
  });
  refreshBell();
  if (route.name === "notifications") return renderNotifications(seq);
  if (route.name === "list") return renderList(seq);
  if (route.name === "editor") return renderEditor(route, seq);
  if (route.name === "outputs") return renderOutputs(route, seq);
  if (route.name === "account") return renderAccount(seq);
  if (route.name === "analytics") return renderAnalytics(seq);
  if (route.name === "pipeline") return renderPipeline(seq);
  if (route.name === "inquiries") return renderInquiries(seq, route.src);
  if (route.name === "l3import") return renderL3Import(seq, route.pending);
  if (route.name === "refimport") return renderReferralImport(seq);
  if (route.name === "inquiry") return renderInquiryForm(route, seq);
}

// Deferred with setTimeout: running Supabase calls inside the auth callback
// deadlocks supabase-js's auth lock, which shows up as pages that never load.
onAuthChange((s) => setTimeout(() => handleAuthChange(s), 0));
// Sitewide search (all tools): the Search button in the top bar, or Ctrl+K / Cmd+K
initSiteSearch({ supabase, getProfile: () => currentProfile, tool: "profiles" });
function handleAuthChange(s) {
  const was = !!session;
  session = s;
  if (!s) { currentProfile = null; leavePresence(); if (unsubscribeLive) { unsubscribeLive(); unsubscribeLive = null; } paintConn(); }
  if (was !== !!s) render();
}

// ---------- switching to the CRM ----------
try { localStorage.setItem("grc-last-tool", "profiles"); } catch {}
function wireToolSwitch() {
  document.querySelectorAll('.ts-opt[data-tool="crm"], .ts-opt[data-tool="dashboard"]').forEach((link) => link.addEventListener("click", (e) => {
    try { localStorage.setItem("grc-last-tool", link.dataset.tool); } catch {}
    if (!dirty) return;
    // let autosave finish first so nothing typed is lost
    e.preventDefault();
    const started = flushHook ? flushHook() : false;
    const t0 = Date.now();
    const wait = () => {
      if (!dirty || !started || Date.now() - t0 > 5000) { window.location.href = link.href; return; }
      setTimeout(wait, 150);
    };
    wait();
  }));
}

function shell(active, inner) {
  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="tool-switch" role="tablist" aria-label="Switch tool">
          <span class="brand-dot"></span>
          ${currentProfile?.crm_access === false ? "" : `<a href="../crm/" class="ts-opt " data-tool="crm" role="tab" aria-selected="false"><span class="ts-long">Concierge </span>CRM</a>`}
          <a href="../profiles/" class="ts-opt on" data-tool="profiles" role="tab" aria-selected="true"><span class="ts-long">Guest </span>Tracker</a>
          ${currentProfile?.is_admin || currentProfile?.dashboard_access ? `<a href="../dashboard/" class="ts-opt " data-tool="dashboard" role="tab" aria-selected="false"><span class="ts-long">Sales </span>Dashboard</a>` : ""}
        </div>
        <nav class="nav">
          <a href="#/" class="${active === "list" ? "active" : ""}">Applicants</a>
          <a href="#/referrals" class="${active === "referrals" ? "active" : ""}" title="Guests the client referred to us who haven't engaged with us yet">Referrals</a>
          <a href="#/inquiries" class="${active === "inquiries" ? "active" : ""}" title="Guests who reached out to us directly, not through a dealer">Inquiries</a>
          <a href="#/level3" class="${active === "level3" ? "active" : ""}" title="Website requests to speak with us (GIH Level 3), imported daily">Level 3 Data</a>
          <a href="#/analytics" class="${active === "analytics" ? "active" : ""}">Analytics</a>
          <a href="#/pipeline" class="${active === "pipeline" ? "active" : ""}" title="Everyone in Guest Tracker by stage, with a PDF report">Pipeline</a>
        </nav>
        <div class="user-area">
          ${siteSearchButton()}
          <a href="#/notifications" id="nav-bell" class="bell ${active === "notifications" ? "active" : ""}" title="Notifications">${I.bell}${myUnreadN ? `<span class="bell-count">${myUnreadN > 99 ? "99+" : myUnreadN}</span>` : ""}</a>
          <a href="#/account" class="user-chip ${active === "account" ? "active" : ""}" title="Account">
            <span class="user-avatar">${escapeHtml(initials(currentProfile?.full_name))}</span>
            <span class="user-name">${escapeHtml(currentProfile?.full_name || "")}</span>
            ${currentProfile?.is_admin ? `<span class="admin-tag">Admin</span>` : ""}
          </a>
          <button id="logout-btn" class="btn btn-ghost" title="Log out" aria-label="Log out">Log Out</button>
        </div>
      </header>
      <main class="main-content" id="main">${inner}</main>
    </div>`;
  wireToolSwitch();
  document.getElementById("logout-btn").addEventListener("click", async () => {
    if (dirty && !confirm("Unsaved changes will be lost. Log out?")) return;
    dirty = false;
    await signOut();
  });
  return document.getElementById("main");
}

function renderNotConfigured() {
  app.innerHTML = `<div class="login-wrap"><div class="login-card" style="max-width:420px">
    <div class="brand brand-lg"><span class="brand-dot"></span><span>Portal</span></div>
    <p class="login-sub">Not connected to a database yet. Add the Supabase URL and anon key to <b>js/config.js</b> (see README, step 3).</p>
  </div></div>`;
}

// ============================================================
// LOGIN
// ============================================================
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
    const btn = e.target.querySelector("button");
    const err = document.getElementById("login-error");
    err.textContent = "";
    btn.disabled = true;
    const { error } = await signIn(document.getElementById("login-email").value.trim(), document.getElementById("login-password").value);
    if (error) { err.textContent = error.message; btn.disabled = false; }
  });
}

// ============================================================
// LIST
// ============================================================
const listState = Object.assign({ q: "", status: "", dealer: "", flag: "", alloc: "", rec: "", sort: "updated_at", dir: "desc" }, store.get("gtap-list") || {});

// Concierge Assessment (concierge_rec) as a colored dot on the Applicants list; same colors as the Pipeline
// what the Concierge Recommendation choices are called on screen (the stored values don't change)
const REC_LABELS = { Approve: "Recommended (Green)", Waitlist: "Waitlist (Yellow)", Decline: "Decline (Red)" };
const REC_WORD = { Approve: "Recommended" };
const REC_DOTS = [
  { key: "Approve", label: "Green (Recommended)", color: "#1f9d55" }, // stored as "Approve", shown as Recommended (Rob, Dec 2026)
  { key: "Waitlist", label: "Yellow (Waitlist)", color: "#d4a20b" },
  { key: "Decline", label: "Red (Decline)", color: "#d42a3f" },
];
function recDot(r) {
  const d = REC_DOTS.find((x) => x.key === r.concierge_rec);
  return d ? `<i class="rec-dot" style="background:${d.color}" title="Concierge Assessment: ${d.label}"></i>` : "";
}

async function renderList(seq) {
  if (listState.sort === "timing") { listState.sort = "updated_at"; listState.dir = "desc"; }
  const main = shell("list", `<div class="loading">Loading applicants…</div>`);
  let rows;
  try { rows = await listApplicants(); } catch (e) { main.innerHTML = `<div class="banner error">${escapeHtml(e.message)}</div>`; return; }
  if (seq !== renderSeq) return;
  liveRefresh = async () => {
    // don't redraw while someone is typing in the search box
    if (document.activeElement && document.activeElement.id === "q") return;
    try { rows = await listApplicants(); draw(); } catch {}
  };
  presenceRefresh = () => main.querySelectorAll("[data-ed]").forEach((el) => { el.textContent = editingText(el.dataset.ed); });

  const dealers = [...new Set(rows.map((r) => (r.preferred_dealer || "").trim()).filter(Boolean))].sort();
  let backupNote = "";
  if (currentProfile?.is_admin && rows.length) {
    const last = await lastExportAt();
    if (seq !== renderSeq) return;
    const days = last ? Math.floor((Date.now() - new Date(last.last_export_at).getTime()) / 86400000) : null;
    if (days === null || days >= 14) {
      backupNote = `<div class="banner"><span>${days === null ? "No Excel backup has been exported yet." : `Last Excel backup was ${days} days ago${last.full_name ? ` (by ${escapeHtml(last.full_name)})` : ""}.`} Export one to keep an offline copy.</span><button class="btn btn-primary" id="backup-btn">${I.excel}Export now</button></div>`;
    }
  }

  // kpiBase: every filter except the status / flag ones the counter tiles toggle, so the tiles follow the other filters
  function filtered(kpiBase = false) {
    const q = listState.q.toLowerCase();
    let out = rows.filter((r) => {
      if (!kpiBase && listState.status && r.status !== listState.status) return false;
      if (listState.dealer && (r.preferred_dealer || "").trim() !== listState.dealer) return false;
      if (listState.alloc && (r.allocation || "Pending") !== listState.alloc) return false;
      if (listState.rec && (listState.rec === "none" ? DECISIONS.includes(r.concierge_rec) : r.concierge_rec !== listState.rec)) return false;
      if (!kpiBase && listState.flag === "vip" && !r.vip) return false;
      if (!kpiBase && listState.flag === "lfa" && lfaStatusOf(r) !== "Owned") return false;
      if (!kpiBase && listState.flag === "me" && !r.me_list) return false;
      if (!kpiBase && listState.flag === "agl" && !r.ag_list) return false;
      if (!kpiBase && listState.flag === "followup" && !r.needs_followup) return false;
      if (q) {
        const hay = [profileId(r), r.name, r.city, r.state, r.preferred_dealer, r.summary, r.interviewed_by, r.social_media, r.tmna_relationship, ...garageOf(r).map((g) => g.vehicle)].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const k = listState.sort, dir = listState.dir === "asc" ? 1 : -1;
    const val = (r) => (k === "garage" ? garageOf(r).length : k === "miles" ? totalMiles(r) : k === "profile_no" ? Number(r.profile_no) || 0 : k === "timing" ? (isAsap(r.target_quarter) ? -1 : targetKey(r.target_quarter) ?? 1e9) : (r[k] || "").toString().toLowerCase());
    out.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * dir);
    return out;
  }

  function kpi(label, num, key, val) {
    const on = listState[key] === val && val !== "";
    return `<button class="kpi ${on ? "active" : ""}" data-k="${key}" data-v="${val}"><span class="kpi-num">${num}</span><span class="kpi-label">${label}</span></button>`;
  }
  function th(label, key) {
    const on = listState.sort === key;
    return `<th data-sort="${key}">${label}<span class="sort-ic ${on ? "on" : ""}">${on ? (listState.dir === "asc" ? "▲" : "▼") : "▼"}</span></th>`;
  }

  function draw() {
    store.set("gtap-list", listState);
    const list = filtered();
    const base = filtered(true);
    const narrowed = base.length !== rows.length;
    main.innerHTML = `
      <div class="page-header">
        <div><h1>Applicants</h1><p class="muted">Interview profiles for GR GT allocation review</p></div>
        <div class="page-actions">
          <button class="btn" id="export-btn">${I.excel}Export Excel</button>
          <a href="#/new" class="btn btn-primary">${I.plus}New Profile</a>
        </div>
      </div>
      ${backupNote}
      <div class="kpi-strip">
        ${kpi(narrowed ? "Total (filtered)" : "Total", base.length, "status", "")}
        ${kpi("Complete", base.filter((r) => r.status === "Complete").length, "status", "Complete")}
        ${kpi("Drafts", base.filter((r) => r.status === "Draft").length, "status", "Draft")}
        ${kpi("VIP", base.filter((r) => r.vip).length, "flag", "vip")}
        ${kpi("LFA Owners", base.filter((r) => lfaStatusOf(r) === "Owned").length, "flag", "lfa")}
        ${kpi("Need Follow Up", base.filter((r) => r.needs_followup).length, "flag", "followup")}
      </div>
      <div class="filters">
        <label class="search-box">${I.search}<input id="q" placeholder="Search name, ID, state, dealer, vehicle, bio…" value="${escapeHtml(listState.q)}"></label>
        <select id="f-status"><option value="">All statuses</option><option ${listState.status === "Draft" ? "selected" : ""}>Draft</option><option ${listState.status === "Complete" ? "selected" : ""}>Complete</option></select>
        <select id="f-dealer"><option value="">All dealers</option>${dealers.map((d) => `<option ${listState.dealer === d ? "selected" : ""}>${escapeHtml(d)}</option>`).join("")}</select>
        <select id="f-alloc"><option value="">Any outcome</option>${ALLOCATION_OPTIONS.map((o) => `<option ${listState.alloc === o ? "selected" : ""}>${o}</option>`).join("")}</select>
        <select id="f-rec" title="Concierge Assessment"><option value="">Any assessment</option>${REC_DOTS.map((d) => `<option value="${d.key}" ${listState.rec === d.key ? "selected" : ""}>${d.label}</option>`).join("")}<option value="none" ${listState.rec === "none" ? "selected" : ""}>Not assessed</option></select>
        <select id="f-flag"><option value="">Any flags</option><option value="vip" ${listState.flag === "vip" ? "selected" : ""}>VIP only</option><option value="lfa" ${listState.flag === "lfa" ? "selected" : ""}>LFA owners only</option><option value="me" ${listState.flag === "me" ? "selected" : ""}>ME List only</option><option value="agl" ${listState.flag === "agl" ? "selected" : ""}>AG List only</option><option value="followup" ${listState.flag === "followup" ? "selected" : ""}>Needs follow up</option></select>
      </div>
      <div class="list-count muted">Showing <b>${list.length.toLocaleString()}</b> of ${rows.length.toLocaleString()} applicants</div>
      <div class="table-wrap">
        ${list.length ? `<table class="crm-table">
          <thead><tr>${th("ID", "profile_no")}${th("Applicant", "name")}${th("Preferred Dealer", "preferred_dealer")}${th("Garage", "garage")}<th>Flags</th><th class="col-asmt">Assessment</th>${th("Status", "status")}${th("Outcome", "allocation")}${th("Interviewed By", "interviewed_by")}${th("Updated", "updated_at")}</tr></thead>
          <tbody>${list.map((r) => `
            <tr class="clickable-row" data-id="${r.id}">
              <td><span class="muted" style="font-size:12px;white-space:nowrap">${escapeHtml(profileId(r))}</span></td>
              <td><div class="cell-name">${escapeHtml(r.name)}</div><div class="cell-sub muted">${escapeHtml([r.age_range, location(r)].filter(Boolean).join(" · "))}</div><div class="editing-note" data-ed="${r.id}">${escapeHtml(editingText(r.id))}</div></td>
              <td>${escapeHtml(r.preferred_dealer || "")}</td>
              <td>${garageOf(r).length}<div class="cell-sub muted">${totalMiles(r) ? totalMiles(r).toLocaleString() + " mi/yr" : ""}</div></td>
              <td><div class="pill-row">${r.vip ? `<span class="pill pill-vip">${I.star}VIP</span>` : ""}${lfaStatusOf(r) === "Owned" ? `<span class="pill pill-lfa">LFA</span>` : ""}${r.me_list ? `<span class="pill pill-me" title="On the ME List (Lexus marketing)">ME List</span>` : ""}${r.ag_list ? `<span class="pill pill-agl" title="On the AG List: an HQ referral from AG (not the same as AG Approved)">AG List</span>` : ""}${r.needs_followup ? `<span class="pill pill-followup" title="${escapeHtml(r.followup_note || "Needs another call")}">${I.phone}Follow up</span>` : ""}</div></td>
              <td class="col-asmt">${recDot(r)}</td>
              <td><span class="pill pill-${r.status.toLowerCase()}">${r.status}</span></td>
              <td><span class="pill pill-alloc-${(r.allocation || "Pending").toLowerCase()}">${escapeHtml(r.allocation || "Pending")}</span></td>
              <td>${escapeHtml(r.interviewed_by || "")}<div class="cell-sub muted">${r.interview_date ? fmtDate(r.interview_date) : ""}</div></td>
              <td><span class="muted" style="font-size:13px">${timeAgo(r.updated_at)}</span></td>
            </tr>`).join("")}</tbody></table>`
          : `<div class="empty-state">${rows.length ? "No applicants match these filters." : "No profiles yet. Start one with <b>New Profile</b> when you get an applicant on the phone."}</div>`}
      </div>`;

    const q = main.querySelector("#q");
    q.addEventListener("input", () => { listState.q = q.value; afterTyping(() => { if (!q.isConnected) return; const pos = q.selectionStart; draw(); const n = main.querySelector("#q"); n.focus(); n.setSelectionRange(pos, pos); }); });
    main.querySelector("#f-status").addEventListener("change", (e) => { listState.status = e.target.value; draw(); });
    main.querySelector("#f-dealer").addEventListener("change", (e) => { listState.dealer = e.target.value; draw(); });
    main.querySelector("#f-flag").addEventListener("change", (e) => { listState.flag = e.target.value; draw(); });
    main.querySelector("#f-alloc").addEventListener("change", (e) => { listState.alloc = e.target.value; draw(); });
    main.querySelector("#f-rec").addEventListener("change", (e) => { listState.rec = e.target.value; draw(); });
    main.querySelectorAll(".kpi").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.k, v = b.dataset.v;
      if (v === "") { listState.status = ""; listState.flag = ""; }
      else listState[k] = listState[k] === v ? "" : v;
      draw();
    }));
    main.querySelectorAll("th[data-sort]").forEach((t) => t.addEventListener("click", () => {
      const k = t.dataset.sort;
      if (listState.sort === k) listState.dir = listState.dir === "asc" ? "desc" : "asc";
      else { listState.sort = k; listState.dir = k === "updated_at" ? "desc" : "asc"; }
      draw();
    }));
    main.querySelectorAll(".clickable-row").forEach((tr) => tr.addEventListener("click", () => navigate(`#/p/${tr.dataset.id}`)));
    main.querySelector("#export-btn").addEventListener("click", () => exportExcel(filtered()));
    const bb = main.querySelector("#backup-btn");
    if (bb) bb.addEventListener("click", () => { exportExcel(rows); backupNote = ""; draw(); });
  }
  draw();
}

function exportExcel(rows) {
  if (!window.XLSX) return alert("Excel library didn't load. Check your connection and try again.");
  const wb = XLSX.utils.book_new();
  appendApplicantSheets(wb, rows);
  XLSX.writeFile(wb, `GR GT Applicants ${todayISO()}.xlsx`, { cellDates: true });
  markExported(); logExport("Excel: Applicants", rows.length);
}

function appendApplicantSheets(wb, rows) {
  const hist = (list) => rowsOf(list, "model").map((h) => `${[h.year, h.model].filter(Boolean).join(" ")}${Number(h.held) ? ` (${h.held}y)` : ""}${h.note ? `: ${h.note}` : ""}`).join("; ");
  const people = rows.map((r) => {
    const u = usageSplitOf(r) || {};
    return {
    "Profile ID": profileId(r), Name: r.name, Status: r.status, "Age Range": r.age_range, City: r.city, State: r.state, "Preferred Dealer": r.preferred_dealer,
    VIP: r.vip ? "Yes" : "No", "ME List": r.me_list ? "Yes" : "No", "AG List": r.ag_list ? "Yes" : "No", "LFA Experience": lfaStatusOf(r), "LFA Note": r.lfa_note,
    "Social Media": rowsOf(r.socials, "handle").map((x) => `${x.platform || ""} ${x.handle}${Number(x.followers) ? ` (${fmtK(x.followers)})` : ""}`.trim()).join("; ") || r.social_media,
    "TMNA Relationships": linesOf(r.tmna_relationship).join("; "), "Clubs": linesOf(r.clubs).join("; "), Bio: r.summary,
    "HPDE Level": r.hpde_level, "HPDE Details": r.hpde_experience, "Race Level": r.race_level, "Racing Series": (r.race_series || []).join(", "), "Race Details": r.race_experience,
    "Years on Track": r.years_on_track ?? null, "Track Days": r.track_days ?? null, "Key Events": linesOf(r.key_events).join("; "),
    "Driver Style (0 numbers, 100 experience)": r.driver_style ?? null, "Driver Style Note": r.driver_style_note,
    "Vehicles": garageOf(r).length, "Combined Miles/Yr": totalMiles(r), "Avg Ownership (yrs)": avgOwnership(r),
    "Toyota/Lexus History": hist(r.toyota_history) || r.previous_toyota_lexus, "Significant Past Cars": hist(r.past_cars),
    "Recent Flips": r.has_flips === true ? "Yes" : r.has_flips === false ? "No" : "", "Flip Details": r.recent_flips,
    "Why the GR GT": r.intended_use, ...Object.fromEntries(USAGE_SPLIT.map(([k, l]) => [`${l} %`, u[k] ?? null])), "Usage Note": r.usage_note,
    "Target Quarter": r.target_quarter, "Timing Flexibility": r.timing_flex, "Timing Note": r.timing_note, "Delivery Interest": (r.delivery_interest || []).join("; "), "Employment / Occupation": r.occupation, "Timing (older answer)": r.timing,
    "Spec Considerations": r.launch_edition ? "Launch Edition (spec locked)" : specText(r) || r.spec_consideration,
    "Cross Shopping": rowsOf(r.cross_shop, "model").map((c) => `${c.model}${c.status ? ` (${c.status})` : ""}`).join("; "),
    "Concierge Rec": REC_WORD[r.concierge_rec] || r.concierge_rec, "Assessment": r.assessment, Strengths: linesOf(r.strengths).join("; "), Flags: linesOf(r.concerns).join("; "),
    "Leadership Decision": r.allocation || "Pending", "Needs Follow Up": r.needs_followup ? "Yes" : "No", "Follow Up Note": r.followup_note,
    "Call Notes": r.call_notes, "Interviewed By": r.interviewed_by, "Interview Date": r.interview_date ? new Date(r.interview_date + "T12:00:00") : null,
    "Last Updated": r.updated_at ? new Date(r.updated_at) : null,
  }; });
  const garage = [];
  rows.forEach((r) => garageOf(r).forEach((g) => garage.push({ "Profile ID": profileId(r), Applicant: r.name, Vehicle: g.vehicle, Year: g.year || splitVehicle(g.vehicle).year, Make: g.make || makeOf(g.vehicle), Model: g.model || splitVehicle(g.vehicle).model, Usage: (g.usage || []).join(", "), "Miles/Yr": Number(g.miles) || null, "Year Acquired": g.acquired || null, "How It's Used": g.use_note || "" })));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(people, { cellDates: true }), "Applicants");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(garage), "Garages");
}

// ============================================================
// EDITOR (the interview form)
// ============================================================
async function renderEditor(route, seq) {
  let isNew = !route.id;
  const main = shell("list", `<div class="loading">Loading profile…</div>`);
  main.classList.add("wide");
  let record = null;
  if (!isNew) {
    try { record = await getApplicant(route.id); } catch (e) { main.innerHTML = `<div class="banner error">Couldn't load this profile: ${escapeHtml(e.message)}</div>`; return; }
    if (seq !== renderSeq) return;
  }
  const [team, others, inquiries] = await Promise.all([listTeam(), listApplicants().catch(() => []), listInquiries().catch(() => [])]);
  if (seq !== renderSeq) return;
  const changes = record ? await listChanges(record.id) : [];
  if (seq !== renderSeq) return;
  const dealerNames = [...new Set(others.map((o) => (o.preferred_dealer || "").trim()).filter(Boolean))].sort();
  let draftKey = `gtap-draft-${route.id || "new"}`;
  let edDirty = false; // this page's own flag; the global one only tracks the page on screen
  const setDirty = (v) => { edDirty = v; if (seq === renderSeq) dirty = v; };
  if (record) setEditing(record.id);
  const notesOpen = store.get("gtap-notes-open") !== false;
  const localDraft = store.get(draftKey);
  const restoring = restoreDraftFor === draftKey && localDraft;
  restoreDraftFor = null;
  let a = restoring ? Object.assign({}, localDraft.data, record ? { id: record.id, updated_at: record.updated_at } : {})
    : record ? JSON.parse(JSON.stringify(record)) : blankApplicant();
  if (!Array.isArray(a.garage) || !a.garage.length) a.garage = [blankCar()];
  a.garage.forEach((g) => {
    g.usage = normUsage(g.usage);
    if (g.vehicle && !g.model && !g.year) {
      const p = splitVehicle(g.vehicle);
      g.year = p.year; g.model = p.model; g.make = g.make || p.make;
    }
  });
  ["socials", "race_series", "toyota_history", "past_cars", "spec_tags", "cross_shop", "delivery_interest"].forEach((k) => { if (!Array.isArray(a[k])) a[k] = []; });
  if (!a.socials.length) a.socials.push({ platform: "Instagram", handle: "", note: "", followers: "" });
  if (!a.allocation) a.allocation = "Pending";
  if (!a.lfa_status && a.lfa_owner) a.lfa_status = "Owned";

  const draftIsNewer = !restoring && localDraft && (!record || new Date(localDraft.savedAt) > new Date(record.updated_at));

  const field = (key, label, opts = {}) => {
    const v = a[key] ?? "";
    const hint = opts.hint ? ` <span class="hint">${opts.hint}</span>` : "";
    let input;
    if (opts.type === "textarea") input = `<textarea data-f="${key}" rows="${opts.rows || 3}" placeholder="${opts.ph || ""}">${escapeHtml(v)}</textarea>`;
    else if (opts.type === "select") {
      const optsList = v && !opts.options.includes(v) ? [...opts.options, v] : opts.options;
      input = `<select data-f="${key}">${opts.noBlank ? "" : `<option value=""></option>`}${optsList.map((o) => `<option value="${escapeHtml(o)}" ${o === v ? "selected" : ""}>${escapeHtml(opts.labels?.[o] || o)}</option>`).join("")}</select>`;
    }
    else input = `<input type="${opts.type || "text"}" data-f="${key}" value="${escapeHtml(v)}" placeholder="${opts.ph || ""}" ${opts.list ? `list="${opts.list}"` : ""} ${opts.min != null ? `min="${opts.min}"` : ""} ${opts.step ? `step="${opts.step}"` : ""} ${opts.max ? `maxlength="${opts.max}"` : ""} autocomplete="off">`;
    return `<div class="form-field ${opts.span ? "span-2" : ""}"><label>${label}${hint}</label>${input}${opts.after || ""}</div>`;
  };
  const toggle = (key, label, sub, cls = "") => `
    <label class="toggle-card ${cls} ${a[key] ? "on" : ""}" data-toggle="${key}">
      <input type="checkbox" data-f="${key}" ${a[key] ? "checked" : ""}>
      <span class="tc-box">${I.check}</span>
      <span><div class="tc-label">${label}</div><div class="tc-sub">${sub}</div></span>
    </label>`;
  // Target Delivery: a year (ASAP first) plus an optional quarter, saved together in target_quarter
  // as before: "ASAP", "2030" (year only) or "Q2 2030". Older saved values read the same way.
  const targetPicker = () => {
    const t = splitTarget(a.target_quarter), now = new Date().getFullYear();
    const years = ["ASAP"]; for (let y = now; y <= Math.max(2038, now + 12); y++) years.push(String(y));
    if (t.year && !years.includes(t.year)) years.splice(1, 0, t.year);
    const opt = (o, on) => `<option value="${escapeHtml(o)}" ${o === on ? "selected" : ""}>${escapeHtml(o)}</option>`;
    return `<div class="form-field"><label>Target Delivery <span class="hint">(quarter optional)</span></label>
      <div class="tq-pick"><select id="tq-year" aria-label="Target delivery year"><option value=""></option>${years.map((y) => opt(y, t.year)).join("")}</select>
      <select id="tq-q" aria-label="Target delivery quarter" ${!/^\d{4}$/.test(t.year) ? "disabled" : ""}><option value="">Any quarter</option>${["Q1", "Q2", "Q3", "Q4"].map((q) => opt(q, t.q)).join("")}</select></div></div>`;
  };
  // an older free text answer, shown only when there is one, so nothing already typed is lost
  const legacy = (key, label) => (String(a[key] ?? "").trim() ? field(key, label, { type: "textarea", rows: 2, span: true, hint: "(from before this section changed; move it into the fields above, then clear it)" }) : "");

  // ----- repeating rows (social media, car history, cross shopping) -----
  const ROW_DEFS = {
    socials: { blank: () => ({ platform: "Instagram", handle: "", note: "", followers: "" }), add: "Add account", cols: [
      { k: "platform", type: "select", options: SOCIAL_PLATFORMS, w: "130px" },
      { k: "handle", ph: "@handle or channel name", w: "1fr" },
      { k: "note", ph: "What they post, e.g. Track days, builds", w: "1.3fr" },
      { k: "followers", type: "number", ph: "Followers", w: "110px" },
    ] },
    toyota_history: { blank: () => ({ year: "", model: "", held: "", note: "" }), add: "Add Toyota or Lexus", cols: [
      { k: "year", ph: "Year", w: "70px", num: true },
      { k: "model", ph: "Model, e.g. Lexus IS F", w: "1.2fr" },
      { k: "held", type: "number", ph: "Years held", w: "100px" },
      { k: "note", ph: "Note, e.g. Traded for the 6MT", w: "1fr" },
    ] },
    past_cars: { blank: () => ({ year: "", model: "", held: "", note: "" }), add: "Add past car", cols: [
      { k: "year", ph: "Year", w: "70px", num: true },
      { k: "model", ph: "Make and model, e.g. BMW M3 (E92)", w: "1.2fr" },
      { k: "held", type: "number", ph: "Years held", w: "100px" },
      { k: "note", ph: "Note", w: "1fr" },
    ] },
    cross_shop: { max: 3, blank: () => ({ model: "", status: "", note: "" }), add: "Add a car they're considering", cols: [
      { k: "model", ph: "Model, e.g. Porsche 911 GT3", w: "1.3fr" },
      { k: "status", type: "select", options: CROSS_STATUSES, w: "140px" },
      { k: "note", ph: "Note, e.g. Keeping it", w: "1fr" },
    ] },
  };
  const rowsBlock = (key) => `<div class="rows-ed" data-rows="${key}"></div><button type="button" class="btn btn-sm" data-add-row="${key}">${I.plus}${ROW_DEFS[key].add}</button>`;
  function drawRows(key) {
    const def = ROW_DEFS[key];
    const box = main.querySelector(`[data-rows="${key}"]`);
    if (!box) return;
    const tpl = `${def.cols.map((c) => c.w).join(" ")} 32px`;
    const addBtn = main.querySelector(`[data-add-row="${key}"]`);
    if (addBtn && def.max) { const full = a[key].length >= def.max; addBtn.hidden = full; let n = addBtn.nextElementSibling; if (!n || !n.classList.contains("row-max")) { n = document.createElement("div"); n.className = "muted row-max"; addBtn.after(n); } n.textContent = full ? `${def.max} maximum (that's what fits on the PDF)` : ""; }
    box.innerHTML = a[key].map((r, i) => `
      <div class="row-ed" data-i="${i}" style="grid-template-columns:${tpl}">
        ${def.cols.map((c) => c.type === "select"
          ? `<select data-rc="${c.k}"><option value=""></option>${c.options.map((o) => `<option ${r[c.k] === o ? "selected" : ""}>${escapeHtml(o)}</option>`).join("")}</select>`
          : `<input data-rc="${c.k}" ${c.type === "number" ? `type="number" min="0"` : ""} ${c.num ? `inputmode="numeric" maxlength="4"` : ""} value="${escapeHtml(r[c.k] ?? "")}" placeholder="${c.ph || ""}">`).join("")}
        <button type="button" class="icon-btn" data-rm-row title="Remove">${I.trash}</button>
      </div>`).join("");
  }
  function onRowInput(e) {
    const el = e.target.closest("[data-rc]"); if (!el) return false;
    const box = el.closest("[data-rows]"), row = el.closest(".row-ed");
    const key = box.dataset.rows, k = el.dataset.rc;
    const col = ROW_DEFS[key].cols.find((c) => c.k === k);
    let v = el.value;
    if (col.num) { v = v.replace(/[^0-9]/g, "").slice(0, 4); if (el.value !== v) el.value = v; }
    a[key][+row.dataset.i][k] = col.type === "number" ? (v === "" ? "" : Number(v)) : v;
    updateProgress(); markDirty();
    return true;
  }

  // ----- tags (racing series, spec considerations) -----
  const tagBlock = (key, ph, list) => `<div class="tag-ed" data-tags="${key}"><div class="tag-list"></div><input class="tag-in" placeholder="${ph}" ${list ? `list="${list}"` : ""}></div>`;
  const tagLabel = (key, t) => (key === "spec_tags" ? t.label : t);
  function drawTags(key) {
    const box = main.querySelector(`[data-tags="${key}"] .tag-list`);
    if (!box) return;
    box.innerHTML = a[key].map((t, i) => `<span class="tag-chip ${key === "spec_tags" && t.priority ? "pri" : ""}" data-i="${i}">${key === "spec_tags" ? `<button type="button" class="tag-star" data-star title="Mark as their priority">${I.star}</button>` : ""}${escapeHtml(tagLabel(key, t))}<button type="button" class="tag-x" data-untag title="Remove">✕</button></span>`).join("");
  }
  function addTag(key, raw) {
    const v = raw.trim(); if (!v) return;
    if (a[key].some((t) => tagLabel(key, t).toLowerCase() === v.toLowerCase())) return;
    a[key].push(key === "spec_tags" ? { label: v, priority: false } : v);
    drawTags(key); markDirty();
  }

  // ----- spec considerations checklist -----
  const specOn = (l) => a.spec_tags.some((t) => t.label === l);
  const specBox = (l, text) => `<label class="spec-opt ${specOn(l) ? "on" : ""}"><input type="checkbox" data-spec="${escapeHtml(l)}" ${specOn(l) ? "checked" : ""}><span class="spec-box">${I.check}</span>${escapeHtml(text)}</label>`;
  // display layout: interior choices share one card
  const SPEC_CARDS = [
    { title: "Color", cats: ["Color"], cls: "full" },
    { title: "Wheels", cats: ["Wheels"] },
    { title: "Brakes", cats: ["Brakes"] },
    { title: "Interior", cats: ["Interior Color", "Interior Material", "Seat Type"], names: ["Color", "Material", "Seat"], cls: "tall" },
    { title: "Exhaust", cats: ["Exhaust"] },
    { title: "Accessories", cats: ["Accessories"] },
  ];
  const specCount = (cats) => a.spec_tags.filter((t) => SPEC_LABELS.includes(t.label) && cats.some((c) => t.label.startsWith(c + ": "))).length;
  const specBlock = () => `<div class="spec-grid">${SPEC_CARDS.map((card) => `
      <div class="spec-card ${card.cls || ""}" data-spec-cat="${card.cats.join("|")}">
        <div class="spec-head"><span>${card.title}</span><em>${specCount(card.cats) || ""}</em></div>
        ${card.cats.map((c, ci) => SPEC_OPTIONS.find(([n]) => n === c)[1].map(([sub, opts]) => {
          const name = sub || (card.names ? card.names[ci] : "");
          return `<div class="spec-sub">${name ? `<div class="spec-sub-name">${name}</div>` : ""}<div class="spec-pills">${opts.map((o) => specBox(specLabel(c, sub, o), o)).join("")}</div></div>`;
        }).join("")).join("")}
      </div>`).join("")}
      <div id="spec-old"></div></div>`;
  function drawSpecOld() {
    const box = main.querySelector("#spec-old"); if (!box) return;
    const old = a.spec_tags.map((t, i) => [t, i]).filter(([t]) => !SPEC_LABELS.includes(t.label));
    box.innerHTML = old.length ? `<div class="spec-card"><div class="spec-head"><span>Older entries</span></div><div class="spec-pills">${old.map(([t, i]) => `<span class="tag-chip" data-spec-i="${i}">${escapeHtml(t.label)}<button type="button" class="tag-x" data-spec-rm title="Remove">✕</button></span>`).join("")}</div></div>` : "";
  }

  // ----- intended usage split -----
  const splitBlock = () => `
    <div class="split-ed">${USAGE_SPLIT.map(([k, l]) => `<label class="split-in"><span>${l}</span><span class="pct-wrap"><input type="number" min="0" max="100" step="5" data-split="${k}" value="${a.usage_split && a.usage_split[k] !== "" && a.usage_split[k] != null ? a.usage_split[k] : ""}" placeholder="0"><i>%</i></span></label>`).join("")}
      <div class="split-total" id="split-total"></div></div>`;
  function paintSplitTotal() {
    const t = splitTotal(a), el = main.querySelector("#split-total");
    if (!el) return;
    el.className = `split-total ${t === 100 ? "ok" : t ? "off" : ""}`;
    el.innerHTML = t === 100 ? `${I.check}Adds up to 100%` : t ? `Total ${t}%, needs to add up to 100%` : "Enter how their time with the car splits, adding up to 100%";
  }

  // ----- driver style slider -----
  const styleSet = () => a.driver_style !== null && a.driver_style !== "" && a.driver_style !== undefined;
  const sliderBlock = () => `
    <div class="style-ed ${styleSet() ? "" : "unset"}" id="style-ed">
      <div class="style-ends"><span>Raw numbers</span><span>Overall experience</span></div>
      <input type="range" min="0" max="100" step="5" id="style-range" value="${styleSet() ? a.driver_style : 50}">
      <div class="style-foot"><b id="style-label">${styleSet() ? driverStyleLabel(a.driver_style) : "Not set yet. Drag the slider to set it."}</b><button type="button" class="btn btn-ghost btn-sm" id="style-clear" ${styleSet() ? "" : "hidden"}>Clear</button></div>
    </div>`;

  const MS_FITS = 380; // HPDE + Race details share the Motorsports box on the PDF
  const msCount = () => `HPDE + Race details: ${((a.hpde_experience || "").length + (a.race_experience || "").length).toLocaleString()} / ~${MS_FITS} characters fit on the PDF`;
  const WHY_FITS = 300; // characters of Why the GR GT that fit its box on page 2 of the PDF (about 6 lines)
  const whyCount = () => `${(a.intended_use || "").length.toLocaleString()} / ~${WHY_FITS} characters fit on the PDF`;
  const ASMT_FITS = 450; // Assessment characters that fit the Concierge Assessment box with a few Strengths / Flags lines
  const asmtCount = () => `${(a.assessment || "").length.toLocaleString()} / ~${ASMT_FITS} characters fit on the PDF`;
  const bioCount = () => { const n = (a.summary || "").length; return `${n.toLocaleString()} / ~${BIO_FITS.toLocaleString()} characters fit on the PDF`; };

  main.innerHTML = `
    <datalist id="dealer-list">${dealerNames.map((t) => `<option value="${escapeHtml(t)}">`).join("")}</datalist>
    <datalist id="make-list">${COMMON_MAKES.map((t) => `<option value="${t}">`).join("")}</datalist>
    <datalist id="series-list">${RACE_SERIES.map((t) => `<option value="${t}">`).join("")}</datalist>
    <div class="editor-bar">
      <div class="editor-title">
        <a href="#/" class="back-link">${I.back}Applicants</a>
        <div class="avatar" id="ed-avatar">${escapeHtml(initials(a.name))}</div>
        <div style="min-width:0">
          <div class="editor-name"><span id="ed-name">${escapeHtml(a.name) || "New applicant"}</span><span class="ed-id" id="ed-id">${escapeHtml(profileId(record || {}))}</span></div>
          <div class="save-state ${isNew ? "" : "saved"}" id="save-state"><span class="dot"></span><span>${isNew ? "Not saved yet · autosaves once a name is entered" : `Saved ${timeAgo(record.updated_at)}${record.updated_by_name ? " by " + escapeHtml(record.updated_by_name) : ""}`}</span></div>
          <div class="presence-note" id="presence-note"></div>
        </div>
      </div>
      <div class="page-actions">
        <button type="button" class="btn ${notesOpen ? "on" : ""}" id="notes-toggle" title="Show or hide the call notes panel">${I.notes}Notes</button>
        <div class="form-field" style="margin:0"><select data-f="status" style="padding:8px 10px;font-size:13px">${["Draft", "Complete"].map((s) => `<option ${a.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
        ${isNew ? "" : `<a href="#/p/${record.id}/outputs" class="btn" id="outputs-btn">${I.doc}Outputs</a>`}
        <button class="btn btn-primary" id="save-btn">${I.save}Save<span class="muted" style="color:rgba(255,255,255,.65);font-size:11px;margin-left:2px">Ctrl S</span></button>
      </div>
    </div>
    ${draftIsNewer ? `<div class="banner" id="draft-banner"><span>There are unsaved changes to this profile from ${timeAgo(localDraft.savedAt)} on this computer.</span><span class="page-actions"><button class="btn btn-ghost" id="draft-discard">Discard</button><button class="btn btn-primary" id="draft-restore">Restore them</button></span></div>` : ""}
    <div id="team-banner"></div>
    <div id="err-banner"></div>

    <div class="editor-layout ${notesOpen ? "with-notes" : ""}" id="editor-layout">
      <nav class="section-nav" id="section-nav">
        ${SECTIONS.map((s, i) => `<a href="javascript:void 0" data-sec="${s.id}"><span class="sn-num">0${i + 1}</span>${s.title}<span class="sn-done" data-done="${s.id}"></span></a>`).join("")}
        <div class="sep"></div>
        <span id="nav-outputs">${isNew ? `<span class="muted" style="padding:6px 12px;display:block">Save once to unlock the outputs.</span>` : `<a href="#/p/${record.id}/outputs">${I.doc}&nbsp;Outputs</a>`}</span>
      </nav>

      <form id="ed-form" autocomplete="off" onsubmit="return false">
        <section class="form-section" id="sec-bio">
          <header><div><div class="sec-kicker">01</div><h2>${I.user}Bio</h2></div></header>
          <div class="form-grid">
            ${field("name", "Name", { ph: "First and last name", after: `<div id="inq-match"></div>` })}
            ${field("age_range", "Age Range", { type: "select", options: AGE_RANGES })}
            ${field("city", "City", { ph: "City only, no street address" })}
            ${field("state", "State", { type: "select", options: US_STATES })}
            ${field("preferred_dealer", "Preferred Dealer", { ph: "Start typing to pick an existing dealer", list: "dealer-list" })}
            <div class="form-field"><label>&nbsp;</label><div class="toggle-pair">${toggle("vip", "VIP", "Shows as a VIP badge on the PDF")}${toggle("me_list", "ME List", "Lexus marketing list. Shows as a tag on the PDF", "tc-me")}${toggle("ag_list", "AG List", "HQ referral from AG. Not AG Approved", "tc-agl")}</div></div>
            ${field("summary", "Bio", { type: "textarea", rows: 9, span: true, ph: "Who they are, how they got into driving, their relationship with Toyota and Lexus. Leave a blank line between paragraphs.", after: `<div class="field-foot" id="bio-count">${bioCount()}</div>` })}
          </div>
        </section>

        <section class="form-section" id="sec-social">
          <header><div><div class="sec-kicker">02</div><h2>${I.users}Social &amp; Connections</h2></div></header>
          <div class="form-field"><label>Social Media <span class="hint">(follower counts can be filled in after the call; the PDF shows them as of the interview date)</span></label></div>
          ${rowsBlock("socials")}
          <div class="form-grid" style="margin-top:16px">
            ${field("tmna_relationship", "TMC / TMNA Relationships", { type: "textarea", rows: 3, hint: "(one per line)", ph: "Former Tier 1 supplier executive (2014 to 2019)\nLexus Owner Advisory Panel since 2021" })}
            ${field("clubs", "Track & Driving Clubs", { type: "textarea", rows: 3, hint: "(one per line)", ph: "NASA Arizona Region\nPorsche Club of America, Zone 8" })}
            ${legacy("social_media", "Social Media notes")}
          </div>
        </section>

        <section class="form-section" id="sec-motorsports">
          <header><div><div class="sec-kicker">03</div><h2>${I.flag}Motorsports / Events Profile</h2></div></header>
          <div class="form-grid">
            ${field("hpde_level", "HPDE Level", { type: "select", options: HPDE_LEVELS })}
            ${field("race_level", "Race Level", { type: "select", options: RACE_LEVELS })}
            ${field("years_on_track", "Years on Track", { type: "number", min: 0, step: "1" })}
            ${field("track_days", "Total Track Days", { type: "number", min: 0, step: "1", hint: "(best estimate)" })}
            ${field("hpde_experience", "HPDE Details", { type: "textarea", ph: "Tracks, how often, run group, instructor certifications" })}
            <div class="form-field"><label>Racing Series <span class="hint">(type and press Enter)</span></label>${tagBlock("race_series", "e.g. NASA Competition", "series-list")}</div>
            ${field("race_experience", "Race Details", { type: "textarea", span: true, ph: "Series, license, results", after: `<div class="field-foot" id="ms-count">${msCount()}</div>` })}
            ${field("key_events", "Key Motorsports Events Attended", { type: "textarea", span: true, hint: "(one per line)", ph: "Rolex 24 at Daytona\nMonterey Car Week" })}
            <div class="form-field span-2"><label>Raw Numbers vs. Overall Experience <span class="hint">(what matters more to them in a car)</span></label>${sliderBlock()}</div>
            ${field("driver_style_note", "Driver Style Note", { type: "textarea", rows: 2, span: true, ph: "Reads spec sheets but rarely quotes them. Values steering feel over peak horsepower." })}
          </div>
        </section>

        <section class="form-section" id="sec-car">
          <header><div><div class="sec-kicker">04</div><h2>${I.car}Car Profile</h2></div><span class="garage-total" id="garage-total"></span></header>
          <div class="form-field"><label>Current Garage <span class="hint">(year acquired is used for average ownership)</span></label></div>
          <div class="garage-list" id="garage-list"></div>
          <button type="button" class="btn" id="add-car">${I.plus}Add vehicle</button>
          <div class="form-grid" style="margin-top:18px">
            ${field("lfa_status", "Previous LFA Experience", { type: "select", options: LFA_STATUSES })}
            ${field("lfa_note", "LFA Note", { type: "textarea", rows: 2, ph: "Drove one at the 2012 Lexus Performance Driving School…" })}
          </div>
          <div class="form-field" style="margin-top:16px"><label>Toyota / Lexus History <span class="hint">(cars they've owned)</span></label></div>
          ${rowsBlock("toyota_history")}
          <div class="form-field" style="margin-top:16px"><label>Significant Past Cars <span class="hint">(other makes worth noting)</span></label></div>
          ${rowsBlock("past_cars")}
          <div class="form-grid" style="margin-top:16px">
            ${legacy("previous_toyota_lexus", "Previous Toyota / Lexus notes")}
            <div class="form-field"><label>Any Recent Vehicle Flips?</label><select data-f="has_flips"><option value=""></option><option value="yes" ${a.has_flips === true ? "selected" : ""}>Yes</option><option value="no" ${a.has_flips === false ? "selected" : ""}>No</option></select></div>
            ${field("recent_flips", "Flip Details", { type: "textarea", rows: 2, ph: "What was bought and resold, and how quickly" })}
          </div>
        </section>

        <section class="form-section" id="sec-buyer">
          <header><div><div class="sec-kicker">05</div><h2>${I.target}Buyer Profile</h2></div></header>
          <div class="form-grid">
            ${field("occupation", "Employment / Professional Occupation", { span: true, hint: "(not shown on the PDF)", ph: "e.g. Founder and CEO, regional logistics company" })}
            ${field("intended_use", "Why the GR GT", { type: "textarea", rows: 3, span: true, ph: "Why this car, and what they want to do with it", after: `<div class="field-foot${(a.intended_use || "").length > WHY_FITS ? " over" : ""}" id="why-count">${whyCount()}</div>` })}
            <div class="form-field span-2"><label>Intended Usage</label>${splitBlock()}</div>
            ${field("usage_note", "Usage Note", { span: true, ph: "One line, e.g. Primarily driven: HPDE and track days, plus long distance GT touring" })}
            ${targetPicker()}
            ${field("timing_flex", "Flexibility", { type: "select", options: TIMING_FLEX })}
            ${field("timing_note", "Timing Note", { type: "textarea", rows: 2, span: true, ph: "Wants delivery before the summer track season…", hint: a.timing ? `(earlier answer: ${escapeHtml(a.timing)})` : "" })}
            <div class="form-field span-2"><label>Delivery Interest <span class="hint">(check every option they're interested in)</span></label>
              <div class="spec-pills">${DELIVERY_INTEREST.map((d) => { const on = (a.delivery_interest || []).includes(d); return `<label class="spec-opt ${on ? "on" : ""}"><input type="checkbox" data-dlv="${escapeHtml(d)}" ${on ? "checked" : ""}><span class="spec-box">${I.check}</span>${escapeHtml(d)}</label>`; }).join("")}</div></div>
            <div class="form-field span-2"><label>Spec Considerations <span class="hint">(check everything they're considering)</span></label>
              <div class="le-toggle">${toggle("launch_edition", "Launch Edition", "Limited run, spec locked. The PDF shows Launch Edition instead of the options below")}</div>
              <div id="spec-wrap" class="${a.launch_edition ? "spec-locked" : ""}">${specBlock()}<div class="spec-locked-note">Launch Edition is spec locked, so these options don't apply. Anything checked is kept in case the toggle is turned off.</div></div></div>
            ${legacy("spec_consideration", "Spec Consideration notes")}
          </div>
          <div class="form-field" style="margin-top:16px"><label>Cross Shopping</label></div>
          ${rowsBlock("cross_shop")}
        </section>

        <section class="form-section" id="sec-assess">
          <header><div><div class="sec-kicker">06</div><h2>${I.check}Concierge Assessment</h2></div></header>
          <div class="form-grid">
            ${field("concierge_rec", "Concierge Recommendation", { type: "select", options: DECISIONS, labels: REC_LABELS })}
            <div style="align-self:end">${toggle("future_gr_lead", "Future GR Lead", "Checkbox beside the assessment bar on the PDF")}</div>
            ${field("assessment", "Assessment", { type: "textarea", rows: 3, span: true, ph: "Two or three sentences for leadership on why they're a fit (or not).", after: `<div class="field-foot${(a.assessment || "").length > ASMT_FITS ? " over" : ""}" id="asmt-count">${asmtCount()}</div>` })}
            ${field("strengths", "Strengths", { type: "textarea", rows: 3, hint: "(one per line, shown with +)", ph: "Average hold of 4.9 yrs; no sale inside 3 yrs" })}
            ${field("concerns", "Flags", { type: "textarea", rows: 3, hint: "(one per line, shown with !)", ph: "Confirm preferred dealer is GR GT certified" })}
            <div class="span-2 banner-ed">
              <label class="banner-ed-title">PDF Banner Phrases <span class="hint">(three short phrases about them as a buyer, shown in the black banner on page 1)</span></label>
              <div class="banner-ed-grid">
                ${field("persona_left", "Left", { list: "persona-list", max: PHRASE_MAX, ph: "e.g. Track-Proven" , after: `<div class="field-foot" data-count="persona_left"></div>`})}
                ${field("persona_center", "Center", { list: "persona-list", max: PHRASE_MAX, ph: "e.g. Long-Term Owner" , after: `<div class="field-foot" data-count="persona_center"></div>`})}
                ${field("persona_right", "Right", { list: "persona-list", max: PHRASE_MAX, ph: "e.g. Driver, Not a Flipper" , after: `<div class="field-foot" data-count="persona_right"></div>`})}
              </div>
              <div id="persona-warn" class="field-foot over" hidden>“${CODE_PHRASE}” is reserved for the checkbox below and won't print as a typed phrase.</div>
              ${toggle("code_phrase", "Suggested approval", `Prints “${CODE_PHRASE}” in the center of the banner instead of the center phrase`)}
              <datalist id="persona-list">${PERSONA_SUGGESTIONS.map((x) => `<option value="${escapeHtml(x)}">`).join("")}</datalist>
            </div>
          </div>
        </section>

        <section class="form-section" id="sec-meta">
          <header><div><div class="sec-kicker">Interview</div><h2>Call Details &amp; Decision</h2></div></header>
          <div class="form-grid">
            ${field("interviewed_by", "Interviewed By", { type: "select", options: team.map((t) => t.full_name).filter(Boolean) })}
            ${field("interview_date", "Interview Date", { type: "date" })}
            ${field("allocation", "Leadership Decision", { type: "select", options: ALLOCATION_OPTIONS, noBlank: true, hint: "(set once leadership decides)" })}
            <div class="span-2">${toggle("needs_followup", "Needs another call", "Flag this guest for a follow up call")}</div>
            <div class="span-2" id="followup-note-wrap" ${a.needs_followup ? "" : "hidden"}>${field("followup_note", "What to follow up on", { type: "textarea", rows: 2, ph: "What's left to cover, best time to call back…" })}</div>
          </div>
          ${!isNew && currentProfile?.is_admin ? `<div style="margin-top:16px;display:flex;justify-content:flex-end"><button type="button" class="btn btn-danger" id="trash-btn">${I.trash}Move to Trash</button></div>` : ""}
        </section>
        ${isNew ? "" : (() => {
          const entries = changes.filter((c) => (c.changes || []).length);
          const last = entries[0];
          const when = (c) => `${fmtDate(c.changed_at || new Date())} ${new Date(c.changed_at || Date.now()).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
          return `<details class="form-section history-box" id="sec-history">
          <summary>
            <div><div class="sec-kicker">Log</div><h2>Change History</h2></div>
            <span class="hist-sum muted">${entries.length ? `${entries.length} entr${entries.length === 1 ? "y" : "ies"} · last by ${escapeHtml(last.changed_by_name || "someone")}, ${when(last)}` : "No changes yet"}</span>
            <span class="hist-chev">${I.back}</span>
          </summary>
          ${entries.length ? `<div class="history">${entries.map((c) => `
            <div class="hist-item">
              <div class="hist-meta"><b>${escapeHtml(c.changed_by_name || "Someone")}</b><span class="muted">${when(c)}</span></div>
              <ul>${(c.changes || []).map((x) => `<li><span class="hist-field">${escapeHtml(x.field)}</span>${x.note ? ` <span class="muted">${escapeHtml(x.note)}</span>` : x.from !== undefined ? ` <span class="hist-from">${escapeHtml(x.from)}</span> → <span class="hist-to">${escapeHtml(x.to)}</span>` : ""}</li>`).join("")}</ul>
            </div>`).join("")}</div>` : `<div class="muted" style="margin-top:12px">No changes recorded yet.</div>`}
        </details>`;
        })()}
      </form>

      <aside class="notes-panel" id="notes-panel">
        <div class="np-head"><h3>${I.notes}Call Notes</h3><button type="button" class="icon-btn" id="notes-close" title="Hide notes">✕</button></div>
        <textarea data-f="call_notes" placeholder="Jot things down while they talk, then sort them into the form after the call.">${escapeHtml(a.call_notes || "")}</textarea>
        <div class="np-foot muted">Saved with the profile. Not included in the summary or PDF.</div>
      </aside>
    </div>`;

  const form = main.querySelector("#ed-form");
  const saveState = main.querySelector("#save-state");

  // ----- garage -----
  function drawGarage() {
    const list = main.querySelector("#garage-list");
    list.innerHTML = a.garage.map((g, i) => `
      <div class="garage-row" data-i="${i}">
        <span class="g-num">${i + 1}</span>
        <div class="g-col">
          <label class="g-f"><span>Year</span><input data-g="year" value="${escapeHtml(g.year ?? "")}" placeholder="e.g. 2024" inputmode="numeric" maxlength="4"></label>
          <label class="g-f"><span>Make</span><input data-g="make" value="${escapeHtml(g.make || "")}" placeholder="e.g. Porsche" list="make-list"></label>
          <label class="g-f"><span>Model</span><input data-g="model" value="${escapeHtml(g.model || "")}" placeholder="e.g. 911 GT3 RS"></label>
        </div>
        <div class="g-col">
          <div class="g-f"><span>Use</span><div class="use-chips">${USAGE_OPTIONS.map((u) => `<button type="button" class="use-chip ${(g.usage || []).includes(u) ? "on" : ""}" data-use="${u}">${u}</button>`).join("")}</div></div>
          <div class="g-pair">
            <label class="g-f"><span>Miles / yr</span><input data-g="miles" type="number" min="0" step="500" value="${escapeHtml(g.miles ?? "")}" placeholder="Miles"></label>
            <label class="g-f"><span>Year acquired</span><input data-g="acquired" value="${escapeHtml(g.acquired ?? "")}" placeholder="e.g. 2021" inputmode="numeric" maxlength="4"></label>
          </div>
          <label class="g-f"><span>How it's used</span><input data-g="use_note" value="${escapeHtml(g.use_note || "")}" placeholder="e.g. Primary track car, about 10 events a year"></label>
        </div>
        <button type="button" class="icon-btn" data-rm title="Remove">${I.trash}</button>
      </div>`).join("");
    updateGarageTotal();
  }
  function updateGarageTotal() {
    const n = garageOf(a).length, m = totalMiles(a), avg = avgOwnership(a);
    main.querySelector("#garage-total").textContent = n ? `${n} vehicle${n === 1 ? "" : "s"}${m ? ` · ${m.toLocaleString()} mi/yr combined` : ""}${avg ? ` · ${avg} yr average ownership` : ""}` : "";
  }
  main.querySelector("#garage-list").addEventListener("input", (e) => {
    const row = e.target.closest(".garage-row"); if (!row) return;
    const g = a.garage[+row.dataset.i];
    const k = e.target.dataset.g;
    if (k === "year" || k === "acquired") {
      g[k] = e.target.value.replace(/[^0-9]/g, "").slice(0, 4);
      if (e.target.value !== g[k]) e.target.value = g[k];
    } else if (k === "make" || k === "model" || k === "use_note") g[k] = e.target.value;
    if (k === "year" || k === "make" || k === "model") g.vehicle = composeVehicle(g);
    if (k === "miles") g.miles = e.target.value === "" ? "" : Number(e.target.value);
    updateGarageTotal(); markDirty();
  });
  main.querySelector("#garage-list").addEventListener("click", (e) => {
    const row = e.target.closest(".garage-row"); if (!row) return;
    const i = +row.dataset.i;
    const chip = e.target.closest(".use-chip");
    if (chip) {
      const u = chip.dataset.use, list = a.garage[i].usage || (a.garage[i].usage = []);
      const at = list.indexOf(u);
      at >= 0 ? list.splice(at, 1) : list.push(u);
      list.sort((x, y) => USAGE_OPTIONS.indexOf(x) - USAGE_OPTIONS.indexOf(y));
      chip.classList.toggle("on", at < 0);
      markDirty();
    }
    if (e.target.closest("[data-rm]")) {
      a.garage.splice(i, 1);
      if (!a.garage.length) a.garage.push(blankCar());
      drawGarage(); markDirty();
    }
  });
  main.querySelector("#add-car").addEventListener("click", () => {
    a.garage.push(blankCar());
    drawGarage();
    const rows = main.querySelectorAll(".garage-row");
    rows[rows.length - 1].querySelector("input").focus();
  });
  drawGarage();

  // ----- rows, tags, usage split, slider -----
  Object.keys(ROW_DEFS).forEach(drawRows);
  drawTags("race_series"); drawSpecOld();
  paintSplitTotal();
  main.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add-row]");
    if (add) {
      const key = add.dataset.addRow;
      if (ROW_DEFS[key].max && a[key].length >= ROW_DEFS[key].max) return;
      a[key].push(ROW_DEFS[key].blank());
      drawRows(key);
      const rows = main.querySelectorAll(`[data-rows="${key}"] .row-ed`);
      const last = rows[rows.length - 1];
      (last.querySelector("input") || last.querySelector("select")).focus();
      return;
    }
    const rm = e.target.closest("[data-rm-row]");
    if (rm) {
      const key = rm.closest("[data-rows]").dataset.rows;
      a[key].splice(+rm.closest(".row-ed").dataset.i, 1);
      drawRows(key); updateGarageTotal(); updateProgress(); markDirty();
      return;
    }
    const oldSpec = e.target.closest("[data-spec-rm]");
    if (oldSpec) { a.spec_tags.splice(+oldSpec.closest("[data-spec-i]").dataset.specI, 1); drawSpecOld(); markDirty(); return; }
    const chip = e.target.closest(".tag-chip");
    if (chip) {
      const key = chip.closest("[data-tags]").dataset.tags, i = +chip.dataset.i;
      if (e.target.closest("[data-untag]")) { a[key].splice(i, 1); drawTags(key); markDirty(); }
      else if (e.target.closest("[data-star]")) { a[key][i].priority = !a[key][i].priority; drawTags(key); markDirty(); }
      return;
    }
    const tagBox = e.target.closest("[data-tags]");
    if (tagBox) tagBox.querySelector(".tag-in").focus();
  });
  main.addEventListener("keydown", (e) => {
    const inp = e.target.closest(".tag-in"); if (!inp) return;
    const key = inp.closest("[data-tags]").dataset.tags;
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(key, inp.value); inp.value = ""; }
    else if (e.key === "Backspace" && !inp.value && a[key].length) { a[key].pop(); drawTags(key); markDirty(); }
  });
  main.addEventListener("change", (e) => {
    if (e.target.id !== "tq-year" && e.target.id !== "tq-q") return;
    const ys = main.querySelector("#tq-year"), qs = main.querySelector("#tq-q");
    const y = ys.value, noQ = !/^\d{4}$/.test(y);
    if (noQ) qs.value = "";
    qs.disabled = noQ;
    a.target_quarter = noQ ? y : qs.value ? `${qs.value} ${y}` : y;
    updateProgress(); markDirty();
  });
  // picking from the suggestion list, or leaving the box, adds what was typed
  main.addEventListener("change", (e) => {
    const dl = e.target.closest("[data-dlv]"); if (!dl) return;
    const cur = a.delivery_interest || [];
    a.delivery_interest = DELIVERY_INTEREST.filter((d) => (d === dl.dataset.dlv ? dl.checked : cur.includes(d)));
    dl.closest(".spec-opt").classList.toggle("on", dl.checked);
    markDirty();
  });
  main.addEventListener("change", (e) => {
    const sp = e.target.closest("[data-spec]"); if (!sp) return;
    const l = sp.dataset.spec, at = a.spec_tags.findIndex((t) => t.label === l);
    if (sp.checked && at < 0) a.spec_tags.push({ label: l, priority: false });
    if (!sp.checked && at >= 0) a.spec_tags.splice(at, 1);
    a.spec_tags.sort((x, y) => (SPEC_LABELS.indexOf(x.label) + 1 || 999) - (SPEC_LABELS.indexOf(y.label) + 1 || 999));
    sp.closest(".spec-opt").classList.toggle("on", sp.checked);
    const card = sp.closest("[data-spec-cat]"); card.querySelector(".spec-head em").textContent = specCount(card.dataset.specCat.split("|")) || "";
    drawSpecOld(); updateProgress(); markDirty();
  });
  main.addEventListener("change", (e) => { const inp = e.target.closest(".tag-in"); if (inp && inp.value.trim()) { addTag(inp.closest("[data-tags]").dataset.tags, inp.value); inp.value = ""; } });
  const styleEd = main.querySelector("#style-ed");
  main.querySelector("#style-range").addEventListener("input", (e) => {
    a.driver_style = Number(e.target.value);
    styleEd.classList.remove("unset");
    main.querySelector("#style-label").textContent = driverStyleLabel(a.driver_style);
    main.querySelector("#style-clear").hidden = false;
    markDirty();
  });
  main.querySelector("#style-clear").addEventListener("click", () => {
    a.driver_style = null;
    styleEd.classList.add("unset");
    main.querySelector("#style-range").value = 50;
    main.querySelector("#style-label").textContent = "Not set yet. Drag the slider to set it.";
    main.querySelector("#style-clear").hidden = true;
    markDirty();
  });

  // ----- plain fields -----
  main.addEventListener("input", (e) => {
    if (onRowInput(e)) return;
    const sp = e.target.dataset?.split;
    if (sp) {
      a.usage_split = Object.assign({}, a.usage_split || {});
      a.usage_split[sp] = e.target.value === "" ? "" : Math.max(0, Math.min(100, Number(e.target.value)));
      paintSplitTotal(); markDirty();
      return;
    }
    const k = e.target.dataset?.f;
    if (!k) return;
    if (BOOL_FIELDS.includes(k) || k === "has_flips") return;
    a[k] = e.target.value;
    if (k === "name") {
      main.querySelector("#ed-name").textContent = a.name || "New applicant";
      main.querySelector("#ed-avatar").textContent = initials(a.name);
      e.target.classList.remove("invalid");
      paintInquiryMatch();
    }
    if (k === "summary") main.querySelector("#bio-count").textContent = bioCount();
    if (k === "assessment") { const c = main.querySelector("#asmt-count"); c.textContent = asmtCount(); c.classList.toggle("over", (a.assessment || "").length > ASMT_FITS); }
    if (k === "intended_use") { const c = main.querySelector("#why-count"); c.textContent = whyCount(); c.classList.toggle("over", (a.intended_use || "").length > WHY_FITS); }
    if (k === "hpde_experience" || k === "race_experience") { const c = main.querySelector("#ms-count"); c.textContent = msCount(); c.classList.toggle("over", (a.hpde_experience || "").length + (a.race_experience || "").length > MS_FITS); }
    if (k.startsWith("persona_")) paintPersona();
    if (k === "summary") main.querySelector("#bio-count").classList.toggle("over", (a.summary || "").length > BIO_FITS);
    markDirty();
  });
  main.addEventListener("change", (e) => {
    if (e.target.closest("[data-rc]")) return;
    const k = e.target.dataset?.f;
    if (!k) return;
    if (k === "has_flips") { a.has_flips = e.target.value === "yes" ? true : e.target.value === "no" ? false : null; markDirty(); return; }
    if (BOOL_FIELDS.includes(k)) {
      a[k] = e.target.checked;
      e.target.closest(".toggle-card").classList.toggle("on", a[k]);
      if (k === "needs_followup") main.querySelector("#followup-note-wrap").hidden = !a[k];
      if (k === "code_phrase") paintPersona();
      if (k === "launch_edition") main.querySelector("#spec-wrap").classList.toggle("spec-locked", !!a[k]);
    } else a[k] = e.target.value;
    markDirty();
  });
  main.querySelector("#bio-count").classList.toggle("over", (a.summary || "").length > BIO_FITS);
  // banner phrases: the center box shows the code phrase while the checkbox is on
  function paintPersona() {
    const center = main.querySelector('[data-f="persona_center"]');
    center.disabled = !!a.code_phrase;
    center.value = a.code_phrase ? CODE_PHRASE : a.persona_center || "";
    center.closest(".form-field").classList.toggle("coded", !!a.code_phrase);
    const bad = ["persona_left", "persona_center", "persona_right"].filter((k) => !(k === "persona_center" && a.code_phrase) && isCodePhrase(a[k]));
    ["persona_left", "persona_center", "persona_right"].forEach((k) => main.querySelector(`[data-f="${k}"]`).classList.toggle("invalid", bad.includes(k)));
    main.querySelector("#persona-warn").hidden = !bad.length;
    ["persona_left", "persona_center", "persona_right"].forEach((k) => {
      const n = k === "persona_center" && a.code_phrase ? CODE_PHRASE.length : (a[k] || "").length;
      const el = main.querySelector(`[data-count="${k}"]`);
      el.textContent = `${n} / ${PHRASE_MAX}`;
      el.classList.toggle("over", n >= PHRASE_MAX);
    });
  }
  paintPersona();

  // ----- section nav: progress + scroll spy -----
  function updateProgress() {
    SECTIONS.forEach((s) => {
      const el = main.querySelector(`[data-done="${s.id}"]`);
      if (!el) return;
      const on = s.check(a) ? "1" : "";
      if (el.dataset.on !== on) { el.dataset.on = on; el.innerHTML = on ? I.check : ""; } // only touch the page when a tick changes
    });
  }
  main.querySelectorAll("[data-sec]").forEach((l) => l.addEventListener("click", () => {
    main.querySelector(`#sec-${l.dataset.sec}`).scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        const id = en.target.id.replace("sec-", "");
        main.querySelectorAll("[data-sec]").forEach((l) => l.classList.toggle("active", l.dataset.sec === id));
      }
    });
  }, { rootMargin: "-140px 0px -60% 0px" });
  main.querySelectorAll(".form-section").forEach((s) => spy.observe(s));
  updateProgress();

  // ----- dirty tracking + local safety copy -----
  let draftTimer, progressTimer, dirtySince = 0, lastEditAt = 0;
  function markDirty() {
    if (!edDirty) dirtySince = Date.now();
    lastEditAt = Date.now();
    setDirty(true);
    // typing calls this on every key: only change the page when something actually changes
    if (saveState.className !== "save-state dirty") saveState.className = "save-state dirty";
    if (saveState.lastElementChild.textContent !== "Unsaved changes") saveState.lastElementChild.textContent = "Unsaved changes";
    clearTimeout(progressTimer);
    progressTimer = setTimeout(updateProgress, 250);
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => store.set(draftKey, { savedAt: new Date().toISOString(), data: a }), 400);
  }

  if (draftIsNewer) {
    main.querySelector("#draft-discard").addEventListener("click", () => { store.del(draftKey); main.querySelector("#draft-banner").remove(); });
    main.querySelector("#draft-restore").addEventListener("click", () => { restoreDraftFor = draftKey; render(); });
  }
  if (restoring) markDirty();

  // ----- save (manual, or automatic for Drafts) -----
  const errBanner = main.querySelector("#err-banner");
  const teamBanner = main.querySelector("#team-banner");
  let saving = false, autosavePaused = false, lastSavedAt = record ? new Date(record.updated_at).getTime() : 0, lastSaveWasAuto = false;
  let lastSavedBy = record && record.updated_by_name && record.updated_by !== currentProfile.id ? record.updated_by_name : "";
  // change history: one entry per editing session, updated as saves happen
  let histId = null;
  let histBase = record ? JSON.parse(JSON.stringify(record)) : null;
  let lastSnapshot = histBase;
  const norm = (x) => (x || "").trim().toLowerCase().replace(/\s+/g, " ");
  const findDup = () => (isNew ? others.find((o) => norm(o.name) === norm(a.name)) : null);

  function buildPayload() {
    const payload = {};
    TEXT_FIELDS.forEach((k) => (payload[k] = typeof a[k] === "string" ? a[k].trim() || null : a[k] ?? null));
    payload.status = a.status || "Draft";
    BOOL_FIELDS.forEach((k) => (payload[k] = !!a[k]));
    // ME List needs the APPLICANT ME LIST SQL; until it has run, leave it out unless someone ticks it
    if (!(record && "me_list" in record) && !a.me_list) delete payload.me_list;
    if (!(record && "ag_list" in record) && !a.ag_list) delete payload.ag_list; // needs the AG LIST SQL
    if (!(record && "future_gr_lead" in record) && !a.future_gr_lead) delete payload.future_gr_lead; // until the FUTURE GR LEAD SQL is run
    if (!(record && "occupation" in record) && !payload.occupation) delete payload.occupation; // until the APPLICANT OCCUPATION SQL is run
    payload.gt_usage = Array.isArray(a.gt_usage) ? a.gt_usage : [];
    payload.has_flips = a.has_flips === true || a.has_flips === false ? a.has_flips : null;
    payload.allocation = a.allocation || "Pending";
    payload.garage = garageOf(a).map((g) => ({
      year: String(g.year ?? "").trim() || null, make: (g.make || "").trim() || makeOf(g.vehicle) || null, model: (g.model || "").trim() || null,
      vehicle: g.vehicle.trim(), usage: g.usage || [], miles: Number(g.miles) || null,
      acquired: String(g.acquired ?? "").trim() || null, use_note: (g.use_note || "").trim() || null,
    }));
    NUM_FIELDS.forEach((k) => (payload[k] = a[k] === "" || a[k] == null || isNaN(Number(a[k])) ? null : Number(a[k])));
    const trimRows = (list, key, keys) => (list || []).filter((r) => String(r[key] ?? "").trim()).map((r) => Object.fromEntries(keys.map((k) => [k, typeof r[k] === "string" ? r[k].trim() || null : r[k] === "" ? null : r[k] ?? null])));
    payload.socials = trimRows(a.socials, "handle", ["platform", "handle", "note", "followers"]);
    payload.toyota_history = trimRows(a.toyota_history, "model", ["year", "model", "held", "note"]);
    payload.past_cars = trimRows(a.past_cars, "model", ["year", "model", "held", "note"]);
    payload.cross_shop = trimRows(a.cross_shop, "model", ["model", "status", "note"]);
    payload.race_series = (a.race_series || []).filter(Boolean);
    // Delivery Interest needs the DELIVERY INTEREST SQL; until it has run, leave it out unless someone ticks one
    payload.delivery_interest = DELIVERY_INTEREST.filter((d) => (a.delivery_interest || []).includes(d));
    if (!(record && "delivery_interest" in record) && !payload.delivery_interest.length) delete payload.delivery_interest;
    payload.spec_tags = (a.spec_tags || []).filter((t) => t && t.label).map((t) => ({ label: t.label, priority: !!t.priority }));
    const sp = a.usage_split || {};
    payload.usage_split = USAGE_SPLIT.some(([k]) => Number(sp[k])) ? Object.fromEntries(USAGE_SPLIT.map(([k]) => [k, Number(sp[k]) || 0])) : null;
    // kept in step for older reports that only know the Yes/No toggle
    payload.lfa_owner = payload.lfa_status === "Owned";
    return payload;
  }
  function paintSaved() {
    if (edDirty || saving || !lastSavedAt) return;
    saveState.className = "save-state saved";
    saveState.lastElementChild.textContent = `${lastSaveWasAuto ? "Autosaved" : "Saved"} ${timeAgo(lastSavedAt)}${lastSavedBy ? " by " + lastSavedBy : ""}`;
  }
  async function recordHistory(id, payload) {
    const diffs = diffFields(histBase, payload);
    if (histId) {
      if (await updateChange(histId, diffs)) return;
      // the session entry can't be updated any more: start a new one from the last save
      histBase = lastSnapshot; histId = null;
      const fresh = diffFields(histBase, payload);
      if (fresh.length) histId = await addChange(id, fresh, currentProfile);
      return;
    }
    if (diffs.length) histId = await addChange(id, diffs, currentProfile);
  }
  // a brand new profile was just stored: switch this page over without reloading it
  function becameSaved(created) {
    isNew = false;
    record = created;
    a.id = created.id;
    a.updated_at = created.updated_at;
    store.del(draftKey);
    draftKey = `gtap-draft-${created.id}`;
    histBase = JSON.parse(JSON.stringify(created));
    lastSnapshot = histBase;
    if (seq !== renderSeq) return;
    const idEl = main.querySelector("#ed-id");
    if (idEl) idEl.textContent = profileId(created); // they've already moved on to another page
    lastHash = `#/p/${created.id}`;
    history.replaceState(null, "", lastHash);
    setEditing(created.id);
    const bar = main.querySelector(".editor-bar .page-actions");
    if (bar && !main.querySelector("#outputs-btn")) {
      const link = document.createElement("a");
      link.href = `#/p/${created.id}/outputs`; link.className = "btn"; link.id = "outputs-btn";
      link.innerHTML = `${I.doc}Outputs`;
      bar.insertBefore(link, main.querySelector("#save-btn"));
      wireOutputs(link);
    }
    const nav = main.querySelector("#nav-outputs");
    if (nav) nav.innerHTML = `<a href="#/p/${created.id}/outputs">${I.doc}&nbsp;Outputs</a>`;
    const navNew = document.querySelector('.nav a[href="#/new"]');
    if (navNew) navNew.classList.remove("active");
  }

  async function save(opts = {}) {
    const auto = !!opts.auto;
    if (saving) return false;
    if (!auto) errBanner.innerHTML = "";
    if (!(a.name || "").trim()) {
      if (auto) return false;
      const n = main.querySelector('[data-f="name"]');
      n.classList.add("invalid"); n.focus();
      errBanner.innerHTML = `<div class="banner error">Add the applicant's name before saving.</div>`;
      return false;
    }
    const payload = buildPayload();
    if (payload.status === "Complete") {
      if (auto) return false;
      const missing = missingForComplete(a);
      if (missing.length) {
        errBanner.innerHTML = `<div class="banner error"><span><b>Can't mark Complete yet.</b> Still needed: ${missing.map(escapeHtml).join(", ")}. Save as Draft for now, or fill these in.</span></div>`;
        errBanner.scrollIntoView({ behavior: "smooth", block: "center" });
        return false;
      }
    }
    const dup = findDup();
    if (dup) {
      if (auto) return false; // a person should confirm this one
      if (!confirm(`A profile for "${dup.name}" already exists${dup.interviewed_by ? ` (interviewed by ${dup.interviewed_by})` : ""}. Create another one anyway?`)) return false;
    }
    const btn = main.querySelector("#save-btn");
    saving = true;
    btn.disabled = true;
    const editStamp = lastEditAt;
    if (auto) { saveState.className = "save-state dirty"; saveState.lastElementChild.textContent = "Autosaving…"; }
    try {
      if (isNew) {
        const created = await createApplicant(payload, currentProfile);
        await addChange(created.id, [{ field: "Profile", note: "created" }], currentProfile);
        becameSaved(created);
        if (!auto) toast("Profile created");
      } else {
        const saved = await updateApplicant(record.id, payload, currentProfile, record.updated_at);
        await recordHistory(record.id, payload);
        record = saved;
        a.updated_at = saved.updated_at;
        lastSnapshot = JSON.parse(JSON.stringify(saved));
        if (!auto) toast("Saved");
      }
      noteFetchResult(true);
      lastSavedAt = Date.now();
      lastSaveWasAuto = auto;
      lastSavedBy = "";
      // only clear "unsaved" if nothing was typed while the save was in flight
      if (lastEditAt === editStamp) { setDirty(false); store.del(draftKey); }
      if (!auto) teamBanner.innerHTML = "";
      paintSaved();
      return true;
    } catch (e) {
      noteFetchResult(false, e);
      if (e.code === "CONFLICT") {
        autosavePaused = true;
        teamBanner.innerHTML = "";
        errBanner.innerHTML = `<div class="banner error"><span>${escapeHtml(e.message)} Autosave is paused and your changes are kept on this computer.</span><span class="page-actions"><button class="btn" id="conf-reload">Load their version</button><button class="btn btn-danger" id="conf-force">Save mine over it</button></span></div>`;
        errBanner.querySelector("#conf-reload").addEventListener("click", () => reloadFresh(true));
        errBanner.querySelector("#conf-force").addEventListener("click", async () => { record.updated_at = new Date(Date.now() + 60000).toISOString(); autosavePaused = false; await save(); });
      } else if (!auto || conn.fetch) {
        errBanner.innerHTML = `<div class="banner error">Couldn't save: ${escapeHtml(e.message)}. Your changes are kept on this computer${auto ? " and autosave will keep trying" : ""}.</div>`;
      }
      if (auto) { saveState.className = "save-state dirty"; saveState.lastElementChild.textContent = "Unsaved changes"; }
      return false;
    } finally {
      saving = false;
      btn.disabled = false;
      paintSaved();
      if (queued) { queued = false; setTimeout(() => maybeAutosave(true), 0); }
    }
  }

  // ----- autosave: Drafts save themselves every 30 seconds while being edited -----
  const canAutosave = () => edDirty && !saving && !autosavePaused && (a.status || "Draft") === "Draft" && !!(a.name || "").trim() && !findDup();
  let queued = false;
  function maybeAutosave(force) {
    if (force && saving && edDirty) { queued = true; return true; }
    if (!canAutosave()) return false;
    const now = Date.now();
    if (force || now - dirtySince >= 30000 || now - lastEditAt >= 8000) { save({ auto: true }); return true; }
    return false;
  }
  const autoTimer = setInterval(() => { maybeAutosave(false); paintSaved(); }, 4000);
  const onHidden = () => { if (document.visibilityState === "hidden") maybeAutosave(true); };
  document.addEventListener("visibilitychange", onHidden);
  flushHook = () => maybeAutosave(true);
  reconnectHook = () => maybeAutosave(true);

  // ----- teammates -----
  async function reloadFresh(discardMine) {
    if (discardMine) store.del(draftKey);
    setDirty(false);
    const y = window.scrollY;
    await render();
    window.scrollTo(0, y);
  }
  liveRefresh = (p) => {
    const row = p && p.new;
    if (!record || !row || row.id !== record.id) return;
    const mine = row.updated_by ? row.updated_by === currentProfile.id : row.updated_by_name === currentProfile.full_name;
    if (mine || new Date(row.updated_at).getTime() <= new Date(record.updated_at).getTime()) return;
    const who = escapeHtml(row.updated_by_name || "A teammate");
    if (row.deleted_at) {
      autosavePaused = true;
      teamBanner.innerHTML = `<div class="banner error"><span><b>${who}</b> moved this profile to the Trash. Autosave is paused.</span><a class="btn" href="#/">Back to applicants</a></div>`;
      return;
    }
    if (!edDirty && !saving) {
      reloadFresh(false).then(() => toast(`Updated with ${row.updated_by_name || "a teammate"}'s changes`));
      return;
    }
    autosavePaused = true;
    teamBanner.innerHTML = `<div class="banner"><span><b>${who}</b> just saved this profile while you have unsaved changes. Autosave is paused so nothing gets overwritten.</span><span class="page-actions"><button class="btn" id="tb-load">Load their version</button><button class="btn btn-primary" id="tb-keep">Keep mine</button></span></div>`;
    teamBanner.querySelector("#tb-load").addEventListener("click", () => reloadFresh(true));
    teamBanner.querySelector("#tb-keep").addEventListener("click", () => { teamBanner.innerHTML = ""; save(); });
  };
  const presenceNote = main.querySelector("#presence-note");
  presenceRefresh = () => {
    const names = record ? editingMap[record.id] || [] : [];
    presenceNote.innerHTML = names.length ? `<span class="dot-live"></span>${escapeHtml(`${names.join(" and ")} also ${names.length > 1 ? "have" : "has"} this open`)}` : "";
  };
  presenceRefresh();

  // ----- call notes panel -----
  const layout = main.querySelector("#editor-layout");
  const notesBtn = main.querySelector("#notes-toggle");
  function setNotes(open) {
    layout.classList.toggle("with-notes", open);
    notesBtn.classList.toggle("on", open);
    store.set("gtap-notes-open", open);
    if (open) main.querySelector('[data-f="call_notes"]').focus();
  }
  notesBtn.addEventListener("click", () => setNotes(!layout.classList.contains("with-notes")));
  main.querySelector("#notes-close").addEventListener("click", () => setNotes(false));

  main.querySelector("#save-btn").addEventListener("click", () => save());
  const onKey = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") { e.preventDefault(); setNotes(!layout.classList.contains("with-notes")); }
  };
  document.addEventListener("keydown", onKey);
  const cleanup = () => {
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onHidden);
    clearInterval(autoTimer);
    clearTimeout(progressTimer);
    spy.disconnect();
  };
  pageCleanup = cleanup;

  function wireOutputs(link) {
    link.addEventListener("click", async (e) => {
      if (!edDirty) return;
      e.preventDefault();
      if (await save()) { setDirty(false); navigate(`#/p/${record.id}/outputs`); }
    });
  }
  const outBtn = main.querySelector("#outputs-btn");
  if (outBtn) wireOutputs(outBtn);

  const trashBtn = main.querySelector("#trash-btn");
  if (trashBtn) trashBtn.addEventListener("click", async () => {
    if (!confirm(`Move ${record.name} to the Trash? An admin can restore it from the Account page.`)) return;
    await trashApplicant(record.id);
    setDirty(false); store.del(draftKey);
    toast("Moved to Trash");
    navigate("#/");
  });

  // Flag (never block) when the name matches a direct inquiry, so the two can be checked.
  function paintInquiryMatch() {
    const box = main.querySelector("#inq-match");
    if (!box) return;
    const n = normName(a.name);
    const hits = n.length > 2 ? inquiries.filter((q) => normName(q.name) === n && (!record?.id || q.applicant_id !== record.id)) : [];
    box.innerHTML = inquiryMatchHtml(hits.map((q) => `<a href="#/inquiries/${q.id}" target="_blank" rel="noopener">${escapeHtml(q.name)}</a> · inquiry ${q.received_on ? fmtDate(q.received_on) : ""}${q.email ? " · " + escapeHtml(q.email) : ""}${q.phone ? " · " + escapeHtml(fmtPhone(q.phone)) : ""}${inqLocation(q) ? " · " + escapeHtml(inqLocation(q)) : ""} <span class="muted">(${q.status === "Moved" ? "profile already started" : "open"})</span>`), "This name matches a direct inquiry");
  }
  paintInquiryMatch();
  if (isNew && !draftIsNewer) main.querySelector('[data-f="name"]').focus();
}

// ============================================================
// OUTPUTS (text summary + Buyer Profile PDF)
// ============================================================
// Saved profile photo: shrunk to a sharp but small JPEG before upload
const photoMeta = (p) => (p && p.uploaded_at ? `Photo added ${fmtDate(p.uploaded_at)}${p.uploaded_by_name ? ` by ${escapeHtml(p.uploaded_by_name)}` : ""}.` : "");
function shrinkPhoto(file, max = 1200) {
  return new Promise((resolve, reject) => {
    const img = new Image(), src = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(src);
      const url = c.toDataURL("image/jpeg", 0.88);
      c.toBlob((blob) => (blob ? resolve({ blob, url }) : reject(new Error("encode"))), "image/jpeg", 0.88);
    };
    img.onerror = () => { URL.revokeObjectURL(src); reject(new Error("decode")); };
    img.src = src;
  });
}

async function renderOutputs(route, seq) {
  const main = shell("list", `<div class="loading">Building outputs…</div>`);
  main.classList.add("wide");
  let a, team;
  let outputsPhoto = null; // { url, uploaded_by_name, uploaded_at }: saved with the profile
  let linkedInqs = [];
  try { [a, team, outputsPhoto, linkedInqs] = await Promise.all([getApplicant(route.id), listTeam(), getApplicantPhoto(route.id), applicantInquiryTags(route.id)]); } catch (e) { main.innerHTML = `<div class="banner error">${escapeHtml(e.message)}</div>`; return; }
  if (seq !== renderSeq) return;
  let mode = store.get("gtap-textmode") || "full";
  const preparer = () => {
    const name = a.interviewed_by || currentProfile?.full_name || "";
    const t = team.find((m) => m.full_name === name);
    return { name, title: t ? t.job_title : name === currentProfile?.full_name ? currentProfile.job_title : "" };
  };

  main.innerHTML = `
    <a href="#/p/${a.id}" class="back-link">${I.back}Back to profile</a>
    <div class="page-header" style="margin-top:8px">
      <div><h1>${escapeHtml(a.name)} <span class="muted" style="font-size:14px;font-weight:600">${escapeHtml(profileId(a))}</span></h1><p class="muted">Outputs reflect the last saved version${a.status === "Draft" ? " · <span style='color:var(--amber)'>still marked Draft</span>" : ""}</p></div>
    </div>
    <div class="outputs-grid">
      <div class="out-card sticky">
        <div class="out-head">
          <h2>${I.text}Text Summary</h2>
          <div class="out-toggle"><button data-mode="full">Full</button><button data-mode="compact">Compact</button></div>
        </div>
        <textarea class="out-text" id="out-text" spellcheck="false"></textarea>
        <div class="out-meta"><span class="muted" id="out-count"></span><span class="muted">Editable before copying</span></div>
        <button class="btn btn-primary btn-full" id="copy-btn" style="margin-top:12px">${I.copy}Copy to clipboard</button>
      </div>
      <div class="out-card">
        <div class="out-head">
          <h2>${I.doc}Buyer Profile PDF</h2>
          <div class="page-actions">
            <label class="btn" id="photo-btn" title="Saved with this profile and shown on the Buyer Profile PDF">${I.image}<span id="photo-label">${outputsPhoto ? "Change photo" : "Add photo"}</span><input type="file" accept="image/*" id="photo-in" hidden></label>
            <button class="btn btn-ghost" id="photo-rm" ${outputsPhoto ? "" : "hidden"}>Remove photo</button>
            <button class="btn btn-primary" id="pdf-print">${I.print}Print / Save PDF</button>
          </div>
        </div>
        <div class="muted" style="margin:-4px 0 10px">Drop a photo onto the preview (or use Add photo). It's saved with this profile. In the print window, choose <b>Save as PDF</b>. <span id="photo-meta">${photoMeta(outputsPhoto)}</span></div>
        <div id="fit-warn"></div>
        <div class="pdf-wrap" id="pdf-wrap"><iframe id="pdf-frame" title="Buyer Profile preview"></iframe><div class="pdf-drop" id="pdf-drop">${I.image}<span>Drop the photo here</span></div></div>
      </div>
    </div>`;

  const ta = main.querySelector("#out-text");
  function drawText() {
    ta.value = buildSummaryText(a, mode);
    main.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === mode));
    count();
  }
  function count() { main.querySelector("#out-count").textContent = `${ta.value.length.toLocaleString()} characters`; }
  ta.addEventListener("input", count);
  main.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { mode = b.dataset.mode; store.set("gtap-textmode", mode); drawText(); }));
  drawText();

  main.querySelector("#copy-btn").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(ta.value); }
    catch { ta.select(); document.execCommand("copy"); }
    logExport("Copy: applicant text summary", 1);
    toast("Summary copied");
  });

  // ----- PDF preview -----
  const frame = main.querySelector("#pdf-frame");
  const wrap = main.querySelector("#pdf-wrap");
  const PAGE_W = 816;
  function fitPreview() {
    const doc = frame.contentDocument;
    if (!doc || !doc.body) return;
    const h = doc.documentElement.scrollHeight;
    const scale = Math.min(1, wrap.clientWidth / PAGE_W);
    frame.style.width = `${PAGE_W}px`;
    frame.style.height = `${h}px`;
    frame.style.transform = `scale(${scale})`;
    wrap.style.height = `${h * scale}px`;
  }
  function checkFit() {
    const doc = frame.contentDocument;
    const over = [...doc.querySelectorAll(".fit")].filter((el) => el.scrollHeight > el.clientHeight + 2).map((el) => el.dataset.fit);
    const box = main.querySelector("#fit-warn");
    const noBanner = !a.code_phrase && !["persona_left", "persona_center", "persona_right"].some((k) => String(a[k] || "").trim());
    box.innerHTML = (over.length ? `<div class="banner"><span><b>Some text is cut off on the PDF:</b> ${over.map(escapeHtml).join(", ")}. Shorten ${over.length === 1 ? "it" : "them"} on the interview form to fit the two pages.</span></div>` : "")
      + (noBanner ? `<div class="banner"><span><b>The black banner on page 1 is empty.</b> Add the three banner phrases in the Concierge Assessment section of the form.</span></div>` : "");
  }
  // the Inquiries page tags except VIP (VIP is already a badge in the PDF's top bar)
  function pdfTags() {
    const qs = linkedInqs || [];
    return [
      ["ME List", !!a.me_list || qs.some((q) => q.me_list)],
      ["LFA Owner", lfaStatusOf(a) === "Owned" || qs.some((q) => q.lfa_owner)],
      ["AG List", !!a.ag_list || qs.some((q) => q.ag_list)],
      ["AG Approved", qs.some((q) => q.vip && q.ag_approved)],
      ["Do Not Contact", qs.some((q) => q.vip && q.do_not_contact)],
    ].filter(([, on]) => on).map(([t]) => t);
  }
  function drawPdf() {
    frame.onload = () => {
      const doc = frame.contentDocument;
      const done = () => { if (seq !== renderSeq) return; fitPreview(); checkFit(); };
      done();
      (doc.fonts ? doc.fonts.ready : Promise.resolve()).then(done);
      doc.querySelectorAll("img").forEach((img) => img.addEventListener("load", done));
    };
    frame.srcdoc = buildPersonaHtml(a, { photo: outputsPhoto && outputsPhoto.url, preparer: preparer(), tags: pdfTags() });
  }
  drawPdf();
  const onResize = () => fitPreview();
  window.addEventListener("resize", onResize);
  pageCleanup = () => window.removeEventListener("resize", onResize);

  function setPhoto(p) {
    outputsPhoto = p;
    main.querySelector("#photo-label").textContent = p ? "Change photo" : "Add photo";
    main.querySelector("#photo-rm").hidden = !p;
    main.querySelector("#photo-meta").innerHTML = photoMeta(p);
    drawPdf();
  }
  async function usePhoto(file) {
    if (!file || !/^image\//.test(file.type)) { if (file) alert("That file isn't an image."); return; }
    const before = outputsPhoto;
    let blob, url;
    try { ({ blob, url } = await shrinkPhoto(file)); } catch { alert("Couldn't read that image. Try a JPG or PNG."); return; }
    setPhoto({ url, uploaded_by_name: currentProfile.full_name, uploaded_at: new Date().toISOString() });
    main.querySelector("#photo-meta").textContent = "Saving photo…";
    try { await saveApplicantPhoto(a.id, blob, currentProfile); main.querySelector("#photo-meta").innerHTML = photoMeta(outputsPhoto); toast("Photo saved"); }
    catch (err) {
      setPhoto(before);
      alert("Couldn't save the photo: " + (/applicant_photos|bucket|schema cache|not found/i.test(err.message || "") ? "run the APPLICANT PHOTOS SQL in Supabase first." : err.message));
    }
  }
  main.querySelector("#photo-in").addEventListener("change", (e) => { usePhoto(e.target.files[0]); e.target.value = ""; });
  main.querySelector("#photo-rm").addEventListener("click", async () => {
    if (!confirm("Remove this profile's photo?")) return;
    try { await removeApplicantPhoto(a.id); setPhoto(null); toast("Photo removed"); }
    catch (err) { alert("Couldn't remove the photo: " + err.message); }
  });
  // the iframe swallows drag events, so a cover appears over it while a file is dragged in
  const drop = main.querySelector("#pdf-drop");
  let dragDepth = 0;
  const hasFile = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
  const onDragEnter = (e) => { if (!hasFile(e)) return; dragDepth++; drop.classList.add("show"); };
  const onDragLeave = () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) drop.classList.remove("show"); };
  const onDragOver = (e) => { if (hasFile(e)) e.preventDefault(); };
  const onDrop = (e) => {
    if (!hasFile(e)) return;
    e.preventDefault();
    dragDepth = 0; drop.classList.remove("show");
    if (e.target.closest && e.target.closest("#pdf-wrap, #pdf-drop, .out-card")) usePhoto(e.dataTransfer.files[0]);
  };
  document.addEventListener("dragenter", onDragEnter);
  document.addEventListener("dragleave", onDragLeave);
  document.addEventListener("dragover", onDragOver);
  document.addEventListener("drop", onDrop);
  pageCleanup = () => {
    window.removeEventListener("resize", onResize);
    document.removeEventListener("dragenter", onDragEnter);
    document.removeEventListener("dragleave", onDragLeave);
    document.removeEventListener("dragover", onDragOver);
    document.removeEventListener("drop", onDrop);
  };

  main.querySelector("#pdf-print").addEventListener("click", () => {
    const t = document.title;
    document.title = frame.contentDocument.title;
    logExport("PDF: Buyer Profile", 1);
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => (document.title = t), 1000);
  });
}

// ============================================================
// ANALYTICS
// ============================================================
const analyticsState = Object.assign({ status: "", vip: false, agl: false, compare: "lfa", pm: { m: "all", sel: "" } }, store.get("gtap-analytics") || {});
if (!analyticsState.pm) analyticsState.pm = { m: "all", sel: "" };
const TWO_WORD_MAKES = ["land rover", "aston martin", "alfa romeo", "rolls royce", "range rover"];
const MAKE_ALIASES = { gr: "Toyota", vw: "Volkswagen", mercedes: "Mercedes Benz", "mercedes-benz": "Mercedes Benz", benz: "Mercedes Benz", chevy: "Chevrolet", mclaren: "McLaren", bmw: "BMW", gmc: "GMC", "rolls-royce": "Rolls Royce", "range rover": "Land Rover" };
function makeOf(vehicle) {
  const v = (vehicle || "").trim().replace(/^'?\d{2,4}\s+/, "").toLowerCase();
  if (!v) return null;
  const two = TWO_WORD_MAKES.find((m) => v.startsWith(m));
  const raw = two || v.split(/\s+/)[0];
  if (MAKE_ALIASES[raw]) return MAKE_ALIASES[raw];
  return raw.replace(/\b\w/g, (c) => c.toUpperCase());
}
const hasText = (t) => !!(t && String(t).trim());
const isNone = (t) => /^\s*(none|no|nope|n\/?a|0|nothing)\b/i.test(t || "");
// structured answers win; older profiles without them fall back to reading the text
const hasFlips = (r) => (r.has_flips === true || r.has_flips === false ? r.has_flips : hasText(r.recent_flips) && !isNone(r.recent_flips));
const hpde = (r) => (r.hpde_level ? r.hpde_level !== "None" : hasText(r.hpde_experience) && !isNone(r.hpde_experience));
const racer = (r) => (r.race_level ? r.race_level !== "None" : hasText(r.race_experience) && !isNone(r.race_experience));
const makeFor = (g) => (g.make && g.make.trim()) || makeOf(g.vehicle);
const priorToyota = (r) => rowsOf(r.toyota_history, "model").length > 0 || (hasText(r.previous_toyota_lexus) && !isNone(r.previous_toyota_lexus));
// main planned use: the biggest share of the usage split; older profiles fall back to their first use chip
const OLD_USE = { "Track Days": "track", "Weekend Street": "street", "Daily Driver": "street", "Shows & Events": "events", Collection: "collection" };
function primaryUse(r) {
  const u = usageSplitOf(r);
  if (u) return USAGE_SPLIT.reduce((best, [k]) => (u[k] > u[best] ? k : best), USAGE_SPLIT[0][0]);
  const first = (r.gt_usage || []).find((x) => OLD_USE[x]);
  return first ? OLD_USE[first] : null;
}
// "ASAP" target delivery: sorts and counts ahead of every quarter
const isAsap = (v) => String(v || "").trim().toUpperCase() === "ASAP";
// target_quarter is "ASAP", "Q2 2030" or just a year ("2030", quarter not given)
function splitTarget(v) {
  const s = String(v || "").trim();
  let m = s.match(/^Q([1-4])\s+(\d{4})$/i); if (m) return { year: m[2], q: `Q${m[1]}` };
  if (isAsap(s)) return { year: "ASAP", q: "" };
  return { year: s, q: "" };
}
// sort key: quarters as before; a year with no quarter sorts after that year's Q4
const targetKey = (v) => { const q = quarterKey(v); if (q != null) return q; const m = String(v || "").trim().match(/^(\d{4})$/); return m ? Number(m[1]) * 4 + 3.5 : null; };
const quartersOut = (r) => { if (isAsap(r.target_quarter)) return 0; const q = targetKey(r.target_quarter); if (q == null) return null; const now = new Date(); return q - (now.getFullYear() * 4 + Math.floor(now.getMonth() / 3)); };
function weekStart(d) {
  const x = new Date(d); x.setHours(12, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Monday
  return x;
}

async function renderAnalytics(seq) {
  const main = shell("analytics", `<div class="loading">Crunching numbers…</div>`);
  let all, inqs = null, PM = null, mGuests = [];
  try { [all, inqs, mGuests] = await Promise.all([listApplicants(), listInquiries().catch(() => null), pipelineMeisterGuests().then((x) => x.rows).catch(() => [])]); } catch (e) { main.innerHTML = `<div class="banner error">${escapeHtml(e.message)}</div>`; return; }
  try { const [p, m] = await Promise.all([import("./pipeline.js?v=202612281023"), import("./pipelinemap.js?v=202612281023")]); PM = { ...p, ...m }; } catch { PM = null; }
  if (seq !== renderSeq) return;
  liveRefresh = async () => { try { all = await listApplicants(); draw(); } catch {} };
  // Pipeline across the country: everyone in Guest Tracker by stage (VIP filter applies, the status filter is applicants only)
  const buildPL = () => {
    if (!PM || !inqs) return null;
    const PL = PM.assemblePipeline({ applicants: all, inquiries: inqs, meisterGuests: mGuests });
    if (analyticsState.vip) { ["app", "inq", "l3"].forEach((k) => { PL[k] = PL[k].filter((r) => r.vip); }); PL.all = [...PL.app, ...PL.inq, ...PL.l3]; }
    if (analyticsState.agl) { ["app", "inq", "l3"].forEach((k) => { PL[k] = PL[k].filter((r) => r.agl); }); PL.all = [...PL.app, ...PL.inq, ...PL.l3]; }
    return PL;
  };
  const pipelineMap = () => { const PL = buildPL(); return PL ? PM.pipelineMapHtml(PL, analyticsState.pm) : ""; };

  let drawer = null; // { title, rows }

  function draw() {
    store.set("gtap-analytics", analyticsState);
    // AG List: the profile's own tag, or an inquiry moved to it carrying the tag
    const aglApps = new Set((inqs || []).filter((q) => q.ag_list && q.applicant_id).map((q) => q.applicant_id));
    const rows = all.filter((r) => (!analyticsState.status || r.status === analyticsState.status) && (!analyticsState.vip || r.vip) && (!analyticsState.agl || r.ag_list || aglApps.has(r.id)));
    const n = rows.length;
    const pct = (k) => (n ? Math.round((k / n) * 100) : 0);
    const groups = {}; // id -> items
    const titles = {}; // id -> card title
    let gid = 0;
    let cmpData = null; // Compare Groups numbers, for the PDF

    // ---- chart renderers (each registers its items for drill down + Excel) ----
    const PALETTE = ["#e0263f", "#4d8bff", "#b87a0e", "#1f9e8f", "#9b6cff"];
    const NEUTRAL = "#55555d";
    const reg = (title, items) => { const id = `g${gid++}`; groups[id] = items; titles[id] = title; return id; };
    const tip = (it) => `${it.label}: ${it.rows.length} applicant${it.rows.length === 1 ? "" : "s"} (${pct(it.rows.length)}%)`;
    const empty = `<div class="an-empty">Nothing recorded yet</div>`;
    const any = (items) => items.some((i) => i.rows.length);
    const head = (title, note) => `<div class="an-head"><h2>${title}</h2>${note ? `<span class="an-note">${note}</span>` : ""}</div>`;
    const wrap = (cls, title, note, body) => `<div class="an-card ${cls}">${head(title, note)}${body}</div>`;

    // vertical columns, for ordered buckets (age, garage size)
    function columns(title, items, opts = {}) {
      const id = reg(title, items);
      const max = Math.max(1, ...items.map((i) => i.rows.length));
      const body = any(items) ? `<div class="cols">${items.map((it, i) => `
        <button class="col" data-g="${id}" data-i="${i}" ${it.rows.length ? "" : "disabled"} title="${escapeHtml(tip(it))}">
          <span class="col-val">${it.rows.length ? it.rows.length : ""}</span>
          <span class="col-bar-wrap"><span class="col-bar" style="height:${(it.rows.length / max) * 100}%"></span></span>
          <span class="col-label">${escapeHtml(it.label)}</span>
        </button>`).join("")}</div>` : empty;
      return wrap(opts.cls || "", title, opts.note, body);
    }

    // horizontal bars, sorted, top item highlighted (usage lists, makes, dealers)
    function hbars(title, items, opts = {}) {
      const id = reg(title, items);
      const max = Math.max(1, ...items.map((i) => i.rows.length));
      const sorted = items.map((it, i) => ({ it, i })).sort((x, y) => y.it.rows.length - x.it.rows.length);
      const body = any(items) ? `<div class="hbars">${sorted.map(({ it, i }, rank) => `
        <button class="hbar ${rank === 0 && it.rows.length ? "top" : ""}" data-g="${id}" data-i="${i}" ${it.rows.length ? "" : "disabled"} title="${escapeHtml(tip(it))}">
          ${opts.ranked ? `<span class="hbar-rank">${rank + 1}</span>` : ""}
          <span class="hbar-text"><span class="hbar-label">${escapeHtml(it.label)}</span><span class="hbar-num">${it.rows.length}<span class="hbar-pct">${pct(it.rows.length)}%</span></span></span>
          <span class="hbar-track"><span class="hbar-fill" style="width:${(it.rows.length / max) * 100}%"></span></span>
        </button>`).join("")}</div>` : empty;
      return wrap(opts.cls || "", title, opts.note, body);
    }

    // one 100% bar split into parts + legend (motorsports, timing, team)
    function split(title, items, opts = {}) {
      const id = reg(title, items);
      const total = items.reduce((t, i) => t + i.rows.length, 0) || 1;
      const color = (it, i) => it.color || (it.neutral ? NEUTRAL : PALETTE[i % PALETTE.length]);
      const body = any(items) ? `
        <div class="split">${items.map((it, i) => it.rows.length ? `<button class="seg" data-g="${id}" data-i="${i}" style="flex:${it.rows.length};background:${color(it, i)}" title="${escapeHtml(tip(it))}"></button>` : "").join("")}</div>
        <div class="legend">${items.map((it, i) => `
          <button class="leg" data-g="${id}" data-i="${i}" ${it.rows.length ? "" : "disabled"} title="${escapeHtml(tip(it))}">
            <span class="leg-dot" style="background:${color(it, i)}"></span>
            <span class="leg-label">${escapeHtml(it.label)}</span>
            <span class="leg-num">${it.rows.length}</span>
            <span class="leg-pct">${Math.round((it.rows.length / total) * 100)}%</span>
          </button>`).join("")}</div>` : empty;
      return wrap(opts.cls || "", title, opts.note, body);
    }

    // headline number (LFA ownership)
    function hero(title, yes, no, caption, opts = {}) {
      const items = [yes, no];
      const id = reg(title, items);
      const p = pct(yes.rows.length);
      const body = `
        <button class="hero" data-g="${id}" data-i="0" ${yes.rows.length ? "" : "disabled"} title="${escapeHtml(tip(yes))}">
          <span class="hero-num">${p}<small>%</small></span>
          <span class="hero-cap">${caption}<br><b>${yes.rows.length} of ${n}</b> applicants</span>
        </button>
        <div class="split thin">${yes.rows.length ? `<button class="seg" data-g="${id}" data-i="0" style="flex:${yes.rows.length};background:${PALETTE[0]}" title="${escapeHtml(tip(yes))}"></button>` : ""}${no.rows.length ? `<button class="seg" data-g="${id}" data-i="1" style="flex:${no.rows.length};background:${NEUTRAL}" title="${escapeHtml(tip(no))}"></button>` : ""}</div>
        <div class="legend inline">
          <button class="leg" data-g="${id}" data-i="0" ${yes.rows.length ? "" : "disabled"}><span class="leg-dot" style="background:${PALETTE[0]}"></span><span class="leg-label">${escapeHtml(yes.label)}</span><span class="leg-num">${yes.rows.length}</span></button>
          <button class="leg" data-g="${id}" data-i="1" ${no.rows.length ? "" : "disabled"}><span class="leg-dot" style="background:${NEUTRAL}"></span><span class="leg-label">${escapeHtml(no.label)}</span><span class="leg-num">${no.rows.length}</span></button>
        </div>`;
      return wrap(opts.cls || "", title, opts.note, body);
    }

    // stat tiles (profile signals)
    function tiles(title, items, opts = {}) {
      const id = reg(title, items);
      const body = `<div class="tiles">${items.map((it, i) => `
        <button class="tile" data-g="${id}" data-i="${i}" ${it.rows.length ? "" : "disabled"} title="${escapeHtml(tip(it))}">
          <span class="tile-num">${pct(it.rows.length)}<small>%</small></span>
          <span class="tile-label">${escapeHtml(it.label)}</span>
          <span class="tile-sub">${it.rows.length} of ${n}</span>
          <span class="tile-track"><span style="width:${pct(it.rows.length)}%"></span></span>
        </button>`).join("")}</div>`;
      return wrap(opts.cls || "", title, opts.note, body);
    }

    // side by side comparison of groups
    function compare(title, opts = {}) {
      const defs = {
        lfa: { label: "LFA ownership", groups: [["LFA owners", (r) => lfaStatusOf(r) === "Owned"], ["Non owners", (r) => lfaStatusOf(r) !== "Owned"]] },
        allocation: { label: "Allocation outcome", groups: ALLOCATION_OPTIONS.map((o) => [o, (r) => (r.allocation || "Pending") === o]) },
        age: { label: "Age range", groups: AGE_RANGES.map((o) => [o, (r) => r.age_range === o]) },
      };
      const def = defs[analyticsState.compare] || defs.lfa;
      const gs = def.groups.map(([label, fn]) => ({ label, rows: rows.filter(fn) })).filter((g) => g.rows.length);
      const id = reg(`${title}: ${def.label}`, gs);
      const share = (rs, fn) => (rs.length ? Math.round((rs.filter(fn).length / rs.length) * 100) : 0);
      const metrics = [
        ["Track experience", (rs) => share(rs, (r) => hpde(r) || racer(r)), "%"],
        ["Advanced or Instructor HPDE", (rs) => share(rs, (r) => r.hpde_level === "Advanced" || r.hpde_level === "Instructor"), "%"],
        ["Track is their main planned use", (rs) => share(rs, (r) => primaryUse(r) === "track"), "%"],
        ["Wants delivery within a year", (rs) => share(rs, (r) => { const q = quartersOut(r); return q != null ? q <= 3 : (r.timing || "").toLowerCase() === "ready now"; }), "%"],
        ["Prior Toyota / Lexus owner", (rs) => share(rs, priorToyota), "%"],
        ["Recent flips", (rs) => share(rs, hasFlips), "%"],
        ["Avg garage size", (rs) => (rs.length ? (rs.reduce((t, r) => t + garageOf(r).length, 0) / rs.length).toFixed(1) : "0"), ""],
      ];
      cmpData = { label: def.label, groups: gs.map((g) => ({ label: g.label, n: g.rows.length })), metrics: metrics.map(([label, fn, unit]) => ({ label, vals: gs.map((g) => fn(g.rows)), unit })) };
      const picker = `<select id="an-compare" class="an-select">${Object.entries(defs).map(([k, d]) => `<option value="${k}" ${analyticsState.compare === k ? "selected" : ""}>By ${d.label.toLowerCase()}</option>`).join("")}</select>`;
      const body = gs.length > 1 ? `<div class="cmp-wrap"><table class="cmp">
        <thead><tr><th></th>${gs.map((g, i) => `<th><button data-g="${id}" data-i="${i}" title="See who's in this group">${escapeHtml(g.label)}<span>${g.rows.length}</span></button></th>`).join("")}</tr></thead>
        <tbody>${metrics.map(([label, fn, unit]) => {
          const vals = gs.map((g) => fn(g.rows));
          const max = Math.max(...vals.map(Number));
          return `<tr><td class="cmp-label">${label}</td>${vals.map((v) => `<td class="${Number(v) === max && max > 0 ? "hi" : ""}">${v}${unit}</td>`).join("")}</tr>`;
        }).join("")}</tbody></table></div>`
        : `<div class="an-empty">Needs at least two groups with applicants</div>`;
      return `<div class="an-card ${opts.cls || ""}"><div class="an-head"><h2>${title}</h2>${picker}</div>${body}</div>`;
    }

    const by = (fn, order) => {
      const m = new Map();
      rows.forEach((r) => [].concat(fn(r)).filter((x) => x != null && x !== "").forEach((k) => { if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(r)) m.get(k).push(r); }));
      let items = [...m.entries()].map(([label, rs]) => ({ label, rows: rs }));
      if (order) items = order.map((o) => ({ label: o, rows: m.get(o) || [] }));
      else items.sort((x, y) => y.rows.length - x.rows.length || x.label.localeCompare(y.label));
      return items;
    };

    // age
    const age = by((r) => r.age_range || "Not set", [...AGE_RANGES, "Not set"]).filter((i) => i.label !== "Not set" || i.rows.length);
    // LFA / flags
    const lfa = [
      { label: "Owned", rows: rows.filter((r) => lfaStatusOf(r) === "Owned") },
      { label: "No ownership", rows: rows.filter((r) => lfaStatusOf(r) !== "Owned"), neutral: true },
    ];
    const LFA_COLORS = { Owned: PALETTE[0], Driven: PALETTE[1], Inquired: PALETTE[2], None: NEUTRAL, "Not set": "#3a3a40" };
    const lfaExp = by((r) => lfaStatusOf(r) || "Not set", [...LFA_STATUSES, "Not set"]).filter((i) => i.label !== "Not set" || i.rows.length).map((it) => ({ ...it, color: LFA_COLORS[it.label] }));
    const flags = [
      { label: "Prior Toyota / Lexus owner", rows: rows.filter(priorToyota) },
      { label: "TMNA relationship noted", rows: rows.filter((r) => hasText(r.tmna_relationship) && !isNone(r.tmna_relationship)) },
      { label: "Recent flips noted", rows: rows.filter(hasFlips), tone: "amber" },
    ];
    // intended usage: main use per applicant, plus the average split
    const useLabel = Object.fromEntries(USAGE_SPLIT);
    const gtUse = by((r) => (primaryUse(r) ? useLabel[primaryUse(r)] : null), USAGE_SPLIT.map(([, l]) => l));
    const splits = rows.map(usageSplitOf).filter(Boolean);
    const avgSplit = splits.length ? USAGE_SPLIT.map(([k, l]) => `${l.split(" /")[0]} ${Math.round(splits.reduce((t, u) => t + u[k], 0) / splits.length)}%`).join(", ") : "";
    const states = by((r) => (r.state || "").trim() || null).slice(0, 10);
    // garage usage (applicants with at least one vehicle in that use)
    const garageUse = by((r) => garageOf(r).flatMap((g) => g.usage || []), USAGE_OPTIONS);
    // motorsports
    const ms = [
      { label: "HPDE and racing", rows: rows.filter((r) => hpde(r) && racer(r)), tone: "red" },
      { label: "HPDE only", rows: rows.filter((r) => hpde(r) && !racer(r)) },
      { label: "Racing only", rows: rows.filter((r) => !hpde(r) && racer(r)) },
      { label: "No track experience", rows: rows.filter((r) => !hpde(r) && !racer(r)), neutral: true },
    ];
    // garage size
    const gsize = (r) => { const k = garageOf(r).length; return k === 0 ? "None recorded" : k === 1 ? "1 vehicle" : k <= 3 ? "2 to 3" : k <= 5 ? "4 to 5" : k <= 9 ? "6 to 9" : "10 or more"; };
    const garageSize = by(gsize, ["1 vehicle", "2 to 3", "4 to 5", "6 to 9", "10 or more", "None recorded"]).filter((i) => i.label !== "None recorded" || i.rows.length).map((i) => (i.label === "None recorded" ? { ...i, neutral: true } : i));
    // delivery interest (multi select on the form)
    const dlvInterest = by((r) => r.delivery_interest || [], DELIVERY_INTEREST);
    // makes
    const makes = by((r) => garageOf(r).map(makeFor)).slice(0, 10);
    const hpdeLevels = by((r) => r.hpde_level || "Not set", [...HPDE_LEVELS, "Not set"]).filter((i) => i.label !== "Not set" || i.rows.length);
    const raceLevels = by((r) => r.race_level || "Not set", [...RACE_LEVELS, "Not set"]).filter((i) => i.label !== "Not set" || i.rows.length);
    const ALLOC_COLORS = { Pending: NEUTRAL, Approve: "#2a9d5c", Waitlist: "#b87a0e", Decline: "#a01c30", "Not set": NEUTRAL };
    const alloc = by((r) => r.allocation || "Pending", ALLOCATION_OPTIONS).map((it) => ({ ...it, color: ALLOC_COLORS[it.label] }));
    const recs = by((r) => r.concierge_rec || "Not set", [...DECISIONS, "Not set"]).filter((i) => i.label !== "Not set" || i.rows.length).map((it) => ({ ...it, color: ALLOC_COLORS[it.label], label: REC_WORD[it.label] || it.label }));
    // interviews per week, last 12 weeks
    const thisWeek = weekStart(new Date());
    const weeks = [];
    for (let w = 11; w >= 0; w--) { const d = new Date(thisWeek); d.setDate(d.getDate() - w * 7); weeks.push(d); }
    const weekly = weeks.map((d) => ({
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      rows: rows.filter((r) => { const when = r.interview_date ? new Date(r.interview_date + "T12:00:00") : new Date(r.created_at); return weekStart(when).getTime() === d.getTime(); }),
    }));
    // timing: target delivery quarter, in date order; older free answers after them
    const timingRaw = by((r) => (r.target_quarter || "").trim() || ((r.timing || "").trim() ? `Earlier: ${r.timing.trim()}` : "Not set"));
    const tRank = (l) => (isAsap(l) ? -1 : targetKey(l) ?? (l === "Not set" ? 1e9 : 1e8));
    const timing = timingRaw.sort((x, y) => tRank(x.label) - tRank(y.label) || y.rows.length - x.rows.length).slice(0, 10);

    // team
    const team = by((r) => (r.interviewed_by || "").trim() || "Not set");

    const trackActive = rows.filter((r) => hpde(r) || racer(r)).length;
    const vehicles = rows.reduce((t, r) => t + garageOf(r).length, 0);
    const avgGarage = n ? (vehicles / n).toFixed(1) : "0";
    const milesRows = rows.filter((r) => totalMiles(r) > 0);
    const avgMiles = milesRows.length ? Math.round(milesRows.reduce((t, r) => t + totalMiles(r), 0) / milesRows.length).toLocaleString() : "—";

    const kpis = [
      { label: "Applicants", value: n },
      { label: "LFA owners", value: `${pct(rows.filter((r) => lfaStatusOf(r) === "Owned").length)}%` },
      { label: "Track experience", value: `${pct(trackActive)}%` },
      { label: "Avg garage size", value: avgGarage },
      { label: "Avg miles / yr", value: avgMiles },
    ];
    function filterDesc() {
      const f = [analyticsState.status ? `${analyticsState.status} profiles` : "All profiles", analyticsState.vip ? "VIP only" : null, analyticsState.agl ? "AG List only" : null].filter(Boolean);
      return f.join(", ");
    }

    main.innerHTML = `
      <div class="page-header">
        <div><h1>Analytics</h1><p class="muted">${n} applicant${n === 1 ? "" : "s"} in view<span class="no-print"> · click any bar to see who's in it</span></p>
          <p class="print-only print-meta">GR GT Guest Tracker · ${escapeHtml(filterDesc())} · Generated ${fmtDate(new Date())}</p></div>
        <div class="filters no-print" style="margin:0">
          <button class="btn" id="an-excel">${I.excel}Export Excel</button>
          <button class="btn btn-primary" id="an-print">${I.doc}Create PDF</button>
          <select id="an-status"><option value="">All statuses</option><option ${analyticsState.status === "Complete" ? "selected" : ""}>Complete</option><option ${analyticsState.status === "Draft" ? "selected" : ""}>Draft</option></select>
          <button class="chip ${analyticsState.vip ? "active" : ""}" id="an-vip">${I.star}VIP only</button>
          <button class="chip ${analyticsState.agl ? "active" : ""}" id="an-agl" title="HQ referrals from AG (not AG Approved)">AG List only</button>
        </div>
      </div>
      <div class="kpi-strip an-kpis">
        <div class="kpi"><span class="kpi-num">${n}</span><span class="kpi-label">Applicants</span></div>
        <div class="kpi"><span class="kpi-num">${pct(rows.filter((r) => lfaStatusOf(r) === "Owned").length)}%</span><span class="kpi-label">LFA owners</span></div>
        <div class="kpi"><span class="kpi-num">${pct(trackActive)}%</span><span class="kpi-label">Track experience</span></div>
        <div class="kpi"><span class="kpi-num">${avgGarage}</span><span class="kpi-label">Avg garage size</span></div>
        <div class="kpi"><span class="kpi-num">${avgMiles}</span><span class="kpi-label">Avg miles / yr</span></div>
      </div>
      ${pipelineMap()}
      <div class="an-section-title">Who they are</div>
      <div class="an-grid">
        ${columns("Age Ranges", age, { cls: "span-5" })}
        ${hero("LFA Ownership", lfa[0], lfa[1], "currently own or have owned a Lexus LFA", { cls: "span-3" })}
        ${tiles("Profile Signals", flags, { cls: "span-4 tiles-stack" })}
        ${split("LFA Experience", lfaExp, { cls: "span-12" })}
      </div>
      <div class="an-section-title">What they want</div>
      <div class="an-grid">
        ${hbars("Main Planned Use", gtUse, { cls: "span-6", note: avgSplit ? `Average split: ${avgSplit}` : "Biggest share of each applicant's usage split" })}
        ${columns("Target Delivery", timing, { cls: "span-6", note: "By quarter" })}
      </div>
      <div class="an-section-title">Driving and ownership</div>
      <div class="an-grid">
        ${split("Motorsports Experience", ms, { cls: "span-5" })}
        ${hbars("Current Garage Use", garageUse, { cls: "span-7", note: "Applicants with a car used this way" })}
        ${columns("HPDE Level", hpdeLevels, { cls: "span-6" })}
        ${columns("Race Level", raceLevels, { cls: "span-6" })}
        <div class="span-5 an-stack">${split("Garage Size", garageSize, { cls: "an-compact", note: "Vehicles per applicant" })}${hbars("Delivery Interest", dlvInterest, { note: "Applicants interested in each" })}</div>
        ${hbars("Most Common Makes Owned", makes, { cls: "span-7", ranked: true, note: "Top 10" })}
      </div>
      <div class="an-section-title">Decisions</div>
      <div class="an-grid">
        <div class="span-4 an-stack">${split("Concierge Recommendation", recs)}${split("Leadership Decision", alloc)}</div>
        ${compare("Compare Groups", { cls: "span-8" })}
      </div>
      <div class="an-section-title">Program</div>
      <div class="an-grid">
        ${columns("Interviews per Week", weekly, { cls: "span-8 weekly", note: "Last 12 weeks, by interview date" })}
        ${split("Interviews by Team Member", team, { cls: "span-4" })}
      </div>
      ${inquiryAnalyticsHtml(inqs)}
      <div class="drawer-scrim ${drawer ? "open" : ""}" id="an-scrim"></div>
      <aside class="drawer ${drawer ? "open" : ""}" id="an-drawer">
        ${drawer ? `
          <div class="drawer-head"><div><div class="sec-kicker">${escapeHtml(drawer.group)}</div><h2>${escapeHtml(drawer.title)}</h2><span class="muted">${drawer.rows.length} applicant${drawer.rows.length === 1 ? "" : "s"}</span></div><button class="icon-btn" id="an-close" title="Close">✕</button></div>
          <div class="drawer-list">${drawer.rows.map((r) => `
            <a class="drawer-item" href="#/p/${r.id}">
              <span class="user-avatar" style="width:30px;height:30px;font-size:11px">${escapeHtml(initials(r.name))}</span>
              <span style="min-width:0"><b>${escapeHtml(r.name)}</b><div class="muted">${escapeHtml([r.age_range, r.preferred_dealer].filter(Boolean).join(" · "))}</div></span>
              <span class="pill-row" style="margin-left:auto">${r.vip ? `<span class="pill pill-vip">VIP</span>` : ""}${lfaStatusOf(r) === "Owned" ? `<span class="pill pill-lfa">LFA</span>` : ""}</span>
            </a>`).join("")}</div>` : ""}
      </aside>`;

    main.querySelector("#inq-map-btn")?.addEventListener("click", () => {
      const v = main.querySelector("#inq-map-show")?.value ?? "both";
      const rows = (inqs || []).filter((r) => (v === "both" || v === "vip" ? srcOf(r) !== "referral" : v === "web" ? srcOf(r) === "website" : srcOf(r) === "direct"));
      openInquiryMap(rows, v === "vip");
    });
    // Create PDF: a real report (crm/js/reportkit.js look) from these numbers, in its own window
    main.querySelector("#an-print").addEventListener("click", async () => {
      let AR, KIT;
      try { [AR, KIT] = await Promise.all([import("./analyticsreport.js?v=202612281023"), import("../../crm/js/reportkit.js?v=202612092056")]); }
      catch (e) { return alert("The PDF didn't load: " + (e.message || e)); }
      const LIGHT = { [NEUTRAL]: "#a1a1aa", "#3a3a40": "#d4d4d8" };
      const cnt = (items, palette = false) => items.map((it, i) => ({ label: it.label, n: it.rows.length, color: LIGHT[it.color] || it.color || (it.neutral ? "#a1a1aa" : palette ? PALETTE[i % PALETTE.length] : undefined) }));
      const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
      const direct = (inqs || []).filter((r) => srcOf(r) === "direct"), web = (inqs || []).filter((r) => srcOf(r) === "website");
      const D = {
        n, filterDesc: filterDesc(), PL: buildPL(), avgSplit,
        k: { lfa: pct(rows.filter((r) => lfaStatusOf(r) === "Owned").length), track: pct(trackActive), garage: avgGarage, miles: avgMiles },
        g: {
          age: cnt(age), lfa: cnt(lfa), flags: cnt(flags), lfaExp: cnt(lfaExp, true), gtUse: cnt(gtUse), timing: cnt(timing),
          ms: cnt(ms, true), garageUse: cnt(garageUse), hpde: cnt(hpdeLevels), race: cnt(raceLevels), garageSize: cnt(garageSize), makes: cnt(makes),
          recs: cnt(recs, true), alloc: cnt(alloc, true), weekly: cnt(weekly), team: cnt(team),
        },
        compare: cmpData,
        inq: inqs ? {
          total: direct.length, open: direct.filter((r) => r.status !== "Moved").length, moved: direct.filter((r) => r.status === "Moved").length,
          last30: direct.filter((r) => (r.received_on || "") >= since).length, vip: direct.filter((r) => r.vip).length,
          ag: direct.filter((r) => r.vip && r.ag_approved).length, agl: direct.filter((r) => r.ag_list).length, dnc: direct.filter((r) => r.vip && r.do_not_contact).length, web: web.length,
          methods: INQ_METHODS.map((m) => ({ label: m, n: direct.filter((q) => (q.method || "Other") === m).length })),
        } : null,
      };
      const saved = store.get("gtap-analytics-pdf") || {};
      const opts = { orient: "landscape", who: true, driving: true, decisions: true, inquiries: true, ...saved, map: analyticsState.pm?.m || "all", by: currentProfile?.full_name || "" };
      const mapChoices = [...PM.MAP_STAGES.map((s) => [s.key, s.label]), ["approved", PM.MAP_APPROVED.label]];
      logExport("PDF: Applicant Analytics", null, "Counts only");
      KIT.openReport({
        opts,
        label: () => "Applicant Analytics",
        controls: (o) => `${KIT.tbSeg("orient", o.orient, [["landscape", "Landscape"], ["portrait", "Portrait"]])}${PM ? KIT.tbSelect("map", o.map, mapChoices, "Map shows") : ""}<span class="tb-f"><span>Pages</span></span>${AR.REPORT_SECTIONS.filter(([k]) => k !== "inquiries" || D.inq).map(([k, l]) => KIT.tbCheck(k, o[k], l)).join("")}`,
        build: (o, toolbar) => { store.set("gtap-analytics-pdf", { orient: o.orient, who: o.who, driving: o.driving, decisions: o.decisions, inquiries: o.inquiries }); return AR.buildAnalyticsReport(D, o, toolbar); },
      });
    });
    main.querySelector("#an-excel").addEventListener("click", () => {
      if (!window.XLSX) return alert("Excel library didn't load. Check your connection and try again.");
      const aoa = [["GR GT Applicant Analytics"], [`Filter: ${filterDesc()}`], [`Generated: ${fmtDate(new Date())}`], [],
        ["Key Figures", "Value"], ...kpis.map((k) => [k.label, k.value]), []];
      Object.keys(groups).forEach((id) => {
        aoa.push([titles[id], "Applicants", "% of total"]);
        groups[id].forEach((it) => aoa.push([it.label, it.rows.length, n ? Math.round((it.rows.length / n) * 1000) / 10 + "%" : "0%"]));
        aoa.push([]);
      });
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!cols"] = [{ wch: 34 }, { wch: 12 }, { wch: 12 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Summary");
      appendApplicantSheets(wb, rows);
      XLSX.writeFile(wb, `GR GT Applicant Analytics ${todayISO()}.xlsx`, { cellDates: true });
      markExported(); logExport("Excel: Applicant Analytics", rows.length);
    });
    main.querySelectorAll("[data-pm-m]").forEach((b) => b.addEventListener("click", () => { analyticsState.pm = { ...analyticsState.pm, m: b.dataset.pmM }; draw(); }));
    main.querySelectorAll("[data-pm-st]").forEach((el) => el.addEventListener("click", () => { const st = el.dataset.pmSt; analyticsState.pm = { ...analyticsState.pm, sel: st && analyticsState.pm.sel !== st ? st : "" }; draw(); }));
    main.querySelector("#an-compare").addEventListener("change", (e) => { analyticsState.compare = e.target.value; draw(); });
    main.querySelector("#an-status").addEventListener("change", (e) => { analyticsState.status = e.target.value; draw(); });
    main.querySelector("#an-vip").addEventListener("click", () => { analyticsState.vip = !analyticsState.vip; draw(); });
    main.querySelector("#an-agl").addEventListener("click", () => { analyticsState.agl = !analyticsState.agl; draw(); });
    main.querySelectorAll("[data-g]").forEach((b) => b.addEventListener("click", () => {
      if (b.disabled) return;
      const it = groups[b.dataset.g][+b.dataset.i];
      const group = titles[b.dataset.g];
      drawer = { group, title: it.label, rows: [...it.rows].sort((x, y) => x.name.localeCompare(y.name)) };
      draw();
    }));
    const close = () => { drawer = null; draw(); };
    main.querySelector("#an-scrim").addEventListener("click", close);
    const cb = main.querySelector("#an-close");
    if (cb) cb.addEventListener("click", close);
  }
  const esc = (e) => { if (e.key === "Escape" && drawer) { drawer = null; draw(); } };
  document.addEventListener("keydown", esc);
  window.addEventListener("hashchange", () => document.removeEventListener("keydown", esc), { once: true });
  draw();
}

// ============================================================
// ACCOUNT
// ============================================================
// The tools a login can open, shown as checkboxes. Admin and Concierge CRM map onto the access level;
// everyone has Guest Tracker; Sales Dashboard is its own setting (profiles.dashboard_access).
const TA_TOOLS = [
  ["admin", "Admin", "Every tool, deletes, and managing users"],
  ["crm", "Concierge CRM", "Meisters, guests, activity and follow ups"],
  ["profiles", "Guest Tracker", "Everyone has this"],
  ["dash", "Sales Dashboard", "Buyer list dashboard"],
];
function taChips(p, { me, noDash, prefix = "" }) {
  const admin = !!p.is_admin, on = { admin, crm: admin || p.crm_access !== false, profiles: true, dash: admin || p.dashboard_access === true };
  return TA_TOOLS.map(([k, label, hint]) => {
    const locked = me || k === "profiles" || (admin && (k === "crm" || k === "dash")) || (k === "dash" && noDash);
    const why = me ? "You can't change your own access" : k === "profiles" ? "Everyone has Guest Tracker" : k === "dash" && noDash ? "Run the Sales Dashboard SQL in Supabase first" : admin && k !== "admin" ? "Admins have every tool" : hint;
    return `<label class="ta-tool ${on[k] ? "on" : ""} ${locked ? "locked" : ""} ta-${k}" title="${escapeHtml(why)}"><input type="checkbox" data-k="${k}" ${prefix ? `id="${prefix}-${k}"` : `data-uid="${p.id}"`} ${on[k] ? "checked" : ""} ${locked ? "disabled" : ""}><span class="ta-box">${I.check}</span>${label}</label>`;
  }).join("");
}

// "Chrome on Windows" from the browser's own description
function deviceText(ua) {
  const u = String(ua || "");
  const os = /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac OS X|Macintosh/.test(u) ? "Mac" : /CrOS/.test(u) ? "Chromebook" : /Linux/.test(u) ? "Linux" : "";
  const br = /Edg(e|A|iOS)?\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Firefox|FxiOS/.test(u) ? "Firefox" : /Chrome|CriOS/.test(u) ? "Chrome" : /Safari/.test(u) ? "Safari" : "";
  return [br, os].filter(Boolean).join(" on ") || (u ? "Other" : "");
}
async function paintLogins(box) {
  let rows;
  try { rows = await listLogins(); } catch (e) { box.className = ""; box.innerHTML = `<p class="muted">${/login_history|login_log|schema cache|does not exist/i.test(e.message || "") ? "Run the LOGIN HISTORY SQL in Supabase first." : "Couldn't load the login history."}</p>`; return; }
  let all = false, who = "";
  const names = [...new Set(rows.map((r) => r.user_name || r.user_email || ""))].filter(Boolean).sort();
  const draw = () => {
    const list = rows.filter((r) => !who || (r.user_name || r.user_email) === who), show = all ? list : list.slice(0, 15);
    box.className = "";
    if (!rows.length) { box.innerHTML = `<p class="muted">No logins yet.</p>`; return; }
    box.innerHTML = `${names.length > 1 ? `<select id="log-who" class="log-who" aria-label="Person"><option value="">Everyone</option>${names.map((n) => `<option ${n === who ? "selected" : ""}>${escapeHtml(n)}</option>`).join("")}</select>` : ""}<div class="table-wrap"><table class="exp-log"><thead><tr><th>Signed in</th><th>Who</th><th>Last active</th><th>Status</th><th>Device</th><th>IP address</th></tr></thead><tbody>${show.map((r) => `<tr><td style="white-space:nowrap">${escapeHtml(fmtWhen(r.at))}</td><td title="${escapeHtml(r.user_email || "")}">${escapeHtml(r.user_name || r.user_email || "Deleted login")}</td><td style="white-space:nowrap">${r.last_active ? escapeHtml(fmtWhen(r.last_active)) : ""}</td><td>${r.ended_at ? `<span class="muted">Signed out</span>` : "Signed in"}</td><td>${escapeHtml(deviceText(r.user_agent))}</td><td class="muted">${escapeHtml(r.ip || "")}</td></tr>`).join("")}</tbody></table></div>${list.length > show.length ? `<button type="button" class="btn btn-sm" id="log-more" style="margin-top:10px">Show ${list.length - show.length} more</button>` : ""}<p class="muted log-note">Last active is accurate to about an hour. A login shows as signed in until the person signs out or next opens the site after 12 hours away.${rows.length >= 200 ? " Showing the latest 200." : ""}</p>`;
    box.querySelector("#log-more")?.addEventListener("click", () => { all = true; draw(); });
    box.querySelector("#log-who")?.addEventListener("change", (e) => { who = e.target.value; all = false; draw(); });
  };
  draw();
}
async function paintExports(box) {
  let rows;
  try { rows = await listExports(); } catch (e) { box.className = ""; box.innerHTML = `<p class="muted">${/export_log|schema cache|does not exist/i.test(e.message || "") ? "Run the EXPORT HISTORY SQL in Supabase first." : "Couldn't load the export history."}</p>`; return; }
  let all = false;
  const draw = () => {
    box.className = "";
    if (!rows.length) { box.innerHTML = `<p class="muted">No exports yet. Tracking began Dec 21, 2026.</p>`; return; }
    box.innerHTML = `<div class="table-wrap"><table class="exp-log"><thead><tr><th>When</th><th>Who</th><th>Tool</th><th>What</th><th>Rows</th><th>Details</th></tr></thead><tbody>${(all ? rows : rows.slice(0, 15)).map((r) => `<tr><td style="white-space:nowrap">${escapeHtml(fmtWhen(r.at))}</td><td>${escapeHtml(r.user_name || r.user_email || "")}</td><td>${escapeHtml(r.tool)}</td><td>${escapeHtml(r.what)}</td><td>${r.row_count == null ? "" : Number(r.row_count).toLocaleString()}</td><td class="muted">${escapeHtml(r.detail || "")}</td></tr>`).join("")}</tbody></table></div>${!all && rows.length > 15 ? `<button type="button" class="btn btn-sm" id="exp-more" style="margin-top:10px">Show ${rows.length - 15} more</button>` : rows.length >= 200 && all ? `<p class="muted" style="margin-top:10px">Showing the latest 200.</p>` : ""}`;
    box.querySelector("#exp-more")?.addEventListener("click", () => { all = true; draw(); });
  };
  draw();
}

async function paintTeamAccess(box) {
  let people;
  try { people = await listTeamAccess(); } catch (e) { box.className = ""; box.innerHTML = `<p class="muted">Couldn't load the team.</p>`; return; }
  box.className = "";
  if (people.length && !("crm_access" in people[0])) { box.innerHTML = `<p class="muted">Run crm-access.sql in Supabase to turn this on.</p>`; return; }
  const noDash = people.length > 0 && !("dashboard_access" in people[0]);
  const tempPw = () => { const c = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"; const a = new Uint32Array(12); crypto.getRandomValues(a); return Array.from(a, (n) => c[n % c.length]).join(""); };
  box.innerHTML = `
    <p class="muted ta-intro">Tick the tools each person can open. Everyone has Guest Tracker. Admins have every tool and can manage users.${noDash ? " Run the Sales Dashboard SQL in Supabase to turn on the Sales Dashboard box." : ""}</p>
    <div class="team-access">${people.map((p) => {
      const me = p.id === currentProfile.id;
      return `<div class="ta-row"><div class="ta-who"><b>${escapeHtml(p.full_name || p.email || "")}</b>${me ? ` <span class="muted">(you)</span>` : ""}<div class="muted">${escapeHtml(p.email || "")}</div></div>
        <div class="ta-ctrls"><div class="ta-tools">${taChips(p, { me, noDash })}</div>${me ? "" : `<button type="button" class="btn btn-sm ta-reset" data-uid="${p.id}" data-name="${escapeHtml(p.full_name || p.email || "")}" data-email="${escapeHtml(p.email || "")}" title="Set a new temporary password for ${escapeHtml(p.full_name || "them")}">${I.key || ""}Reset password</button>`}</div></div>
        ${me ? "" : `<div class="ta-reset-box" data-for="${p.id}" hidden></div>`}`;
    }).join("")}</div>
    <div class="ta-add-wrap">
      <button type="button" class="btn" id="ta-add-open">${I.plus}Add a user</button>
      <form id="ta-add" class="ta-add" hidden autocomplete="off">
        <div class="form-grid">
          <div class="form-field"><label>Full name</label><input type="text" id="ta-name" maxlength="120" required></div>
          <div class="form-field"><label>Email</label><input type="email" id="ta-email" maxlength="160" required></div>
          <div class="form-field"><label>Temporary password <span class="hint">(they can change it under Account)</span></label><div class="ta-pw"><input type="text" id="ta-pw" minlength="8" maxlength="72" required><button type="button" class="btn btn-sm" id="ta-pw-new">New</button></div></div>
          <div class="form-field"><label>Tools they can open</label><div class="ta-tools ta-new">${taChips({ is_admin: false, crm_access: true, dashboard_access: false }, { noDash, prefix: "ta-new" })}</div></div>
        </div>
        <div class="ta-add-actions"><button type="submit" class="btn btn-primary">${I.plus}Create login</button><button type="button" class="btn" id="ta-add-cancel">Cancel</button></div>
      </form>
      <div id="ta-made"></div>
    </div>`;
  const toolsText = (lvl, dash) => [lvl === "admin" ? "Admin" : "", lvl !== "profiles" ? "Concierge CRM" : "", "Guest Tracker", lvl === "admin" || dash ? "Sales Dashboard" : ""].filter(Boolean).join(", ");
  box.querySelectorAll(".team-access .ta-tool input:not(:disabled)").forEach((cb) => cb.addEventListener("change", async () => {
    const p = people.find((x) => x.id === cb.dataset.uid), k = cb.dataset.k, val = cb.checked;
    cb.disabled = true;
    try {
      if (k === "dash") await setDashboardAccess(p.id, val);
      else await setUserAccess(p.id, k === "admin" ? (val ? "admin" : "full") : (val ? "full" : "profiles"));
      toast(`${p.full_name || p.email}: ${k === "dash" ? `Sales Dashboard ${val ? "on" : "off"}` : k === "admin" ? (val ? "now an Admin" : "no longer an Admin") : `Concierge CRM ${val ? "on" : "off"}`}`);
      await paintTeamAccess(box);
    } catch (e) { cb.checked = !val; cb.disabled = false; toast(e.message || "Couldn't change access"); }
  }));
  // the new user form: Admin ticks (and locks) every tool
  const nb = (k) => box.querySelector(`#ta-new-${k}`);
  const syncNew = () => box.querySelectorAll(".ta-new .ta-tool").forEach((l) => {
    const i = l.querySelector("input"), k = i.dataset.k, adm = nb("admin").checked;
    if (k === "crm" || (k === "dash" && !noDash)) {
      if (adm && !i.disabled) { i.dataset.was = i.checked ? "1" : ""; i.checked = true; }
      else if (!adm && i.disabled) i.checked = !!i.dataset.was; // back to what it was before Admin
      i.disabled = adm;
    }
    l.classList.toggle("on", i.checked); l.classList.toggle("locked", i.disabled);
  });
  box.querySelectorAll(".ta-new input").forEach((i) => i.addEventListener("change", syncNew));
  // reset a forgotten password: admin sets a new temporary one and passes it along
  box.querySelectorAll(".ta-reset").forEach((b) => b.addEventListener("click", () => {
    const rb = box.querySelector(`.ta-reset-box[data-for="${b.dataset.uid}"]`);
    if (!rb.hidden) { rb.hidden = true; return; }
    box.querySelectorAll(".ta-reset-box").forEach((x) => { x.hidden = true; });
    rb.hidden = false;
    rb.innerHTML = `<form class="ta-reset-form" autocomplete="off">
        <div class="form-field"><label>New temporary password for ${b.dataset.name} <span class="hint">(they can change it under Account)</span></label><div class="ta-pw"><input type="text" class="ta-reset-pw" minlength="8" maxlength="72" required value="${tempPw()}"><button type="button" class="btn btn-sm ta-reset-new">New</button></div></div>
        <div class="ta-add-actions"><button type="submit" class="btn btn-primary">Set password</button><button type="button" class="btn ta-reset-cancel">Cancel</button></div>
      </form>`;
    rb.querySelector(".ta-reset-new").addEventListener("click", () => { rb.querySelector(".ta-reset-pw").value = tempPw(); });
    rb.querySelector(".ta-reset-cancel").addEventListener("click", () => { rb.hidden = true; });
    rb.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = rb.querySelector(".ta-reset-pw").value, sb = rb.querySelector("button[type=submit]");
      if (pw.length < 8) return toast("Use at least 8 characters.");
      sb.disabled = true;
      try {
        await resetUserPassword(b.dataset.uid, pw);
        const creds = `Site: ${window.location.origin}/\nEmail: ${b.dataset.email}\nTemporary password: ${pw}`;
        rb.innerHTML = `<div class="banner ta-made">${I.check}<div><b>Password reset for ${b.dataset.name}.</b> Their old password no longer works. Send them:<div class="ta-creds">${escapeHtml(creds).replace(/\n/g, "<br>")}</div></div><button type="button" class="btn btn-sm ta-copy2">Copy</button></div>`;
        rb.querySelector(".ta-copy2").addEventListener("click", () => { navigator.clipboard?.writeText(creds); toast("Copied"); });
      } catch (err) { toast(err.message || "Couldn't reset the password"); sb.disabled = false; }
    });
    rb.querySelector(".ta-reset-pw").select();
  }));

  const form = box.querySelector("#ta-add"), open = box.querySelector("#ta-add-open");
  open.addEventListener("click", () => { form.hidden = false; open.hidden = true; box.querySelector("#ta-made").innerHTML = ""; box.querySelector("#ta-pw").value = tempPw(); box.querySelector("#ta-name").focus(); });
  box.querySelector("#ta-add-cancel").addEventListener("click", () => { form.hidden = true; open.hidden = false; });
  box.querySelector("#ta-pw-new").addEventListener("click", () => { box.querySelector("#ta-pw").value = tempPw(); });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    const adm = nb("admin").checked, dash = !adm && !noDash && nb("dash").checked;
    const v = { full_name: box.querySelector("#ta-name").value.trim(), email: box.querySelector("#ta-email").value.trim().toLowerCase(), password: box.querySelector("#ta-pw").value, level: adm ? "admin" : nb("crm").checked ? "full" : "profiles" };
    btn.disabled = true;
    try {
      const made = await createUserLogin(v);
      if (dash && made?.id) await setDashboardAccess(made.id, true).catch(() => toast("Login created, but Sales Dashboard access didn't save. Tick it in the list."));
      await paintTeamAccess(box);
      box.querySelector("#ta-made").innerHTML = `<div class="banner ta-made">${I.check}<div><b>Login created for ${escapeHtml(v.full_name)}</b> (${escapeHtml(toolsText(v.level, dash))}). Send them these sign in details:<div class="ta-creds">Site: ${escapeHtml(window.location.origin + "/")}<br>Email: ${escapeHtml(v.email)}<br>Temporary password: ${escapeHtml(v.password)}</div></div><button type="button" class="btn btn-sm" id="ta-copy">Copy</button></div>`;
      box.querySelector("#ta-copy").addEventListener("click", () => { navigator.clipboard?.writeText(`Site: ${window.location.origin}/\nEmail: ${v.email}\nTemporary password: ${v.password}`); toast("Copied"); });
    } catch (err) { toast(err.message || "Couldn't create the login"); btn.disabled = false; }
  });
}

// ---------- shared notification bell ----------
async function refreshBell() {
  if (!currentProfile) return;
  myUnreadN = await countMyUnread(currentProfile.id).catch(() => myUnreadN);
  const bell = document.getElementById("nav-bell");
  if (!bell) return;
  bell.querySelector(".bell-count")?.remove();
  if (myUnreadN) bell.insertAdjacentHTML("beforeend", `<span class="bell-count">${myUnreadN > 99 ? "99+" : myUnreadN}</span>`);
}

// where a notification goes: inquiries open here, Meister activity opens in the CRM
function notifLink(n) {
  if (n.kind === "inquiry") return n.inquiry_id ? `#/inquiries/${n.inquiry_id}` : "#/inquiries";
  if (n.meister_id && currentProfile?.crm_access !== false) return `../crm/#/meister/${n.meister_id}`;
  return "";
}

async function renderNotifications(seq) {
  const main = shell("notifications", `<div class="loading">Loading notifications…</div>`);
  let items;
  try { items = await listMyNotifications(currentProfile.id); }
  catch (e) { main.innerHTML = `<div class="banner error">Couldn't load notifications: ${escapeHtml(e.message)}</div>`; return; }
  if (seq !== renderSeq) return;
  const unread = items.filter((n) => !n.read_at).length;
  const dayLabel = (iso) => { const d = new Date(iso), t = new Date(); const y = new Date(t); y.setDate(t.getDate() - 1);
    return d.toDateString() === t.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }); };
  const groups = [];
  items.forEach((n) => { const l = dayLabel(n.created_at); if (!groups.length || groups[groups.length - 1][0] !== l) groups.push([l, []]); groups[groups.length - 1][1].push(n); });
  const icon = (n) => (n.kind === "inquiry" ? I.inbox : n.kind === "comment" ? I.reply : n.kind === "mention" ? "@" : n.kind === "assigned" ? I.calendar || I.bell : I.notes);
  const sub = (n) => [n.kind === "inquiry" ? "Inquiries" : n.meisters?.name ? `CRM · ${n.meisters.name}` : "CRM", new Date(n.created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })].join(" · ");
  main.innerHTML = `
    <div class="page-header"><div><h1>Notifications</h1><p class="muted">Yours from both tools: when a teammate @mentions you, and new inquiries flagged "Notify team". ${unread ? `${unread} unread.` : "You're caught up."}</p></div>
      ${unread ? `<button id="mark-all-btn" class="btn">${I.check}Mark all read</button>` : ""}</div>
    ${items.length ? groups.map(([label, list]) => `
      <div class="notif-day">${escapeHtml(label)}</div>
      <div class="notif-list">${list.map((n) => { const href = notifLink(n); return `
        <${href ? `a href="${href}"` : "div"} class="notif ${n.read_at ? "" : "unread"}" data-id="${n.id}">
          <span class="notif-ic ${n.kind === "mention" ? "mention" : ""} ${n.kind === "inquiry" ? "inq" : ""}">${icon(n)}</span>
          <span class="notif-body"><span class="notif-msg">${escapeHtml(n.message)}</span><span class="muted">${escapeHtml(sub(n))}</span></span>
          ${n.read_at ? "" : `<span class="unread-dot"></span>`}
        </${href ? "a" : "div"}>`; }).join("")}</div>`).join("")
      : `<div class="empty-state">Nothing yet. When someone adds an inquiry with "Notify the team" checked, or there's activity on your Meisters in the CRM, it shows up here.</div>`}`;
  main.querySelector("#mark-all-btn")?.addEventListener("click", async () => {
    try { await markAllNotificationsRead(currentProfile.id); render(); } catch (e) { toast("Couldn't update: " + e.message); }
  });
  main.querySelectorAll(".notif.unread").forEach((a) => a.addEventListener("click", () => { markNotificationRead(a.dataset.id).then(refreshBell).catch(() => {}); }));
}

async function renderAccount(seq) {
  const main = shell("account", "");
  main.innerHTML = `
    <div class="page-header"><div><h1>Account</h1><p class="muted">${escapeHtml(currentProfile?.email || "")}</p></div></div>
    <div class="account-grid">
      <div class="form-section">
        <header><h2>Name and title</h2></header>
        <div class="form-field"><label>Shown as "Interviewed By" on new profiles</label><input type="text" id="acc-name" value="${escapeHtml(currentProfile?.full_name || "")}"></div>
        <div class="form-field" style="margin-top:12px"><label>Job title <span class="hint">(shown in the PDF footer, e.g. Concierge Lead)</span></label><input type="text" id="acc-title" value="${escapeHtml(currentProfile?.job_title || "")}"></div>
        <button class="btn btn-primary" id="acc-name-save" style="margin-top:12px">Save</button>
      </div>
      <div class="form-section">
        <header><h2>Password</h2></header>
        <div class="form-field"><label>New password (8+ characters)</label><input type="password" id="acc-pw" autocomplete="new-password"></div>
        <div class="form-field" style="margin-top:12px"><label>Type it again</label><input type="password" id="acc-pw2" autocomplete="new-password"></div>
        <label class="acc-show"><input type="checkbox" id="acc-pw-show"> Show password</label>
        <button class="btn btn-primary" id="acc-pw-save" style="margin-top:12px">Change password</button>
      </div>
      ${currentProfile?.is_admin ? `<div class="form-section" style="grid-column:1/-1"><header><h2>Team and access</h2><span class="muted">Add logins and choose what each person can see</span></header><div id="team-access" class="loading">Loading…</div></div>` : ""}
      ${currentProfile?.is_admin ? `<div class="form-section" style="grid-column:1/-1"><header><h2>Login history</h2><span class="muted">Each sign in, from any of the three tools</span></header><div id="login-log" class="loading">Loading…</div></div>` : ""}
      ${currentProfile?.is_admin ? `<div class="form-section" style="grid-column:1/-1"><header><h2>Export history</h2><span class="muted">Who downloaded, copied or opened a PDF of guest data, in all three tools</span></header><div id="export-log" class="loading">Loading…</div></div>` : ""}
      ${currentProfile?.is_admin ? `<div class="form-section" style="grid-column:1/-1"><header><h2>${I.trash}Trash</h2><span class="muted">Restore a profile, or delete it forever</span></header><div id="trash-list" class="loading">Loading…</div></div>` : ""}
    </div>`;
  if (currentProfile?.is_admin) { paintTeamAccess(main.querySelector("#team-access")); paintLogins(main.querySelector("#login-log")); paintExports(main.querySelector("#export-log")); }
  main.querySelector("#acc-name-save").addEventListener("click", async () => {
    const v = main.querySelector("#acc-name").value.trim();
    const title = main.querySelector("#acc-title").value.trim();
    if (!v) return;
    try {
      await setDisplayName(v); currentProfile.full_name = v;
      await setJobTitle(title); currentProfile.job_title = title;
      toast("Saved"); render();
    } catch (e) { alert(e.message); }
  });
  main.querySelector("#acc-pw-show").addEventListener("change", (e) => { ["#acc-pw", "#acc-pw2"].forEach((q) => { main.querySelector(q).type = e.target.checked ? "text" : "password"; }); });
  main.querySelector("#acc-pw-save").addEventListener("click", async () => {
    const v = main.querySelector("#acc-pw").value, v2 = main.querySelector("#acc-pw2").value;
    if (v.length < 8) return alert("Use at least 8 characters.");
    if (v !== v2) return alert("The two passwords don't match. Type them again.");
    try { await changePassword(v); main.querySelector("#acc-pw").value = ""; main.querySelector("#acc-pw2").value = ""; toast("Password changed. Use it next time you sign in."); } catch (e) { alert(e.message); }
  });
  if (currentProfile?.is_admin) {
    const box = main.querySelector("#trash-list");
    async function drawTrash() {
      const items = await listTrash();
      if (seq !== renderSeq) return;
      box.className = "";
      box.innerHTML = items.length ? items.map((t) => `<div class="trash-row"><span><b>${escapeHtml(t.name)}</b> <span class="muted">trashed ${timeAgo(t.deleted_at)}</span></span><span class="page-actions"><button class="btn" data-restore="${t.id}">Restore</button><button class="btn btn-danger" data-kill="${t.id}">Delete forever</button></span></div>`).join("") : `<div class="muted">Trash is empty.</div>`;
      box.querySelectorAll("[data-restore]").forEach((b) => b.addEventListener("click", async () => { await restoreApplicant(b.dataset.restore); toast("Restored"); drawTrash(); }));
      box.querySelectorAll("[data-kill]").forEach((b) => b.addEventListener("click", async () => { if (!confirm("Delete this profile permanently? This can't be undone.")) return; await deleteApplicantForever(b.dataset.kill); toast("Deleted"); drawTrash(); }));
    }
    drawTrash();
  }
}

render();

// ============================================================
// INQUIRIES: guests who reach out to us directly (not through a dealer)
// ============================================================
const INQ_METHODS = ["Phone", "Email", "Referral", "Website", "Other"];
// Three pages share the inquiries table: Inquiries (source "direct"), Level 3 Data ("website") and Referrals ("referral").
// was_referral stays true on anyone who was ever on Referrals, after they move to Inquiries or to a profile.
const srcOf = (r) => (r?.source === "website" ? "website" : r?.source === "referral" ? "referral" : "direct");
const SRC = {
  direct: { base: "#/inquiries", nav: "inquiries", title: "Inquiries", noun: "Inquiries", one: "inquiry", sub: "Guests who are reaching out to us: calls, emails, events, and referrals who have engaged" },
  website: { base: "#/level3", nav: "level3", title: "Level 3 Data", noun: "Level 3 Data", one: "Level 3 entry", sub: "Guests who asked to speak with us on the website (GIH Level 3), imported from the daily export" },
  referral: { base: "#/referrals", nav: "referrals", title: "Referrals", noun: "Referrals", one: "referral", sub: "Guests the client referred to us who aren't actively engaged with us yet" },
};
const referralErr = (err) => (/source_check|was_referral|check constraint|schema cache/i.test(err?.message || "") ? "run the REFERRALS SQL in Supabase first." : err?.message || String(err));
const refState = Object.assign({ view: "open", q: "", sort: "received_on", dir: "desc", show: "" }, store.get("gtap-ref") || {});
const l3State = Object.assign({ view: "open", q: "", sort: "received_on", dir: "desc", show: "" }, store.get("gtap-l3") || {});
const inqState = Object.assign({ view: "open", q: "", sort: "received_on", dir: "desc", show: "" }, store.get("gtap-inq") || {});
let dealerCache = null; // participating dealers with a ZIP, from the CRM
async function dealerLocations() {
  if (!dealerCache) dealerCache = await listDealerLocations().catch(() => []);
  return dealerCache;
}
// (555) 555-5555 for any 10 digit US number (a leading 1 is dropped); anything else is left as typed.
function fmtPhone(v) {
  const raw = String(v || "").trim();
  let d = raw.replace(/\D/g, "");
  if (d.length === 11 && d[0] === "1") d = d.slice(1);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : raw;
}
// Same person check: names compared without case, punctuation or extra spaces; emails without case.
const normName = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const normEmail = (s) => String(s || "").trim().toLowerCase();
function inquiryMatchHtml(matches, intro) {
  if (!matches.length) return "";
  return `<div class="match-flag">${I.warn}<div><b>${intro}</b>${matches.map((m) => `<div class="match-row">${m}</div>`).join("")}<div class="muted">Check before continuing in case it's the same person. This won't stop you from saving.</div></div></div>`;
}
const inqLocation = (q) => [[q.city, q.state].filter(Boolean).join(", "), q.zip].filter(Boolean).join(" ");

// Count of new inquiries someone flagged "notify the team" since this person last opened Inquiries.
let inqAlert = { count: 0, checked: false };
async function refreshInquiryAlert() {
  try {
    const [seen, all] = await Promise.all([getInquirySeen(currentProfile.id), listInquiries({ source: "direct" })]);
    if (seen.missing) { inqAlert = { count: 0, checked: true }; return; }
    const since = seen.seen_at || new Date(Date.now() - 14 * 86400000).toISOString();
    inqAlert = { count: all.filter((r) => r.notify_team && r.created_at > since && r.created_by !== currentProfile.id).length, checked: true };
  } catch { inqAlert = { count: 0, checked: true }; }
  paintInquiryBadge();
}
function paintInquiryBadge() {
  const a = document.querySelector('.nav a[href="#/inquiries"]');
  if (!a) return;
  a.querySelector(".nav-badge")?.remove();
  if (inqAlert.count) a.insertAdjacentHTML("beforeend", `<span class="nav-badge" title="New inquiries since your last visit">${inqAlert.count}</span>`);
}
const normPhone = (s) => { let d = String(s || "").replace(/\D/g, ""); if (d.length === 11 && d[0] === "1") d = d.slice(1); return d.length >= 7 ? d : ""; };
// Possible duplicates inside the list: same name, same email or same phone as another inquiry.
// Records already merged (same email) aren't duplicates of each other.
function duplicateMap(rows, linked = () => false) {
  const keyed = new Map();
  const add = (k, r) => { if (!k) return; if (!keyed.has(k)) keyed.set(k, []); keyed.get(k).push(r); };
  rows.forEach((r) => { const n = normName(r.name); add(n.length > 2 && "n:" + n, r); add(normEmail(r.email) && "e:" + normEmail(r.email), r); add(normPhone(r.phone) && "p:" + normPhone(r.phone), r); });
  const out = new Map();
  for (const [k, group] of keyed) {
    if (group.length < 2) continue;
    const why = k[0] === "n" ? "name" : k[0] === "e" ? "email" : "phone";
    group.forEach((r) => {
      if (!group.some((o) => o.id !== r.id && !linked(r.id, o.id))) return;
      const cur = out.get(r.id) || new Set(); cur.add(why); out.set(r.id, cur);
    });
  }
  return out;
}
// "On a Meister's guest list" line for an inquiry; Meister details only for CRM users.
const guestMatchKey = (s) => normName(s);
function meisterGuestLine(ms, compact = false, recId = null) {
  if (!ms?.length) return "";
  const crm = ms.some((m) => m.meister_id);
  const who = crm ? ms.map((m) => `${escapeHtml(m.meister_name || "a Meister")}${m.dealership ? ` (${escapeHtml(m.dealership)})` : ""}${m.guest_status ? ` · ${escapeHtml(m.guest_status)}` : ""}`).join("; ") : "";
  const short = crm ? ms.map((m) => `${escapeHtml(m.meister_name || "a Meister")}${m.guest_status ? ` · ${escapeHtml(m.guest_status)}` : ""}`).join("; ") : "";
  if (compact) return `<div class="inq-mg" title="${crm ? who.replace(/"/g, "&quot;") : "Same name as a guest a Meister nominated"}">${I.users}${crm ? `Meister guest: ${short}` : "On a Meister's guest list"}</div>`;
  return crm ? ms.map((m) => `<a href="../crm/#/meister/${m.meister_id}" target="_blank" rel="noopener">${escapeHtml(m.guest_name)}</a> · on ${escapeHtml(m.meister_name || "a Meister")}'s Guests tab${m.dealership ? ` · ${escapeHtml(m.dealership)}` : ""}${m.guest_status ? ` · <b>${escapeHtml(m.guest_status)}</b>` : ""} <span class="muted">(same name)</span>${recId && m.guest_id ? (m.merged_inquiry_id === recId ? ` <span class="pill inq-merged-pill">${I.merge}Merged</span>` : ` <button type="button" class="btn btn-sm inq-merge-btn" data-merge-guest="${m.guest_id}" data-merge-name="${escapeHtml(m.guest_name)}">${I.merge}Merge</button>`) : ""}`)
    : [`${escapeHtml(ms[0].guest_name)} · a Meister has already nominated a guest with this name <span class="muted">(same name)</span>`];
}
// Meister guests tied to an inquiry (merged, or a sure match) and the invite email tag
const fmtShortWhen = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: new Date(iso).getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
// The entry's own invite checkbox: every referral (any GIH level), and Level 3 entries not on any Meister's guest list
const ownInvite = (r, links) => srcOf(r) === "referral" || (isL3(r) && r.status !== "Moved" && !(links || []).length);
function inviteBox(r, cls = "") {
  const on = !!r.invite_sent_at;
  return `<label class="inq-invbox ${on ? "on" : ""} ${cls}" data-invite="${r.id}" title="${on ? "Click to clear" : "Check once the invite email to schedule a time has gone out"}"><input type="checkbox" ${on ? "checked" : ""} hidden><span class="inq-invbox-box">${I.check}</span><span>Invite Email Sent</span>${on ? `<span class="inq-invbox-at">${escapeHtml(fmtWhen(r.invite_sent_at))}${r.invite_sent_by_name ? ` · ${escapeHtml(r.invite_sent_by_name)}` : ""}</span>` : ""}</label>`;
}
async function toggleInquiryInvite(r, box) {
  if (!box.checked && !confirm(`Clear the invite email timestamp for ${r.name}?`)) { box.checked = true; return false; }
  const fields = box.checked ? { invite_sent_at: new Date().toISOString(), invite_sent_by_name: currentProfile.full_name || null } : { invite_sent_at: null, invite_sent_by_name: null };
  box.disabled = true;
  try {
    Object.assign(r, await updateInquiry(r.id, fields, currentProfile));
    toast(box.checked ? "Invite email marked sent" : "Invite email cleared");
    return true;
  } catch (err) {
    box.checked = !box.checked; box.disabled = false;
    toast("Could not save: " + (/column|schema cache/i.test(err.message) ? "run the INVITE EMAIL SENT ON INQUIRIES SQL in Supabase first." : err.message));
    return false;
  }
}
function inviteTag(links, r = null) {
  const own = r?.invite_sent_at ? [{ invite_sent_at: r.invite_sent_at, invite_sent_by_name: r.invite_sent_by_name }] : [];
  const sent = (links || []).concat(own).filter((l) => l.invite_sent_at).sort((a, b) => String(a.invite_sent_at).localeCompare(String(b.invite_sent_at)))[0];
  return sent ? `<span class="pill inq-inv" title="Invite email sent ${fmtWhen(sent.invite_sent_at)}${sent.invite_sent_by_name ? ` by ${escapeHtml(sent.invite_sent_by_name)}` : ""} ${own.includes(sent) ? "" : " (from the Meister's Guests tab)"}">${I.mail}Invite email sent · ${fmtShortWhen(sent.invite_sent_at)}</span>` : "";
}
function mergedLine(links) {
  const all = links || [], merged = all.filter((l) => l.how === "merged" || l.how === "email");
  const m = merged.length ? merged : all;
  if (!m.length) return "";
  const crm = m.some((l) => l.meister_id);
  const txt = crm ? m.map((l) => `${escapeHtml(l.meister_name || "a Meister")}${l.guest_status ? ` · ${escapeHtml(l.guest_status)}` : ""}`).join("; ") : "";
  if (merged.length) return `<div class="inq-mg inq-merged" title="Merged with a guest on a Meister's Guests tab">${I.merge}${crm ? `Merged · Meister guest: ${txt}` : "Merged with a Meister's guest"}</div>`;
  return `<div class="inq-mg" title="Same person as a guest on a Meister's Guests tab (same name and ZIP). Open it to merge.">${I.users}${crm ? `Meister guest: ${txt} (same name and ZIP)` : `On a Meister's guest list (same name and ZIP)`}</div>`;
}
const isL3 = (r) => Array.isArray(r.gih_levels) && r.gih_levels.includes(3);
const gihText = (l) => (Array.isArray(l) && l.length ? `GIH ${[...l].sort().join(" · ")}` : "");
// LFA Owner / ME List / AG List tags: shown whether or not the guest is a VIP
const tagBadges = (r) => `${r.was_referral && srcOf(r) !== "referral" ? `<span class="pill inq-ref" title="Came from the Referrals page">Referral</span>` : ""}${r.lfa_owner ? `<span class="pill inq-lfa">LFA Owner</span>` : ""}${r.me_list ? `<span class="pill inq-me" title="On the ME List (Lexus marketing)">ME List</span>` : ""}${r.ag_list ? `<span class="pill inq-agl" title="On the AG List: an HQ referral from AG (not the same as AG Approved)">AG List</span>` : ""}`;
const vipBadges = (r) => (r.vip ? `<span class="pill pill-vip inq-vip">${I.star}VIP</span>${r.ag_approved ? `<span class="pill inq-ag">${I.check}AG Approved</span>` : ""}${r.do_not_contact ? `<span class="pill inq-dnc">${I.ban}Do Not Contact</span>` : ""}` : "");

async function renderInquiries(seq, src = "direct") {
  const S = SRC[src], st = src === "website" ? l3State : src === "referral" ? refState : inqState;
  st.sel = new Set();
  st.shown = 0;
  const main = shell(S.nav, `<div class="loading">Loading ${S.title}…</div>`);
  let all, notes = [], seen = { seen_at: null };
  let everyone;
  let impLog = null;
  try { [all, everyone, notes, seen, impLog] = await Promise.all([listInquiries({ source: src }), listInquiryKeys(), listInquiryNotes(), getInquirySeen(currentProfile.id), src === "website" ? latestImportLog() : src === "referral" ? latestReferralImport() : null]); } catch (e) { main.innerHTML = `<div class="banner error">${escapeHtml(e.message)}</div>`; return; }
  all = all.filter((r) => srcOf(r) === src);
  const lastImp = src === "website" ? importFromLog(impLog, all) : src === "referral" && impLog ? importFromLog(impLog, all) : null;
  const openHandoff = src === "website" && canReviewL3() ? await latestLevel3Handoff().then((h) => (h && !h.done_at ? h : null)).catch(() => null) : null;
  const mgMap = new Map();
  (await meisterGuestMatches(all.map((r) => r.name)).catch(() => [])).forEach((m) => { const k = m.name_key; if (!mgMap.has(k)) mgMap.set(k, []); mgMap.get(k).push(m); });
  const mgOf = (r) => mgMap.get(guestMatchKey(r.name));
  const linkMap = new Map();
  (await inquiryGuestLinks().catch(() => [])).forEach((l) => { if (!linkMap.has(l.inquiry_id)) linkMap.set(l.inquiry_id, []); linkMap.get(l.inquiry_id).push(l); });
  const linksOf = (r) => linkMap.get(r.id);
  const sibMap = new Map();
  (await inquiryEmailSiblings().catch(() => [])).forEach((x) => { if (!sibMap.has(x.inquiry_id)) sibMap.set(x.inquiry_id, []); sibMap.get(x.inquiry_id).push(x); });
  const sibLine = (r) => {
    const sb = sibMap.get(r.id);
    if (!sb?.length) return "";
    const other = sb.filter((x) => (x.sibling_source || "direct") !== src), same = sb.length - other.length;
    const otherPages = [...new Set(other.map((x) => SRC[srcOf({ source: x.sibling_source })].title))];
    const parts = [other.length ? `also in ${otherPages.join(" and ")}` : "", same ? `${same} more ${S.title} ${same === 1 ? "entry" : "entries"}` : ""].filter(Boolean);
    const byHand = sb.filter((x) => x.same_email === false);
    const tip = byHand.length ? `Merged by ${[...new Set(byHand.map((x) => x.merged_by_name || "a teammate"))].join(", ")}: these records are the same person and share their details` : "Same email, so these records are merged automatically and share their details";
    return `<div class="inq-mg inq-merged" title="${escapeHtml(tip)}">${I.merge}Merged · ${parts.join(" · ")}</div>`;
  };
  const invSent = (r) => !!r.invite_sent_at || (linksOf(r) || []).some((l) => l.invite_sent_at);
  if (seq !== renderSeq) return;
  const lastSeen = seen.seen_at || new Date(Date.now() - 14 * 86400000).toISOString();
  const isNewForMe = (r) => src === "direct" && r.notify_team && r.created_at > lastSeen && r.created_by !== currentProfile.id;
  const latestNote = new Map();
  notes.forEach((n) => { if (!latestNote.has(n.inquiry_id)) latestNote.set(n.inquiry_id, n); });
  const dups = duplicateMap(everyone, (a, b) => (sibMap.get(a) || []).some((x) => x.sibling_id === b)); // duplicates are checked across both pages (light rows: name, email, phone)
  if (src === "direct" && !seen.missing) { markInquiriesSeen(currentProfile.id).catch(() => {}); inqAlert = { count: 0, checked: true }; paintInquiryBadge(); }

  function draw() {
    store.set(src === "website" ? "gtap-l3" : src === "referral" ? "gtap-ref" : "gtap-inq", { ...st, sel: undefined, shown: undefined });
    const q = st.q.trim().toLowerCase();
    const open = all.filter((r) => r.status !== "Moved"), moved = all.filter((r) => r.status === "Moved");
    let base = st.view === "moved" ? moved : st.view === "all" ? all : open;
    if (st.show === "vip") base = base.filter((r) => r.vip);
    if (st.show === "dnc") base = base.filter((r) => r.vip && r.do_not_contact);
    if (st.show === "lfa") base = base.filter((r) => r.lfa_owner);
    if (st.show === "me") base = base.filter((r) => r.me_list);
    if (st.show === "agl") base = base.filter((r) => r.ag_list);
    if (st.show === "mg") base = base.filter((r) => mgOf(r) || linksOf(r));
    if (st.show === "inv") base = base.filter(invSent);
    if (st.show === "notinv") base = base.filter((r) => !invSent(r));
    if (st.show === "l3") base = base.filter(isL3);
    if (st.show === "notl3") base = base.filter((r) => !isL3(r));
    if (st.show === "dups") base = base.filter((r) => dups.has(r.id));
    if (st.show === "ref") base = base.filter((r) => r.was_referral);
    const sortVal = (r) => ({
      received_on: r.received_on || "", name: (r.name || "").toLowerCase(), method: r.method || "",
      location: [r.state, r.city].filter(Boolean).join(" ").toLowerCase() || "~", closest_dealer: (r.closest_dealer || "~").toLowerCase(), status: r.status || "",
      vip: st.dir === "asc" ? (r.vip ? (r.ag_approved ? "0" : "1") : "2") : (r.vip ? (r.ag_approved ? "2" : "1") : "0"),
    }[st.sort] ?? "");
    const fullList = base.filter((r) => !q || [r.name, r.email, r.phone, fmtPhone(r.phone), r.city, r.state, r.zip, r.closest_dealer, latestNote.get(r.id)?.body, r.referred_by, r.handler, r.preferred_name, r.internal_status, r.record_owner_notes].some((f) => (f || "").toLowerCase().includes(q)))
      .sort((a, b) => { const x = sortVal(a), y = sortVal(b); const c = x < y ? -1 : x > y ? 1 : (a.name || "").localeCompare(b.name || ""); return st.dir === "asc" ? c : -c; });
    const shown = st.shown || PAGE_ROWS, list = fullList.slice(0, shown);
    const th = (label, key) => { const on = st.sort === key; return `<th data-sort="${key}">${label}<span class="sort-ic ${on ? "on" : ""}">${on ? (st.dir === "asc" ? "▲" : "▼") : "▼"}</span></th>`; };
    const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    const tab = (k, label, n) => `<button class="kpi ${st.view === k ? "active" : ""}" data-view="${k}"><span class="kpi-num">${n}</span><span class="kpi-label">${label}</span></button>`;
    const newCount = all.filter(isNewForMe).length;
    const canBulk = src !== "website" && st.view !== "moved";
    main.innerHTML = `
      <div class="page-header">
        <div><h1>${S.title}</h1><p class="muted">${S.sub}</p></div>
        <div class="page-actions">
          <button class="btn" id="inq-export">${I.excel}Export Excel</button>
          ${src !== "direct" && canUndoImport(lastImp) ? `<button class="btn" id="l3-undo" title="Remove everything the most recent import added">${I.undo}Undo last import</button>` : ""}
          ${openHandoff ? `<a href="#/level3/import/pending" class="btn" title="${escapeHtml(handoffLabel(openHandoff))}: reopen its review and merges">${I.merge}Review Sales Dashboard list</a>` : ""}
          ${src === "website" ? `<a href="#/level3/new" class="btn">${I.plus}Add one</a><a href="#/level3/import" class="btn btn-primary">${I.upload}Import Excel</a>` : src === "referral" ? `<a href="#/referrals/new" class="btn">${I.plus}New Referral</a><a href="#/referrals/import" class="btn btn-primary">${I.upload}Import Excel</a>` : `<a href="#/inquiries/new" class="btn btn-primary">${I.plus}New Inquiry</a>`}
        </div>
      </div>
      ${newCount ? `<div class="banner inq-new-banner">${I.warn}<span><b>${newCount} new ${newCount === 1 ? "inquiry was" : "inquiries were"} added</b> since your last visit. They're marked <span class="pill inq-new">New</span> below.</span></div>` : ""}
      <div class="kpi-strip inq-kpis">
        ${tab("open", "Open", open.length)}
        ${tab("moved", "Moved to profiles", moved.length)}
        ${tab("all", src === "website" ? "All Level 3" : src === "referral" ? "All referrals" : "All inquiries", all.length)}
        <div class="kpi static"><span class="kpi-num">${all.filter((r) => (r.received_on || "") >= since).length}</span><span class="kpi-label">Last 30 days</span></div>
      </div>
      <div class="filters">
        <label class="search-box">${I.search}<input id="inq-q" placeholder="Search name, email, phone, city, dealer, handler, notes…" value="${escapeHtml(st.q)}"></label>
        <select id="inq-show" class="inq-show">
          <option value="">All guests</option>
          <option value="vip" ${st.show === "vip" ? "selected" : ""}>VIP only (${all.filter((r) => r.vip).length})</option>
          <option value="dnc" ${st.show === "dnc" ? "selected" : ""}>Do Not Contact (${all.filter((r) => r.vip && r.do_not_contact).length})</option>
          <option value="lfa" ${st.show === "lfa" ? "selected" : ""}>LFA Owner (${all.filter((r) => r.lfa_owner).length})</option>
          <option value="me" ${st.show === "me" ? "selected" : ""}>ME List (${all.filter((r) => r.me_list).length})</option>
          <option value="agl" ${st.show === "agl" ? "selected" : ""}>AG List (${all.filter((r) => r.ag_list).length})</option>
          <option value="l3" ${st.show === "l3" ? "selected" : ""}>GIH Level 3, ready (${all.filter(isL3).length})</option>
          <option value="notl3" ${st.show === "notl3" ? "selected" : ""}>Not yet Level 3 (${all.filter((r) => !isL3(r)).length})</option>
          <option value="mg" ${st.show === "mg" ? "selected" : ""}>On a Meister's guest list (${all.filter((r) => mgOf(r) || linksOf(r)).length})</option>
          <option value="inv" ${st.show === "inv" ? "selected" : ""}>Invite email sent (${all.filter(invSent).length})</option>
          <option value="notinv" ${st.show === "notinv" ? "selected" : ""}>Invite email not sent (${all.filter((r) => !invSent(r)).length})</option>
          <option value="dups" ${st.show === "dups" ? "selected" : ""}>Possible duplicates (${dups.size})</option>
          ${src === "direct" ? `<option value="ref" ${st.show === "ref" ? "selected" : ""}>Came from Referrals (${all.filter((r) => r.was_referral).length})</option>` : ""}
        </select>
      </div>
      ${canBulk ? `<div class="inq-bulk ${st.sel.size ? "on" : ""}" id="inq-bulk">${st.sel.size
        ? `<b>${st.sel.size} selected</b><button class="btn btn-primary btn-sm" id="inq-bulk-move" type="button">${I.undo}Move to ${src === "referral" ? "Inquiries" : "Referrals"}</button><button class="btn btn-ghost btn-sm" id="inq-bulk-clear" type="button">Clear</button>`
        : `<span class="muted">${src === "referral" ? "Tick referrals who have engaged with us to move them to Inquiries." : "Tick guests who aren't actively engaged with us to move them to Referrals."}</span>`}</div>` : ""}
      <div class="table-wrap">
        ${list.length ? `<table class="crm-table inq-table">
          <thead><tr>${canBulk ? `<th class="inq-selcol"><input type="checkbox" id="inq-selall" title="Select all open rows shown" ${list.some((r) => r.status !== "Moved") && list.filter((r) => r.status !== "Moved").every((r) => st.sel.has(r.id)) ? "checked" : ""}></th>` : ""}${th("Received", "received_on")}${th("Guest", "name")}${th("Reached out by", "method")}${th("Location", "location")}${th("Closest dealer", "closest_dealer")}${th("VIP", "vip")}${th("Status", "status")}</tr></thead>
          <tbody>${list.map((r) => {
            const dup = dups.get(r.id);
            return `
            <tr class="clickable-row ${r.status === "Moved" ? "inq-moved" : ""} ${r.vip ? "inq-is-vip" : ""} ${isL3(r) ? "inq-l3" : ""}" data-id="${r.id}">
              ${canBulk ? `<td class="inq-selcol">${r.status === "Moved" ? "" : `<input type="checkbox" data-sel="${r.id}" ${st.sel.has(r.id) ? "checked" : ""}>`}</td>` : ""}
              <td style="white-space:nowrap">${r.received_on ? fmtDate(r.received_on) : ""}${isNewForMe(r) ? `<div><span class="pill inq-new">New</span></div>` : ""}</td>
              <td><div class="cell-name">${escapeHtml(r.name)}${gihText(r.gih_levels) ? ` <span class="pill inq-gih ${isL3(r) ? "l3" : ""}" ${isL3(r) ? `title="Reached GIH Level 3: ready for next steps"` : ""}>${isL3(r) ? I.check : ""}${gihText(r.gih_levels)}</span>` : ""}${ownInvite(r, linksOf(r)) && (r.invite_sent_at || !linksOf(r)) ? "" : inviteTag(linksOf(r), r)}</div>
                <div class="cell-sub muted">${escapeHtml([r.email, fmtPhone(r.phone)].filter(Boolean).join(" · "))}</div>
                ${ownInvite(r, linksOf(r)) ? `<div>${inviteBox(r, "sm")}</div>` : ""}
                ${r.l3_moved_at ? `<div class="inq-auto" title="This referral showed up in a Level 3 upload, so it moved here from Referrals automatically">${I.check}Reached Level 3: moved from Referrals · ${fmtDate(r.l3_moved_at)}</div>` : ""}
                ${r.gih3_added_at ? `<div class="inq-auto" title="This guest showed up in the website Level 3 export, so GIH Level 3 was added automatically">${I.check}GIH 3 added by Level 3 import · ${fmtDate(r.gih3_added_at)}</div>` : ""}
                ${sibLine(r)}${dup?.size ? `<div class="inq-dup" title="Another inquiry has the same ${[...dup].join(", ")}">${I.warn}Possible duplicate (same ${[...dup].join(", ")})</div>` : ""}${mergedLine(linksOf(r)) || meisterGuestLine(mgOf(r), true)}</td>
              <td><span class="pill pill-method m-${(r.method || "Other").toLowerCase()}">${escapeHtml(r.method || "Other")}</span>${r.method === "Referral" && r.referred_by ? `<div class="cell-sub muted">from ${escapeHtml(r.referred_by)}</div>` : ""}</td>
              <td>${escapeHtml(inqLocation(r))}</td>
              <td>${escapeHtml(r.closest_dealer || "")}${r.closest_dealer_miles != null && r.closest_dealer ? `<div class="cell-sub muted">${r.closest_dealer_miles < 1 ? "under 1 mi" : `about ${Math.round(r.closest_dealer_miles)} mi`}</div>` : ""}</td>
              <td class="inq-vip-cell">${r.vip || tagBadges(r) ? `<div class="inq-badges">${vipBadges(r)}${tagBadges(r)}</div>${r.vip && r.handler ? `<div class="cell-sub muted">Handler: ${escapeHtml(r.handler)}</div>` : ""}` : `<span class="muted">—</span>`}</td>
              <td>${r.status === "Moved" ? (r.moved_via === "guest" ? `<span class="pill pill-complete" title="Their applicant profile is linked to ${escapeHtml(r.moved_by_name || "a Meister")}'s guest${r.moved_at ? ` (${fmtDate(r.moved_at)})` : ""}">${I.check}Profile linked</span><div class="cell-sub muted">via ${escapeHtml(r.moved_by_name || "Meister")}'s guest</div>` : `<span class="pill pill-complete" title="Moved to profiles ${r.moved_at ? fmtDate(r.moved_at) : ""}">${I.check}Profile started</span>`) : `<span class="pill pill-draft">Open</span>`}</td>
            </tr>`; }).join("")}</tbody></table>
          ${fullList.length > list.length ? `<div class="inq-more"><span class="muted">Showing ${list.length.toLocaleString()} of ${fullList.length.toLocaleString()}</span><button class="btn" id="inq-more">Show ${Math.min(PAGE_ROWS, fullList.length - list.length)} more</button><button class="btn" id="inq-all">Show all</button></div>` : fullList.length > PAGE_ROWS ? `<div class="inq-more"><span class="muted">Showing all ${fullList.length.toLocaleString()}</span></div>` : ""}`
          : `<div class="empty-state">${all.length ? (q || st.show ? `No ${S.noun.toLowerCase()} match these filters.` : st.view === "moved" ? `No ${S.noun.toLowerCase()} have been moved to profiles yet.` : `No open ${S.noun.toLowerCase()}.`) : src === "website" ? "Nothing imported yet. Use <b>Import Excel</b> with the daily website export." : src === "referral" ? "No referrals yet. Add one with <b>New Referral</b>, bring in a list with <b>Import Excel</b>, or move guests here from <b>Inquiries</b>." : "No inquiries yet. Add one with <b>New Inquiry</b> when a guest reaches out on their own."}</div>`}
      </div>`;
    const qi = main.querySelector("#inq-q");
    qi.addEventListener("input", () => { st.q = qi.value; st.shown = 0; afterTyping(() => { if (!qi.isConnected) return; const pos = qi.selectionStart; draw(); const n = main.querySelector("#inq-q"); n.value = st.q; n.focus(); n.setSelectionRange(pos, pos); }); });
    main.querySelector("#inq-show").addEventListener("change", (e) => { st.show = e.target.value; st.shown = 0; draw(); });
    main.querySelector("#inq-more")?.addEventListener("click", () => { st.shown = (st.shown || PAGE_ROWS) + PAGE_ROWS; draw(); });
    main.querySelector("#inq-all")?.addEventListener("click", () => { st.shown = 1e9; draw(); });
    main.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => { st.view = b.dataset.view; st.shown = 0; draw(); }));
    main.querySelectorAll("th[data-sort]").forEach((t) => t.addEventListener("click", () => {
      const k = t.dataset.sort;
      if (st.sort === k) st.dir = st.dir === "asc" ? "desc" : "asc";
      else { st.sort = k; st.dir = k === "received_on" ? "desc" : "asc"; }
      draw();
    }));
    main.querySelectorAll(".clickable-row").forEach((tr) => tr.addEventListener("click", (e) => { if (e.target.closest("[data-invite], .inq-selcol")) return; navigate(`${S.base}/${tr.dataset.id}`); }));
    main.querySelectorAll("[data-sel]").forEach((b) => b.addEventListener("change", () => { if (b.checked) st.sel.add(b.dataset.sel); else st.sel.delete(b.dataset.sel); draw(); }));
    main.querySelector("#inq-selall")?.addEventListener("change", (e) => { list.filter((r) => r.status !== "Moved").forEach((r) => (e.target.checked ? st.sel.add(r.id) : st.sel.delete(r.id))); draw(); });
    main.querySelector("#inq-bulk-clear")?.addEventListener("click", () => { st.sel.clear(); draw(); });
    main.querySelector("#inq-bulk-move")?.addEventListener("click", async (e) => {
      const ids = all.filter((r) => st.sel.has(r.id) && r.status !== "Moved").map((r) => r.id);
      if (!ids.length) return;
      const to = src === "referral" ? "direct" : "referral";
      if (!confirm(`Move ${ids.length} ${ids.length === 1 ? "guest" : "guests"} to ${SRC[to].title}?${to === "direct" ? " They keep a Referral tag so you can still tell they came from Referrals." : " Notes, files and tags move with them."}`)) return;
      e.target.disabled = true;
      try {
        const n = await moveInquiriesTo(ids, to, currentProfile);
        all = all.filter((r) => !ids.includes(r.id)); st.sel.clear();
        toast(`${n} moved to ${SRC[to].title}`); draw();
      } catch (err) { alert("Couldn't move them: " + referralErr(err)); e.target.disabled = false; }
    });
    main.querySelectorAll("[data-invite]").forEach((lbl) => {
      lbl.addEventListener("click", (e) => e.stopPropagation());
      const box = lbl.querySelector("input");
      box.addEventListener("change", async () => {
        const r = all.find((x) => x.id === lbl.dataset.invite);
        if (r && (await toggleInquiryInvite(r, box))) draw();
      });
    });
    main.querySelector("#inq-export").addEventListener("click", () => exportInquiries(all, notes, S.title, linkMap));
    main.querySelector("#l3-undo")?.addEventListener("click", async (e) => {
      e.target.disabled = true;
      try { if (await (src === "referral" ? undoReferralImportFlow(lastImp, notes) : undoImportFlow(lastImp, notes))) return render(); } catch (err) { alert("Couldn't undo: " + err.message); }
      e.target.disabled = false;
    });
  }
  draw();
}

function exportInquiries(rows, notes = [], title = "Inquiries", linkMap = new Map()) {
  if (!window.XLSX) return alert("Excel library didn't load. Check your connection and try again.");
  const byInq = new Map();
  notes.slice().reverse().forEach((n) => { if (!byInq.has(n.inquiry_id)) byInq.set(n.inquiry_id, []); byInq.get(n.inquiry_id).push(`${fmtDate(n.created_at)} ${n.author_name || ""}: ${n.body}`); });
  const data = rows.map((r) => ({
    Received: r.received_on || "", Name: r.name, "Preferred Name": r.preferred_name || "", "GIH Level": (r.gih_levels || []).slice().sort().join(", "), "Purchase Timeframe": r.purchase_timeframe || "", "Existing Toyota/Lexus Customer": r.existing_customer ? "Yes" : "", VIP: r.vip ? "Yes" : "", "AG Approved": r.vip && r.ag_approved ? "Yes" : "", "Do Not Contact": r.vip && r.do_not_contact ? "Yes" : "", "LFA Owner": r.lfa_owner ? "Yes" : "", "ME List": r.me_list ? "Yes" : "", "AG List": r.ag_list ? "Yes" : "", Handler: r.vip ? r.handler || "" : "",
    "Internal Status": r.vip ? r.internal_status || "" : "", "Contact Method": r.vip ? r.contact_method || "" : "", "Customer Response": r.vip ? r.customer_response || "" : "", "Record Owner Notes": r.vip ? r.record_owner_notes || "" : "",
    Email: r.email || "", Phone: fmtPhone(r.phone), "Reached Out By": r.method || "", "Preferred Contact": r.preferred_contact || "", "Referred By": r.referred_by || "",
    ZIP: r.zip || "", City: r.city || "", State: r.state || "", "Closest Dealer": r.closest_dealer || "", "Miles (approx)": r.closest_dealer_miles ?? "",
    Notes: (byInq.get(r.id) || (r.notes ? [r.notes] : [])).join("\n"), Status: r.status === "Moved" ? (r.moved_via === "guest" ? `Profile linked via ${r.moved_by_name || "Meister"}'s guest` : "Moved to profiles") : "Open", "Moved On": r.moved_at ? fmtDate(r.moved_at) : "", "Added By": r.created_by_name || "",
    "Merged With Meister Guest": (linkMap.get(r.id) || []).some((l) => l.how === "merged") ? "Yes" : "",
    "Invite Email Sent": (() => { const l = (linkMap.get(r.id) || []).concat(r.invite_sent_at ? [r] : []).filter((x) => x.invite_sent_at).sort((a, b) => String(a.invite_sent_at).localeCompare(String(b.invite_sent_at)))[0]; return l ? fmtWhen(l.invite_sent_at) : ""; })(),
    "Invite Sent By": (() => { const l = (linkMap.get(r.id) || []).concat(r.invite_sent_at ? [r] : []).filter((x) => x.invite_sent_at).sort((a, b) => String(a.invite_sent_at).localeCompare(String(b.invite_sent_at)))[0]; return l?.invite_sent_by_name || ""; })(),
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Inquiries");
  XLSX.writeFile(wb, `GR GT ${title} ${todayISO()}.xlsx`);
  logExport(`Excel: ${title}`, data.length);
}

const FILE_ACCEPT = ".pdf,.eml,.msg,.txt,.doc,.docx,.xls,.xlsx,.csv,image/*,application/pdf";
const MAX_FILE = 25 * 1024 * 1024;
const fmtSize = (b) => (b == null ? "" : b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);
const fileIcon = (f) => (/^image\//.test(f.content_type || "") ? I.image : I.doc);
const fmtWhen = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

async function renderInquiryForm(route, seq) {
  const isNew = !route.id;
  const src = route.src || "direct", S = SRC[src];
  const main = shell(S.nav, `<div class="loading">Loading…</div>`);
  let rec = null, others = [], profiles = [], notes = [], files = [];
  try {
    [rec, others, profiles, notes, files] = await Promise.all([
      isNew ? null : getInquiry(route.id), listInquiryKeys().catch(() => []), listApplicants().catch(() => []),
      isNew ? [] : listInquiryNotes(route.id), isNew ? [] : listInquiryFiles(route.id),
    ]);
  } catch (e) { main.innerHTML = `<div class="banner error">${escapeHtml(e.message)}</div>`; return; }
  others = others.filter((o) => o.id !== route.id);
  if (seq !== renderSeq) return;
  if (rec && srcOf(rec) !== src) return navigate(`${SRC[srcOf(rec)].base}/${rec.id}`); // e.g. a notification link to the other page
  if (rec) markInquiryNotificationsRead(currentProfile.id, rec.id).then(refreshBell).catch(() => {}); // opening it counts as seeing the alert
  const v = rec || (src === "website" ? { method: "Website", received_on: todayISO(), gih_levels: [3], source: "website" } : { method: src === "referral" ? "Referral" : "Phone", received_on: todayISO() });
  const moved = rec && rec.status === "Moved";
  const val = (k) => escapeHtml(v[k] ?? "");
  let queued = []; // files picked on a new inquiry, uploaded right after it saves
  const tgl = (id, on, label, sub, extra = "") => `<label class="toggle-card ${on ? "on" : ""} ${extra}" data-tgl="${id}"><input type="checkbox" id="${id}" ${on ? "checked" : ""}><span class="tc-box">${I.check}</span><span><div class="tc-label">${label}</div><div class="tc-sub">${sub}</div></span></label>`;

  main.innerHTML = `
    <a href="${S.base}" class="back-link">${I.back}${S.title}</a>
    <div class="page-header">
      <div><h1>${isNew ? (src === "website" ? "New Level 3 entry" : src === "referral" ? "New Referral" : "New Inquiry") : escapeHtml(rec.name)}${rec?.vip ? ` <span class="pill pill-vip inq-vip">${I.star}VIP</span>` : ""}</h1><p class="muted">${isNew ? (src === "website" ? "A website request to speak with us (GIH Level 3)" : src === "referral" ? "A guest the client referred to us who hasn't engaged with us yet" : "A guest who reached out to us directly") : `${src === "website" ? "Level 3 Data · " : src === "referral" ? "Referral · " : rec.l3_moved_at ? `Moved here from Referrals when they reached Level 3, ${escapeHtml(fmtWhen(rec.l3_moved_at))} · ` : rec.was_referral ? "Moved here from Referrals · " : ""}Added ${fmtDate(rec.created_at)}${rec.created_by_name ? ` by ${escapeHtml(rec.created_by_name)}` : ""}`}</p></div>
      <div class="page-actions">
        ${!isNew && !moved && src === "referral" ? `<button class="btn" id="ref-to-inq" type="button" title="They've engaged with us: move them to Inquiries. They keep a Referral tag.">${I.undo}Move to Inquiries</button>` : ""}
        ${!isNew && !moved && src === "direct" ? `<button class="btn" id="inq-to-ref" type="button" title="Not actively engaged with us: move them to Referrals">${I.undo}Move to Referrals</button>` : ""}
        ${!isNew && !moved ? `<button class="btn btn-primary" id="inq-move" type="button">${I.doc}Start a profile</button>` : ""}
        ${!isNew && currentProfile?.is_admin ? `<button class="btn btn-danger" id="inq-delete" type="button">${I.trash}Delete</button>` : ""}
      </div>
    </div>
    ${rec?.gih3_added_at ? `<div class="banner inq-auto-banner">${I.check}<span><b>GIH Level 3 added automatically</b> ${fmtDate(rec.gih3_added_at)}: this guest also came in through the website Level 3 export.</span></div>` : ""}
    ${rec?.vip && rec?.do_not_contact ? `<div class="banner inq-dnc-banner">${I.ban}<span><b>Do Not Contact.</b> High profile VIP: keep tracking and build the profile, but don't reach out.</span></div>` : ""}
    ${moved && rec.moved_via === "guest" ? `<div class="banner inq-moved-banner">${I.check}<span><b>Profile linked</b> ${rec.moved_at ? fmtDate(rec.moved_at) : ""}: their applicant profile is linked to ${escapeHtml(rec.moved_by_name || "a Meister")}'s guest, so this entry moved off the open list. It stays here for the record. It goes back to open on its own if that profile is unlinked from the guest.</span><span class="inq-moved-actions">${rec.applicant_id ? `<a class="btn btn-sm" href="#/p/${rec.applicant_id}">Open profile</a>` : ""}</span></div>`
      : moved ? `<div class="banner inq-moved-banner">${I.check}<span><b>Profile started</b> ${rec.moved_at ? fmtDate(rec.moved_at) : ""}${rec.moved_by_name ? ` by ${escapeHtml(rec.moved_by_name)}` : ""}. This inquiry stays here for the record.</span><span class="inq-moved-actions">${rec.applicant_id ? `<a class="btn btn-sm" href="#/p/${rec.applicant_id}">Open profile</a>` : ""}<button type="button" class="btn btn-sm" id="inq-unmove" title="Started on the wrong guest? Put this inquiry back on the open list">${I.undo}Undo</button></span></div>` : ""}
    ${rec ? `<div id="inq-glinks"></div>` : ""}
    <form id="inq-form" class="form-section inq-form" autocomplete="off">
      <div class="sec-kicker inq-kicker inq-kicker-first">Contact</div>
      <div class="form-grid">
        <div class="form-field"><label>Name</label><input type="text" id="i-name" required maxlength="120" value="${val("name")}" placeholder="First and last name"></div>
        <div class="form-field"><label>Preferred name <span class="hint">(if different from their first name)</span></label><input type="text" id="i-pref" maxlength="80" value="${val("preferred_name")}"></div>
        <div class="form-field"><label>Received</label><input id="i-received" type="date" value="${val("received_on")}" max="${todayISO()}"></div>
        <div class="form-field"><label>Email</label><input id="i-email" type="email" maxlength="160" value="${val("email")}"></div>
        <div class="form-field"><label>Phone</label><input id="i-phone" type="tel" maxlength="40" value="${escapeHtml(fmtPhone(v.phone))}" placeholder="(555) 555-5555"></div>
        <div class="form-field"><label>How they reached out</label><select id="i-method">${INQ_METHODS.map((m) => `<option ${v.method === m ? "selected" : ""}>${m}</option>`).join("")}</select></div>
        <div class="form-field"><label>Preferred contact method</label><select id="i-pcontact"><option value=""></option>${["Phone", "Text", "Email"].map((m) => `<option ${v.preferred_contact === m ? "selected" : ""}>${m}</option>`).join("")}</select></div>
        <div class="form-field" id="i-ref-wrap" ${v.method === "Referral" ? "" : "hidden"}><label>Referred by</label><input type="text" id="i-ref" maxlength="120" value="${val("referred_by")}" placeholder="Who sent them our way"></div>
      </div>
      <div id="i-match"></div>

      <div class="sec-kicker inq-kicker">Guest details</div>
      <div class="form-grid inq-details">
        <div class="form-field"><label>GIH Level <span class="hint">(pick any)</span></label>
          <details class="inq-multi" id="i-gih"><summary><span id="i-gih-sum">${gihText(v.gih_levels) || `<span class="muted">Select</span>`}</span></summary>
            <div class="inq-multi-pop">${[1, 2, 3].map((n) => `<label><input type="checkbox" value="${n}" ${(v.gih_levels || []).includes(n) ? "checked" : ""}><span class="tc-box">${I.check}</span>Level ${n}</label>`).join("")}</div>
          </details></div>
        <div class="form-field"><label>Purchase timeframe</label>${(() => {
          const tf = String(v.purchase_timeframe || ""), m = tf.match(/^(Q[1-4])?\s*(\d{4})?$/), und = tf === "Undecided" || tf === "ASAP";
          const q = und ? tf : m?.[1] || "", y = und ? "" : m?.[2] || "";
          const y0 = new Date().getFullYear(), years = [...new Set([...(y ? [Number(y)] : []), ...Array.from({ length: 2036 - y0 + 1 }, (_, i) => y0 + i)])].sort();
          return `<div class="inq-tf"><select id="i-tf-q"><option value="">Quarter</option>${["ASAP", "Undecided"].map((x) => `<option ${q === x ? "selected" : ""}>${x}</option>`).join("")}${["Q1", "Q2", "Q3", "Q4"].map((x) => `<option ${q === x ? "selected" : ""}>${x}</option>`).join("")}</select><select id="i-tf-y" ${und ? "disabled" : ""}><option value="">Year</option>${years.map((x) => `<option ${y === String(x) ? "selected" : ""}>${x}</option>`).join("")}</select></div>`;
        })()}</div>
        <div class="form-field"><label>Existing Toyota/Lexus customer</label>
          <label class="inq-check ${v.existing_customer ? "on" : ""}" data-tgl="i-existing"><input type="checkbox" id="i-existing" ${v.existing_customer ? "checked" : ""}><span class="tc-box">${I.check}</span><span>Yes, existing customer</span></label></div>
      </div>

      <div class="sec-kicker inq-kicker">VIP status and tags</div>
      <div class="inq-vip-panel ${v.vip ? "on" : ""}" id="i-vip-panel">
        ${tgl("i-vip", !!v.vip, "VIP guest", "Shows a gold VIP badge on the list and the map", "inq-vip-tgl")}
        <div class="inq-tags-row">
          <div class="form-field"><label>LFA</label>
            <label class="inq-check inq-check-lfa ${v.lfa_owner ? "on" : ""}" data-tgl="i-lfa"><input type="checkbox" id="i-lfa" ${v.lfa_owner ? "checked" : ""}><span class="tc-box">${I.check}</span><span>LFA Owner</span></label></div>
          <div class="form-field"><label>Lexus marketing</label>
            <label class="inq-check inq-check-me ${v.me_list ? "on" : ""}" data-tgl="i-me" title="On the ME List from Lexus marketing"><input type="checkbox" id="i-me" ${v.me_list ? "checked" : ""}><span class="tc-box">${I.check}</span><span>ME List</span></label></div>
          <div class="form-field"><label>HQ referral</label>
            <label class="inq-check inq-check-agl ${v.ag_list ? "on" : ""}" data-tgl="i-agl" title="Sent to us by AG (HQ referral). Not the same as AG Approved"><input type="checkbox" id="i-agl" ${v.ag_list ? "checked" : ""}><span class="tc-box">${I.check}</span><span>AG List</span></label></div>
        </div>
        <div id="i-vip-extra" class="inq-vip-extra" ${v.vip ? "" : "hidden"}>
          <div class="form-field"><label>AG approval</label>
            <label class="inq-check ${v.ag_approved ? "on" : ""}" data-tgl="i-ag"><input type="checkbox" id="i-ag" ${v.ag_approved ? "checked" : ""}><span class="tc-box">${I.check}</span><span>AG Approved</span></label>
          </div>
          <div class="form-field"><label>Outreach</label>
            <label class="inq-check inq-check-dnc ${v.do_not_contact ? "on" : ""}" data-tgl="i-dnc" title="High profile: track and build a profile, but don't reach out"><input type="checkbox" id="i-dnc" ${v.do_not_contact ? "checked" : ""}><span class="tc-box">${I.check}</span><span>Do Not Contact</span></label>
          </div>
          <div class="form-field"><label>Handler <span class="hint">(Toyota contact who named them a VIP)</span></label><input type="text" id="i-handler" maxlength="120" value="${val("handler")}" placeholder="Name"></div>
          <div class="inq-vip-more">
            <div class="form-field"><label>Internal status</label><input type="text" id="i-istatus" maxlength="120" value="${val("internal_status")}"></div>
            <div class="form-field"><label>Contact method</label><select id="i-cmethod"><option value=""></option>${["In Person", "Email", "Phone"].map((m) => `<option ${v.contact_method === m ? "selected" : ""}>${m}</option>`).join("")}</select></div>
            <div class="form-field"><label>Customer response</label><select id="i-response"><option value=""></option>${["Interested", "Not Interested", "No Response"].map((m) => `<option ${v.customer_response === m ? "selected" : ""}>${m}</option>`).join("")}</select></div>
            <div class="form-field inq-span"><label>Record owner notes <span class="hint">(internal notes from Toyota)</span></label><textarea id="i-ronotes" rows="3" maxlength="4000">${val("record_owner_notes")}</textarea></div>
          </div>
        </div>
      </div>

      <div class="sec-kicker inq-kicker">Location</div>
      <div class="form-grid inq-loc">
        <div class="form-field"><label>ZIP</label><input type="text" id="i-zip" inputmode="numeric" maxlength="10" value="${val("zip")}" placeholder="5 digit ZIP"></div>
        <div class="form-field"><label>City</label><input type="text" id="i-city" maxlength="80" value="${val("city")}"></div>
        <div class="form-field"><label>State</label><select id="i-state"><option value=""></option>${US_STATES.map((s) => `<option ${v.state === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
      </div>
      <div class="form-field">
        <label>Closest participating dealer <span class="hint">(suggested from the ZIP, straight line distance)</span></label>
        <input type="text" id="i-dealer" maxlength="120" value="${val("closest_dealer")}" placeholder="Enter a ZIP to see suggestions">
        <div id="i-dealer-sugg" class="dealer-sugg"></div>
      </div>

      ${isNew ? `
      <div class="sec-kicker inq-kicker">Notes and files</div>
      <div class="form-field"><label>Notes</label><textarea id="i-notes" rows="4" maxlength="4000" placeholder="What they asked about, timing, anything to follow up on. Becomes the first entry in the notes log."></textarea></div>
      <div class="form-field"><label>Attachments <span class="hint">(email threads, PDFs or images, up to 25 MB each)</span></label>
        <label class="file-drop"><input type="file" id="i-files" multiple accept="${FILE_ACCEPT}">${I.plus}<span>Choose files</span></label>
        <div id="i-queued" class="file-list"></div>
      </div>
      ${tgl("i-notify", true, "Notify the team", "Everyone sees this as a new inquiry the next time they log in", "inq-notify")}` : ""}

      <div class="inq-actions">
        <button type="submit" class="btn btn-primary">${I.save}${isNew ? "Save Inquiry" : "Save Changes"}</button>
        <a href="${S.base}" class="btn">Cancel</a>
      </div>
    </form>

    ${isNew ? "" : `
    <section class="form-section inq-form inq-log">
      <div class="sec-kicker">Notes</div>
      <div class="note-add">
        <textarea id="n-body" rows="3" maxlength="4000" placeholder="Add a note. It's saved with your name and the time."></textarea>
        <button type="button" class="btn btn-primary" id="n-add">${I.plus}Add note</button>
      </div>
      <div id="n-list" class="note-list"></div>
    </section>
    <section class="form-section inq-form inq-files">
      <div class="sec-kicker">Attachments</div>
      <label class="file-drop"><input type="file" id="f-pick" multiple accept="${FILE_ACCEPT}">${I.plus}<span>Add files</span><span class="muted">Email threads, PDFs or images, up to 25 MB each</span></label>
      <div id="f-list" class="file-list"></div>
    </section>`}`;

  const $ = (id) => main.querySelector("#" + id);
  let dealerMiles = rec?.closest_dealer_miles ?? null;
  main.querySelectorAll("[data-tgl]").forEach((lab) => lab.querySelector("input").addEventListener("change", (e) => {
    lab.classList.toggle("on", e.target.checked);
    if (lab.dataset.tgl === "i-vip") { $("i-vip-extra").hidden = !e.target.checked; $("i-vip-panel").classList.toggle("on", e.target.checked); }
  }));
  $("i-method").addEventListener("change", (e) => { $("i-ref-wrap").hidden = e.target.value !== "Referral"; });
  // purchase timeframe: ASAP or Undecided turns the year off; picking a quarter fills in this year if none is set
  $("i-tf-q").addEventListener("change", (e) => {
    const und = e.target.value === "Undecided" || e.target.value === "ASAP";
    $("i-tf-y").disabled = und;
    if (und) $("i-tf-y").value = "";
    else if (e.target.value && !$("i-tf-y").value) $("i-tf-y").value = String(new Date().getFullYear());
  });
  // GIH level dropdown: show the picks in the closed box, close when clicking elsewhere
  const gih = $("i-gih");
  gih.addEventListener("change", () => { $("i-gih-sum").innerHTML = gihText([...gih.querySelectorAll("input:checked")].map((c) => Number(c.value))) || `<span class="muted">Select</span>`; });
  document.addEventListener("click", (e) => { if (gih.open && !gih.contains(e.target)) gih.open = false; });
  $("i-phone").addEventListener("blur", () => { $("i-phone").value = fmtPhone($("i-phone").value); paintMatches(); });

  // Flag (never block) when this looks like someone already on file: same name, email or phone on another
  // inquiry, or same name on an applicant profile.
  function paintMatches() {
    const n = normName($("i-name").value), em = normEmail($("i-email").value), ph = normPhone($("i-phone").value);
    const rows = [], same = [];
    const myRoot = rec ? rec.merged_into || rec.id : null;
    for (const o of others) {
      const sameEmail = em && normEmail(o.email) === em;   // same email = same person, merged automatically
      const byHand = rec && (o.merged_into || o.id) === myRoot;   // merged with the Merge button
      if (sameEmail || byHand) {
        const child = o.merged_into === rec?.id ? o : rec?.merged_into === o.id ? rec : null;   // the one holding the link
        same.push(`<a href="${SRC[srcOf(o)].base}/${o.id}" target="_blank" rel="noopener">${escapeHtml(o.name)}</a> · ${SRC[srcOf(o)].title} ${o.received_on ? fmtDate(o.received_on) : ""}${o.email && !sameEmail ? " · " + escapeHtml(o.email) : ""}${o.phone ? " · " + escapeHtml(fmtPhone(o.phone)) : ""}${o.status === "Moved" ? ` · <b>moved to profiles</b>` : ""} <span class="muted">(${sameEmail ? "same email" : `merged${(child || o).merged_by_name ? ` by ${escapeHtml((child || o).merged_by_name)}` : ""}`})</span>${!sameEmail && child ? ` <button type="button" class="btn btn-sm" data-unmerge-inq="${child.id}">Unmerge</button>` : ""}`);
        continue;
      }
      const why = [n.length > 2 && normName(o.name) === n && "name", ph && normPhone(o.phone) === ph && "phone"].filter(Boolean);
      if (why.length) rows.push(`<a href="${SRC[srcOf(o)].base}/${o.id}" target="_blank" rel="noopener">${escapeHtml(o.name)}</a> · ${srcOf(o) === "direct" ? "inquiry" : SRC[srcOf(o)].title} ${o.received_on ? fmtDate(o.received_on) : ""}${o.email ? " · " + escapeHtml(o.email) : ""}${o.phone ? " · " + escapeHtml(fmtPhone(o.phone)) : ""} <span class="muted">(same ${why.join(" and ")})</span>${rec ? ` <button type="button" class="btn btn-sm inq-merge-btn" data-merge-inq="${o.id}" data-merge-name="${escapeHtml(o.name)}" data-merge-src="${srcOf(o)}">${I.merge}Merge</button>` : ""}`);
    }
    if (n.length > 2) for (const p of profiles) if (normName(p.name) === n && p.id !== rec?.applicant_id) rows.push(`<a href="#/p/${p.id}" target="_blank" rel="noopener">${escapeHtml(p.name)}</a> · applicant profile${p.preferred_dealer ? " · " + escapeHtml(p.preferred_dealer) : ""} <span class="muted">(same name)</span>`);
    if (n.length > 2 && guestHits.key === n) rows.push(...meisterGuestLine(guestHits.rows.filter((m) => !(m.guest_id && linkedGuestIds.has(m.guest_id)) && m.merged_inquiry_id !== rec?.id), false, rec?.id || null));
    $("i-match").innerHTML = (same.length ? `<div class="match-flag merged-flag">${I.merge}<div><b>${rec ? "Merged records" : "Will be merged automatically"} <span class="muted">(same person: they share the invite email, GIH Level 3, ZIP, phone and profile status)</span></b>${same.map((m) => `<div class="match-row">${m}</div>`).join("")}</div></div>` : "") + inquiryMatchHtml(rows, "Possible match already on file");
    if (n.length > 2 && guestHits.key !== n) lookupGuests(n, $("i-name").value);
  }
  // names on Meisters' Guests tabs are looked up on the server (a short pause after typing)
  let guestHits = { key: "", rows: [] }, guestTimer, linkedGuestIds = new Set();
  function lookupGuests(key, raw) {
    clearTimeout(guestTimer);
    guestTimer = setTimeout(async () => {
      const rows = await meisterGuestMatches([raw]).catch(() => []);
      if (normName($("i-name")?.value) !== key) return;
      guestHits = { key, rows };
      paintMatches();
    }, 300);
  }
  $("i-name").addEventListener("input", paintMatches);
  $("i-email").addEventListener("input", paintMatches);
  paintMatches();

  // Meister guests tied to this inquiry: merged ones and sure matches, plus the invite email tag
  async function paintGuestLinks() {
    const box = $("inq-glinks");
    if (!box || !rec) return;
    const links = await inquiryGuestLinks(rec.id).catch(() => []);
    if (!document.body.contains(box)) return;
    const own = ownInvite(rec, links);
    const ownHtml = own ? `<div class="inq-own-inv">${inviteBox(rec)}${links.length ? "" : `<span class="muted">Not on a Meister's guest list. If they're merged with a Meister guest later, this carries over.</span>`}</div>` : "";
    const wireOwn = () => {
      const ib = box.querySelector("[data-invite] input");
      ib?.addEventListener("change", async () => { if (await toggleInquiryInvite(rec, ib)) paintGuestLinks(); });
    };
    if (own && !links.length) { box.innerHTML = ownHtml; wireOwn(); return; }
    const why = { email: "same email", name_zip: "same name and ZIP" };
    const isMerged = (l) => l.how === "merged" || l.how === "email";
    linkedGuestIds = new Set(links.filter((l) => l.guest_id).map((l) => l.guest_id));
    paintMatches();
    box.innerHTML = ownHtml + (links.length ? `<div class="inq-glinks">${links.sort((a, b) => (isMerged(a) ? 0 : 1) - (isMerged(b) ? 0 : 1)).map((l) => {
      const crm = !!l.meister_id;
      const src2 = l.invite_sent_at ? l : rec.invite_sent_at ? rec : null;
      const inv = src2 ? `<span class="pill inq-inv">${I.mail}Invite email sent · ${fmtWhen(src2.invite_sent_at)}${src2.invite_sent_by_name ? ` by ${escapeHtml(src2.invite_sent_by_name)}` : ""}</span>` : `<span class="pill inq-inv-no">${I.mail}Invite email not sent yet</span>`;
      const who = crm ? `<b>${escapeHtml(l.guest_name)}</b> on ${escapeHtml(l.meister_name || "a Meister")}'s Guests tab${l.dealership ? ` · ${escapeHtml(l.dealership)}` : ""}${l.guest_status ? ` · <b>${escapeHtml(l.guest_status)}</b>` : ""}` : `a guest a Meister nominated`;
      const auto = l.how === "email" || l.same_email;
      return `<div class="inq-glink ${isMerged(l) ? "merged" : ""}">${isMerged(l) ? I.merge : I.users}<div class="inq-glink-body"><div>${isMerged(l) ? "Merged with " : "Also "}${who}${auto ? ` <span class="muted">(automatic, same email)</span>` : !isMerged(l) ? ` <span class="muted">(${why[l.how] || "match"})</span>` : ""}</div><div class="inq-glink-tags">${inv}</div></div>
        ${crm ? `<div class="inq-glink-act"><a class="btn btn-sm" href="../crm/#/meister/${l.meister_id}/guests/${l.guest_id}" target="_blank" rel="noopener">Open in CRM</a>${auto ? "" : l.how === "merged" ? `<button type="button" class="btn btn-sm" data-unmerge-guest="${l.guest_id}">Unmerge</button>` : `<button type="button" class="btn btn-sm btn-primary inq-merge-btn" data-merge-guest="${l.guest_id}" data-merge-name="${escapeHtml(l.guest_name)}">${I.merge}Merge</button>`}</div>` : ""}</div>`;
    }).join("")}</div>` : "");
    wireOwn();
  }
  paintGuestLinks();
  async function onMergeClick(e) {
    const qb = e.target.closest("[data-merge-inq]"), qu = e.target.closest("[data-unmerge-inq]");
    if (qb || qu) return onMergeInquiry(e, qb, qu);
    const mb = e.target.closest("[data-merge-guest]"), ub = e.target.closest("[data-unmerge-guest]");
    if (!mb && !ub) return;
    e.preventDefault();
    try {
      if (mb) {
        if (!confirm(`Merge ${mb.dataset.mergeName} (Meister guest) with this ${src === "website" ? "Level 3 entry" : "inquiry"}?\n\nThey'll be tracked as the same person on both pages. A blank email or ZIP on either side gets filled in${isL3(rec) ? ", and GIH Level 3 carries over to the guest" : ""}.`)) return;
        mb.disabled = true;
        await mergeGuestInquiry(mb.dataset.mergeGuest, rec.id);
        toast("Merged with the Meister guest");
      } else {
        if (!confirm("Unmerge this Meister guest? Both records stay; only the link is removed.")) return;
        ub.disabled = true;
        await mergeGuestInquiry(ub.dataset.unmergeGuest, null);
        toast("Unmerged");
      }
      guestHits = { key: "", rows: [] };
      paintMatches(); paintGuestLinks();
    } catch (err) { alert("Couldn't " + (mb ? "merge" : "unmerge") + ": " + err.message); if (mb) mb.disabled = false; if (ub) ub.disabled = false; }
  }
  // Merge with another Inquiries / Level 3 / Referrals entry flagged as a possible match (name or phone).
  // The direct inquiry stays the main record; both stay on their pages, marked Merged. The page reloads after.
  async function onMergeInquiry(e, qb, qu) {
    e.preventDefault();
    const here = src === "website" ? "Level 3 entry" : src === "referral" ? "referral" : "inquiry";
    const there = { direct: "inquiry", website: "Level 3 entry", referral: "referral" }[qb?.dataset.mergeSrc] || "entry";
    if (qb && !confirm(`Merge ${qb.dataset.mergeName} (${there}) with this ${here}?\n\nThey'll be tracked as the same person: both stay on their pages, marked Merged, and share GIH Level 3, the invite email, a blank ZIP, phone or email, and profile status. Unsaved changes on this page are discarded, so save first if you changed anything.`)) return;
    if (qu && !confirm("Unmerge these entries? Both stay; only the link is removed.")) return;
    (qb || qu).disabled = true;
    try {
      if (qb) { const r = await mergeInquiries(rec.id, qb.dataset.mergeInq); toast(r.email_filled ? "Merged (email filled in, so they now share it)" : "Merged"); }
      else { await unmergeInquiry(qu.dataset.unmergeInq); toast("Unmerged"); }
      dirty = false;
      render();
    } catch (err) { alert("Couldn't " + (qb ? "merge" : "unmerge") + ": " + err.message); (qb || qu).disabled = false; }
  }
  $("inq-glinks")?.addEventListener("click", onMergeClick);
  $("i-match")?.addEventListener("click", onMergeClick);
  $("i-dealer").addEventListener("input", () => { dealerMiles = null; });

  let zipSeq = 0;
  async function onZip(fill) {
    const my = ++zipSeq;
    const zip = $("i-zip").value.replace(/\D/g, "");
    const box = $("i-dealer-sugg");
    if (zip.length !== 5) { box.innerHTML = ""; return; }
    box.innerHTML = `<span class="muted">Finding the closest dealers…</span>`;
    try {
      const { lookupZip, closestDealers } = await import("./geo.js?v=202612281023");
      const here = await lookupZip(zip);
      if (my !== zipSeq) return;
      if (here && fill) {
        if (!$("i-city").value.trim()) $("i-city").value = here.city;
        if (!$("i-state").value) $("i-state").value = here.state;
      }
      const near = await closestDealers(zip, await dealerLocations(), 3);
      if (my !== zipSeq) return;
      if (!near.length) { box.innerHTML = `<span class="muted">${here ? "No participating dealers with a ZIP in the CRM yet." : "ZIP not recognized."}</span>`; return; }
      box.innerHTML = near.map((d, i) => `<button type="button" class="dealer-opt ${$("i-dealer").value.trim() === d.dealership ? "on" : ""}" data-name="${escapeHtml(d.dealership)}" data-mi="${d.miles}">${i === 0 ? `<span class="best">Closest</span>` : ""}<b>${escapeHtml(d.dealership)}</b><span class="muted">${escapeHtml([d.city, d.state].filter(Boolean).join(", "))} · ${d.miles < 1 ? "under 1 mi" : `about ${d.miles} mi`}</span></button>`).join("");
      box.querySelectorAll(".dealer-opt").forEach((b) => b.addEventListener("click", () => {
        $("i-dealer").value = b.dataset.name; dealerMiles = Number(b.dataset.mi);
        box.querySelectorAll(".dealer-opt").forEach((x) => x.classList.toggle("on", x === b));
      }));
      if (fill && !$("i-dealer").value.trim()) { $("i-dealer").value = near[0].dealership; dealerMiles = near[0].miles; box.querySelector(".dealer-opt").classList.add("on"); }
    } catch (e) {
      box.innerHTML = `<span class="muted">Couldn't look up that ZIP.</span>`;
    }
  }
  $("i-zip").addEventListener("input", () => onZip(true));
  if ((v.zip || "").replace(/\D/g, "").length === 5) onZip(false);

  const collect = () => {
    const vip = $("i-vip").checked;
    return {
      name: $("i-name").value.trim(),
      received_on: $("i-received").value || todayISO(),
      email: $("i-email").value.trim() || null,
      phone: fmtPhone($("i-phone").value) || null,
      method: $("i-method").value,
      referred_by: $("i-method").value === "Referral" ? $("i-ref").value.trim() || null : null,
      zip: $("i-zip").value.trim() || null,
      city: $("i-city").value.trim() || null,
      state: $("i-state").value || null,
      closest_dealer: $("i-dealer").value.trim() || null,
      closest_dealer_miles: $("i-dealer").value.trim() ? dealerMiles : null,
      vip,
      ag_approved: vip && $("i-ag").checked,
      do_not_contact: vip && $("i-dnc").checked,
      handler: vip ? $("i-handler").value.trim() || null : null,
      preferred_name: $("i-pref").value.trim() || null,
      preferred_contact: $("i-pcontact").value || null,
      gih_levels: [...main.querySelectorAll("#i-gih input:checked")].map((c) => Number(c.value)),
      purchase_timeframe: (() => { const q = $("i-tf-q").value, y = $("i-tf-y").value; return q === "Undecided" || q === "ASAP" ? q : [q, y].filter(Boolean).join(" ") || null; })(),
      existing_customer: $("i-existing").checked,
      // only sent once the columns exist (or a box is ticked), so saving still works before the INQUIRY TAGS SQL is run
      ...((rec && "lfa_owner" in rec) || $("i-lfa").checked || $("i-me").checked ? { lfa_owner: $("i-lfa").checked, me_list: $("i-me").checked } : {}),
      ...((rec && "ag_list" in rec) || $("i-agl").checked ? { ag_list: $("i-agl").checked } : {}), // needs the AG LIST SQL
      internal_status: vip ? $("i-istatus").value.trim() || null : null,
      contact_method: vip ? $("i-cmethod").value || null : null,
      customer_response: vip ? $("i-response").value || null : null,
      record_owner_notes: vip ? $("i-ronotes").value.trim() || null : null,
    };
  };

  // ---- attachments ----
  const tooBig = (list) => list.filter((f) => f.size > MAX_FILE);
  function paintQueued() {
    $("i-queued").innerHTML = queued.map((f, i) => `<div class="file-row"><span class="file-ic">${fileIcon({ content_type: f.type })}</span><span class="file-name">${escapeHtml(f.name)}</span><span class="muted">${fmtSize(f.size)}</span><button type="button" class="link-btn" data-unq="${i}">Remove</button></div>`).join("");
    $("i-queued").querySelectorAll("[data-unq]").forEach((b) => b.addEventListener("click", () => { queued.splice(+b.dataset.unq, 1); paintQueued(); }));
  }
  $("i-files")?.addEventListener("change", (e) => {
    const picked = [...e.target.files];
    const big = tooBig(picked);
    if (big.length) alert(`Over 25 MB, skipped: ${big.map((f) => f.name).join(", ")}`);
    queued.push(...picked.filter((f) => f.size <= MAX_FILE));
    e.target.value = "";
    paintQueued();
  });
  function paintFiles() {
    const box = $("f-list");
    if (!box) return;
    box.innerHTML = files.length ? files.map((f) => `<div class="file-row"><span class="file-ic">${fileIcon(f)}</span><span class="file-name"><button type="button" class="link-btn" data-open="${f.id}">${escapeHtml(f.file_name)}</button></span><span class="muted">${fmtSize(f.size_bytes)} · ${escapeHtml(f.uploaded_by_name || "")} · ${fmtDate(f.created_at)}</span><button type="button" class="btn btn-sm" data-dl="${f.id}">${I.download}Download</button>${f.uploaded_by === currentProfile.id || currentProfile.is_admin ? `<button type="button" class="link-btn danger" data-rm="${f.id}">Delete</button>` : ""}</div>`).join("") : `<div class="muted">No files yet.</div>`;
    const byId = (id) => files.find((x) => x.id === id);
    box.querySelectorAll("[data-dl]").forEach((b) => b.addEventListener("click", async () => { try {
      const f = byId(b.dataset.dl), link = document.createElement("a");
      link.href = await inquiryFileUrl(f, true); link.download = f.file_name; link.rel = "noopener";
      document.body.appendChild(link); link.click(); link.remove(); logExport("File: attachment on an inquiry", 1);
    } catch (err) { alert("Couldn't download: " + err.message); } }));
    box.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", async () => { const w = window.open("", "_blank"); try { w.location.href = await inquiryFileUrl(byId(b.dataset.open), false); } catch (err) { w?.close(); alert("Couldn't open: " + err.message); } }));
    box.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", async () => {
      const f = byId(b.dataset.rm);
      if (!confirm(`Delete ${f.file_name}?`)) return;
      try { await deleteInquiryFile(f); files = files.filter((x) => x.id !== f.id); paintFiles(); } catch (err) { alert("Couldn't delete: " + err.message); }
    }));
  }
  paintFiles();
  $("f-pick")?.addEventListener("change", async (e) => {
    const picked = [...e.target.files];
    e.target.value = "";
    const big = tooBig(picked);
    if (big.length) alert(`Over 25 MB, skipped: ${big.map((f) => f.name).join(", ")}`);
    const drop = $("f-pick").closest(".file-drop");
    drop.classList.add("busy");
    for (const file of picked.filter((f) => f.size <= MAX_FILE)) {
      try { files.unshift(await uploadInquiryFile(rec.id, file, currentProfile)); paintFiles(); } catch (err) { alert(`Couldn't upload ${file.name}: ${err.message}`); }
    }
    drop.classList.remove("busy");
  });

  // ---- notes log ----
  function paintNotes() {
    const box = $("n-list");
    if (!box) return;
    const legacy = !notes.length && rec?.notes ? [{ id: "", body: rec.notes, author_name: rec.created_by_name, created_at: rec.created_at, legacy: true }] : [];
    const list = notes.length ? notes : legacy;
    box.innerHTML = list.length ? list.map((n) => `<div class="note-item"><div class="note-head"><b>${escapeHtml(n.author_name || "Someone")}</b><span class="muted">${fmtWhen(n.created_at)}</span>${!n.legacy && (n.author_id === currentProfile.id || currentProfile.is_admin) ? `<button type="button" class="link-btn danger" data-nrm="${n.id}">Delete</button>` : ""}</div><div class="note-body">${escapeHtml(n.body)}</div></div>`).join("") : `<div class="muted">No notes yet.</div>`;
    box.querySelectorAll("[data-nrm]").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Delete this note?")) return;
      try { await deleteInquiryNote(b.dataset.nrm); notes = notes.filter((x) => x.id !== b.dataset.nrm); paintNotes(); } catch (err) { alert("Couldn't delete: " + err.message); }
    }));
  }
  paintNotes();
  $("n-add")?.addEventListener("click", async () => {
    const body = $("n-body").value.trim();
    if (!body) return $("n-body").focus();
    const btn = $("n-add"); btn.disabled = true;
    try { notes.unshift(await addInquiryNote(rec.id, body, currentProfile)); $("n-body").value = ""; paintNotes(); toast("Note added"); }
    catch (err) { alert("Couldn't add the note: " + err.message); }
    btn.disabled = false;
  });

  $("inq-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = collect();
    if (!f.name) return;
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      if (isNew) {
        const created = await createInquiry({ ...f, source: src, ...(src === "referral" ? { was_referral: true } : {}), notify_team: $("i-notify").checked }, currentProfile);
        const first = $("i-notes").value.trim();
        if (first) await addInquiryNote(created.id, first, currentProfile).catch((err) => alert("Saved, but the note didn't: " + err.message));
        for (const file of queued) await uploadInquiryFile(created.id, file, currentProfile).catch((err) => alert(`Saved, but ${file.name} didn't upload: ${err.message}`));
        toast(src === "website" ? "Saved to Level 3 Data" : src === "referral" ? "Referral saved" : "Inquiry saved");
      } else { await updateInquiry(rec.id, f, currentProfile); toast("Changes saved"); }
      navigate(S.base);
    } catch (err) { alert("Couldn't save: " + (src === "referral" ? referralErr(err) : err.message)); btn.disabled = false; }
  });

  // Referrals <-> Inquiries: saves any edits on the form, then moves the record (notes and files go with it)
  for (const [id, to] of [["ref-to-inq", "direct"], ["inq-to-ref", "referral"]]) $(id)?.addEventListener("click", async (e) => {
    const f = collect();
    if (!f.name) return alert("Add a name first.");
    if (!confirm(`Move ${f.name} to ${SRC[to].title}?${to === "direct" ? " They keep a Referral tag so you can still tell they came from Referrals." : ""}`)) return;
    e.currentTarget.disabled = true;
    try {
      await updateInquiry(rec.id, f, currentProfile);
      await moveInquiriesTo([rec.id], to, currentProfile);
      toast(`Moved to ${SRC[to].title}`);
      navigate(`${SRC[to].base}/${rec.id}`);
    } catch (err) { alert("Couldn't move: " + referralErr(err)); $(id).disabled = false; }
  });

  $("inq-move")?.addEventListener("click", async () => {
    const f = collect();
    if (!f.name) return alert("Add a name first.");
    if (!confirm(`Start an applicant profile for ${f.name}? The ${S.one} stays on this list, marked "Profile started".`)) return;
    const btn = $("inq-move");
    btn.disabled = true;
    try {
      // Profiles only keep name, city and state (no contact details). The notes log goes into Call Notes.
      const fromLine = `${f.vip && f.do_not_contact ? "DO NOT CONTACT (high profile VIP, track only). " : ""}From ${src === "referral" ? "a referral" : rec.was_referral ? "a referral (moved to Inquiries)" : "a direct inquiry"} received ${fmtDate(f.received_on)} by ${f.method.toLowerCase()}${f.referred_by ? ` (referred by ${f.referred_by})` : ""}${f.vip ? `. VIP${f.ag_approved ? ", AG Approved" : ""}${f.handler ? `, handler ${f.handler}` : ""}` : ""}.`;
      const log = (notes.length ? notes.slice().reverse() : rec.notes ? [{ body: rec.notes, author_name: rec.created_by_name, created_at: rec.created_at }] : [])
        .map((n) => `${fmtDate(n.created_at)} ${n.author_name || ""}: ${n.body}`);
      const applicant = await createApplicant({
        status: "Draft", vip: f.vip, ...(f.me_list ? { me_list: true, _fromInquiry: true } : {}), ...(f.ag_list ? { ag_list: true, _fromInquiry: true } : {}),
        name: f.name, city: f.city || "", state: f.state || "", preferred_dealer: f.closest_dealer || "",
        call_notes: [fromLine, ...log].filter(Boolean).join("\n\n"),
        interviewed_by: currentProfile.full_name, interview_date: todayISO(),
      }, currentProfile);
      await addChange(applicant.id, [{ field: "Profile", note: src === "referral" || rec.was_referral ? "created from a referral" : "created from a direct inquiry" }], currentProfile);
      await updateInquiry(rec.id, { ...f, status: "Moved", applicant_id: applicant.id, moved_at: new Date().toISOString(), moved_by_name: currentProfile.full_name }, currentProfile);
      toast("Profile started");
      navigate(`#/p/${applicant.id}`);
    } catch (err) { alert("Couldn't start the profile: " + err.message); btn.disabled = false; }
  });

  // Undo "Start a profile": the inquiry goes back to Open. Admins can also send the started profile to the Trash.
  $("inq-unmove")?.addEventListener("click", async () => {
    if (!confirm(`Put ${rec.name} back on the open ${S.title} list?`)) return;
    let trashIt = false;
    if (rec.applicant_id && currentProfile?.is_admin) trashIt = confirm(`Also move the profile that was started for ${rec.name} to the Trash?\n\nOK = move it to the Trash (you can restore it from Account → Trash)\nCancel = keep the profile`);
    const btn = $("inq-unmove"); btn.disabled = true;
    try {
      if (trashIt) await trashApplicant(rec.applicant_id);
      await updateInquiry(rec.id, { status: "Open", applicant_id: null, moved_at: null, moved_by_name: null }, currentProfile);
      toast(trashIt ? "Back on the open list. The profile is in the Trash." : rec.applicant_id && !currentProfile?.is_admin ? "Back on the open list. The started profile is still there; an admin can remove it." : "Back on the open list");
      navigate(`${S.base}/${rec.id}`); render();
    } catch (err) { alert("Couldn't undo: " + err.message); btn.disabled = false; }
  });

  $("inq-delete")?.addEventListener("click", async () => {
    if (!confirm(`Delete the ${S.one} for ${rec.name}? Its notes and files are deleted too. This can't be undone.${moved ? " The profile that was started stays." : ""}`)) return;
    try {
      for (const f of files) await deleteInquiryFile(f).catch(() => {});
      await deleteInquiry(rec.id); toast("Deleted"); navigate(S.base);
    } catch (err) { alert(err.message); }
  });
}

// ---------- Referrals: import a list from the client (Excel or CSV) ----------
// Same person = same email, or same name + ZIP, as anyone already in Guest Tracker (any page) or on a Meister's
// guest list: skipped, never added twice. Same name or phone only: you decide. Lists can come in again and again.
const REF_FIELDS = [
  ["name", "Name", /^(full\s*)?name$|^(guest|customer|contact|lead|referral)\s*name$/i],
  ["first", "First name", /first/i],
  ["last", "Last name", /last|surname/i],
  ["email", "Email", /e-?mail/i],
  ["phone", "Phone", /phone|mobile|cell|tel/i],
  ["zip", "ZIP", /zip|postal/i],
  ["city", "City", /^city$|town/i],
  ["state", "State", /^(state|st)$|province/i],
  ["ref", "Referred by", /referr|source|from|dealer/i],
  ["date", "Date", /date|submitted|created|received/i],
  ["notes", "Notes", /note|comment|remark/i],
];
async function undoReferralImportFlow(imp, notes = []) {
  const live = imp.rows.filter((r) => srcOf(r) === "referral" && r.status !== "Moved").length;
  const worked = imp.rows.filter((r) => srcOf(r) === "referral" && r.status !== "Moved" && notes.some((n) => n.inquiry_id === r.id && n.created_at > new Date(new Date(imp.at).getTime() + 60000).toISOString())).length;
  const when = new Date(imp.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const kept = imp.rows.length - live;
  if (!confirm(`Undo the import from ${when}${imp.file ? ` (${imp.file})` : ""}${imp.by ? ` by ${imp.by}` : ""}?\n\nThis removes the ${live} ${live === 1 ? "referral" : "referrals"} it added.`
    + (worked ? `\n\n${worked} of them ${worked === 1 ? "has" : "have"} notes added since, and ${worked === 1 ? "it" : "those"} will be removed too.` : "")
    + (kept ? `\n\n${kept} already moved to Inquiries or a profile will be kept.` : ""))) return false;
  const res = await undoReferralImport(imp.batch);
  toast(`Import undone: ${res.deleted} removed${res.kept ? `, ${res.kept} kept` : ""}`);
  return true;
}
async function renderReferralImport(seq) {
  shell("referrals", "");
  if (seq !== renderSeq) return;
  const main = document.getElementById("main");
  let sheet = null, headers = [], map = {}, fileName = "", plan = null, result = null, lastBatch = null;
  let agAll = false; // "everyone in this file is on the AG List" (an HQ list from AG)
  main.innerHTML = `
    <a href="#/referrals" class="back-link">${I.back}Referrals</a>
    <div class="page-header"><div><h1>Import referrals</h1><p class="muted">Drop in a list from the client (.xlsx or .csv). Anyone already in Guest Tracker or on a Meister's guest list is skipped, so the same list can come in again safely. Nothing is saved until you click Import.</p></div></div>
    <label class="l3-drop" id="l3-drop">${I.upload}<span><b>Choose the file</b> or drag it here</span><input type="file" id="l3-file" accept=".xlsx,.xls,.csv" hidden></label>
    <div id="l3-body"></div>`;
  const body = main.querySelector("#l3-body"), drop = main.querySelector("#l3-drop");
  const readFile = async (file) => {
    if (!window.XLSX) return alert("Excel library didn't load. Check your connection and try again.");
    fileName = file.name; result = null; lastBatch = null;
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "", raw: true, blankrows: false });
      const hi = Math.max(0, rows.findIndex((r) => r.filter((c) => typeof c === "string" && c.trim()).length >= 2));
      headers = (rows[hi] || []).map((h, i) => String(h || "").trim() || `Column ${i + 1}`);
      sheet = rows.slice(hi + 1).filter((r) => r.some((c) => String(c).trim()));
      map = {};
      REF_FIELDS.forEach(([k, , re]) => { const i = headers.findIndex((h, j) => re.test(h) && !Object.values(map).includes(j)); if (i >= 0) map[k] = i; });
      if (map.name != null) { delete map.first; delete map.last; }
      await analyze();
    } catch (e) { body.innerHTML = `<div class="banner error">Couldn't read that file: ${escapeHtml(e.message)}</div>`; }
  };
  main.querySelector("#l3-file").addEventListener("change", (e) => e.target.files[0] && readFile(e.target.files[0]));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) readFile(f); });

  async function analyze() {
    body.innerHTML = `<div class="loading">Checking ${sheet.length.toLocaleString()} rows against everything on file…</div>`;
    const cell = (r, k) => (map[k] != null ? String(r[map[k]] ?? "").trim() : "");
    const rows = sheet.map((r, i) => {
      const name = map.name != null ? tidyName(cell(r, "name")) : tidyName(`${cell(r, "first")} ${cell(r, "last")}`);
      return { line: i + 1, name, key: normName(name), email: normEmail(cell(r, "email")), phone: fmtPhone(cell(r, "phone")), zip: l3Zip(map.zip != null ? r[map.zip] : ""),
        city: cell(r, "city"), state: cell(r, "state").toUpperCase().slice(0, 30), ref: cell(r, "ref"), notes: cell(r, "notes"), received_on: l3Date(map.date != null ? r[map.date] : "") || todayISO() };
    });
    let cand;
    try { cand = await level3Candidates([...new Set(rows.map((r) => r.email).filter(Boolean))], [...new Set(rows.map((r) => r.name).filter(Boolean))], [...new Set(rows.map((r) => r.phone).filter(Boolean))]); }
    catch (e) { body.innerHTML = `<div class="banner error">${escapeHtml(e.message)}</div>`; return; }
    const inqDesc = (q) => `${SRC[srcOf(q)].title}: <a href="${SRC[srcOf(q)].base}/${q.id}" target="_blank" rel="noopener">${escapeHtml(q.name)}</a>${q.status === "Moved" ? " · moved to profiles" : ""}`;
    const guestDesc = (g) => `${g.meister_name ? `${escapeHtml(g.meister_name)}'s Guests tab` : "A Meister's Guests tab"}: ${escapeHtml(g.name)}${g.status ? ` · ${escapeHtml(g.status)}` : ""}`;
    const appDesc = (a) => `Applicant profile: <a href="#/p/${a.id}" target="_blank" rel="noopener">${escapeHtml(a.name)}</a>${a.city || a.state ? ` (${escapeHtml([a.city, a.state].filter(Boolean).join(", "))})` : ""}`;
    const strong = (x, r) => (r.email && normEmail(x.email) === r.email) || (r.zip && normName(x.name) === r.key && l3Zip(x.zip) === r.zip);
    const seenEmail = new Map(), seenStrong = new Map(), seenName = new Map();
    plan = { add: [], have: [], review: [], skip: [], bad: [] };
    for (const r of rows) {
      if (!r.name) { r.why = ["No name in this row"]; plan.bad.push(r); continue; }
      const sk = r.zip ? `${r.key}|${r.zip}` : "";
      if ((r.email && seenEmail.has(r.email)) || (sk && seenStrong.has(sk))) { r.why = [`Same person as row ${seenEmail.get(r.email) || seenStrong.get(sk)} in this file`]; plan.skip.push(r); continue; }
      if (r.email) seenEmail.set(r.email, r.line);
      if (sk) seenStrong.set(sk, r.line);
      const sInq = cand.inquiries.filter((q) => strong(q, r)), sGuest = cand.guests.filter((g) => strong(g, r));
      if (sInq.length || sGuest.length) {
        r.why = [...sInq.map((q) => `${normEmail(q.email) === r.email ? "Same email" : "Same name and ZIP"} · ${inqDesc(q)}`), ...sGuest.map((g) => `${normEmail(g.email) === r.email ? "Same email" : "Same name and ZIP"} · ${guestDesc(g)}`)];
        r.hitIds = sInq.map((q) => q.id); // sure matches already in Guest Tracker (tagged too when the file is an AG List)
        plan.have.push(r); continue;
      }
      const ph = normPhone(r.phone);
      const nInq = cand.inquiries.filter((q) => normName(q.name) === r.key), nGuest = cand.guests.filter((g) => normName(g.name) === r.key);
      const nApp = cand.applicants.filter((a) => normName(a.name) === r.key);
      const pInq = ph ? cand.inquiries.filter((q) => normPhone(q.phone) === ph && !nInq.includes(q)) : [];
      const why = [...nInq.map((q) => `Same name · ${inqDesc(q)}`), ...nGuest.map((g) => `Same name · ${guestDesc(g)}`), ...nApp.map((a) => `Same name · ${appDesc(a)}`), ...pInq.map((q) => `Same phone · ${inqDesc(q)}`)];
      if (seenName.has(r.key)) why.push(`Same name as row ${seenName.get(r.key)} in this file`);
      seenName.set(r.key, r.line);
      if (why.length) { r.why = why; r.choice = ""; plan.review.push(r); } else { r.why = []; r.pick = true; plan.add.push(r); }
    }
    draw();
  }
  const willAdd = () => plan.add.filter((r) => r.pick).length + plan.review.filter((r) => r.choice === "new").length;
  function draw() {
    if (!plan) return;
    const opt = (k) => `<select data-map="${k}"><option value="">(none)</option>${headers.map((h, i) => `<option value="${i}" ${map[k] === i ? "selected" : ""}>${escapeHtml(h)}</option>`).join("")}</select>`;
    const cells = (r) => `<td class="muted">${r.line}</td><td><b>${escapeHtml(r.name || "—")}</b>${r.ref ? `<div class="cell-sub muted">from ${escapeHtml(r.ref)}</div>` : ""}</td><td>${escapeHtml(r.email)}</td><td style="white-space:nowrap">${escapeHtml(r.phone)}</td><td>${escapeHtml(r.zip || [r.city, r.state].filter(Boolean).join(", "))}</td>`;
    const why = (r) => `<td class="l3-why">${(r.why || []).map((w) => `<div>${w}</div>`).join("")}</td>`;
    const head = (first, last) => `<thead><tr>${first ? `<th>${first}</th>` : ""}<th>Row</th><th>Name</th><th>Email</th><th>Phone</th><th>ZIP</th><th>${last}</th></tr></thead>`;
    const plain = (list) => `<div class="table-wrap"><table class="crm-table l3-table">${head("", "Why")}<tbody>${list.map((r) => `<tr>${cells(r)}${why(r)}</tr>`).join("")}</tbody></table></div>`;
    const reviewRow = (r) => `<tr class="${r.choice ? "l3-chosen" : ""}"><td class="l3-choice">${r.added ? `<span class="pill pill-complete">Added</span>` : `
        <button type="button" class="l3-ch ${r.choice === "same" ? "on same" : ""}" data-line="${r.line}" data-ch="same">Same person: skip</button>
        <button type="button" class="l3-ch ${r.choice === "new" ? "on new" : ""}" data-line="${r.line}" data-ch="new">Different person: add</button>`}</td>${cells(r)}${why(r)}</tr>`;
    const nAdd = willAdd(), undecided = plan.review.filter((r) => !r.choice).length;
    const fields = (map.name != null || map.first == null ? ["name"] : ["first", "last"]).concat(["email", "phone", "zip", "city", "state", "ref", "date", "notes"]);
    body.innerHTML = `
      <div class="l3-file-line">${I.doc}<b>${escapeHtml(fileName)}</b><span class="muted">${sheet.length.toLocaleString()} rows</span></div>
      <div class="l3-map"><span class="muted">Columns:</span>${fields.map((k) => `<label>${REF_FIELDS.find((f) => f[0] === k)[1]}${opt(k)}</label>`).join("")}</div>
      ${map.name == null && map.first == null ? `<div class="banner error">Pick which column has the guest's name.</div>` : ""}
      ${(() => { const onFile = new Set(plan.have.flatMap((r) => r.hitIds || [])).size; return `<label class="ref-agl ${agAll ? "on" : ""}"><input type="checkbox" id="ref-agl" ${agAll ? "checked" : ""} ${result ? "disabled" : ""}><span><b>Everyone in this file is on the AG List</b> (an HQ referral list from AG). Tags the people added${onFile ? ` and the ${onFile} already in Guest Tracker with the same email or name and ZIP` : ""}. Undo removes the people added; tags put on people already on file stay. Not the same as AG Approved.</span></label>`; })()}
      <div class="l3-summary">
        <div class="l3-tile add"><b>${plan.add.length}</b><span>New</span></div>
        <div class="l3-tile review"><b>${plan.review.length}</b><span>Need your review${undecided && plan.review.length ? ` (${undecided} undecided)` : ""}</span></div>
        <div class="l3-tile skip"><b>${plan.have.length + plan.skip.length}</b><span>Already on file or repeated, skipped</span></div>
        ${plan.bad.length ? `<div class="l3-tile bad"><b>${plan.bad.length}</b><span>Can't import (no name)</span></div>` : ""}
      </div>
      ${result ? `<div class="banner inq-moved-banner">${I.check}<span><b>${result.added} ${result.added === 1 ? "referral" : "referrals"} added.</b> ${result.skipped} skipped${result.undecided ? `, ${result.undecided} left undecided` : ""}.</span><span class="inq-moved-actions">${lastBatch ? `<button class="btn btn-sm" id="l3-undo-now">${I.undo}Undo this import</button>` : ""}<a class="btn btn-sm btn-primary" href="#/referrals">Open Referrals</a></span></div>`
        : `<div class="l3-actions"><button class="btn btn-primary" id="l3-go" ${nAdd ? "" : "disabled"}>${I.upload}Import: add ${nAdd}</button>${undecided ? `<span class="muted">${undecided} in review ${undecided === 1 ? "has" : "have"} no choice yet and will be left out.</span>` : ""}</div>`}
      ${plan.review.length ? `<div class="sec-kicker inq-kicker">Need your review <span class="muted">Same name (or phone) but not the same email or ZIP. Pick one for each.</span></div>
        <div class="table-wrap"><table class="crm-table l3-table">${head("Your call", "Matches")}<tbody>${plan.review.map(reviewRow).join("")}</tbody></table></div>` : ""}
      ${plan.add.length ? `<div class="sec-kicker inq-kicker">New <span class="muted">Not on file anywhere. Uncheck any you don't want.</span></div>
        <div class="table-wrap"><table class="crm-table l3-table">${head("", "")}<tbody>${plan.add.map((r) => `<tr>${cells(r)}<td>${r.added ? `<span class="pill pill-complete">Added</span>` : `<label class="l3-keep"><input type="checkbox" data-line="${r.line}" ${r.pick ? "checked" : ""} ${result ? "disabled" : ""}> Add</label>`}</td></tr>`).join("")}</tbody></table></div>` : ""}
      ${plan.have.length + plan.skip.length ? `<details class="l3-more"><summary class="sec-kicker inq-kicker">Skipped: already on file or repeated in the file (${plan.have.length + plan.skip.length})</summary>${plain([...plan.have, ...plan.skip])}</details>` : ""}
      ${plan.bad.length ? `<details class="l3-more"><summary class="sec-kicker inq-kicker">Can't import (${plan.bad.length})</summary>${plain(plan.bad)}</details>` : ""}`;
    body.querySelectorAll("[data-map]").forEach((sel) => sel.addEventListener("change", () => { const k = sel.dataset.map; if (sel.value === "") delete map[k]; else map[k] = Number(sel.value); if (k === "name" && sel.value !== "") { delete map.first; delete map.last; } result = null; analyze(); }));
    body.querySelectorAll(".l3-ch").forEach((b) => b.addEventListener("click", () => { const r = plan.review.find((x) => String(x.line) === b.dataset.line); r.choice = r.choice === b.dataset.ch ? "" : b.dataset.ch; draw(); }));
    body.querySelectorAll(".l3-keep input").forEach((cb) => cb.addEventListener("change", () => { plan.add.find((x) => String(x.line) === cb.dataset.line).pick = cb.checked; draw(); }));
    body.querySelector("#l3-go")?.addEventListener("click", runImport);
    body.querySelector("#ref-agl")?.addEventListener("change", (e) => { agAll = e.target.checked; draw(); });
    body.querySelector("#l3-undo-now")?.addEventListener("click", async (e) => {
      e.target.disabled = true;
      try { if (await undoReferralImportFlow(lastBatch)) { result = null; lastBatch = null; return analyze(); } } catch (err) { alert("Couldn't undo: " + err.message); }
      e.target.disabled = false;
    });
  }
  async function runImport() {
    const go = body.querySelector("#l3-go");
    const adds = [...plan.add.filter((r) => r.pick), ...plan.review.filter((r) => r.choice === "new")];
    if (!adds.length) return;
    go.disabled = true; go.textContent = "Importing…";
    const batch = crypto.randomUUID(), importedAt = new Date().toISOString();
    try {
      const { lookupZip, closestDealers } = await import("./geo.js?v=202612281023");
      const dealers = await dealerLocations();
      const out = [];
      for (const r of adds) {
        const here = r.zip ? await lookupZip(r.zip) : null;
        const near = r.zip ? await closestDealers(r.zip, dealers, 1) : [];
        out.push({
          name: r.name, email: r.email || null, phone: r.phone || null, zip: r.zip || null, city: here?.city || r.city || null, state: here?.state || r.state || null,
          closest_dealer: near[0]?.dealership || null, closest_dealer_miles: near[0]?.miles ?? null,
          received_on: r.received_on, method: "Referral", referred_by: r.ref || null, source: "referral", was_referral: true, notify_team: false, status: "Open",
          import_batch: batch, imported_at: importedAt, import_file: fileName.slice(0, 200),
          ...(agAll ? { ag_list: true } : {}),
        });
      }
      const saved = await createInquiries(out, currentProfile);
      adds.forEach((r) => (r.added = true));
      // an AG List file also tags the people in it who were already in Guest Tracker
      let tagged = 0;
      if (agAll) for (const id of new Set(plan.have.flatMap((r) => r.hitIds || []))) { try { await updateInquiry(id, { ag_list: true }, currentProfile); tagged++; } catch { /* keep going */ } }
      for (const [i, r] of adds.entries()) if (r.notes && saved[i]) await addInquiryNote(saved[i].id, r.notes, currentProfile).catch(() => {});
      const skipped = plan.have.length + plan.skip.length + plan.bad.length + plan.review.filter((r) => r.choice === "same").length;
      const undecided = plan.review.filter((r) => !r.choice).length;
      let logged = true;
      await logReferralImport({ id: batch, file_name: fileName.slice(0, 200), imported_at: importedAt, imported_by_name: currentProfile.full_name, added: saved.length, skipped }).catch(() => { logged = false; });
      if (logged) lastBatch = { batch, at: importedAt, file: fileName, by: currentProfile.full_name, byId: currentProfile.id, rows: saved };
      result = { added: saved.length, skipped, undecided };
      toast(`Imported: ${saved.length} added${agAll ? ` as AG List${tagged ? `, ${tagged} already on file tagged AG List` : ""}` : ""}${logged ? "" : " (run the REFERRALS IMPORT SQL to be able to undo imports)"}`);
      draw();
    } catch (e) {
      alert("Import stopped: " + referralErr(e) + "\n\nImport the file again: people already added are matched and skipped.");
      draw();
    }
  }
}

// ---------- Level 3 Data: import the daily website export ----------
// Reads the Excel/CSV, matches columns, then sorts every row into: new (added), same email as
// someone already on file (skipped), or same name/phone as someone on file (held for review).
const L3_FIELDS = [
  ["name", "Name", /^(full\s*)?name$|^(guest|customer|contact|lead)\s*name$/i],
  ["first", "First name", /first/i],
  ["last", "Last name", /last|surname/i],
  ["email", "Email", /e-?mail/i],
  ["phone", "Phone", /phone|mobile|cell|number|tel/i],
  ["zip", "ZIP", /zip|postal/i],
  ["date", "Date", /date|submitted|created|received|time/i],
];
function l3Zip(v) {
  let z = String(v ?? "").trim();
  if (/^\d{1,5}(\.0+)?$/.test(z)) z = String(parseInt(z, 10)).padStart(5, "0"); // Excel drops leading zeros
  const m = z.match(/\d{5}/);
  return m ? m[0] : "";
}
function l3Date(v) {
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  if (typeof v === "number" && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10); // Excel serial date
  const d = v ? new Date(v) : null;
  return d && !isNaN(d) && d.getFullYear() > 2000 ? d.toISOString().slice(0, 10) : "";
}
const tidyName = (s) => String(s || "").replace(/\s+/g, " ").trim();

const PAGE_ROWS = 200; // the list draws this many rows at a time (Level 3 Data can run to tens of thousands)
// Most recent import from the import log (falls back to scanning rows for imports made before the log).
function importFromLog(log, rows) {
  if (!log) return latestImport(rows);
  return { batch: log.id, at: log.imported_at, file: log.file_name, by: log.imported_by_name, byId: log.imported_by, added: log.added, marked: log.marked, rows: rows.filter((r) => r.import_batch === log.id) };
}
// The most recent import among these rows: { batch, at, file, by, byId, rows }
function latestImport(rows) {
  const tagged = rows.filter((r) => r.import_batch);
  if (!tagged.length) return null;
  const top = tagged.reduce((a, b) => (String(b.imported_at || b.created_at) > String(a.imported_at || a.created_at) ? b : a));
  const mine = tagged.filter((r) => r.import_batch === top.import_batch);
  return { batch: top.import_batch, at: top.imported_at || top.created_at, file: top.import_file, by: top.created_by_name, byId: top.created_by, rows: mine };
}
// Sales Dashboard hands its Level 3 list over after each import; it is saved so the review can be reopened.
const canReviewL3 = () => currentProfile?.is_admin === true || currentProfile?.dashboard_access === true;
const handoffLabel = (h) => `Sales Dashboard list sent ${new Date(h.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}${h.created_by_name ? ` by ${h.created_by_name}` : ""}`;
// Who a review choice is about: their email, or name + ZIP + phone when there's no email
const l3Key = (r) => (r.email ? `e:${r.email}` : `n:${r.key}|${r.zip || ""}|${normPhone(r.phone) || ""}`);
const canUndoImport = (imp) => imp && (imp.rows.length || imp.marked) && (currentProfile?.is_admin || imp.byId === currentProfile?.id);
async function undoImportFlow(imp, notes = []) {
  const moved = imp.rows.filter((r) => r.status === "Moved").length, gone = imp.rows.length - moved;
  const worked = imp.rows.filter((r) => r.status !== "Moved" && (notes.some((n) => n.inquiry_id === r.id) || (r.updated_at && r.imported_at && r.updated_at > new Date(new Date(r.imported_at).getTime() + 60000).toISOString()))).length;
  const when = new Date(imp.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const msg = `Undo the import from ${when}${imp.file ? ` (${imp.file})` : ""}${imp.by ? ` by ${imp.by}` : ""}?\n\nThis removes the ${gone} ${gone === 1 ? "guest" : "guests"} it added.`
    + (imp.marked ? `\n\nIt also takes GIH Level 3 back off the ${imp.marked} existing ${imp.marked === 1 ? "record" : "records"} it marked (Inquiries or Meister guests).` : "")
    + (worked ? `\n\n${worked} of them ${worked === 1 ? "has" : "have"} been edited or has notes since, and ${worked === 1 ? "it" : "those"} will be removed too.` : "")
    + (moved ? `\n\n${moved} already moved to a profile will be kept.` : "");
  if (!confirm(msg)) return false;
  const res = await undoInquiryImport(imp.batch);
  await forgetLevel3Batch(imp.batch).catch(() => {});
  toast(`Import undone: ${res.deleted} removed${res.unmarked ? `, GIH 3 taken off ${res.unmarked}` : ""}${res.kept ? `, ${res.kept} kept (moved to profiles)` : ""}`);
  return true;
}

async function renderL3Import(seq, pending = false) {
  shell("level3", "");
  if (seq !== renderSeq) return;
  const main = document.getElementById("main");
  let sheet = null, headers = [], map = {}, fileName = "", result = null, plan = null, lastBatch = null;
  let handoffId = null, decided = new Map(); // a saved Sales Dashboard list, and the review choices already made on it

  main.innerHTML = `
    <a href="#/level3" class="back-link">${I.back}Level 3 Data</a>
    <div class="page-header"><div><h1>Import Level 3 Data</h1><p class="muted">Drop in the daily website export (.xlsx or .csv). New guests come in as GIH Level 3, and anyone already on file is marked Level 3 instead of being added twice. Nothing is saved until you click Import.</p></div></div>
    <div id="l3-pending"></div>
    <label class="l3-drop" id="l3-drop">${I.upload}<span><b>Choose the export file</b> or drag it here</span><input type="file" id="l3-file" accept=".xlsx,.xls,.csv" hidden></label>
    <div id="l3-body"></div>`;
  const body = main.querySelector("#l3-body"), drop = main.querySelector("#l3-drop");

  const readFile = async (file) => {
    if (!window.XLSX) return alert("Excel library didn't load. Check your connection and try again.");
    fileName = file.name; result = null; lastBatch = null; handoffId = null; main.querySelector("#l3-pending").innerHTML = "";
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: true, blankrows: false });
      const hi = Math.max(0, rows.findIndex((r) => r.filter((c) => typeof c === "string" && c.trim()).length >= 2));
      headers = (rows[hi] || []).map((h, i) => String(h || "").trim() || `Column ${i + 1}`);
      sheet = rows.slice(hi + 1).filter((r) => r.some((c) => String(c).trim()));
      map = {};
      L3_FIELDS.forEach(([k, , re]) => { const i = headers.findIndex((h, j) => re.test(h) && !Object.values(map).includes(j)); if (i >= 0) map[k] = i; });
      if (map.name != null) { delete map.first; delete map.last; }
      await analyze();
    } catch (e) { body.innerHTML = `<div class="banner error">Couldn't read that file: ${escapeHtml(e.message)}</div>`; }
  };
  main.querySelector("#l3-file").addEventListener("change", (e) => e.target.files[0] && readFile(e.target.files[0]));
  // Level 3 people handed over by a Sales Dashboard import: same checks and Import button as a file.
  let handoff = null;
  try { handoff = JSON.parse(localStorage.getItem("grc-l3-handoff") || "null"); localStorage.removeItem("grc-l3-handoff"); } catch {}
  const useHandoff = (h) => {
    fileName = h.file || h.file_name || "Sales Dashboard"; result = null; lastBatch = null; handoffId = h.id || null;
    headers = ["Name", "Email", "Phone", "ZIP", "Date"];
    sheet = h.rows.map((r) => [r.name || "", r.email || "", r.phone || "", r.zip || "", r.date || ""]);
    map = { name: 0, email: 1, phone: 2, zip: 3, date: 4 };
    analyze();
  };
  if (handoff?.rows?.length) useHandoff(handoff);
  else if (pending) {
    body.innerHTML = `<div class="loading">Opening the latest Sales Dashboard list…</div>`;
    let h = null;
    try { h = await latestLevel3Handoff(true); } catch (e) { body.innerHTML = `<div class="banner error">${escapeHtml(e.message)}</div>`; return; }
    if (seq !== renderSeq) return;
    if (h?.rows?.length) {
      main.querySelector("#l3-pending").innerHTML = `<div class="banner l3-pending-banner">${I.merge}<span><b>${escapeHtml(handoffLabel(h))}</b> (${h.people.toLocaleString()} Level 3 people). Anyone already imported is skipped below; choices made in an earlier review are kept.${h.done_at ? ` Finished ${fmtDate(h.done_at)}${h.done_by_name ? ` by ${escapeHtml(h.done_by_name)}` : ""}.` : ""}</span></div>`;
      useHandoff(h);
    } else body.innerHTML = `<div class="banner">No saved Sales Dashboard list yet. ${canReviewL3() ? "" : "Only admins and Sales Dashboard users can open it."}</div>`;
  } else if (canReviewL3()) {
    latestLevel3Handoff().then((h) => {
      if (!h || h.done_at || seq !== renderSeq || sheet) return;
      main.querySelector("#l3-pending").innerHTML = `<div class="banner l3-pending-banner">${I.merge}<span><b>${escapeHtml(handoffLabel(h))}</b> still has people to review.</span><span class="inq-moved-actions"><a class="btn btn-sm btn-primary" href="#/level3/import/pending">Reopen review</a></span></div>`;
    }).catch(() => {});
  }
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) readFile(f); });

  // A strong match (same email, or same first + last name + ZIP) is the same person: never added again.
  // A name-only or phone-only match goes to review.
  async function analyze() {
    body.innerHTML = `<div class="loading">Checking ${sheet.length.toLocaleString()} rows against everything on file…</div>`;
    const cell = (r, k) => (map[k] != null ? r[map[k]] : "");
    const rows = sheet.map((r, i) => {
      const name = map.name != null ? tidyName(cell(r, "name")) : tidyName(`${cell(r, "first") || ""} ${cell(r, "last") || ""}`);
      return { line: i + 1, name, key: normName(name), email: normEmail(cell(r, "email")), phone: fmtPhone(cell(r, "phone")), zip: l3Zip(cell(r, "zip")), received_on: l3Date(cell(r, "date")) || todayISO() };
    });
    let cand;
    if (handoffId) decided = new Map((await level3Decisions().catch(() => [])).map((d) => [d.key, d]));
    try { cand = await level3Candidates([...new Set(rows.map((r) => r.email).filter(Boolean))], [...new Set(rows.map((r) => r.name).filter(Boolean))], [...new Set(rows.map((r) => r.phone).filter(Boolean))]); }
    catch (e) { body.innerHTML = `<div class="banner error">${escapeHtml(e.message)}</div>`; return; }
    const z5 = (z) => l3Zip(z);
    const inqDesc = (q) => `${SRC[srcOf(q)].title}: <a href="${SRC[srcOf(q)].base}/${q.id}" target="_blank" rel="noopener">${escapeHtml(q.name)}</a>${q.received_on ? ` (${fmtDate(q.received_on)})` : ""}${(q.gih_levels || []).includes(3) ? " · already Level 3" : ""}`;
    const guestDesc = (g) => `${g.meister_name ? `${g.meister_id ? `<a href="../crm/#/meister/${g.meister_id}" target="_blank" rel="noopener">${escapeHtml(g.meister_name)}</a>` : escapeHtml(g.meister_name)}'s Guests tab` : "A Meister's Guests tab"}: ${escapeHtml(g.name)}${g.status ? ` · ${escapeHtml(g.status)}` : ""}${g.gih_level3 ? " · already Level 3" : ""}`;
    const strong = (x, r) => (r.email && normEmail(x.email) === r.email) || (r.zip && normName(x.name) === r.key && z5(x.zip) === r.zip);

    // blank email / ZIP / phone on the matched records get filled from the file (never overwritten)
    const blanks = (x, keys) => keys.filter((k) => !x[k] && r_[k]);
    let r_ = {};
    const fillFor = (r, inqList, guestList) => {
      r_ = r;
      return [
        ...inqList.filter((q) => srcOf(q) !== "website").map((q) => ({ kind: "inquiry", id: q.id, email: r.email, zip: r.zip, phone: r.phone, fields: blanks(q, ["email", "zip", "phone"]) })),
        ...guestList.map((g) => ({ kind: "guest", id: g.id, email: r.email, zip: r.zip, fields: blanks(g, ["email", "zip"]) })),
      ].filter((f) => f.fields.length);
    };
    const seenEmail = new Map(), seenStrong = new Map(), seenName = new Map();
    plan = { add: [], auto: [], have: [], review: [], skip: [], bad: [], decided: [] };
    for (const r of rows) {
      if (!r.name) { r.why = ["No name in this row"]; plan.bad.push(r); continue; }
      // repeats inside the file itself
      const sk = r.zip ? `${r.key}|${r.zip}` : "";
      if ((r.email && seenEmail.has(r.email)) || (sk && seenStrong.has(sk))) { r.why = [`Same person as row ${seenEmail.get(r.email) || seenStrong.get(sk)} in this file`]; plan.skip.push(r); continue; }
      if (r.email) seenEmail.set(r.email, r.line);
      if (sk) seenStrong.set(sk, r.line);

      const sInq = cand.inquiries.filter((q) => strong(q, r)), sGuest = cand.guests.filter((g) => strong(g, r));
      if (sInq.length || sGuest.length) {
        r.markInq = sInq.filter((q) => srcOf(q) !== "website" && !(q.gih_levels || []).includes(3)).map((q) => q.id);
        r.markRef = sInq.filter((q) => srcOf(q) === "referral" && !(q.gih_levels || []).includes(3)).map((q) => q.id);
        r.markGuest = sGuest.filter((g) => !g.gih_level3).map((g) => g.id);
        r.fill = fillFor(r, sInq, sGuest);
        r.why = [...sInq.map((q) => `${normEmail(q.email) === r.email ? "Same email" : "Same name and ZIP"} · ${inqDesc(q)}`), ...sGuest.map((g) => `${normEmail(g.email) === r.email ? "Same email" : "Same name and ZIP"} · ${guestDesc(g)}`)];
        (r.markInq.length || r.markGuest.length ? plan.auto : plan.have).push(r);
        continue;
      }
      // name-only or phone-only: you decide
      const ph = normPhone(r.phone);
      const nInq = cand.inquiries.filter((q) => normName(q.name) === r.key), nGuest = cand.guests.filter((g) => normName(g.name) === r.key);
      const nApp = cand.applicants.filter((a) => normName(a.name) === r.key);
      const pInq = ph ? cand.inquiries.filter((q) => normPhone(q.phone) === ph && !nInq.includes(q)) : [];
      const why = [...nInq.map((q) => `Same name, different ${q.zip ? "ZIP" : "details"} · ${inqDesc(q)}`), ...nGuest.map((g) => `Same name · ${guestDesc(g)}`),
        ...nApp.map((a) => `Same name · Applicant profile: <a href="#/p/${a.id}" target="_blank" rel="noopener">${escapeHtml(a.name)}</a>${a.city || a.state ? ` (${escapeHtml([a.city, a.state].filter(Boolean).join(", "))})` : ""}`),
        ...pInq.map((q) => `Same phone · ${inqDesc(q)}`)];
      if (seenName.has(r.key)) why.push(`Same name as row ${seenName.get(r.key)} in this file`);
      seenName.set(r.key, r.line);
      const d = handoffId && why.length ? decided.get(l3Key(r)) : null;
      if (d) { r.why = [`Decided in an earlier review${d.decided_by_name ? ` by ${escapeHtml(d.decided_by_name)}` : ""} (${fmtDate(d.decided_at)}): ${d.choice === "same" ? "same person" : "different person"}`, ...why]; plan.decided.push(r); continue; }
      if (why.length) {
        r.why = why; r.choice = "";
        r.markInq = [...nInq, ...pInq].filter((q) => srcOf(q) !== "website" && !(q.gih_levels || []).includes(3)).map((q) => q.id);
        r.markRef = [...nInq, ...pInq].filter((q) => srcOf(q) === "referral" && !(q.gih_levels || []).includes(3)).map((q) => q.id);
        r.markGuest = nGuest.filter((g) => !g.gih_level3).map((g) => g.id);
        r.fill = fillFor(r, [...nInq, ...pInq], nGuest);
        plan.review.push(r);
      } else { r.why = []; r.pick = true; plan.add.push(r); }
    }
    // a saved list with nothing left to add, mark or review is finished
    if (handoffId && !plan.add.length && !plan.auto.length && !plan.review.length) finishLevel3Handoff(handoffId, null, currentProfile).catch(() => {});
    draw();
  }

  const willAdd = () => plan.add.filter((r) => r.pick).length + plan.review.filter((r) => r.choice === "new").length;
  const willMark = () => plan.auto.length + plan.review.filter((r) => r.choice === "same" && (r.markInq.length || r.markGuest.length)).length;

  function draw() {
    if (!plan) return;
    const opt = (k) => `<select data-map="${k}"><option value="">(none)</option>${headers.map((h, i) => `<option value="${i}" ${map[k] === i ? "selected" : ""}>${escapeHtml(h)}</option>`).join("")}</select>`;
    const cells = (r) => `<td class="muted">${r.line}</td><td><b>${escapeHtml(r.name || "—")}</b></td><td>${escapeHtml(r.email)}</td><td style="white-space:nowrap">${escapeHtml(r.phone)}</td><td>${escapeHtml(r.zip)}</td>`;
    const why = (r) => `<td class="l3-why">${(r.why || []).map((w) => `<div>${w}</div>`).join("")}${r.fill?.length ? `<div class="l3-fill">${r.choice === "new" ? "" : `Fills in the missing ${[...new Set(r.fill.flatMap((f) => f.fields))].map((k) => (k === "zip" ? "ZIP" : k)).join(", ")} on the match${plan.review.includes(r) ? " if you pick Same person" : ""}`}</div>` : ""}</td>`;
    const head = (first, last) => `<thead><tr>${first ? `<th>${first}</th>` : ""}<th>Row</th><th>Name</th><th>Email</th><th>Phone</th><th>ZIP</th><th>${last}</th></tr></thead>`;
    const reviewRow = (r) => {
      const canMark = r.markInq.length || r.markGuest.length, done = r.added || r.marked;
      return `<tr class="${r.choice ? "l3-chosen" : ""}"><td class="l3-choice">${done ? `<span class="pill ${r.added ? "pill-complete" : "inq-gih l3"}">${r.added ? "Added" : "Marked GIH 3"}</span>` : `
        <button type="button" class="l3-ch ${r.choice === "same" ? "on same" : ""}" data-line="${r.line}" data-ch="same">${canMark ? "Same person: add GIH 3" : "Same person: skip"}</button>
        <button type="button" class="l3-ch ${r.choice === "new" ? "on new" : ""}" data-line="${r.line}" data-ch="new">Different person: add new</button>`}</td>${cells(r)}${why(r)}</tr>`;
    };
    const plain = (list, last = "Why") => `<div class="table-wrap"><table class="crm-table l3-table">${head("", last)}<tbody>${list.map((r) => `<tr>${cells(r)}${why(r)}</tr>`).join("")}</tbody></table></div>`;
    const nAdd = willAdd(), nMark = willMark(), undecided = plan.review.filter((r) => !r.choice).length, nSkipped = plan.have.length + plan.skip.length + plan.decided.length;
    const nChoices = handoffId ? plan.review.filter((r) => r.choice).length : 0;
    body.innerHTML = `
      <div class="l3-file-line">${I.doc}<b>${escapeHtml(fileName)}</b><span class="muted">${sheet.length.toLocaleString()} rows</span></div>
      <div class="l3-map"><span class="muted">Columns:</span>${(map.name != null || map.first == null ? ["name"] : ["first", "last"]).concat(["email", "phone", "zip", "date"]).map((k) => `<label>${L3_FIELDS.find((f) => f[0] === k)[1]}${opt(k)}</label>`).join("")}</div>
      ${map.name == null && map.first == null ? `<div class="banner error">Pick which column has the guest's name.</div>` : ""}
      <div class="l3-summary">
        <div class="l3-tile add"><b>${plan.add.length}</b><span>New</span></div>
        <div class="l3-tile auto"><b>${plan.auto.length}</b><span>Already on file: will be marked GIH 3</span></div>
        <div class="l3-tile review"><b>${plan.review.length}</b><span>Need your review${undecided && plan.review.length ? ` (${undecided} undecided)` : ""}</span></div>
        <div class="l3-tile skip"><b>${nSkipped}</b><span>Already Level 3${plan.decided.length ? ", decided earlier" : ""} or repeated, skipped</span></div>
        ${plan.bad.length ? `<div class="l3-tile bad"><b>${plan.bad.length}</b><span>Can't import (no name)</span></div>` : ""}
      </div>
      ${result ? `<div class="banner inq-moved-banner">${I.check}<span><b>${result.added} ${result.added === 1 ? "guest" : "guests"} added to Level 3 Data, ${result.marked} existing ${result.marked === 1 ? "record" : "records"} marked GIH 3${result.filled ? `, missing contact info filled on ${result.filled}` : ""}${result.movedRefs ? `, ${result.movedRefs} ${result.movedRefs === 1 ? "referral" : "referrals"} moved to Inquiries` : ""}.</b> ${result.skipped} skipped${result.undecided ? `, ${result.undecided} left undecided${handoffId ? ": they stay saved, so you or a teammate can finish them later with Review Sales Dashboard list on Level 3 Data" : ""}` : ""}.</span><span class="inq-moved-actions">${lastBatch ? `<button class="btn btn-sm" id="l3-undo-now">${I.undo}Undo this import</button>` : ""}<button class="btn btn-sm" id="l3-report">${I.excel}Download report</button><a class="btn btn-sm btn-primary" href="#/level3">Open Level 3 Data</a></span></div>`
        : `<div class="l3-actions"><button class="btn btn-primary" id="l3-go" ${nAdd || nMark || nChoices ? "" : "disabled"}>${I.upload}${nAdd || nMark || !nChoices ? `Import: add ${nAdd}, mark ${nMark}` : `Save ${nChoices} ${nChoices === 1 ? "choice" : "choices"}`}</button><button class="btn" id="l3-report">${I.excel}Download report</button>${undecided ? `<span class="muted">${undecided} in review ${undecided === 1 ? "has" : "have"} no choice yet and will be left out${handoffId ? " for now (they stay saved for later)" : ""}.</span>` : ""}</div>`}
      ${plan.review.length ? `<div class="sec-kicker inq-kicker">Need your review <span class="muted">Same name (or phone) but not the same email or ZIP. Pick one for each.</span></div>
        <div class="table-wrap"><table class="crm-table l3-table">${head("Your call", "Matches")}<tbody>${plan.review.map(reviewRow).join("")}</tbody></table></div>` : ""}
      ${plan.auto.length ? `<div class="sec-kicker inq-kicker">Updated automatically <span class="muted">Same email, or same name and ZIP, as someone already on file. Not added again; marked GIH Level 3 instead.</span></div><div class="l3-auto">${plain(plan.auto, "Matched")}</div>` : ""}
      ${plan.add.length ? `<div class="sec-kicker inq-kicker">New <span class="muted">Not on file anywhere. Uncheck any you don't want.</span></div>
        <div class="table-wrap"><table class="crm-table l3-table">${head("", "")}<tbody>${plan.add.map((r) => `<tr>${cells(r)}<td>${r.added ? `<span class="pill pill-complete">Added</span>` : `<label class="l3-keep"><input type="checkbox" data-line="${r.line}" ${r.pick ? "checked" : ""} ${result ? "disabled" : ""}> Add</label>`}</td></tr>`).join("")}</tbody></table></div>` : ""}
      ${plan.decided.length ? `<details class="l3-more"><summary class="sec-kicker inq-kicker">Decided in an earlier review (${plan.decided.length})</summary>${plain(plan.decided)}</details>` : ""}
      ${plan.have.length + plan.skip.length ? `<details class="l3-more"><summary class="sec-kicker inq-kicker">Skipped: already Level 3 or repeated in the file (${plan.have.length + plan.skip.length})</summary>${plain([...plan.have, ...plan.skip])}</details>` : ""}
      ${plan.bad.length ? `<details class="l3-more"><summary class="sec-kicker inq-kicker">Can't import (${plan.bad.length})</summary>${plain(plan.bad)}</details>` : ""}`;
    body.querySelectorAll("[data-map]").forEach((sel) => sel.addEventListener("change", () => { const k = sel.dataset.map; if (sel.value === "") delete map[k]; else map[k] = Number(sel.value); if (k === "name" && sel.value !== "") { delete map.first; delete map.last; } result = null; analyze(); }));
    body.querySelectorAll(".l3-ch").forEach((b) => b.addEventListener("click", () => {
      const r = plan.review.find((x) => String(x.line) === b.dataset.line);
      r.choice = r.choice === b.dataset.ch ? "" : b.dataset.ch; draw();
    }));
    body.querySelectorAll(".l3-keep input").forEach((cb) => cb.addEventListener("change", () => { plan.add.find((x) => String(x.line) === cb.dataset.line).pick = cb.checked; draw(); }));
    body.querySelector("#l3-report")?.addEventListener("click", downloadReport);
    body.querySelector("#l3-go")?.addEventListener("click", runImport);
    body.querySelector("#l3-undo-now")?.addEventListener("click", async (e) => {
      e.target.disabled = true;
      try { if (await undoImportFlow(lastBatch)) { result = null; lastBatch = null; return analyze(); } } catch (err) { alert("Couldn't undo: " + err.message); }
      e.target.disabled = false;
    });
  }

  async function runImport() {
    const go = body.querySelector("#l3-go");
    const adds = [...plan.add.filter((r) => r.pick), ...plan.review.filter((r) => r.choice === "new")];
    const marks = [...plan.auto, ...plan.review.filter((r) => r.choice === "same")];
    const chosen = handoffId ? plan.review.filter((r) => r.choice) : [];
    const changes = adds.length || marks.some((r) => r.markInq.length || r.markGuest.length);
    if (!changes && !chosen.length) return;
    go.disabled = true; go.textContent = "Importing…";
    const batch = crypto.randomUUID(), importedAt = new Date().toISOString();
    try {
      const { lookupZip, closestDealers } = await import("./geo.js?v=202612281023");
      const dealers = await dealerLocations();
      const out = [];
      for (const r of adds) {
        const here = r.zip ? await lookupZip(r.zip) : null;
        const near = r.zip ? await closestDealers(r.zip, dealers, 1) : [];
        out.push({
          name: r.name, email: r.email || null, phone: r.phone || null, zip: r.zip || null, city: here?.city || null, state: here?.state || null,
          closest_dealer: near[0]?.dealership || null, closest_dealer_miles: near[0]?.miles ?? null,
          received_on: r.received_on, method: "Website", source: "website", gih_levels: [3], notify_team: false, status: "Open",
          import_batch: batch, imported_at: importedAt, import_file: fileName.slice(0, 200),
        });
      }
      const saved = out.length ? await createInquiries(out, currentProfile) : [];
      adds.forEach((r) => (r.added = true));
      const inqIds = [...new Set(marks.flatMap((r) => r.markInq || []))], guestIds = [...new Set(marks.flatMap((r) => r.markGuest || []))];
      const seenFill = new Set(), fill = marks.flatMap((r) => r.fill || []).filter((f) => !seenFill.has(f.kind + f.id) && seenFill.add(f.kind + f.id)).map(({ fields, ...f }) => f);
      const m = changes ? await level3Mark(batch, inqIds, guestIds, fill) : null;
      marks.forEach((r) => (r.marked = true));
      const markedN = (m?.inquiries || 0) + (m?.guests || 0);
      const skipped = plan.have.length + plan.skip.length + plan.decided.length + plan.bad.length + plan.review.filter((r) => r.choice === "same" && !(r.markInq.length || r.markGuest.length)).length;
      const undecided = plan.review.filter((r) => !r.choice).length;
      if (changes) {
        await logInquiryImport({ id: batch, file_name: fileName.slice(0, 200), imported_at: importedAt, imported_by_name: currentProfile.full_name, added: saved.length, marked: markedN, skipped }).catch(() => {});
        lastBatch = { batch, at: importedAt, file: fileName, by: currentProfile.full_name, byId: currentProfile.id, rows: saved, marked: markedN };
      }
      if (handoffId) {
        // remember the review choices so a reopened list doesn't ask again
        const keep = chosen.map((r) => ({ key: l3Key(r), choice: r.choice, handoff_id: handoffId, import_batch: changes ? batch : null, decided_by_name: currentProfile.full_name, decided_at: importedAt }));
        try { await saveLevel3Decisions([...new Map(keep.map((k) => [k.key, k])).values()]); if (!undecided) await finishLevel3Handoff(handoffId, changes ? batch : null, currentProfile); }
        catch (e) { toast("Imported, but the review choices couldn't be saved for later: " + e.message); }
      }
      const movedRefs = changes ? new Set(marks.flatMap((r) => r.markRef || [])).size : 0;
      result = { added: saved.length, marked: markedN, filled: m?.filled || 0, skipped, undecided, movedRefs };
      toast(`Imported: ${saved.length} added, ${markedN} marked GIH 3${movedRefs ? `, ${movedRefs} moved from Referrals to Inquiries` : ""}`);
      draw();
    } catch (e) {
      alert("Import stopped: " + e.message + "\n\nAnything already saved can be removed with Undo last import on the Level 3 Data page, or import the file again: people already added are matched by email and skipped.");
      await logInquiryImport({ id: batch, file_name: fileName.slice(0, 200), imported_at: importedAt, imported_by_name: currentProfile.full_name }).catch(() => {});
      go.disabled = false; go.textContent = "Try again";
    }
  }

  function downloadReport() {
    if (!window.XLSX) return alert("Excel library didn't load.");
    const strip = (h) => String(h).replace(/<[^>]+>/g, "");
    const row = (r, status) => ({ Row: r.line, Result: status, Name: r.name, Email: r.email, Phone: r.phone, ZIP: r.zip, Date: r.received_on, Details: (r.why || []).map(strip).join("; ") });
    const done = !!result;
    const data = [
      ...plan.auto.map((r) => row(r, done ? "Marked GIH 3 on the existing record (not added)" : "Will mark GIH 3 on the existing record (not added)")),
      ...plan.review.map((r) => row(r, r.choice === "same" ? (r.markInq.length || r.markGuest.length ? `${done ? "Marked" : "Will mark"} GIH 3 after review (same person)` : "Same person, skipped") : r.choice === "new" ? `${done ? "Added" : "Will add"} after review (different person)` : "Review: no choice, not added")),
      ...plan.add.map((r) => row(r, r.pick ? (done ? "Added" : "New: will be added") : "New: unchecked, not added")),
      ...plan.have.map((r) => row(r, "Skipped: already Level 3 on file")),
      ...plan.decided.map((r) => row(r, "Skipped: decided in an earlier review")),
      ...plan.skip.map((r) => row(r, "Skipped: repeated in this file")),
      ...plan.bad.map((r) => row(r, "Can't import")),
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Import report");
    XLSX.writeFile(wb, `Level 3 import report ${todayISO()}.xlsx`);
    logExport("Excel: Level 3 import report", data.length);
  }
}

// Analytics: Direct inquiries section (a simple count, where they come from, and the map report)
function inquiryAnalyticsHtml(everyone) {
  if (!everyone) return "";
  const inqs = everyone.filter((r) => srcOf(r) === "direct"), web = everyone.filter((r) => srcOf(r) === "website");
  const total = inqs.length, open = inqs.filter((r) => r.status !== "Moved").length, moved = total - open;
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const methods = INQ_METHODS.map((m) => ({ m, n: inqs.filter((q) => (q.method || "Other") === m).length }));
  const bar = (label, n, max) => `<div class="hbar static"><span class="hbar-text"><span class="hbar-label">${escapeHtml(label)}</span><span class="hbar-num">${n}<span class="hbar-pct">${total ? Math.round((n / total) * 100) : 0}%</span></span></span><span class="hbar-track"><span class="hbar-fill" style="width:${max ? (n / max) * 100 : 0}%"></span></span></div>`;
  const mMax = Math.max(1, ...methods.map((x) => x.n));
  return `
      <div class="an-section-title">Direct inquiries</div>
      <div class="an-grid">
        <div class="an-card span-6">
          <div class="an-head"><h2>Inquiries</h2><span class="an-note">Guests who reached out directly</span></div>
          <div class="inq-stats">
            <a href="#/inquiries" class="inq-stat"><b>${total}</b><span>Total</span></a>
            <a href="#/inquiries" class="inq-stat"><b>${open}</b><span>Open</span></a>
            <a href="#/inquiries" class="inq-stat"><b>${moved}</b><span>Moved to profiles</span></a>
            <div class="inq-stat"><b>${inqs.filter((r) => (r.received_on || "") >= since).length}</b><span>Last 30 days</span></div>
            <a href="#/inquiries" class="inq-stat vip"><b>${inqs.filter((r) => r.vip).length}</b><span>VIP</span></a>
            <a href="#/inquiries" class="inq-stat"><b>${inqs.filter((r) => r.vip && r.ag_approved).length}</b><span>AG Approved</span></a>
            <a href="#/inquiries" class="inq-stat agl"><b>${inqs.filter((r) => r.ag_list).length}</b><span>AG List</span></a>
            <a href="#/inquiries" class="inq-stat dnc"><b>${inqs.filter((r) => r.vip && r.do_not_contact).length}</b><span>Do Not Contact</span></a>
            <a href="#/level3" class="inq-stat l3"><b>${web.length}</b><span>Level 3 Data (website)</span></a>
          </div>
          <div class="inq-map-row no-print">
            <select id="inq-map-show"><option value="both">Inquiries + Level 3 Data (${inqs.length + web.length})</option><option value="">Inquiries only (${inqs.length})</option><option value="web">Level 3 Data only (${web.length})</option><option value="vip">VIP only (${[...inqs, ...web].filter((r) => r.vip).length})</option></select>
            <button class="btn btn-primary" id="inq-map-btn" type="button" ${everyone.length ? "" : "disabled"}>${I.doc}Map report (PDF)</button>
          </div>
        </div>
        <div class="an-card span-6"><div class="an-head"><h2>How they reached out</h2></div>${total ? `<div class="hbars">${methods.map((x) => bar(x.m, x.n, mMax)).join("")}</div>` : `<div class="an-empty">Nothing recorded yet</div>`}</div>
      </div>`;
}

// ---------- Pipeline: everyone in Guest Tracker by stage (Applicants, Inquiries, Level 3), with a PDF ----------
const pipelineState = Object.assign({ q: "", stage: "", vip: false, me: false, agl: false, aga: false, nom: false, ref: false }, store.get("gtap-pipeline") || {});
// Pipeline tag filters: the VIP / AG Approved / AG List / Dealer nominated tiles and the chips toggle these,
// and the PDF follows them (named on its cover). They combine: VIP + AG List = both.
const PL_TAGS = [
  { k: "vip", label: "VIP", test: (r) => r.vip },
  { k: "aga", label: "AG Approved", test: (r) => r.ag },
  { k: "agl", label: "AG List", test: (r) => r.agl },
  { k: "me", label: "ME List", test: (r) => r.me },
  { k: "nom", label: "Dealer nominated", test: (r) => r.dealer.kind === "nominated" || r.dealer.kind === "hidden" },
  { k: "ref", label: "Referrals", test: (r) => r.ref },
];
const plTagOk = (r) => PL_TAGS.every((t) => !pipelineState[t.k] || t.test(r));
async function renderPipeline(seq) {
  const main = shell("pipeline", `<div class="loading">Building the pipeline…</div>`);
  const crm = currentProfile?.crm_access !== false;
  let PL, mod, gihMissing = false, gihError = "", mgMissing = false, mgError = "";
  async function load() {
    const [apps, inqs, appGuests, inqLinks, gih, mg, m] = await Promise.all([
      listApplicants(), listInquiries(), (crm ? applicantGuestLinks() : pipelineApplicantGuests()).catch(() => []), inquiryGuestLinks().catch(() => []), pipelineGihLevels().catch((e) => ({ rows: [], missing: false, error: e.message || "network error" })), pipelineMeisterGuests().catch((e) => ({ rows: [], missing: false, error: e.message || "network error" })), import("./pipeline.js?v=202612281023"),
    ]);
    mod = m; gihMissing = gih.missing; gihError = gih.error || ""; PL = m.assemblePipeline({ applicants: apps, inquiries: inqs, appGuests, inqLinks, gihLevels: gih.rows, meisterGuests: mg.rows });
    mgMissing = mg.missing; mgError = mg.error || "";
  }
  try { await load(); } catch (e) { main.innerHTML = `<div class="banner error">Couldn't load the pipeline: ${escapeHtml(e.message)}</div>`; return; }
  if (seq !== renderSeq) return;
  liveRefresh = async () => { try { await load(); draw(); } catch {} };

  function draw() {
    store.set("gtap-pipeline", pipelineState);
    const S = mod.pipelineStats(PL);
    const q = pipelineState.q.trim().toLowerCase();
    const match = (r) => plTagOk(r) && (!q || [r.name, r.loc, r.state, r.dealer.text, r.dealer.meister, r.handler, r.timing, r.rec].join(" ").toLowerCase().includes(q));
    const kpi = (label, n, stage, cls = "") => `<button class="kpi ${cls} ${stage !== null && pipelineState.stage === stage ? "active" : ""}" ${stage !== null ? `data-stage="${stage}"` : "disabled"}><span class="kpi-num">${n}</span><span class="kpi-label">${label}</span></button>`;
    // a tag tile: click to show only those people (again to clear), like the stage tiles
    const tagKpi = (k, label, n, cls = "") => `<button class="kpi ${cls} ${pipelineState[k] ? "active" : ""}" data-pltag="${k}" aria-pressed="${!!pipelineState[k]}" title="${pipelineState[k] ? "Showing" : "Show"} only ${label}"><span class="kpi-num">${n}</span><span class="kpi-label">${label}</span></button>`;
    const anyTag = PL_TAGS.some((t) => pipelineState[t.k]);
    const section = (s) => {
      const rows = PL[s.key].filter(match);
      if (pipelineState.stage && pipelineState.stage !== s.key) return "";
      const cols = mod.PIPELINE_COLS[s.key];
      return `<div class="an-section-title pl-title" style="--c:${s.color}"><span class="pl-sw"></span>${s.title} · ${rows.length}${rows.length !== PL[s.key].length ? ` of ${PL[s.key].length}` : ""}<span class="pl-sub">${s.sub}</span></div>
        ${rows.length ? `<div class="table-wrap"><table class="crm-table pl-table pl-${s.key}"><thead><tr>${cols.map((c) => `<th>${c.h}</th>`).join("")}</tr></thead>
          <tbody>${rows.map((r) => `<tr ${r.href ? `data-href="${r.href}"` : `class="pl-nolink"`}>${cols.map((c) => `<td>${c.c(r)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
        : `<div class="empty-state">${PL[s.key].length ? "No one here matches the search." : "No one at this stage right now."}</div>`}`;
    };
    main.innerHTML = `
      <div class="page-header">
        <div><h1>Pipeline</h1><p class="muted">Everyone in Guest Tracker by stage: interviewed, in direct contact, and everyone else who reached Level 3. <b>${S.gih3}</b> of them have reached Level 3.${PL.dupes ? ` · ${PL.dupes} Level 3 ${PL.dupes === 1 ? "entry is" : "entries are"} the same person as an inquiry and counted there` : ""}</p></div>
        <div class="page-actions"><button class="btn btn-primary" id="pl-pdf" ${S.total ? "" : "disabled"}>${I.doc}Create PDF</button></div>
      </div>
      <div class="kpi-strip pl-kpis">
        ${kpi("In the pipeline", S.total, "")}
        ${kpi("Applicants", PL.app.length, "app")}
        ${kpi("Inquiries", PL.inq.length, "inq")}
        ${kpi("Level 3", PL.l3.length, "l3")}
        ${tagKpi("vip", "VIP", S.vip, "pl-gold")}
        ${tagKpi("aga", "AG Approved", S.ag)}
        ${tagKpi("agl", "AG List", S.agl, "pl-agl")}
        ${tagKpi("nom", "Dealer nominated", S.nominated)}
      </div>
      <div class="pl-recs">${S.rec.map((x) => `<span><i class="rd" style="background:${x.color}"></i>${x.label}${x.word ? ` · ${x.word}` : ""} <b>${x.n}</b></span>`).join("")}<span class="muted">Applicant recommendation</span></div>
      <div class="filters">
        <label class="search-box">${I.search}<input id="pl-q" placeholder="Search name, location, dealer, Toyota contact…" value="${escapeHtml(pipelineState.q)}"></label>
        <button class="chip ${pipelineState.vip ? "active" : ""}" id="pl-vip">${I.star}VIP only</button>
        <button class="chip ${pipelineState.me ? "active" : ""}" id="pl-me" title="On the ME List (Lexus marketing)">ME List only <span class="muted">${S.me}</span></button>
        <button class="chip ${pipelineState.agl ? "active" : ""}" id="pl-agl" title="On the AG List: HQ referrals from AG (not AG Approved)">AG List only <span class="muted">${S.agl}</span></button>
        <button class="chip ${pipelineState.ref ? "active" : ""}" data-pltag="ref" title="Came to us as a referral">Referrals <span class="muted">${PL.all.filter((r) => r.ref).length}</span></button>
        ${pipelineState.aga ? `<button class="chip active" data-pltag="aga">AG Approved only ✕</button>` : ""}
        ${pipelineState.nom ? `<button class="chip active" data-pltag="nom">Dealer nominated only ✕</button>` : ""}
        ${anyTag ? `<button class="chip" id="pl-clear">Clear filters</button>` : ""}
      </div>
      ${!crm ? `<div class="banner" style="margin-bottom:10px">Dealer names show for Concierge CRM users only.</div>` : ""}
      ${gihMissing && currentProfile?.is_admin ? `<div class="banner" style="margin-bottom:10px">GIH Level 1 and 2 come from the Sales Dashboard buyer list. Run the PIPELINE GIH LEVELS SQL in Supabase to show them here.</div>` : ""}
      ${mgMissing && currentProfile?.is_admin ? `<div class="banner" style="margin-bottom:10px">Level 3 guests who are only on a Meister's list are missing here. Run the PIPELINE MEISTER GUESTS SQL in Supabase to show them.</div>` : ""}
      ${mgError ? `<div class="banner error" style="margin-bottom:10px">Couldn't load the Level 3 guests on Meister lists (${escapeHtml(mgError)}), so Level 3 is short. Refresh to try again.</div>` : ""}
      ${gihError && currentProfile?.is_admin ? `<div class="banner" style="margin-bottom:10px">Couldn't load GIH Level 1 and 2 from the Sales Dashboard buyer list (${escapeHtml(gihError)}). Refresh to try again.</div>` : ""}
      ${mod.STAGES.map(section).join("")}`;
    main.querySelectorAll("[data-stage]").forEach((b) => b.addEventListener("click", () => { pipelineState.stage = b.dataset.stage === pipelineState.stage ? "" : b.dataset.stage; draw(); }));
    main.querySelector("#pl-vip").addEventListener("click", () => { pipelineState.vip = !pipelineState.vip; draw(); });
    main.querySelector("#pl-me").addEventListener("click", () => { pipelineState.me = !pipelineState.me; draw(); });
    main.querySelector("#pl-agl").addEventListener("click", () => { pipelineState.agl = !pipelineState.agl; draw(); });
    main.querySelectorAll("[data-pltag]").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.pltag; pipelineState[k] = !pipelineState[k]; draw(); }));
    main.querySelector("#pl-clear")?.addEventListener("click", () => { PL_TAGS.forEach((t) => (pipelineState[t.k] = false)); draw(); });
    const qi = main.querySelector("#pl-q");
    let t; qi.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { pipelineState.q = qi.value; const pos = qi.selectionStart; draw(); const n = main.querySelector("#pl-q"); n.focus(); n.setSelectionRange(pos, pos); }, 200); });
    main.querySelectorAll("tr[data-href]").forEach((tr) => tr.addEventListener("click", () => (tr.dataset.href.startsWith("#") ? navigate(tr.dataset.href) : window.open(tr.dataset.href, "_blank", "noopener"))));
    main.querySelector("#pl-pdf").addEventListener("click", () => {
      const win = window.open("", "_blank");
      if (!win) return alert("Allow pop ups for this site to open the PDF.");
      try {
        // the tag filters (tiles and chips) carry into the PDF (named on its cover); search and stage don't
        const on = PL_TAGS.filter((t) => pipelineState[t.k]).map((t) => t.label);
        const P = on.length ? { ...PL, app: PL.app.filter(plTagOk), inq: PL.inq.filter(plTagOk), l3: PL.l3.filter(plTagOk) } : PL;
        if (on.length) P.all = [...P.app, ...P.inq, ...P.l3];
        const html = mod.buildPipelineReport(P, { by: currentProfile?.full_name || "", filter: on.length ? `${on.join(" + ")} only` : "" });
        const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
        win.location.href = url;
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        logExport("PDF: Guest Pipeline", P.all.length, on.join(" + "));
      } catch (err) { win.close(); alert("The PDF failed: " + err.message); }
    });
  }
  draw();
}

async function openInquiryMap(inqs, vipOnly = false) {
  const win = window.open("", "_blank");
  if (!win) return alert("Allow pop ups for this site to open the map report.");
  win.document.write("<p style='font-family:sans-serif;padding:24px'>Building map report…</p>");
  try {
    const { buildInquiryMapReport } = await import("./inquirymap.js?v=202612281023");
    const html = buildInquiryMapReport(inqs || [], { by: currentProfile?.full_name || "", vipOnly });
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    win.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    logExport("PDF: inquiry map report", (inqs || []).length);
  } catch (err) { win.close(); alert("Map report failed: " + err.message); }
}
