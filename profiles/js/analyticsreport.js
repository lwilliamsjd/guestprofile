// Guest Tracker → Analytics → Create PDF. Builds the Applicant Analytics report from the numbers the
// Analytics page already worked out (counts only, no names), in the shared report look
// (crm/js/reportkit.js): a summary page with the pipeline map and funnel, then one page per section.
// Landscape or portrait; the map stage and the sections are chosen in the report window's toolbar.
import { esc, band, sectionHead, kpis, card, grid, hbars, columns, split, tiles, takeaways, empty, reportDoc, stamp, pctOf, RED } from "../../crm/js/reportkit.js?v=202612092056";
import { pipelineGeo, mapSvg, funnel, MAP_STAGES, MAP_APPROVED } from "./pipelinemap.js?v=202612281710";
import { STATE_NAMES } from "../../crm/js/guestmap.js?v=202612092056";

export const REPORT_SECTIONS = [
  ["who", "Who they are"],
  ["driving", "Driving"],
  ["decisions", "Decisions"],
  ["inquiries", "Inquiries"],
];
// same Green / Yellow / Red as the Pipeline and the map
const DECISION = { Approve: "#1f9d55", Recommended: "#1f9d55", Waitlist: "#d4a20b", Decline: "#d42a3f" };
const decColors = (items) => items.map((x) => ({ ...x, color: DECISION[x.label] || x.color }));
const FUNNEL_COLORS = ["#3f3f46", "#f2782a", "#4d8bff", "#1f9d55"];
const shade = (hex, a) => { const h = hex.replace("#", ""); const v = (i) => parseInt(h.slice(i, i + 2), 16); return `rgba(${v(0)},${v(2)},${v(4)},${a})`; };

// D = data from the Analytics page; o = { orient, map, who, driving, decisions, inquiries, by }
export function buildAnalyticsReport(D, o, toolbar = "") {
  const land = o.orient !== "portrait";
  const sp = (l, p) => (land ? l : p); // column span by orientation
  const title = "GR GT Applicant Analytics";
  const generated = stamp();
  const pages = [];
  const n = D.n;

  // ---- page 1: summary
  const G = D.PL ? pipelineGeo(D.PL) : null;
  const F = G ? funnel(G.us) : null;
  const stage = o.map === "approved" ? MAP_APPROVED : MAP_STAGES.find((s) => s.key === o.map) || MAP_STAGES[0];
  const stColor = stage.key === "all" ? "#3f3f46" : stage.color;
  const k = [
    ...(G ? [{ v: G.us.all, l: "In the pipeline", sub: `${G.us.l3} Level 3 · ${G.us.inq} Inquiries`, dark: true }] : []),
    { v: n, l: "Applicants", sub: "Interviewed" },
    { v: `${D.k.lfa}%`, l: "LFA owners" },
    { v: `${D.k.track}%`, l: "Track experience" },
    { v: D.k.garage, l: "Avg garage size" },
    { v: D.k.miles, l: "Avg miles / yr" },
  ];
  const take = [];
  if (G) take.push(`<b>${G.us.all} people</b> are in the pipeline: ${G.us.app} interviewed, ${G.us.inq} in direct contact and ${G.us.l3} at Level 3 who are not yet an inquiry or applicant.`);
  if (F && F[1].of) take.push(`<b>${pctOf(F[1].n, F[1].of)}%</b> have been contacted (${F[1].n}); <b>${pctOf(F[3].n, F[3].of)}%</b> of applicants are recommended, Green (${F[3].n} of ${F[3].of}).`);
  const recN = (l) => (D.g.recs.find((x) => x.label === l) || { n: 0 }).n;
  if (n) take.push(`Of ${n} applicants, the Concierge Team recommends <b>${recN("Recommended")}</b> (Green), ${recN("Waitlist")} Waitlist (Yellow) and ${recN("Decline")} Decline (Red)${n - recN("Recommended") - recN("Waitlist") - recN("Decline") ? `; ${n - recN("Recommended") - recN("Waitlist") - recN("Decline")} not assessed yet` : ""}.`);
  if (n) take.push(`<b>${D.k.lfa}%</b> own or have owned an LFA and <b>${D.k.track}%</b> have track experience; the average garage holds ${D.k.garage} cars.`);
  const topUse = [...D.g.gtUse].sort((a, b) => b.n - a.n)[0];
  if (topUse && topUse.n) take.push(`Most plan to use the car for <b>${esc(topUse.label.toLowerCase())}</b> (${topUse.n} of ${n})${D.avgSplit ? `; average split ${esc(D.avgSplit)}` : ""}.`);
  if (G && G.st.size) {
    const top = [...G.st.entries()].sort((a, b) => b[1].all - a[1].all).slice(0, 3);
    take.push(`Top states: ${top.map(([st, x]) => `<b>${esc(STATE_NAMES[st] || st)}</b> (${x.all})`).join(", ")}.`);
  }
  const legend = stage.key === "approved"
    ? `<span class="ml"><span>0%</span><i class="grad" style="background:linear-gradient(90deg, ${shade(stColor, 0.12)}, ${stColor})"></i><span>100%</span><i class="sw2" style="background:#d4d6db"></i><span>In the pipeline, no applicants yet</span></span>`
    : `<span class="ml"><span>Fewer</span><i class="grad" style="background:linear-gradient(90deg, ${shade(stColor, 0.16)}, ${stColor})"></i><span>More</span><i class="sw2" style="background:#f0f1f3"></i><span>No one yet</span></span>`;
  const mapCard = G
    ? card(`Pipeline across the country · ${stage.label}`, `<div class="mapw">${mapSvg(G, stage.key, "", { light: true })}</div>${legend}`, { span: sp(8, 12), cls: "mapc", note: stage.key === "approved" ? "Recommended (Green), of the applicants interviewed in each state" : esc(stage.desc || "") })
    : card("Pipeline across the country", empty("The pipeline map could not load"), { span: sp(8, 12) });
  const funnelCard = F ? card("Pipeline funnel", `<div class="fn">${F.map((f, i) => `<div class="fs"><div class="ft2"><span>${esc(f.k)}</span><b>${f.n}</b>${f.of != null ? `<em>${pctOf(f.n, f.of)}%</em>` : ""}</div><div class="tr"><i style="width:${(f.n / Math.max(1, F[0].n)) * 100}%;background:${FUNNEL_COLORS[i]}"></i></div><div class="fsub">${esc(f.sub)}</div></div>`).join("")}</div><div class="mut small">Each step is everyone who got at least that far; the % is of the step before.</div>`, { span: sp(4, 6) }) : "";
  pages.push(`${band({ title, sub: `${n} applicant${n === 1 ? "" : "s"} · ${esc(D.filterDesc)} · data as of ${esc(generated)}` })}
    ${kpis(k)}
    ${land
      // map + funnel on top, takeaways across the full width below in two columns (they overflowed the narrow side column)
      ? `<div class="grid sum" style="grid-template-rows: minmax(300px, 1fr) fit-content(210px)">${mapCard}${funnelCard}${card("Key takeaways", takeaways(take), { span: 12, cls: "takec two" })}</div>`
      : `<div class="grid sum" style="grid-template-rows: minmax(0, 1.25fr) minmax(0, 1fr)">${mapCard}${funnelCard.replace("grid-column: span 6", "grid-column: span 5")}${card("Key takeaways", takeaways(take), { span: 7, cls: "takec" })}</div>`}`);

  const head = (t, sub) => sectionHead({ eyebrow: "GR GT APPLICANT ANALYTICS", title: t, sub: sub ?? `${n} applicant${n === 1 ? "" : "s"} · ${esc(D.filterDesc)}`, color: RED });
  const g = { ...D.g, recs: decColors(D.g.recs), alloc: decColors(D.g.alloc) };

  // ---- who they are and what they want
  if (o.who) {
    const lfaOwned = g.lfa[0].n;
    pages.push(`${head("Who they are and what they want")}
    ${grid([
      card("Age ranges", columns(g.age), { span: sp(5, 7) }),
      card("LFA ownership", `<div class="hero"><b>${pctOf(lfaOwned, n)}<small>%</small></b><span>currently own or have owned a Lexus LFA</span><em>${lfaOwned} of ${n} applicants</em></div>${split(g.lfa.map((x, i) => ({ ...x, color: i ? "#d4d4d8" : RED })))}`, { span: sp(3, 5) }),
      card("Profile signals", tiles(g.flags, n), { span: sp(4, 12) }),
      card("LFA experience", split(g.lfaExp), { span: sp(4, 6) }),
      card("Main planned use", hbars(g.gtUse, { total: n }), { span: sp(4, 6), note: D.avgSplit ? `Average split: ${esc(D.avgSplit)}` : "Biggest share of each usage split" }),
      card("Target delivery", columns(g.timing), { span: sp(4, 12), note: "By quarter" }),
    ])}`);
  }

  // ---- driving and ownership
  if (o.driving) {
    pages.push(`${head("Driving and ownership")}
    ${grid([
      card("Motorsports experience", split(g.ms), { span: sp(4, 6) }),
      card("HPDE level", columns(g.hpde), { span: sp(4, 6) }),
      card("Race level", columns(g.race), { span: sp(4, 6) }),
      card("Garage size", columns(g.garageSize), { span: sp(4, 6), note: "Vehicles per applicant" }),
      card("Current garage use", hbars(g.garageUse, { total: n }), { span: sp(4, 6), note: "Applicants with a car used this way" }),
      card("Most common makes owned", hbars(g.makes, { rank: true, pct: false }), { span: sp(4, 6), note: "Top 10" }),
    ])}`);
  }

  // ---- decisions and program (+ inquiries when both are on)
  const inqCards = D.inq ? [
    card("Direct inquiries", `<div class="ms">${[["Total", D.inq.total], ["Open", D.inq.open], ["Moved to profiles", D.inq.moved], ["Last 30 days", D.inq.last30], ["VIP", D.inq.vip, "gold"], ["AG Approved", D.inq.ag], ["AG List", D.inq.agl ?? 0, "agl"], ["Do not contact", D.inq.dnc, "red"], ["Level 3 Data (website)", D.inq.web, "green"]].map(([l, v, t]) => `<div><b class="${t || ""}">${v}</b><span>${esc(l)}</span></div>`).join("")}</div>`, { span: 6, note: "Guests who reached out directly" }),
    card("How they reached out", hbars(D.inq.methods, { total: D.inq.total }), { span: 6 }),
  ] : [];
  if (o.decisions) {
    const C = D.compare;
    const cmp = C && C.groups.length > 1
      ? `<table class="t"><thead><tr><th></th>${C.groups.map((x) => `<th class="r">${esc(x.label)} <span class="mut">${x.n}</span></th>`).join("")}</tr></thead><tbody>${C.metrics.map((m) => { const mx = Math.max(...m.vals.map(Number)); return `<tr><td>${esc(m.label)}</td>${m.vals.map((v) => `<td class="r${Number(v) === mx && mx > 0 ? " hi" : ""}">${v}${m.unit}</td>`).join("")}</tr>`; }).join("")}</tbody></table>`
      : empty("Needs at least two groups with applicants");
    const withInq = o.inquiries && inqCards.length;
    pages.push(`${head(withInq ? "Decisions, program and inquiries" : "Decisions and program")}
    ${grid([
      card("Concierge recommendation", split(g.recs), { span: sp(3, 6) }),
      card("Leadership decision", split(g.alloc), { span: sp(3, 6) }),
      card(`Compare groups · ${C ? esc(C.label) : ""}`, cmp, { span: sp(6, 12), cls: "cmpc" }),
      card("Interviews per week", columns(g.weekly, { color: "#18181b" }), { span: 8, note: "Last 12 weeks, by interview date" }),
      card("Interviews by team member", hbars(g.team, { total: n, color: "#18181b" }), { span: 4 }),
      ...(withInq ? inqCards : []),
    ])}`);
  } else if (o.inquiries && inqCards.length) {
    pages.push(`${head("Direct inquiries", "Guests who reached out directly, and Level 3 profiles from the website")}${grid(inqCards, { rows: land ? "1fr" : "minmax(0, .5fr)" })}`);
  }

  const css = `
.takec { min-height: 0; } .takec .cbody { justify-content: flex-start; }
.takec.two .take { columns: 2; column-gap: 28px; } .takec.two .take li { break-inside: avoid; }
.grid.sum { grid-auto-rows: minmax(0, 1fr); }
.mapc .cbody { justify-content: space-between; }
.mapw { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; }
.mapw svg { width: 100%; height: 100%; max-height: 100%; }
.pmap .sp { stroke: #fff; stroke-width: 1.2; }
.pmap .nat { fill: none; stroke: #c4c4ca; stroke-width: 1; }
.pmap .lb { font: 800 15px Inter, sans-serif; fill: #3f3f46; text-anchor: middle; paint-order: stroke; stroke: rgba(255,255,255,.85); stroke-width: 3px; }
.pmap .lb .v { font-weight: 700; font-size: 14px; fill: #18181b; }
.pmap .lb.hi { fill: #fff; stroke: rgba(0,0,0,.25); } .pmap .lb.hi .v { fill: #fff; }
.pmap .lb.z { fill: #b4b4bb; stroke: none; }
.ml { display: flex; align-items: center; gap: 6px; font-size: 9.5px; color: #5c5c64; margin-top: 6px; flex-shrink: 0; }
.ml .grad { display: inline-block; width: 110px; height: 8px; border-radius: 4px; } .ml .sw2 { display: inline-block; width: 12px; height: 8px; border-radius: 2px; margin-left: 12px; border: 1px solid #e3e3e7; }
.fn { display: flex; flex-direction: column; gap: 9px; margin-bottom: 8px; }
.ft2 { display: flex; align-items: baseline; gap: 8px; font-size: 10px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: #5c5c64; margin-bottom: 4px; }
.ft2 b { font-size: 17px; color: #18181b; letter-spacing: 0; margin-left: auto; } .ft2 em { font-style: normal; font-size: 10.5px; color: #fff; background: #18181b; border-radius: 10px; padding: 1px 7px; letter-spacing: 0; }
.fs .tr { height: 9px; } .fsub { font-size: 9.5px; color: #8a8a92; margin-top: 3px; }
.hero { margin-bottom: 10px; } .hero b { display: block; font-size: 40px; font-weight: 800; line-height: 1; } .hero small { font-size: 18px; color: #8a8a92; }
.hero span { display: block; font-size: 11px; color: #3f3f46; margin-top: 4px; line-height: 1.35; } .hero em { display: block; font-style: normal; font-size: 10px; color: #8a8a92; margin-top: 2px; }
.ms { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.ms div { border: 1px solid #ececef; border-radius: 7px; padding: 7px 10px; } .ms b { display: block; font-size: 20px; font-weight: 800; line-height: 1.1; }
.ms b.gold { color: #b88a1e; } .ms b.agl { color: #85208f; } .ms b.red { color: ${RED}; } .ms b.green { color: #1f9d55; } .ms span { font-size: 9.5px; color: #5c5c64; }
.cmpc .cbody { justify-content: flex-start; } .cmpc .t td { padding: 4px 6px 4px 0; }`;
  return reportDoc({ title, orient: land ? "landscape" : "portrait", pages, by: o.by, generated, toolbar, extraCss: css });
}
