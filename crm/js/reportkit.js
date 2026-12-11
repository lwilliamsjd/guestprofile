// Shared look for the PDF reports that go to the client (Guest Tracker Analytics, and the header and
// footer of the Pipeline and Sales Dashboard reports): white letter pages, a black header band with the
// GR GT logo and a red rule, small caps section labels, light cards, simple bar charts, and a footer
// with the title, date, who made it and the page number. Plain strings, no framework.
import { GRGT_LOGO } from "../../profiles/js/logo.js?v=202612110948";

export { GRGT_LOGO };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const RED = "#e0263f";
export const INK = "#18181b";
export const MUTED = "#8a8a92";
export const pctOf = (n, d) => (d ? Math.round((n / d) * 100) : 0);
export const stamp = () => new Date().toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
export const PAGE = { landscape: { w: 1056, h: 816 }, portrait: { w: 816, h: 1056 } };

// ---- building blocks (each returns HTML) ----
export const band = ({ eyebrow = "GR GT CONCIERGE", title, sub = "" }) =>
  `<header class="band"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ""}</div><img src="${GRGT_LOGO}" alt="GR GT"></header>`;

export const sectionHead = ({ eyebrow, title, sub = "", right = "", color = INK }) =>
  `<header class="hd" style="--c:${color}"><div><div class="eyebrow">${esc(eyebrow)}</div><h2><i class="sw"></i>${esc(title)}</h2>${sub ? `<div class="sub">${sub}</div>` : ""}</div>${right ? `<div class="legend">${right}</div>` : ""}</header>`;

// [{ v, l, sub?, tone? ("gold" | "red" | "green") }]
export const kpis = (list) => `<div class="kpis" style="--n:${list.length}">${list.map((k) => `<div class="k${k.dark ? " dark" : ""}"><b class="${k.tone || ""}">${k.v}</b><span>${esc(k.l)}</span>${k.sub ? `<em>${k.sub}</em>` : ""}</div>`).join("")}</div>`;

// a card on the 12 column grid; span = columns wide
export const card = (title, body, { note = "", span = 6, cls = "" } = {}) =>
  `<div class="c ${cls}" style="grid-column: span ${span}"><div class="ch"><h3>${esc(title)}</h3>${note ? `<span class="cn">${note}</span>` : ""}</div><div class="cbody">${body}</div></div>`;
export const grid = (cards, { rows = "" } = {}) => `<div class="grid"${rows ? ` style="grid-template-rows:${rows}"` : ""}>${cards.join("")}</div>`;
export const empty = (t = "Nothing recorded yet") => `<div class="none">${esc(t)}</div>`;

// horizontal bars: [{ label, n, color? }]; total = what the % is of
export function hbars(items, { total = null, color = RED, rank = false, pct = true } = {}) {
  if (!items.some((x) => x.n)) return empty();
  const max = Math.max(1, ...items.map((x) => x.n));
  return `<div class="hb">${items.map((x, i) => `<div class="hr"><span class="hl">${rank ? `<i>${i + 1}</i>` : ""}${esc(x.label)}</span><span class="tr"><i style="width:${(x.n / max) * 100}%;background:${x.color || color}"></i></span><b>${x.n}</b>${pct && total ? `<em>${pctOf(x.n, total)}%</em>` : ""}</div>`).join("")}</div>`;
}

// vertical columns: [{ label, n, color? }]
export function columns(items, { height = 90, color = RED } = {}) {
  if (!items.some((x) => x.n)) return empty();
  const max = Math.max(1, ...items.map((x) => x.n));
  return `<div class="cols" style="--h:${height}px;--k:${items.length}">${items.map((x) => `<div class="col"><span class="cv">${x.n || ""}</span><span class="cb"><i style="height:${(x.n / max) * 100}%;background:${x.color || color}"></i></span><span class="cl">${esc(x.label)}</span></div>`).join("")}</div>`;
}

// one stacked bar plus a legend: [{ label, n, color }]
export function split(items, { total = null } = {}) {
  const t = total ?? items.reduce((s, x) => s + x.n, 0);
  if (!t) return empty();
  return `<div class="sb">${items.filter((x) => x.n).map((x) => `<i style="flex:${x.n};background:${x.color}"></i>`).join("")}</div>
    <div class="sl">${items.map((x) => `<div${x.n ? "" : ` class="z"`}><i class="dot" style="background:${x.color}"></i><span>${esc(x.label)}</span><b>${x.n}</b><em>${pctOf(x.n, t)}%</em></div>`).join("")}</div>`;
}

// percent tiles: [{ label, n }] of total
export const tiles = (items, total) => `<div class="tl">${items.map((x) => `<div><b>${pctOf(x.n, total)}<small>%</small></b><span>${esc(x.label)}</span><em>${x.n} of ${total}</em><s><i style="width:${pctOf(x.n, total)}%"></i></s></div>`).join("")}</div>`;

export const takeaways = (list) => `<ul class="take">${list.map((t) => `<li>${t}</li>`).join("")}</ul>`;

// ---- the document ----
// pages: array of inner HTML (one per page); footer gets added to each
export function reportDoc({ title, orient = "landscape", pages, by = "", generated = stamp(), toolbar = "", note = "Confidential", extraCss = "" }) {
  const N = pages.length;
  const body = pages.map((p, i) => `<section class="page">${p}<footer class="ft"><span>${esc(title)} · ${esc(generated)}${by ? ` · ${esc(by)}` : ""}${note ? ` · ${esc(note)}` : ""}</span><span>Page ${i + 1} of ${N}</span></footer></section>`).join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)} ${new Date().toISOString().slice(0, 10)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${reportCss(orient)}${extraCss}</style></head><body>${toolbar}<main>${body}</main><script>${FIT_SCRIPT}</script></body></html>`;
}

// Safety net in every report: text in a card that doesn't fit (takeaway bullets, bar labels) is made a
// little smaller, down to 8.5px, instead of being cut off; runs again once the web font has loaded.
const FIT_SCRIPT = `
window.fitReport = function () {
  document.querySelectorAll(".c .cbody").forEach(function (b) {
    var over = function () { return b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1; };
    if (!over()) return;
    var t = b.querySelectorAll(".take, .hb, .sl, .t, .tl");
    for (var fs = 10.5; fs >= 8.5 && over(); fs -= 0.5) t.forEach(function (x) { x.style.fontSize = fs + "px"; x.style.lineHeight = "1.35"; });
  });
};
window.fitReport();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(window.fitReport);
window.addEventListener("beforeprint", window.fitReport);`;

// Opens a report in a new window with a toolbar (options + Save as PDF). build(opts) returns { html };
// controls(opts) returns the toolbar's option controls; a change re-runs build with the new options.
export function openReport({ build, opts, controls = () => "", label = () => "" }) {
  const win = window.open("", "_blank");
  if (!win) { alert("Allow pop ups for this site to open the PDF."); return null; }
  const draw = () => {
    let html;
    try { html = build(opts, toolbarHtml()); } catch (e) { html = `<p style="font:14px sans-serif;padding:20px">The report failed: ${esc(e.message || e)}</p>`; }
    const y = win.scrollY;
    win.document.open(); win.document.write(html); win.document.close();
    win.scrollTo(0, y);
    win.document.addEventListener("change", (ev) => {
      const el = ev.target; if (!el.dataset || !el.dataset.opt) return;
      const k = el.dataset.opt;
      if (el.type === "checkbox") opts[k] = el.checked; else opts[k] = el.value;
      draw();
    });
    win.document.addEventListener("click", (ev) => {
      const b = ev.target.closest && ev.target.closest("[data-seg]"); if (b) { opts[b.dataset.seg] = b.dataset.v; draw(); return; }
      if (ev.target.closest && ev.target.closest("[data-print]")) win.print();
    });
  };
  const toolbarHtml = () => `<div class="tb"><div class="tb-l"><b>${esc(label(opts))}</b></div><div class="tb-c">${controls(opts)}</div><button type="button" class="tb-go" data-print>Save as PDF</button></div>`;
  draw();
  return win;
}
// toolbar controls
export const tbSeg = (key, cur, list) => `<span class="tb-seg">${list.map(([v, l]) => `<button type="button" data-seg="${key}" data-v="${v}" class="${cur === v ? "on" : ""}">${esc(l)}</button>`).join("")}</span>`;
export const tbSelect = (key, cur, list, label) => `<label class="tb-f">${label ? `<span>${esc(label)}</span>` : ""}<select data-opt="${key}">${list.map(([v, l]) => `<option value="${v}"${cur === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
export const tbCheck = (key, on, label) => `<label class="tb-ck"><input type="checkbox" data-opt="${key}"${on ? " checked" : ""}>${esc(label)}</label>`;

export function reportCss(orient = "landscape") {
  const P = PAGE[orient] || PAGE.landscape;
  return `
@page { size: letter ${orient === "portrait" ? "portrait" : "landscape"}; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; background: #6b6b70; font-family: Inter, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: ${INK}; }
main { padding: 18px 0 6px; }
.tb { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 14px; padding: 9px 18px; background: #0a0a0b; color: #f2f2f3; font-size: 12.5px; flex-wrap: wrap; box-shadow: 0 2px 10px rgba(0,0,0,.35); }
.tb-l b { font-weight: 700; } .tb-c { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; flex: 1; }
.tb-go { background: ${RED}; color: #fff; border: 0; border-radius: 7px; padding: 9px 16px; font: 700 13px Inter, sans-serif; cursor: pointer; margin-left: auto; }
.tb-seg { display: inline-flex; border: 1px solid #3a3a40; border-radius: 7px; overflow: hidden; }
.tb-seg button { background: transparent; color: #c4c4ca; border: 0; padding: 6px 11px; font: 600 12px Inter, sans-serif; cursor: pointer; }
.tb-seg button.on { background: #f2f2f3; color: #0a0a0b; }
.tb-f { display: inline-flex; align-items: center; gap: 6px; color: #a1a1aa; } .tb-f select { background: #18181b; color: #f2f2f3; border: 1px solid #3a3a40; border-radius: 6px; padding: 5px 8px; font: 12px Inter, sans-serif; }
.tb-ck { display: inline-flex; align-items: center; gap: 5px; color: #d4d4d8; cursor: pointer; white-space: nowrap; } .tb-ck input { accent-color: ${RED}; }
.page { width: ${P.w}px; height: ${P.h}px; margin: 0 auto 24px; background: #fff; padding: 30px 38px 20px; display: flex; flex-direction: column; overflow: hidden; position: relative; }
@media print { html, body { background: #fff; } .tb { display: none; } main { padding: 0; } .page { margin: 0; break-after: page; } .page:last-child { break-after: auto; } }
.band { display: flex; justify-content: space-between; align-items: center; background: #0a0a0b; color: #fff; margin: -30px -38px 16px; padding: 22px 38px 20px; border-bottom: 4px solid ${RED}; }
.band img { height: 30px; }
.band h1 { margin: 3px 0 2px; font-size: 30px; font-weight: 800; letter-spacing: -.01em; }
.band .sub { font-size: 11.5px; color: #b4b4bb; }
.eyebrow { font-size: 10px; font-weight: 800; letter-spacing: .16em; color: ${RED}; text-transform: uppercase; }
.hd { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #111; padding-bottom: 8px; margin-bottom: 12px; gap: 20px; }
.hd h2 { margin: 3px 0 1px; font-size: 22px; font-weight: 800; display: flex; align-items: center; gap: 9px; }
.hd .sw { width: 6px; height: 22px; border-radius: 2px; background: var(--c); }
.hd .sub { font-size: 11px; color: #5c5c64; }
.legend { font-size: 10px; color: #5c5c64; text-align: right; max-width: 460px; }
h3 { font-size: 10px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; margin: 0; color: #5c5c64; }
.kpis { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 8px; margin-bottom: 12px; }
.k { border: 1px solid #e3e3e7; border-radius: 8px; padding: 9px 12px; }
.k b { display: block; font-size: 24px; font-weight: 800; line-height: 1.1; } .k b.gold { color: #b88a1e; } .k b.red { color: ${RED}; } .k b.green { color: #1f9d55; }
.k span { display: block; font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #5c5c64; margin-top: 3px; }
.k em { display: block; font-style: normal; font-size: 10px; color: ${MUTED}; margin-top: 2px; }
.k.dark { background: #0a0a0b; border-color: #0a0a0b; border-top: 3px solid ${RED}; } .k.dark b { color: #fff; } .k.dark span, .k.dark em { color: #b4b4bb; }
.grid { display: grid; grid-template-columns: repeat(12, 1fr); grid-auto-rows: minmax(0, 1fr); gap: 10px; flex: 1; min-height: 0; align-content: stretch; margin-bottom: 10px; }
.c { border: 1px solid #e3e3e7; border-radius: 8px; padding: 10px 13px 11px; min-width: 0; overflow: hidden; display: flex; flex-direction: column; }
.ch { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 8px; flex-shrink: 0; }
.cbody { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: safe center; }
.cn { font-size: 9.5px; color: ${MUTED}; text-align: right; }
.none { color: #a1a1aa; font-size: 11px; padding: 14px 0; text-align: center; flex: 1; display: flex; align-items: center; justify-content: center; }
.hb { display: flex; flex-direction: column; gap: 5px; }
.hr { display: grid; grid-template-columns: minmax(70px, 1.2fr) 1.5fr 28px 32px; align-items: center; gap: 8px; font-size: 11px; }
.hl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .hl i { font-style: normal; color: ${MUTED}; font-size: 9.5px; display: inline-block; width: 15px; }
.tr { height: 8px; background: #f1f1f3; border-radius: 4px; overflow: hidden; } .tr i { display: block; height: 100%; border-radius: 4px; }
.hr b { text-align: right; font-weight: 800; } .hr em { font-style: normal; color: ${MUTED}; font-size: 10px; text-align: right; }
.cols { flex: 1; min-height: var(--h); display: grid; grid-template-columns: repeat(var(--k), 1fr); gap: 6px; }
.col { display: grid; grid-template-rows: 15px minmax(0, 1fr) auto; min-width: 0; }
.cv { font-size: 10.5px; font-weight: 800; text-align: center; }
.cb { display: flex; align-items: flex-end; border-bottom: 1px solid #d4d4d8; min-height: 0; }
.cb i { display: block; width: 100%; max-width: 64px; margin: 0 auto; border-radius: 3px 3px 0 0; min-height: 0; }
.cl { font-size: 9.5px; color: #5c5c64; text-align: center; margin-top: 4px; line-height: 1.2; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; min-height: 23px; }
.sb { display: flex; height: 13px; border-radius: 7px; overflow: hidden; gap: 2px; margin-bottom: 8px; }
.sl div { display: grid; grid-template-columns: 14px 1fr 30px 36px; align-items: center; font-size: 11px; padding: 3px 0; border-bottom: 1px solid #f0f0f2; } .sl div:last-child { border-bottom: 0; }
.sl div.z { color: #a1a1aa; } .sl b { text-align: right; } .sl em { font-style: normal; color: ${MUTED}; text-align: right; font-size: 10px; }
.dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; }
.tl { display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 8px; }
.tl div { border: 1px solid #ececef; border-radius: 7px; padding: 8px 10px; } .tl b { font-size: 20px; font-weight: 800; } .tl small { font-size: 11px; color: ${MUTED}; margin-left: 1px; }
.tl span { display: block; font-size: 10.5px; font-weight: 600; margin-top: 2px; line-height: 1.25; } .tl em { display: block; font-style: normal; font-size: 9.5px; color: ${MUTED}; }
.tl s { display: block; height: 4px; background: #f1f1f3; border-radius: 2px; margin-top: 6px; overflow: hidden; } .tl s i { display: block; height: 100%; background: ${RED}; }
.t { width: 100%; border-collapse: collapse; font-size: 11px; }
.t th { text-align: left; font-size: 9px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: ${MUTED}; padding: 0 6px 5px 0; border-bottom: 2px solid #111; white-space: nowrap; }
.t td { padding: 5px 6px 5px 0; border-bottom: 1px solid #ececef; } .t .r { text-align: right; } .t td.hi { font-weight: 800; color: ${RED}; }
.take { margin: 0; padding-left: 15px; font-size: 11px; line-height: 1.45; color: #3a3a40; } .take li { margin-bottom: 6px; } .take li::marker { color: ${RED}; }
.mut { color: ${MUTED}; } .small { font-size: 10px; }
.ft { display: flex; justify-content: space-between; font-size: 9.5px; color: ${MUTED}; border-top: 1px solid #e3e3e7; padding-top: 7px; margin-top: auto; flex-shrink: 0; }
`;
}
