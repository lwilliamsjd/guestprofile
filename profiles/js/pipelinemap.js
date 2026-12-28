// Analytics → "Pipeline across the country": the Guest Tracker funnel on a US map.
// Stages come from pipeline.js (Applicants / Inquiries / Level 3, each person counted once, in their furthest stage).
// The map shades one stage at a time (or % Recommended); the panel beside it shows the funnel for the country or
// for a clicked state; the tables underneath show every state and Area. The map shapes are the Sales Dashboard's
// bundled US map (no map service), so it looks the same on screen and when printed.
import { MAP_W, MAP_H, STATE_PATHS, STATE_CENTROIDS, NATION_PATH } from "../../dashboard/js/usmap.js";
import { AREAS } from "./pipeline.js?v=202612281023";
import { STATE_NAMES } from "../../crm/js/guestmap.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : "—");
const hexA = (hex, a) => { const h = hex.replace("#", ""); const v = (i) => parseInt(h.slice(i, i + 2), 16); return `rgba(${v(0)},${v(2)},${v(4)},${a})`; };
const SMALL = new Set(["RI", "DE", "DC", "CT", "NJ", "MA", "NH", "VT", "MD"]);

// One stage at a time on the map. Colors follow the site's map rules (Level 3 green, Inquiries red) and the
// Concierge Recommendation colors; Applicants are blue so they don't read as a recommendation.
// key stays "approved" (saved view settings); shown as "% Recommended": Green is the Concierge Recommendation, not an approval
export const MAP_APPROVED = { key: "approved", label: "% Recommended", color: "#1f9d55" };
export const MAP_STAGES = [
  { key: "all", label: "Everyone", color: "#b9bdc7", desc: "everyone in the pipeline" },
  { key: "l3", label: "Level 3", color: "#1fb5ad", desc: "Reached Level 3, not yet an inquiry or applicant" },
  { key: "inq", label: "Inquiries", color: "#f2782a", desc: "in direct contact, not yet interviewed" },
  { key: "app", label: "Applicants", color: "#4d8bff", desc: "interviewed by the Concierge Team" },
  { key: "green", label: "Green", color: "#1f9d55", desc: "applicants the Concierge Team recommends" },
  { key: "yellow", label: "Yellow", color: "#d4a20b", desc: "applicants recommended Waitlist" },
  { key: "red", label: "Red", color: "#d42a3f", desc: "applicants recommended Decline" },
];
const APPROVED = MAP_APPROVED;

// Counts per state and Area, plus the country, from the Pipeline rows
export function pipelineGeo(PL) {
  const blank = () => ({ all: 0, l3: 0, inq: 0, app: 0, green: 0, yellow: 0, red: 0, unset: 0 });
  const st = new Map(), area = new Map(AREAS.map((a) => [a, blank()])), us = blank(), none = blank();
  const add = (o, r) => {
    o.all++; o[r.stage]++;
    if (r.stage === "app") o[r.rec === "Approve" ? "green" : r.rec === "Waitlist" ? "yellow" : r.rec === "Decline" ? "red" : "unset"]++;
  };
  PL.all.forEach((r) => {
    add(us, r);
    if (r.state && STATE_PATHS[r.state]) { if (!st.has(r.state)) st.set(r.state, blank()); add(st.get(r.state), r); }
    if (area.has(r.area)) add(area.get(r.area), r); else add(none, r);
  });
  return { st, area, us, none };
}
// The funnel: each step is everyone who got at least that far
export function funnel(o) {
  const contacted = o.inq + o.app;
  return [
    { k: "In the pipeline", n: o.all, of: null, sub: `${o.l3} Level 3 · ${o.inq} Inquiries · ${o.app} Applicants` },
    { k: "Contacted", n: contacted, of: o.all, sub: "Inquiry or interview" },
    { k: "Interviewed", n: o.app, of: contacted, sub: "Applicant profile" },
    { k: "Recommended", n: o.green, of: o.app, sub: `Green · also ${o.yellow} Yellow, ${o.red} Red${o.unset ? `, ${o.unset} not set` : ""}` },
  ];
}
const valOf = (o, m) => (!o ? 0 : m === "approved" ? (o.app ? o.green / o.app : null) : o[m] || 0);

function stateTip(st, o) {
  const name = STATE_NAMES[st] || st;
  if (!o) return `${name}: no one in the pipeline`;
  return `${name}: ${o.all} in the pipeline\nLevel 3 ${o.l3} · Inquiries ${o.inq} · Applicants ${o.app}\nGreen ${o.green} · Yellow ${o.yellow} · Red ${o.red}${o.unset ? ` · not set ${o.unset}` : ""}\n% Recommended: ${o.app ? `${pct(o.green, o.app)} (${o.green} of ${o.app})` : "no applicants yet"}`;
}

export function mapSvg(G, m, sel, opts = {}) {
  const S = m === "approved" ? APPROVED : MAP_STAGES.find((s) => s.key === m);
  let max = 0; G.st.forEach((o) => { const v = valOf(o, m); if (v != null && v > max) max = v; });
  if (m === "approved") max = 1;
  const shade = (v) => (v == null || v <= 0 || !max ? 0 : 0.16 + 0.74 * Math.pow(v / max, 0.6));
  let s = `<svg class="pmap" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${esc(S.label)} by state"><g>`;
  Object.keys(STATE_PATHS).forEach((st) => {
    const o = G.st.get(st), v = valOf(o, m), k = shade(v);
    // % Recommended: a state with applicants always gets a tint (0% included); grey = in the pipeline, no applicants yet
    // opts.light: for the white PDF page (Everyone in dark slate, since its light grey would vanish on white)
    const col = opts.light && m === "all" ? "#3f3f46" : S.color;
    const fill = m === "approved" && o && o.app ? hexA(col, Math.max(0.1, k).toFixed(3)) : k ? hexA(col, k.toFixed(3)) : (m === "approved" && o ? (opts.light ? "#d4d6db" : "#2c2c32") : (opts.light ? "#f0f1f3" : "#18181b"));
    s += `<path class="sp${o ? " click" : ""}${sel === st ? " on" : ""}" d="${STATE_PATHS[st]}" fill="${fill}"${o ? ` data-pm-st="${st}"` : ""}><title>${esc(stateTip(st, o))}</title></path>`;
  });
  s += `</g><path class="nat" d="${NATION_PATH}"/><g>`;
  Object.keys(STATE_CENTROIDS).forEach((st) => {
    if (SMALL.has(st)) return;
    const o = G.st.get(st), v = valOf(o, m), c = STATE_CENTROIDS[st], k = shade(v);
    const val = m === "approved" ? (o && o.app ? pct(o.green, o.app) : "") : v ? String(v) : "";
    s += `<text class="lb${o ? "" : " z"}${k > 0.55 ? " hi" : ""}" x="${c[0]}" y="${val ? c[1] - 3 : c[1] + 6}">${st}${val ? `<tspan class="v" x="${c[0]}" dy="17">${val}</tspan>` : ""}</text>`;
  });
  return s + "</g></svg>";
}

function funnelPanel(o, title, sub) {
  const F = funnel(o), max = Math.max(1, F[0].n);
  return `<div class="pm-panel">
    <div class="pm-ptitle">${title}</div>${sub ? `<div class="pm-psub">${sub}</div>` : ""}
    <div class="pm-funnel">${F.map((f, i) => `
      <div class="pm-step">
        <div class="pm-step-top"><span class="pm-step-k">${f.k}</span><b>${f.n}</b>${f.of != null ? `<span class="pm-conv" title="${f.n} of ${f.of}">${pct(f.n, f.of)}</span>` : ""}</div>
        <div class="pm-bar"><i style="width:${(f.n / max) * 100}%;background:${["#b9bdc7", "#f2782a", "#4d8bff", "#1f9d55"][i]}"></i></div>
        <div class="pm-step-sub">${f.sub}</div>
      </div>`).join("")}
    </div>
    <div class="pm-pnote">Each step is everyone who got at least that far. The % is the step before that moved on.</div>
  </div>`;
}

// The section. state = { m: stage key or "approved", sel: state code or "" }
export function pipelineMapHtml(PL, state) {
  const G = pipelineGeo(PL), m = state.m === "approved" || MAP_STAGES.some((s) => s.key === state.m) ? state.m : "all";
  const sel = state.sel && G.st.has(state.sel) ? state.sel : "";
  const S = m === "approved" ? APPROVED : MAP_STAGES.find((s) => s.key === m);
  let max = 0; G.st.forEach((o) => { const v = valOf(o, m); if (v != null && v > max) max = v; });
  const located = [...G.st.values()].reduce((a, o) => a + o.all, 0);
  const legend = m === "approved"
    ? `<span>0%</span><span class="pm-scale" style="background:linear-gradient(90deg,${hexA(S.color, 0.16)},${hexA(S.color, 0.9)})"></span><span>100%</span><span class="sep">·</span><span><b class="pm-def">% Recommended</b> = of the applicants interviewed in each state, the percent the Concierge Team recommends (Green). Grey: in the pipeline, no applicants yet.</span>`
    : `<span>1</span><span class="pm-scale" style="background:linear-gradient(90deg,${hexA(S.color, 0.16)},${hexA(S.color, 0.9)})"></span><span>${max || 0}</span><span class="sep">·</span><span><b class="pm-def" style="color:${S.color}">${S.label}</b> = ${S.desc}</span>`;
  const so = sel ? G.st.get(sel) : null;
  return `
    <div class="an-section-title">Pipeline across the country</div>
    <div class="an-grid">
      <div class="an-card span-12 pm-card">
        <div class="an-head pm-head"><h2>${esc(S.label)}${m === "approved" ? "" : " by state"}</h2><span class="an-note">${located} of ${G.us.all} people in the pipeline have a location · hover a state for its funnel, click to focus it</span></div>
        <div class="pm-ctrls no-print">
          ${MAP_STAGES.map((s) => `<button type="button" class="chip pm-chip${m === s.key ? " active" : ""}" data-pm-m="${s.key}"><i class="pm-dot" style="background:${s.color}"></i>${s.label} <span class="muted">${G.us[s.key]}</span></button>`).join("")}
          <span class="pm-sep"></span>
          <button type="button" class="chip pm-chip${m === "approved" ? " active" : ""}" data-pm-m="approved" aria-pressed="${m === "approved"}"><i class="pm-dot" style="background:${APPROVED.color}"></i>${esc(APPROVED.label)} <span class="muted">${pct(G.us.green, G.us.app)}</span></button>
        </div>
        <div class="pm-body">
          <div class="pm-mapwrap">${mapSvg(G, m, sel)}<div class="pm-legend">${legend}</div></div>
          ${so ? funnelPanel(so, esc(STATE_NAMES[sel] || sel), `<button type="button" class="pm-clear no-print" data-pm-st="">← Whole country</button>`) : funnelPanel(G.us, "Whole country", `${G.none.all ? `${G.none.all} without a location count here but not on the map` : "Click a state to see its funnel"}`)}
        </div>
      </div>
    </div>`;
}
