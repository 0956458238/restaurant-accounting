/* ระบบบัญชีร้านอาหาร (หลายสาขา) — หน้าเว็บ (ไม่ใช้ไลบรารีภายนอก) */
(() => {
"use strict";

const APP_BUILD = "4.0.17"; // ต้องตรงกับ BUILD_ID ใน server.js — ถ้าไม่ตรง แปลว่าอัปโหลดไฟล์ไม่ครบ (แจ้งเตือนบนจอ)
/* ===================== utils ===================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtQ = n => Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: 3 });
const fmt0 = n => Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: 0 });
const baht = n => "฿" + fmt(n);
const r2 = x => Math.round((Number(x) || 0) * 100) / 100;
// จำนวนวันในช่วง (นับรวมทั้งสองวัน) · ไม่ถูกต้อง = 0
const dayCount = (a, b) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(a || "") || !/^\d{4}-\d{2}-\d{2}$/.test(b || "") || b < a) return 0; return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000) + 1; };
const num = (x, d = 0) => { const n = Number(String(x == null ? "" : x).replace(/,/g, "")); return isFinite(n) ? n : d; };
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });
const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const TH_MF = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
function thDate(iso, short) { if (!iso) return "-"; const [y, m, d] = iso.split("-").map(Number); return d + " " + TH_M[m - 1] + " " + (short ? String(y + 543).slice(2) : (y + 543)); }
function thMonth(p) { if (!p) return ""; const [y, m] = p.split("-").map(Number); return TH_MF[m - 1] + " " + (y + 543); }
function thDateTime(ms) { if (!ms) return "-"; const d = new Date(ms); return d.toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }); }
function addDays(iso, n) { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function monthEnd(p) { const [y, m] = p.split("-").map(Number); return p + "-" + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0"); }
function initials(s) { s = String(s || "").replace(/^สาขา\s*/, "").trim(); return (s[0] || "?").toUpperCase() + (/[A-Za-z]/.test(s[0]) && s[1] ? s[1] : ""); }
function debounce(f, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; }
function pct(cur, prev) { if (!prev) return null; return Math.round((cur - prev) / Math.abs(prev) * 1000) / 10; }

// อ่านจำนวนเงินเป็นตัวหนังสือภาษาไทย (สำหรับสลิปเงินเดือน)
function bahtText(n) {
  n = r2(Math.abs(n)); const digits = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"], pos = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
  const read = (s, tail) => { let out = ""; s = String(Number(s)); if (s === "0") return "";
    if (s.length > 6) return read(s.slice(0, -6)) + "ล้าน" + read(s.slice(-6), true);
    const L = s.length; for (let i = 0; i < L; i++) { const d = +s[i], p = L - i - 1; if (!d) continue;
      if (p === 1 && d === 1) out += "สิบ"; else if (p === 1 && d === 2) out += "ยี่สิบ"; else if (p === 0 && d === 1 && (L > 1 || tail)) out += "เอ็ด"; else out += digits[d] + pos[p]; }
    return out; };
  const [b, s] = n.toFixed(2).split(".");
  const bt = read(b), st = read(s);
  if (!bt && !st) return "ศูนย์บาทถ้วน";
  return (bt ? bt + "บาท" : "") + (st && st !== "" && s !== "00" ? st + "สตางค์" : "ถ้วน");
}

/* ===================== icons ===================== */
const IC = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  income: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  expense: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  invest: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
  ledger: '<path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M8 7h7M8 11h7"/>',
  stock: '<path d="M21 8 12 3 3 8l9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  payroll: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M14.5 8.5l2 2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>', eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.9 17.9A10.1 10.1 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M1 1l22 22"/><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.7-4 3-9 3s-9-1.3-9-3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/>',
  back: '<path d="m15 18-6-6 6-6"/>', menu: '<path d="M3 6h18M3 12h18M3 18h18"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  clip: '<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  wallet: '<path d="M20 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-4a2 2 0 0 0 0 4h4v3a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5"/><path d="M17 14h.01"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M12 9.5v5M10 10.5h3a1 1 0 0 1 0 2h-2a1 1 0 0 0 0 2h3"/>',
  report: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  approve: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  pin: '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/>',
  userKey: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 10.5-5.1"/><circle cx="17.5" cy="16.5" r="2.5"/><path d="m19.3 18.3 2.2 2.2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="m21 15-5-5L5 21"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>'
};
const icon = (n, cls) => `<svg class="${cls || ""}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ""}</svg>`;

/* ===================== state & api ===================== */
const S = {
  info: null, adminToken: null, admin: null, adminBranch: null, adminLastAct: Date.now(), adminSettings: null,
  branchTokens: (() => { try { return JSON.parse(sessionStorage.getItem("bt") || "{}"); } catch (e) { return {}; } })(),
  bid: null, binfo: null, lists: null, stockItems: null, emps: null,
  range: { preset: "month", from: today().slice(0, 8) + "01", to: today() }, navOpen: false
};
function saveBT() { try { sessionStorage.setItem("bt", JSON.stringify(S.branchTokens)); } catch (e) {} }
function tokenFor(bid) { return (S.adminToken && S.adminBranch === bid) ? S.adminToken : S.branchTokens[bid]; }

async function api(method, path, body, opts = {}) {
  let token = opts.token;
  if (token === undefined) {
    if (path.startsWith("/api/admin")) token = S.adminToken;
    else { const m = path.match(/^\/api\/b\/([^/]+)/); if (m) token = tokenFor(m[1]); }
  }
  const r = await fetch(path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && !opts.noRedirect) {
    if (token && token === S.adminToken) { S.adminToken = null; S.admin = null; S.adminBranch = null; toast("หมดเวลาการใช้งาน กรุณาเข้าสู่ระบบผู้ดูแลอีกครั้ง", "bad"); go("#/admin"); }
    else { const m = path.match(/^\/api\/b\/([^/]+)/); if (m) { delete S.branchTokens[m[1]]; saveBT(); toast("หมดเวลาการใช้งาน กรุณาใส่รหัสสาขาอีกครั้ง", "bad"); go("#/"); } }
  }
  if (!r.ok) { const e = new Error(j.error || ("เกิดข้อผิดพลาด (" + r.status + ")")); e.status = r.status; throw e; }
  if (token && token === S.adminToken) S.adminLastAct = Date.now();
  return j;
}
const bapi = (m, p, b, o) => api(m, "/api/b/" + S.bid + p, b, o);
function go(h) { if (location.hash === h) render(); else location.hash = h; }

/* ===================== ui primitives ===================== */
function toast(msg, kind) {
  const el = document.createElement("div"); el.className = "toast " + (kind || "good"); el.textContent = msg;
  $("#toast-root").appendChild(el); setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; }, 2800); setTimeout(() => el.remove(), 3200);
}
function openModal({ title, body, foot, size, onMount, sticky, onClose }) {
  const bg = document.createElement("div"); bg.className = "modal-bg";
  bg.innerHTML = `<div class="modal ${size || ""}" role="dialog" aria-modal="true"><div class="modal-h"><h3>${title}</h3><button class="x-btn" data-x aria-label="ปิด">${icon("x")}</button></div>
    <div class="modal-b">${body || ""}</div>${foot ? `<div class="modal-f">${foot}</div>` : ""}</div>`;
  $("#modal-root").appendChild(bg);
  const m = { el: bg.firstElementChild, close() { bg.remove(); document.removeEventListener("keydown", onKey); if (onClose) { const f = onClose; onClose = null; f(); } } };
  const onKey = e => { if (e.key === "Escape" && $("#modal-root").lastElementChild === bg) m.close(); };
  document.addEventListener("keydown", onKey);
  $("[data-x]", bg).onclick = () => m.close();
  if (!sticky) bg.addEventListener("mousedown", e => { if (e.target === bg) m.close(); });
  $$("[data-close]", bg).forEach(b => { b.onclick = () => m.close(); });
  if (onMount) onMount(m.el, m);
  const f = $("input:not([type=hidden]):not([readonly]), select, textarea", m.el); if (f && !f.dataset.nofocus) setTimeout(() => f.focus(), 30);
  return m;
}
function confirmBox(msg, { okText = "ยืนยัน", danger = false, title = "ยืนยัน" } = {}) {
  return new Promise(res => {
    const m = openModal({ title, body: `<div style="white-space:pre-line">${msg}</div>`, size: "",
      foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn ${danger ? "danger solid" : "primary"}" data-ok>${okText}</button>` });
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    $("[data-ok]", m.el).onclick = () => { fin(true); m.close(); };
    const oc = m.close; m.close = () => { fin(false); oc(); };
    $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
  });
}
async function withBtn(btn, fn) {
  if (btn) { btn.disabled = true; btn.dataset.t = btn.innerHTML; btn.innerHTML = '<span class="spinner" style="width:16px;height:16px;border-width:2px"></span>'; }
  try { return await fn(); } catch (e) { toast(e.message, "bad"); throw e; }
  finally { if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.t; } }
}
const pwInput = (name, ph, auto) => `<div class="pw-wrap"><input class="input" type="password" name="${name}" placeholder="${ph || ""}" autocomplete="${auto || "current-password"}"><button type="button" class="pw-eye" tabindex="-1" aria-label="แสดงรหัส">${icon("eye")}</button></div>`;
function bindPwEyes(root) { $$(".pw-eye", root).forEach(b => { b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === "password" ? "text" : "password"; b.innerHTML = icon(i.type === "password" ? "eye" : "eyeOff"); }; }); }
const opt = (v, label, sel) => `<option value="${esc(v)}" ${sel ? "selected" : ""}>${esc(label == null ? v : label)}</option>`;
const emptyBox = (msg, ic) => `<div class="empty">${icon(ic || "inbox")}<div>${msg}</div></div>`;
function formData(root) { const o = {}; $$("[name]", root).forEach(i => { o[i.name] = i.type === "checkbox" ? i.checked : i.value; }); return o; }

function downloadCSV(name, rows) {
  const csv = rows.map(r => r.map(c => { const s = String(c == null ? "" : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(",")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
const PRINT_CSS = `@page{size:A4;margin:12mm}*{box-sizing:border-box;-webkit-text-size-adjust:100%;text-size-adjust:100%}body{font-family:"IBM Plex Sans Thai","Sarabun",system-ui,sans-serif;color:#18212f;font-size:12.5px;margin:0}
h1{font-size:18px;margin:0}h2{font-size:15px;margin:0}table{width:100%;border-collapse:collapse}th,td{padding:6px 8px;border-bottom:1px solid #e5e8ef;text-align:left;vertical-align:top}
th{background:#f4f6fa;font-weight:600;font-size:11.5px;color:#4a5567}.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.muted{color:#7b8597}
.head{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #1f6feb;padding-bottom:10px;margin-bottom:14px}.logo{width:46px;height:46px;object-fit:contain}
tfoot td{font-weight:600;background:#f8fafc}.sig{display:flex;justify-content:space-around;gap:16px;margin-top:46px;text-align:center}.sig div{flex:1;max-width:40%;border-top:1px solid #4a5567;padding-top:6px}`;
// พิมพ์ / บันทึก PDF — เปิดหน้าตัวอย่างก่อน แล้วกดปุ่มพิมพ์ (ใช้ได้ทั้งมือถือ iPhone/iPad/Android และคอม)
// เนื้อหาอยู่ใน Shadow DOM เพื่อไม่ให้สไตล์ของเอกสารไปปนกับหน้าแอป
function printHTML(title, html, extraCss, noShare) {
  const old = $("#print-ov"); if (old) old.remove();
  let css = PRINT_CSS + (extraCss || "");
  const pages = css.match(/@page[^{]*\{[^}]*\}/g) || []; css = css.replace(/@page[^{]*\{[^}]*\}/g, "");
  css = css.replace(/(^|[{},\s])(html|body)(?=\s*[{,.:#\[\s])/g, "$1.pdoc");
  const ov = document.createElement("div"); ov.id = "print-ov";
  ov.innerHTML = `<div class="pv-bar"><b class="grow">${esc(title)}</b>${noShare ? "" : `<button class="btn primary" data-pvs>📤 PDF / ส่ง LINE</button>`}<button class="btn ${noShare ? "primary" : ""}" data-pvp>${icon("print")} พิมพ์</button><button class="btn" data-pvc>${icon("x")} ปิด</button></div><div class="pv-hint">${noShare ? "กด “พิมพ์” → เลือกเครื่องพิมพ์ หรือบันทึกเป็น PDF" : "มือถือ: กด “📤 PDF / ส่ง LINE” → ดาวน์โหลด / แชร์ไฟล์ PDF หรือส่งเข้ากลุ่ม LINE · คอมพิวเตอร์: กด “พิมพ์”"}</div><div class="pv-wrap"><div class="pv-paper"></div></div><style data-pvpage>${pages.join("")}</style>`;
  document.body.appendChild(ov); document.body.classList.add("printing");
  const root = $(".pv-paper", ov).attachShadow({ mode: "open" });
  root.innerHTML = `<style>:host{display:block}${css}</style><div class="pdoc">${html}</div>`;
  const prevTitle = document.title;
  const close = () => { ov.remove(); document.body.classList.remove("printing"); document.title = prevTitle; window.removeEventListener("keydown", onKey); };
  const onKey = e => { if (e.key === "Escape") close(); }; window.addEventListener("keydown", onKey);
  $("[data-pvc]", ov).onclick = close;
  { const pvs = $("[data-pvs]", ov); if (pvs) pvs.onclick = () => { close(); reportOut(title, html, extraCss); }; }
  $("[data-pvp]", ov).onclick = () => { document.title = title; window.print(); setTimeout(() => { document.title = prevTitle; }, 1500); };
  // ย่อให้พอดีจอมือถือ (เฉพาะตอนดูบนจอ ไม่กระทบตอนพิมพ์)
  const fit = () => { const p = $(".pv-paper", ov); if (!p) return; const w = ov.clientWidth - 24; p.style.zoom = w < 794 ? Math.max(0.35, w / 794) : ""; };
  fit(); window.addEventListener("resize", fit, { once: true });
}
function fileToB64(file, maxDim) {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onerror = () => rej(new Error("อ่านไฟล์ไม่สำเร็จ"));
    rd.onload = () => {
      const url = rd.result;
      if (!/^image\/(png|jpeg|webp)/.test(file.type) || file.size < 900 * 1024) return res({ mime: file.type, data: url.split(",")[1], filename: file.name, url });
      const img = new Image(); img.onload = () => { // ย่อรูปใหญ่ก่อนอัปโหลด (ประหยัดพื้นที่ฐานข้อมูล)
        const sc = Math.min(1, (maxDim || 1800) / Math.max(img.width, img.height)); const c = document.createElement("canvas");
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        const out = c.toDataURL("image/jpeg", .85); res({ mime: "image/jpeg", data: out.split(",")[1], filename: file.name.replace(/\.\w+$/, "") + ".jpg", url: out });
      }; img.onerror = () => res({ mime: file.type, data: url.split(",")[1], filename: file.name, url }); img.src = url;
    };
    rd.readAsDataURL(file);
  });
}

/* ===================== รูปภาพ: ลิงก์, ย่อรูป, กล่องรูปโปรไฟล์, หน้าต่างดูรูป (v2.6) ===================== */
const authUrl = (p, bid) => { bid = bid || S.bid; return "/api/b/" + bid + p + (p.includes("?") ? "&" : "?") + "t=" + encodeURIComponent(tokenFor(bid) || ""); };
function resizeToDataUrl(file, max, q) {
  max = max || 512; q = q || .82;
  return new Promise((res, rej) => {
    if (!/^image\//.test(file.type) && !/\.(heic|heif|jpe?g|png|webp)$/i.test(file.name)) return rej(new Error("กรุณาเลือกไฟล์รูปภาพ"));
    const rd = new FileReader(); rd.onerror = () => rej(new Error("อ่านไฟล์ไม่สำเร็จ"));
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        let m = max, out = "";
        for (let k = 0; k < 4; k++) {
          const sc = Math.min(1, m / Math.max(img.width, img.height)); const c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
          const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          out = c.toDataURL("image/jpeg", q); if (out.length < 380000) break; m = Math.round(m * .7);
        }
        res(out);
      };
      img.onerror = () => rej(new Error("เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่หรือเลือกรูปอื่น"));
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  });
}
/* กล่องเลือกรูป: cur = url รูปเดิม (หรือ "") · คืนค่า get(): undefined = ไม่เปลี่ยน, "" = ลบรูป, dataURL = รูปใหม่ */
const photoBox = (cur, label, round, max) => `<div class="photo-box ${round ? "round" : ""}" data-photobox data-max="${max || 512}">
  <div class="ph" data-ph style="${cur ? `background-image:url('${cur}')` : ""}">${cur ? "" : icon("image", "")}</div>
  <div class="col" style="gap:6px;min-width:0"><div class="bold" style="font-size:13px">${label || "รูปภาพ"}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap"><label class="btn sm">${icon("upload", "")} ${cur ? "เปลี่ยนรูป" : "เลือกรูป / ถ่ายรูป"}<input type="file" accept="image/*" data-phfile hidden></label>
    <button type="button" class="btn sm ghost danger-t" data-phdel ${cur ? "" : "hidden"}>ลบรูป</button></div>
    <div class="muted" style="font-size:11.5px">ระบบย่อรูปให้อัตโนมัติ</div></div></div>`;
function bindPhotoBox(root) {
  const box = $("[data-photobox]", root); if (!box) return () => undefined;
  let val; const ph = $("[data-ph]", box), del = $("[data-phdel]", box);
  $("[data-phfile]", box).onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { val = await resizeToDataUrl(f, +box.dataset.max || 512); ph.style.backgroundImage = `url('${val}')`; ph.innerHTML = ""; del.hidden = false; }
    catch (er) { toast(er.message, "bad"); }
  };
  del.onclick = () => { val = ""; ph.style.backgroundImage = ""; ph.innerHTML = icon("image", ""); del.hidden = true; };
  ph.onclick = () => { const m = /url\(["']?(.*?)["']?\)/.exec(ph.style.backgroundImage); if (m) lightbox([{ url: m[1] }], 0); };
  return () => val;
}
/* หน้าต่างดูรูปเต็มจอ — items = [{url, name, pdf}] */
function lightbox(items, idx) {
  items = items.filter(x => x && x.url); if (!items.length) return;
  let i = Math.max(0, Math.min(idx || 0, items.length - 1));
  const bg = document.createElement("div"); bg.className = "lightbox";
  const draw = () => {
    const it = items[i];
    bg.innerHTML = `<div class="lb-top"><div class="lb-name">${esc(it.name || "")}${items.length > 1 ? ` <span class="muted">(${i + 1}/${items.length})</span>` : ""}</div>
      <a class="lb-btn" href="${it.url}" target="_blank" rel="noopener" title="เปิดแท็บใหม่">${icon("external", "")}</a><button class="lb-btn" data-lbx aria-label="ปิด">${icon("x", "")}</button></div>
      <div class="lb-stage">${items.length > 1 ? `<button class="lb-nav l" data-lbp aria-label="ก่อนหน้า">‹</button>` : ""}<img src="${it.url}" alt="">${items.length > 1 ? `<button class="lb-nav r" data-lbn aria-label="ถัดไป">›</button>` : ""}</div>`;
    $("[data-lbx]", bg).onclick = close;
    const p = $("[data-lbp]", bg), n = $("[data-lbn]", bg);
    if (p) p.onclick = e => { e.stopPropagation(); i = (i - 1 + items.length) % items.length; draw(); };
    if (n) n.onclick = e => { e.stopPropagation(); i = (i + 1) % items.length; draw(); };
  };
  const onKey = e => { if (e.key === "Escape") close(); else if (e.key === "ArrowLeft" && items.length > 1) { i = (i - 1 + items.length) % items.length; draw(); } else if (e.key === "ArrowRight" && items.length > 1) { i = (i + 1) % items.length; draw(); } };
  function close() { bg.remove(); document.removeEventListener("keydown", onKey, true); }
  bg.addEventListener("click", e => { if (e.target === bg || e.target.classList.contains("lb-stage")) close(); });
  let sx = null; bg.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true });
  bg.addEventListener("touchend", e => { if (sx == null || items.length < 2) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) { i = (i + (dx < 0 ? 1 : -1) + items.length) % items.length; draw(); } });
  document.addEventListener("keydown", onKey, true);
  draw(); document.body.appendChild(bg);
}
async function viewRecordImages(rid) {
  try { const r = (await bapi("GET", "/records/" + rid)).record; const imgs = (r.files || []).filter(f => /^image/.test(f.mime));
    if (!imgs.length) return toast("ไม่มีรูปแนบ", "bad"); lightbox(imgs.map(f => ({ url: authUrl("/files/" + f.id), name: f.filename })), 0);
  } catch (e) { toast(e.message, "bad"); }
}
const stockPhoto = i => authUrl("/stock/items/" + i.id + "/photo?v=" + i.photoV);
const empPhoto = e => authUrl("/employees/" + e.id + "/photo?v=" + e.photoV);
const empAvatar = e => e.photoV ? `<span class="avatar" style="background-image:url('${empPhoto(e)}')"></span>` : `<span class="avatar ini">${esc(initials(e.nickname || e.name))}</span>`;
/* จุดสีสาขา / โลโก้สาขา */
const bdotH = (b, style) => b && b.logo ? `<div class="branch-dot logo" style="${style}"><img src="${esc(b.logo)}" alt=""></div>` : `<div class="branch-dot" style="${style}">${esc(b.code || initials(b.name))}</div>`;

/* ===================== date range bar ===================== */
const PRESETS = [["today", "วันนี้"], ["7d", "7 วัน"], ["month", "เดือนนี้"], ["lastmonth", "เดือนก่อน"], ["year", "ปีนี้"], ["custom", "กำหนดเอง"]];
function setPreset(p) {
  const t = today(); let from = S.range.from, to = S.range.to;
  if (p === "today") { from = to = t; } else if (p === "7d") { from = addDays(t, -6); to = t; }
  else if (p === "month") { from = t.slice(0, 8) + "01"; to = t; }
  else if (p === "lastmonth") { const d = addDays(t.slice(0, 8) + "01", -1); from = d.slice(0, 8) + "01"; to = d; }
  else if (p === "year") { from = t.slice(0, 4) + "-01-01"; to = t; }
  S.range = { preset: p, from, to };
}
function rangeBar() {
  return `<div class="row wrap rangebar"><div class="seg">${PRESETS.map(([k, l]) => `<button data-preset="${k}" class="${S.range.preset === k ? "on" : ""}">${l}</button>`).join("")}</div>
    <div class="row ${S.range.preset === "custom" ? "" : "hidden"}" data-custom><input type="date" class="input sm" style="width:150px" data-from value="${S.range.from}"><span class="muted">ถึง</span><input type="date" class="input sm" style="width:150px" data-to value="${S.range.to}"></div>
    <span class="muted small" data-rlabel>${S.range.preset === "custom" ? "" : thDate(S.range.from, true) + " – " + thDate(S.range.to, true)}</span></div>`;
}
function bindRange(root, onChange) {
  $$("[data-preset]", root).forEach(b => { b.onclick = () => { setPreset(b.dataset.preset); onChange(); }; });
  const f = $("[data-from]", root), t = $("[data-to]", root);
  if (f) [f, t].forEach(i => { i.onchange = () => { if (f.value && t.value) { S.range = { preset: "custom", from: f.value <= t.value ? f.value : t.value, to: f.value <= t.value ? t.value : f.value }; onChange(); } }; });
}
const rq = () => `from=${S.range.from}&to=${S.range.to}`;

/* ===================== charts ===================== */
function niceMax(v) { if (v <= 0) return 100; const p = Math.pow(10, Math.floor(Math.log10(v))); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function shortMoney(v) { const a = Math.abs(v); return a >= 1e6 ? (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M" : a >= 1e3 ? (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K" : fmt0(v); }
// กราฟแท่งเปรียบเทียบ (กลุ่มละ 2-3 แท่ง) พร้อม tooltip
function barChart(el, data, series, labelFn, tipLabelFn) {
  const W = Math.max(320, el.clientWidth || 640), H = 250, pl = 46, pr = 8, pt = 12, pb = 28;
  const max = niceMax(Math.max(1, ...data.flatMap(d => series.map(s => d[s.k] || 0))));
  const n = data.length, cw = (W - pl - pr) / Math.max(1, n), gap = Math.max(2, Math.min(10, cw * .22));
  const bw = Math.max(2, Math.min(26, (cw - gap) / series.length - 2));
  const y = v => pt + (H - pt - pb) * (1 - v / max);
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">`;
  for (let i = 0; i <= 4; i++) { const v = max * i / 4, yy = y(v); svg += `<line class="gridline" x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}"/><text class="axis-t" x="${pl - 8}" y="${yy + 4}" text-anchor="end">${shortMoney(v)}</text>`; }
  const every = Math.ceil(n / Math.max(1, Math.floor((W - pl) / 46)));
  data.forEach((d, i) => {
    const gx = pl + i * cw + (cw - (bw + 2) * series.length + 2) / 2;
    series.forEach((s, j) => { const v = d[s.k] || 0; if (v <= 0) return; const x = gx + j * (bw + 2), yy = y(v), h = Math.max(1, H - pb - yy), rr = Math.min(4, bw / 2, h);
      svg += `<path d="M${x},${H - pb} V${yy + rr} Q${x},${yy} ${x + rr},${yy} H${x + bw - rr} Q${x + bw},${yy} ${x + bw},${yy + rr} V${H - pb} Z" fill="${s.color}"/>`; });
    if (i % every === 0) svg += `<text class="axis-t" x="${pl + i * cw + cw / 2}" y="${H - 9}" text-anchor="middle">${esc(labelFn(d, i))}</text>`;
    svg += `<rect data-i="${i}" x="${pl + i * cw}" y="${pt}" width="${cw}" height="${H - pt - pb}" fill="transparent"/>`;
  });
  svg += `<line x1="${pl}" x2="${W - pr}" y1="${H - pb}" y2="${H - pb}" stroke="#d3d8e2"/></svg>`;
  el.innerHTML = `<div class="chart">${svg}<div class="tip hidden"></div></div>`;
  const tip = $(".tip", el), ch = $(".chart", el);
  $$("rect[data-i]", el).forEach(r => {
    r.onmouseenter = r.onmousemove = () => { const i = +r.dataset.i, d = data[i]; r.setAttribute("fill", "rgba(31,111,235,.06)");
      tip.innerHTML = `<div style="font-weight:600;margin-bottom:4px">${esc(tipLabelFn(d))}</div>` + series.map(s => `<div class="tr"><span><i style="background:${s.color}"></i>${s.label}</span><b>${baht(d[s.k] || 0)}</b></div>`).join("");
      tip.classList.remove("hidden"); const bx = ch.getBoundingClientRect(), rb = r.getBoundingClientRect();
      tip.style.left = Math.min(bx.width - 90, Math.max(90, rb.left - bx.left + rb.width / 2)) + "px"; tip.style.top = Math.max(60, 40) + "px"; };
    r.onmouseleave = () => { r.setAttribute("fill", "transparent"); tip.classList.add("hidden"); };
  });
}
function hbars(list, color, limit) {
  if (!list || !list.length) return emptyBox("ยังไม่มีข้อมูลในช่วงนี้");
  const max = Math.max(...list.map(x => x.total), 1), total = list.reduce((a, x) => a + x.total, 0);
  let arr = list.slice(0, limit || 8);
  if (list.length > arr.length) arr.push({ name: "อื่นๆ (" + (list.length - arr.length) + " หมวด)", total: list.slice(arr.length).reduce((a, x) => a + x.total, 0) });
  return arr.map(x => `<div class="hbar" title="${esc(x.name)}: ${baht(x.total)}"><div class="nm">${esc(x.name)}</div><div class="tr"><div class="fl" style="width:${Math.max(1.5, x.total / max * 100)}%;background:${color}"></div></div>
    <div class="v">${baht(x.total)} <span class="muted small">${total ? Math.round(x.total / total * 100) : 0}%</span></div></div>`).join("");
}

/* ===================== shell ===================== */
function shell({ kind, nav, active, title, crumb, headRight }) {
  const app = $("#app");
  const isBranch = kind === "branch";
  const b = isBranch && S.binfo ? S.binfo.branch : null;
  const company = (S.binfo && S.binfo.company) || (S.info && S.info.company) || {};
  const head = isBranch
    ? `<div class="sb-branch">${bdotH(b, `background:${esc(b.color || "#1f6feb")}`)}<div class="grow"><div class="t">${esc(b.name)}</div><div class="s">ระบบบัญชีสาขา</div></div></div><div class="sb-company">${esc(company.name || "")}</div>`
    : `<div class="sb-branch"><div class="branch-dot" style="background:#18212f">${icon("shield")}</div><div class="grow"><div class="t">ผู้ดูแลระบบ</div><div class="s">${esc(S.admin ? S.admin.username : "")}</div></div></div><div class="sb-company">${esc(company.name || "")}</div>`;
  const navHtml = nav.map(n => n.sec ? `<div class="sb-sec">${n.sec}</div>` : `<a class="nav-item ${n.key === active ? "on" : ""}" href="${n.href}">${icon(n.icon)}<span>${n.label}</span>${n.badge ? `<span class="chip">${n.badge}</span>` : ""}</a>`).join("");
  const flag = isBranch && S.adminToken && S.adminBranch === S.bid ? `<div class="admin-flag">${icon("shield", "")}<span>คุณกำลังเปิดบัญชีสาขานี้ในฐานะผู้ดูแลระบบ</span><a href="#/admin/overview" data-backadmin>กลับหน้าผู้ดูแล →</a></div>` : "";
  app.innerHTML = `<div class="shell ${S.navOpen ? "nav-open" : ""}"><div class="scrim" data-scrim></div>
    <aside class="sidebar"><div class="sb-head">${head}</div><nav class="sb-nav">${navHtml}</nav>
      <div class="sb-foot">${isBranch ? `<a class="nav-item" href="#/" data-leave>${icon("logout")}<span>${S.adminToken && S.adminBranch === S.bid ? "ปิดบัญชีสาขานี้" : "ออกจากระบบ"}</span></a>` : `<a class="nav-item" href="#/" data-adminout>${icon("lock")}<span>ออกจากระบบผู้ดูแล</span></a>`}</div></aside>
    <div class="main">${flag}<header class="topbar"><button class="btn ghost icon menu-btn" data-menu aria-label="เมนู">${icon("menu")}</button><div class="grow"><h1>${title}</h1>${crumb ? `<div class="crumb">${crumb}</div>` : ""}</div>${headRight || ""}</header>
      <section class="content" id="content"></section></div></div>`;
  $("[data-menu]").onclick = () => { S.navOpen = !S.navOpen; $(".shell").classList.toggle("nav-open", S.navOpen); };
  $("[data-scrim]").onclick = () => { S.navOpen = false; $(".shell").classList.remove("nav-open"); };
  $$(".nav-item").forEach(a => a.addEventListener("click", () => { S.navOpen = false; }));
  const leave = $("[data-leave]"); if (leave) leave.onclick = e => { e.preventDefault(); leaveBranch(); };
  const ao = $("[data-adminout]"); if (ao) ao.onclick = e => { e.preventDefault(); adminLogout(true); };
  const am = $("[data-adminme]"); if (am) am.onclick = async () => { if (await confirmBox("ออกจากระบบผู้ดูแล (" + esc(S.admin ? S.admin.username : "") + ")?", { okText: "ออกจากระบบ" })) adminLogout(true); };
  const ba = $("[data-backadmin]"); if (ba) ba.onclick = e => { e.preventDefault(); S.adminBranch = null; go("#/admin/overview"); };
  return $("#content");
}

/* ===================== landing & branch login ===================== */
async function renderLanding() {
  const app = $("#app");
  try { S.info = await api("GET", "/api/public/info"); } catch (e) { app.innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="err-box">เชื่อมต่อเซิร์ฟเวอร์ไม่ได้: ${esc(e.message)}</div><button class="btn primary" onclick="location.reload()">ลองใหม่</button></div></div>`; return; }
  const c = S.info.company;
  document.title = c.name + " · ระบบบัญชี";
  const card = b => `<button class="branch-card" data-b="${esc(b.id)}">${bdotH(b, `background:${esc(b.color || "#1f6feb")}`)}
      <div><div class="bname">${esc(b.name)}</div><div class="bmeta">${S.branchTokens[b.id] ? `<span class="chip good">เข้าสู่ระบบอยู่</span>` : icon("lock", "") + " ต้องเข้าสู่ระบบ"}</div></div></button>`;
  const bizs = S.info.businesses || [];
  const cards = bizs.length > 1 ? "" : S.info.branches.map(card).join("");
  const grouped = bizs.length > 1 ? bizs.map(z => `<div class="biz-sec"><div class="biz-head">${bizLogo(z, 40)}<div class="bold">${esc(z.name)}</div></div><div class="branch-grid">${S.info.branches.filter(b => b.businessId === z.id).map(card).join("")}</div></div>`).join("") : "";
  app.innerHTML = `<div class="landing"><div class="landing-inner">
    <div class="landing-head"><div class="brand"><div class="brand-logo">${c.logo ? `<img src="${esc(c.logo)}" alt="">` : esc(initials(c.name))}</div><div><div class="bold" style="font-size:16px">${esc(c.name)}</div><div class="muted small">ระบบบัญชีร้านอาหาร</div></div></div>
      <a class="btn" href="#/admin">${icon("shield")} ผู้ดูแลระบบ (Admin)</a></div>
    <h1>เลือกสาขาเพื่อเข้าสู่ระบบบัญชี</h1><p class="lead">แต่ละสาขามีบัญชี สต็อก และเงินเดือนแยกกัน — แตะสาขา เลือกชื่อของคุณ แล้วกดรหัส PIN</p>
    ${grouped ? grouped : cards ? `<div class="branch-grid">${cards}</div>` : `<div class="empty-hero">${icon("building")}<h3 style="margin:8px 0 4px">ยังไม่มีสาขา</h3><div>เข้าสู่ระบบผู้ดูแล (Admin) เพื่อสร้างสาขาแรกของร้าน</div><div style="margin-top:16px"><a class="btn primary" href="#/admin">${icon("shield")} ไปหน้าผู้ดูแลระบบ</a></div></div>`}
    <div class="footer-note">ข้อมูลทุกสาขาเข้ารหัสผ่าน · รหัสผ่านถูกเก็บแบบเข้ารหัสทางเดียว (scrypt) · เวอร์ชัน ${esc(S.info.build)}</div></div></div>`;
  $$("[data-b]").forEach(btn => { btn.onclick = () => { const b = S.info.branches.find(x => x.id === btn.dataset.b); if (S.branchTokens[b.id]) go("#/b/" + b.id + "/home"); else branchLogin(b); }; });
}
/* ===== v3.9 แป้นตัวเลขบนจอ (ไม่เด้งคีย์บอร์ด) ===== */
function pinPad(box, { maxLen = 6, minLen = 4, hint = "", onSubmit, autoLen = 0 }) {
  let v = "", busy = false;
  box.innerHTML = `<div class="pp"><div class="pp-dots" data-dots></div><div class="pp-msg" data-msg>${hint}</div>
    <div class="pp-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join("")}<button type="button" class="pp-fn" data-k="del" aria-label="ลบ">⌫</button><button type="button" data-k="0">0</button><button type="button" class="pp-ok" data-k="ok" aria-label="ตกลง">${icon("check")}</button></div></div>`;
  const dots = () => { const n = Math.max(maxLen > 8 ? Math.max(v.length, 4) : maxLen, v.length);
    $("[data-dots]", box).innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < v.length ? "on" : ""}"></i>`).join(""); $("[data-k=ok]", box).disabled = v.length < minLen || busy; };
  const err = msg => { $("[data-msg]", box).innerHTML = `<span class="neg">${esc(msg)}</span>`; const d = $("[data-dots]", box); d.classList.remove("shake"); void d.offsetWidth; d.classList.add("shake"); v = ""; dots(); };
  const submit = async () => { if (busy || v.length < minLen) return; busy = true; dots(); box.classList.add("busy");
    try { await onSubmit(v, err); } catch (e) { err(e.message); } finally { busy = false; box.classList.remove("busy"); if (box.isConnected) dots(); } };
  const press = k => { if (busy) return; if (k === "del") v = v.slice(0, -1); else if (k === "ok") return submit(); else if (v.length < maxLen) v += k; $("[data-msg]", box).innerHTML = hint; dots(); if (autoLen && v.length === autoLen) submit(); };
  $$("[data-k]", box).forEach(b => { b.onclick = () => press(b.dataset.k); });
  const kd = e => { if (!box.isConnected) return document.removeEventListener("keydown", kd); if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("del"); else if (e.key === "Enter") press("ok"); else return; e.preventDefault(); };
  document.addEventListener("keydown", kd); dots();
  return { clear: () => { v = ""; dots(); }, error: err };
}
const profAv = (p, size) => `<span class="pf-av" style="width:${size}px;height:${size}px;font-size:${Math.round(size / 2.6)}px">${p.photo ? `<img src="/api/public/emp/${esc(p.id)}/photo?v=${p.photo}" alt="" loading="lazy">` : esc(initials(p.name))}</span>`;
const LEGACY_LOGIN = !!navigator.webdriver; // ทางเข้าสำรอง (รหัสสาขา / ชื่อผู้ใช้) เฉพาะชุดทดสอบอัตโนมัติ — ผู้ใช้จริงเข้าด้วยชื่อพนักงาน + PIN เท่านั้น
function branchLogin(b) {
  const lk = "lastProfile:" + b.id; let last = ""; try { last = localStorage.getItem(lk) || ""; } catch (e) {}
  const m = openModal({ title: "เข้าสู่ระบบสาขา", size: "", body: `<div class="login-brand">${bdotH(b, `background:${esc(b.color || "#1f6feb")}`)}<div><div class="bold">${esc(b.name)}</div><div class="muted small" data-sub>เลือกชื่อของคุณ</div></div></div><div data-step><div class="muted small" style="padding:20px;text-align:center">กำลังโหลด…</div></div>` });
  const step = $("[data-step]", m.el), sub = t => { $("[data-sub]", m.el).textContent = t; };
  let profiles = [];
  const done = async (r, extra, viaProfile) => {
    S.branchTokens[b.id] = r.token; saveBT(); S._lastPw = r.mustChange ? extra : null; S.bid = null; S.binfo = null; m.close();
    if (viaProfile && r.needPin && r.user) await pinSetup({ token: r.token, name: r.user.name || r.user.username, first: true });
    go("#/b/" + b.id + "/home"); };
  const back = `<button type="button" class="btn ghost sm" data-back>← เปลี่ยนคน</button>`;
  const bindBack = () => { $("[data-back]", step).onclick = pickStep; };
  const pickStep = () => { sub("เลือกชื่อของคุณ");
    const list = profiles.slice().sort((x, y) => (y.id === last) - (x.id === last));
    step.innerHTML = (list.length ? `<div class="pf-grid">${list.map(p => `<button type="button" class="pf-tile ${p.id === last ? "last" : ""} ${p.hasPin ? "" : "nopin"}" data-pf="${esc(p.id)}">${profAv(p, 60)}<span class="pf-n">${esc(p.name)}${p.position ? `<small>${esc(p.position)}</small>` : ""}</span></button>`).join("")}</div>`
      : `<div class="empty-hero" style="padding:24px 10px">${icon("users")}<h3 style="margin:8px 0 4px">ยังไม่มีพนักงานที่เข้าใช้ระบบได้</h3><div class="small">ผู้ดูแลเปิดได้ที่เมนู <b>พนักงาน</b> → แก้ไขพนักงาน → ติ๊ก <b>“เปิดให้เข้าใช้ระบบ”</b> เลือกสิทธิ์ และตั้ง PIN</div></div>`)
      + (LEGACY_LOGIN ? `<div class="row" style="justify-content:center;gap:12px;margin-top:8px;font-size:11px"><button type="button" class="btn ghost sm" data-pf="__mgr">test: รหัสสาขา</button><a href="#" data-classic>test: ชื่อผู้ใช้</a></div>` : "");
    $$("[data-pf]", step).forEach(x => { x.onclick = () => x.dataset.pf === "__mgr" ? mgrStep() : userStep(profiles.find(p => p.id === x.dataset.pf)); });
    const cl = $("[data-classic]", step); if (cl) cl.onclick = e => { e.preventDefault(); classicStep(); }; };
  const userStep = p => { sub("ใส่รหัส PIN");
    if (!p.hasPin) { step.innerHTML = `<div class="pf-head">${profAv(p, 72)}<div class="bold">${esc(p.name)}</div></div><div class="info-box" style="margin:14px 0">ยังไม่ได้ตั้ง PIN — แจ้งหัวหน้าให้ตั้ง PIN ที่เมนู <b>พนักงาน</b></div><div style="text-align:center">${back}</div>`; bindBack(); return; }
    step.innerHTML = `<div class="pf-head">${profAv(p, 72)}<div class="bold" style="font-size:17px">${esc(p.name)}</div></div><div data-pad></div><div style="text-align:center">${back}</div>`; bindBack();
    pinPad($("[data-pad]", step), { hint: "กดรหัส PIN ของคุณ", autoLen: 6, onSubmit: async (pin, err) => {
      try { const r = await api("POST", "/api/branch/login", { branchId: b.id, employeeId: p.id, pin }, { noRedirect: true }); try { localStorage.setItem(lk, p.id); } catch (e) {} await done(r); } catch (e) { err(e.message); } } }); };
  // ทางเข้าสำรองสำหรับชุดทดสอบเท่านั้น (ไม่แสดงให้ผู้ใช้จริง)
  const mgrStep = () => { sub("ผู้จัดการสาขา · ใส่รหัสสาขา");
    step.innerHTML = `<div class="pf-head"><span class="pf-av" style="width:64px;height:64px">${icon("key")}</span><div class="bold">ผู้จัดการสาขา</div></div><div data-pad></div>
      <div class="row" style="justify-content:space-between;margin-top:4px">${back}<a href="#" class="small muted" data-kb>รหัสมีตัวอักษร? ใช้แป้นพิมพ์</a></div>`; bindBack();
    const login = async pw => { const r = await api("POST", "/api/branch/login", { branchId: b.id, password: pw }, { noRedirect: true }); await done(r); };
    pinPad($("[data-pad]", step), { maxLen: 20, minLen: 1, hint: "กดรหัสผ่านสาขา", onSubmit: async (pw, err) => { try { await login(pw); } catch (e) { err(e.message); } } });
    $("[data-kb]", step).onclick = e => { e.preventDefault();
      $("[data-pad]", step).innerHTML = `<div data-err></div><form data-f class="stack" style="margin:10px 0"><label class="field"><span>รหัสผ่านสาขา</span>${pwInput("password", "")}</label><button class="btn primary" style="width:100%;height:42px">${icon("lock")} เข้าสู่ระบบ</button></form>`;
      e.target.remove(); bindPwEyes(step); $("[name=password]", step).focus();
      $("[data-f]", step).onsubmit = async ev => { ev.preventDefault(); const btn = $("button.primary", step);
        try { await withBtn(btn, () => login($("[name=password]", step).value)); } catch (er) { $("[data-err]", step).innerHTML = `<div class="err-box">${esc(er.message)}</div>`; } }; }; };
  const classicStep = () => { sub("ใส่ชื่อผู้ใช้และรหัสผ่าน"); let lastUser = ""; try { lastUser = localStorage.getItem("lastUser") || ""; } catch (e) {}
    step.innerHTML = `<div data-err></div><form data-f class="stack"><label class="field"><span>ชื่อผู้ใช้ (User)</span><input class="input" name="username" value="${esc(lastUser)}" autocomplete="username" autocapitalize="off"></label>
      <label class="field"><span>รหัสผ่าน</span>${pwInput("password", "••••••")}</label><button class="btn primary" style="width:100%;height:42px">${icon("lock")} เข้าสู่ระบบ</button></form><div style="margin-top:10px">${back.replace("เปลี่ยนคน", "กลับไปเลือกชื่อ")}</div>`;
    bindPwEyes(step); bindBack();
    $("[data-f]", step).onsubmit = async e => { e.preventDefault(); const btn = $("button.primary", step), f = formData(step);
      try { await withBtn(btn, async () => { const r = await api("POST", "/api/branch/login", { branchId: b.id, username: f.username.trim(), password: f.password }, { noRedirect: true });
        try { localStorage.setItem("lastUser", f.username.trim()); } catch (e2) {} await done(r, f.password); }); }
      catch (err) { $("[data-err]", step).innerHTML = `<div class="err-box">${esc(err.message)}</div>`; } }; };
  api("GET", "/api/public/branches/" + b.id + "/profiles").then(r => { profiles = r.profiles; pickStep(); }).catch(() => classicStep());
}
// ตั้ง / เปลี่ยน PIN (กด 2 รอบ) — first: หลังเข้าครั้งแรกด้วยรหัสผ่าน
function pinSetup({ token, name, first, hasPin }) {
  return new Promise(res => {
    const m = openModal({ title: hasPin ? "เปลี่ยนรหัส PIN" : "ตั้งรหัส PIN เข้าใช้งาน", onClose: () => res(false), body: `<div class="muted small" style="text-align:center" data-t></div><div data-pad></div>${first ? `<div style="text-align:center"><a href="#" class="small muted" data-skip>ข้ามไปก่อน</a></div>` : ""}` });
    const t = x => { $("[data-t]", m.el).innerHTML = x; }; let oldPin = "", p1 = "";
    const ask1 = () => { t(`${name ? esc(name) + " · " : ""}ตั้งรหัส PIN ตัวเลข <b>4–6 หลัก</b> สำหรับเข้าระบบครั้งต่อไป`);
      pinPad($("[data-pad]", m.el), { hint: "PIN ใหม่", onSubmit: async v => { p1 = v; ask2(); } }); };
    const ask2 = () => { t("กด PIN เดิมอีกครั้งเพื่อยืนยัน");
      pinPad($("[data-pad]", m.el), { hint: "ยืนยัน PIN", autoLen: p1.length, onSubmit: async (v, err) => { if (v !== p1) { err("PIN ไม่ตรงกัน ลองใหม่"); setTimeout(ask1, 900); return; }
        await api("POST", "/api/user/pin", { pin: v, oldPin }, { token }); toast("ตั้ง PIN แล้ว — ครั้งหน้าเลือกชื่อแล้วกด PIN ได้เลย"); m.close(); res(true); } }); };
    if (hasPin) { t("กด PIN ปัจจุบัน"); pinPad($("[data-pad]", m.el), { hint: "PIN ปัจจุบัน", onSubmit: async v => { oldPin = v; ask1(); } }); } else ask1();
    const sk = $("[data-skip]", m.el); if (sk) sk.onclick = e => { e.preventDefault(); m.close(); };
  });
}
// ผู้ใช้เข้าครั้งแรก / ถูกรีเซ็ตรหัส → ต้องตั้งรหัสใหม่ก่อนใช้งาน
function userForceChange(bid) {
  const app = $("#app");
  app.innerHTML = `<div class="auth-wrap"><div class="auth-card" style="max-width:440px"><div class="auth-icon">${icon("key")}</div><h2>ตั้งรหัสผ่านใหม่ก่อนใช้งาน</h2><p>สวัสดี ${esc(S.binfo.me.name)} — เพื่อความปลอดภัย กรุณาตั้งรหัสผ่านของคุณเอง</p><div data-err></div>
    <form data-f class="stack">${S._lastPw ? "" : `<label class="field"><span>รหัสผ่านปัจจุบัน (ที่ได้รับจากผู้ดูแล)</span>${pwInput("oldPassword", "", "current-password")}</label>`}
    <label class="field"><span>รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</span>${pwInput("newPassword", "", "new-password")}</label><label class="field"><span>ยืนยันรหัสผ่านใหม่</span>${pwInput("confirm", "", "new-password")}</label>
    <button class="btn primary">${icon("check")} บันทึกและเข้าใช้งาน</button></form><div style="text-align:center;margin-top:16px"><a href="#/" class="small" data-out>← ออก</a></div></div></div>`;
  bindPwEyes(app);
  $("[data-out]", app).onclick = e => { e.preventDefault(); leaveBranch(); };
  $("[data-f]", app).onsubmit = async e => { e.preventDefault(); const f = formData(app); const btn = $("button.primary", app);
    if (f.newPassword !== f.confirm) { $("[data-err]", app).innerHTML = `<div class="err-box">ยืนยันรหัสผ่านไม่ตรงกัน</div>`; return; }
    try { await withBtn(btn, async () => { await api("POST", "/api/user/change-password", { oldPassword: S._lastPw || f.oldPassword, newPassword: f.newPassword }, { token: tokenFor(bid) });
      S._lastPw = null; S.binfo = null; S.bid = null; toast("ตั้งรหัสผ่านใหม่แล้ว"); go("#/b/" + bid + "/home"); }); }
    catch (err) { $("[data-err]", app).innerHTML = `<div class="err-box">${esc(err.message)}</div>`; } };
}
/* ===== บัญชีของฉัน: รูปโปรไฟล์ + ออกจากระบบ (v2.8) ===== */
const meAvatar = (me, b, big) => { const src = me.photo || (me.kind !== "user" && b && b.logo) || "";
  return src ? `<div class="av ${big ? "big" : ""} img" style="background-image:url('${esc(src)}')"></div>` : `<div class="av ${big ? "big" : ""}" style="${b && b.color ? "background:" + esc(b.color) : ""}">${esc(initials(me.name))}</div>`; };
function meMenu() {
  const me = S.binfo.me, b = S.binfo.branch, asAdmin = S.adminToken && S.adminBranch === S.bid;
  const role = me.kind === "user" ? "ผู้ใช้: " + esc(me.username) : asAdmin ? "ผู้ดูแลระบบ" : "ผู้จัดการ (รหัสสาขา)";
  const m = openModal({ title: "บัญชีของฉัน", body: `<div class="me-card"><div data-meav>${meAvatar(me, b, true)}</div><div class="me-name">${esc(me.name)}</div><div class="muted">${role}</div><div class="muted small">${esc(b.name)}</div></div>
    ${me.canPhoto ? `<div style="margin-top:14px">${photoBox(me.photo || "", "รูปโปรไฟล์ของฉัน", true, 400)}</div><button class="btn" data-mesave style="width:100%;margin-top:8px" hidden>${icon("check")} บันทึกรูปโปรไฟล์</button>`
      : `<div class="muted small" style="text-align:center;margin-top:10px">${asAdmin ? "" : "รูปที่แสดงคือโลโก้สาขา — เปลี่ยนได้ที่ Admin → จัดการสาขา"}</div>`}
    <button class="btn danger me-out" data-meout>${icon("logout")} ${asAdmin ? "ปิดบัญชีสาขานี้ (กลับหน้าผู้ดูแล)" : "ออกจากระบบ"}</button>`, foot: `<button class="btn" data-close>ปิด</button>` });
  if (me.canPhoto) { const get = bindPhotoBox(m.el), sv = $("[data-mesave]", m.el);
    $("[data-phfile]", m.el).addEventListener("change", () => setTimeout(() => { sv.hidden = false; }, 300)); $("[data-phdel]", m.el).addEventListener("click", () => { sv.hidden = false; });
    sv.onclick = () => withBtn(sv, async () => { const v = get(); if (v === undefined) return; await api("POST", "/api/user/photo", { photo: v }, { token: tokenFor(S.bid) }); me.photo = v; toast("บันทึกรูปโปรไฟล์แล้ว"); m.close(); render(); }).catch(() => {}); }
  $("[data-meout]", m.el).onclick = () => { m.close(); leaveBranch(); };
}
async function leaveBranch() {
  const bid = S.bid;
  if (S.adminToken && S.adminBranch === bid) { S.adminBranch = null; go("#/admin/overview"); return; }
  const t = S.branchTokens[bid]; delete S.branchTokens[bid]; saveBT();
  if (t) api("POST", "/api/logout", null, { token: t, noRedirect: true }).catch(() => {});
  S.binfo = null; S.bid = null; go("#/");
}

/* ===================== branch area ===================== */
const TYPE = {
  income: { th: "รายรับ", new: "บันทึกรายรับ", party: "ลูกค้า / ที่มา", cat: "income_category", icon: "income", color: "var(--income)", chip: "t-income", doc: "ใบสำคัญรับ" },
  expense: { th: "รายจ่าย", new: "บันทึกรายจ่าย", party: "ผู้ขาย / ร้านค้า", cat: "expense_category", icon: "expense", color: "var(--expense)", chip: "t-expense", doc: "ใบสำคัญจ่าย" },
  invest: { th: "สินทรัพย์ / งบลงทุน", new: "บันทึกสินทรัพย์", party: "ผู้ขาย / ร้านค้า", cat: "invest_category", icon: "invest", color: "var(--invest)", chip: "t-invest", doc: "ใบสำคัญจ่าย (สินทรัพย์)" }
};
// หน้าเลือกงาน (สำหรับพนักงานที่ไม่ใช่ผู้ดูแลเต็ม)
const START_HINT = { pos: "ขายของหน้าร้าน รับเงิน", posorders: "ดูคิว ยืนยันออเดอร์ออนไลน์", posonline: "ลิงก์สั่งกลุ่ม / นอกร้าน", stock: "เบิกของ แจ้งของเสีย รายการที่จะซื้อ", income: "บันทึกรายรับ", expense: "บันทึกรายจ่าย", attendance: "ดูเวลาเข้า-ออกงาน", leave: "ขาด-ลา", approvals: "รายการรอคุณอนุมัติ" };
function startChoices() { return branchNav().filter(n => !n.sec && n.show !== false && BRANCH_PAGES[n.key] && !["password", "start"].includes(n.key) && pageAllowed(n.key)); }
function branchNav() {
  const b = "#/b/" + S.bid + "/";
  const all = [{ key: "start", label: "เลือกงาน", icon: "dashboard", show: !!(S.binfo && !S.binfo.full) },
    { key: "dashboard", label: "ภาพรวม", icon: "dashboard" },
    { key: "approvals", label: "รออนุมัติ", icon: "approve", show: anyApprover(), badge: S.pending && S.pending.total },
    { sec: "บัญชี" }, { key: "income", label: "รายรับ", icon: "income" }, { key: "expense", label: "รายจ่าย", icon: "expense" },
    { key: "invest", label: "สินทรัพย์ / งบลงทุน", icon: "invest" }, { key: "partners", label: "คู่ค้า (ผู้ซื้อ / ผู้ขาย)", icon: "users", show: canView(["income", "expense", "invest"]) }, { key: "ledger", label: "สมุดบัญชี / รายงาน", icon: "ledger" },
    { key: "accounts", label: "เงินในบัญชี / ยอดคงเหลือ", icon: "wallet" }, { key: "statements", label: "งบการเงิน (P&L / BS)", icon: "report" },
    { sec: "POS ขายหน้าร้าน", show: posOn() }, { key: "pos", label: "ขายหน้าร้าน", icon: "cash", show: posOn() && canView("pos") }, { key: "posorders", label: "ออเดอร์ / คิว", icon: "list", show: posOn() && canView("pos") }, { key: "posonline", label: "สั่งออนไลน์ / กลุ่ม", icon: "link", show: posOn() && canView("pos") },
    { key: "posmenu", label: "เมนู & ตั้งค่า POS", icon: "settings", show: posOn() && canView("pos_admin") }, { key: "posreport", label: "รายงานขาย POS", icon: "report", show: posOn() && canView("pos_admin") },
    { sec: "สต็อก" }, { key: "stock", label: "สต็อกสินค้า", icon: "stock", badge: approver("stock") && S.pending && S.pending.stock },
    { key: "prices", label: "ราคาวัตถุดิบ (กราฟ)", icon: "report", show: priceOk() },
    { sec: "บุคลากร" }, { key: "employees", label: "พนักงาน", icon: "users" }, { key: "payroll", label: "เงินเดือน & สลิป", icon: "payroll" },
    { key: "leave", label: "ขาด-ลา", icon: "calendar", badge: approver("leave") && S.pending && S.pending.leave },
    { key: "advance", label: "เบิกเงินล่วงหน้า", icon: "cash", badge: approver("advance") && S.pending && S.pending.advance },
    { key: "attendance", label: "ลงเวลา / เช็คอิน", icon: "clock" },
    { sec: "บัตรเครดิต" }, { key: "cards", label: "บัตรเครดิต & ผ่อนชำระ", icon: "wallet", badge: S.pending && S.pending.cards },
    { sec: "ตั้งค่า" }, { key: "settings", label: "หมวด & ช่องทาง", icon: "settings" }, { key: "log", label: "Log การใช้งาน", icon: "history" },
    { key: "password", label: S.binfo && S.binfo.me.employeeId ? "เปลี่ยน PIN ของฉัน" : S.binfo && S.binfo.me.kind === "user" ? "เปลี่ยนรหัสผ่านของฉัน" : "เปลี่ยนรหัสผ่านสาขา", icon: "key", show: true }];
  const vis = all.filter(n => (n.sec && n.show !== false) || (!n.sec && (n.show !== undefined ? n.show : canView(n.key)))).map(n => n.sec ? n : { ...n, href: b + n.key });
  return vis.filter((n, i) => !n.sec || (vis[i + 1] && !vis[i + 1].sec)); // ซ่อนหัวข้อที่ไม่มีเมนู
}
const BRANCH_PAGES = {};
BRANCH_PAGES.start = { title: () => "เลือกงาน", nav: "start", async render(c) {
  posStopTimers && posStopTimers();
  const ch = startChoices(), main = ["pos", "stock"], sorted = ch.filter(n => main.includes(n.key)).sort((a, b) => main.indexOf(a.key) - main.indexOf(b.key)).concat(ch.filter(n => !main.includes(n.key)));
  c.innerHTML = `<div class="start-wrap"><div class="start-hi">สวัสดีครับ คุณ${esc(S.binfo.me.name)} 👋</div><div class="muted" style="margin-bottom:16px">วันนี้จะเข้าไปทำอะไร?</div>
    <div class="start-grid">${sorted.map((n, i) => `<a class="start-tile ${i < 2 && main.includes(n.key) ? "big" : ""}" href="#/b/${S.bid}/${n.key}">${icon(n.icon || "list")}<b>${esc(n.label)}</b>${START_HINT[n.key] ? `<span>${START_HINT[n.key]}</span>` : ""}${n.badge ? `<em>${n.badge}</em>` : ""}</a>`).join("")}</div></div>`;
} };
const posOn = () => !!(S.binfo && S.binfo.posEnabled);
const POS_PAGE_PERM = { pos: "pos", posorders: "pos", posonline: "pos", posmenu: "pos_admin", posreport: "pos_admin" };
const priceOk = () => !!(S.binfo && (S.binfo.full || approver("stock") || canView("expense")));
const pageAllowed = p => p === "partners" ? canView(["income", "expense", "invest"]) : p === "price" + "s" ? priceOk() : p === "password" || (p === "start" && S.binfo && !S.binfo.full) || (p === "approvals" ? anyApprover() : POS_PAGE_PERM[p] ? posOn() && canView(POS_PAGE_PERM[p]) : canView(p));
async function refreshPending() { try { S.pending = anyApprover() || canView("cards") ? await bapi("GET", "/approvals/count") : null; } catch (e) { S.pending = null; } }
async function renderBranch(bid, page, rest) {
  if (!tokenFor(bid)) { S.info = S.info || await api("GET", "/api/public/info").catch(() => null); go("#/"); const b = S.info && S.info.branches.find(x => x.id === bid); if (b) setTimeout(() => branchLogin(b), 60); return; }
  if (S.bid !== bid || !S.binfo) {
    S.bid = bid; S.binfo = null; S.lists = null; S.stockItems = null; S.emps = null;
    try { S.binfo = await bapi("GET", "/info"); if (!S.binfo.me.mustChange) S.lists = (await bapi("GET", "/lists")).lists; } catch (e) { if (e.status !== 401) $("#app").innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="err-box">${esc(e.message)}</div><a class="btn" href="#/">กลับหน้าแรก</a></div></div>`; return; }
  }
  if (S.binfo.me.mustChange) return userForceChange(bid);
  if (page === "home" && startChoices().length > 1 && !S.binfo.full) { location.replace("#/b/" + bid + "/start"); return; } // พนักงาน: ให้เลือกก่อนว่าจะทำอะไร
  if (page === "home" || !BRANCH_PAGES[page] || !pageAllowed(page)) {
    const first = branchNav().find(n => !n.sec && n.key !== "password" && BRANCH_PAGES[n.key]);
    if (page !== "home" && BRANCH_PAGES[page]) toast("คุณไม่มีสิทธิ์เข้าเมนูนี้", "bad");
    location.replace("#/b/" + bid + "/" + (first ? first.key : "password")); return;
  }
  await refreshPending();
  document.title = S.binfo.branch.name + " · ระบบบัญชี";
  const P = BRANCH_PAGES[page];
  const me = S.binfo.me;
  const c = shell({ kind: "branch", nav: branchNav(), active: P.nav || page, title: P.title(rest), crumb: S.binfo.branch.name,
    headRight: `<button class="user-chip" data-me title="บัญชีของฉัน / ออกจากระบบ">${meAvatar(me, S.binfo.branch)}<span>${esc(me.name)}</span>${icon("chevron-down", "")}</button>` });
  const meBtn = $("[data-me]"); if (meBtn) meBtn.onclick = () => meMenu();
  try { await P.render(c, rest); } catch (e) { if (e.status !== 401) c.innerHTML = `<div class="err-box">${esc(e.message)}</div>`; }
}
async function loadStockItems(force) { if (!S.stockItems || force) S.stockItems = (await bapi("GET", "/stock/items")).items; return S.stockItems; }
const listNames = k => (S.lists && S.lists[k] ? S.lists[k].map(x => x.name) : []);
const isCreditChannel = n => !!(S.lists && S.lists.payment_channel.find(x => x.name === n && x.isCredit));
// สิทธิ์ของผู้ใช้ในสาขาปัจจุบัน (เซิร์ฟเวอร์ตรวจซ้ำทุก API)
const LVL = { none: 0, view: 1, edit: 2 };
const permOf = m => (S.binfo && S.binfo.perms && S.binfo.perms[m]) || "none";
const canView = m => (Array.isArray(m) ? m : [m]).some(x => LVL[permOf(x)] >= 1);
const canEdit = m => (Array.isArray(m) ? m : [m]).some(x => LVL[permOf(x)] >= 2);
const approver = k => !!(S.binfo && S.binfo.approve && S.binfo.approve[k]);
const anyApprover = () => approver("stock") || approver("leave") || approver("advance");

/* ---------- dashboard ---------- */
BRANCH_PAGES.dashboard = { title: () => "ภาพรวม", async render(c) {
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>ภาพรวมธุรกิจ</h2><div class="muted small">สรุปรายรับ รายจ่าย และกำไรของสาขา</div></div>${rangeBar()}</div><div data-body><div class="boot" style="height:300px"><div class="spinner"></div></div></div>`;
  bindRange(c, () => BRANCH_PAGES.dashboard.render(c));
  const s = await bapi("GET", "/summary?" + rq());
  const t = s.totals, p = s.previous;
  const dl = (cur, prev, goodUp) => { const v = pct(cur, prev); if (v === null) return `<span class="muted">ไม่มีข้อมูลช่วงก่อนหน้า</span>`; const up = v >= 0; return `<span class="delta ${(up === goodUp) ? "up" : "down"}">${up ? "▲" : "▼"} ${Math.abs(v)}%</span><span>จากช่วงก่อนหน้า</span>`; };
  const dueIn = s.due.filter(d => d.type === "income"), dueOut = s.due.filter(d => d.type !== "income");
  const tdy = today();
  const dueRow = d => { const late = d.dueDate < tdy; return `<div class="list-row click" data-open="${d.id}" data-type="${d.type}" style="cursor:pointer"><div class="grow"><div class="bold">${esc(d.party || d.description || d.docNo)}</div><div class="muted small">${esc(d.docNo)} · ${esc(d.paymentChannel)}</div></div>
    <div style="text-align:right"><div class="bold num">${baht(d.total)}</div><span class="chip ${late ? "bad" : "warn"}">${late ? "เลยกำหนด" : "ครบ"} ${thDate(d.dueDate, true)}</span></div></div>`; };
  $("[data-body]", c).innerHTML = `
    <div class="kpis">
      <div class="card kpi"><div class="lbl"><i style="background:var(--income)"></i>รายรับ</div><div class="val">${baht(t.income)}</div><div class="sub">${dl(t.income, p.income, true)}</div></div>
      <div class="card kpi"><div class="lbl"><i style="background:var(--expense)"></i>รายจ่าย</div><div class="val">${baht(t.expense)}</div><div class="sub">${dl(t.expense, p.expense, false)}</div></div>
      <div class="card kpi click" data-netinfo title="ดูวิธีคิด"><div class="lbl"><i style="background:${t.net >= 0 ? "var(--good)" : "var(--bad)"}"></i>กำไร (ขาดทุน) สุทธิ <span class="muted small">รวมสต็อก ⓘ</span></div><div class="val ${t.net < 0 ? "neg" : ""}">${baht(t.net)}</div><div class="sub"><span>รับ−จ่าย ${baht(t.cashNet)}</span><span>· สต็อก ${t.stockAdj >= 0 ? "+" : ""}${baht(t.stockAdj)}</span><span>· อัตรากำไร ${t.margin}%</span>${t.stockPending ? `<span class="warn-t">· สต็อกรออนุมัติ ${t.stockPending} (ยังไม่นับ)</span>` : ""}</div></div>
      <div class="card kpi"><div class="lbl"><i style="background:var(--invest)"></i>สินทรัพย์ / งบลงทุน</div><div class="val">${baht(t.invest)}</div><div class="sub"><span>มูลค่าสต็อกคงเหลือ ${baht(s.stock.value)}</span></div></div>
    </div>
    ${moneyFlowCard(s)}
    ${s.cardBills && s.cardBills.length ? `<div class="card" style="margin-bottom:14px;border-color:#f5c2bd"><div class="card-h"><h3 class="grow">${icon("wallet", "").replace("<svg", '<svg style="width:17px;height:17px;vertical-align:-3px"')} บัตรเครดิต / งวดผ่อน ที่ต้องชำระ (ภายใน 7 วัน / เลยกำหนด)</h3><a class="btn sm primary" href="#/b/${S.bid}/cards">ไปชำระบิล</a></div>
      <div class="card-b flush">${s.cardBills.map(b => `<div class="list-row"><div class="grow"><div class="bold">${esc(b.card)}</div><div class="muted small">${b.count} รายการ</div></div><span class="chip ${b.overdue ? "bad" : "warn"}">${b.overdue ? "เลยกำหนด" : "ครบ"} ${thDate(b.dueDate, true)}</span><b class="num">${baht(b.total)}</b></div>`).join("")}</div></div>` : ""}
    ${avgCard(s)}
    ${channelCard(s)}
    <div class="dash-grid">
      <div class="card"><div class="card-h"><h3 class="grow">รายรับ – รายจ่าย ${s.group === "month" ? "รายเดือน" : "รายวัน"}</h3><div class="legend"><span><i style="background:#257de0"></i>รายรับ</span><span><i style="background:#f47230"></i>รายจ่าย</span></div></div><div class="card-b" data-chart></div></div>
      <div class="card"><div class="card-h"><h3 class="grow">ค้างรับ / ค้างจ่าย</h3><span class="muted small">ทุกช่วงเวลา</span></div>
        <div class="card-b flush" style="max-height:330px;overflow:auto">
          ${!s.due.length ? emptyBox("ไม่มีรายการค้างชำระ", "check") : ""}
          ${dueIn.length ? `<div class="sb-sec" style="padding:10px 18px 4px">ค้างรับ ${baht(dueIn.reduce((a, d) => a + d.total, 0))}</div>${dueIn.map(dueRow).join("")}` : ""}
          ${dueOut.length ? `<div class="sb-sec" style="padding:10px 18px 4px">ค้างจ่าย ${baht(dueOut.reduce((a, d) => a + d.total, 0))}</div>${dueOut.map(dueRow).join("")}` : ""}
        </div></div>
    </div>
    <div class="dash-grid even">
      <div class="card"><div class="card-h"><h3 class="grow">รายจ่ายตามหมวด</h3></div><div class="card-b">${hbars(s.expenseByCategory, "#f47230")}</div></div>
      <div class="card"><div class="card-h"><h3 class="grow">รายรับตามหมวด</h3></div><div class="card-b">${hbars(s.incomeByCategory, "#257de0")}</div></div>
    </div>
    <div class="dash-grid even">
      <div class="card"><div class="card-h"><h3 class="grow">สต็อกใกล้หมด</h3><a class="btn sm" href="#/b/${S.bid}/stock">ดูสต็อก</a></div><div class="card-b flush">
        ${s.stock.lowItems.length ? s.stock.lowItems.map(i => `<div class="list-row"><div class="grow bold">${esc(i.name)}</div><span class="chip ${i.qty <= 0 ? "bad" : "warn"}">เหลือ ${qtyTxt(i, i.qty)}</span><span class="muted small">จุดสั่งซื้อ ${qtyTxt(i, i.minQty)}</span></div>`).join("") : emptyBox(s.stock.items ? "สต็อกทุกรายการยังเพียงพอ" : "ยังไม่มีสินค้าในสต็อก", "stock")}</div></div>
      <div class="card"><div class="card-h"><h3 class="grow">เอกสารล่าสุด</h3></div><div class="card-b flush">
        ${s.recent.length ? s.recent.map(r => `<div class="list-row" data-open="${r.id}" data-type="${r.type}" style="cursor:pointer"><span class="chip ${TYPE[r.type].chip} plain">${TYPE[r.type].th.split(" ")[0]}</span><div class="grow"><div class="desc bold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.party || r.description)}</div><div class="muted small">${esc(r.docNo)} · ${thDate(r.date, true)}</div></div><div class="bold num">${baht(r.total)}</div></div>`).join("") : emptyBox("ยังไม่มีเอกสาร — เริ่มจากบันทึกรายรับหรือรายจ่าย", "file")}</div></div>
    </div>`;
  const chartEl = $("[data-chart]", c);
  const lab = d => s.group === "month" ? TH_M[+d.key.slice(5, 7) - 1] : String(+d.key.slice(8, 10));
  barChart(chartEl, s.series, [{ k: "income", label: "รายรับ", color: "#257de0" }, { k: "expense", label: "รายจ่าย", color: "#f47230" }], lab, d => s.group === "month" ? thMonth(d.key) : thDate(d.key));
  $$("[data-open]", c).forEach(el => { el.onclick = () => openDoc(el.dataset.type, el.dataset.open, () => BRANCH_PAGES.dashboard.render(c)); });
  const ni = $("[data-netinfo]", c); if (ni) ni.onclick = () => { const t = s.totals; openModal({ title: "กำไรสุทธิ (รวมสต็อก) คิดอย่างไร", body: `<table class="tbl"><tbody>
    <tr><td>รายรับ</td><td class="num">${fmt(t.income)}</td></tr><tr><td>หัก รายจ่าย</td><td class="num">(${fmt(t.expense)})</td></tr>
    <tr class="bold"><td>รับ − จ่าย</td><td class="num">${fmt(t.cashNet)}</td></tr>
    <tr><td>บวก สต็อกปลายงวด (อนุมัติแล้ว)</td><td class="num">${fmt(t.stockEnd)}</td></tr><tr><td>หัก สต็อกต้นงวด</td><td class="num">(${fmt(t.stockBegin)})</td></tr>
    ${t.stockOther ? `<tr><td>หัก ของที่รับโยกจากสาขาอื่น <div class="muted small">ต้นทุนอยู่ที่สาขาต้นทาง — ไม่ใช่กำไรของสาขานี้</div></td><td class="num">(${fmt(t.stockOther)})</td></tr>` : ""}
    <tr class="bold"><td>ปรับสต็อก</td><td class="num">${t.stockAdj >= 0 ? "+" : ""}${fmt(t.stockAdj)}</td></tr>
    <tr class="bold" style="font-size:16px"><td>กำไร (ขาดทุน) สุทธิ</td><td class="num ${t.net < 0 ? "neg" : "pos"}">${fmt(t.net)}</td></tr></tbody></table>
    <div class="info-box" style="margin-top:12px">ซื้อวัตถุดิบมาแล้วยังไม่ได้ใช้ ยังไม่ใช่ต้นทุน — ระบบจึงบวกของที่เหลือในสต็อกกลับเข้ากำไร · ของที่คีย์รับเข้าเอง/ยอดยกมา ถือว่าลงรายจ่ายไว้แล้ว (ไม่หักซ้ำ) · นับเฉพาะรายการสต็อกที่ <b>อนุมัติแล้ว</b>${t.stockPending ? ` · ตอนนี้มีรายการรออนุมัติ <b>${t.stockPending}</b> รายการ (ยังไม่นับ)` : ""}</div>`, foot: `<button class="btn primary" data-close>เข้าใจแล้ว</button>` }); };
} };

// เงินเข้า-ออกแต่ละบัญชี: ยอดต้นงวด + รับเข้า − จ่ายออก = คงเหลือ
function moneyFlowCard(s) {
  const A = (s.accounts || []).filter(a => a.count || a.openingBalance != null || a.endBalance);
  if (!A.length) return "";
  const sum = k => A.reduce((x, a) => x + (a[k] || 0), 0);
  const maxFlow = Math.max(1, ...A.map(a => Math.max(a.periodIn, a.periodOut)));
  const today_ = today(), endLbl = s.to === today_ ? "คงเหลือ ณ วันนี้" : s.to > today_ ? "คงเหลือ ณ " + thDate(s.to, true) + " (รวมรายการล่วงหน้า)" : "คงเหลือ ณ " + thDate(s.to, true);
  const bar = (v, cls) => `<div class="mf-bar"><div class="${cls}" style="width:${Math.max(v ? 3 : 0, v / maxFlow * 100)}%"></div></div>`;
  const tile = a => { const end = a.endBalance, start = r2(a.startBalance + a.periodOpening), net = r2(a.periodIn - a.periodOut);
    return `<a class="mf-card ${/สด/.test(a.name) ? "cash" : "bank"}" href="#/b/${S.bid}/accounts">
      <div class="mf-head"><div class="mf-ic">${icon(/สด/.test(a.name) ? "payroll" : "building")}</div><div class="grow"><div class="bold">${esc(a.name)}</div><div class="small muted">${a.openingBalance == null ? `<span style="color:var(--warn)">ยังไม่ได้ตั้งยอดยกมา</span>` : (a.countIn + a.countOut) + " รายการในช่วงนี้"}</div></div></div>
      <div class="mf-line muted"><span>ยอดต้นงวด</span><b class="num">${fmt(start)}</b></div>
      <div class="mf-line in"><span>${icon("income")} รับเข้า</span><b class="num">+${fmt(a.periodIn)}</b></div>${bar(a.periodIn, "in")}
      ${a.inTransfer ? `<div class="mf-sub">รวมรับโอนจากบัญชีอื่น ${fmt(a.inTransfer)}</div>` : ""}
      <div class="mf-line out"><span>${icon("expense")} จ่ายออก</span><b class="num">−${fmt(a.periodOut)}</b></div>${bar(a.periodOut, "out")}
      ${a.outTransfer ? `<div class="mf-sub">รวมโอนไปบัญชีอื่น ${fmt(a.outTransfer)}</div>` : ""}
      <div class="mf-net ${net < 0 ? "neg" : "pos"}">${net < 0 ? "▼ ใช้มากกว่ารับ" : "▲ รับมากกว่าใช้"} ${fmt(Math.abs(net))}</div>
      <div class="mf-end ${end < 0 ? "negbg" : ""}"><span>${endLbl}</span><b class="num">${baht(end)}</b></div></a>`; };
  return `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">เงินเข้า-ออกแต่ละบัญชี</h3><span class="muted small">${thDate(s.from, true)} – ${thDate(s.to, true)}</span><a class="btn sm" href="#/b/${S.bid}/accounts">รายการเดินบัญชี</a></div>
    <div class="card-b"><div class="mf-total"><div><div class="l">ยอดต้นงวด (ทุกบัญชี)</div><div class="v">${baht(sum("startBalance") + sum("periodOpening"))}</div></div><div class="op">+</div>
      <div class="in"><div class="l">รับเข้า</div><div class="v">${baht(sum("periodIn"))}</div></div><div class="op">−</div>
      <div class="out"><div class="l">จ่ายออก</div><div class="v">${baht(sum("periodOut"))}</div></div><div class="op">=</div>
      <div class="end"><div class="l">${endLbl} (ทุกบัญชี)</div><div class="v">${baht(sum("endBalance"))}</div></div></div>
    <div class="mf-grid">${A.map(tile).join("")}</div>
    <div class="field-hint" style="margin-top:10px">นับตามวันที่เงินเข้า-ออกจริง (รายการที่ค้างจะนับตอนกดชำระ) · รายการบัตรเครดิต/ค้างชำระยังไม่ตัดเงินจนกว่าจะชำระ · โอนระหว่างบัญชีรวมอยู่ในรับเข้า/จ่ายออกของแต่ละบัญชี แต่ไม่กระทบยอดรวมทุกบัญชี</div></div></div>`;
}
// รายได้เฉลี่ย (แบบเดียวกับ POS)
function avgCard(s) {
  const a = s.averages; if (!a) return "";
  const wmax = Math.max(1, ...a.byWeekday.map(w => w.avgPerIncomeDay));
  const kp = (l, v, sub, cls) => `<div class="mini-kpi"><div class="l">${l}</div><div class="v ${cls || ""}">${v}</div>${sub ? `<div class="small muted">${sub}</div>` : ""}</div>`;
  return `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">รายได้เฉลี่ย</h3><span class="muted small">${a.partial ? "ช่วงนี้ยังไม่จบ — นับถึงวันนี้ " + thDate(a.countedTo, true) + " · " : ""}${a.calendarDays} วันตามปฏิทิน · มีรายรับ ${a.incomeDays} วัน</span></div>
    <div class="card-b"><div class="avg-grid">
      ${kp("เฉลี่ยต่อวันที่มีรายรับ", baht(a.perIncomeDay), "รายรับ ÷ " + a.incomeDays + " วันที่มีรายรับ")}
      ${kp("เฉลี่ยต่อวัน (ตามปฏิทิน)", baht(a.perCalendarDay), "รายรับ ÷ " + a.calendarDays + " วัน")}
      ${kp("ค่าใช้จ่ายเฉลี่ยต่อวัน", baht(a.expensePerDay), "รายจ่าย ÷ " + a.calendarDays + " วัน")}
      ${kp("กำไรเฉลี่ยต่อวัน", baht(a.profitPerDay), "", a.profitPerDay < 0 ? "neg" : "")}
      ${kp("ยอดเฉลี่ยต่อเอกสารรายรับ", baht(a.perIncomeDoc), a.incomeDocs + " เอกสาร")}
      ${kp("วันที่รายรับสูงสุด", a.best ? baht(a.best.total) : "-", a.best ? thDate(a.best.date) + " (" + wdName(a.best.date) + ")" : "")}
      ${kp("วันที่รายรับต่ำสุด", a.worst ? baht(a.worst.total) : "-", a.worst ? thDate(a.worst.date) + " (" + wdName(a.worst.date) + ")" : "")}
    </div>
    <div class="section-t" style="margin-top:16px">ค่าเฉลี่ยแยกตามวันในสัปดาห์</div>
    <div class="tbl-wrap"><table class="tbl wd-tbl"><thead><tr><th>วัน</th><th style="width:40%"></th><th class="num">เฉลี่ย/วันที่มีรายรับ</th><th class="num">เฉลี่ย/วันตามปฏิทิน</th><th class="num">วันที่มีรายรับ</th><th class="num">รวม</th></tr></thead><tbody>
      ${a.byWeekday.map(w => `<tr><td class="bold">${w.name}</td><td><div class="hbar" style="grid-template-columns:1fr;padding:0"><div class="tr"><div class="fl" style="width:${Math.max(w.avgPerIncomeDay ? 2 : 0, w.avgPerIncomeDay / wmax * 100)}%;background:#257de0"></div></div></div></td>
        <td class="num bold">${fmt(w.avgPerIncomeDay)}</td><td class="num">${fmt(w.avgPerCalDay)}</td><td class="num muted">${w.incomeDays} / ${w.calDays}</td><td class="num">${fmt(w.total)}</td></tr>`).join("")}</tbody></table></div></div></div>`;
}
const wdName = iso => ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"][new Date(iso + "T00:00:00Z").getUTCDay()];
// สรุปแยกตามช่องทางรับ/ชำระเงิน
function channelCard(s) {
  const ch = s.channels || []; if (!ch.length) return "";
  const G = { cash: ["ช่องทางรับ-จ่ายเงินจริง", ""], credit: ["ช่องทางเครดิต (ยังไม่ตัดเงินจริง — รอชำระ)", "warn"], unsettled: ["ยังค้าง / ยังไม่ระบุช่องทาง", "bad"] };
  const sum = (arr, k) => arr.reduce((a, x) => a + x[k], 0);
  let body = "";
  ["cash", "credit", "unsettled"].forEach(g => { const rows = ch.filter(x => x.group === g); if (!rows.length) return;
    body += `<tr class="grp"><td colspan="5"><span class="chip ${G[g][1] || "blue"} plain">${G[g][0]}</span></td></tr>` + rows.map(x => `<tr><td style="padding-left:24px">${esc(x.name)}<div class="muted small">${x.incomeCount ? x.incomeCount + " รับ" : ""}${x.incomeCount && x.outCount ? " · " : ""}${x.outCount ? x.outCount + " จ่าย" : ""}</div></td>
      <td class="num pos">${x.income ? fmt(x.income) : "-"}</td><td class="num neg">${x.out ? fmt(x.out) : "-"}</td><td class="num bold ${x.net < 0 ? "neg" : ""}">${fmt(x.net)}</td><td class="num muted">${x.count}</td></tr>`).join("")
      + (rows.length > 1 ? `<tr class="sub"><td style="padding-left:24px">รวม${G[g][0].split(" (")[0]}</td><td class="num">${fmt(sum(rows, "income"))}</td><td class="num">${fmt(sum(rows, "out"))}</td><td class="num">${fmt(sum(rows, "net"))}</td><td></td></tr>` : ""); });
  return `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">สรุปตามช่องทางรับ / ชำระเงิน</h3><span class="muted small">จากเอกสารในช่วงที่เลือก · จ่าย = รายจ่าย + สินทรัพย์</span></div>
    <div class="tbl-wrap"><table class="tbl ch-tbl"><thead><tr><th>ช่องทาง</th><th class="num">รับเงิน</th><th class="num">จ่ายเงิน</th><th class="num">สุทธิ</th><th class="num">เอกสาร</th></tr></thead><tbody>${body}</tbody>
    <tfoot><tr><td>รวมทั้งหมด</td><td class="num">${fmt(sum(ch, "income"))}</td><td class="num">${fmt(sum(ch, "out"))}</td><td class="num">${fmt(sum(ch, "net"))}</td><td class="num">${sum(ch, "count")}</td></tr></tfoot></table></div>
    <div class="field-hint" style="padding:8px 18px 14px">เอกสารที่ค้างแล้วกด “ชำระแล้ว” จะนับในบัญชีที่ใช้ชำระจริง · ช่องทางเครดิต (เช่น บัตรเครดิต แอปเดลิเวอรี่รอโอน) และรายการค้าง แยกไว้ด้านล่างเพราะเงินยังไม่เข้า/ออกจริง</div></div>`;
}

/* ---------- document list (income / expense / invest) ---------- */
function docListPage(type) {
  return { title: () => TYPE[type].th, nav: type, state: { q: "", status: "all" }, async render(c) {
    const T = TYPE[type], st = this.state, self = this;
    c.innerHTML = `<div class="page-head"><div class="grow"><h2>${T.th}</h2>${canEdit(type) ? "" : `<div class="muted small">ดูอย่างเดียว</div>`}</div>${rangeBar()}${canEdit(type) ? `<button class="btn primary" data-new>${icon("plus")} ${T.new}</button>` : ""}</div>
      <div class="pay-grid" data-kpi style="margin-bottom:14px"></div>
      <div class="card"><div class="toolbar"><div class="search">${icon("search")}<input class="input" placeholder="ค้นหาเลขที่ ชื่อ รายการ…" value="${esc(st.q)}" data-q></div>
        <div class="seg" data-status>${[["all", "ทั้งหมด"], ["unsettled", "ค้างชำระ"], ["settled", "ชำระแล้ว"]].map(([k, l]) => `<button data-s="${k}" class="${st.status === k ? "on" : ""}">${l}</button>`).join("")}</div>
        <div class="grow"></div><button class="btn sm" data-csv>${icon("download")} Excel (CSV)</button></div><div class="tbl-wrap" data-tbl><div class="boot" style="height:200px"><div class="spinner"></div></div></div></div>`;
    bindRange(c, () => self.render(c));
    if ($("[data-new]", c)) $("[data-new]", c).onclick = () => openDoc(type, null, () => self.render(c));
    const data = (await bapi("GET", "/records?type=" + type + "&" + rq())).records;
    const draw = () => {
      const q = st.q.toLowerCase();
      const rows = data.filter(r => (!q || (r.docNo + " " + r.party + " " + r.description + " " + r.category + " " + r.items.map(i => i.name).join(" ")).toLowerCase().includes(q))
        && (st.status === "all" || (st.status === "unsettled" ? (r.dueDate && !r.settledAt) : (!r.dueDate || r.settledAt))));
      const total = rows.reduce((a, r) => a + r.total, 0), unsettled = rows.filter(r => r.dueDate && !r.settledAt);
      $("[data-kpi]", c).innerHTML = `<div class="mini-kpi"><div class="l">ยอดรวม${T.th.split(" ")[0]}</div><div class="v" style="color:${T.color}">${baht(total)}</div></div><div class="mini-kpi"><div class="l">จำนวนเอกสาร</div><div class="v">${rows.length}</div></div>
        <div class="mini-kpi"><div class="l">${type === "income" ? "ค้างรับ" : "ค้างจ่าย"}</div><div class="v">${baht(unsettled.reduce((a, r) => a + r.total - (r.paidAmount || 0), 0))}</div></div><div class="mini-kpi"><div class="l">VAT ในช่วงนี้</div><div class="v">${baht(rows.reduce((a, r) => a + (r.vatMode !== "none" ? r.vat : 0), 0))}</div></div>`;
      $("[data-tbl]", c).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>วันที่</th><th>เลขที่เอกสาร</th><th>${T.party}</th><th>รายการ / หมวด</th><th>ช่องทาง</th><th>สถานะ</th><th class="num">ยอดสุทธิ</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="click" data-id="${r.id}"><td>${thDate(r.date, true)}</td><td>${r.thumbId ? `<div class="d-cell"><span class="rthumb" data-thumb="${r.id}" title="ดูรูปแนบ" style="background-image:url('${authUrl("/files/" + r.thumbId)}')">${r.fileCount > 1 ? `<b>${r.fileCount}</b>` : ""}</span><span class="doc">${esc(r.docNo)}</span></div>` : `<span class="doc">${esc(r.docNo)}</span>${r.fileCount ? ` <span class="muted" title="ไฟล์แนบ">${icon("clip", "").replace("<svg", '<svg style="width:13px;height:13px;vertical-align:-2px"')}</span>` : ""}`}</td>
          <td>${esc(r.party || "-")}</td><td><div class="desc">${esc(r.description)}</div><div class="muted small desc">${esc(r.category)}</div></td><td class="small">${esc(r.paymentChannel || "-")}</td>
          <td>${statusChip(r)}</td><td class="num bold">${baht(r.total)}</td></tr>`).join("")}</tbody>
        <tfoot><tr><td colspan="6">รวม ${rows.length} เอกสาร</td><td class="num">${baht(total)}</td></tr></tfoot></table>` : emptyBox(data.length ? "ไม่พบรายการที่ค้นหา" : `ยังไม่มี${T.th}ในช่วงนี้ — กด “${T.new}” เพื่อเริ่ม`, "file");
      $$("tr[data-id]", c).forEach(tr => { tr.onclick = () => openDoc(type, tr.dataset.id, () => self.render(c)); });
      $$("[data-thumb]", c).forEach(t => { t.onclick = e => { e.stopPropagation(); viewRecordImages(t.dataset.thumb); }; });
      $("[data-csv]", c).onclick = () => downloadCSV(type + "-" + S.range.from + "_" + S.range.to + ".csv", [["วันที่", "เลขที่", T.party, "รายการ", "หมวด", "ช่องทาง", "ก่อนส่วนลด", "ส่วนลด", "VAT", "ยอดสุทธิ", "ครบกำหนด", "ชำระแล้ว", "หมายเหตุ"],
        ...rows.map(r => [r.date, r.docNo, r.party, r.description, r.category, r.paymentChannel, r.subtotal, r.discount, r.vat, r.total, r.dueDate, r.settledDate, r.note])]);
    };
    $("[data-q]", c).oninput = debounce(e => { st.q = e.target.value; draw(); }, 200);
    $$("[data-s]", c).forEach(b => { b.onclick = () => { st.status = b.dataset.s; $$("[data-s]", c).forEach(x => x.classList.toggle("on", x === b)); draw(); }; });
    draw();
  } };
}
function statusChip(r) {
  if (r.source === "payroll" && !r.dueDate) return `<span class="chip blue">จากระบบเงินเดือน</span>`;
  if (r.source === "pos") return `<span class="chip blue">จาก POS</span>`;
  if (r.source === "advance" && !r.dueDate) return `<span class="chip blue">เบิกเงินล่วงหน้า</span>`;
  if (r.planSeq) { const p = `<span class="chip blue plain">ผ่อน ${r.planSeq}/${r.planCount}</span> `; if (r.settledAt) return p + `<span class="chip good">ชำระแล้ว</span>`; return p + (r.dueDate < today() ? `<span class="chip bad">เลยกำหนด ${thDate(r.dueDate, true)}</span>` : `<span class="chip warn">ครบ ${thDate(r.dueDate, true)}</span>`); }
  if (!r.dueDate) return `<span class="chip good">ชำระแล้ว</span>`;
  if (r.settledAt) return `<span class="chip good">ชำระแล้ว ${thDate(r.settledDate, true)}</span>`;
  if (r.paidAmount > 0) return `<span class="chip blue">ชำระบางส่วน ${fmt(r.paidAmount)}</span> <span class="small muted">ค้าง ${fmt(r.total - r.paidAmount)}</span>`;
  return r.dueDate < today() ? `<span class="chip bad">เลยกำหนด ${thDate(r.dueDate, true)}</span>` : `<span class="chip warn">ครบ ${thDate(r.dueDate, true)}</span>`;
}
BRANCH_PAGES.income = docListPage("income");
BRANCH_PAGES.expense = docListPage("expense");
BRANCH_PAGES.invest = docListPage("invest");

/* ---------- document editor ---------- */
function calcDoc(d) {
  d.items.forEach(i => { i.amount = r2(num(i.qty) * num(i.price)); });
  const subtotal = r2(d.items.reduce((a, i) => a + i.amount, 0));
  const dv = Math.max(0, num(d.discountValue));
  const discount = d.discountType === "percent" ? r2(subtotal * Math.min(dv, 100) / 100) : r2(Math.min(dv, subtotal));
  const after = r2(subtotal - discount); let vat = 0, total = after;
  if (d.vatMode === "incl") vat = r2(after * 7 / 107); if (d.vatMode === "excl") { vat = r2(after * .07); total = r2(after + vat); }
  return { subtotal, discount, after, vat, total };
}
// เพิ่มหมวด / ช่องทาง / ผู้ขาย / หน่วยนับ ได้ทันทีจากหน้าที่กำลังกรอก
function quickAddList(kind) {
  return new Promise(res => {
    const isCh = kind === "payment_channel";
    const m = openModal({ title: "เพิ่ม" + LIST_LABEL[kind], body: `<div class="stack"><label class="field"><span>ชื่อ${LIST_LABEL[kind]}</span><input class="input" name="name" placeholder="${isCh ? "เช่น บัญชีกสิกร 123-4-56789, เงินสดลิ้นชัก" : ""}"></label>
      ${isCh ? `<label class="check"><input type="checkbox" name="isCredit"> เป็นบัตรเครดิต / เงินเชื่อ (ยังไม่ตัดเงินทันที มีวันครบกำหนด)</label>
        <div data-ob><div class="grid g2"><label class="field"><span>ยอดเงินคงเหลือตอนนี้ (ยอดยกมา)</span><input class="input num" name="openingBalance" inputmode="decimal" placeholder="0.00"></label><label class="field"><span>ณ วันที่</span><input type="date" class="input" name="openingDate" value="${today()}"></label></div>
        <div class="field-hint">ใส่ยอดในบัญชีจริง ณ วันที่เริ่มใช้ระบบ เพื่อให้ยอดคงเหลือถูกต้อง (แก้ภายหลังได้ที่เมนู “เงินในบัญชี”)</div></div>` : ""}</div>`,
      foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("plus")} เพิ่ม</button>` });
    let done = false; const oc = m.close; m.close = () => { if (!done) { done = true; res(null); } oc(); }; $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
    const cr = $("[name=isCredit]", m.el); if (cr) cr.onchange = () => { $("[data-ob]", m.el).style.display = cr.checked ? "none" : ""; };
    const ok = $("[data-ok]", m.el);
    const submit = () => withBtn(ok, async () => { const f = formData(m.el); if (!f.name.trim()) throw new Error("กรุณาใส่ชื่อ");
      await bapi("POST", "/lists", { kind, name: f.name.trim(), isCredit: !!f.isCredit, openingBalance: f.isCredit ? "" : f.openingBalance, openingDate: f.openingDate });
      S.lists = (await bapi("GET", "/lists")).lists; toast("เพิ่ม “" + f.name.trim() + "” แล้ว"); done = true; res(f.name.trim()); oc(); }).catch(() => {});
    ok.onclick = submit; $("[name=name]", m.el).onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); submit(); } };
  });
}
/* เลือกสินค้าสต็อกที่จะผูกกับบรรทัดรายจ่าย (v2.6) — คืนค่า item หรือ null */
function openStockPicker(line) {
  return new Promise(async res => {
    try { await loadStockItems(); } catch (e) { toast(e.message, "bad"); return res(null); }
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    const ph = i => i.photoV ? `<span class="sp-ph" style="background-image:url('${authUrl("/stock/items/" + i.id + "/photo?v=" + i.photoV)}')"></span>` : `<span class="sp-ph empty">${icon("stock", "")}</span>`;
    const m = openModal({ title: "ผูกบรรทัดนี้กับสต็อก", size: "lg", body: `
      <div class="info-box" style="margin-bottom:12px;line-height:1.6"><b>ผูกสต็อกคืออะไร?</b> ใช้ตอนซื้อวัตถุดิบ/ของเข้าร้าน เมื่อกด “บันทึก” รายจ่าย ระบบจะ <b>รับของเข้าสต็อกให้อัตโนมัติ</b>
        ตามจำนวนในบรรทัด (ไม่ต้องไปกดรับเข้าซ้ำ และไม่ต้องรออนุมัติ) · ต้นทุนต่อหน่วย = ราคาในบรรทัดหลังหักส่วนลด · ถ้าแก้หรือลบเอกสาร สต็อกจะปรับตามให้เอง</div>
      <div class="search" style="margin-bottom:10px;max-width:none">${icon("search", "")}<input class="input" data-spq placeholder="ค้นหาสินค้าในสต็อก" value="${esc(line.name || "")}"></div>
      <div class="sp-list" data-splist></div>
      ${canEdit("stock") ? `<div class="sp-new" data-spnew><div class="section-t" style="margin:14px 0 8px">ยังไม่มีในสต็อก? สร้างใหม่เลย</div>
        <div class="grid g2"><label class="field"><span>ชื่อสินค้า <em>*</em></span><input class="input" data-nn value="${esc(line.name || "")}" placeholder="เช่น หมูสับ"></label>
        <label class="field"><span>หน่วยนับ</span><input class="input" data-nu value="${esc(line.unit || "")}" list="unit-dl3" placeholder="เช่น กก."><datalist id="unit-dl3">${listNames("unit").map(n => opt(n)).join("")}</datalist></label></div>
        <div class="field"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">หมวดสต็อก</span>${catPicker(listNames("stock_category")[0] || "")}</div>
        <button class="btn primary" data-nsave>${icon("plus")} สร้างสินค้าและผูกกับบรรทัดนี้</button></div>`
        : `<div class="muted small" style="margin-top:12px">ไม่พบสินค้าที่ต้องการ? ให้ผู้ที่มีสิทธิ์จัดการสต็อกเพิ่มสินค้าก่อน</div>`}`,
      foot: `<button class="btn" data-close>ยกเลิก</button>` });
    const oc = m.close; m.close = () => { fin(null); oc(); };
    $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
    const draw = () => {
      const q = $("[data-spq]", m.el).value.trim().toLowerCase();
      const all = S.stockItems.filter(i => i.active);
      let list = q ? all.filter(i => (i.name + " " + (i.sku || "") + " " + (i.category || "")).toLowerCase().includes(q)) : all;
      if (q && !list.length) list = all; // ไม่เจอ → แสดงทั้งหมดให้เลือก
      $("[data-splist]", m.el).innerHTML = all.length ? list.slice(0, 80).map(i => `<button type="button" class="sp-item ${i.id === line.stockItemId ? "on" : ""}" data-sp="${i.id}">${ph(i)}
        <span class="sp-t"><b>${esc(i.name)}</b><span class="muted small">${esc(i.category || "ไม่มีหมวด")} · เหลือ ${qtyTxt(i, i.qty)}${i.avgCost ? " · ทุน/หน่วย " + fmt(i.avgCost) : ""}</span></span><span class="sp-go">เลือก</span></button>`).join("")
        + (q && !all.some(i => i.name.toLowerCase().includes(q)) ? `<div class="muted small" style="padding:6px 2px">ไม่พบ “${esc(q)}” — แสดงสินค้าทั้งหมด หรือสร้างใหม่ด้านล่าง</div>` : "")
        : `<div class="muted" style="padding:10px 2px">ยังไม่มีสินค้าในสต็อกเลย</div>`;
      $$("[data-sp]", m.el).forEach(b => { b.onclick = () => { fin(S.stockItems.find(x => x.id === b.dataset.sp)); oc(); }; });
    };
    $("[data-spq]", m.el).oninput = debounce(draw, 120); draw();
    bindCatPicker(m.el);
    const ns = $("[data-nsave]", m.el);
    if (ns) ns.onclick = () => withBtn(ns, async () => {
      const name = $("[data-nn]", m.el).value.trim(), unit = $("[data-nu]", m.el).value.trim(), category = $("[name=category]", m.el).value;
      if (!name) throw new Error("กรุณาใส่ชื่อสินค้า");
      if (category && !listNames("stock_category").includes(category)) { await bapi("POST", "/lists", { kind: "stock_category", name: category }); S.lists = (await bapi("GET", "/lists")).lists; }
      const r = await bapi("POST", "/stock/items", { name, unit, category });
      await loadStockItems(true); toast("สร้าง “" + name + "” ในสต็อกแล้ว");
      fin(S.stockItems.find(x => x.id === r.id) || { id: r.id, name, unit }); oc();
    }).catch(() => {});
  });
}
// prefill = { form, replacePlanId } ใช้ตอน "แก้ไขแผนผ่อน": เปิดฟอร์มเดิม บันทึกแล้วแทนที่แผนเดิม
async function openDoc(type, id, onSaved, prefill) {
  const T = TYPE[type];
  await loadPartners();
  let d;
  if (id) { try { d = (await bapi("GET", "/records/" + id)).record; } catch (e) { return toast(e.message, "bad"); } }
  else d = { type, date: today(), party: "", description: "", paymentChannel: listNames("payment_channel")[0] || "", dueDate: "", items: [{ name: "", category: listNames(T.cat)[0] || "", qty: 1, unit: "", price: "" }], discountType: "baht", discountValue: 0, vatMode: "none", note: "", files: [] };
  const isCopy = !id && prefill && prefill.copy;
  const pf = !id && prefill && !prefill.copy ? prefill.form : null;
  if (isCopy) { const c = prefill.form; Object.assign(d, { party: c.party || "", description: c.description || "", note: c.note || "", paymentChannel: c.paymentChannel || d.paymentChannel, items: (c.items || []).length ? c.items.map(i => ({ name: i.name, category: i.category, qty: i.qty, unit: i.unit || "", price: i.price, stockItemId: i.stockItemId || "" })) : d.items, discountType: c.discountType || "baht", discountValue: c.discountValue || 0, vatMode: c.vatMode || "none" }); }
  if (pf) Object.assign(d, { date: pf.date, party: pf.party || "", description: pf.description || "", note: pf.note || "", paymentChannel: pf.paymentChannel, items: pf.items.length ? pf.items : d.items, discountType: pf.discountType || "baht", discountValue: pf.discountValue || 0, vatMode: pf.vatMode || "none" });
  const shopPf = !id && prefill && prefill.shop;
  if (shopPf) Object.assign(d, { description: shopPf.description || "", note: shopPf.note || "", items: shopPf.items });
  d.items = d.items.map(i => ({ ...i }));
  const ro = ["payroll", "advance", "installment", "card_fee", "pos", "xfer"].includes(d.source) || !canEdit(type);
  d.months = pf ? "n" : 1; d.interest = "";
  if (type !== "income") await loadStockItems().catch(() => {});
  const pending = shopPf && shopPf.files ? shopPf.files.slice() : [];
  let cats = listNames(T.cat), chans = listNames("payment_channel");
  d.unpaid = id ? (!!d.dueDate && !isCreditChannel(d.paymentChannel)) : false;
  const W = type === "income" ? { paid: "รับเงินแล้ว", unpaid: "ยังไม่ได้รับเงิน (ค้างรับ)", ch: "รับเงินเข้าบัญชี / ช่องทาง", settle: "รับเงิน" } : { paid: "จ่ายแล้ว", unpaid: "ยังไม่จ่าย (ค้างจ่าย)", ch: "จ่ายจากบัญชี / ช่องทาง", settle: "จ่ายเงิน" };
  const chanOpts = () => (d.unpaid ? opt("", "— ยังไม่ระบุ —", !d.paymentChannel) : (d.paymentChannel ? "" : opt("", "— เลือกช่องทาง —", true))) + (chans.includes(d.paymentChannel) || !d.paymentChannel ? "" : opt(d.paymentChannel, d.paymentChannel, true))
    + chans.filter(n => !(d.unpaid && isCreditChannel(n))).map(n => opt(n, n + (isCreditChannel(n) ? " (เครดิต · มีวันครบกำหนด)" : ""), n === d.paymentChannel)).join("");
  const catOpts = sel => (cats.includes(sel) || !sel ? "" : opt(sel, sel + " (เดิม)", true)) + cats.map(n => opt(n, n, n === sel)).join("");
  const stockOpts = sel => `<option value="">— ไม่ผูกสต็อก —</option>` + (S.stockItems || []).filter(i => i.active || i.id === sel).map(i => opt(i.id, i.name + (i.unit ? " (" + i.unit + ")" : ""), i.id === sel)).join("");
  // v4.0.11 ผูกสต็อก: ซื้อเป็นหน่วยใหญ่ (รัง/ลัง/แพ็ค) → ระบบแปลงเป็นหน่วยสต็อกให้ + บอกราคาต่อหน่วยสต็อก · หน่วยใหม่ใส่ "1 รัง = ? ชิ้น" ครั้งเดียว ระบบจำไว้
  const slChip = it => { const si = it.stockItemId && (S.stockItems || []).find(x => x.id === it.stockItemId);
    if (!it.stockItemId) return `<button type="button" class="sl-chip" data-slpick>${icon("stock", "")} ผูกสต็อก <span class="muted">(ของเข้าคลังอัตโนมัติ)</span></button>`;
    const q = num(it.qty), pr = num(it.price), u = (it.unit || "").trim();
    const known = si && u && u !== si.unit && (si.units || []).some(x => x.n === u), f = known ? ufOf(si, u) : 1;
    const unk = si && u && u !== si.unit && !known && !it.pack;
    const main = `<div class="sl-chip on"><button type="button" class="sl-main" data-slpick>${icon("stock", "")}<span><b>${esc(si ? si.name : "สินค้าในสต็อก")}</b> · รับเข้า ${fmtQ(q)} ${esc(u || (si && si.unit) || "")}${known ? ` = <b>${fmtQ(q * f)} ${esc(si.unit)}</b>` : ""}${pr ? " @ " + fmt(pr) + (u ? "/" + esc(u) : "") : ""}${known && pr ? ` → <b>${esc(si.unit)}ละ ${fmt(pr / f)}</b>` : ""}</span></button><button type="button" class="sl-x" data-slx title="เลิกผูกสต็อก">×</button></div>`;
    const conv = unk ? `<div class="sl-conv"><span>📦 สต็อกนับเป็น “${esc(si.unit)}” — 1 ${esc(u)} มีกี่ ${esc(si.unit)}?</span><span class="row" style="gap:6px;flex-wrap:nowrap">1 ${esc(u)} =<input class="input sm num" data-cvf inputmode="decimal" placeholder="เช่น 24" style="width:80px">${esc(si.unit)}<button type="button" class="btn sm primary" data-cvsave>บันทึก</button></span><span class="small muted">ใส่ครั้งเดียว ระบบจำไว้ ครั้งหน้าแปลงให้อัตโนมัติ</span></div>` : "";
    const quick = si && !it.pack ? `<div class="sl-units">${(si.units || []).length ? [{ n: si.unit, f: 1 }].concat(si.units).map(x => `<button type="button" class="chip-btn${x.n === u ? " on" : ""}" data-slu="${esc(x.n)}">${esc(x.n)}${x.f !== 1 ? ` <span class="muted">(${fmtQ(x.f)} ${esc(si.unit)})</span>` : ""}</button>`).join("") : ""}<button type="button" class="chip-btn add" data-sladd>+ ซื้อเป็น ลัง/แพ็ค/รัง…</button></div>` : "";
    const addF = si && !it.pack && it._addU ? `<div class="sl-conv"><span>📦 ซื้อเป็นหน่วยใหญ่ — ระบบแปลงเป็น “${esc(si.unit)}” และคิดราคาต่อ${esc(si.unit)}ให้</span>
      <div class="sl-units" style="margin:0">${["ลัง", "แพ็ค", "รัง", "กล่อง", "แผง", "โหล", "ถุง"].filter(x => x !== si.unit).map(x => `<button type="button" class="chip-btn" data-aun="${x}">${x}</button>`).join("")}</div>
      <span class="row" style="gap:6px;flex-wrap:wrap">1 <input class="input sm" data-aunit placeholder="ลัง" style="width:80px"> = <input class="input sm num" data-auf inputmode="decimal" placeholder="12" style="width:70px"> ${esc(si.unit)} <button type="button" class="btn sm primary" data-ausave>ใช้หน่วยนี้</button><button type="button" class="btn sm ghost" data-aucancel>ยกเลิก</button></span>
      <span class="small muted">ใส่ครั้งเดียว ระบบจำไว้ · แล้วใส่จำนวน/ราคา “ต่อ ลัง” ตามบิลได้เลย</span></div>` : "";
    return main + conv + quick + addF; };
  const lineRow = (it, i) => `<tr data-i="${i}"><td class="ln">${i + 1}</td>
    <td class="c-name"><input class="input sm" data-f="name" value="${esc(it.name)}" placeholder="รายละเอียดสินค้า / บริการ" ${ro ? "readonly" : ""}>
      ${type !== "income" ? (it.pack ? `<div class="pk-chip${ro ? " ro" : ""}" ${ro ? "" : "data-pk"}>📦 ${packTxt(it.pack)}${ro ? "" : ` <span class="pk-ed">แก้</span>`}</div>` : ro ? "" : `<button type="button" class="pk-add" data-pk>${icon("plus")} หน่วยแพ็ค <span class="muted">(ถุง × กก.)</span></button>`) : ""}
      ${type !== "income" && !ro ? `<div data-slwrap>${slChip(it)}</div>` : (it.stockItemId ? `<div class="stock-link">${icon("stock", "").replace("<svg", '<svg style="width:13px;height:13px"')} เข้าสต็อก${(() => { const si = (S.stockItems || []).find(x => x.id === it.stockItemId); return si ? ": " + esc(si.name) : ""; })()}</div>` : "")}</td>
    <td class="c-cat"><select class="input sm" data-f="category" ${ro ? "disabled" : ""}>${catOpts(it.category)}</select></td>
    <td style="width:86px"><input class="input sm num" data-f="qty" value="${esc(it.qty)}" inputmode="decimal" ${ro || it.pack ? "readonly" : ""}${it.pack ? ' data-dv tabindex="-1"' : ""}></td>
    <td style="width:86px"><input class="input sm" data-f="unit" value="${esc(it.unit || "")}" list="units-dl" placeholder="หน่วย" ${ro || it.pack ? "readonly" : ""}${it.pack ? ' data-dv tabindex="-1"' : ""}></td>
    <td style="width:120px"><input class="input sm num" data-f="price" value="${esc(it.price)}" inputmode="decimal" placeholder="0.00" ${ro || it.pack ? "readonly" : ""}${it.pack ? ' data-dv tabindex="-1"' : ""}></td>
    <td class="num bold" style="width:120px;padding-top:12px" data-amt>${fmt(num(it.qty) * num(it.price))}</td>
    <td style="width:36px">${ro ? "" : `<button class="btn ghost sm icon" data-rm title="ลบบรรทัด">${icon("trash")}</button>`}</td></tr>`;
  const body = `
    ${d.source === "payroll" ? `<div class="info-box" style="margin-bottom:14px">เอกสารนี้สร้างอัตโนมัติจากระบบเงินเดือน — แก้ไขหรือยกเลิกได้ที่เมนู “เงินเดือน & สลิป”</div>` : d.source === "advance" ? `<div class="info-box" style="margin-bottom:14px">เอกสารนี้สร้างอัตโนมัติจากการอนุมัติเบิกเงินล่วงหน้า — ยกเลิกได้ที่เมนู “เบิกเงินล่วงหน้า”</div>` : d.source === "installment" ? `<div class="info-box" style="margin-bottom:14px">งวดผ่อนบัตรเครดิต งวดที่ ${d.planSeq}/${d.planCount} — ชำระบิลหรือยกเลิกแผนผ่อนได้ที่เมนู “บัตรเครดิต & ผ่อนชำระ”</div>` : d.source === "card_fee" ? `<div class="info-box" style="margin-bottom:14px">ดอกเบี้ย/ค่าธรรมเนียมที่บันทึกพร้อมการชำระบิลบัตร — ยกเลิกได้ที่เมนู “บัตรเครดิต & ผ่อนชำระ”</div>` : d.source === "xfer" ? `<div class="info-box" style="margin-bottom:14px">เอกสารนี้สร้างอัตโนมัติจาก<b>การโอนสต็อกข้ามสาขา (คิดเงิน)</b> — ถ้าต้องแก้ ให้ยกเลิกการโอนที่ สต็อก → ประวัติความเคลื่อนไหว แล้วโอนใหม่ · กดรับ/จ่ายเงินแล้วได้ตามปกติ</div>` : ro ? `<div class="info-box" style="margin-bottom:14px">คุณมีสิทธิ์ดูอย่างเดียว</div>` : ""}
    <div class="grid g2">
      <label class="field"><span>วันที่เอกสาร <em>*</em></span><input type="date" class="input" name="date" value="${esc(d.date)}" ${ro ? "readonly" : ""}></label>
      <div class="field"><span>${T.party}${ro ? "" : ` <button type="button" class="linkish small" style="color:var(--primary)" data-addpartner>+ เพิ่มคู่ค้า</button>`}</span><span class="combo"><input class="input" name="party" value="${esc(d.party)}" autocomplete="off" data-combo placeholder="แตะเพื่อเลือก หรือพิมพ์ค้นหา" ${ro ? "readonly" : ""}></span></div>
    </div>
    <div class="grid g3" style="margin-top:14px">
      <div class="field"><span class="small" style="display:block;margin-bottom:5px;color:var(--text-2);font-weight:500">สถานะการ${W.settle}</span><div class="seg" data-paid style="width:100%"><button type="button" data-v="paid" style="flex:1">${icon("check", "").replace("<svg", '<svg style="width:14px;height:14px;vertical-align:-2px"')} ${W.paid}</button><button type="button" data-v="unpaid" style="flex:1">${W.unpaid}</button></div><div class="cred-stat hidden" data-credstat></div></div>
      <label class="field"><span data-chlbl></span><div class="row" style="gap:6px"><select class="input" name="paymentChannel" ${ro ? "disabled" : ""}></select>${ro ? "" : `<button type="button" class="btn icon" data-addch title="เพิ่มช่องทาง / บัญชีใหม่">${icon("plus")}</button>`}</div></label>
      <label class="field" data-duewrap><span>วันครบกำหนด${W.settle} <em>*</em></span><input type="date" class="input" name="dueDate" value="${esc(d.dueDate)}" ${ro ? "readonly" : ""}></label>
    </div>
    ${!id && type !== "income" ? `<div class="card card-b inst-box hidden" data-inst style="margin-top:14px">
      <div class="row wrap" style="gap:10px;margin-bottom:4px"><b>${icon("wallet", "").replace("<svg", '<svg style="width:16px;height:16px;vertical-align:-3px"')} ชำระบัตรเครดิตแบบไหน?</b></div>
      <div class="inst-choice" data-instmode><button type="button" data-v="1" class="on"><b>ชำระเต็มจำนวน</b><span>ลงค่าใช้จ่ายเต็มยอดในวันที่เอกสาร · จ่ายบัตรครั้งเดียว</span></button>
        <button type="button" data-v="n"><b>ผ่อนชำระ</b><span>แบ่งเป็นงวดรายเดือน · ลงค่าใช้จ่ายเดือนละงวด</span></button></div>
      <div class="hidden" data-instf style="margin-top:12px"><div class="grid g4">
        <label class="field"><span>ผ่อนกี่งวด (เดือน) <em>*</em></span><input class="input num" name="months" inputmode="numeric" placeholder="เช่น 10"></label>
        <label class="field"><span>จ่ายทุกวันที่ของเดือน <em>*</em></span><input class="input num" name="payDay" inputmode="numeric" placeholder="1-31"></label>
        <label class="field"><span>เริ่มงวดแรกเดือน</span><input type="month" class="input" name="firstMonth"></label>
        <label class="field"><span>ดอกเบี้ย/ค่าธรรมเนียมรวม</span><input class="input num" name="interest" inputmode="decimal" placeholder="0 = ผ่อน 0%"></label></div>
        <div data-sched style="margin-top:12px"></div><div data-instrecv style="margin-top:12px"></div></div>
      <div class="small muted" data-instinfo style="margin-top:8px"></div></div>` : ""}
    <label class="field" style="margin-top:14px"><span>คำอธิบาย (ไม่ใส่ก็ได้ ระบบใช้ชื่อรายการแทน)</span><input class="input" name="description" value="${esc(d.description)}" ${ro ? "readonly" : ""}></label>
    <div class="row" style="margin-top:18px"><div class="section-t grow" style="margin:0">รายการ</div>${ro ? "" : `<button type="button" class="btn sm ghost" data-addcat>${icon("plus")} เพิ่มหมวดใหม่</button>`}</div>
    <div class="tbl-wrap"><table class="doc-lines"><thead><tr><th>#</th><th>รายละเอียด</th><th style="width:190px">หมวด</th><th class="num">จำนวน</th><th>หน่วย</th><th class="num">ราคา/หน่วย</th><th class="num">จำนวนเงิน</th><th></th></tr></thead><tbody data-lines>${d.items.map(lineRow).join("")}</tbody></table></div>
    ${ro ? "" : `<button class="btn sm" style="margin-top:10px" data-addline>${icon("plus")} เพิ่มรายการ</button>`}${!ro && type !== "income" && canView("stock") ? ` <button class="btn sm" style="margin-top:10px" data-pullshop>📦 ดึงรายการที่ซื้อ (รอลงบัญชี)</button>` : ""}
    ${!id && type !== "income" ? `<div data-recvreg style="margin-top:12px"></div>` : ""}
    ${d.items.some(i => i.shopId) ? `<div class="small muted" style="margin-top:6px">📦 มีรายการจากใบขอซื้อ ${d.items.filter(i => i.shopId).length} รายการ — รูปที่แนบไว้ตอนขอซื้อ/ตอนซื้อจะถูกแนบในเอกสารนี้อัตโนมัติเมื่อบันทึก</div>` : ""}
    <datalist id="units-dl">${listNames("unit").map(n => opt(n)).join("")}</datalist><datalist id="vendor-dl">${[...new Set(partnerNames(type).concat(type === "income" ? [] : listNames("vendor")))].map(n => opt(n)).join("")}</datalist>
    <div class="doc-sum"><div class="stack">
      <label class="field"><span>หมายเหตุ</span><textarea class="input" name="note" rows="2" ${ro ? "readonly" : ""}>${esc(d.note)}</textarea></label>
      <div><div class="section-t">ไฟล์แนบ (ใบเสร็จ / สลิป / รูปภาพ / PDF)</div><div class="files" data-files></div><input type="file" accept="image/*,application/pdf" multiple hidden data-fileinput></div>
      ${id && d.dueDate && canEdit(type) ? (() => { const pays = d.payments || [], paid = d.paidAmount || 0, remain = r2(d.total - paid);
        const payList = pays.length ? `<div class="pay-list">${pays.map(p => `<div class="pay-row"><span class="pay-d">${thDate(p.date, true)}</span><span class="grow">${esc(p.channel)}${p.note ? ` · <span class="muted">${esc(p.note)}</span>` : ""}</span><b>${fmt(p.amount)}</b>${d.settledAt && pays.length ? "" : `<button class="btn ghost sm icon" data-delpay="${p.id}" title="ลบ">${icon("trash")}</button>`}</div>`).join("")}<div class="pay-row tot"><span class="grow">${W.paid}</span><b>${fmt(paid)}</b></div>${remain > 0.004 ? `<div class="pay-row tot"><span class="grow">คงค้าง</span><b class="neg">${fmt(remain)}</b></div>` : ""}</div>` : "";
        return `<div data-settle class="settle-box">${d.settledAt ? `${payList}<div class="row wrap"><span class="chip good">ชำระครบเมื่อ ${thDate(d.settledDate)}${d.settledChannel && !pays.length ? " · " + esc(d.settledChannel) : ""}</span><button class="btn sm" data-unsettle>ยกเลิกสถานะชำระ${pays.length ? " (ลบทุกงวด)" : "แล้ว"}</button></div>`
          : `<div class="row wrap" style="margin-bottom:8px;gap:6px">${pays.length ? `<span class="chip blue">ชำระบางส่วน</span>` : statusChip(d)}<span class="grow"></span>${pays.length ? `<a href="#" class="small muted" data-unsettle>ล้างทั้งหมด</a>` : ""}</div>${payList}
          <div class="settle-form"><label><span>จำนวนเงิน</span><input class="input sm num" inputmode="decimal" data-settleamt value="${remain}"></label>
            <label><span>วันที่</span><input type="date" class="input sm" value="${today()}" data-settledate></label>
            <label><span>${type === "income" ? "เข้าบัญชี" : "จ่ายจากบัญชี"}</span><select class="input sm" data-settlech>${opt("", "— เลือก —")}${chans.filter(n => !isCreditChannel(n)).map(n => opt(n)).join("")}</select></label>
            <label class="wide"><span>หมายเหตุ (ไม่บังคับ)</span><input class="input sm" data-settlenote placeholder="เช่น งวดแรก / มัดจำ"></label>
            <button class="btn sm primary" data-dosettle>${icon("check")} บันทึก${W.settle}</button></div>
          <div class="small muted" style="margin-top:6px">คงค้าง ${baht(remain)} · ใส่น้อยกว่ายอดค้าง = ${W.settle}บางส่วน</div>`}</div>`; })() : ""}
    </div>
    <div class="sum-box">
      <div class="sum-row"><span>รวมเป็นเงิน</span><b class="num" data-sub></b></div>
      <div class="sum-row"><span>ส่วนลด</span><span class="row" style="gap:6px"><input class="input sm num" style="width:90px" name="discountValue" value="${esc(d.discountValue || "")}" placeholder="0" ${ro ? "readonly" : ""}>
        <div class="seg" data-dtype><button type="button" data-v="baht" class="${d.discountType !== "percent" ? "on" : ""}">฿</button><button type="button" data-v="percent" class="${d.discountType === "percent" ? "on" : ""}">%</button></div></span></div>
      <div class="sum-row muted small"><span>ส่วนลดคิดเป็น</span><span class="num" data-disc></span></div>
      <div class="sum-row"><span>ภาษีมูลค่าเพิ่ม 7%</span><select class="input sm" style="width:140px" name="vatMode" ${ro ? "disabled" : ""}>${opt("none", "ไม่มี VAT", d.vatMode === "none")}${opt("incl", "รวม VAT ในราคา", d.vatMode === "incl")}${opt("excl", "บวก VAT เพิ่ม", d.vatMode === "excl")}</select></div>
      <div class="sum-row muted small"><span>VAT</span><span class="num" data-vat></span></div>
      <div class="sum-row total"><span>ยอดสุทธิ</span><span class="num" data-total style="color:${T.color}"></span></div>
    </div></div>`;
  const canCopy = id && canEdit(type) && !["payroll", "advance", "installment", "card_fee", "pos", "xfer"].includes(d.source);
  const foot = `<div class="left">${id && !ro ? `<button class="btn danger" data-del>${icon("trash")} ลบ</button>` : ""}${canCopy ? `<button class="btn" data-copydoc title="สร้างเอกสารใหม่จากรายการนี้">${icon("copy")} คัดลอก</button>` : ""}${id ? `<button class="btn" data-print>${icon("print")} พิมพ์</button>` : ""}</div>
    <button class="btn" data-close>${ro ? "ปิด" : "ยกเลิก"}</button>${ro ? "" : `<button class="btn primary" data-save>${icon("check")} บันทึก</button>`}`;
  const planBtns = id && d.source === "installment" && d.planId && canEdit("cards") ? `<button class="btn" data-planedit>${icon("edit")} แก้ไขแผนผ่อน</button><button class="btn danger" data-plancancel>${icon("trash")} ยกเลิกแผนผ่อน</button>` : "";
  const m = openModal({ title: pf ? "แก้ไขแผนผ่อน · " + esc(pf.party || pf.description || "") : isCopy ? T.new + ` <span class="chip" style="font-size:11.5px;vertical-align:2px">คัดลอกจาก ${esc(prefill.fromNo || "")}</span>` : (id ? esc(d.docNo) + " · " : "") + (id ? T.doc : T.new), body, foot: planBtns ? foot.replace('<div class="left">', '<div class="left">' + planBtns) : foot, size: "xl", sticky: true });
  const el = m.el;
  const pe = $("[data-planedit]", el); if (pe) pe.onclick = () => editPlan(d.planId, () => { m.close(); onSaved && onSaved(); }, () => m.close());
  const pc = $("[data-plancancel]", el); if (pc) pc.onclick = () => cancelPlan(d.planId, () => { m.close(); onSaved && onSaved(); });
  if (id && d.source === "installment" && d.planId) { const hb = document.createElement("div"); $(".modal-b", el).prepend(hb);
    const drawPS = async () => { let p; try { p = (await bapi("GET", "/card-plans/" + d.planId)).plan; } catch (e) { return; }
      hb.innerHTML = planStockBox(p.stock || []); bindPlanStock(hb, { planId: d.planId }, p.stock || [], drawPS); };
    drawPS(); }
  else if (id && (d.stockLines || []).length) { const hb = document.createElement("div"); $(".modal-b", el).prepend(hb);
    const drawRS = async fresh => { if (fresh) { try { d.stockLines = (await bapi("GET", "/records/" + id)).record.stockLines || []; } catch (e) { return; } }
      hb.innerHTML = planStockBox(d.stockLines); bindPlanStock(hb, { recordId: id }, d.stockLines, () => { drawRS(true); onSaved && onSaved(); }); };
    drawRS(false); }
  const recalc = () => { if ($("[data-instinfo]", el)) setTimeout(() => { try { instInfo(); recvBox(); } catch (e) {} }); const t = calcDoc(d); $("[data-sub]", el).textContent = fmt(t.subtotal); $("[data-disc]", el).textContent = "-" + fmt(t.discount); $("[data-vat]", el).textContent = fmt(t.vat); $("[data-total]", el).textContent = baht(t.total);
    $$("tr[data-i]", el).forEach(tr => { const it = d.items[+tr.dataset.i]; $("[data-amt]", tr).textContent = fmt(num(it.qty) * num(it.price)); }); };
  let fmTouched = !!pf;
  if (pf) { const set = (n, v) => { const i = $(`[name=${n}]`, el); if (i && v != null && v !== "") i.value = v; };
    set("months", pf.months); set("payDay", pf.payDay); set("firstMonth", pf.firstMonth); set("interest", pf.interest || ""); }
  const firstMonthFor = (date, pd) => { const [y, mo, dd] = date.split("-").map(Number); const ld = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    if (dd < Math.min(pd, ld)) return date.slice(0, 7); const nm = mo === 12 ? (y + 1) + "-01" : y + "-" + String(mo + 1).padStart(2, "0"); return nm; };
  const payDateOf = (ym, k, pd) => { let [y, mo] = ym.split("-").map(Number); mo += k; while (mo > 12) { mo -= 12; y++; } const ld = new Date(Date.UTC(y, mo, 0)).getUTCDate(); return y + "-" + String(mo).padStart(2, "0") + "-" + String(Math.min(pd, ld)).padStart(2, "0"); };
  const instInfo = () => {
    const box = $("[data-inst]", el); if (!box) return;
    const credit = !d.unpaid && isCreditChannel(d.paymentChannel); box.classList.toggle("hidden", !credit);
    if (!credit) { d.months = 1; return; }
    const cd = cardOf(d.paymentChannel);
    const multi = d.months > 1 || d.months === "n";
    $$("[data-instmode] button", el).forEach(b => b.classList.toggle("on", (b.dataset.v === "n") === multi));
    $("[data-instf]", el).classList.toggle("hidden", !multi);
    $("[data-duewrap]", el).style.visibility = multi ? "hidden" : "visible";
    if (!multi) { $("[data-instinfo]", el).innerHTML = `ลงค่าใช้จ่ายเต็มยอดวันที่ ${thDate(d.date || today())} · ครบกำหนดจ่ายบัตร ${d.dueDate ? thDate(d.dueDate) : "-"}${cd ? " (ตามรอบบัตร)" : ""}`; $("[data-sched]", el).innerHTML = ""; return; }
    const pdIn = $("[name=payDay]", el), fmIn = $("[name=firstMonth]", el);
    if (!pdIn.value) pdIn.value = cd ? cd.dueDay : Number((d.date || today()).slice(8, 10));
    const pd = Math.round(num(pdIn.value)), n = Math.round(num($("[name=months]", el).value)), it = num($("[name=interest]", el).value);
    if (!fmTouched && pd >= 1 && pd <= 31) fmIn.value = firstMonthFor(d.date || today(), pd);
    const t = calcDoc(d).total;
    if (!(n >= 2 && n <= 60) || !(pd >= 1 && pd <= 31) || !fmIn.value) { $("[data-sched]", el).innerHTML = `<div class="warn-box">ใส่จำนวนงวด (2-60) และวันที่จ่าย (1-31)</div>`; $("[data-instinfo]", el).innerHTML = ""; return; }
    const per = Math.floor((t + it) / n * 100) / 100, last = Math.round((t + it - per * (n - 1)) * 100) / 100;
    const rows = []; for (let k = 0; k < n; k++) rows.push({ k, date: payDateOf(fmIn.value, k, pd), amt: k === n - 1 ? last : per });
    const show = n <= 6 ? rows : [...rows.slice(0, 3), null, ...rows.slice(-2)];
    $("[data-sched]", el).innerHTML = `<div class="sched"><div class="sched-h"><span>ตารางผ่อน ${n} งวด · จ่ายทุกวันที่ ${pd}</span><b>เดือนละ ${baht(per)}</b></div>
      ${show.map(r => r ? `<div class="sched-r"><span>งวดที่ ${r.k + 1}</span><span>${thDate(r.date)}</span><b class="num">${fmt(r.amt)}</b></div>` : `<div class="sched-r muted"><span>⋮</span><span>อีก ${n - 5} งวด</span><span></span></div>`).join("")}
      <div class="sched-r total"><span>รวม</span><span></span><b class="num">${fmt(t + it)}</b></div></div>`;
    $("[data-instinfo]", el).innerHTML = `${icon("info", "").replace("<svg", '<svg style="width:13px;height:13px;vertical-align:-2px"')} ค่าใช้จ่ายจะลงเดือนละงวดตามวันที่จ่ายในตารางนี้ — <b>ไม่</b>ลงเต็มจำนวนในวันที่คีย์ (${thDate(d.date || today())}) · แต่ละงวดจะขึ้นในบิลบัตรและแจ้งเตือนก่อนครบกำหนด 7 วัน`;
  };
  // v4.0.8 ผ่อนบัตร + ผูกสต็อก: เลือกว่ารับสินค้าแล้วหรือยัง (ยังไม่รับ = ต้องกดยืนยันรับทีหลัง ระบบจึงเอาเข้าสต็อก)
  d.recv = d.recv || (pf && pf.received ? "now" : "later"); d.recvDate = d.recvDate || (pf && pf.receivedDate) || d.date || today();
  d.recvR = d.recvR || "now"; d.recvDateR = d.recvDateR || "";
  const isMulti = () => !id && !d.unpaid && (d.months === "n" || d.months > 1) && isCreditChannel(d.paymentChannel);
  const recvBox = () => { const bi = $("[data-instrecv]", el), br = $("[data-recvreg]", el), n = d.items.filter(i => i.stockItemId).length, multi = isMulti();
    if (bi) bi.innerHTML = ""; if (br) br.innerHTML = "";
    const bx = multi ? bi : br; if (!bx || !n || ro) return;
    const k = multi ? "recv" : "recvR", dk = multi ? "recvDate" : "recvDateR", rd0 = d[dk] || d.date || today();
    bx.innerHTML = `<div class="recv-box"><b>📦 สินค้าที่ผูกสต็อก ${n} รายการ — ได้รับสินค้าแล้วหรือยัง?</b>
      <div class="inst-choice" style="margin-top:8px" data-recvmode><button type="button" data-v="now" class="${d[k] === "now" ? "on" : ""}"><b>ได้รับสินค้าแล้ว</b><span>เข้าสต็อกทันทีเมื่อบันทึก</span></button>
        <button type="button" data-v="later" class="${d[k] === "later" ? "on" : ""}"><b>ยังไม่ได้รับ</b><span>ยังไม่เข้าสต็อก · กด “ยืนยันรับสินค้า” เมื่อของมาถึง (ที่หน้าสต็อก หรือในเอกสารนี้)</span></button></div>
      ${d[k] === "now" ? `<label class="field" style="margin-top:8px;max-width:220px"><span>วันที่รับสินค้า</span><input type="date" class="input" data-recvdate value="${esc(rd0)}" min="${esc(d.date || "")}" max="${today()}"></label>` : ""}
      ${multi ? `<div class="small muted" style="margin-top:6px">ของเข้าสต็อกเต็มมูลค่า (ไม่แบ่งตามงวด) · ค่าใช้จ่ายยังลงเป็นรายเดือนตามงวดผ่อน</div>` : ""}</div>`;
    $$("[data-recvmode] button", bx).forEach(b => { b.onclick = () => { d[k] = b.dataset.v; recvBox(); }; });
    const rd = $("[data-recvdate]", bx); if (rd) rd.onchange = () => { d[dk] = rd.value; }; };
  const dueToggle = () => {
    const show = d.unpaid || isCreditChannel(d.paymentChannel);
    if (!d.unpaid && cardOf(d.paymentChannel) && !id && !ro) { d.dueDate = cardDueFor(d.date || today(), cardOf(d.paymentChannel).cutDay, cardOf(d.paymentChannel).dueDay); $("[name=dueDate]", el).value = d.dueDate; }
    $("[data-duewrap]", el).style.visibility = show ? "visible" : "hidden";
    if (show && !d.dueDate && !ro) { d.dueDate = addDays(d.date || today(), 30); $("[name=dueDate]", el).value = d.dueDate; }
    $$("[data-paid] button", el).forEach(b => b.classList.toggle("on", (b.dataset.v === "unpaid") === d.unpaid));
    // จ่ายด้วยบัตร/ช่องทางเครดิต: ไม่ใช่ "จ่ายแล้ว" — เงินจริงยังไม่ออกจนกว่าจะชำระบิล แสดงสถานะจริงแทนปุ่ม
    const credit = !d.unpaid && type !== "income" && isCreditChannel(d.paymentChannel);
    $("[data-paid]", el).classList.toggle("hidden", credit);
    const cs = $("[data-credstat]", el); cs.classList.toggle("hidden", !credit);
    if (credit) cs.innerHTML = id && d.settledAt ? `<span class="chip good">ชำระบิลแล้ว ${thDate(d.settledDate, true)}${d.settledChannel ? " · " + esc(d.settledChannel) : ""}</span>`
      : id ? `<span class="chip ${d.dueDate && d.dueDate < today() ? "bad" : "warn"}">ยังไม่ชำระ · รอชำระบิล ครบ ${d.dueDate ? thDate(d.dueDate, true) : "-"}</span>`
      : `<span class="chip warn">จ่ายด้วยบัตร · ยังไม่ตัดเงินจริง</span><div class="small muted" style="margin-top:4px">เงินสด/ธนาคารจะถูกตัดตอนกด “ชำระบิล” ในเมนูบัตรเครดิต</div>`;
    $("[data-chlbl]", el).innerHTML = d.unpaid ? (type === "income" ? "จะรับเงินผ่าน (ไม่บังคับ)" : "จะจ่ายผ่าน (ไม่บังคับ)") : W.ch + " <em>*</em>";
    instInfo(); recvBox();
  };
  $$("[data-instmode] button", el).forEach(b => { b.onclick = () => { d.months = b.dataset.v === "n" ? "n" : 1; dueToggle(); }; });
  ["months", "interest", "payDay"].forEach(n => { const i = $(`[name=${n}]`, el); if (i) i.oninput = instInfo; });
  if ($("[name=firstMonth]", el)) $("[name=firstMonth]", el).onchange = () => { fmTouched = true; instInfo(); };
  const drawChans = () => { chans = listNames("payment_channel"); $("[name=paymentChannel]", el).innerHTML = chanOpts(); };
  const bindSL = (tr, i) => {
    const w = $("[data-slwrap]", tr); if (!w) return;
    const redraw = () => { w.innerHTML = slChip(d.items[i]); bindSL(tr, i); };
    const pk = $("[data-slpick]", w); if (pk) pk.onclick = async () => {
      const r = await openStockPicker(d.items[i]); if (!r) return;
      const it = d.items[i]; it.stockItemId = r.id;
      if (!it.name) { it.name = r.name; $("[data-f=name]", tr).value = r.name; }
      if (it.pack) { if (!unitsOf(r).some(u => u.n === it.pack.sub) && !(it.pack.f > 0)) { toast(`ระบุว่า 1 ${it.pack.sub} = กี่ ${r.unit}`, "info"); const x = await packModal(it.pack, r, it.name); if (x && x !== "remove") { it.pack = x; } else if (x === "remove") delete it.pack; else it.stockItemId = ""; } redrawLines(); return; }
      // หน่วย: ถ้าพิมพ์หน่วยซื้อไว้แล้ว (เช่น รัง) ใช้ตามนั้น · ไม่งั้นใช้หน่วยสั่งซื้อที่ตั้งไว้ของสินค้า หรือหน่วยหลัก
      if (!it.pack && (!it.unit || it.unit === r.unit || !(it.unit || "").trim())) { const bu = prefRaw(r, "buy") || r.unit; if (bu) { it.unit = bu; $("[data-f=unit]", tr).value = bu; } }
      if (!num(it.price) && r.avgCost) { it.price = r4c(r.avgCost * ufOf(r, it.unit)); $("[data-f=price]", tr).value = it.price; }
      redraw(); recalc();
    };
    const x = $("[data-slx]", w); if (x) x.onclick = () => { d.items[i].stockItemId = ""; redraw(); };
    // เลือกหน่วยที่ซื้อจากหน่วยของสินค้า (ราคาปรับตามหน่วยให้ถ้ายังเป็นราคาเฉลี่ยเดิม)
    $$("[data-slu]", w).forEach(b => { b.onclick = () => { const it = d.items[i], si = (S.stockItems || []).find(y => y.id === it.stockItemId); if (!si) return;
      const fo = ufOf(si, it.unit), fn = ufOf(si, b.dataset.slu); it.unit = b.dataset.slu; $("[data-f=unit]", tr).value = it.unit;
      if (num(it.price) && fo > 0) { it.price = r4c(num(it.price) / fo * fn); $("[data-f=price]", tr).value = it.price; }
      redraw(); recalc(); }; });
    const cs = $("[data-cvsave]", w); if (cs) cs.onclick = () => withBtn(cs, async () => { const it = d.items[i], f = num($("[data-cvf]", w).value);
      if (!(f > 0)) throw new Error("ใส่จำนวนต่อ 1 " + it.unit);
      const r = await bapi("POST", "/stock/items/" + it.stockItemId + "/unit", { n: it.unit.trim(), f });
      const si = (S.stockItems || []).find(y => y.id === it.stockItemId); if (si) si.units = r.units;
      toast(`บันทึกแล้ว: 1 ${it.unit} = ${fmtQ(f)} ${si ? si.unit : ""}`); redraw(); recalc(); });
    const cf = $("[data-cvf]", w); if (cf) cf.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); cs.click(); } };
    const ad = $("[data-sladd]", w); if (ad) ad.onclick = () => { d.items[i]._addU = !d.items[i]._addU; redraw(); const x = $("[data-aunit]", w); if (x) x.focus(); };
    $$("[data-aun]", w).forEach(b => { b.onclick = () => { $("[data-aunit]", w).value = b.dataset.aun; $("[data-auf]", w).focus(); }; });
    const ac = $("[data-aucancel]", w); if (ac) ac.onclick = () => { d.items[i]._addU = false; redraw(); };
    const as = $("[data-ausave]", w); if (as) as.onclick = () => withBtn(as, async () => { const it = d.items[i], n = $("[data-aunit]", w).value.trim(), f = num($("[data-auf]", w).value);
      if (!n) throw new Error("ใส่ชื่อหน่วย เช่น ลัง"); if (!(f > 0)) throw new Error("ใส่ว่า 1 " + n + " มีกี่หน่วย");
      const si = (S.stockItems || []).find(y => y.id === it.stockItemId); const fo = si ? ufOf(si, it.unit) : 1;
      const r = await bapi("POST", "/stock/items/" + it.stockItemId + "/unit", { n, f }); if (si) si.units = r.units;
      if (num(it.price) && fo > 0) { it.price = r4c(num(it.price) / fo * f); $("[data-f=price]", tr).value = it.price; }
      it.unit = n; $("[data-f=unit]", tr).value = n; it._addU = false; toast(`ใช้หน่วย ${n} (1 ${n} = ${fmtQ(f)} ${si ? si.unit : ""})`); redraw(); recalc(); });
    tr._slRedraw = redraw;
  };
  const bindLines = () => {
    $$("tr[data-i]", el).forEach(tr => {
      const i = +tr.dataset.i;
      $$("[data-f]", tr).forEach(inp => { const ev = inp.tagName === "SELECT" ? "onchange" : "oninput"; inp[ev] = () => {
        const f = inp.dataset.f; d.items[i][f] = inp.value;
        if (["qty", "unit", "price"].includes(f) && d.items[i].stockItemId && tr._slRedraw) tr._slRedraw();
        if (f === "stockItemId" && inp.value) { const si = S.stockItems.find(x => x.id === inp.value); if (si) { if (!d.items[i].name) { d.items[i].name = si.name; $("[data-f=name]", tr).value = si.name; } if (si.unit) { d.items[i].unit = si.unit; $("[data-f=unit]", tr).value = si.unit; } if (!d.items[i].price && si.avgCost) { d.items[i].price = si.avgCost; $("[data-f=price]", tr).value = si.avgCost; } } }
        recalc(); }; });
      bindSL(tr, i);
      const pk = $("[data-pk]", tr); if (pk) pk.onclick = async () => { const li = d.items[i], si = li.stockItemId && (S.stockItems || []).find(x => x.id === li.stockItemId);
        const r = await packModal(li.pack, si, li.name); if (!r) return;
        if (r === "remove") { delete li.pack; } else { li.pack = r; li.qty = packQty(r); li.unit = r.sub; li.price = r.price; }
        redrawLines(); };
      const rm = $("[data-rm]", tr); if (rm) rm.onclick = () => { if (d.items.length === 1) { d.items[0] = { name: "", category: d.items[0].category, qty: 1, unit: "", price: "" }; } else d.items.splice(i, 1); redrawLines(); };
    });
  };
  const redrawLines = () => { $("[data-lines]", el).innerHTML = d.items.map(lineRow).join(""); bindLines(); recalc(); };
  const drawFiles = () => {
    const tiles = (d.files || []).map(f => `<div class="file-tile"><div class="th" data-view="${f.id}" style="${/^image/.test(f.mime) ? `background-image:url('/api/b/${S.bid}/files/${f.id}?t=${tokenFor(S.bid)}')` : ""}">${/^image/.test(f.mime) ? "" : icon("file")}</div><div class="fn" title="${esc(f.filename)}">${esc(f.filename)}</div>${ro ? "" : `<button class="rm" data-rmf="${f.id}" title="ลบไฟล์">×</button>`}</div>`)
      .concat(pending.map((f, i) => `<div class="file-tile"><div class="th" style="${/^image/.test(f.mime) ? `background-image:url('${f.url}')` : ""}">${/^image/.test(f.mime) ? "" : icon("file")}</div><div class="fn">${esc(f.filename)}</div><button class="rm" data-rmp="${i}">×</button></div>`));
    $("[data-files]", el).innerHTML = tiles.join("") + (ro ? "" : `<div class="file-add" data-addfile>${icon("plus")}<div>แนบรูป / ไฟล์</div></div>`) + (!tiles.length && ro ? `<span class="muted small">ไม่มีไฟล์แนบ</span>` : "");
    const af = $("[data-addfile]", el); if (af) af.onclick = () => $("[data-fileinput]", el).click();
    $$("[data-view]", el).forEach(t => { t.onclick = () => {
      const imgs = (d.files || []).filter(f => /^image/.test(f.mime)), f = (d.files || []).find(x => x.id === t.dataset.view);
      if (f && /^image/.test(f.mime)) lightbox(imgs.map(x => ({ url: authUrl("/files/" + x.id), name: x.filename })), imgs.indexOf(f));
      else window.open(authUrl("/files/" + t.dataset.view), "_blank"); }; });
    $$("[data-rmp]", el).forEach(b => { b.onclick = () => { pending.splice(+b.dataset.rmp, 1); drawFiles(); }; });
    $$("[data-rmf]", el).forEach(b => { b.onclick = async () => { if (!await confirmBox("ลบไฟล์แนบนี้?", { danger: true, okText: "ลบไฟล์" })) return; await bapi("DELETE", "/files/" + b.dataset.rmf); d.files = d.files.filter(f => f.id !== b.dataset.rmf); drawFiles(); }; });
  };
  $("[data-fileinput]", el).onchange = async e => {
    for (const f of Array.from(e.target.files)) { if (f.size > 20 * 1024 * 1024) { toast("ไฟล์ " + f.name + " ใหญ่เกินไป", "bad"); continue; } try { const x = await fileToB64(f); if (x.data.length * .75 > 8 * 1024 * 1024) { toast("ไฟล์ " + f.name + " ใหญ่เกิน 8MB", "bad"); continue; } pending.push(x); } catch (err) { toast(err.message, "bad"); } }
    e.target.value = ""; drawFiles();
  };
  ["date", "party", "description", "dueDate", "note", "discountValue"].forEach(n => { const i = $(`[name=${n}]`, el); if (i) i.oninput = () => { d[n] = i.value; if (n === "discountValue") recalc(); if (n === "dueDate") dueToggle(); if (n === "date" && isCreditChannel(d.paymentChannel)) { fmTouched = false; dueToggle(); } }; });
  $("[name=paymentChannel]", el).onchange = e => { d.paymentChannel = e.target.value; dueToggle(); };
  $$("[data-paid] button", el).forEach(b => { b.onclick = () => { if (ro) return; d.unpaid = b.dataset.v === "unpaid"; if (d.unpaid && isCreditChannel(d.paymentChannel)) d.paymentChannel = ""; if (!d.unpaid && !isCreditChannel(d.paymentChannel)) d.dueDate = ""; drawChans(); dueToggle(); }; });
  const ach = $("[data-addch]", el); if (ach) ach.onclick = async () => { const n = await quickAddList("payment_channel"); if (n) { d.paymentChannel = n; drawChans(); dueToggle(); } };
  const acat = $("[data-addcat]", el); if (acat) acat.onclick = async () => { const n = await quickAddList(T.cat); if (n) { cats = listNames(T.cat); d.items[d.items.length - 1].category = n; redrawLines(); } };
  $("[name=vatMode]", el).onchange = e => { d.vatMode = e.target.value; recalc(); };
  $$("[data-dtype] button", el).forEach(b => { b.onclick = () => { if (ro) return; d.discountType = b.dataset.v; $$("[data-dtype] button", el).forEach(x => x.classList.toggle("on", x === b)); recalc(); }; });
  comboBox($("[name=party]", el), () => partnerOpts(type), o => { d.party = o.name; });
  const ap = $("[data-addpartner]", el);
  const findP = () => { const v = ($("[name=party]", el).value || "").trim().toLowerCase(); return v ? (S.partners || []).find(x => x.name.trim().toLowerCase() === v) : null; };
  const apLbl = () => { if (ap) ap.textContent = findP() ? "✎ แก้ไขคู่ค้า" : "+ เพิ่มคู่ค้า"; }; apLbl(); { const pi0 = $("[name=party]", el); if (pi0) { pi0.addEventListener("input", apLbl); pi0.addEventListener("change", apLbl); } }
  if (ap) ap.onclick = () => { const pi = $("[name=party]", el), ex = findP();
    if (ex) return partnerModal(ex, nn => { if (nn) { pi.value = nn; d.party = nn; } apLbl(); });
    partnerModal(null, name => { if (!name) return; pi.value = name; d.party = name; apLbl(); const dl = $("#vendor-dl", el); if (dl) dl.innerHTML = [...new Set(partnerNames(type).concat(type === "income" ? [] : listNames("vendor")))].map(n => opt(n)).join(""); }, { name: pi.value.trim(), kind: type === "income" ? "buyer" : "seller" }); };
  const pl = $("[data-pullshop]", el); if (pl) pl.onclick = async () => { let xs; try { xs = await pickUnrecorded(d.items.map(i => i.shopId).filter(Boolean)); } catch (e) { return toast(e.message, "bad"); } if (!xs) return;
    const defCat = cats.find(c => /วัตถุดิบ|อาหาร|ต้นทุน/.test(c)) || cats[0] || "";
    if (d.items.length === 1 && !d.items[0].name && !num(d.items[0].price)) d.items = [];
    xs.forEach(x => d.items.push({ name: x.name, category: defCat, qty: x.qty, unit: x.unit, price: x.price == null ? "" : x.price, stockItemId: x.itemId || "", shopId: x.shopId, pack: x.pack || undefined }));
    if (!d.description) { d.description = "ซื้อของ " + [...new Set(xs.map(x => x.poNo).filter(Boolean))].join(", "); const de = $("[name=description]", el); if (de) de.value = d.description; }
    redrawLines(); recalc(); toast("ใส่ " + xs.length + " รายการแล้ว · ตรวจราคา/หมวด แล้วกดบันทึก"); };
  const al = $("[data-addline]", el); if (al) al.onclick = () => { const last = d.items[d.items.length - 1]; d.items.push({ name: "", category: last ? last.category : cats[0], qty: 1, unit: "", price: "" }); redrawLines(); $$("tr[data-i]", el).pop().querySelector("[data-f=name]").focus(); };
  drawChans(); bindLines(); recalc(); dueToggle(); drawFiles();
  const save = $("[data-save]", el);
  if (save) save.onclick = () => withBtn(save, async () => {
    const needDue = d.unpaid || isCreditChannel(d.paymentChannel);
    const payload = { type, date: d.date, party: d.party, description: d.description, paymentChannel: d.paymentChannel, unpaid: d.unpaid, dueDate: needDue ? d.dueDate : "",
      items: d.items.map(i => ({ name: i.name, category: i.category, qty: num(i.qty, 0), unit: i.unit, price: num(i.price, 0), stockItemId: i.stockItemId || "", shopId: i.shopId || "", pack: i.pack || undefined })), discountType: d.discountType, discountValue: num(d.discountValue), vatMode: d.vatMode, note: d.note };
    if (!id && !d.unpaid && (d.months === "n" || d.months > 1) && isCreditChannel(d.paymentChannel)) {
      const months = Math.round(num($("[name=months]", el).value)), payDay = Math.round(num($("[name=payDay]", el).value));
      if (months < 2 || months > 60) throw new Error("จำนวนงวดผ่อนต้องอยู่ระหว่าง 2 - 60");
      if (payDay < 1 || payDay > 31) throw new Error("วันที่จ่ายต้องอยู่ระหว่าง 1 - 31");
      const hasStk = payload.items.some(i => i.stockItemId);
      if (hasStk && d.recv === "now" && (!d.recvDate || d.recvDate > today())) throw new Error("วันที่รับสินค้าไม่ถูกต้อง");
      const r = await bapi("POST", "/card-plans", { ...payload, months, payDay, firstMonth: $("[name=firstMonth]", el).value, interest: num($("[name=interest]", el).value),
        received: hasStk && d.recv === "now", receivedDate: d.recvDate, replacePlanId: prefill && prefill.replacePlanId || "" });
      if (hasStk) S.stockItems = null;
      if (prefill && prefill.replacePlanId) { try { await bapi("DELETE", "/card-plans/" + prefill.replacePlanId); } catch (e) { toast("บันทึกแผนใหม่แล้ว แต่ลบแผนเดิมไม่สำเร็จ: " + e.message + " — ยกเลิกแผนเดิมที่เมนูบัตรเครดิต", "bad"); } }
      toast(`${prefill ? "แก้ไขแผนผ่อนแล้ว" : "บันทึกผ่อน " + months + " งวดแล้ว"} · เดือนละ ${baht(r.perMonth)} · งวดแรก ${thDate(r.firstDue)}${r.stock && r.stock.lines ? (r.stock.received ? " · เข้าสต็อกแล้ว" : " · 📦 รอยืนยันรับสินค้า") : ""}`); m.close(); onSaved && onSaved(); return;
    }
    if (needDue && !d.dueDate) throw new Error("กรุณาระบุวันครบกำหนด" + W.settle);
    if (!needDue && !d.paymentChannel) throw new Error("กรุณาเลือก" + W.ch + " หรือกด “" + W.unpaid + "”");
    if (!id && payload.items.some(i => i.stockItemId)) { const rdt = d.recvDateR || d.date || today();
      if (d.recvR === "now" && (rdt > today() || (d.date && rdt < d.date))) throw new Error("วันที่รับสินค้าต้องไม่ก่อนวันที่เอกสาร และไม่เกินวันนี้");
      payload.stockRecv = d.recvR === "later" ? "await" : "done"; payload.stockRecvDate = rdt; }
    const r = id ? await bapi("PUT", "/records/" + id, payload) : await bapi("POST", "/records", payload);
    for (const f of pending) await bapi("POST", "/records/" + r.record.id + "/files", { filename: f.filename, mime: f.mime, data: f.data });
    if (payload.items.some(i => i.stockItemId) || id) S.stockItems = null;
    toast((id ? "บันทึกการแก้ไข " : "บันทึกเอกสาร ") + r.record.docNo + " แล้ว" + (payload.stockRecv === "await" ? " · 📦 รอยืนยันรับสินค้า" : "")); m.close(); onSaved && onSaved();
  }).catch(() => {});
  const del = $("[data-del]", el);
  if (del) del.onclick = async () => { if (!await confirmBox(`ลบเอกสาร ${d.docNo} ยอด ${baht(d.total)}?\nไฟล์แนบและรายการสต็อกที่ผูกไว้จะถูกลบด้วย`, { danger: true, okText: "ลบเอกสาร" })) return;
    try { await withBtn(del, () => bapi("DELETE", "/records/" + id)); } catch (e) { return; } S.stockItems = null; toast("ลบเอกสารแล้ว"); m.close(); onSaved && onSaved(); };
  const pr = $("[data-print]", el); if (pr) pr.onclick = () => printDoc(d);
  const cp = $("[data-copydoc]", el); if (cp) cp.onclick = () => { m.close(); openDoc(type, null, onSaved, { copy: true, fromNo: d.docNo, form: d }); };
  const ds = $("[data-dosettle]", el); if (ds) ds.onclick = () => withBtn(ds, async () => { const r = await bapi("POST", "/records/" + id + "/settle", { amount: $("[data-settleamt]", el).value, date: $("[data-settledate]", el).value, channel: $("[data-settlech]", el).value, note: $("[data-settlenote]", el).value });
    toast(r.settled === false ? "บันทึกแล้ว · คงค้าง " + baht(r.remaining) : "บันทึกการชำระครบแล้ว"); m.close(); onSaved && onSaved(); if (r.settled === false) openDoc(type, id, onSaved); }).catch(() => {});
  $$("[data-delpay]", el).forEach(b => { b.onclick = async () => { if (!await confirmBox("ลบรายการชำระนี้?", { danger: true, okText: "ลบ" })) return; try { await bapi("DELETE", "/records/" + id + "/payments/" + b.dataset.delpay); toast("ลบแล้ว"); m.close(); onSaved && onSaved(); openDoc(type, id, onSaved); } catch (e) { toast(e.message, "bad"); } }; });
  const us = $("[data-unsettle]", el); if (us) us.onclick = e => { e.preventDefault(); return withBtn(us, async () => { if ((d.payments || []).length && !await confirmBox("ลบการชำระทุกงวดของเอกสารนี้?", { danger: true, okText: "ลบทั้งหมด" })) return; await bapi("POST", "/records/" + id + "/settle", { undo: true }); toast("ยกเลิกสถานะชำระแล้ว"); m.close(); onSaved && onSaved(); }).catch(() => {}); };
}
function companyHead(title, sub) {
  const c = S.binfo.company, b = S.binfo.branch;
  return `<div class="head"><div style="display:flex;gap:12px">${c.logo ? `<img class="logo" src="${esc(c.logo)}">` : ""}<div><h1>${esc(c.name)}</h1><div>${esc(b.name)}${b.code ? " (" + esc(b.code) + ")" : ""}</div>
    <div class="muted">${esc(b.address || c.address || "")}</div><div class="muted">${(b.taxId || c.taxId) ? "เลขประจำตัวผู้เสียภาษี " + esc(b.taxId || c.taxId) : ""} ${(b.phone || c.phone) ? " โทร " + esc(b.phone || c.phone) : ""}</div></div></div>
    <div style="text-align:right"><h2>${title}</h2><div class="muted">${sub || ""}</div></div></div>`;
}
/* ===== v3.6 หน่วยแพ็ค: ซื้อเป็นถุง/แพ็ค แต่คิดราคาตามหน่วยย่อย (เช่น 2 ถุง × 3 กก. × 150 บาท/กก.) ===== */
const packQty = p => r4c(num(p.n) * num(p.per));
const r4c = x => Math.round(x * 10000) / 10000;
const packTxt = p => p ? `${fmtQ(p.n)} ${esc(p.unit)} × ${fmtQ(p.per)} ${esc(p.sub)} = ${fmtQ(packQty(p))} ${esc(p.sub)} · ${fmt(p.price)}/${esc(p.sub)}${p.f > 0 ? ` (1 ${esc(p.sub)} = ${fmtQ(p.f)} ${esc(p.fu || "")})` : ""}` : "";
const packDocTxt = p => p ? `${fmtQ(p.n)} ${esc(p.unit)} × ${fmtQ(p.per)} ${esc(p.sub)} (${fmt(num(p.per) * num(p.price))}/${esc(p.unit)})` : "";
// it = สินค้าในสต็อก (ถ้ามี) → หน่วยย่อยเลือกจากหน่วยของสินค้า, ค่าเริ่มต้นจากหน่วยเสริม (เช่น 1 ถุง = 3 กก.)
function packModal(init, it, name) {
  return new Promise(res => {
    const ex = it && (it.units || [])[0], p = init ? { ...init } : { unit: "", n: "", per: "", sub: it ? it.unit : "", price: "" };
    const subs = it ? unitsOf(it).filter(u => u.n) : [];
    const known = u => !it || subs.some(x => x.n.toLowerCase() === String(u || "").trim().toLowerCase());
    const m = openModal({ title: "หน่วยแพ็ค" + (name ? " · " + esc(name) : ""), body: `<div class="muted small" style="margin-bottom:10px">ซื้อเป็นถุง/แพ็ค แต่ร้านคิดราคาตามน้ำหนัก เช่น 2 ถุง × 3 กก. × 150 บาท/กก.</div>
      <div class="pk-grid">
        <label class="field"><span>หน่วยแพ็ค (พิมพ์เอง)</span><input class="input" data-k="unit" value="${esc(p.unit)}" placeholder="เช่น ถุง / แพ็ค / ลัง" autocomplete="off"></label>
        <label class="field"><span>จำนวนแพ็ค</span><input class="input num" data-k="n" inputmode="decimal" value="${esc(p.n)}" placeholder="2"></label>
        <label class="field"><span>ปริมาณต่อแพ็ค</span><input class="input num" data-k="per" inputmode="decimal" value="${esc(p.per)}" placeholder="3"></label>
        <label class="field"><span>หน่วยย่อย (พิมพ์เอง)</span><input class="input" data-k="sub" value="${esc(p.sub)}" placeholder="เช่น กก." autocomplete="off"></label>
        ${it ? `<label class="field pk-wide pk-conv" data-conv hidden><span>สต็อกนับเป็น “${esc(it.unit)}” — 1 <b data-cu></b> = กี่ ${esc(it.unit)}? <em>*</em></span><input class="input num" data-k="f" inputmode="decimal" value="${esc(p.f || "")}" placeholder="เช่น 0.1"></label>` : ""}
        <label class="field"><span>ราคาต่อแพ็ค (บาท)</span><input class="input num" data-pp inputmode="decimal" placeholder="ถ้ารู้ราคาทั้งแพ็ค"></label>
        <label class="field"><span>หรือ ราคาต่อหน่วยย่อย (บาท)</span><input class="input num" data-k="price" inputmode="decimal" value="${esc(p.price)}" placeholder="150"></label>
      </div><datalist id="pk-units">${[...new Set(["ถุง", "แพ็ค", "ลัง", "กล่อง", "กก.", "กรัม", "ลิตร"].concat(listNames("unit")))].map(n => opt(n)).join("")}</datalist>
      <div class="pk-quick"><span class="muted small">แตะเพื่อใส่เร็ว:</span>${ex ? `<button type="button" class="chip-btn" data-qx>${esc(ex.n)} ละ ${fmtQ(ex.f)} ${esc(it.unit)}</button>` : ""}${["ถุง", "แพ็ค", "ลัง"].map(u => `<button type="button" class="chip-btn" data-qu="${u}">${u}</button>`).join("")}<span class="pk-sep"></span>${[...new Set(subs.map(u => u.n).concat(["กก.", "กรัม", "ขีด", "ลิตร"]))].slice(0, 6).map(u => `<button type="button" class="chip-btn alt" data-qs="${esc(u)}">${esc(u)}</button>`).join("")}</div>
      <div class="pk-sum" data-sum></div>${it ? `<div class="small muted" style="margin-top:6px">สต็อกรับเข้าเป็น <b>${esc(it.unit)}</b> ตามปริมาณรวม</div>` : ""}`,
      foot: `${init ? `<button class="btn ghost danger-t" data-del>เอาแพ็คออก</button>` : ""}<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>ใช้หน่วยแพ็ค</button>` });
    let done = false; const oc = m.close; m.close = () => { if (!done) { done = true; res(null); } oc(); }; $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
    const get = () => { const o = {}; $$("[data-k]", m.el).forEach(x => { o[x.dataset.k] = x.value.trim(); }); return o; };
    const sum = () => { const o = get(), tq = num(o.n) * num(o.per);
      const cv = $("[data-conv]", m.el); if (cv) { cv.hidden = known(o.sub) || !o.sub; $("[data-cu]", m.el).textContent = o.sub; } $("[data-sum]", m.el).innerHTML = o.n && o.per ? `รวม <b>${fmtQ(tq)} ${esc(o.sub)}</b>${o.price !== "" ? ` · ${esc(o.unit || "แพ็ค")}ละ <b>${fmt(num(o.per) * num(o.price))}</b> · ยอดเงิน <b class="pk-amt">${baht(tq * num(o.price))}</b>` : ""}` : `<span class="muted">ใส่จำนวนแพ็คและปริมาณต่อแพ็ค</span>`; };
    // v4.0.11 ใส่ราคาต่อแพ็คได้ → คำนวณราคาต่อหน่วยย่อยให้เอง (ไม่ต้องกดเครื่องคิดเลข)
    const ppIn = $("[data-pp]", m.el), syncPP = () => { const o = get(); if (ppIn.value.trim() !== "" && num(o.per) > 0) { const x = $("[data-k=price]", m.el); x.value = r4c(num(ppIn.value) / num(o.per)); } sum(); };
    if (p.price !== "" && num(p.per) > 0) ppIn.value = r4c(num(p.per) * num(p.price));
    ppIn.oninput = syncPP; $("[data-k=price]", m.el).addEventListener("input", () => { ppIn.value = ""; }); $("[data-k=per]", m.el).addEventListener("input", () => { if (ppIn.value) syncPP(); });
    $$("[data-k]", m.el).forEach(x => { x.oninput = sum; x.onchange = sum; }); sum();
    const setK = (k, v) => { const x = $(`[data-k=${k}]`, m.el); if (x) x.value = v; };
    $$("[data-qu]", m.el).forEach(b => { b.onclick = () => { setK("unit", b.dataset.qu); sum(); }; });
    $$("[data-qs]", m.el).forEach(b => { b.onclick = () => { setK("sub", b.dataset.qs); sum(); }; });
    const qx = $("[data-qx]", m.el); if (qx) qx.onclick = () => { setK("unit", ex.n); setK("per", ex.f); setK("sub", it.unit); sum(); };
    setTimeout(() => { const f = $("[data-k=unit]", m.el); if (f && !p.unit) f.focus(); }, 50);
    const del = $("[data-del]", m.el); if (del) del.onclick = () => { done = true; res("remove"); oc(); };
    $("[data-ok]", m.el).onclick = () => { const o = get();
      if (!o.unit) { $("[data-k=unit]", m.el).focus(); return toast("พิมพ์ชื่อหน่วยแพ็ค เช่น ถุง", "bad"); } if (!(num(o.n) > 0)) return toast("ใส่จำนวน" + o.unit, "bad");
      if (!(num(o.per) > 0)) return toast("ใส่ปริมาณต่อ" + o.unit, "bad"); if (!o.sub) return toast("ใส่หน่วยย่อย เช่น กก.", "bad"); if (o.price === "" || !(num(o.price) >= 0)) return toast("ใส่ราคาต่อ" + o.sub, "bad");
      const kn = known(o.sub), sub = kn && it ? subs.find(x => x.n.toLowerCase() === o.sub.toLowerCase()).n : o.sub;
      if (!kn && !(num(o.f) > 0)) { const f = $("[data-k=f]", m.el); f.focus(); return toast(`ระบุว่า 1 ${o.sub} = กี่ ${it.unit} (เพื่อรับเข้าสต็อกให้ถูก)`, "bad"); }
      const out = { unit: o.unit, n: num(o.n), per: num(o.per), sub, price: num(o.price) }; if (!kn) { out.f = num(o.f); out.fu = it.unit; }
      done = true; res(out); oc(); };
  });
}
/* ===== v3.8 คู่ค้า (ผู้ซื้อ / ผู้ขาย) ===== */
const PK = { buyer: ["ผู้ซื้อ (ลูกค้า)", "blue"], seller: ["ผู้ขาย (ซัพพลายเออร์)", "warn"], both: ["ผู้ซื้อ + ผู้ขาย", "violet"] };
// รายชื่อคู่ค้าสำหรับช่อง "คู่ค้า" ในเอกสาร: รายรับ → ผู้ซื้อ · รายจ่าย/ลงทุน → ผู้ขาย
// v3.9.7 ช่องเลือกแบบค้นหาได้ (ใช้แทน datalist ที่ iPhone/iPad แสดงไม่ดี): แตะ = เห็นทั้งหมด · พิมพ์ = กรองทันที
function comboBox(inp, getOpts, onPick) {
  if (!inp || inp.readOnly || inp._combo) return; inp._combo = true;
  const wrap = inp.closest(".combo") || inp.parentElement; const dd = document.createElement("div"); dd.className = "combo-dd"; dd.hidden = true; wrap.appendChild(dd);
  const arrow = document.createElement("button"); arrow.type = "button"; arrow.className = "combo-arrow"; arrow.innerHTML = "▾"; arrow.title = "แสดงรายชื่อทั้งหมด"; wrap.appendChild(arrow); wrap.classList.add("has-arrow");
  let hi = -1, shown = [], showAll = false;
  arrow.addEventListener("mousedown", e => e.preventDefault());
  arrow.onclick = () => { if (!dd.hidden && showAll) { dd.hidden = true; return; } showAll = true; hi = -1; draw(); inp.focus({ preventScroll: true }); };
  const draw = () => { const q = showAll ? "" : inp.value.trim().toLowerCase(), all = getOpts();
    const exact = all.some(o => o.name.toLowerCase() === q);
    shown = (q && !exact ? all.filter(o => (o.name + " " + (o.sub || "")).toLowerCase().includes(q)) : all).slice(0, 60);
    dd.innerHTML = shown.length ? shown.map((o, k) => { const n = esc(o.name), i = q && !exact ? o.name.toLowerCase().indexOf(q) : -1;
        return `<div class="combo-o ${k === hi ? "hi" : ""} ${o.name === inp.value ? "on" : ""}" data-k="${k}"><span class="grow">${i >= 0 ? esc(o.name.slice(0, i)) + "<mark>" + esc(o.name.slice(i, i + q.length)) + "</mark>" + esc(o.name.slice(i + q.length)) : n}</span>${o.sub ? `<small>${esc(o.sub)}</small>` : ""}</div>`; }).join("")
      : `<div class="combo-empty">${all.length ? "ไม่พบ “" + esc(inp.value) + "” — ใช้ชื่อที่พิมพ์ได้เลย" : "ยังไม่มีรายชื่อ — กด “+ เพิ่มคู่ค้า”"}</div>`;
    dd.hidden = false; };
  const pick = o => { inp.value = o.name; dd.hidden = true; inp.dispatchEvent(new Event("input", { bubbles: true })); onPick && onPick(o); };
  inp.addEventListener("focus", () => { hi = -1; showAll = true; draw(); }); // แตะช่อง = เห็นทั้งหมด (เปลี่ยนชื่อได้ง่าย)
  inp.addEventListener("click", () => { if (dd.hidden) draw(); });
  inp.addEventListener("input", e => { if (e.isTrusted === false && dd.hidden) return; hi = -1; showAll = false; draw(); });
  inp.addEventListener("blur", () => setTimeout(() => { dd.hidden = true; }, 150));
  inp.addEventListener("keydown", e => { if (dd.hidden) return; if (e.key === "ArrowDown") { hi = Math.min(shown.length - 1, hi + 1); draw(); e.preventDefault(); } else if (e.key === "ArrowUp") { hi = Math.max(0, hi - 1); draw(); e.preventDefault(); } else if (e.key === "Enter" && hi >= 0) { pick(shown[hi]); e.preventDefault(); } else if (e.key === "Escape") dd.hidden = true; });
  dd.addEventListener("mousedown", e => e.preventDefault());
  dd.addEventListener("click", e => { const o = e.target.closest("[data-k]"); if (o) pick(shown[Number(o.dataset.k)]); });
}
const partnerOpts = type => { const want = type === "income" ? "buyer" : "seller", ps = (S.partners || []).filter(p => p.active);
  const fit = p => p.kind === "both" || p.kind === want;
  const sorted = ps.filter(fit).sort((a, b) => a.name.localeCompare(b.name, "th")).concat(ps.filter(p => !fit(p)).sort((a, b) => a.name.localeCompare(b.name, "th")));
  const names = new Set(ps.map(p => p.name));
  return sorted.map(p => ({ name: p.name, sub: [fit(p) ? "" : PK[p.kind][0], p.contact, p.phone].filter(Boolean).join(" · ") })).concat(type === "income" ? [] : listNames("vendor").filter(n => !names.has(n)).map(n => ({ name: n, sub: "ร้านค้า" }))); };
const partnerNames = type => (S.partners || []).filter(p => p.active && (p.kind === "both" || p.kind === (type === "income" ? "buyer" : "seller"))).map(p => p.name);
async function loadPartners(force) { if (!S.partners || force || S.partnersBid !== S.bid) { try { S.partners = (await bapi("GET", "/partners")).partners; S.partnersBid = S.bid; } catch (e) { S.partners = []; } } return S.partners; }
function partnerModal(p, after, preset) {
  const isNew = !p; p = p || { kind: (preset && preset.kind) || "seller", name: (preset && preset.name) || "", contact: "", phone: "", taxId: "", address: "", note: "" };
  const m = openModal({ title: isNew ? "เพิ่มคู่ค้า" : "แก้ไขคู่ค้า", body: `<div class="field"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:6px;font-weight:500">ประเภท <em>*</em></span>
      <div class="pk-kinds">${Object.entries(PK).map(([k, [l]]) => `<label class="pk-kind"><input type="radio" name="kind" value="${k}" ${p.kind === k ? "checked" : ""}><span>${k === "buyer" ? "🧾" : k === "seller" ? "🚚" : "🔁"} ${l}</span></label>`).join("")}</div></div>
    <div class="grid g2" style="margin-top:12px"><label class="field"><span>ชื่อคู่ค้า / ร้าน / บริษัท <em>*</em></span><input class="input" name="name" value="${esc(p.name)}" placeholder="เช่น ร้านเจ๊หมู ตลาดเมืองใหม่"></label>
      <label class="field"><span>ผู้ติดต่อ</span><input class="input" name="contact" value="${esc(p.contact)}"></label>
      <label class="field"><span>เบอร์โทร</span><input class="input" name="phone" inputmode="tel" value="${esc(p.phone)}"></label>
      <label class="field"><span>เลขผู้เสียภาษี (13 หลัก)</span><input class="input" name="taxId" inputmode="numeric" value="${esc(p.taxId)}"></label></div>
    <label class="field" style="margin-top:10px"><span>ที่อยู่</span><textarea class="input" name="address" rows="2">${esc(p.address)}</textarea></label>
    <label class="field" style="margin-top:10px"><span>หมายเหตุ</span><input class="input" name="note" value="${esc(p.note)}" placeholder="เช่น ส่งของทุกเช้า · เครดิต 30 วัน"></label>
    ${!isNew ? `<label class="check" style="margin-top:10px"><input type="checkbox" name="renameDocs" checked> ถ้าเปลี่ยนชื่อ ให้เปลี่ยนชื่อในเอกสารเดิมด้วย</label>` : ""}`,
    foot: `${isNew ? "" : `<div class="left"><button class="btn danger" data-pdel>${icon("trash")}</button></div>`}<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-psave>${icon("check")} บันทึก</button>` });
  const sv = $("[data-psave]", m.el); sv.onclick = () => withBtn(sv, async () => { const f = formData(m.el); const k = $("[name=kind]:checked", m.el); f.kind = k ? k.value : "";
    // ชื่อซ้ำกับคู่ค้าที่มีอยู่ → อัปเดตข้อมูลรายเดิมแทนการสร้างใหม่
    const dup = isNew && (S.partners || []).find(x => x.name.trim().toLowerCase() === String(f.name || "").trim().toLowerCase());
    if (dup && !await confirmBox(`มีคู่ค้า "${dup.name}" อยู่แล้ว\nอัปเดตข้อมูลของรายเดิมด้วยข้อมูลที่กรอกนี้?`, { okText: "อัปเดตรายเดิม" })) return;
    const r = dup ? await bapi("PUT", "/partners/" + dup.id, { ...f, contact: f.contact || dup.contact, phone: f.phone || dup.phone, taxId: f.taxId || dup.taxId, address: f.address || dup.address, note: f.note || dup.note })
      : isNew ? await bapi("POST", "/partners", f) : await bapi("PUT", "/partners/" + p.id, f);
    await loadPartners(true); toast(dup ? "อัปเดตคู่ค้าเดิมแล้ว" : "บันทึกคู่ค้าแล้ว"); m.close(); after && after(f.name, r); }).catch(() => {});
  const dl = $("[data-pdel]", m.el); if (dl) dl.onclick = async () => { if (!await confirmBox(`ลบคู่ค้า "${p.name}"? (เอกสารเดิมยังอยู่ ไม่ถูกลบ)`, { danger: true, okText: "ลบ" })) return; try { await bapi("DELETE", "/partners/" + p.id); await loadPartners(true); toast("ลบแล้ว"); m.close(); after && after(); } catch (e) { toast(e.message, "bad"); } };
}
BRANCH_PAGES.partners = { title: () => "คู่ค้า", state: { kind: "", q: "", sort: "amt" }, async render(c) {
  const st = this.state, self = this, ed = canEdit(["income", "expense", "invest"]);
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>คู่ค้า</h2><div class="muted small">สรุปยอดซื้อ-ขายของแต่ละเจ้า · แตะชื่อเพื่อดูว่ามีค่าอะไรบ้าง</div></div>${rangeBar()}${ed ? `<button class="btn" data-imp hidden></button><button class="btn primary" data-new>${icon("plus")} เพิ่มคู่ค้า</button>` : ""}</div>
    <div class="mini-kpis" data-pk4></div>
    <div class="row wrap" style="gap:8px;margin:12px 0"><div class="seg">${[["", "ทั้งหมด"], ["seller", "ผู้ขาย (ร้านซื้อ)"], ["buyer", "ผู้ซื้อ (ร้านขาย)"], ["none", "ยังไม่บันทึกเป็นคู่ค้า"]].map(([k, l]) => `<button data-pk="${k}" class="${st.kind === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <input class="input" data-pq placeholder="ค้นหาชื่อ / เบอร์" value="${esc(st.q)}" style="max-width:220px">
      <select class="input" data-psort style="width:auto">${[["amt", "เรียง: ยอดรวมมากสุด"], ["exp", "ร้านซื้อมากสุด"], ["inc", "ร้านขายมากสุด"], ["due", "ยอดค้างมากสุด"], ["last", "ล่าสุด"], ["name", "ชื่อ ก-ฮ"]].map(([k, l]) => opt(k, l, st.sort === k)).join("")}</select></div>
    <div data-pb><div class="boot" style="height:140px"><div class="spinner"></div></div></div>`;
  bindRange(c, () => self.render(c));
  const [sum] = await Promise.all([bapi("GET", "/partners/summary?" + rq()), loadPartners(true)]);
  const rows = sum.rows;
  const K = (l, v, cls, sub) => `<div class="mini-kpi"><div class="l">${l}</div><div class="v ${cls || ""}">${v}</div>${sub ? `<div class="small muted">${sub}</div>` : ""}</div>`;
  const tE = rows.reduce((a, r) => a + r.expense, 0), tI = rows.reduce((a, r) => a + r.income, 0), tP = rows.reduce((a, r) => a + r.payable, 0), tR = rows.reduce((a, r) => a + r.receivable, 0);
  $("[data-pk4]", c).innerHTML = K("ร้านซื้อจากคู่ค้า (รายจ่าย)", baht(tE), "neg", rows.filter(r => r.expense).length + " เจ้า") + K("ร้านขายให้คู่ค้า (รายรับ)", baht(tI), "pos", rows.filter(r => r.income).length + " เจ้า") + K("ค้างจ่ายคู่ค้า (ทั้งหมด)", baht(tP), tP ? "neg" : "") + K("ค้างรับจากคู่ค้า (ทั้งหมด)", baht(tR));
  const mx = Math.max(1, ...rows.map(r => r.expense + r.income));
  const draw = () => { const q = st.q.trim().toLowerCase();
    const list = rows.filter(r => (st.kind === "none" ? !r.partnerId : !st.kind || r.kind === st.kind || r.kind === "both" || (!r.partnerId && (st.kind === "seller" ? r.expense : r.income)))
      && (!q || (r.name + " " + r.phone).toLowerCase().includes(q)))
      .sort((a, b) => st.sort === "name" ? a.name.localeCompare(b.name, "th") : st.sort === "last" ? (b.lastDate || "").localeCompare(a.lastDate || "") : st.sort === "exp" ? b.expense - a.expense : st.sort === "inc" ? b.income - a.income : st.sort === "due" ? (b.payable + b.receivable) - (a.payable + a.receivable) : (b.expense + b.income) - (a.expense + a.income));
    $("[data-pb]", c).innerHTML = list.length ? `<div class="card"><div class="tbl-wrap"><table class="tbl pt-tbl"><thead><tr><th>คู่ค้า</th><th class="num">ร้านซื้อ (รายจ่าย)</th><th class="num">ร้านขาย (รายรับ)</th><th class="num">ค้างชำระ</th><th>เอกสาร</th><th></th></tr></thead><tbody>
      ${list.map(r => `<tr class="click ${r.active ? "" : "muted"}" data-pn="${esc(r.name)}"><td><div class="row" style="gap:6px;flex-wrap:wrap"><b>${esc(r.name)}</b>${r.partnerId ? `<span class="chip ${PK[r.kind][1]} plain">${PK[r.kind][0]}</span>` : (r.manual ? `<span class="chip plain" title="ชื่อนี้มีในเอกสาร แต่ยังไม่ได้บันทึกเป็นคู่ค้า">ยังไม่บันทึก</span>` : `<span class="chip plain" title="ชื่อจากเอกสารที่ระบบสร้าง (POS / เงินเดือน / เบิกเงิน / โอนสต็อก)">จากระบบ</span>`)}</div>
          ${r.expense + r.income ? `<div class="pt-bar"><i class="e" style="width:${r.expense / mx * 100}%"></i><i class="i" style="width:${r.income / mx * 100}%"></i></div>` : ""}${r.phone ? `<div class="small muted">${esc(r.phone)}</div>` : ""}</td>
        <td class="num">${r.expense ? `<b>${fmt(r.expense)}</b>` : `<span class="muted">-</span>`}</td><td class="num">${r.income ? `<b class="pos">${fmt(r.income)}</b>` : `<span class="muted">-</span>`}</td>
        <td class="num">${r.payable ? `<span class="neg">จ่าย ${fmt(r.payable)}</span>` : ""}${r.receivable ? `<div>รับ ${fmt(r.receivable)}</div>` : ""}${!r.payable && !r.receivable ? `<span class="muted">-</span>` : ""}</td>
        <td class="small">${r.docs ? `${r.docs} ใบ<div class="muted">ล่าสุด ${thDate(r.lastDate, true)}</div>` : `<span class="muted">ไม่มีในช่วงนี้</span>`}</td><td class="muted">›</td></tr>`).join("")}</tbody>
      <tfoot><tr><td>รวม ${list.length} เจ้า</td><td class="num">${fmt(list.reduce((a, r) => a + r.expense, 0))}</td><td class="num">${fmt(list.reduce((a, r) => a + r.income, 0))}</td><td colspan="3"></td></tr></tfoot></table></div></div>`
      : `<div class="card card-b">${emptyBox(rows.length ? "ไม่พบคู่ค้าที่ค้นหา" : "ยังไม่มีคู่ค้า — กด “เพิ่มคู่ค้า” หรือใส่ชื่อคู่ค้าในเอกสารรายรับ/รายจ่าย", "users")}</div>`;
    $$("[data-pn]", c).forEach(tr => { tr.onclick = e => { if (e.target.closest("a")) return; partnerDetail(tr.dataset.pn, () => self.render(c)); }; }); };
  draw();
  $$("[data-pk]", c).forEach(b => { b.onclick = () => { st.kind = b.dataset.pk; $$("[data-pk]", c).forEach(x => x.classList.toggle("on", x === b)); draw(); }; });
  $("[data-psort]", c).onchange = e => { st.sort = e.target.value; draw(); };
  const pq = $("[data-pq]", c); pq.oninput = debounce(() => { st.q = pq.value; draw(); }, 200);
  const nw = $("[data-new]", c); if (nw) nw.onclick = () => partnerModal(null, () => self.render(c), { kind: st.kind === "buyer" ? "buyer" : "seller" });
  const un = rows.filter(r => !r.partnerId && r.manual).length, ib = $("[data-imp]", c);
  if (ib) { ib.hidden = !un; ib.innerHTML = `${icon("download")} นำเข้าชื่อจากเอกสาร (${un})`;
    ib.onclick = async () => { if (!await confirmBox(`บันทึกชื่อในเอกสารที่ยังไม่เป็นคู่ค้า ${un} ราย เข้าเป็นคู่ค้า?\n• มีแต่รายรับ = ผู้ซื้อ · มีแต่รายจ่าย = ผู้ขาย · มีทั้งสอง = ทั้งสอง\n• ไม่รวมเอกสารที่ระบบสร้างเอง (POS / เงินเดือน / เบิกเงิน / โอนสต็อก)\n• แก้ประเภท/ข้อมูลติดต่อทีหลังได้`, { okText: "นำเข้า" })) return;
      try { const r = await bapi("POST", "/partners/import"); toast(r.added.length ? "นำเข้าแล้ว " + r.added.length + " ราย" : "ไม่มีชื่อใหม่ให้นำเข้า"); self.render(c); } catch (e) { toast(e.message, "bad"); } }; }
} };
// รายละเอียดคู่ค้า: ค่าอะไรบ้าง (แยกตามรายการ / หมวด / เอกสาร) ในช่วงวันที่ที่เลือก
// รายละเอียดคู่ค้า: เอกสารรายรับ-รายจ่ายทั้งหมดของรายนี้ (เลือกช่วงเวลาได้) + แยกตามรายการ / หมวด
async function partnerDetail(name, after, opt0) {
  const tdy = today(), ym = tdy.slice(0, 7), pm = (() => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 2, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); })();
  const lastDay = m2 => m2 + "-" + String(new Date(+m2.slice(0, 4), +m2.slice(5, 7), 0).getDate()).padStart(2, "0");
  const PR = { all: ["ทั้งหมด", "", ""], m: ["เดือนนี้", ym + "-01", tdy], pm: ["เดือนก่อน", pm + "-01", lastDay(pm)], y: ["ปีนี้", tdy.slice(0, 4) + "-01-01", tdy], c: ["กำหนดเอง"] };
  const st = { per: (opt0 && opt0.per) || "all", from: (opt0 && opt0.from) || ym + "-01", to: (opt0 && opt0.to) || tdy, tab: (opt0 && opt0.tab) || "docs", ty: "" };
  const ed = canEdit(["income", "expense", "invest"]);
  const m = openModal({ size: "lg", title: esc(name), body: `<div data-pdh></div><div class="row wrap pd-per" style="gap:8px;margin:10px 0"><div class="seg sm">${Object.entries(PR).map(([k, [l]]) => `<button data-per="${k}" class="${st.per === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <span data-cust class="row" style="gap:6px" ${st.per === "c" ? "" : "hidden"}><input type="date" class="input sm" data-pf value="${st.from}"><span class="muted">–</span><input type="date" class="input sm" data-pt value="${st.to}"></span></div>
    <div data-pdk></div><div class="row wrap" style="gap:8px;margin:14px 0 10px"><div class="seg" data-tabs>${[["docs", "เอกสาร"], ["items", "แยกตามรายการ"], ["cats", "แยกตามหมวด"]].map(([k, l]) => `<button data-tab="${k}" class="${st.tab === k ? "on" : ""}">${l}</button>`).join("")}</div><span data-tyw></span></div>
    <div data-pdb><div class="boot" style="height:120px"><div class="spinner"></div></div></div>`,
    foot: `<div class="left" data-pfoot></div><button class="btn" data-csv>${icon("download")} CSV</button><button class="btn primary" data-close>ปิด</button>` });
  let d = null;
  const okT = t => st.ty === "all" || (st.ty === "income" ? t === "income" : t !== "income"), tyChip = t => d.expense && d.income ? `<span class="chip ${TYPE[t].chip} plain">${t === "income" ? "รับ" : "จ่าย"}</span> ` : "";
  const drawBody = () => { const B = $("[data-pdb]", m.el);
    if (st.tab === "items") { const L = d.items.filter(i => okT(i.type)), tot = L.reduce((a, i) => a + i.amount, 0);
      B.innerHTML = L.length ? `<div class="tbl-wrap"><table class="tbl pd-items"><thead><tr><th>รายการ</th><th class="num">จำนวนรวม</th><th class="num">ราคาเฉลี่ย</th><th class="num">ล่าสุด</th><th class="num">ยอดรวม</th></tr></thead><tbody>
        ${L.map(i => `<tr><td>${tyChip(i.type)}<b>${esc(i.name)}</b><div class="small muted">${esc(i.category)} · ${i.n} ครั้ง${i.minP != null && i.maxP != null && Math.abs(i.maxP - i.minP) > 0.004 ? ` · ราคา ${fmt(i.minP)}–${fmt(i.maxP)}` : ""}</div></td>
          <td class="num">${i.qty ? fmtQ(i.qty) + " " + esc(i.unit) : "-"}</td><td class="num">${i.qty ? fmt(i.amount / i.qty) : "-"}</td><td class="num small">${i.qty ? fmt(i.lastPrice) : ""}<div class="muted">${thDate(i.last, true)}</div></td><td class="num"><b>${fmt(i.amount)}</b><div class="small muted">${tot ? Math.round(i.amount / tot * 100) : 0}%</div></td></tr>`).join("")}</tbody>
        <tfoot><tr><td>${L.length} รายการ</td><td></td><td></td><td></td><td class="num">${fmt(tot)}</td></tr></tfoot></table></div>` : emptyBox("ไม่มีรายการในช่วงนี้", "list"); }
    else if (st.tab === "cats") { const L = d.categories.filter(x => okT(x.type)), tot = L.reduce((a, x) => a + x.amount, 0);
      B.innerHTML = L.length ? `<div class="pd-cats">${L.map(x => `<div class="pd-cat"><div class="row"><span class="grow">${tyChip(x.type)}${esc(x.category)} <span class="muted small">· ${x.n} รายการ</span></span><b>${fmt(x.amount)}</b></div><div class="pt-bar"><i class="${x.type === "income" ? "i" : "e"}" style="width:${tot ? x.amount / tot * 100 : 0}%"></i></div></div>`).join("")}</div>` : emptyBox("ไม่มีรายการในช่วงนี้", "list"); }
    else { const L = d.records.filter(r => okT(r.type)), ti = L.filter(r => r.type === "income").reduce((a, r) => a + r.total, 0), te = L.filter(r => r.type !== "income").reduce((a, r) => a + r.total, 0);
      B.innerHTML = L.length ? `<div class="tbl-wrap"><table class="tbl pd-docs"><thead><tr><th>วันที่ / เลขที่</th><th>รายละเอียด</th><th class="num">ยอด</th></tr></thead><tbody>
        ${L.map(r => `<tr class="click" data-rid="${r.id}" data-rt="${r.type}"><td style="white-space:nowrap">${thDate(r.date, true)}<div class="small muted doc">${esc(r.docNo)}</div></td>
          <td>${tyChip(r.type)}${esc(r.description || r.category || "-")}<div class="small muted">${esc(r.category)}${r.paymentChannel ? " · " + esc(r.paymentChannel) : ""}</div><div style="margin-top:3px">${statusChip(r)}</div></td>
          <td class="num"><b class="${r.type === "income" ? "pos" : ""}">${r.type === "income" ? "+" : "−"}${fmt(r.total)}</b></td></tr>`).join("")}</tbody>
        <tfoot><tr><td>${L.length} ใบ</td><td class="small">${ti ? "รับ " + fmt(ti) : ""}${ti && te ? " · " : ""}${te ? "จ่าย " + fmt(te) : ""}</td><td class="num">${ti && te ? fmt(ti - te) : fmt(ti || te)}</td></tr></tfoot></table></div>` : emptyBox("ไม่มีเอกสารในช่วงนี้", "list");
      $$("[data-rid]", B).forEach(tr => { tr.onclick = () => openDoc(tr.dataset.rt, tr.dataset.rid, () => { m.close(); partnerDetail(name, after, st); }); }); } };
  const load = async () => { $("[data-pdb]", m.el).innerHTML = `<div class="boot" style="height:120px"><div class="spinner"></div></div>`;
    const [f, t] = st.per === "c" ? [st.from, st.to] : [PR[st.per][1], PR[st.per][2]];
    try { d = await bapi("GET", "/partners/detail?name=" + encodeURIComponent(name) + (f ? "&from=" + f + "&to=" + t : "")); } catch (e) { toast(e.message, "bad"); return; }
    const p = d.partner;
    $("[data-pdh]", m.el).innerHTML = `<div class="row wrap" style="gap:8px">${p ? `<span class="chip ${PK[p.kind][1]}">${PK[p.kind][0]}</span>${p.contact ? `<span class="small">${esc(p.contact)}</span>` : ""}${p.phone ? `<a class="small" href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : ""}${p.taxId ? `<span class="small muted">เลขภาษี ${esc(p.taxId)}</span>` : ""}` : `<span class="chip plain">ยังไม่ได้บันทึกเป็นคู่ค้า</span>`}</div>`;
    $("[data-pdk]", m.el).innerHTML = `<div class="mini-kpis">${d.expense || !d.income ? `<div class="mini-kpi"><div class="l">ร้านซื้อ (รายจ่าย)</div><div class="v neg">${baht(d.expense)}</div></div>` : ""}${d.income ? `<div class="mini-kpi"><div class="l">ร้านขาย (รายรับ)</div><div class="v pos">${baht(d.income)}</div></div>` : ""}<div class="mini-kpi"><div class="l">เอกสาร</div><div class="v">${d.records.length} ใบ</div><div class="small muted">${f ? thDate(f, true) + " – " + thDate(t, true) : "ทั้งหมดที่เคยมี"}</div></div>${d.payable ? `<div class="mini-kpi"><div class="l">ค้างจ่าย (ทั้งหมด)</div><div class="v neg">${baht(d.payable)}</div></div>` : ""}${d.receivable ? `<div class="mini-kpi"><div class="l">ค้างรับ (ทั้งหมด)</div><div class="v">${baht(d.receivable)}</div></div>` : ""}</div>`;
    if (!st.ty || (st.ty !== "all" && !(d.expense && d.income))) st.ty = d.expense && d.income ? "all" : d.income ? "income" : "expense";
    $("[data-tyw]", m.el).innerHTML = d.expense && d.income ? `<div class="seg sm">${[["all", "ทั้งหมด"], ["expense", "รายจ่าย"], ["income", "รายรับ"]].map(([k, l]) => `<button data-ty="${k}" class="${st.ty === k ? "on" : ""}">${l}</button>`).join("")}</div>` : "";
    $$("[data-ty]", m.el).forEach(b => { b.onclick = () => { st.ty = b.dataset.ty; $$("[data-ty]", m.el).forEach(x => x.classList.toggle("on", x === b)); drawBody(); }; });
    $("[data-pfoot]", m.el).innerHTML = `${p && ed ? `<button class="btn" data-edp>${icon("edit")} แก้ไขข้อมูลคู่ค้า</button>` : ""}${!p && ed ? `<button class="btn" data-addp>${icon("plus")} บันทึกเป็นคู่ค้า</button>` : ""}`;
    const ep = $("[data-edp]", m.el); if (ep) ep.onclick = () => partnerModal(p, nn => { m.close(); after && after(); if (nn) partnerDetail(nn, after, st); });
    const ap = $("[data-addp]", m.el); if (ap) ap.onclick = () => partnerModal(null, () => { m.close(); after && after(); partnerDetail(name, after, st); }, { name: d.name, kind: d.income && !d.expense ? "buyer" : d.income && d.expense ? "both" : "seller" });
    drawBody(); };
  $$("[data-per]", m.el).forEach(b => { b.onclick = () => { st.per = b.dataset.per; $$("[data-per]", m.el).forEach(x => x.classList.toggle("on", x === b)); $("[data-cust]", m.el).hidden = st.per !== "c"; load(); }; });
  $("[data-pf]", m.el).onchange = e => { st.from = e.target.value; if (st.to < st.from) { st.to = st.from; $("[data-pt]", m.el).value = st.to; } load(); };
  $("[data-pt]", m.el).onchange = e => { st.to = e.target.value; load(); };
  $$("[data-tab]", m.el).forEach(b => { b.onclick = () => { st.tab = b.dataset.tab; $$("[data-tab]", m.el).forEach(x => x.classList.toggle("on", x === b)); if (d) drawBody(); }; });
  $("[data-csv]", m.el).onclick = () => { if (!d) return; if (st.tab === "docs") downloadCSV("คู่ค้า-" + d.name + "-เอกสาร.csv", [["วันที่", "เลขที่", "ประเภท", "รายละเอียด", "หมวด", "ยอด", "สถานะ"], ...d.records.map(r => [r.date, r.docNo, r.type === "income" ? "รายรับ" : "รายจ่าย", r.description, r.category, r.total, r.settledAt ? "ชำระแล้ว" : r.dueDate ? "ค้างชำระ" : "ชำระแล้ว"])]);
    else downloadCSV("คู่ค้า-" + d.name + ".csv", [["ประเภท", "รายการ", "หมวด", "จำนวนรวม", "หน่วย", "ราคาเฉลี่ย", "ครั้ง", "ยอดรวม"], ...d.items.map(i => [i.type === "income" ? "รายรับ" : "รายจ่าย", i.name, i.category, i.qty, i.unit, i.qty ? r2(i.amount / i.qty) : "", i.n, i.amount])]); };
  load();
}
function printDoc(d) {
  const T = TYPE[d.type], t = calcDoc({ ...d, items: d.items.map(i => ({ ...i })) });
  const html = companyHead(T.doc, `เลขที่ <b>${esc(d.docNo)}</b><br>วันที่ ${thDate(d.date)}`) +
    `<table style="margin-bottom:12px"><tr><td style="border:0;padding:0 0 4px"><b>${T.party}:</b> ${esc(d.party || "-")}</td><td style="border:0;text-align:right"><b>ช่องทาง:</b> ${esc(d.paymentChannel || "-")}${d.dueDate ? ` · ครบกำหนด ${thDate(d.dueDate)}` : ""}</td></tr></table>
    <table><thead><tr><th>#</th><th>รายละเอียด</th><th>หมวด</th><th class="num">จำนวน</th><th class="num">ราคา/หน่วย</th><th class="num">จำนวนเงิน</th></tr></thead><tbody>
    ${d.items.map((i, k) => `<tr><td>${k + 1}</td><td>${esc(i.name)}${i.pack ? `<div class="small" style="color:#666">📦 ${packDocTxt(i.pack)}</div>` : ""}</td><td>${esc(i.category)}</td><td class="num">${fmtQ(i.qty)} ${esc(i.unit || "")}</td><td class="num">${fmt(i.price)}</td><td class="num">${fmt(i.amount)}</td></tr>`).join("")}</tbody>
    <tfoot><tr><td colspan="5" class="num">รวมเป็นเงิน</td><td class="num">${fmt(t.subtotal)}</td></tr>${t.discount ? `<tr><td colspan="5" class="num">ส่วนลด</td><td class="num">-${fmt(t.discount)}</td></tr>` : ""}
    ${d.vatMode !== "none" ? `<tr><td colspan="5" class="num">ภาษีมูลค่าเพิ่ม 7% ${d.vatMode === "incl" ? "(รวมในราคา)" : ""}</td><td class="num">${fmt(t.vat)}</td></tr>` : ""}
    <tr><td colspan="5" class="num">ยอดสุทธิ (${bahtText(t.total)})</td><td class="num" style="font-size:14px">${fmt(t.total)}</td></tr></tfoot></table>
    ${d.note ? `<p><b>หมายเหตุ:</b> ${esc(d.note)}</p>` : ""}<div class="sig"><div>ผู้จัดทำ</div><div>ผู้อนุมัติ</div></div>`;
  printHTML(d.docNo, html);
}

/* ---------- ledger ---------- */
BRANCH_PAGES.ledger = { title: () => "สมุดบัญชี / รายงาน", async render(c) {
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>สมุดบัญชี</h2><div class="muted small">รายการรับ-จ่ายทั้งหมดเรียงตามวันที่ พร้อมยอดคงเหลือสะสม</div></div>${rangeBar()}</div>
    <div class="card"><div class="toolbar"><div class="seg" data-tf>${[["all", "ทั้งหมด"], ["income", "รายรับ"], ["expense", "รายจ่าย"], ["invest", "สินทรัพย์"]].map(([k, l], i) => `<button data-t="${k}" class="${i ? "" : "on"}">${l}</button>`).join("")}</div><div class="grow"></div>
      <button class="btn sm" data-print>${icon("print")} พิมพ์ / PDF</button><button class="btn sm" data-csv>${icon("download")} Excel (CSV)</button></div><div class="tbl-wrap" data-tbl><div class="boot" style="height:200px"><div class="spinner"></div></div></div></div>
    <div class="dash-grid even" style="margin-top:14px" data-pl></div>`;
  bindRange(c, () => BRANCH_PAGES.ledger.render(c));
  const recs = (await bapi("GET", "/records?" + rq())).records.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  let tf = "all";
  const rowsOf = () => recs.filter(r => tf === "all" || r.type === tf);
  const draw = () => {
    const rows = rowsOf(); let bal = 0, ti = 0, to = 0;
    const body = rows.map(r => { const inc = r.type === "income" ? r.total : 0, out = r.type !== "income" ? r.total : 0; bal += inc - out; ti += inc; to += out;
      return `<tr class="click" data-id="${r.id}" data-type="${r.type}"><td>${thDate(r.date, true)}</td><td class="doc">${esc(r.docNo)}</td><td><span class="chip ${TYPE[r.type].chip} plain">${TYPE[r.type].th.split(" ")[0]}</span></td><td><div class="desc">${esc(r.party ? r.party + " · " : "")}${esc(r.description)}</div><div class="muted small desc">${esc(r.category)}</div></td><td class="small">${esc(r.paymentChannel)}</td>
        <td class="num">${inc ? fmt(inc) : ""}</td><td class="num">${out ? fmt(out) : ""}</td><td class="num bold ${bal < 0 ? "neg" : ""}">${fmt(bal)}</td></tr>`; }).join("");
    $("[data-tbl]", c).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>วันที่</th><th>เลขที่</th><th>ประเภท</th><th>รายละเอียด</th><th>ช่องทาง</th><th class="num">รับ</th><th class="num">จ่าย</th><th class="num">คงเหลือสะสม</th></tr></thead><tbody>${body}</tbody>
      <tfoot><tr><td colspan="5">รวม ${rows.length} รายการ</td><td class="num">${fmt(ti)}</td><td class="num">${fmt(to)}</td><td class="num ${ti - to < 0 ? "neg" : ""}">${fmt(ti - to)}</td></tr></tfoot></table>` : emptyBox("ไม่มีรายการในช่วงนี้", "ledger");
    $$("tr[data-id]", c).forEach(tr => { tr.onclick = () => openDoc(tr.dataset.type, tr.dataset.id, () => BRANCH_PAGES.ledger.render(c)); });
  };
  // งบกำไรขาดทุนอย่างย่อ
  const sumCat = type => { const m = {}; recs.filter(r => r.type === type).forEach(r => { const sub = r.subtotal || 0; r.items.forEach(it => { const share = sub > 0 ? r.total * (it.amount / sub) : r.total / r.items.length; m[it.category] = (m[it.category] || 0) + share; }); }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const inc = sumCat("income"), exp = sumCat("expense"), inv = sumCat("invest");
  const TI = inc.reduce((a, x) => a + x[1], 0), TE = exp.reduce((a, x) => a + x[1], 0), TV = inv.reduce((a, x) => a + x[1], 0);
  const plRows = (arr) => arr.map(([n, v]) => `<tr><td style="padding-left:28px">${esc(n)}</td><td class="num">${fmt(v)}</td></tr>`).join("");
  const plHtml = `<table class="tbl"><tbody><tr><td class="bold">รายได้</td><td></td></tr>${plRows(inc)}<tr><td class="bold">รวมรายได้</td><td class="num bold">${fmt(TI)}</td></tr>
    <tr><td class="bold">ค่าใช้จ่าย</td><td></td></tr>${plRows(exp)}<tr><td class="bold">รวมค่าใช้จ่าย</td><td class="num bold">${fmt(TE)}</td></tr></tbody>
    <tfoot><tr><td>กำไร (ขาดทุน) สุทธิ</td><td class="num ${TI - TE < 0 ? "neg" : "pos"}">${fmt(TI - TE)}</td></tr></tfoot></table>`;
  $("[data-pl]", c).innerHTML = `<div class="card"><div class="card-h"><h3 class="grow">งบกำไรขาดทุน (อย่างย่อ)</h3><button class="btn sm" data-plprint>${icon("print")} พิมพ์</button></div><div class="card-b flush">${plHtml}</div></div>
    <div class="card"><div class="card-h"><h3 class="grow">สินทรัพย์ / งบลงทุนที่ซื้อในช่วงนี้</h3></div><div class="card-b flush">${inv.length ? `<table class="tbl"><tbody>${inv.map(([n, v]) => `<tr><td>${esc(n)}</td><td class="num">${fmt(v)}</td></tr>`).join("")}</tbody><tfoot><tr><td>รวม</td><td class="num">${fmt(TV)}</td></tr></tfoot></table>` : emptyBox("ไม่มีรายการสินทรัพย์ในช่วงนี้", "invest")}</div></div>`;
  $$("[data-t]", c).forEach(b => { b.onclick = () => { tf = b.dataset.t; $$("[data-t]", c).forEach(x => x.classList.toggle("on", x === b)); draw(); }; });
  const per = `ช่วงวันที่ ${thDate(S.range.from)} – ${thDate(S.range.to)}`;
  $("[data-print]", c).onclick = () => { const t = $("[data-tbl] table", c); if (!t) return toast("ไม่มีข้อมูล", "bad"); printHTML("สมุดบัญชี", companyHead("สมุดบัญชีรับ-จ่าย", per) + t.outerHTML, "@page{size:A4 landscape}.chip{padding:0}.doc{color:#1f6feb}"); };
  $("[data-plprint]", c).onclick = () => printHTML("งบกำไรขาดทุน", companyHead("งบกำไรขาดทุน (อย่างย่อ)", per) + plHtml);
  $("[data-csv]", c).onclick = () => { let bal = 0; downloadCSV("ledger-" + S.range.from + "_" + S.range.to + ".csv", [["วันที่", "เลขที่", "ประเภท", "คู่ค้า", "รายละเอียด", "หมวด", "ช่องทาง", "รับ", "จ่าย", "คงเหลือสะสม"],
    ...rowsOf().map(r => { const i = r.type === "income" ? r.total : 0, o = r.type !== "income" ? r.total : 0; bal += i - o; return [r.date, r.docNo, TYPE[r.type].th, r.party, r.description, r.category, r.paymentChannel, i || "", o || "", r2(bal)]; })]); };
  draw();
} };

/* ---------- money accounts (เงินในบัญชี) ---------- */
BRANCH_PAGES.accounts = { title: () => "เงินในบัญชี / ยอดคงเหลือ", async render(c) {
  const self = this;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>เงินในบัญชี</h2><div class="muted small">ยอดคงเหลือของเงินสดและบัญชีธนาคารแต่ละบัญชี คำนวณจากยอดยกมา + รับ − จ่าย + โอนระหว่างบัญชี</div></div>
    ${rangeBar()}${canEdit("accounts") ? `<button class="btn" data-transfer>${icon("link")} โอนระหว่างบัญชี</button><button class="btn primary" data-add>${icon("plus")} เพิ่มบัญชี</button>` : ""}</div><div data-body><div class="boot" style="height:240px"><div class="spinner"></div></div></div>`;
  bindRange(c, () => self.render(c));
  if ($("[data-add]", c)) $("[data-add]", c).onclick = async () => { if (await quickAddList("payment_channel")) self.render(c); };
  const a = await bapi("GET", "/accounts?" + rq());
  if ($("[data-transfer]", c)) $("[data-transfer]", c).onclick = () => transferModal(a.accounts.filter(x => !x.orphan), () => self.render(c));
  const card = x => `<div class="card acc-card"><div class="card-b">
      <div class="row"><div class="acc-ic">${icon(/สด/.test(x.name) ? "payroll" : "building")}</div><div class="grow"><div class="bold">${esc(x.name)}</div>
        <div class="muted small">${x.orphan ? "ชื่อนี้ไม่อยู่ในรายการช่องทางแล้ว" : x.openingBalance == null ? `<span style="color:var(--warn)">ยังไม่ได้ตั้งยอดยกมา</span>` : "ยอดยกมา " + baht(x.openingBalance) + " ณ " + thDate(x.openingDate, true)}</div></div></div>
      <div class="acc-bal ${x.balance < 0 ? "neg" : ""}">${baht(x.balance)}</div>
      <div class="row small" style="justify-content:space-between"><span class="pos">รับเข้า ${baht(x.periodIn)}</span><span class="neg">จ่ายออก ${baht(x.periodOut)}</span></div>
      <div class="muted small" style="margin-top:2px">ช่วง ${thDate(S.range.from, true)} – ${thDate(S.range.to, true)}</div>
      <div class="row" style="margin-top:12px"><button class="btn sm grow" data-st="${esc(x.name)}">${icon("ledger")} รายการเดินบัญชี</button>${x.orphan || !canEdit("accounts") ? "" : `<button class="btn sm" data-ob="${x.id}">ตั้งยอดยกมา</button>`}</div></div></div>`;
  $("[data-body]", c).innerHTML = `
    <div class="pay-grid" style="margin-bottom:14px"><div class="mini-kpi"><div class="l">เงินรวมทุกบัญชี (ณ วันนี้)</div><div class="v ${a.total < 0 ? "neg" : ""}" style="color:${a.total < 0 ? "" : "var(--primary)"}">${baht(a.total)}</div></div>
      <div class="mini-kpi"><div class="l">ค้างรับ (ลูกค้า/แอปยังไม่โอน)</div><div class="v">${baht(a.receivable)}</div></div><div class="mini-kpi"><div class="l">ค้างจ่าย (รวมบัตรเครดิต)</div><div class="v">${baht(a.payable)}</div></div>
      <div class="mini-kpi"><div class="l">เงินคงเหลือหลังเคลียร์ค้างรับ-ค้างจ่าย</div><div class="v">${baht(a.total + a.receivable - a.payable)}</div></div></div>
    ${a.accounts.length ? `<div class="acc-grid">${a.accounts.map(card).join("")}</div>` : emptyBox("ยังไม่มีบัญชีเงิน — กด “เพิ่มบัญชี” เช่น เงินสด, บัญชีกสิกร", "wallet")}
    ${a.credits.length ? `<div class="card" style="margin-top:14px"><div class="card-h"><h3 class="grow">ช่องทางแบบเครดิต (ยังไม่ตัดเงินจริง)</h3></div><div class="card-b flush">${a.credits.map(x => `<div class="list-row"><div class="grow"><div class="bold">${esc(x.name)}</div><div class="muted small">${x.count} รายการค้างชำระ</div></div>
      ${x.payable ? `<div style="text-align:right"><div class="muted small">ค้างจ่าย</div><div class="bold num">${baht(x.payable)}</div></div>` : ""}${x.receivable ? `<div style="text-align:right"><div class="muted small">ค้างรับ</div><div class="bold num">${baht(x.receivable)}</div></div>` : ""}${!x.payable && !x.receivable ? `<span class="chip good">ไม่มียอดค้าง</span>` : ""}</div>`).join("")}</div></div>` : ""}
    <div class="info-box" style="margin-top:14px">วิธีใช้: ① กด “ตั้งยอดยกมา” ใส่ยอดเงินจริงในแต่ละบัญชี ณ วันที่เริ่มใช้ระบบ ② บันทึกรายรับ/รายจ่ายโดยเลือกบัญชีที่เงินเข้า-ออก ③ รายการที่ “ยังไม่จ่าย” จะยังไม่ตัดเงิน จนกว่าจะกด “บันทึกว่าจ่ายเงินแล้ว” และเลือกบัญชีที่จ่าย ④ ฝากเงินสดเข้าธนาคาร / ถอนเงิน ใช้ปุ่ม “โอนระหว่างบัญชี”</div>`;
  $$("[data-st]", c).forEach(b => { b.onclick = () => statementModal(b.dataset.st, () => self.render(c)); });
  $$("[data-ob]", c).forEach(b => { b.onclick = () => { const x = a.accounts.find(y => y.id === b.dataset.ob);
    const m = openModal({ title: "ตั้งยอดยกมา · " + esc(x.name), body: `<div class="grid g2"><label class="field"><span>ยอดเงินในบัญชีจริง (บาท)</span><input class="input num" name="amount" inputmode="decimal" value="${x.openingBalance == null ? "" : x.openingBalance}"></label><label class="field"><span>ณ วันที่ (ต้นวัน)</span><input type="date" class="input" name="date" value="${esc(x.openingDate || today())}"></label></div>
      <div class="field-hint" style="margin-top:10px">ระบบจะนับเฉพาะรายการตั้งแต่วันที่นี้เป็นต้นไป รายการก่อนหน้าถือว่ารวมอยู่ในยอดยกมาแล้ว — ดูยอดจริงจากสมุดบัญชีหรือแอปธนาคาร ณ เช้าวันนั้น</div>`,
      foot: `${x.openingBalance != null ? `<div class="left"><button class="btn danger" data-clear>ล้างยอดยกมา</button></div>` : ""}<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>บันทึก</button>` });
    const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const f = formData(m.el); if (f.amount === "") throw new Error("กรุณาใส่ยอดเงิน"); await bapi("POST", "/accounts/opening", { id: x.id, amount: num(f.amount), date: f.date }); m.close(); toast("ตั้งยอดยกมาแล้ว"); self.render(c); }).catch(() => {});
    const cl = $("[data-clear]", m.el); if (cl) cl.onclick = async () => { await bapi("POST", "/accounts/opening", { id: x.id, amount: null }); m.close(); toast("ล้างยอดยกมาแล้ว"); self.render(c); }; }; });
} };
function transferModal(accts, after) {
  if (accts.length < 2) return toast("ต้องมีบัญชีอย่างน้อย 2 บัญชี — กด “เพิ่มบัญชี” ก่อน", "bad");
  const o = sel => accts.map(x => opt(x.name, x.name + " (คงเหลือ " + baht(x.balance) + ")", x.name === sel)).join("");
  const cash = (accts.find(x => /สด/.test(x.name)) || accts[0]).name, bank = (accts.find(x => x.name !== cash) || accts[1]).name;
  const m = openModal({ title: "โอนเงินระหว่างบัญชี", body: `<div class="grid g2"><label class="field"><span>จากบัญชี</span><select class="input" name="from">${o(cash)}</select></label><label class="field"><span>ไปบัญชี</span><select class="input" name="to">${o(bank)}</select></label>
    <label class="field"><span>จำนวนเงิน</span><input class="input num" name="amount" inputmode="decimal" placeholder="0.00"></label><label class="field"><span>วันที่</span><input type="date" class="input" name="date" value="${today()}"></label></div>
    <label class="field" style="margin-top:14px"><span>หมายเหตุ</span><input class="input" name="note" placeholder="เช่น ฝากเงินสดเข้าธนาคาร, ถอนเงินมาทอน"></label><div class="field-hint" style="margin-top:8px">การโอนระหว่างบัญชีไม่ใช่รายรับหรือรายจ่าย จึงไม่กระทบกำไร</div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} บันทึกการโอน</button>` });
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const f = formData(m.el); await bapi("POST", "/transfers", { ...f, amount: num(f.amount, NaN) }); m.close(); toast("บันทึกการโอนแล้ว"); after(); }).catch(() => {});
}
async function statementModal(name, after) {
  const st = await bapi("GET", "/accounts/statement?ch=" + encodeURIComponent(name) + "&" + rq());
  const label = { income: "รายรับ", expense: "รายจ่าย", invest: "สินทรัพย์", transfer: "โอน" };
  const rowsHtml = st.rows.map(r => `<tr class="${r.recordId ? "click" : ""}" ${r.recordId ? `data-rec="${r.recordId}" data-type="${r.kind}"` : ""}><td>${thDate(r.date, true)}</td><td>${r.docNo ? `<span class="doc">${esc(r.docNo)}</span>` : `<span class="chip blue plain">${label[r.kind]}</span>`}</td>
    <td><div class="desc">${esc(r.text)}</div>${r.settle ? `<div class="muted small">ชำระรายการค้าง</div>` : ""}</td><td class="num pos">${r.amount > 0 ? fmt(r.amount) : ""}</td><td class="num neg">${r.amount < 0 ? fmt(-r.amount) : ""}</td><td class="num bold">${fmt(r.balance)}</td>
    <td>${r.transferId && canEdit("accounts") ? `<button class="btn ghost sm icon" data-deltr="${r.transferId}" title="ลบรายการโอน">${icon("trash")}</button>` : ""}</td></tr>`).join("");
  const tbl = `<table class="tbl"><thead><tr><th>วันที่</th><th>เอกสาร</th><th>รายละเอียด</th><th class="num">เงินเข้า</th><th class="num">เงินออก</th><th class="num">คงเหลือ</th><th></th></tr></thead><tbody>
    <tr><td>${thDate(S.range.from, true)}</td><td colspan="4" class="muted">ยอดยกมาต้นงวด${st.openingDate && st.openingDate > S.range.from ? " (ตั้งยอดยกมาเมื่อ " + thDate(st.openingDate, true) + ")" : ""}</td><td class="num bold">${fmt(st.startBalance)}</td><td></td></tr>${rowsHtml}</tbody>
    <tfoot><tr><td colspan="3">ยอดคงเหลือปลายงวด · ${st.rows.length} รายการ</td><td class="num">${fmt(st.rows.filter(r => r.amount > 0).reduce((a, r) => a + r.amount, 0))}</td><td class="num">${fmt(-st.rows.filter(r => r.amount < 0).reduce((a, r) => a + r.amount, 0))}</td><td class="num">${fmt(st.endBalance)}</td><td></td></tr></tfoot></table>`;
  const m = openModal({ title: "รายการเดินบัญชี · " + esc(name), size: "xl", body: `<div class="muted small" style="margin-bottom:10px">ช่วง ${thDate(S.range.from)} – ${thDate(S.range.to)} (เปลี่ยนช่วงได้ที่ตัวเลือกวันที่ด้านบนของหน้า)</div><div class="card tbl-wrap">${tbl}</div>`,
    foot: `<div class="left"><button class="btn" data-print>${icon("print")} พิมพ์</button><button class="btn" data-csv>${icon("download")} CSV</button></div><button class="btn" data-close>ปิด</button>` });
  $$("[data-rec]", m.el).forEach(tr => { tr.onclick = () => { m.close(); openDoc(tr.dataset.type, tr.dataset.rec, after); }; });
  $$("[data-deltr]", m.el).forEach(b => { b.onclick = async e => { e.stopPropagation(); if (!await confirmBox("ลบรายการโอนนี้? ยอดทั้งสองบัญชีจะถูกคำนวณใหม่", { danger: true, okText: "ลบ" })) return; await bapi("DELETE", "/transfers/" + b.dataset.deltr); toast("ลบแล้ว"); m.close(); after(); }; });
  $("[data-print]", m.el).onclick = () => printHTML("รายการเดินบัญชี " + name, companyHead("รายการเดินบัญชี: " + esc(name), "ช่วง " + thDate(S.range.from) + " – " + thDate(S.range.to)) + tbl.replace(/<button[\s\S]*?<\/button>/g, ""), ".chip{padding:0}.pos{color:#0f8a4a}.neg{color:#d92d20}");
  $("[data-csv]", m.el).onclick = () => downloadCSV("statement-" + name + ".csv", [["วันที่", "เอกสาร", "รายละเอียด", "เงินเข้า", "เงินออก", "คงเหลือ"], ["", "", "ยอดยกมาต้นงวด", "", "", st.startBalance], ...st.rows.map(r => [r.date, r.docNo || label[r.kind], r.text, r.amount > 0 ? r.amount : "", r.amount < 0 ? -r.amount : "", r.balance])]);
}

/* ---------- stock ---------- */
const MOVE = { in: { th: "รับเข้า", chip: "good", sign: "+" }, out: { th: "เบิกใช้", chip: "blue", sign: "−" }, waste: { th: "ของเสีย / ทิ้ง", chip: "bad", sign: "−" }, count: { th: "ตรวจนับ", chip: "warn", sign: "±" } };
/* ---------- สต็อก: หน้าเบิกของ (ใช้ง่ายบนมือถือ) ---------- */
const NOCAT = "ไม่ระบุหมวด";
/* ===== หน่วยนับหลายหน่วย (v2.7) ===== */
const unitsOf = i => [{ n: i.unit || "", f: 1 }].concat(i.units || []);
const ufOf = (i, u) => (unitsOf(i).find(x => x.n === u) || { f: 1 }).f;
// v3.8 หน่วยที่ตั้งไว้ต่อสินค้าสำหรับแต่ละงาน (เบิก/รับเข้า/ตรวจนับ/สั่งซื้อ) + บังคับใช้
const PREF_OF = { out: "out", waste: "out", xfer: "out", in: "in", count: "count", buy: "buy" };
// v3.8.1 ไม่ได้ตั้งหน่วยเฉพาะงาน → ใช้ “หน่วยแสดงคงเหลือ” (show)
const prefRaw = (it, k) => { const p = it && it.unitPrefs; if (!p) return ""; const u = p[PREF_OF[k] || k]; if (u && unitsOf(it).some(x => x.n === u)) return u; const d = showU(it); return d !== it.unit ? d : ""; };
const prefU = (it, k) => prefRaw(it, k) || (it ? it.unit : "");
const lockU = (it, k) => !!(it && it.unitPrefs && it.unitPrefs.lock && prefRaw(it, k));
// หน่วยที่ใช้แสดงยอดคงเหลือ: show → ตรวจนับ → สั่งซื้อ → เบิก → รับเข้า → หน่วยหลัก
const showU = it => { const p = (it && it.unitPrefs) || {}; for (const k of ["show", "count", "buy", "out", "in"]) { const u = p[k]; if (u && unitsOf(it).some(x => x.n === u)) return u; } return it ? it.unit || "" : ""; };
// "6 ถุง (12 กก)" — ไม่ลงตัว: "≈ 2.67 ถุง (8 กก)"
const qtyTxt = (it, q, bold) => { q = Number(q) || 0; const u = showU(it), b = s => bold ? "<b>" + s + "</b>" : s;
  if (!it || u === it.unit) return `${b(fmtQ(q))} ${esc(it ? it.unit : "")}`;
  const v = q / ufOf(it, u), whole = Math.abs(v - Math.round(v)) < 1e-6;
  return `${whole ? "" : "≈ "}${b(Number((whole ? Math.round(v) : v).toFixed(2)).toLocaleString("th-TH"))} ${esc(u)} <span class="q-base">(${fmtQ(q)} ${esc(it.unit)})</span>`; };
// แสดงการแปลงหน่วยแบบอ่านง่าย: "1 ถุง = 2 กก." หรือ "2 กก. = 1 ถุง" (ตามที่ตั้งไว้)
const uRel = (u, base) => u.a && u.b ? `${fmtQ(u.a)} ${u.n} = ${fmtQ(u.b)} ${base}` : u.f < 1 && Math.abs(1 / u.f - Math.round(1 / u.f)) < 1e-6 ? `${Math.round(1 / u.f)} ${u.n} = 1 ${base}` : `1 ${u.n} = ${fmtQ(u.f)} ${base}`;
const unitSel = (i, cur, attr) => (i.units || []).length ? `<select class="input sm u-sel" ${attr}>${unitsOf(i).map((x, k) => opt(x.n, k === 0 ? (x.n || "หน่วยหลัก") : `${x.n} (${uRel(x, i.unit)})`, x.n === (cur || i.unit))).join("")}</select>` : `<span class="u-txt">${esc(i.unit || "")}</span>`;
const uNote = m => m.inUnit ? `<div class="muted small">${fmtQ(m.inQty)} ${esc(m.inUnit)}${m.inPrice != null ? " @ " + fmt(m.inPrice) : ""}</div>` : "";
const unitsHint = i => (i.units || []).length ? (i.units || []).map(u => uRel(u, i.unit)).join(" · ") : "";

// ปุ่มรับเข้า/ของเสีย/ตรวจนับ/เพิ่มสินค้า แบบแถวเดียว (เลื่อนแนวนอนได้บนมือถือ)
function stockActions() {
  if (!canEdit("stock")) return "";
  const boss = approver("stock");
  return `${boss ? `<div class="stock-actions"><button class="btn sm" data-mv="count">${icon("check")} ตรวจนับ</button>${S.adminToken ? `<button class="btn sm" data-copystock>${icon("copy")} คัดลอกไปสาขาอื่น</button>` : ""}<button class="btn sm primary" data-newitem>${icon("plus")} เพิ่มสินค้า</button></div>` : ""}
    ${boss && S.pending && (S.pending.stock || S.pending.po) ? `<div class="info-box row" style="margin-bottom:12px"><span class="grow">รออนุมัติ: ${[S.pending.po ? `ใบขอซื้อ <b>${S.pending.po}</b> ใบ` : "", S.pending.stock ? `รายการสต็อก <b>${S.pending.stock}</b> รายการ` : ""].filter(Boolean).join(" · ")}</span><a class="btn sm primary" href="#/b/${S.bid}/approvals">ไปอนุมัติ</a></div>` : ""}`;
}
function bindStockActions(root, after) {
  const n = $("[data-newitem]", root); if (n) n.onclick = () => stockItemModal(null, after);
  const cs = $("[data-copystock]", root); if (cs) cs.onclick = () => copyStockModal(S.bid, after);
  $$("[data-mv]", root).forEach(b => { b.onclick = () => stockBatchModal(b.dataset.mv, null, after); });
}
const stockCats = items => { const order = listNames("stock_category"); const used = new Set(items.map(i => i.category || NOCAT));
  return [...order.filter(n => used.has(n)), ...[...used].filter(n => !order.includes(n) && n !== NOCAT), ...(used.has(NOCAT) ? [NOCAT] : [])]; };
const canManageCats = () => canEdit("settings") || (canEdit("stock") && approver("stock"));
const hm = ms => new Date(ms).toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });
const QMODE = { out: { th: "เบิกของ", tap: "แตะเพื่อเบิก", btn: "เบิก", ic: "expense", sel: "เลือกเบิก" }, in: { th: "รับเข้า / เติม", tap: "แตะเพื่อรับเข้า", btn: "รับเข้า", ic: "income", sel: "รับเข้า" }, waste: { th: "ของเสีย", tap: "แตะเพื่อแจ้งของเสีย", btn: "บันทึกของเสีย", ic: "trash", sel: "ของเสีย" },
  xfer: { th: "โยกไปสาขาอื่น", tap: "แตะเพื่อโยก", btn: "โยกของ", ic: "building", sel: "โยก" } };
// v4.0.17 มีของให้เบิกจริงไหม (กันเศษทศนิยมเล็ก ๆ ที่บนจอแสดงเป็น 0 เช่น 0.0001)
const hasStock = i => Number(i.qty) > 0.0005;
async function stockQuick(c, st, self) {
  const ed = canEdit("stock"), boss = approver("stock");
  const modes = ed ? (boss ? ["out", "in", "waste", "xfer"] : ["out", "waste"]) : [];
  if (!modes.includes(st.mode)) st.mode = "out";
  const mode = st.mode, M = QMODE[mode];
  st.pk = st.pk || {}; st.cm = st.cm || {}; st.cu = st.cu || {}; ["out", "in", "waste", "xfer"].forEach(k => { st.cm[k] = st.cm[k] || {}; st.cu[k] = st.cu[k] || {}; }); st.cp = st.cp || {};
  const cart = st.cm[mode], cu = st.cu[mode];
  const [items, rec] = await Promise.all([loadStockItems(true), bapi("GET", "/stock/recent")]);
  const act = items.filter(i => i.active);
  Object.keys(st.cm).forEach(k => Object.keys(st.cm[k]).forEach(id => { if (!act.find(i => i.id === id)) delete st.cm[k][id]; }));
  const body = $("[data-body]", c);
  const todayMv = rec.moves.filter(m => m.date === rec.today), yMv = rec.moves.filter(m => m.date !== rec.today);
  const recRow = m => `<div class="rc-row"><div class="grow"><div class="bold">${esc(m.itemName)}</div><div class="small muted">${esc(m.createdBy)} · ${m.date === rec.today ? "" : "เมื่อวาน "}${hm(m.createdAt)}${m.note ? " · " + esc(m.note) : ""}</div></div>
    <div class="rc-qty">${m.inUnit ? `−${fmtQ(m.inQty)} <span>${esc(m.inUnit)}</span><div class="small muted" style="font-weight:400">= ${fmtQ(Math.abs(m.qty))} ${esc(m.unit)}</div>` : `−${fmtQ(Math.abs(m.qty))} <span>${esc(m.unit)}</span>`}</div>${m.canEdit ? `<button class="btn sm" data-editmv="${m.id}">${icon("edit")} แก้ไข</button>` : ""}</div>`;
  const cats = stockCats(act);
  const count = n => act.filter(i => (i.category || NOCAT) === n && (mode === "in" || st.showZero || hasStock(i))).length;
  const lowN = act.filter(i => i.low || i.qty <= 0).length;
  const fu = (it, u) => ufOf(it, u || it.unit);
  const priceOf = it => st.cp[it.id] !== undefined && st.cp[it.id] !== "" ? num(st.cp[it.id]) : r2(it.avgCost * fu(it, cu[it.id]));
  const hint = mode === "in" ? `แตะสินค้า → ใส่จำนวน · หน่วย · ราคาต่อหน่วย ได้ในการ์ดเลย เลือกได้หลายอย่าง แล้วกด “รับเข้า” ด้านล่าง`
    : mode === "waste" ? `แตะสินค้าที่เสีย/ทิ้ง → ใส่จำนวน → กด “บันทึกของเสีย”${boss ? "" : " · <b>รอผู้จัดการอนุมัติก่อนตัดสต็อก</b>"}`
    : mode === "xfer" ? `แตะสินค้าที่จะส่งไปสาขาอื่น → ใส่จำนวน → กด “โยกของ” แล้วเลือกสาขาปลายทาง · สาขานี้ตัดสต็อกทันที สาขาปลายทางกดอนุมัติเพื่อรับของ (ถ้าไม่อนุมัติ ของจะคืนกลับมาเอง)` : "";
  // v3.9.7 เบิกล่าสุด: พับเก็บเป็นแถบสรุป · กางแล้วดู "แยกตามครั้ง" หรือ "รวมตามสินค้า" · เลื่อนในกรอบ ไม่ดันหน้าจอ
  const rcDay = st.rcDay === "y" && yMv.length ? "y" : "t", rcList = rcDay === "y" ? yMv : todayMv, rcView = st.rcView || "batch";
  const qOf = m => m.inUnit ? `${fmtQ(m.inQty)} ${esc(m.inUnit)}` : `${fmtQ(Math.abs(m.qty))} ${esc(m.unit)}`;
  const batches = []; rcList.forEach(m => { const k = m.batchId || m.id; let b = batches.find(x => x.k === k); if (!b) batches.push(b = { k, by: m.createdBy, at: m.createdAt, note: m.note, list: [] }); b.list.push(m); });
  const agg = {}; rcList.forEach(m => { const a = agg[m.itemId] || (agg[m.itemId] = { name: m.itemName, unit: m.unit, q: 0, n: 0, it: (S.stockItems || []).find(x => x.id === m.itemId) }); a.q += Math.abs(m.qty); a.n++; });
  const aggL = Object.values(agg).sort((x, y) => y.q - x.q);
  const pill = m => `<button type="button" class="rc-pill ${m.canEdit ? "ed" : ""}" ${m.canEdit ? `data-editmv="${m.id}"` : "disabled"}><span class="n">${esc(m.itemName)}</span><b>−${qOf(m)}</b>${m.canEdit ? icon("edit") : ""}</button>`;
  const rcBody = !rcList.length ? `<div class="small muted" style="padding:10px 2px">${rcDay === "y" ? "เมื่อวานไม่มีการเบิก" : "วันนี้ยังไม่มีการเบิก"}</div>`
    : rcView === "sum" ? `<div class="rc-sum">${aggL.map(a => `<div class="rc-sr"><span class="grow">${esc(a.name)}${a.n > 1 ? ` <span class="muted small">×${a.n} ครั้ง</span>` : ""}</span><b>−${a.it ? qtyTxt(a.it, a.q) : fmtQ(a.q) + " " + esc(a.unit)}</b></div>`).join("")}</div>`
    : batches.map(b => `<div class="rc-batch"><div class="rc-bh"><b>${hm(b.at)}</b> · ${esc(b.by)} · ${b.list.length} รายการ${b.note ? ` · <span class="muted">${esc(b.note)}</span>` : ""}</div><div class="rc-pills">${b.list.map(pill).join("")}</div></div>`).join("");
  const peek = todayMv.slice(0, 4).map(m => `<span class="rc-peek">${esc(m.itemName)} <b>−${qOf(m)}</b></span>`).join("") + (todayMv.length > 4 ? `<span class="rc-peek more">+${todayMv.length - 4}</span>` : "");
  const tBatch = new Set(todayMv.map(m => m.batchId || m.id)).size;
  body.innerHTML = `${mode === "out" ? `<div class="recent-card ${st.rcOpen ? "open" : ""}"><button type="button" class="rc-head" data-rctog><div class="rc-ic">${icon("expense")}</div><div class="grow" style="text-align:left"><b>เบิกล่าสุด</b><div class="small">วันนี้ ${todayMv.length} รายการ${tBatch ? ` · ${tBatch} ครั้ง` : ""}${yMv.length ? ` · เมื่อวาน ${yMv.length}` : ""}</div></div><span class="rc-chev">${st.rcOpen ? "ซ่อน" : "ดูทั้งหมด"} <i>▾</i></span></button>
      ${st.rcOpen ? `<div class="rc-ctl"><div class="seg sm">${[["t", "วันนี้ " + todayMv.length], ["y", "เมื่อวาน " + yMv.length]].map(([k, l]) => `<button data-rcday="${k}" class="${rcDay === k ? "on" : ""}" ${k === "y" && !yMv.length ? "disabled" : ""}>${l}</button>`).join("")}</div>
        <div class="seg sm">${[["batch", "แยกตามครั้ง"], ["sum", "รวมตามสินค้า"]].map(([k, l]) => `<button data-rcview="${k}" class="${rcView === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div class="rc-scroll">${rcBody}</div>` : todayMv.length ? `<div class="rc-peeks">${peek}</div>` : ""}</div>` : ""}
    ${modes.length > 1 ? `<div class="q-modes">${modes.map(k => `<button data-qm="${k}" class="${k === mode ? "on " + k : ""}">${icon(QMODE[k].ic)} ${QMODE[k].th}${Object.keys(st.cm[k]).length ? ` <span class="qm-n">${Object.keys(st.cm[k]).length}</span>` : ""}</button>`).join("")}</div>` : ""}
    ${hint ? `<div class="info-box q-hint ${mode}">${hint}</div>` : ""}
    ${stockActions()}
    <div class="q-tools"><div class="search grow" style="max-width:none">${icon("search")}<input class="input" placeholder="ค้นหาสินค้า" value="${esc(st.qq || "")}" data-qq></div>${canManageCats() ? `<button class="btn" data-mancat>${icon("settings")} จัดการหมวด</button>` : ""}</div>
    <div class="cat-chips"><button data-qc="" class="${!st.qcat ? "on" : ""}">ทั้งหมด <span>${mode === "in" || st.showZero ? act.length : act.filter(hasStock).length}</span></button>${cats.map(n => `<button data-qc="${esc(n)}" class="${st.qcat === n ? "on" : ""}">${esc(n)} <span>${count(n)}</span></button>`).join("")}
      ${lowN ? `<button data-qc="__low" class="low ${st.qcat === "__low" ? "on" : ""}">⚠ ใกล้หมด <span>${lowN}</span></button>` : ""}</div>
    <div data-groups></div>
    ${ed ? `<div class="cart-bar ${mode} hidden" data-cartbar><div class="grow"><b data-cartn></b><div class="small muted" data-cartlist></div></div><button class="btn" data-cartclear>ล้าง</button><button class="btn primary" data-cartgo>${icon(M.ic)} ${M.btn}</button></div>` : ""}`;
  const overOf = (it) => mode !== "in" && cart[it.id] * fu(it, cu[it.id]) > it.qty + 1e-9;
  const lineSum = it => { const f = fu(it, cu[it.id]), q = num(cart[it.id]);
    if (mode === "in") return `${f !== 1 ? `= ${fmtQ(q * f)} ${esc(it.unit)} · ` : ""}รวม <b>${fmt(q * priceOf(it))}</b>`;
    return f !== 1 ? `= ${fmtQ(q * f)} ${esc(it.unit)}` : ""; };
  const drawGroups = () => {
    const q = (st.qq || "").toLowerCase();
    // v4.0.17 เบิก / ของเสีย / โอน: ไม่แสดงสินค้าที่คงเหลือ 0 (เหลือเฉพาะที่มีของ) · กด "แสดงของที่หมด" ได้ถ้าจำเป็น
    const hideZero = mode !== "in" && !st.showZero, zeroOk = i => !hideZero || hasStock(i) || cart[i.id] != null;
    const show0 = act.filter(i => (!q || (i.name + " " + i.sku).toLowerCase().includes(q)) && (!st.qcat || (st.qcat === "__low" ? (i.low || i.qty <= 0) : (i.category || NOCAT) === st.qcat)));
    const show = show0.filter(zeroOk), hidN = show0.length - show.length;
    const groups = stockCats(show).map(n => ({ n, list: show.filter(i => (i.category || NOCAT) === n) }));
    $("[data-groups]", body).innerHTML = show.length ? groups.map(g => `<div class="q-group"><div class="q-gh">${esc(g.n)} <span>${g.list.length}</span></div><div class="q-grid">${g.list.map(i => { const inC = cart[i.id] != null;
      const cls = !hasStock(i) ? "out" : i.low ? "low" : "";
      return `<div class="q-item ${cls} ${inC ? "sel " + mode : ""} ${inC && mode === "in" ? "wide" : ""}" data-qi="${i.id}">${i.photoV ? `<div class="q-head"><span class="q-ph" style="background-image:url('${stockPhoto(i)}')"></span><div class="q-name">${esc(i.name)}</div></div>` : `<div class="q-name">${esc(i.name)}</div>`}<div class="q-left">เหลือ ${qtyTxt(i, i.qty, 1)}${i.qty <= 0 ? " · หมด" : i.low ? " · ใกล้หมด" : ""}</div>${i.pending ? `<div class="q-pend">รออนุมัติ ${i.pending} รายการ</div>` : ""}
        ${inC ? `<div class="q-edit" data-step><div class="q-step"><button type="button" data-dec>−</button><input inputmode="decimal" value="${cart[i.id]}" data-qin><button type="button" data-inc>+</button></div>
          ${(i.units || []).length ? `<div class="q-unit">${unitSel(i, cu[i.id], "data-qu")}</div>` : ""}
          ${mode === "in" ? `<label class="q-price"><span>ราคา / <i data-pu>${esc(cu[i.id] || i.unit)}</i></span><input inputmode="decimal" data-qp value="${st.cp[i.id] !== undefined ? esc(st.cp[i.id]) : ""}" placeholder="${fmt(r2(i.avgCost * fu(i, cu[i.id])))}"></label>` : ""}
          ${mode === "in" ? (st.pk[i.id] ? `<div class="pk-chip" data-qpk>📦 ${packTxt(st.pk[i.id])} <span class="pk-ed">แก้</span></div>` : `<button type="button" class="pk-add" data-qpk>${icon("plus")} หน่วยแพ็ค <span class="muted">(ถุง × กก.)</span></button>`) : ""}
          <div class="q-sum small" data-qsum>${lineSum(i)}</div><button type="button" class="q-rm" data-qrm>เอาออก</button></div>` : ed ? `<div class="q-tap">${M.tap}</div>` : ""}</div>`; }).join("")}</div></div>`).join("")
      : emptyBox(act.length ? (hidN ? "ไม่มีสินค้าที่มีของเหลือ" : "ไม่พบสินค้า") : "ยังไม่มีสินค้า — " + (boss ? "กด “เพิ่มสินค้า” ด้านบน" : "ให้ผู้จัดการเพิ่มสินค้า"), "stock");
    if (mode !== "in" && (hidN || st.showZero)) $("[data-groups]", body).insertAdjacentHTML("beforeend", `<div class="q-zero"><button type="button" class="linkish" data-showzero>${st.showZero ? "ซ่อนรายการที่หมดสต็อก" : `แสดงรายการที่หมดสต็อก (${hidN})`}</button></div>`);
    { const sz = $("[data-showzero]", body); if (sz) sz.onclick = () => { st.showZero = !st.showZero; drawGroups(); }; }
    if (!ed) return;
    $$("[data-qi]", body).forEach(card => {
      const id = card.dataset.qi, it = act.find(i => i.id === id);
      card.onclick = e => { if (e.target.closest("[data-step]")) return; if (cart[id] != null) return; cart[id] = 1; if (!cu[id]) { const pu0 = prefU(it, mode); if (pu0 !== it.unit) cu[id] = pu0; } drawGroups(); const inp = $(`[data-qi="${id}"] [data-qin]`, body); if (inp && mode === "in") { inp.focus(); inp.select(); } };
      const inp = $("[data-qin]", card); if (!inp) return;
      const refresh = () => { card.classList.toggle("over", overOf(it)); const s = $("[data-qsum]", card); if (s) s.innerHTML = lineSum(it); drawCart(); };
      const set = v => { v = Math.max(0, Math.round(v * 1000) / 1000); if (!v) { delete cart[id]; drawGroups(); return; } cart[id] = v; inp.value = v; refresh(); };
      const qu = $("[data-qu]", card); if (qu && lockU(it, mode)) { qu.disabled = true; qu.title = "บังคับใช้หน่วยนี้ (ตั้งที่แก้ไขสินค้า)"; }
      if (qu) qu.onchange = () => { cu[id] = qu.value; const pu = $("[data-pu]", card); if (pu) pu.textContent = qu.value; const qp = $("[data-qp]", card); if (qp) qp.placeholder = fmt(r2(it.avgCost * fu(it, qu.value))); refresh(); };
      const qp = $("[data-qp]", card); if (qp) qp.oninput = () => { st.cp[id] = qp.value; refresh(); };
      $("[data-dec]", card).onclick = () => set(num(inp.value) - 1);
      $("[data-inc]", card).onclick = () => set(num(inp.value) + 1);
      $("[data-qrm]", card).onclick = () => { delete cart[id]; delete st.cp[id]; delete st.pk[id]; drawGroups(); };
      const qpk = $("[data-qpk]", card); if (qpk) qpk.onclick = async () => { const x = await packModal(st.pk[id], it, it.name); if (!x) return;
        if (x === "remove") delete st.pk[id]; else { st.pk[id] = x; cart[id] = packQty(x); cu[id] = x.sub; st.cp[id] = String(x.price); } drawGroups(); };
      if (mode === "in" && st.pk[id]) { [inp, $("[data-qp]", card), $("[data-qu]", card)].forEach(x => { if (!x) return; x.dataset.dv = ""; x.tabIndex = -1; if (x.tagName === "SELECT") x.disabled = true; else x.readOnly = true; });
        $$("[data-dec],[data-inc]", card).forEach(b => { b.disabled = true; }); $(".q-step", card).classList.add("dv"); const qun = $(".q-unit", card); if (qun) qun.hidden = true; const pu = $("[data-pu]", card); if (pu) pu.textContent = st.pk[id].sub; }
      inp.onclick = () => inp.select();
      inp.oninput = () => { const v = num(inp.value); if (v > 0) { cart[id] = v; refresh(); } };
      inp.onblur = () => { if (!(num(inp.value) > 0)) set(0); };
      card.classList.toggle("over", overOf(it));
    });
    drawCart();
  };
  const totalIn = () => Object.keys(cart).reduce((a, id) => { const i = act.find(x => x.id === id); return a + num(cart[id]) * priceOf(i); }, 0);
  const drawCart = () => { const bar = $("[data-cartbar]", body); if (!bar) return; const ids = Object.keys(cart);
    bar.classList.toggle("hidden", !ids.length); $("[data-cartn]", bar).textContent = M.sel + " " + ids.length + " รายการ" + (mode === "in" ? " · รวม " + baht(totalIn()) : "");
    $("[data-cartlist]", bar).textContent = ids.map(id => { const i = act.find(x => x.id === id); return i.name + " " + fmtQ(cart[id]) + " " + (cu[id] || i.unit); }).join(" · ");
    $$("[data-qm]", body).forEach(b => { const n = Object.keys(st.cm[b.dataset.qm]).length; let x = $(".qm-n", b); if (n && !x) { b.insertAdjacentHTML("beforeend", ` <span class="qm-n"></span>`); x = $(".qm-n", b); } if (x) { x.textContent = n; x.hidden = !n; } }); };
  drawGroups();
  $("[data-qq]", body).oninput = debounce(e => { st.qq = e.target.value; drawGroups(); }, 150);
  $$("[data-qc]", body).forEach(b => { b.onclick = () => { st.qcat = b.dataset.qc; $$("[data-qc]", body).forEach(x => x.classList.toggle("on", x === b)); drawGroups(); }; });
  $$("[data-qm]", body).forEach(b => { b.onclick = () => { st.mode = b.dataset.qm; self.render(c); }; });
  const rt = $("[data-rctog]", body); if (rt) rt.onclick = () => { st.rcOpen = !st.rcOpen; self.render(c); };
  $$("[data-rcday]", body).forEach(b => { b.onclick = () => { st.rcDay = b.dataset.rcday; self.render(c); }; });
  $$("[data-rcview]", body).forEach(b => { b.onclick = () => { st.rcView = b.dataset.rcview; self.render(c); }; });
  $$("[data-editmv]", body).forEach(b => { b.onclick = () => editMoveModal(rec.moves.find(m => m.id === b.dataset.editmv), () => self.render(c)); });
  const mc = $("[data-mancat]", body); if (mc) mc.onclick = () => stockCatManager(items, () => self.render(c));
  bindStockActions(body, () => self.render(c));
  if (!ed) return;
  $("[data-cartclear]", body).onclick = () => { st.cm[mode] = {}; st.cu[mode] = {}; if (mode === "in") { st.cp = {}; st.pk = {}; } self.render(c); };
  $("[data-cartgo]", body).onclick = () => {
    const ids = Object.keys(cart);
    const rows = ids.map(id => { const i = act.find(x => x.id === id), f = fu(i, cu[id]), u = cu[id] || i.unit, q = num(cart[id]);
      return `<div class="cf-row"><div class="grow"><div class="bold">${esc(i.name)}</div><div class="small muted">คงเหลือ ${qtyTxt(i, i.qty)}${f !== 1 ? ` · ${fmtQ(q)} ${esc(u)} = ${fmtQ(q * f)} ${esc(i.unit)}` : ""}</div></div>
        <div class="cf-q"><b>${fmtQ(q)}</b> ${esc(u)}${mode === "in" ? `<div class="small muted">@ ${fmt(priceOf(i))} = <b>${fmt(q * priceOf(i))}</b></div>` : ""}</div>${mode === "xfer" ? `<div class="xf-amt" data-xa="${id}"></div>` : ""}</div>`; }).join("");
    const m = openModal({ title: (mode === "out" ? "ยืนยันเบิกของ " : mode === "in" ? "ยืนยันรับเข้า " : mode === "xfer" ? "โยกของไปสาขาอื่น " : "ยืนยันของเสีย ") + ids.length + " รายการ", body: `${mode === "xfer" ? `<label class="field" style="margin-bottom:12px"><span>ไปสาขา <em>*</em></span><select class="input" name="to"><option value="">กำลังโหลด…</option></select></label>
      <div class="seg xf-seg" style="margin-bottom:12px"><button type="button" data-xm="1">💰 โอนแบบคิดค่าใช้จ่าย</button><button type="button" data-xm="0">โยกเฉย ๆ (ไม่คิดเงิน)</button></div>` : ""}<div class="q-confirm">${rows}</div>
      ${mode === "xfer" ? `<div class="cf-total" data-xtot></div>` : ""}
      ${mode === "in" ? `<div class="cf-total">รวมมูลค่า <b>${baht(totalIn())}</b></div>` : ""}
      <div class="grid g2" style="margin-top:12px"><label class="field"><span>วันที่</span><input type="date" class="input" name="date" value="${today()}"></label><label class="field"><span>หมายเหตุ (ไม่บังคับ)</span><input class="input" name="note" placeholder="${mode === "out" ? "เช่น ใช้ทำอาหารกะเช้า" : mode === "in" ? "เช่น ซื้อจากแม็คโคร" : mode === "xfer" ? "เช่น ส่งของเติมให้สาขา" : "เช่น เน่าเสีย หมดอายุ"}"></label></div>
      <div class="info-box" style="margin-top:12px" data-xinfo>${mode === "out" ? "การเบิกจะตัดสต็อกทันที ไม่ต้องรออนุมัติ · แก้ไข/ลบการเบิกของตัวเองได้ภายในวันนี้" : mode === "in" ? "รับเข้าสต็อกทันที ต้นทุนแบบ FIFO จะคำนวณใหม่ให้" : mode === "xfer" ? "สาขานี้ตัดสต็อกทันที (ต้นทุน FIFO ตามสาขานี้) · สาขาปลายทางต้องกดอนุมัติจึงจะเข้าสต็อก · ถ้าไม่อนุมัติ ของคืนให้สาขานี้อัตโนมัติ · ถ้าปลายทางยังไม่มีสินค้านี้ ระบบสร้างให้" : boss ? "ตัดสต็อกทันที" : "ส่งให้ผู้จัดการอนุมัติก่อน จึงจะตัดสต็อก"}</div>`,
      foot: `<button class="btn" data-close>กลับไปแก้</button><button class="btn primary" data-ok>${icon("check")} ยืนยัน${M.btn}</button>` });
    // v3.9.6 โอนแบบคิดค่าใช้จ่าย: มูลค่าเริ่มต้น = ต้นทุน FIFO (แก้ได้)
    const xs = { charge: st.xferCharge !== false, amt: {}, fifo: {}, loading: false };
    const xLines = () => ids.map(id => { const i = act.find(x => x.id === id); return { itemId: id, qty: num(cart[id]), unit: cu[id] || i.unit }; });
    const xTotal = () => ids.reduce((a, id) => a + num(xs.amt[id] != null ? xs.amt[id] : xs.fifo[id]), 0);
    const drawX = () => { if (mode !== "xfer") return;
      $$("[data-xm]", m.el).forEach(b => b.classList.toggle("on", (b.dataset.xm === "1") === xs.charge));
      ids.forEach(id => { const el = $(`[data-xa="${id}"]`, m.el); if (!el) return; el.hidden = !xs.charge; if (!xs.charge) return;
        const f = xs.fifo[id], v = xs.amt[id] != null ? xs.amt[id] : (f != null ? f : ""), u = cu[id] || act.find(x => x.id === id).unit, q = num(cart[id]);
        el.innerHTML = `<label><span>มูลค่าที่คิด (บาท)</span><input class="input num" inputmode="decimal" data-xv="${id}" value="${v === "" ? "" : Math.round(v * 100) / 100}" placeholder="${xs.loading ? "กำลังคำนวณ…" : ""}"></label>
          <div class="small muted">${f != null ? `ต้นทุน FIFO ${baht(f)}` : "…"} · ≈ ${q ? fmt(num(v) / q) : "-"} / ${esc(u)}${xs.amt[id] != null && f != null && Math.abs(num(xs.amt[id]) - f) > 0.004 ? ` · <a href="#" data-xr="${id}">ใช้ราคา FIFO</a>` : ""}</div>`; });
      $$("[data-xv]", m.el).forEach(inp => { inp.oninput = () => { xs.amt[inp.dataset.xv] = inp.value; const t = $("[data-xtot]", m.el); if (t) t.innerHTML = totH(); }; inp.onchange = drawX; });
      $$("[data-xr]", m.el).forEach(a => { a.onclick = e => { e.preventDefault(); delete xs.amt[a.dataset.xr]; drawX(); }; });
      const t = $("[data-xtot]", m.el); t.hidden = !xs.charge; t.innerHTML = totH();
      $("[data-xinfo]", m.el).innerHTML = xs.charge ? "ตัดสต็อกสาขานี้ทันที · <b>สาขาปลายทางเข้าสต็อกทันที</b> (ไม่ต้องอนุมัติ) พร้อมบันทึก<b>รายจ่าย</b>ค่าวัตถุดิบ · สาขานี้ได้<b>รายรับ</b>เท่ากัน · ทั้งสองเอกสารเป็น “ค้างชำระ” กดรับ/จ่ายเงินแล้วทีหลังได้ · ถ้าสินค้ายังไม่มีที่ปลายทาง ระบบสร้างให้"
        : "สาขานี้ตัดสต็อกทันที (ต้นทุน FIFO ตามสาขานี้) · สาขาปลายทางต้องกดอนุมัติจึงจะเข้าสต็อก · ถ้าไม่อนุมัติ ของคืนให้สาขานี้อัตโนมัติ · ไม่มีการบันทึกรายรับ/รายจ่าย"; };
    const totH = () => `มูลค่าโอนรวม <b>${baht(xTotal())}</b>`;
    const loadFifo = async () => { if (mode !== "xfer") return; xs.loading = true; drawX();
      try { const r = await bapi("POST", "/stock/transfer/preview", { date: $("[name=date]", m.el).value, lines: xLines() }); ids.forEach((id, k) => { xs.fifo[id] = r.lines[k] ? r.lines[k].amount : 0; }); } catch (e) { toast(e.message, "bad"); }
      xs.loading = false; drawX(); };
    if (mode === "xfer") { $$("[data-xm]", m.el).forEach(b => { b.onclick = () => { xs.charge = st.xferCharge = b.dataset.xm === "1"; drawX(); }; }); $("[name=date]", m.el).addEventListener("change", loadFifo); loadFifo(); }
    if (mode === "xfer") bapi("GET", "/stock/transfer/targets").then(t => { const sel = $("[name=to]", m.el); if (!sel) return;
      sel.innerHTML = `<option value="">— เลือกสาขา —</option>` + t.branches.map(b => opt(b.id, b.name, st.xferTo === b.id)).join(""); sel.onchange = () => { st.xferTo = sel.value; }; }).catch(e => toast(e.message, "bad"));
    const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => {
      const lines = ids.map(id => { const i = act.find(x => x.id === id); return { itemId: id, qty: num(cart[id]), unit: cu[id] || i.unit, unitCost: mode === "in" ? priceOf(i) : undefined, pack: mode === "in" && st.pk[id] ? st.pk[id] : undefined }; }).filter(l => l.qty > 0);
      if (!lines.length) throw new Error("ใส่จำนวน");
      let r;
      if (mode === "xfer") { const to = $("[name=to]", m.el).value; if (!to) throw new Error("กรุณาเลือกสาขาปลายทาง");
        if (xs.charge) { lines.forEach(l => { const v = xs.amt[l.itemId] != null && xs.amt[l.itemId] !== "" ? num(xs.amt[l.itemId], NaN) : xs.fifo[l.itemId]; if (v != null) l.amount = v; });
          if (lines.some(l => l.amount != null && !(l.amount >= 0))) throw new Error("มูลค่าไม่ถูกต้อง"); }
        r = await bapi("POST", "/stock/transfer", { to, charge: xs.charge, date: $("[name=date]", m.el).value, note: $("[name=note]", m.el).value, lines }); r.pending = false;
        if (r.charge) { st.cm[mode] = {}; st.cu[mode] = {}; S.stockItems = null; m.close(); toast(`โอนไป ${r.to} แล้ว ${lines.length} รายการ · ${baht(r.total)} (${r.docs.join(", ")})`); self.render(c); return; } }
      else r = await bapi("POST", "/stock/moves", { kind: mode, date: $("[name=date]", m.el).value, note: $("[name=note]", m.el).value, lines });
      st.cm[mode] = {}; st.cu[mode] = {}; if (mode === "in") { st.cp = {}; st.pk = {}; } S.stockItems = null; m.close();
      toast(r.pending ? "ส่งรออนุมัติแล้ว " + lines.length + " รายการ" : (mode === "out" ? "เบิกแล้ว " : mode === "in" ? "รับเข้าแล้ว " : mode === "xfer" ? "โยกไป " + r.to + " แล้ว " : "บันทึกของเสียแล้ว ") + lines.length + " รายการ"); self.render(c);
    }).catch(() => {});
  };
}
/* ===== รายการที่จะซื้อ + ใบขอซื้อ (PO) — v2.8 ===== */
const PO_ST = { pending: ["รออนุมัติ", "warn"], approved: ["อนุมัติแล้ว · รอซื้อ", "blue"], done: ["ซื้อครบแล้ว", "good"], rejected: ["ไม่อนุมัติ", "bad"], cancelled: ["ยกเลิก", ""] };
async function stockShop(c, st, self) {
  const ed = canEdit("stock"), body = $("[data-body]", c);
  const [d, items] = await Promise.all([bapi("GET", "/shopping"), loadStockItems(true)]);
  const boss = d.boss, rerender = () => { S.stockItems = null; self.render(c); };
  st.sel = st.sel || {}; st.selU = st.selU || {}; st.note = st.note || {}; st.party = st.party || {};
  const itemOf = x => x.itemId && items.find(i => i.id === x.itemId);
  const open = d.items.filter(x => x.status === "open" && !x.poId).map(x => ({ ...x, kind: "row" }))
    .concat(d.suggest.map(x => ({ ...x, kind: "auto", id: "auto-" + x.itemId, left: x.qty, qty: null })));
  Object.keys(st.sel).forEach(k => { if (!open.some(x => x.id === k)) delete st.sel[k]; });
  const bought = d.items.filter(x => x.status === "bought");
  const pos = d.pos, pend = pos.filter(p => p.status === "pending"), appr = pos.filter(p => p.status === "approved"), closed = pos.filter(p => !["pending", "approved"].includes(p.status));
  const catOf = x => x.category || NOCAT, order = listNames("stock_category");
  const sortCats = arr => [...new Set(arr.map(catOf))].sort((a, b) => { const ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b, "th"); });
  // v3.8.1 หน่วยสั่งซื้อ: ใช้หน่วยที่ตั้งไว้ (สั่งซื้อ / แสดงคงเหลือ) — แถวเดิมที่บันทึกเป็นหน่วยหลักจะแปลงให้
  const rowU = x => { const it = itemOf(x) || (x.kind === "auto" ? x : null);
    if (x.kind === "auto") return (it && prefRaw(it, "buy")) || x.buyUnit || x.unit || "";
    if (it && (!x.unit || x.unit === it.unit)) { const p = prefRaw(it, "buy"); if (p) return p; } return x.unit || (it || {}).unit || ""; };
  const toU = (x, baseQty) => { const it = itemOf(x) || x, f = ufOf(it, rowU(x)); if (!(f > 0) || f === 1) return baseQty; const v = baseQty / f; return f > 1 ? Math.max(1, Math.ceil(v - 1e-9)) : Math.round(v * 100) / 100; };
  const defQty = x => { if (x.qty) return x.unit && x.unit !== rowU(x) ? toU(x, x.qty * ufOf(itemOf(x) || x, x.unit)) : x.qty; if (!boss) return ""; if (x.kind === "auto") return toU(x, Math.max(1, Math.ceil(x.minQty * 2 - x.left))); return 1; }; // พนักงาน: ช่องว่างให้ใส่จำนวนเอง
  const unitOfSel = x => st.selU[x.id] || rowU(x);
  const partyOf = x => st.party[x.id] != null ? st.party[x.id] : (x.party || (d.defParty || {})[x.itemId] || "");
  const estOf = x => { const it = itemOf(x); return boss && it ? r2(it.avgCost * ufOf(it, unitOfSel(x))) : 0; };
  const info = x => { const it = itemOf(x);
    if (x.kind === "auto") { const ii = it || x; return `<span class="chip warn plain">ใกล้หมด</span> เหลือ ${qtyTxt(ii, x.left)} · จุดสั่งซื้อ ${qtyTxt(ii, x.minQty)}`; }
    return (it ? `เหลือ ${qtyTxt(it, it.qty)}` : `<span class="muted">ของนอกสต็อก</span>`) + (x.note ? " · " + esc(x.note) : "") + ` · เพิ่มโดย ${esc(x.createdBy)}`; };
  const rowH = x => { const on = st.sel[x.id] != null, it = itemOf(x);
    return `<div class="sh-row ${on ? "on" : ""}" data-sr="${x.id}"><button type="button" class="sh-box ${on ? "sel" : ""}" data-pick="${x.id}" ${ed ? "" : "disabled"}>${on ? "✓" : ""}</button>
      ${it && it.photoV ? `<span class="sh-img" data-pick3="${x.id}" style="background-image:url('${stockPhoto(it)}')"></span>` : `<span class="sh-img ph" data-pick3="${x.id}">${esc((x.name || "?").slice(0, 2))}</span>`}
      <div class="grow" data-pick2="${x.id}"><div class="sh-name">${esc(x.name)}</div><div class="small muted">${info(x)}</div>${x.rejectReason ? `<div class="small neg">✗ ${/^ยกเลิก/.test(x.rejectReason) ? "" : "ไม่อนุมัติครั้งก่อน: "}${esc(x.rejectReason)}</div>` : ""}
        ${on ? `<div class="sh-edit" data-noprop><div class="q-step"><button type="button" data-sdec>−</button><input inputmode="decimal" data-sq value="${st.sel[x.id]}" placeholder="จำนวน"><button type="button" data-sinc>+</button></div>
          ${it && (it.units || []).length ? unitSel(it, unitOfSel(x), "data-su") : `<span class="u-txt">${esc(unitOfSel(x) || "หน่วย")}</span>`}${estOf(x) ? `<span class="small muted" data-sest>≈ ${fmt(st.sel[x.id] * estOf(x))}</span>` : ""}
          <input class="input sm sh-note" data-snote value="${esc(st.note[x.id] != null ? st.note[x.id] : (x.kind === "row" ? x.note || "" : ""))}" placeholder="หมายเหตุ (ไม่บังคับ) เช่น ยี่ห้อ / ขนาด"><div class="sh-party"><span class="sh-pl">🏪 ซื้อกับ</span><span class="combo"><input class="input sm" data-sparty value="${esc(partyOf(x))}" placeholder="เลือกผู้ค้า / ร้าน (ไม่บังคับ)" autocomplete="off"></span></div></div>` : ""}</div>
      ${ed && x.kind === "row" && !on ? `<button type="button" class="btn ghost sm icon" data-shdel="${x.id}" title="ลบออกจากลิสต์">${icon("trash")}</button>` : ""}
      ${boss && !on ? `<button type="button" class="btn sm" data-buynow="${x.id}" title="ซื้อมาแล้ว → รับเข้าสต็อก">ซื้อแล้ว</button>` : ""}</div>`; };
  const poCard = p => { const done = p.lines.filter(l => (d.items.find(x => x.id === l.shopId) || {}).status === "bought").length;
    return `<div class="po-card" data-po="${p.id}"><div class="po-top"><div class="grow"><b class="doc">${esc(p.poNo)}</b> <span class="chip ${PO_ST[p.status][1]}">${PO_ST[p.status][0]}</span>
      <div class="small muted">${thDate(p.date, true)} · ${esc(p.createdBy)} · ${p.lines.length} รายการ${p.total ? " · ≈ " + baht(p.total) : ""}${p.status === "approved" && done ? ` · ซื้อแล้ว ${done}/${p.lines.length}` : ""}${p.reason ? ` · <span class="neg">${esc(p.reason)}</span>` : ""}</div>
      <div class="small po-names">${esc(p.lines.map(l => l.name + " " + fmtQ(l.qty) + " " + l.unit).join(" · "))}</div></div></div>
      <div class="po-acts"><button class="btn sm" data-poview="${p.id}">${icon("print")} ดู / พิมพ์ PO</button>${p.status === "pending" && boss ? `<button class="btn sm primary" data-poap="${p.id}">${icon("check")} อนุมัติ</button><button class="btn sm" data-porj="${p.id}">ไม่อนุมัติ</button>` : ""}
        ${p.status === "pending" && !boss && p.createdBy === S.binfo.me.name ? `<button class="btn sm ghost" data-pocancel="${p.id}">ยกเลิกคำขอ</button>` : ""}${p.status === "approved" && boss ? `<button class="btn sm primary" data-porecv="${p.id}">${icon("check")} บันทึกการซื้อ</button><button class="btn sm ghost danger-t" data-pocx="${p.id}">ยกเลิกใบสั่งซื้อ</button>` : ""}</div></div>`; };
  const cats = sortCats(open);
  body.innerHTML = `
    <div class="sh-steps"><div class="${open.length ? "on" : ""}"><b>${open.length}</b><span>ต้องซื้อ</span></div><div class="${pend.length ? "on warn" : ""}"><b>${pend.length}</b><span>รออนุมัติ</span></div><div class="${appr.length ? "on blue" : ""}"><b>${appr.length}</b><span>อนุมัติแล้ว รอซื้อ</span></div></div>
    ${pend.length || appr.length ? `<div class="section-t">ใบขอซื้อ (PO) ที่ยังเปิดอยู่</div>${pend.concat(appr).map(poCard).join("")}` : ""}
    <div class="sh-head"><div class="grow"><div class="section-t" style="margin:6px 0 2px">${boss ? "ของที่ต้องซื้อ" : "1. ติ๊กของที่ต้องซื้อ · 2. ใส่จำนวน · 3. ส่งขออนุมัติ"}</div><div class="small muted">ของใกล้หมด (ต่ำกว่าจุดสั่งซื้อ) ขึ้นมาให้เอง${ed ? " · เพิ่มของอื่นได้ที่ปุ่มขวา" : ""}</div></div>
      ${ed ? `<button class="btn" data-shadd>${icon("plus")} เพิ่มรายการ</button>` : ""}</div>
    ${open.length ? `${ed ? `<div class="row" style="margin-bottom:8px"><button class="btn sm ghost" data-selall>เลือกทั้งหมด (${open.length})</button>${Object.keys(st.sel).length ? `<button class="btn sm ghost" data-selnone>ล้างที่เลือก</button>` : ""}</div>` : ""}
      ${cats.map(cn => `<div class="sh-group"><div class="q-gh">${esc(cn)} <span>${open.filter(x => catOf(x) === cn).length}</span></div><div class="card sh-card">${open.filter(x => catOf(x) === cn).map(rowH).join("")}</div></div>`).join("")}`
      : emptyBox("ไม่มีของที่ต้องซื้อตอนนี้ 👍 — ตั้ง “จุดสั่งซื้อ” ให้สินค้า แล้วของใกล้หมดจะขึ้นที่นี่เอง", "stock")}
    ${bought.length ? `<details class="sh-done"><summary>ซื้อแล้ว 3 วันล่าสุด (${bought.length})</summary><div class="card sh-card">${bought.map(x => `<div class="sh-row done"><span class="sh-box on">✓</span><div class="grow"><div class="sh-name">${esc(x.name)}</div>
      <div class="small muted">${x.boughtQty ? fmtQ(x.boughtQty) + " " + esc(x.boughtUnit) : ""}${x.boughtPrice != null ? " @ " + fmt(x.boughtPrice) : ""} · ${esc(x.boughtBy)} ${hm(x.boughtAt)}${x.moveId ? (x.moveStatus === "pending" ? " · รออนุมัติรับเข้า" : " · เข้าสต็อกแล้ว") : ""}${x.recordId ? ` · <span class="chip good plain">ลงบัญชีแล้ว ${esc(x.recordNo)}</span>` : x.needRec ? ` · <span class="chip warn plain">รอลงบัญชี</span>` : ""}</div></div>${x.canUndo ? `<button class="btn sm" data-undo="${x.id}">ยกเลิก</button>` : ""}</div>`).join("")}</div>
      ${boss ? `<button class="btn sm" data-shclear style="margin-top:8px">ล้างรายการที่ซื้อแล้ว</button>` : ""}</details>` : ""}
    ${closed.length ? `<details class="sh-done"><summary>ใบขอซื้อที่ปิดแล้ว (${closed.length})</summary>${closed.map(poCard).join("")}</details>` : ""}
    ${ed ? `<div class="cart-bar po hidden" data-pobar><div class="grow"><b data-pon></b><div class="small muted" data-pol></div></div><button class="btn" data-poclr>ล้าง</button><button class="btn primary" data-pogo>${icon("check")} ${boss ? "สร้างใบสั่งซื้อ" : "ส่งขออนุมัติ"}</button></div>` : ""}`;
  const findO = id => open.find(x => x.id === id);
  const drawBar = () => { const bar = $("[data-pobar]", body); if (!bar) return; const ids = Object.keys(st.sel);
    bar.classList.toggle("hidden", !ids.length); const tot = ids.reduce((a, id) => a + num(st.sel[id]) * estOf(findO(id)), 0);
    const nSup = new Set(ids.map(id => partyOf(findO(id)).trim()).filter(Boolean)).size;
    $("[data-pon]", bar).textContent = "เลือก " + ids.length + " รายการ" + (nSup ? " · " + nSup + " ผู้ค้า" : "") + (tot ? " · ≈ " + baht(tot) : "");
    $("[data-pol]", bar).textContent = ids.map(id => { const x = findO(id); return x.name + " " + (num(st.sel[id]) > 0 ? fmtQ(st.sel[id]) + " " + unitOfSel(x) : "(ใส่จำนวน)"); }).join(" · "); };
  drawBar();
  $$("[data-porecv]", body).forEach(b => { b.onclick = () => receiveModal(b.dataset.porecv, rerender); });
  $$("[data-pocx]", body).forEach(b => { b.onclick = () => poCancel(pos.find(x => x.id === b.dataset.pocx), null, rerender); });
  $$("[data-poview]", body).forEach(b => { b.onclick = () => poModal(pos.find(p => p.id === b.dataset.poview), d, items, boss, rerender); });
  $$("[data-poap]", body).forEach(b => { b.onclick = () => withBtn(b, async () => { await bapi("POST", "/shopping/po/" + b.dataset.poap + "/approve"); toast("อนุมัติใบขอซื้อแล้ว"); rerender(); askReceive(b.dataset.poap, rerender); }).catch(() => {}); });
  $$("[data-porj]", body).forEach(b => { b.onclick = async () => { const p = pos.find(x => x.id === b.dataset.porj); const why = await askPoReason("ไม่อนุมัติ " + esc(p ? p.poNo : "ใบขอซื้อ"), "รายการจะกลับไปอยู่ในลิสต์ “ต้องซื้อ” พร้อมเหตุผล · ถ้าจะไม่อนุมัติบางรายการ ไปที่หน้า “รออนุมัติ”"); if (!why) return;
    try { await bapi("POST", "/shopping/po/" + b.dataset.porj + "/reject", { reason: why }); toast("ไม่อนุมัติแล้ว"); rerender(); } catch (er) { toast(er.message, "bad"); } }; });
  $$("[data-pocancel]", body).forEach(b => { b.onclick = async () => { if (!await confirmBox("ยกเลิกคำขอซื้อนี้? รายการจะกลับไปอยู่ในลิสต์", { okText: "ยกเลิกคำขอ", danger: true })) return; try { await bapi("POST", "/shopping/po/" + b.dataset.pocancel + "/reject"); toast("ยกเลิกแล้ว"); rerender(); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-undo]", body).forEach(b => { b.onclick = async () => { if (!await confirmBox("ยกเลิก “ซื้อแล้ว”? รายการรับเข้าสต็อกที่สร้างไว้จะถูกลบด้วย", { okText: "ยกเลิกซื้อแล้ว", danger: true })) return;
    try { await bapi("POST", "/shopping/" + b.dataset.undo + "/undo"); toast("ยกเลิกแล้ว"); rerender(); } catch (e) { toast(e.message, "bad"); } }; });
  const clr = $("[data-shclear]", body); if (clr) clr.onclick = async () => { await bapi("POST", "/shopping/clear"); toast("ล้างแล้ว"); rerender(); };
  if (!ed) return;
  const redraw = () => stockShop(c, st, self);
  const toggle = id => { if (st.sel[id] != null) delete st.sel[id]; else st.sel[id] = defQty(findO(id)); redraw(); };
  $$("[data-pick]", body).forEach(b => { b.onclick = () => toggle(b.dataset.pick); });
  $$("[data-pick2]", body).forEach(b => { b.onclick = e => { if (e.target.closest("[data-noprop]")) return; toggle(b.dataset.pick2); }; });
  $$("[data-pick3]", body).forEach(b => { b.onclick = () => toggle(b.dataset.pick3); });
  $$(".sh-row.on", body).forEach(r => { const id = r.dataset.sr, x = findO(id), inp = $("[data-sq]", r);
    const upd = () => { const e = $("[data-sest]", r); if (e) e.textContent = "≈ " + fmt(num(st.sel[id]) * estOf(x)); drawBar(); };
    const set = v => { v = Math.max(0, Math.round(v * 1000) / 1000); if (!v) { if (!boss) { st.sel[id] = ""; inp.value = ""; upd(); return; } delete st.sel[id]; redraw(); return; } st.sel[id] = v; inp.value = v; upd(); };
    $("[data-sdec]", r).onclick = () => set(num(inp.value) - 1); $("[data-sinc]", r).onclick = () => set(num(inp.value) + 1);
    inp.oninput = () => { const v = num(inp.value); st.sel[id] = v > 0 ? v : ""; upd(); }; inp.onblur = () => { if (boss && !(num(inp.value) > 0)) set(0); };
    const su = $("[data-su]", r); if (su && lockU(itemOf(findO(id)), "buy")) { su.disabled = true; su.title = "บังคับใช้หน่วยนี้ (ตั้งที่แก้ไขสินค้า)"; }
    if (su) su.onchange = () => { st.selU[id] = su.value; upd(); };
    const sn = $("[data-snote]", r); if (sn) sn.oninput = () => { st.note[id] = sn.value; };
    const sp = $("[data-sparty]", r); if (sp) { sp.oninput = () => { st.party[id] = sp.value; drawBar(); }; comboBox(sp, () => (d.suppliers || []).map(n => ({ name: n })), o => { st.party[id] = o.name; drawBar(); }); } });
  const sa = $("[data-selall]", body); if (sa) sa.onclick = () => { open.forEach(x => { if (st.sel[x.id] == null) st.sel[x.id] = defQty(x); }); redraw(); };
  const sn = $("[data-selnone]", body); if (sn) sn.onclick = () => { st.sel = {}; redraw(); };
  $$("[data-shdel]", body).forEach(b => { b.onclick = async () => { try { await bapi("DELETE", "/shopping/" + b.dataset.shdel); toast("ลบออกจากลิสต์แล้ว"); rerender(); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-buynow]", body).forEach(b => { b.onclick = () => { const x = findO(b.dataset.buynow); shopBuyModal(x, itemOf(x), rerender); }; });
  $("[data-shadd]", body).onclick = () => shopAddModal(items, open, rerender);
  $("[data-poclr]", body).onclick = () => { st.sel = {}; redraw(); };
  $("[data-pogo]", body).onclick = () => {
    const miss = Object.keys(st.sel).filter(id => !(num(st.sel[id]) > 0));
    if (miss.length) { toast("กรุณาใส่จำนวนที่ต้องการสั่ง: " + miss.map(id => findO(id).name).join(", "), "bad"); const r = $(`[data-sr="${miss[0]}"] [data-sq]`, body); if (r) r.focus(); return; }
    const ids = Object.keys(st.sel), tot = ids.reduce((a, id) => a + num(st.sel[id]) * estOf(findO(id)), 0);
    const grpP = [...new Set(ids.map(id => partyOf(findO(id)).trim()))].sort((a, b) => (a ? 0 : 1) - (b ? 0 : 1) || a.localeCompare(b, "th"));
    ids.sort((a, b) => grpP.indexOf(partyOf(findO(a)).trim()) - grpP.indexOf(partyOf(findO(b)).trim()));
    const supHead = id => { const k = ids.indexOf(id), pa = partyOf(findO(id)).trim(); if (k > 0 && partyOf(findO(ids[k - 1])).trim() === pa) return "";
      const gi = ids.filter(z => partyOf(findO(z)).trim() === pa), gt = gi.reduce((a, z) => a + num(st.sel[z]) * estOf(findO(z)), 0);
      return grpP.length > 1 || pa ? `<div class="cf-sup">🏪 ${esc(pa || "ยังไม่ระบุผู้ค้า")} <span class="muted small">${gi.length} รายการ${gt ? " · ≈ " + baht(gt) : ""}</span></div>` : ""; };
    const m = openModal({ title: (boss ? "สร้างใบสั่งซื้อ " : "ยืนยันส่งขออนุมัติซื้อ ") + ids.length + " รายการ", body: `<div class="q-confirm">${ids.map(id => { const x = findO(id), e = estOf(x);
        return supHead(id) + `<div class="cf-row"><div class="grow"><div class="bold">${esc(x.name)}</div><div class="small muted">${esc(catOf(x))}${(st.note[id] || "").trim() ? ` · 📝 ${esc(st.note[id].trim())}` : ""}</div></div><div class="cf-q"><b>${fmtQ(st.sel[id])}</b> ${esc(unitOfSel(x))}${e ? `<div class="small muted">≈ ${fmt(st.sel[id] * e)}</div>` : ""}</div></div>`; }).join("")}</div>
      ${tot ? `<div class="cf-total">ประมาณการ <b>${baht(tot)}</b> <span class="muted small">(จากต้นทุนสต็อก)</span></div>` : ""}
      <label class="field" style="margin-top:12px"><span>หมายเหตุ (ไม่บังคับ)</span><input class="input" name="note" placeholder="เช่น ด่วน ใช้พรุ่งนี้เช้า"></label>
      <div class="field" style="margin-top:10px"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">แนบรูป (ไม่บังคับ) เช่น รูปของที่ต้องการ / ใบเสนอราคา</span><div data-ph></div></div>
      <div class="info-box" style="margin-top:12px">${boss ? "ใบสั่งซื้อจะอนุมัติทันที พิมพ์ PO ได้เลย · ซื้อมาแล้วกด “ติ๊กของที่ซื้อแล้ว” เพื่อรับเข้าสต็อก" : "ส่งให้ผู้จัดการอนุมัติ — ระหว่างรอ พิมพ์ใบขอซื้อ (PO) ได้"}</div>`,
      foot: `<button class="btn" data-close>กลับไปแก้</button><button class="btn primary" data-ok>${icon("check")} ${boss ? "สร้างใบสั่งซื้อ" : "ส่งขออนุมัติ"}</button>` });
    const photos = []; photoPicker($("[data-ph]", m.el), photos);
    const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => {
      const lines = ids.map(id => { const x = findO(id), note = (st.note[id] || "").trim(), party = partyOf(x).trim(); return x.kind === "auto" ? { itemId: x.itemId, qty: num(st.sel[id]), unit: unitOfSel(x), note, party } : { id: x.id, qty: num(st.sel[id]), unit: unitOfSel(x), note: note || x.note || "", party }; });
      const r = await bapi("POST", "/shopping/po", { lines, note: $("[name=note]", m.el).value, photos: photoBody(photos) });
      st.sel = {}; st.selU = {}; st.note = {}; st.party = {}; m.close(); toast((r.pending ? "ส่งขออนุมัติแล้ว · " : "สร้างใบสั่งซื้อแล้ว · ") + r.poNo);
      const g = await bapi("GET", "/shopping/po/" + r.id); rerender(); printPO(g.po, false);
    }).catch(() => {});
  };
}
// v4.0.14 แก้ไขใบสั่งซื้อ (เลขที่เดิม) — แก้ได้เฉพาะรายการที่ยังไม่ได้ซื้อ
function poEditModal(p, d, items, after) {
  const rowOf = l => d.items.find(x => x.id === l.shopId) || {};
  const ed = p.lines.filter(l => l.st !== "no" && rowOf(l).status === "open"), ro = p.lines.filter(l => l.st !== "no" && rowOf(l).status !== "open");
  const st = {}; ed.forEach(l => { st[l.shopId] = { qty: l.qty, unit: l.unit, party: l.party || "", note: l.note || "", remove: false }; });
  const itOf = l => l.itemId && items.find(i => i.id === l.itemId);
  const m = openModal({ title: "✏️ แก้ไข " + esc(p.poNo), size: "lg", body: `<div class="info-box" style="margin-bottom:12px">แก้จำนวน / หน่วย / ผู้ค้า / หมายเหตุ ได้ทุกรายการที่ยังไม่ได้ซื้อ · กด “เอาออก” = รายการกลับไปอยู่ในลิสต์ “ต้องซื้อ”${p.status === "approved" ? " · ใบยังคงสถานะอนุมัติแล้ว" : ""}</div>
    <div data-pel>${ed.map(l => { const it = itOf(l); return `<div class="pe-row" data-pe="${l.shopId}"><div class="row" style="gap:8px"><b class="grow">${esc(l.name)}</b><button type="button" class="btn sm ghost danger-t" data-perm>เอาออก</button></div>
      <div class="pe-g"><input class="input sm num" data-peq inputmode="decimal" value="${esc(l.qty)}">${it && (it.units || []).length ? `<select class="input sm" data-peu>${unitsOf(it).filter(u => u.n).map(u => opt(u.n, u.n + (u.f !== 1 ? ` (${fmtQ(u.f)} ${it.unit})` : ""), u.n === l.unit)).join("")}</select>` : `<input class="input sm" data-peu value="${esc(l.unit)}" ${it ? "readonly" : ""} style="max-width:90px">`}
        <span class="combo pe-party"><input class="input sm" data-pep value="${esc(l.party || "")}" placeholder="🏪 ผู้ค้า (ไม่บังคับ)" autocomplete="off"></span>
        <input class="input sm" data-pen value="${esc(l.note || "")}" placeholder="หมายเหตุ"></div></div>`; }).join("")}</div>
    ${ro.length ? `<div class="small muted" style="margin-top:10px">ซื้อแล้ว (แก้ที่นี่ไม่ได้): ${ro.map(l => esc(l.name) + " " + fmtQ(l.qty) + " " + esc(l.unit)).join(" · ")}</div>` : ""}
    <label class="field" style="margin-top:12px"><span>หมายเหตุใบสั่งซื้อ</span><input class="input" data-pnote value="${esc(p.note || "")}"></label>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-pesave>${icon("check")} บันทึกการแก้ไข</button>` });
  $$("[data-pe]", m.el).forEach(r => { const id = r.dataset.pe, x = st[id];
    $("[data-peq]", r).oninput = e => { x.qty = e.target.value; }; const u = $("[data-peu]", r); u.onchange = u.oninput = e => { x.unit = e.target.value; };
    const pp = $("[data-pep]", r); pp.oninput = () => { x.party = pp.value; }; comboBox(pp, () => (d.suppliers || []).map(n => ({ name: n })), o => { x.party = o.name; });
    $("[data-pen]", r).oninput = e => { x.note = e.target.value; };
    $("[data-perm]", r).onclick = e => { x.remove = !x.remove; r.classList.toggle("rm", x.remove); e.target.textContent = x.remove ? "เอากลับมา" : "เอาออก"; }; });
  $("[data-pesave]", m.el).onclick = e => withBtn(e.currentTarget, async () => {
    const lines = Object.entries(st).map(([shopId, x]) => ({ shopId, qty: num(x.qty), unit: x.unit, party: x.party.trim(), note: x.note.trim(), remove: x.remove }));
    const bad1 = lines.find(l => !l.remove && !(l.qty > 0)); if (bad1) throw new Error("ใส่จำนวนให้ครบทุกรายการ");
    if (lines.every(l => l.remove) && !ro.length && !await confirmBox("เอาออกทุกรายการ = ยกเลิกใบสั่งซื้อนี้ทั้งใบ?", { danger: true, okText: "ยืนยัน" })) return;
    const r = await bapi("PUT", "/shopping/po/" + p.id, { lines, note: $("[data-pnote]", m.el).value });
    toast(r.status === "cancelled" ? "ยกเลิกใบสั่งซื้อแล้ว (เอาออกทุกรายการ)" : "บันทึกการแก้ไขแล้ว"); await refreshPending(); m.close(); after(); });
}
// ดูใบ PO + ติ๊กของที่ซื้อแล้ว (ผู้อนุมัติ)
function poModal(p, d, items, boss, after) {
  const rowOf = l => d.items.find(x => x.id === l.shopId) || {};
  const m = openModal({ title: `${esc(p.poNo)} <span class="chip ${PO_ST[p.status][1]}" style="font-size:12px;vertical-align:2px">${PO_ST[p.status][0]}</span>`, size: "lg", body: `
    <div class="small muted" style="margin-bottom:10px">วันที่ ${thDate(p.date)} · ขอโดย ${esc(p.createdBy)}${p.approvedBy && p.status !== "pending" ? ` · ${p.status === "rejected" ? "ไม่อนุมัติ" : "อนุมัติ"}โดย ${esc(p.approvedBy)}` : ""}${p.note ? ` · หมายเหตุ: ${esc(p.note)}` : ""}</div>
    <div class="card sh-card">${p.lines.map(l => { const r = rowOf(l), b = r.status === "bought";
      if (l.st === "no") return `<div class="sh-row done" style="cursor:default;opacity:.75"><span class="sh-box">✗</span><div class="grow"><div class="sh-name" style="text-decoration:line-through">${esc(l.name)} ${fmtQ(l.qty)} ${esc(l.unit)}</div><div class="small neg">ไม่อนุมัติ: ${esc(l.reason || "")}</div></div></div>`;
      return `<div class="sh-row ${b ? "done" : ""}" style="cursor:default"><span class="sh-box ${b ? "on" : ""}">${b ? "✓" : ""}</span><div class="grow"><div class="sh-name">${esc(l.name)}</div><div class="small muted">${l.party ? `🏪 ${esc(l.party)} · ` : ""}${fmtQ(l.qty)} ${esc(l.unit)}${l.baseQty && l.baseUnit && l.baseUnit !== l.unit ? ` (= ${fmtQ(l.baseQty)} ${esc(l.baseUnit)})` : ""}${l.price ? ` · ≈ ${fmt(l.qty * l.price)}` : ""}${l.note ? ` · 📝 ${esc(l.note)}` : ""}${b ? ` · ซื้อแล้ว ${r.boughtQty ? fmtQ(r.boughtQty) + " " + esc(r.boughtUnit) : ""}${r.boughtPrice != null ? " @ " + fmt(r.boughtPrice) : ""}` : ""}</div></div>
        ${boss && p.status === "approved" && !b && r.id ? `<button class="btn sm primary" data-pobuy="${r.id}">ซื้อแล้ว</button><button class="btn sm ghost danger-t" data-pocl="${r.id}">ยกเลิก</button>` : ""}</div>`; }).join("")}</div>
    ${p.total ? `<div class="cf-total">ประมาณการรวม <b>${baht(p.total)}</b></div>` : ""}
    <div class="section-t" style="margin:14px 0 6px">รูปประกอบ</div><div data-pophotos><div class="muted small">กำลังโหลด…</div></div>`,
    foot: `<button class="btn" data-close>ปิด</button>${boss && p.status === "approved" && p.lines.some(l => l.st !== "no" && (rowOf(l).status === "open")) ? `<button class="btn" data-recv>${icon("check")} บันทึกการซื้อ (จำนวน/ราคา)</button>` : ""}${(() => { const openL = p.lines.filter(l => l.st !== "no" && rowOf(l).status === "open"), anyB = p.lines.some(l => rowOf(l).status === "bought");
      const canEd = ["pending", "approved"].includes(p.status) && openL.length && (boss || (p.status === "pending" && p.createdBy === S.binfo.me.name));
      return (canEd ? `<button class="btn" data-poedit>✏️ แก้ไข</button>` : "") + (boss && p.status === "approved" && !anyB ? `<button class="btn" data-pounap>↩️ ถอยกลับเป็นรออนุมัติ</button>` : ""); })()}${new Set(p.lines.map(l => l.party || "")).size > 1 ? `<button class="btn" data-print2>${icon("print")} แยกใบตามผู้ค้า</button>` : ""}<button class="btn primary" data-print>${icon("print")} พิมพ์ PO</button>` });
  $("[data-print]", m.el).onclick = () => printPO(p, true);
  const p2 = $("[data-print2]", m.el); if (p2) p2.onclick = () => printPO(p, true, true);
  const pe = $("[data-poedit]", m.el); if (pe) pe.onclick = () => { m.close(); poEditModal(p, d, items, after); };
  const pu = $("[data-pounap]", m.el); if (pu) pu.onclick = async () => { if (!await confirmBox(`ถอยกลับ ${p.poNo} เป็น “รออนุมัติ”?\nใช้กรณีอนุมัติผิด · ต้องอนุมัติใหม่อีกครั้ง`, { okText: "ถอยกลับ" })) return;
    try { await bapi("POST", "/shopping/po/" + p.id + "/unapprove"); toast("ถอยกลับเป็นรออนุมัติแล้ว"); await refreshPending(); m.close(); after(); } catch (e) { toast(e.message, "bad"); } };
  const rv = $("[data-recv]", m.el); if (rv) rv.onclick = () => { m.close(); receiveModal(p.id, after); };
  $$("[data-pocl]", m.el).forEach(b => { b.onclick = () => { m.close(); poCancel(p, [b.dataset.pocl], after); }; });
  const loadPh = async () => { try { const f = (await bapi("GET", "/shopping/files?poId=" + p.id)).files; const box = $("[data-pophotos]", m.el); if (!box) return; const pp = { ...p, files: f }; box.innerHTML = poPhotosHtml(pp); bindPoPhotos(box, [pp], loadPh); } catch (e) {} };
  loadPh();
  $$("[data-pobuy]", m.el).forEach(b => { b.onclick = () => { const r = d.items.find(x => x.id === b.dataset.pobuy), l = p.lines.find(y => y.shopId === r.id);
    m.close(); shopBuyModal({ ...r, kind: "row", qty: l.qty, unit: l.unit }, r.itemId && items.find(i => i.id === r.itemId), after); }; });
}
const PO_PRINT_CSS = `.po-sup td{background:#eef3fb !important;font-weight:700;padding:7px 8px;border-top:2px solid #9db3d6}.po-sup small{font-weight:400;color:#556}.po-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:0 0 14px}.po-meta div{background:#f4f7fc;border:1px solid #e1e7f0;border-radius:8px;padding:7px 10px;font-size:12.5px;line-height:1.35}
.po-meta span{display:block;font-size:10.5px;color:#7b8597;margin-bottom:1px}.po-meta b{font-size:13.5px}.po-meta .w{grid-column:span 4}
.po-t{font-size:13.5px}.po-t th{font-size:12px;padding:8px}.po-t td{padding:9px 8px;line-height:1.35}.po-t tbody tr:nth-child(even) td{background:#fafbfd}
.po-t td.q{font-size:15px;font-weight:700;white-space:nowrap}.po-t td.q small{font-size:12px;font-weight:500;color:#4a5567}.po-t .ck{width:46px;text-align:center}.po-t .box{display:inline-block;width:16px;height:16px;border:1.5px solid #8a94a6;border-radius:3px}
.po-t .nt{display:block;font-size:11.5px;color:#7b8597;margin-top:2px}.po-t .cat{color:#4a5567;font-size:12px}.po-st{display:inline-block;padding:1px 8px;border-radius:99px;background:#fff3e0;color:#b45309;font-weight:600}.po-st.ok{background:#e7f7ee;color:#0f7a40}.po-st.no{background:#fdecec;color:#c0262d}
.po-rej{margin-top:12px;font-size:12px;color:#7b8597;border:1px dashed #d6dbe4;border-radius:8px;padding:8px 10px}.po-sum{margin-top:8px;text-align:right;font-size:13px}
.sig{margin-top:56px}.sig div{font-size:12.5px}.small{font-size:11.5px}`;
/* v4.0.3 ฟอร์มกระดาษรายเดือน (A4 แนวนอน · 1 เดือน/แผ่น): ใบเบิกวัตถุดิบ / ใบนับสต็อก — ดึงรายการจากสต็อก + แถวว่างให้เติม */
async function paperFormModal() {
  let items; try { items = (await bapi("GET", "/stock/items")).items.filter(i => i.active); } catch (e) { return toast(e.message, "bad"); }
  const cats = [...new Set(items.map(i => i.category || NOCAT))].sort((a, b) => a.localeCompare(b, "th"));
  const now = today().slice(0, 7), nx = (() => { const d = new Date(+now.slice(0, 4), +now.slice(5, 7), 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); })();
  const m = openModal({ title: "🖨 ฟอร์มกระดาษ (A4 แนวนอน · 1 เดือน/แผ่น)", body: `<div class="field"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:6px;font-weight:500">แบบฟอร์ม</span>
      <div class="pk-kinds"><label class="pk-kind"><input type="radio" name="pfk" value="out" checked><span>📤 ใบเบิกวัตถุดิบ</span></label><label class="pk-kind"><input type="radio" name="pfk" value="count"><span>📋 ใบนับสต็อก</span></label><label class="pk-kind"><input type="radio" name="pfk" value="both"><span>📑 ทั้งสองแบบ</span></label></div></div>
    <div class="grid g2" style="margin-top:12px"><label class="field"><span>เดือน</span><input type="month" class="input" name="month" value="${now}"></label>
      <label class="field"><span>แถวว่างให้เขียนเพิ่ม</span><select class="input" name="blank">${[0, 3, 5, 8, 12].map(n => opt(n, n ? n + " แถว" : "ไม่มี", n === 5)).join("")}</select></label></div>
    <div class="field" style="margin-top:12px"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:6px;font-weight:500">หมวดที่จะพิมพ์ <a href="#" class="small" data-allc>เลือกทั้งหมด</a> · <a href="#" class="small" data-noc>ไม่เลือก</a></span>
      <div class="row wrap" style="gap:6px">${cats.map(cn => `<label class="check chip-check"><input type="checkbox" data-pc value="${esc(cn)}" checked> ${esc(cn)} <span class="muted small">${items.filter(i => (i.category || NOCAT) === cn).length}</span></label>`).join("")}</div></div>
    <label class="check" style="margin-top:10px"><input type="checkbox" name="nozero" checked> ใบเบิก: ไม่แสดงสินค้าที่หมดสต็อก (เหลือ 0) <span class="muted small">— ใบนับสต็อกแสดงครบทุกรายการ</span></label>
    <label class="check" style="margin-top:6px"><input type="checkbox" name="split" checked> ขึ้นหน้าใหม่ทุกหมวด (แยกแผ่นให้แต่ละจุด เช่น ครัว / บาร์)</label>
    <div class="info-box" style="margin-top:12px">หน่วยใช้ตามที่ตั้งไว้ในสินค้า (หน่วยเบิก / หน่วยนับ) · กด “พิมพ์ / บันทึก PDF” ในหน้าถัดไป แล้วเลือก <b>แนวนอน (Landscape)</b> ถ้าเครื่องพิมพ์ไม่เลือกให้เอง</div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("print")} สร้างฟอร์ม</button>` });
  $("[data-allc]", m.el).onclick = e => { e.preventDefault(); $$("[data-pc]", m.el).forEach(x => { x.checked = true; }); };
  $("[data-noc]", m.el).onclick = e => { e.preventDefault(); $$("[data-pc]", m.el).forEach(x => { x.checked = false; }); };
  $("[data-ok]", m.el).onclick = () => { const kind = $("[name=pfk]:checked", m.el).value, month = $("[name=month]", m.el).value || now, blank = +$("[name=blank]", m.el).value, split = $("[name=split]", m.el).checked;
    const sel = $$("[data-pc]:checked", m.el).map(x => x.value); if (!sel.length && !blank) return toast("เลือกหมวดอย่างน้อย 1 หมวด", "bad");
    const its0 = items.filter(i => sel.includes(i.category || NOCAT)), nozero = $("[name=nozero]", m.el).checked;
    const its = its0; const itsOut = nozero ? its0.filter(hasStock) : its0; // ใบเบิก: เฉพาะของที่มี · ใบนับ: ทุกรายการ
    const title = (kind === "count" ? "ใบนับสต็อก" : kind === "out" ? "ใบเบิกวัตถุดิบ" : "ฟอร์มเบิก-นับ") + " " + thMonth(month);
    const itsOf = k => k === "out" ? itsOut : its;
    const html = () => (kind === "both" ? ["out", "count"] : [kind]).map(k => paperFormHTML(k, month, itsOf(k), sel, blank, split)).join('<div class="pf-break"></div>');
    m.close(); paperOutModal(title, () => (kind === "both" ? ["out", "count"] : [kind]).flatMap(k => paperFormPages(k, month, itsOf(k), sel, blank, split)), html); };
}
function paperFormHTML(kind, month, its, cats, blank, split) {
  const y = +month.slice(0, 4), mo = +month.slice(5, 7), nd = new Date(y, mo, 0).getDate(), WD = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
  const days = Array.from({ length: nd }, (_, k) => { const w = new Date(y, mo - 1, k + 1).getDay(); return { d: k + 1, w, we: w === 0 || w === 6 }; });
  const isOut = kind === "out", title = isOut ? "ใบเบิกวัตถุดิบประจำเดือน" : "ใบนับสต็อกประจำเดือน";
  const hint = isOut ? "เขียน <b>จำนวนที่เบิก</b> ในช่องวันที่ที่เบิก (หน่วยตามช่อง “หน่วย”) · เบิกหลายรอบในวันเดียว เขียนรวมหรือใช้ + เช่น 2+1" : "เขียน <b>จำนวนคงเหลือที่นับได้</b> ในช่องวันที่ที่นับ (หน่วยตามช่อง “หน่วย”) · นับเวลาเดิมทุกวัน เช่น ก่อนปิดร้าน";
  const head = `<div class="pf-head"><div class="pf-t"><b>${esc(title)}</b><span>${esc(S.binfo.branch.name)}</span></div>
      <div class="pf-m"><div><small>เดือน</small><b>${thMonth(month)}</b></div><div><small>${isOut ? "ผู้รับผิดชอบ" : "ผู้นับ"}</small><i></i></div><div><small>ผู้ตรวจ</small><i></i></div></div></div><div class="pf-hint">${hint}</div>`;
  const thead = `<thead><tr><th class="c-no" rowspan="2">#</th><th class="c-name" rowspan="2">รายการ</th><th class="c-u" rowspan="2">หน่วย</th>${days.map(x => `<th class="c-d ${x.we ? "we" : ""}">${x.d}</th>`).join("")}<th class="c-t" rowspan="2">${isOut ? "รวม" : "หมายเหตุ"}</th></tr>
    <tr>${days.map(x => `<th class="c-w ${x.we ? "we" : ""}">${WD[x.w]}</th>`).join("")}</tr></thead>`;
  const cells = `${days.map(x => `<td class="${x.we ? "we" : ""}"></td>`).join("")}<td class="c-t"></td>`;
  const sig = `<tr class="pf-sig"><td colspan="3">ผู้บันทึก (ชื่อย่อ)</td>${days.map(x => `<td class="${x.we ? "we" : ""}"></td>`).join("")}<td class="c-t"></td></tr>`;
  const row = (n, it) => `<tr><td class="c-no">${n}</td><td class="c-name">${it ? esc(it.name) : ""}</td><td class="c-u">${it ? esc(prefU(it, isOut ? "out" : "count")) : ""}</td>${cells}</tr>`;
  const blanks = n => Array.from({ length: n }, () => row("", null)).join("");
  const groups = cats.map(cn => ({ cn, list: its.filter(i => (i.category || NOCAT) === cn).sort((a, b) => a.name.localeCompare(b.name, "th")) })).filter(g => g.list.length);
  const table = (rowsHtml, cap) => `${head}${cap ? `<div class="pf-cat">หมวด: ${esc(cap)}</div>` : ""}<table class="pf-tbl">${thead}<tbody>${rowsHtml}</tbody><tfoot>${sig}</tfoot></table>`;
  if (split && groups.length) return groups.map((g, gi) => table(g.list.map((it, k) => row(k + 1, it)).join("") + blanks(blank), g.cn)).join('<div class="pf-break"></div>') + (groups.length ? "" : "");
  let n = 0; const body = groups.map(g => `<tr class="pf-g"><td colspan="${nd + 4}">${esc(g.cn)}</td></tr>` + g.list.map(it => row(++n, it)).join("")).join("") + (blank ? `<tr class="pf-g"><td colspan="${nd + 4}">เพิ่มเติม</td></tr>` + blanks(blank) : "");
  return table(body || blanks(Math.max(blank, 15)), "");
}
/* v4.0.4 วาดฟอร์มลง canvas เอง (เส้นตารางคมชัดทุกเครื่อง) → รูป JPEG ต่อหน้า → ประกอบเป็นไฟล์ PDF จริง
   → แชร์ (LINE / พิมพ์ / บันทึกไฟล์) ผ่านเมนูแชร์ของมือถือ หรือส่งเข้ากลุ่ม LINE ของสาขา */
const PF_FONT = '"IBM Plex Sans Thai","Sarabun","Noto Sans Thai","Thonburi","Leelawadee UI",Loma,sans-serif';
function paperFormPages(kind, month, its, cats, blank, split) {
  const W = 1754, H = 1240, M = 46, y0 = +month.slice(0, 4), mo = +month.slice(5, 7), nd = new Date(y0, mo, 0).getDate(), WD = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
  const days = Array.from({ length: nd }, (_, k) => { const w = new Date(y0, mo - 1, k + 1).getDay(); return { d: k + 1, w, we: w === 0 || w === 6 }; });
  const isOut = kind === "out", title = isOut ? "ใบเบิกวัตถุดิบประจำเดือน" : "ใบนับสต็อกประจำเดือน";
  const cNo = 40, cName = 300, cU = 74, cT = 92, cD = (W - 2 * M - cNo - cName - cU - cT) / nd, RH = 37, GH = 28, TH1 = 30, TH2 = 20, SIG = 44;
  const xs = [M, M + cNo, M + cNo + cName, M + cNo + cName + cU]; days.forEach((_, k) => xs.push(xs[3] + cD * (k + 1))); const xEnd = W - M;
  const groups = cats.map(cn => ({ cn, list: its.filter(i => (i.category || NOCAT) === cn).sort((a, b) => a.name.localeCompare(b.name, "th")) })).filter(g => g.list.length);
  const sections = []; // แต่ละ section = ชุดแถวที่พิมพ์ต่อกัน (แยกแผ่นตามหมวด หรือรวม)
  const blanks = n => Array.from({ length: n }, () => ({ t: "row" }));
  if (split && groups.length) groups.forEach(g => { let n = 0; sections.push({ cap: g.cn, rows: g.list.map(it => ({ t: "row", n: ++n, it })).concat(blanks(blank)) }); });
  else { let n = 0; const rows = []; groups.forEach(g => { rows.push({ t: "grp", cn: g.cn }); g.list.forEach(it => rows.push({ t: "row", n: ++n, it })); }); if (blank) { rows.push({ t: "grp", cn: "เพิ่มเติม" }); rows.push(...blanks(blank)); } sections.push({ cap: "", rows: rows.length ? rows : blanks(15) }); }
  const pages = [];
  const ellip = (ctx, t, w) => { if (ctx.measureText(t).width <= w) return t; while (t.length > 1 && ctx.measureText(t + "…").width > w) t = t.slice(0, -1); return t + "…"; };
  sections.forEach(sec => { let i = 0, pg = 0;
    while (i < sec.rows.length || pg === 0) {
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.textBaseline = "middle"; g.fillStyle = "#111";
      // หัวกระดาษ
      g.font = `700 34px ${PF_FONT}`; g.fillText(title, M, M + 16); g.font = `400 19px ${PF_FONT}`; g.fillStyle = "#444"; g.fillText(S.binfo.branch.name + (sec.cap ? "  ·  หมวด: " + sec.cap : "") + (pg ? "  ·  (ต่อ)" : ""), M, M + 50);
      const fx = [[W - M - 610, "เดือน", thMonth(month)], [W - M - 420, isOut ? "ผู้รับผิดชอบ" : "ผู้นับ", ""], [W - M - 200, "ผู้ตรวจ", ""]];
      fx.forEach(([x, l, v]) => { g.fillStyle = "#555"; g.font = `400 16px ${PF_FONT}`; g.fillText(l, x, M + 10); g.fillStyle = "#111"; if (v) { g.font = `700 24px ${PF_FONT}`; g.fillText(v, x, M + 42); } else { g.strokeStyle = "#666"; g.setLineDash([3, 4]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, M + 54); g.lineTo(x + 180, M + 54); g.stroke(); g.setLineDash([]); } });
      g.fillStyle = "#111"; g.fillRect(M, M + 70, W - 2 * M, 3);
      g.font = `400 16px ${PF_FONT}`; g.fillStyle = "#333";
      g.fillText(isOut ? "เขียนจำนวนที่เบิกในช่องวันที่ที่เบิก (หน่วยตามช่อง “หน่วย”) · เบิกหลายรอบในวันเดียว เขียนรวม หรือใช้ + เช่น 2+1" : "เขียนจำนวนคงเหลือที่นับได้ในช่องวันที่ที่นับ (หน่วยตามช่อง “หน่วย”) · นับเวลาเดิมทุกวัน เช่น ก่อนปิดร้าน", M, M + 92);
      // หัวตาราง
      let y = M + 108; const top = y;
      g.fillStyle = "#e9ecf1"; g.fillRect(M, y, xEnd - M, TH1 + TH2); days.forEach((x, k) => { if (x.we) { g.fillStyle = "#d5dbe3"; g.fillRect(xs[3] + cD * k, y, cD, TH1 + TH2); } });
      g.fillStyle = "#111"; g.font = `600 17px ${PF_FONT}`; g.textAlign = "center";
      g.fillText("#", M + cNo / 2, y + (TH1 + TH2) / 2); g.fillText("รายการ", xs[1] + cName / 2, y + (TH1 + TH2) / 2); g.fillText("หน่วย", xs[2] + cU / 2, y + (TH1 + TH2) / 2); g.fillText(isOut ? "รวม" : "หมายเหตุ", xEnd - cT / 2, y + (TH1 + TH2) / 2);
      days.forEach((x, k) => { const cx = xs[3] + cD * k + cD / 2; g.font = `700 17px ${PF_FONT}`; g.fillStyle = "#111"; g.fillText(String(x.d), cx, y + TH1 / 2 + 1); g.font = `400 12px ${PF_FONT}`; g.fillStyle = "#444"; g.fillText(WD[x.w], cx, y + TH1 + TH2 / 2); });
      y += TH1 + TH2;
      const bottom = H - M - SIG - 26; const drawn = [];
      while (i < sec.rows.length) { const r = sec.rows[i], h = r.t === "grp" ? GH : RH; if (y + h > bottom) break;
        if (r.t === "grp") { g.fillStyle = "#dde2e9"; g.fillRect(M, y, xEnd - M, GH); g.fillStyle = "#111"; g.textAlign = "left"; g.font = `700 17px ${PF_FONT}`; g.fillText(r.cn, M + 8, y + GH / 2 + 1); }
        else { days.forEach((x, k) => { if (x.we) { g.fillStyle = "#f1f3f6"; g.fillRect(xs[3] + cD * k, y, cD, RH); } });
          g.fillStyle = "#666"; g.textAlign = "center"; g.font = `400 14px ${PF_FONT}`; if (r.n) g.fillText(String(r.n), M + cNo / 2, y + RH / 2 + 1);
          if (r.it) { g.fillStyle = "#111"; g.textAlign = "left"; g.font = `500 18px ${PF_FONT}`; g.fillText(ellip(g, r.it.name, cName - 14), xs[1] + 8, y + RH / 2 + 1); g.textAlign = "center"; g.font = `400 15px ${PF_FONT}`; g.fillStyle = "#333"; g.fillText(ellip(g, prefU(r.it, isOut ? "out" : "count"), cU - 6), xs[2] + cU / 2, y + RH / 2 + 1); } }
        drawn.push([y, h, r.t]); y += h; i++; }
      if (!drawn.length && i < sec.rows.length) { i++; continue; }
      // แถวผู้บันทึก
      const sigY = y; g.fillStyle = "#f7f8fa"; g.fillRect(M, sigY, xEnd - M, SIG); g.fillStyle = "#111"; g.textAlign = "left"; g.font = `600 15px ${PF_FONT}`; g.fillText("ผู้บันทึก (ชื่อย่อ)", M + 8, sigY + SIG / 2 + 1);
      const tableBottom = sigY + SIG;
      // เส้นตาราง
      g.strokeStyle = "#222"; g.lineWidth = 1.3; g.beginPath();
      [top, top + TH1 + TH2].forEach(yy => { g.moveTo(M, yy); g.lineTo(xEnd, yy); });
      drawn.forEach(([yy, h]) => { g.moveTo(M, yy + h); g.lineTo(xEnd, yy + h); });
      g.moveTo(M, tableBottom); g.lineTo(xEnd, tableBottom); g.stroke();
      g.beginPath(); g.moveTo(xs[3], top + TH1); g.lineTo(xEnd - cT, top + TH1); g.lineWidth = 0.8; g.strokeStyle = "#777"; g.stroke();
      g.beginPath(); g.strokeStyle = "#222"; g.lineWidth = 1.3;
      const vx = [M, xs[1], xs[2], xs[3]].concat(days.map((_, k) => xs[3] + cD * (k + 1))).concat([xEnd]);
      vx.forEach((x, k) => { let yy = top; drawn.forEach(([ry, h, t]) => { if (t === "grp" && k > 0 && k < vx.length - 1) { g.moveTo(x, yy); g.lineTo(x, ry); yy = ry + h; } }); g.moveTo(x, yy); g.lineTo(x, k === 1 || k === 2 ? (drawn.length ? tableBottom - SIG : tableBottom) : tableBottom); });
      g.stroke();
      g.lineWidth = 2.6; g.strokeStyle = "#111"; g.strokeRect(M, top, xEnd - M, tableBottom - top); g.beginPath(); g.moveTo(M, top + TH1 + TH2); g.lineTo(xEnd, top + TH1 + TH2); g.moveTo(M, sigY); g.lineTo(xEnd, sigY); g.moveTo(xs[3], top); g.lineTo(xs[3], tableBottom); g.moveTo(xEnd - cT, top); g.lineTo(xEnd - cT, tableBottom); g.stroke();
      // ท้ายกระดาษ
      g.textAlign = "left"; g.font = `400 13px ${PF_FONT}`; g.fillStyle = "#888"; g.fillText("พิมพ์จากระบบบัญชี · " + thDate(today()), M, H - M + 14);
      pages.push(cv); pg++; if (i >= sec.rows.length) break; } });
  pages.forEach((cv, k) => { const g = cv.getContext("2d"); g.textAlign = "right"; g.font = `400 13px ${PF_FONT}`; g.fillStyle = "#888"; g.fillText("หน้า " + (k + 1) + " / " + pages.length, W - M, H - M + 14); });
  return pages;
}
// ประกอบ PDF จากรูป JPEG (A4 แนวนอน) — ไม่ต้องใช้ไลบรารี
const r2c = n => Math.round(n * 100) / 100;
function jpegsToPdf(jpegs) { // jpegs: [{bytes: Uint8Array, w, h}]
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const add = x => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body, stream) => { offs[n] = len; add(n + " 0 obj\n" + body + (stream ? "\nstream\n" : "\nendobj\n")); if (stream) { add(stream); add("\nendstream\nendobj\n"); } };
  const n = jpegs.length; add("%PDF-1.4\n%\xFF\xFF\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Kids [${jpegs.map((_, k) => (3 + k * 3) + " 0 R").join(" ")}] /Count ${n} >>`);
  jpegs.forEach((j, k) => { const PW = r2c(j.pw || 842), PH = r2c(j.ph || 595), p = 3 + k * 3, im = p + 1, ct = p + 2, cs = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
    obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`);
    obj(im, `<< /Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.bytes.length} >>`, j.bytes);
    obj(ct, `<< /Length ${cs.length} >>`, enc.encode(cs)); });
  const total = 3 + n * 3, xref = len; let x = "xref\n0 " + total + "\n0000000000 65535 f \n"; for (let k = 1; k < total; k++) x += String(offs[k]).padStart(10, "0") + " 00000 n \n";
  add(x + "trailer\n<< /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
  return new Blob(parts, { type: "application/pdf" });
}
const cvJpeg = cv => new Promise(r => cv.toBlob(b => r(b), "image/jpeg", 0.86));
async function paperOutModal(title, mkPages, mkHtml) {
  const m = outLoading(title);
  try { await document.fonts.load(`500 18px ${PF_FONT}`); await document.fonts.load(`700 18px ${PF_FONT}`); } catch (e) {}
  await new Promise(r => setTimeout(r, 30));
  await fileOutModal(m, title, mkPages(), { label: "A4 แนวนอน", web: () => printHTML(title, mkHtml(), PAPER_CSS, true) });
}
const outLoading = title => openModal({ title: "📄 " + esc(title), body: `<div data-pv style="text-align:center;padding:30px"><div class="spinner"></div><div class="small muted" style="margin-top:8px" data-pvmsg>กำลังสร้างไฟล์…</div></div>`, foot: `<button class="btn" data-close>ปิด</button>` });
// v4.0.6 หน้าส่งออกไฟล์ (ใช้ร่วมกันทุกรายงาน): แชร์ PDF · ดาวน์โหลด PDF · ส่งรูปเข้ากลุ่ม LINE · พิมพ์จากเว็บ
async function fileOutModal(m, title, cvs, opt) {
  opt = opt || {};
  const blobs = await Promise.all(cvs.map(cvJpeg));
  const mm2pt = 72 / 25.4;
  const pdf = jpegsToPdf(await Promise.all(blobs.map(async (b, k) => ({ bytes: new Uint8Array(await b.arrayBuffer()), w: cvs[k].width, h: cvs[k].height, pw: cvs[k]._mmW ? cvs[k]._mmW * mm2pt : 842, ph: cvs[k]._mmH ? cvs[k]._mmH * mm2pt : 595 }))));
  const fname = title.replace(/[\\/:*?"<>|]/g, "-") + ".pdf", file = new File([pdf], fname, { type: "application/pdf" }), url = URL.createObjectURL(pdf);
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  let lineOk = false; try { lineOk = S.bid && (await bapi("GET", "/line/available")).ok; } catch (e) {}
  const LMAX = 12, pv = $("[data-pv]", m.el); if (!pv) { URL.revokeObjectURL(url); return; }
  pv.outerHTML = `<div class="pfo-thumbs">${cvs.map((cv, k) => `<img src="${cv.toDataURL("image/jpeg", 0.6)}" alt="หน้า ${k + 1}">`).join("")}</div>
    <div class="small muted" style="text-align:center;margin:6px 0 12px">${cvs.length} หน้า${opt.label ? " · " + esc(opt.label) : ""} · ${(pdf.size / 1024).toFixed(0)} KB</div>
    <div class="pfo-acts">${canShare ? `<button class="btn primary big" data-share>📤 แชร์ไฟล์ PDF<small>ส่งเข้า LINE · พิมพ์ · บันทึกลงเครื่อง</small></button>` : ""}
      <a class="btn ${canShare ? "" : "primary"} big" href="${url}" download="${esc(fname)}" data-dl>⬇️ ดาวน์โหลด PDF<small>เปิดไฟล์แล้วกดแชร์ → พิมพ์ / ส่ง LINE ได้</small></a>
      ${canShare ? `<button class="btn big" data-shimg>🖼 แชร์เป็นรูปภาพ<small>เหมาะกับส่งแชท LINE ให้เปิดดูง่าย</small></button>` : ""}
      ${lineOk ? `<button class="btn big" data-line ${cvs.length > LMAX ? "disabled" : ""}>💬 ส่งเข้ากลุ่ม LINE สาขา<small>${cvs.length > LMAX ? `ยาวเกิน ${LMAX} หน้า — ใช้แชร์ PDF แทน` : `ส่งเป็นรูป ${cvs.length} หน้า`}</small></button>` : ""}
      ${opt.web ? `<button class="btn big" data-web>🖨 พิมพ์จากหน้าเว็บ<small>สำหรับคอมพิวเตอร์</small></button>` : ""}</div>`;
  const sh = $("[data-share]", m.el); if (sh) sh.onclick = async () => { try { await navigator.share({ files: [file], title }); } catch (e) { if (e && e.name !== "AbortError") toast("แชร์ไม่สำเร็จ — ลองกดดาวน์โหลด", "bad"); } };
  const si = $("[data-shimg]", m.el); if (si) si.onclick = async () => { const fs = blobs.map((b, k) => new File([b], title.replace(/[\\/:*?"<>|]/g, "-") + (blobs.length > 1 ? `-${k + 1}` : "") + ".jpg", { type: "image/jpeg" }));
    try { if (navigator.canShare && !navigator.canShare({ files: fs })) throw new Error("x"); await navigator.share({ files: fs, title }); } catch (e) { if (e && e.name !== "AbortError") toast("แชร์รูปไม่สำเร็จ — ลองแชร์เป็น PDF", "bad"); } };
  const ln = $("[data-line]", m.el); if (ln) ln.onclick = () => withBtn(ln, async () => { const imgs = await Promise.all(blobs.map(b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); })));
      for (let k = 0; k < imgs.length; k += 4) await bapi("POST", "/line/images", { title: title + (imgs.length > 4 ? ` (${Math.floor(k / 4) + 1})` : ""), images: imgs.slice(k, k + 4) });
      toast("ส่งเข้ากลุ่ม LINE แล้ว"); }).catch(() => {});
  const wb = $("[data-web]", m.el); if (wb) wb.onclick = () => { m.close(); opt.web(); };
  const prevClose = m.close; m.close = () => { URL.revokeObjectURL(url); prevClose(); };
}
/* v4.0.6 แปลงรายงาน HTML (ตัวเดียวกับที่พิมพ์) → รูปหน้า A4 บน canvas ด้วย SVG foreignObject
   ตัดหน้าตามแถวตาราง/บล็อก · ทำหัวตารางซ้ำทุกหน้า · ใส่เลขหน้า · ฝังฟอนต์/รูปให้ครบ */
let _fontCssP = null;
function embedFontCss() {
  if (_fontCssP) return _fontCssP;
  const link = [...document.querySelectorAll("link[rel=stylesheet]")].find(l => /fonts\.googleapis/.test(l.href));
  if (!link) return (_fontCssP = Promise.resolve(""));
  const toB64 = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = () => r(""); fr.readAsDataURL(b); });
  const job = (async () => { const css = await (await fetch(link.href)).text(); const out = [];
    for (const blk of css.match(/@font-face\s*\{[^}]*\}/g) || []) {
      const ur = (blk.match(/unicode-range:\s*([^;]+)/) || [])[1] || "";
      if (ur && !/U\+0E01|U\+0-FF|U\+0000-00FF/i.test(ur)) continue; // เอาเฉพาะชุดไทย + อังกฤษพื้นฐาน
      const u = (blk.match(/url\(([^)]+)\)/) || [])[1]; if (!u) continue;
      const d = await toB64(await (await fetch(u.replace(/["']/g, ""))).blob()); if (d) out.push(blk.replace(/url\([^)]+\)/, `url(${d})`)); }
    return out.join("\n"); })().catch(() => "");
  _fontCssP = Promise.race([job, new Promise(r => setTimeout(() => r(""), 6000))]).then(x => { if (!x) _fontCssP = null; return x; });
  return _fontCssP;
}
function rootVarsCss() {
  try { for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; } for (const r of rules) if (r.selectorText === ":root") return r.cssText.replace(/^:root/, ".pxroot"); } } catch (e) {}
  return "";
}
function pageSpec(css) {
  const pg = (css.match(/@page[^{]*\{[^}]*\}/g) || []).pop() || "", size = ((pg.match(/size\s*:\s*([^;}]+)/) || [])[1] || "A4").trim().toLowerCase();
  const mg = (pg.match(/margin\s*:\s*([\d.]+)\s*mm/) || [])[1]; let w = 210, h = 297, auto = false;
  const mmv = size.match(/([\d.]+)mm\s+(auto|[\d.]+mm)/);
  if (mmv) { w = +mmv[1]; if (mmv[2] === "auto") auto = true; else h = parseFloat(mmv[2]); }
  else if (/landscape/.test(size)) { w = 297; h = 210; }
  return { w, h, auto, margin: mg != null ? +mg : 12, landscape: w > h };
}
async function htmlToPages(html, extraCss, onMsg) {
  let css = PRINT_CSS + (extraCss || ""); const spec = pageSpec(css);
  css = css.replace(/@page[^{]*\{[^}]*\}/g, "").replace(/(^|[{},\s])(html|body)(?=\s*[{,.:#\[\s])/g, "$1.pdoc");
  const PX = 96 / 25.4, cw = Math.round((spec.w - spec.margin * 2) * PX), chFull = Math.round((spec.h - spec.margin * 2) * PX);
  onMsg && onMsg("กำลังเตรียมฟอนต์…"); const fontCss = await embedFontCss();
  const host = document.createElement("div"); host.style.cssText = `all:initial;display:block;position:fixed;left:-20000px;top:0;width:${cw}px;visibility:hidden;pointer-events:none`;
  document.body.appendChild(host);
  try {
    const wrap = document.createElement("div"); wrap.className = "pxroot";
    wrap.innerHTML = `<style>${fontCss}\n${rootVarsCss()}\n.pxroot{background:#fff;width:${cw}px}.pdoc{margin:0;width:${cw}px;overflow:hidden}\n${css}</style><div class="pdoc">${html}</div>`;
    $$("button, .no-print, script", wrap).forEach(x => x.remove());
    host.attachShadow({ mode: "open" }).appendChild(wrap); // แยก CSS ของรายงานไม่ให้กระทบหน้าแอป
    // รูป (โลโก้ ฯลฯ) → data URL เพื่อให้แสดงใน SVG
    await Promise.all($$("img", wrap).map(async im => { const src = im.getAttribute("src") || ""; if (!src || src.startsWith("data:")) return;
      try { const b = await (await fetch(src)).blob(); im.src = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); } catch (e) { im.remove(); } }));
    await Promise.all($$("img", wrap).map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
    try { await document.fonts.ready; } catch (e) {}
    const doc = $(".pdoc", wrap), top0 = doc.getBoundingClientRect().top, total = Math.ceil(doc.scrollHeight);
    const rel = el => { const r = el.getBoundingClientRect(); return { t: r.top - top0, b: r.bottom - top0 }; };
    const cand = new Set([total]), forced = [];
    $$("tr", doc).forEach(tr => { const r = rel(tr); cand.add(Math.round(r.t)); cand.add(Math.round(r.b)); });
    const walk = (el, d) => { for (const ch of el.children) { if (ch.tagName === "STYLE") continue; const cs = getComputedStyle(ch), r = rel(ch);
        if (/always|page/.test(cs.breakAfter + cs.pageBreakAfter)) forced.push(Math.round(r.b)); if (/always|page/.test(cs.breakBefore + cs.pageBreakBefore) && r.t > 1) forced.push(Math.round(r.t));
        cand.add(Math.round(r.t)); cand.add(Math.round(r.b)); if (ch.tagName !== "TABLE" && d < 4 && !/avoid/.test(cs.breakInside + cs.pageBreakInside)) walk(ch, d + 1); } };
    walk(doc, 0);
    // ช่วงที่ห้ามตัด: กล่องที่ตั้ง break-inside: avoid (เช่น สลิปเงินเดือน)
    const avoid = $$("*", doc).filter(el => /avoid/.test(getComputedStyle(el).breakInside + getComputedStyle(el).pageBreakInside) && el.tagName !== "TR").map(rel).filter(r => r.b - r.t < chFull);
    const tables = $$("table", doc).map(t => { const th = t.tHead, r = rel(t); return { t: r.t, b: r.b, head: th ? rel(th) : null }; });
    const cs = [...cand].filter(y => y > 0 && y <= total && !avoid.some(a => y > a.t + 1 && y < a.b - 1)).sort((a, b) => a - b);
    const pages = []; let y = 0, hdr = null, guard = 0;
    if (spec.auto) pages.push({ y: 0, h: total, hdr: null });
    else while (y < total - 2 && guard++ < 400) {
      const avail = chFull - (hdr ? hdr.b - hdr.t : 0), lim = y + avail;
      const f = forced.filter(v => v > y + 2 && v <= lim).sort((a, b) => a - b)[0];
      let cut = f != null ? f : total <= lim ? total : (cs.filter(v => v > y + 20 && v <= lim).pop() || lim);
      pages.push({ y, h: cut - y, hdr });
      const tb = tables.find(t => t.head && cut > t.head.b + 1 && cut < t.b - 2); hdr = tb ? tb.head : null; y = cut;
    }
    // วาด
    const xml = new XMLSerializer().serializeToString(wrap);
    const svgUrl = (vy, vh) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${vh}" viewBox="0 ${vy} ${cw} ${vh}"><foreignObject x="0" y="0" width="${cw}" height="${total + 10}">${xml}</foreignObject></svg>`);
    const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
    const loadImg = async u => { const im = new Image(); im.decoding = "sync"; await new Promise((r, j) => { im.onload = r; im.onerror = () => j(new Error("สร้างรูปรายงานไม่สำเร็จ")); im.src = u; }); try { await im.decode(); } catch (e) {} if (isSafari) await new Promise(r => setTimeout(r, 120)); return im; };
    const area = spec.auto ? (spec.w * PX) * (total + spec.margin * 2 * PX) : (spec.w * PX) * (spec.h * PX), SC = Math.max(1, Math.min(2, Math.sqrt(9e6 / area)));
    const cvs = [];
    for (let k = 0; k < pages.length; k++) { const pg = pages[k]; onMsg && onMsg(`กำลังสร้างหน้า ${k + 1}/${pages.length}…`);
      const W = Math.round(spec.w * PX), H = spec.auto ? Math.round(total + spec.margin * 2 * PX) : Math.round(spec.h * PX), M = spec.margin * PX;
      const cv = document.createElement("canvas"); cv.width = Math.round(W * SC); cv.height = Math.round(H * SC); cv._mmW = spec.w; cv._mmH = H / PX;
      const g = cv.getContext("2d"); g.scale(SC, SC); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
      let oy = M;
      if (pg.hdr) { const hh = pg.hdr.b - pg.hdr.t, hi = await loadImg(svgUrl(pg.hdr.t, hh)); if (isSafari) g.drawImage(hi, M, oy, cw, hh); g.drawImage(hi, M, oy, cw, hh); oy += hh; }
      const im = await loadImg(svgUrl(pg.y, pg.h)); if (isSafari) g.drawImage(im, M, oy, cw, pg.h); g.drawImage(im, M, oy, cw, pg.h);
      if (pages.length > 1) { g.fillStyle = "#8a93a3"; g.font = `11px ${PF_FONT}`; g.textAlign = "right"; g.fillText(`หน้า ${k + 1} / ${pages.length}`, W - M, H - M / 2 + 4); }
      cvs.push(cv); }
    cvs.forEach(cv => cv.getContext("2d").getImageData(0, 0, 1, 1)); // ถ้าเบราว์เซอร์ไม่อนุญาตจะ error ตรงนี้
    return { cvs, spec };
  } finally { host.remove(); }
}
if (navigator.webdriver) window.__htmlToPages = htmlToPages; // ใช้ในชุดทดสอบเท่านั้น
// เปิดหน้าส่งออกไฟล์ให้รายงานที่พิมพ์ได้
async function reportOut(title, html, extraCss) {
  const m = outLoading(title), msg = t => { const x = $("[data-pvmsg]", m.el); if (x) x.textContent = t; };
  try { const { cvs, spec } = await htmlToPages(html, extraCss, msg);
    await fileOutModal(m, title, cvs, { label: spec.auto ? "ใบเสร็จ" : "A4 " + (spec.landscape ? "แนวนอน" : "แนวตั้ง"), web: () => printHTML(title, html, extraCss, true) });
  } catch (e) { const pv = $("[data-pv]", m.el); if (pv) pv.innerHTML = `<div class="err-box">สร้างไฟล์ไม่สำเร็จ: ${esc(e.message || String(e))}<br>ลองใช้ “พิมพ์ / บันทึก PDF” แทน</div>`; }
}
/* v4.0.6 หน้ารายงานที่มีแต่ CSV → เพิ่มปุ่ม "PDF / LINE" อัตโนมัติ: ดึงตารางที่เห็นอยู่มาทำรายงาน */
function tableReportHTML(btn) {
  const scope = btn.closest(".modal") || btn.closest(".card") && btn.closest(".card").parentElement || document.getElementById("app");
  const card = btn.closest(".card"); let tbl = (card && card.querySelector("table")) || scope.querySelector("table.tbl, table");
  if (!tbl) return null;
  const t = tbl.cloneNode(true);
  $$("button, input, select, .no-print, [data-noexp]", t).forEach(x => { if (x.tagName === "INPUT" || x.tagName === "SELECT") { const s = document.createElement("span"); s.textContent = x.tagName === "SELECT" ? (x.selectedOptions[0] || {}).textContent || "" : x.type === "checkbox" ? (x.checked ? "✓" : "") : x.value; x.replaceWith(s); } else x.remove(); });
  $$("svg", t).forEach(x => x.remove());
  // ตัดคอลัมน์ที่ว่างทั้งคอลัมน์ (เช่น คอลัมน์ปุ่ม)
  const rows = [...t.rows], ncol = Math.max(0, ...rows.map(r => r.cells.length));
  for (let k = ncol - 1; k >= 0; k--) if (rows.every(r => !r.cells[k] || r.cells[k].colSpan > 1 && r.cells.length < ncol || !r.cells[k].textContent.trim() && !r.cells[k].querySelector("img"))) rows.forEach(r => { if (r.cells[k] && r.cells.length === ncol) r.deleteCell(k); });
  const kp = scope.querySelector(".kpis, .pay-grid"), kpis = kp ? [...kp.querySelectorAll(".kpi, .mini-kpi")].map(k => { const l = k.querySelector(".lbl, .l"), v = k.querySelector(".val, .v"), sb = k.querySelector(".sub");
    return l && v ? `<div class="rk"><small>${esc(l.textContent.trim())}</small><b>${esc(v.textContent.trim())}</b>${sb ? `<span>${esc(sb.textContent.trim())}</span>` : ""}</div>` : ""; }).join("") : "";
  const mt = btn.closest(".modal"), ttl = mt ? ($(".modal-h h3, .modal-title, h3", mt) || {}).textContent || "" : ($(".page-head h2", document.getElementById("app")) || {}).textContent || document.title;
  const tab = $(".tabs button.on", scope), per = $(".seg button.on, [data-per].on", scope);
  const dates = $$("input[type=date]", scope).map(x => x.value).filter(Boolean);
  const sub = [tab ? tab.textContent.trim() : "", dates.length === 2 ? thDate(dates[0]) + " – " + thDate(dates[1]) : per ? per.textContent.trim() : S.range && S.bid ? thDate(S.range.from) + " – " + thDate(S.range.to) : "", "พิมพ์ " + thDate(today())].filter(Boolean).join(" · ");
  const title = (ttl || "รายงาน").replace(/^[^\wก-๙]+/, "").trim();
  const head = S.binfo && S.bid ? companyHead(esc(title), esc(sub)) : `<div class="head"><div><h1>${esc(title)}</h1><div class="muted">${esc(sub)}</div></div></div>`;
  const wide = ncol > 7;
  return { title, html: head + (kpis ? `<div class="rkpis">${kpis}</div>` : "") + t.outerHTML,
    css: `@page{size:A4${wide ? " landscape" : ""};margin:10mm}table{font-size:${wide ? 10.5 : 11.5}px}td,th{padding:4px 6px}.rkpis{display:flex;gap:8px;margin:0 0 10px;flex-wrap:wrap}.rk{border:1px solid #dde2ea;border-radius:8px;padding:5px 10px;min-width:120px;display:flex;flex-direction:column}.rk small{color:#667;font-size:10.5px}.rk b{font-size:15px}.rk span{font-size:10px;color:#889}.neg{color:#c0262d}.pos{color:#0f8a4a}.chip{font-size:10px;border:1px solid #ccd;border-radius:8px;padding:0 5px}.q-base{color:#778;font-size:10px}.muted{color:#7b8597}.small{font-size:10.5px}a{color:inherit;text-decoration:none}tr.cr-ev td{background:#f6f7f9}` };
}
const SHARE_TRIGGERS = "[data-csv],[data-ucsv],[data-ccsv]", PRINT_SIBS = "[data-print],[data-uprint],[data-cprint],[data-plprint],[data-pshare]";
function injectShareBtns(root) {
  $$(SHARE_TRIGGERS, root).forEach(b => { const par = b.parentElement; if (!par || par.querySelector("[data-pshare]")) return;
    if (par.querySelector(PRINT_SIBS)) return; // มีปุ่มพิมพ์อยู่แล้ว (ปุ่มพิมพ์จะมีทางเลือก PDF / LINE ให้)
    const x = document.createElement("button"); x.className = b.className.replace(/\bprimary\b/, "") || "btn sm"; x.setAttribute("data-pshare", ""); x.type = "button"; x.innerHTML = `${icon("print")} PDF / LINE`;
    x.onclick = () => { const r = tableReportHTML(x); if (!r) return toast("ไม่มีข้อมูลในตาราง", "bad"); reportOut(r.title, r.html, r.css); };
    b.insertAdjacentElement("afterend", x); });
}
// v4.0.12 ตรวจว่าไฟล์หน้าเว็บ (public/app.js) กับ server.js เป็นเวอร์ชันเดียวกัน — ถ้าอัปโหลดไม่ครบ ฟีเจอร์ใหม่จะทำงานไม่ครบ
setTimeout(async () => { try { const r = await (await fetch("/api/public/info", { cache: "no-store" })).json(); const sv = r && r.build;
  if (sv && sv !== APP_BUILD && !document.querySelector(".ver-warn")) { const d = document.createElement("div"); d.className = "ver-warn";
    d.innerHTML = `⚠️ ไฟล์ระบบไม่ตรงกัน: เซิร์ฟเวอร์ ${esc(sv)} · หน้าเว็บ ${esc(APP_BUILD)} — อัปโหลดไฟล์ในโฟลเดอร์ <b>public</b> (app.js, app.css, index.html) และ server.js ให้เป็นชุดเดียวกัน แล้วเปิดหน้าใหม่ <button type="button">×</button>`;
    d.querySelector("button").onclick = () => d.remove(); document.body.appendChild(d); } } catch (e) {} }, 1500);
(() => { let t = 0; const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => injectShareBtns(document.body), 120); });
  const go = () => mo.observe(document.body, { childList: true, subtree: true }); if (document.body) go(); else document.addEventListener("DOMContentLoaded", go); })();
const PAPER_CSS = `@page { size: A4 landscape; margin: 7mm; }
.pdoc { font-family: "IBM Plex Sans Thai","Sarabun","Noto Sans Thai","Thonburi","Leelawadee UI",Loma,sans-serif; color: #111; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pf-head { display: flex; align-items: flex-end; gap: 16px; border-bottom: 2px solid #111; padding-bottom: 5px; }
.pf-t { flex: 1; display: flex; flex-direction: column; } .pf-t b { font-size: 19px; letter-spacing: -.01em; } .pf-t span { font-size: 11.5px; color: #444; }
.pf-m { display: flex; gap: 14px; } .pf-m div { display: flex; flex-direction: column; min-width: 92px; } .pf-m small { font-size: 9.5px; color: #555; } .pf-m b { font-size: 14px; } .pf-m i { display: block; border-bottom: 1px dotted #555; height: 18px; min-width: 120px; }
.pf-hint { font-size: 10px; color: #333; margin: 4px 0 5px; } .pf-cat { font-size: 12px; font-weight: 700; margin: 0 0 4px; padding: 2px 8px; background: #111; color: #fff; display: inline-block; border-radius: 3px; }
.pf-tbl { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 10.5px; }
.pf-tbl th, .pf-tbl td { border: 1px solid #222 !important; padding: 0 2px; height: 6.4mm; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.pf-tbl thead th { background: #eef0f3; font-weight: 600; text-align: center; height: auto; padding: 1px 0; }
.pf-tbl th.c-d { font-size: 10px; } .pf-tbl th.c-w { font-size: 7.5px; font-weight: 400; color: #444; }
.pf-tbl .we { background: #f2f2f2; } .pf-tbl thead .we { background: #dfe3e8; }
.pf-tbl .c-no { width: 6mm; text-align: center; color: #666; font-size: 9px; } .pf-tbl .c-name { width: 44mm; text-align: left; padding-left: 4px; font-weight: 500; } .pf-tbl .c-u { width: 11mm; text-align: center; font-size: 9.5px; color: #333; }
.pf-tbl .c-t { width: 14mm; } .pf-tbl thead .c-t { font-size: 9.5px; }
.pf-tbl .pf-g td { background: #e4e7eb; font-weight: 700; font-size: 10.5px; height: 5mm; padding-left: 4px; }
.pf-tbl tfoot td { font-size: 9px; font-weight: 600; } .pf-tbl .pf-sig td { height: 7mm; border-top: 1.4px solid #111; }
.pf-tbl thead { display: table-header-group; } .pf-tbl tfoot { display: table-footer-group; } .pf-tbl tr { page-break-inside: avoid; break-inside: avoid; }
.pf-break { page-break-after: always; break-after: page; height: 0; }`;
function printPO(p, direct, perSup) {
  const sp = !p.hidePrice, ok = p.lines.filter(l => l.st !== "no"), no = p.lines.filter(l => l.st === "no");
  const stCls = { approved: "ok", done: "ok", rejected: "no", cancelled: "no" }[p.status] || "";
  const mk = (ok, no, su) => companyHead("ใบขอซื้อ / ใบสั่งซื้อ", `Purchase Order<br>เลขที่ <b>${esc(p.poNo)}</b>${su != null ? `<br>ผู้ค้า: <b>${esc(su || "ยังไม่ระบุ")}</b>` : ""}`) +
    `<div class="po-meta"><div><span>สาขา</span><b>${esc(S.binfo.branch.name)}</b></div><div><span>ผู้ขอซื้อ</span><b>${esc(p.createdBy)}</b></div><div><span>วันที่</span><b>${thDate(p.date)}</b></div><div><span>สถานะ</span><b class="po-st ${stCls}">${PO_ST[p.status][0]}</b></div>
      ${p.note ? `<div class="w"><span>หมายเหตุ</span>${esc(p.note)}</div>` : ""}</div>
    <table class="po-t"><thead><tr><th style="width:34px">#</th><th>รายการ</th><th>หมวด</th><th class="num">จำนวน</th>${sp ? `<th class="num">ราคา/หน่วย ≈</th><th class="num">รวม ≈</th>` : ""}<th class="ck">✓</th></tr></thead><tbody>
    ${(() => { const sups = [...new Set(ok.map(l => l.party || ""))].sort((x, y) => (x ? 0 : 1) - (y ? 0 : 1) || x.localeCompare(y, "th")), multi = sups.length > 1 || (sups[0] || "");
      let k = -1; const row = (l) => { k++; return `<tr><td>${k + 1}</td><td><b>${esc(l.name)}</b>${l.note ? `<span class="nt">📝 ${esc(l.note)}</span>` : ""}</td><td class="cat">${esc(l.category || "-")}</td><td class="num q">${fmtQ(l.qty)} <small>${esc(l.unit || "")}</small>${l.baseQty && l.baseUnit && l.baseUnit !== l.unit ? `<span class="nt">= ${fmtQ(l.baseQty)} ${esc(l.baseUnit)}</span>` : ""}</td>${sp ? `<td class="num">${l.price ? fmt(l.price) : "-"}</td><td class="num">${l.price ? fmt(l.qty * l.price) : "-"}</td>` : ""}<td class="ck"><span class="box"></span></td></tr>`; };
      if (!multi) return ok.map(row).join("");
      return sups.map(su => { const ls = ok.filter(l => (l.party || "") === su), st = ls.reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
        return `<tr class="po-sup"><td colspan="${sp ? 7 : 5}">🏪 ${esc(su || "ยังไม่ระบุผู้ค้า")} <small>${ls.length} รายการ${sp && st ? " · ≈ " + fmt(st) : ""}</small></td></tr>` + ls.map(row).join(""); }).join(""); })()}</tbody>
    ${(() => { const t = ok.reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.price) || 0), 0); return sp && t ? `<tfoot><tr><td colspan="5" class="num">รวมประมาณการ</td><td class="num">${fmt(t)}</td><td></td></tr></tfoot>` : ""; })()}</table>
    <div class="po-sum">รวม <b>${ok.length}</b> รายการ</div>
    ${no.length ? `<div class="po-rej"><b>รายการที่ไม่อนุมัติ:</b> ${no.map(l => `${esc(l.name)} ${fmtQ(l.qty)} ${esc(l.unit || "")} (${esc(l.reason || "")})`).join(" · ")}</div>` : ""}
    ${sp ? `<p class="small" style="color:#7b8597;margin:8px 0 0">* ราคาประมาณจากต้นทุนในสต็อก ราคาจริงบันทึกตอนรับของ</p>` : ""}
    <div class="sig"><div>ผู้ขอซื้อ<br><small>${esc(p.createdBy)}</small></div><div>ผู้อนุมัติ<br><small>${p.status !== "pending" && p.status !== "rejected" ? esc(p.approvedBy) : ""}</small></div><div>ผู้รับของ<br><small>&nbsp;</small></div></div>`;

  const go = () => { let html;
    if (perSup) { const sups = [...new Set(ok.map(l => l.party || ""))].sort((x, y) => (x ? 0 : 1) - (y ? 0 : 1) || x.localeCompare(y, "th"));
      html = sups.map((su, k) => `<div class="po-page"${k < sups.length - 1 ? ' style="page-break-after:always;break-after:page"' : ""}>` + mk(ok.filter(l => (l.party || "") === su), [], su) + `</div>`).join(""); }
    else html = mk(ok, no);
    printHTML(p.poNo + (perSup ? " (แยกตามผู้ค้า)" : ""), html, PO_PRINT_CSS); };
  if (direct) return go();
  const m = openModal({ title: "ส่งแล้ว · " + esc(p.poNo), body: `<div style="text-align:center;padding:8px 0"><div style="font-size:40px">✅</div><div class="bold" style="font-size:16px">${p.status === "pending" ? "ส่งขออนุมัติเรียบร้อย" : "สร้างใบสั่งซื้อเรียบร้อย"}</div><div class="muted small">${p.lines.length} รายการ${p.total ? " · ≈ " + baht(p.total) : ""}</div></div>`,
    foot: `<button class="btn" data-close>ปิด</button><button class="btn primary" data-p>${icon("print")} พิมพ์ PO</button>` });
  $("[data-p]", m.el).onclick = () => { m.close(); go(); };
}
// ช่องแนบรูป (เก็บไว้ในหน่วยความจำก่อนส่ง): arr = [{filename, mime, data, url}]
function photoPicker(box, arr, label) {
  const draw = () => { box.innerHTML = `<div class="ph-pick">${arr.map((f, i) => `<div class="ph-t" style="${/^image/.test(f.mime) ? `background-image:url('${f.url}')` : ""}">${/^image/.test(f.mime) ? "" : "PDF"}<button type="button" data-rm="${i}">×</button></div>`).join("")}
    <label class="ph-add">${icon("plus")}<span>${label || "แนบรูป"}</span><input type="file" accept="image/*,application/pdf" multiple hidden></label></div>`;
    $$("[data-rm]", box).forEach(b => { b.onclick = () => { arr.splice(+b.dataset.rm, 1); draw(); }; });
    $("input", box).onchange = async e => { for (const f of Array.from(e.target.files)) { if (arr.length >= 10) { toast("แนบได้สูงสุด 10 รูป", "bad"); break; } try { arr.push(await fileToB64(f, 1800)); } catch (er) { toast(er.message, "bad"); } } draw(); }; };
  draw();
}
const photoBody = arr => arr.map(f => ({ filename: f.filename, mime: f.mime, data: f.data }));
// รูปของใบขอซื้อ (ดู / แนบเพิ่ม / ลบ)
function poPhotosHtml(p) { return `<div class="po-ph" data-poph="${p.id}">${(p.files || []).map(f => `<div class="ph-t" data-shf="${f.id}" title="${esc(f.filename)} · ${esc(f.createdBy)}" style="${/^image/.test(f.mime) ? `background-image:url('${authUrl("/shopping/files/" + f.id)}')` : ""}">${/^image/.test(f.mime) ? "" : "PDF"}${f.kind === "receipt" ? `<i>บิล</i>` : ""}</div>`).join("")}${canEdit("stock") ? `<label class="ph-add sm">${icon("plus")}<span>แนบรูป</span><input type="file" accept="image/*,application/pdf" multiple hidden data-poadd="${p.id}"></label>` : ""}</div>`; }
function bindPoPhotos(root, pos, after) {
  $$("[data-shf]", root).forEach(t => { t.onclick = () => { const p = pos.find(x => (x.files || []).some(f => f.id === t.dataset.shf)); const imgs = p.files.filter(f => /^image/.test(f.mime)), f = p.files.find(x => x.id === t.dataset.shf);
    if (/^image/.test(f.mime)) lightbox(imgs.map(x => ({ url: authUrl("/shopping/files/" + x.id), name: x.filename })), imgs.indexOf(f)); else window.open(authUrl("/shopping/files/" + f.id), "_blank"); }; });
  $$("[data-poadd]", root).forEach(inp => { inp.onchange = async e => { try { for (const f of Array.from(e.target.files)) { const x = await fileToB64(f, 1800); await bapi("POST", "/shopping/files", { poId: inp.dataset.poadd, filename: x.filename, mime: x.mime, data: x.data }); } toast("แนบรูปแล้ว"); after(); } catch (er) { toast(er.message, "bad"); } }; });
}
// v3.5 บันทึกการซื้อหลายรายการจากใบสั่งซื้อที่อนุมัติแล้ว: ใส่จำนวน/หน่วย/ราคาจริง แล้วเลือก
//  (1) บันทึกค่าใช้จ่าย + เข้าสต็อกเลย → เปิดฟอร์มรายจ่ายที่กรอกไว้ให้ (แก้ไข/แนบบิลได้ก่อนบันทึก)
//  (2) ซื้อแล้ว ลงบัญชีทีหลัง → ไปกด “ดึงรายการที่ซื้อ” ในหน้า รายจ่าย เลือกบางรายการได้
async function receiveModal(poId, after) {
  let p, d;
  try { [p, d] = await Promise.all([bapi("GET", "/shopping/po/" + poId).then(x => x.po), bapi("GET", "/shopping")]); await loadStockItems(); } catch (e) { return toast(e.message, "bad"); }
  const rowOf = l => d.items.find(x => x.id === l.shopId) || {};
  const lines = p.lines.filter(l => l.st !== "no" && rowOf(l).status === "open");
  if (!lines.length) return toast("ใบนี้บันทึกการซื้อครบแล้ว", "info");
  const itOf = l => l.itemId && S.stockItems.find(i => i.id === l.itemId);
  const cats = listNames("expense_category"), defCat = cats.find(c => /วัตถุดิบ|อาหาร|ต้นทุน/.test(c)) || cats[0] || "";
  const canExp = canEdit("expense");
  const m = openModal({ title: "บันทึกการซื้อ · " + esc(p.poNo), size: "lg", body: `<div class="muted small" style="margin-bottom:8px">ติ๊กรายการที่ซื้อมาแล้ว ใส่จำนวน หน่วย และราคาที่ซื้อจริง (ราคาว่าง = ใช้ราคาประมาณ)</div>
    <div class="rcv-list">${lines.map((l, i) => { const it = itOf(l);
      return `<div class="rcv-row" data-r="${i}"><label class="rcv-ck"><input type="checkbox" data-ck checked></label><div class="grow"><div class="bold">${esc(l.name)}</div><div class="small muted">ขอ ${fmtQ(l.qty)} ${esc(l.unit)}${it ? " · สต็อก" : " · ไม่ได้ผูกสต็อก"}${l.note ? " · 📝 " + esc(l.note) : ""}</div>
        <div class="rcv-in"><label><span>จำนวน</span><input class="input num" data-q inputmode="decimal" value="${l.qty}"></label>
        <label><span>หน่วย</span>${it && (it.units || []).length ? unitSel(it, l.unit && unitsOf(it).some(u => u.n === l.unit) ? l.unit : it.unit, 'data-u') : `<input class="input" data-u value="${esc(l.unit || (it && it.unit) || "")}" list="units-dl" ${it ? "readonly" : ""}>`}</label>
        <label><span>ราคา/หน่วย</span><input class="input num" data-p inputmode="decimal" placeholder="${l.price ? fmt(l.price) : "0.00"}"></label><div class="rcv-t" data-t></div></div>
        <div data-rpkw><button type="button" class="pk-add" data-rpk>${icon("plus")} หน่วยแพ็ค <span class="muted">(ถุง × กก.)</span></button></div></div></div>`; }).join("")}</div>
    <datalist id="units-dl">${listNames("unit").map(n => opt(n)).join("")}</datalist>
    <div class="cf-total" data-sum></div>
    <div class="field" style="margin-top:10px"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">รูปบิล / ใบเสร็จ / ของที่ซื้อ (ไม่บังคับ) — จะไปแสดงเป็นไฟล์แนบในเอกสารรายจ่าย</span><div data-ph></div>${(p.files || []).length ? `<div class="small muted" style="margin-top:4px">+ รูปจากใบขอซื้อ ${p.files.length} รูป จะแนบให้อัตโนมัติ</div>` : ""}</div>
    <label class="field" style="margin-top:10px"><span>หมวดค่าใช้จ่าย (ใช้ตอนบันทึกรายจ่าย)</span><select class="input" data-cat>${cats.map(c => opt(c, c, c === defCat)).join("")}</select></label>
    <div class="rcv-ask"><b>บันทึกเข้าค่าใช้จ่ายและเข้าสต็อกเลยไหม?</b><div class="small muted">ถ้ายังไม่พร้อม (เช่น ยังไม่ได้บิล) เลือก “ลงบัญชีทีหลัง” แล้วไปกด “ดึงรายการที่ซื้อ” ในหน้า รายจ่าย ได้ เลือกเฉพาะบางรายการก็ได้</div></div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn" data-later>ซื้อแล้ว · ลงบัญชีทีหลัง</button><button class="btn primary" data-rec ${canExp ? "" : "disabled title=\"ไม่มีสิทธิ์บันทึกรายจ่าย\""}>${icon("check")} บันทึกค่าใช้จ่าย + เข้าสต็อก</button>` });
  const el = m.el, photos = []; photoPicker($("[data-ph]", el), photos, "ถ่าย / เลือกรูป");
  const packs = {};
  const val = () => $$("[data-r]", el).map(r => { const l = lines[r.dataset.r], pv = $("[data-p]", r).value.trim(), pk = packs[r.dataset.r];
    if (pk) return { on: $("[data-ck]", r).checked, l, it: itOf(l), qty: packQty(pk), unit: pk.sub, price: pk.price, priceSet: true, pack: pk };
    return { on: $("[data-ck]", r).checked, l, it: itOf(l), qty: num($("[data-q]", r).value), unit: $("[data-u]", r).value.trim(), price: pv === "" ? (l.price || 0) : num(pv), priceSet: pv !== "" }; });
  $$("[data-r]", el).forEach(r => { const k = r.dataset.r, l = lines[k], it = itOf(l);
    const paint = () => { const pk = packs[k], q = $("[data-q]", r), u = $("[data-u]", r), pr = $("[data-p]", r);
      [q, u, pr].forEach(x => { if (pk) { x.dataset.dv = ""; x.tabIndex = -1; if (x.tagName === "SELECT") x.disabled = true; else x.readOnly = true; } else { delete x.dataset.dv; x.tabIndex = 0; if (x.tagName === "SELECT") x.disabled = false; else x.readOnly = x.hasAttribute("data-ro0"); } });
      if (u.tagName === "SELECT") u.hidden = !!pk;
      if (pk) { q.value = packQty(pk); if (u.tagName !== "SELECT") u.value = pk.sub; pr.value = pk.price; }
      $("[data-rpkw]", r).innerHTML = pk ? `<div class="pk-chip" data-rpk>📦 ${packTxt(pk)} <span class="pk-ed">แก้</span></div>` : `<button type="button" class="pk-add" data-rpk>${icon("plus")} หน่วยแพ็ค <span class="muted">(ถุง × กก.)</span></button>`;
      $("[data-rpk]", r).onclick = async () => { const x = await packModal(packs[k], it, l.name); if (!x) return; if (x === "remove") delete packs[k]; else packs[k] = x; paint(); upd(); }; };
    const u0 = $("[data-u]", r); if (u0.readOnly) u0.setAttribute("data-ro0", "");
    paint(); });
  const upd = () => { let tot = 0, n = 0; val().forEach((x, i) => { const r = $$("[data-r]", el)[i]; r.classList.toggle("off", !x.on); $("[data-t]", r).textContent = x.on && x.qty > 0 ? "= " + baht(x.qty * x.price) : ""; if (x.on) { n++; tot += x.qty * x.price; } });
    $("[data-sum]", el).innerHTML = `เลือก <b>${n}</b> รายการ · รวม <b>${baht(tot)}</b>`; };
  $$("input,select", el).forEach(x => { x.addEventListener("input", upd); x.addEventListener("change", upd); }); upd();
  const picked = () => { const xs = val().filter(x => x.on); if (!xs.length) throw new Error("ยังไม่ได้เลือกรายการ"); const bad = xs.find(x => !(x.qty > 0)); if (bad) throw new Error("กรุณาใส่จำนวนที่ซื้อ: " + bad.l.name); return xs; };
  const lt = $("[data-later]", el); lt.onclick = () => withBtn(lt, async () => { const xs = picked();
    await bapi("POST", "/shopping/receive", { lines: xs.map(x => ({ shopId: x.l.shopId, qty: x.qty, unit: x.unit, price: x.priceSet ? x.price : (x.l.price || ""), pack: x.pack })), photos: photoBody(photos) });
    m.close(); toast("บันทึกซื้อแล้ว " + xs.length + " รายการ · ไปลงบัญชีได้ที่ รายจ่าย → ดึงรายการที่ซื้อ"); after && after(); }).catch(() => {});
  const rc = $("[data-rec]", el); rc.onclick = () => { try { const xs = picked(), cat = $("[data-cat]", el).value; if (!cat) throw new Error("กรุณาเลือกหมวดค่าใช้จ่าย (เพิ่มได้ที่ ตั้งค่าหมวด)");
      m.close(); openDoc("expense", null, () => { S.stockItems = null; after && after(); }, { shop: { files: photos.slice(), description: "ซื้อของตาม " + p.poNo, note: p.note || "", items: xs.map(x => ({ name: x.l.name, category: cat, qty: x.qty, unit: x.unit, price: x.price, stockItemId: x.it ? x.it.id : "", shopId: x.l.shopId, pack: x.pack })) } });
    } catch (e) { toast(e.message, "bad"); } };
}
// เลือกรายการ "ซื้อแล้ว รอลงบัญชี" มาใส่ในเอกสารรายจ่าย (เลือกบางรายการได้)
async function pickUnrecorded(have) {
  const r = await bapi("GET", "/shopping/unrecorded"); const list = r.items.filter(x => !have.includes(x.shopId));
  if (!list.length) { toast("ไม่มีรายการที่ซื้อแล้วรอลงบัญชี", "info"); return null; }
  return new Promise(res => {
    const m = openModal({ title: "ดึงรายการที่ซื้อแล้ว (รอลงบัญชี)", size: "lg", body: `<div class="muted small" style="margin-bottom:8px">ติ๊กเฉพาะรายการที่อยู่ในบิล/ใบเสร็จนี้ — ที่ไม่ได้เลือกจะรอดึงครั้งต่อไป</div>
      <div class="rcv-list">${list.map((x, i) => `<label class="rcv-row" style="cursor:pointer"><span class="rcv-ck"><input type="checkbox" data-u="${i}"></span><div class="grow"><div class="bold">${esc(x.name)} <span class="muted small">${x.itemId ? "· สต็อก" : ""}</span></div>
        <div class="small muted">${x.pack ? "📦 " + packTxt(x.pack) + " = " + baht(x.qty * x.price) : fmtQ(x.qty) + " " + esc(x.unit) + (x.price != null ? " @ " + fmt(x.price) + " = " + baht(x.qty * x.price) : "")}${x.poNo ? " · " + esc(x.poNo) : ""} · ซื้อโดย ${esc(x.boughtBy)} ${x.boughtAt ? thDateTime(x.boughtAt) : ""}</div></div></label>`).join("")}</div>
      <div style="margin-top:8px"><button class="btn sm ghost" data-all>เลือกทั้งหมด</button></div>`,
      foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>ใส่ในเอกสาร</button>` });
    let done = false; const oc = m.close; m.close = () => { if (!done) { done = true; res(null); } oc(); }; $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
    $("[data-all]", m.el).onclick = () => $$("[data-u]", m.el).forEach(x => { x.checked = true; });
    $("[data-ok]", m.el).onclick = () => { const xs = $$("[data-u]", m.el).filter(x => x.checked).map(x => list[x.dataset.u]); if (!xs.length) return toast("ยังไม่ได้เลือกรายการ", "bad"); done = true; res(xs); oc(); };
  });
}
function shopBuyModal(x, it, after) {
  const isStock = !!it;
  const defU = isStock ? (x.unit && unitsOf(it).some(u => u.n === x.unit) ? x.unit : it.unit) : (x.unit || "");
  const m = openModal({ title: "ซื้อแล้ว · " + esc(x.name), body: `
    ${isStock ? `<div class="muted small" style="margin-bottom:10px">คงเหลือในสต็อก ${qtyTxt(it, it.qty)}${unitsHint(it) ? " · " + esc(unitsHint(it)) : ""}${it.avgCost ? " · ทุน/หน่วย " + fmt(it.avgCost) + " / " + esc(it.unit) : ""}</div>` : `<div class="muted small" style="margin-bottom:10px">ของนี้ไม่ได้อยู่ในสต็อก — จะติ๊กว่าซื้อแล้วอย่างเดียว (จำนวน/ราคาไม่บังคับ)</div>`}
    <div class="grid g2"><div class="field"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">จำนวนที่ซื้อ ${isStock ? "<em>*</em>" : ""}</span><div class="row" style="gap:6px"><input class="input num grow" name="qty" inputmode="decimal" value="${x.qty || ""}" placeholder="0">${isStock ? unitSel(it, defU, 'name="unit" style="width:auto"') : `<input class="input" name="unit" style="width:90px" value="${esc(defU)}" placeholder="หน่วย">`}</div></div>
      <label class="field"><span>ราคาต่อ <span data-pu>${esc(defU || "หน่วย")}</span> (บาท)</span><input class="input num" name="price" inputmode="decimal" placeholder="${isStock ? fmt(it.avgCost * ufOf(it, defU)) : "0.00"}"></label></div>
    <div class="info-box" style="margin-top:10px" data-sum></div>
    <div class="grid g2" style="margin-top:10px"><label class="field"><span>วันที่ซื้อ</span><input type="date" class="input" name="date" value="${today()}"></label><label class="field"><span>หมายเหตุ</span><input class="input" name="note" placeholder="เช่น ซื้อที่แม็คโคร"></label></div>
    ${isStock && !approver("stock") ? `<div class="field-hint" style="margin-top:8px">การรับเข้าสต็อกจะรอผู้จัดการอนุมัติ</div>` : ""}`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} ซื้อแล้ว${isStock ? " · รับเข้าสต็อก" : ""}</button>` });
  const el = m.el, f = () => isStock ? ufOf(it, $("[name=unit]", el).value) : 1;
  const sum = () => { const q = num($("[name=qty]", el).value), pv = $("[name=price]", el).value, pr = pv === "" ? (isStock ? it.avgCost * f() : 0) : num(pv), u = $("[name=unit]", el).value;
    $("[data-pu]", el).textContent = u || "หน่วย"; if (isStock) $("[name=price]", el).placeholder = fmt(it.avgCost * f());
    $("[data-sum]", el).innerHTML = q > 0 ? `${fmtQ(q)} ${esc(u)}${isStock && f() !== 1 ? ` = <b>${fmtQ(q * f())} ${esc(it.unit)}</b>` : ""}${pr ? ` · รวม <b>${baht(q * pr)}</b>` : ""}${isStock && pr ? ` · ต้นทุน ${fmt(pr / f())} / ${esc(it.unit)}` : ""}` : "ใส่จำนวนที่ซื้อ"; };
  ["qty", "price"].forEach(n => { $(`[name=${n}]`, el).oninput = sum; }); $("[name=unit]", el).onchange = sum; $("[name=unit]", el).oninput = sum; sum();
  const ok = $("[data-ok]", el); ok.onclick = () => withBtn(ok, async () => {
    const q = $("[name=qty]", el).value, pv = $("[name=price]", el).value;
    if (isStock && !(num(q) > 0)) throw new Error("กรุณาใส่จำนวนที่ซื้อ");
    const body = { qty: q === "" ? "" : num(q), unit: $("[name=unit]", el).value, price: pv === "" ? (isStock ? r2(it.avgCost * f()) : "") : num(pv), date: $("[name=date]", el).value, note: $("[name=note]", el).value };
    if (x.kind === "auto") body.itemId = x.itemId; else body.id = x.id;
    const r = await bapi("POST", "/shopping/buy", body);
    m.close(); toast(r.stocked ? (r.pending ? "ติ๊กซื้อแล้ว · รับเข้าสต็อกรออนุมัติ" : "ติ๊กซื้อแล้ว · รับเข้าสต็อกแล้ว") : "ติ๊กซื้อแล้ว"); after();
  }).catch(() => {});
}
function shopAddModal(items, rows, after) {
  const act = items.filter(i => i.active), inList = new Set(rows.map(r => r.itemId).filter(Boolean));
  let pick = null;
  const m = openModal({ title: "เพิ่มรายการที่จะซื้อ", size: "lg", body: `
    <div class="search" style="max-width:none;margin-bottom:8px">${icon("search", "")}<input class="input" data-aq placeholder="ค้นหาสินค้าในสต็อก หรือพิมพ์ชื่อของที่จะซื้อ"></div>
    <div class="sp-list" data-alist style="max-height:34vh"></div>
    <div class="sh-form" data-aform></div>`,
    foot: `<button class="btn" data-close>ปิด</button><button class="btn primary" data-ok>${icon("plus")} เพิ่มลงลิสต์</button>` });
  const el = m.el;
  const drawForm = () => { const q = $("[data-aq]", el).value.trim();
    $("[data-aform]", el).innerHTML = pick ? `<div class="section-t" style="margin-top:12px">${esc(pick.name)}</div><div class="grid g2"><div class="field"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">จำนวนที่ต้องการ (ไม่บังคับ)</span><div class="row" style="gap:6px"><input class="input num grow" name="qty" inputmode="decimal" placeholder="เช่น 2">${unitSel(pick, pick.unit, 'name="unit" style="width:auto"')}</div></div><label class="field"><span>หมายเหตุ</span><input class="input" name="note" placeholder="เช่น ยี่ห้อมิตรผล"></label></div>`
      : `<div class="section-t" style="margin-top:12px">หรือ เพิ่มของที่ไม่ได้อยู่ในสต็อก</div><div class="grid g2"><label class="field"><span>ชื่อ <em>*</em></span><input class="input" name="name" value="${esc(q)}" placeholder="เช่น ถุงขยะ น้ำยาล้างจาน"></label>
        <div class="field"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">จำนวน / หน่วย</span><div class="row" style="gap:6px"><input class="input num grow" name="qty" inputmode="decimal" placeholder="จำนวน"><input class="input" name="unit" style="width:90px" placeholder="หน่วย" list="unit-dl4"><datalist id="unit-dl4">${listNames("unit").map(n => opt(n)).join("")}</datalist></div></div></div>
        <div class="field"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">หมวด</span>${catPicker("")}</div>`;
    if (!pick) bindCatPicker(el); };
  const drawList = () => { const q = $("[data-aq]", el).value.trim().toLowerCase();
    const list = act.filter(i => !q || (i.name + " " + i.sku + " " + i.category).toLowerCase().includes(q)).slice(0, 60);
    $("[data-alist]", el).innerHTML = list.length ? list.map(i => `<button type="button" class="sp-item ${pick && pick.id === i.id ? "on" : ""}" data-ai="${i.id}" ${inList.has(i.id) ? "disabled" : ""}>${i.photoV ? `<span class="sp-ph" style="background-image:url('${stockPhoto(i)}')"></span>` : `<span class="sp-ph">${icon("stock", "")}</span>`}<span class="sp-t"><b>${esc(i.name)}</b><span class="muted small">${esc(i.category || NOCAT)} · เหลือ ${qtyTxt(i, i.qty)}${i.low ? " · ใกล้หมด" : ""}</span></span><span class="sp-go">${inList.has(i.id) ? "อยู่ในลิสต์แล้ว" : pick && pick.id === i.id ? "✓" : "เลือก"}</span></button>`).join("")
      : `<div class="muted small" style="padding:6px 2px">ไม่พบในสต็อก — เพิ่มเป็นของนอกสต็อกด้านล่างได้</div>`;
    $$("[data-ai]", el).forEach(b => { b.onclick = () => { pick = pick && pick.id === b.dataset.ai ? null : act.find(i => i.id === b.dataset.ai); drawList(); drawForm(); }; }); };
  $("[data-aq]", el).oninput = debounce(() => { pick = null; drawList(); drawForm(); }, 150);
  drawList(); drawForm();
  const ok = $("[data-ok]", el); ok.onclick = () => withBtn(ok, async () => {
    const f = formData($("[data-aform]", el));
    if (pick) await bapi("POST", "/shopping", { itemId: pick.id, qty: f.qty, unit: f.unit, note: f.note });
    else { if (!String(f.name || "").trim()) throw new Error("เลือกสินค้าจากรายการ หรือพิมพ์ชื่อของที่จะซื้อ"); await bapi("POST", "/shopping", { name: f.name.trim(), qty: f.qty, unit: f.unit, category: f.category }); }
    toast("เพิ่มลงลิสต์แล้ว"); if (pick) inList.add(pick.id); pick = null; $("[data-aq]", el).value = ""; drawList(); drawForm(); m._added = true;
  }).catch(() => {});
  const oc = m.close; m.close = () => { oc(); if (m._added) after(); }; $$("[data-close],[data-x]", el).forEach(b => { b.onclick = () => m.close(); });
}
// v3.9.8 เปลี่ยนการโยกเดิมเป็นแบบคิดเงิน (มูลค่าเริ่มต้น = ต้นทุน FIFO ที่ตัดออก · แก้ได้)
async function xferChargeModal(xid, after) {
  let x; try { x = await bapi("GET", "/stock/transfer/" + xid); } catch (e) { return toast(e.message, "bad"); }
  if (x.charged) return toast("การโอนนี้คิดเงินไปแล้ว");
  const amt = x.lines.map(l => l.fifo);
  const m = openModal({ title: "💰 คิดเงินการโยกสต็อก", body: `<div class="info-box" style="margin-bottom:12px">โยกวันที่ <b>${thDate(x.date)}</b> · ระบบจะสร้าง <b>รายจ่าย</b> (ค้างจ่าย) ให้สาขาที่รับ และ <b>รายรับ</b> (ค้างรับ) ให้สาขาที่โอน ลงวันที่เดียวกับวันโยก${x.lines.some(l => l.inStatus === "pending") ? " · รายการที่สาขาปลายทางยังไม่อนุมัติ จะถูกรับเข้าสต็อกทันที" : ""}</div>
    <div class="q-confirm">${x.lines.map((l, k) => `<div class="cf-row"><div class="grow"><div class="bold">${esc(l.name)}</div><div class="small muted">${l.inUnit ? fmtQ(l.inQty) + " " + esc(l.inUnit) + " = " : ""}${fmtQ(l.qty)} ${esc(l.unit)} · ต้นทุน FIFO ${baht(l.fifo)}</div></div>
      <div class="xf-amt"><label><span>มูลค่าที่คิด (บาท)</span><input class="input num" inputmode="decimal" data-xa="${k}" value="${l.fifo}"></label></div></div>`).join("")}</div>
    <div class="cf-total" data-tot></div>`, foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} สร้างเอกสาร</button>` });
  const tot = () => { $("[data-tot]", m.el).innerHTML = `รวม <b>${baht(amt.reduce((a, v) => a + num(v, 0), 0))}</b>`; };
  $$("[data-xa]", m.el).forEach(i => { i.oninput = () => { amt[Number(i.dataset.xa)] = i.value; tot(); }; }); tot();
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const r = await bapi("POST", "/stock/transfer/" + xid + "/charge", { amounts: amt.map(v => num(v, NaN)) });
    S.stockItems = null; m.close(); toast("สร้างเอกสารแล้ว " + r.docs.join(", ") + " · " + baht(r.total)); after && after(); }).catch(() => {});
}
function editMoveModal(mv, after) {
  const isCount = mv.kind === "count", isIn = mv.kind === "in", boss = approver("stock");
  const si = (S.stockItems || []).find(x => x.id === mv.itemId) || { unit: mv.unit, units: [] };
  const q0 = mv.inUnit ? mv.inQty : (isCount ? mv.counted : Math.abs(mv.qty));
  const fOf = u => (u && u !== si.unit ? ufOf(si, u) : 1) || 1;
  let curU = mv.inUnit || mv.unit;
  const baseCost = mv.costFixed != null ? mv.costFixed : mv.unitCost; // ต่อหน่วยหลัก
  const r2c = v => Math.round(v * 10000) / 10000;
  const m = openModal({ title: "แก้ไข" + MOVE[mv.kind].th + " · " + esc(mv.itemName), body: `<div class="muted small" style="margin-bottom:10px">บันทึกโดย ${esc(mv.createdBy)} · ${thDate(mv.date)} ${hm(mv.createdAt)}</div>
    <div class="grid g2"><div class="field"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">${isCount ? "ยอดที่นับได้" : "จำนวน"}</span><div class="row" style="gap:6px"><input class="input num grow" name="qty" inputmode="decimal" value="${q0}">${unitSel(si, curU, 'data-eu style="width:auto"')}</div></div>
    ${boss ? `<label class="field"><span>วันที่</span><input class="input" type="date" name="date" value="${esc(mv.date)}"></label>` : ""}
    ${boss ? (isIn ? `<label class="field"><span>ราคาต่อ <b data-pu>${esc(curU)}</b> (บาท)</span><input class="input num" name="price" inputmode="decimal" value="${r2c(mv.unitCost * fOf(curU))}"></label>`
      : `<div class="field"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">ต้นทุนต่อ <b data-pu>${esc(curU)}</b></span>
        <div class="row" style="gap:8px"><input class="input num grow" name="price" inputmode="decimal" value="${r2c(baseCost * fOf(curU))}" ${mv.costFixed != null ? "" : "disabled"}><label class="check" style="white-space:nowrap"><input type="checkbox" data-fix ${mv.costFixed != null ? "checked" : ""}> กำหนดเอง</label></div>
        <div class="field-hint" data-fifo>${mv.costFixed != null ? "ใช้ราคาที่กำหนดเอง" : "คิดอัตโนมัติแบบ FIFO (ล็อตเก่าสุดก่อน)"}</div></div>`) : ""}
    <label class="field"><span>หมายเหตุ</span><input class="input" name="note" value="${esc(mv.note)}"></label></div>
    ${boss ? `<div class="mv-tot" data-tot></div>` : ""}
    <div class="field-hint" style="margin-top:8px">การแก้ไขจะถูกบันทึกไว้ใน Log (ค่าเดิม → ใหม่) · ระบบคำนวณยอดคงเหลือและต้นทุนใหม่ให้อัตโนมัติ</div>`,
    foot: `<div class="left"><button class="btn danger" data-del>${icon("trash")} ลบรายการนี้</button></div><button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} บันทึก</button>` });
  const pIn = $("[name=price]", m.el), fix = $("[data-fix]", m.el), qIn = $("[name=qty]", m.el), eu = $("[data-eu]", m.el);
  const tot = () => { const t = $("[data-tot]", m.el); if (!t || !pIn) return; const v = num(qIn.value, 0) * num(pIn.value, 0);
    t.innerHTML = `${isIn ? "มูลค่ารับเข้า" : "มูลค่า" + MOVE[mv.kind].th}: <b>${baht(v)}</b>${!isIn && !(fix && fix.checked) ? ` <span class="muted small">(ประมาณ — ระบบคิด FIFO ใหม่ตอนบันทึก)</span>` : ""}`; };
  if (isCount && $("[data-tot]", m.el)) $("[data-tot]", m.el).hidden = true;
  if (eu) eu.onchange = () => { const nu = eu.value; if (pIn) pIn.value = r2c(num(pIn.value, 0) / fOf(curU) * fOf(nu)); curU = nu; $$("[data-pu]", m.el).forEach(x => { x.textContent = nu; }); tot(); };
  if (fix) fix.onchange = () => { pIn.disabled = !fix.checked; $("[data-fifo]", m.el).textContent = fix.checked ? "ใช้ราคาที่กำหนดเอง (ยังตัดล็อตตามจำนวน)" : "คิดอัตโนมัติแบบ FIFO (ล็อตเก่าสุดก่อน)"; if (!fix.checked) pIn.value = r2c(mv.unitCost * fOf(curU)); tot(); };
  [qIn, pIn].forEach(x => { if (x) x.oninput = tot; }); tot();
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => {
    const body = { qty: num(qIn.value, NaN), unit: eu ? eu.value : undefined, note: $("[name=note]", m.el).value };
    if (boss) { body.date = $("[name=date]", m.el).value; if (isIn) body.price = num(pIn.value, NaN); else if (fix) { body.fixCost = fix.checked; if (fix.checked) body.price = num(pIn.value, NaN); } }
    await bapi("PUT", "/stock/moves/" + mv.id, body); S.stockItems = null; m.close(); toast("แก้ไขแล้ว"); after(); }).catch(() => {});
  $("[data-del]", m.el).onclick = async () => { if (!await confirmBox("ลบ" + MOVE[mv.kind].th + " " + mv.itemName + " " + fmtQ(Math.abs(mv.qty)) + " " + mv.unit + "?" + (mv.status === "approved" ? "\nยอดคงเหลือจะถูกคืนกลับ" : ""), { danger: true, okText: "ลบ" })) return;
    try { await bapi("DELETE", "/stock/moves/" + mv.id); S.stockItems = null; m.close(); toast("ลบแล้ว"); after(); } catch (e) { toast(e.message, "bad"); } };
}
// จัดการหมวดสต็อกจากหน้าสต็อก: เพิ่ม / เปลี่ยนชื่อ / เรียงลำดับ / ลบ (ย้ายสินค้าไปหมวดอื่น)
async function stockCatManager(items, after) {
  let changed = false;
  const m = openModal({ title: "จัดการหมวดสต็อก", body: `<div data-cl></div><div class="row" style="margin-top:12px"><input class="input grow" placeholder="ชื่อหมวดใหม่ เช่น ผักสด" data-newcat><button class="btn primary" data-addcat>${icon("plus")} เพิ่มหมวด</button></div>
    <div class="field-hint" style="margin-top:8px">เปลี่ยนชื่อหมวด → สินค้าในหมวดเปลี่ยนตามให้อัตโนมัติ · ลบหมวด → เลือกย้ายสินค้าไปหมวดอื่น</div>`, foot: `<button class="btn primary" data-close>เสร็จ</button>` });
  const oc = m.close; m.close = () => { oc(); if (changed) after(); }; $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
  const reload = async () => { S.lists = (await bapi("GET", "/lists")).lists; changed = true; draw(); };
  const draw = () => { const L = S.lists.stock_category; const cnt = n => items.filter(i => i.category === n).length;
    $("[data-cl]", m.el).innerHTML = L.length ? L.map((x, idx) => `<div class="cm-row"><div class="cm-ord"><button class="btn ghost sm icon" data-up="${idx}" ${idx ? "" : "disabled"}>${icon("up")}</button><button class="btn ghost sm icon" data-dn="${idx}" ${idx < L.length - 1 ? "" : "disabled"} style="transform:rotate(180deg)">${icon("up")}</button></div>
      <input class="input" value="${esc(x.name)}" data-ren="${x.id}"><span class="chip plain">${cnt(x.name)} รายการ</span><button class="btn ghost sm icon" data-delc="${x.id}" title="ลบหมวด">${icon("trash")}</button></div>`).join("") : emptyBox("ยังไม่มีหมวด", "stock");
    $$("[data-ren]", m.el).forEach(inp => { inp.onchange = async () => { const x = L.find(y => y.id === inp.dataset.ren); const v = inp.value.trim(); if (!v || v === x.name) { inp.value = x.name; return; }
      try { await bapi("PUT", "/lists/" + x.id, { name: v }); toast("เปลี่ยนชื่อหมวดแล้ว"); items.forEach(i => { if (i.category === x.name) i.category = v; }); await reload(); } catch (e) { toast(e.message, "bad"); inp.value = x.name; } }; });
    const move = async (i, d) => { const ids = L.map(x => x.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; await bapi("PUT", "/lists/" + ids[0], { order: ids }); await reload(); };
    $$("[data-up]", m.el).forEach(b => { b.onclick = () => move(+b.dataset.up, -1); }); $$("[data-dn]", m.el).forEach(b => { b.onclick = () => move(+b.dataset.dn, 1); });
    $$("[data-delc]", m.el).forEach(b => { b.onclick = async () => { const x = L.find(y => y.id === b.dataset.delc); const n = cnt(x.name);
      let to = "";
      if (n) { to = await new Promise(res => { const d = openModal({ title: "ลบหมวด " + esc(x.name), body: `<p>หมวดนี้มีสินค้า ${n} รายการ ย้ายไปหมวดไหน?</p><select class="input" data-to>${opt("", NOCAT)}${L.filter(y => y.id !== x.id).map(y => opt(y.name, y.name)).join("")}</select>`, foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn danger solid" data-ok>ลบหมวดและย้ายสินค้า</button>` });
        const dc = d.close; let done = false; d.close = () => { dc(); if (!done) res(null); }; $$("[data-close],[data-x]", d.el).forEach(bb => { bb.onclick = () => d.close(); });
        $("[data-ok]", d.el).onclick = () => { done = true; const v = $("[data-to]", d.el).value; dc(); res(v); }; }); if (to === null) return; }
      else if (!await confirmBox("ลบหมวด " + x.name + "?", { danger: true, okText: "ลบ" })) return;
      try { await bapi("DELETE", "/lists/" + x.id + "?moveTo=" + encodeURIComponent(to)); items.forEach(i => { if (i.category === x.name) i.category = to; }); toast("ลบหมวดแล้ว"); await reload(); } catch (e) { toast(e.message, "bad"); } }; });
  };
  draw();
  const add = async () => { const inp = $("[data-newcat]", m.el); const v = inp.value.trim(); if (!v) return; try { await bapi("POST", "/lists", { kind: "stock_category", name: v }); inp.value = ""; toast("เพิ่มหมวดแล้ว"); await reload(); } catch (e) { toast(e.message, "bad"); } };
  $("[data-addcat]", m.el).onclick = add; $("[data-newcat]", m.el).onkeydown = e => { if (e.key === "Enter") add(); };
}
// ตัวเลือกหมวดแบบแตะ + พิมพ์หมวดใหม่ได้ในช่องเดียว
function catPicker(cur) {
  const cats = listNames("stock_category");
  return `<div class="cat-pick" data-catpick><input type="hidden" name="category" value="${esc(cur || "")}">${cats.map(n => `<button type="button" data-cv="${esc(n)}" class="${n === cur ? "on" : ""}">${esc(n)}</button>`).join("")}
    ${cur && !cats.includes(cur) ? `<button type="button" data-cv="${esc(cur)}" class="on">${esc(cur)}</button>` : ""}<input class="input sm" data-catnew placeholder="+ พิมพ์หมวดใหม่" style="width:150px"></div>`;
}
function bindCatPicker(root) {
  const box = $("[data-catpick]", root); if (!box) return;
  const hid = $("[name=category]", box), nw = $("[data-catnew]", box);
  $$("[data-cv]", box).forEach(b => { b.onclick = () => { const on = !b.classList.contains("on"); $$("[data-cv]", box).forEach(x => x.classList.remove("on")); if (on) b.classList.add("on"); hid.value = on ? b.dataset.cv : ""; nw.value = ""; }; });
  nw.oninput = () => { if (nw.value.trim()) { $$("[data-cv]", box).forEach(x => x.classList.remove("on")); hid.value = nw.value.trim(); } };
}

const MSTATUS = { pending: ["รออนุมัติ", "warn"], approved: ["อนุมัติแล้ว", "good"], rejected: ["ไม่อนุมัติ", "bad"], await: ["รอรับสินค้า", "warn"] };
BRANCH_PAGES.stock = { title: () => "สต็อกสินค้า", state: { tab: "quick", q: "", cat: "", low: false, kind: "", mstatus: "", qcat: "", qq: "", cart: {} }, async render(c) {
  const st = this.state, self = this;
  const ed = canEdit("stock"), boss = approver("stock");
  if (!boss && (st.tab === "items" || st.tab === "moves" || st.tab === "cnt")) st.tab = "quick";
  c.innerHTML = `<div class="page-head stock-head"><div class="grow"><h2>สต็อกสินค้า / วัตถุดิบ</h2><div class="muted small hide-m">ต้นทุนคิดแบบ FIFO (เข้าก่อน-ออกก่อน) · ซื้อผ่านเอกสารรายจ่ายที่ “ผูกสต็อก” จะรับเข้าสต็อกให้อัตโนมัติ</div></div><button class="btn sm" data-paperform>${icon("print")} ฟอร์มกระดาษ</button></div>
    <div class="tabs"><button data-tab="quick" class="${st.tab === "quick" ? "on" : ""}">${ed ? (boss ? "เบิก / รับเข้า" : "เบิกของ") : "สินค้า"}</button><button data-tab="shop" class="${st.tab === "shop" ? "on" : ""}">${icon("check", "").replace("<svg", '<svg style="width:14px;height:14px;vertical-align:-2px"')} รายการที่จะซื้อ</button><button data-tab="usage" class="${st.tab === "usage" ? "on" : ""}">สรุปเบิกรายวัน</button>${boss ? `<button data-tab="items" class="${st.tab === "items" ? "on" : ""}">ตารางคงเหลือ</button><button data-tab="moves" class="${st.tab === "moves" ? "on" : ""}">ประวัติความเคลื่อนไหว</button><button data-tab="cnt" class="${st.tab === "cnt" ? "on" : ""}">ผลตรวจนับ</button>` : ""}</div><div data-recvban></div><div data-body></div>`;
  $$("[data-tab]", c).forEach(b => { b.onclick = () => { st.tab = b.dataset.tab; self.render(c); }; }); { const pfb = $("[data-paperform]", c); if (pfb) pfb.onclick = () => paperFormModal(); }
  if (approver("stock")) { const rb = $("[data-recvban]", c); bapi("GET", "/stock/awaiting").then(r => { const n = r.groups.reduce((a, g) => a + g.lines.length, 0);
      if (n) rb.innerHTML = `<a class="recv-banner recv-link" href="#/b/${S.bid}/approvals"><div class="grow"><b>📦 รอรับสินค้า ${n} รายการ</b><div class="small muted">ยืนยันรับได้ที่หน้า “รออนุมัติ”</div></div><span class="btn sm">ไปที่รออนุมัติ →</span></a>`; }).catch(() => {}); }
  else stockAwaitBanner($("[data-recvban]", c), () => self.render(c));
  if (st.tab === "quick") return stockQuick(c, st, self);
  if (st.tab === "shop") return stockShop(c, st, self);
  if (st.tab === "usage") return stockUsage(c, st, self);
  if (st.tab === "cnt") return stockCountReport(c, st, self);
  const items = await loadStockItems(true);
  const body = $("[data-body]", c);
  body.insertAdjacentHTML("beforebegin", stockActions()); bindStockActions(c, () => self.render(c));
  if (st.tab === "items") {
    const cats = [...new Set(items.map(i => i.category).filter(Boolean))];
    body.innerHTML = `<div class="pay-grid" style="margin-bottom:14px"><div class="mini-kpi"><div class="l">จำนวนสินค้า</div><div class="v">${items.filter(i => i.active).length} รายการ</div></div><div class="mini-kpi"><div class="l">มูลค่าสต็อกคงเหลือ</div><div class="v">${baht(items.reduce((a, i) => a + (i.active ? i.value : 0), 0))}</div></div>
      <div class="mini-kpi"><div class="l">ใกล้หมด / หมด</div><div class="v" style="color:${items.some(i => i.low && i.active) ? "var(--bad)" : "inherit"}">${items.filter(i => i.low && i.active).length} รายการ</div></div><div class="mini-kpi"><div class="l">ปิดใช้งาน</div><div class="v">${items.filter(i => !i.active).length} รายการ</div></div></div>
      <div class="card"><div class="toolbar"><div class="search">${icon("search")}<input class="input" placeholder="ค้นหาสินค้า / รหัส" value="${esc(st.q)}" data-q></div>
        <select class="input" style="width:200px" data-cat><option value="">ทุกหมวด</option>${cats.map(n => opt(n, n, n === st.cat)).join("")}</select><label class="check"><input type="checkbox" data-low ${st.low ? "checked" : ""}> เฉพาะใกล้หมด</label><div class="grow"></div><button class="btn sm" data-csv>${icon("download")} CSV</button></div><div class="tbl-wrap" data-tbl></div></div>`;
    const draw = () => {
      const q = st.q.toLowerCase(); const rows = items.filter(i => (!q || (i.name + " " + i.sku).toLowerCase().includes(q)) && (!st.cat || i.category === st.cat) && (!st.low || (i.low && i.active)));
      $("[data-tbl]", c).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>สินค้า</th><th>หมวด</th><th class="num">คงเหลือ</th><th class="num">จุดสั่งซื้อ</th><th class="num">ต้นทุน/หน่วย (FIFO)</th><th class="num">มูลค่า</th><th>สถานะ</th></tr></thead><tbody>
        ${rows.map(i => `<tr class="click" data-id="${i.id}" style="${i.active ? "" : "opacity:.55"}"><td><div class="d-cell">${i.photoV ? `<span class="rthumb" style="background-image:url('${stockPhoto(i)}')"></span>` : ""}<div><div class="bold">${esc(i.name)}</div>${i.sku ? `<div class="muted small">${esc(i.sku)}</div>` : ""}</div></div></td><td class="small">${esc(i.category || "-")}</td>
          <td class="num bold">${qtyTxt(i, i.qty)}</td><td class="num muted">${i.minQty ? qtyTxt(i, i.minQty) : "-"}</td><td class="num">${fmt(i.avgCost)}</td><td class="num">${fmt(i.value)}</td>
          <td>${!i.active ? `<span class="chip">ปิดใช้งาน</span>` : i.qty <= 0 ? `<span class="chip bad">หมด</span>` : i.low ? `<span class="chip warn">ใกล้หมด</span>` : `<span class="chip good">ปกติ</span>`}${i.pending ? ` <span class="chip warn plain">รออนุมัติ ${i.pending}</span>` : ""}</td></tr>`).join("")}</tbody>
        <tfoot><tr><td colspan="5">รวม ${rows.length} รายการ</td><td class="num">${fmt(rows.reduce((a, i) => a + i.value, 0))}</td><td></td></tr></tfoot></table>` : emptyBox(items.length ? "ไม่พบสินค้า" : "ยังไม่มีสินค้า — กด “เพิ่มสินค้า” เพื่อเริ่มต้น", "stock");
      $$("tr[data-id]", c).forEach(tr => { tr.onclick = () => stockItemDetail(tr.dataset.id, () => self.render(c)); });
    };
    $("[data-q]", c).oninput = debounce(e => { st.q = e.target.value; draw(); }, 200);
    $("[data-cat]", c).onchange = e => { st.cat = e.target.value; draw(); };
    $("[data-low]", c).onchange = e => { st.low = e.target.checked; draw(); };
    $("[data-csv]", c).onclick = () => downloadCSV("stock-" + today() + ".csv", [["รหัส", "สินค้า", "หมวด", "คงเหลือ", "หน่วย", "จุดสั่งซื้อ", "ต้นทุน/หน่วย (FIFO)", "มูลค่า", "สถานะ"], ...items.map(i => [i.sku, i.name, i.category, i.qty, i.unit, i.minQty, i.avgCost, i.value, i.active ? (i.low ? "ใกล้หมด" : "ปกติ") : "ปิดใช้งาน"])]);
    draw();
  } else {
    body.innerHTML = `<div class="card"><div class="toolbar">${rangeBar()}<select class="input" style="width:170px" data-kind><option value="">ทุกประเภท</option>${Object.keys(MOVE).map(k => opt(k, MOVE[k].th, k === st.kind)).join("")}</select>
      <select class="input" style="width:150px" data-mstatus>${opt("", "ทุกสถานะ")}${Object.keys(MSTATUS).map(k => opt(k, MSTATUS[k][0], k === st.mstatus)).join("")}</select><div class="grow"></div><button class="btn sm" data-csv>${icon("download")} CSV</button></div><div class="tbl-wrap" data-tbl><div class="boot" style="height:160px"><div class="spinner"></div></div></div></div>`;
    bindRange(body, () => self.render(c));
    $("[data-kind]", c).onchange = e => { st.kind = e.target.value; self.render(c); };
    $("[data-mstatus]", c).onchange = e => { st.mstatus = e.target.value; self.render(c); };
    const mv = (await bapi("GET", "/stock/moves?" + rq() + (st.kind ? "&kind=" + st.kind : "") + (st.mstatus ? "&status=" + st.mstatus : ""))).moves;
    $("[data-tbl]", c).innerHTML = movesTable(mv, true);
    bindMoveDeletes(c, () => self.render(c));
    $("[data-csv]", c).onclick = () => downloadCSV("stock-moves-" + S.range.from + "_" + S.range.to + ".csv", [["วันที่", "สินค้า", "ประเภท", "จำนวน", "หน่วย", "ต้นทุน/หน่วย", "มูลค่า", "คงเหลือ", "อ้างอิง", "หมายเหตุ", "ผู้บันทึก", "สถานะ", "ผู้อนุมัติ", "เหตุผลไม่อนุมัติ"],
      ...mv.map(m => [m.date, m.itemName, MOVE[m.kind].th, m.kind === "count" && m.status !== "approved" ? "นับได้ " + m.counted : m.qty, m.unit, m.unitCost, m.amount, m.balance, m.docNo, m.note, m.createdBy, MSTATUS[m.status][0], m.approvedBy, m.rejectReason])]);
  }
} };
function movesTable(mv, showItem) {
  if (!mv.length) return emptyBox("ไม่มีความเคลื่อนไหวในช่วงนี้", "stock");
  const canDel = m => m.canEdit;
  S._mvCache = mv;
  return `<table class="tbl"><thead><tr><th>วันที่</th>${showItem ? "<th>สินค้า</th>" : ""}<th>ประเภท</th><th class="num">จำนวน</th><th class="num">ต้นทุน/หน่วย</th><th class="num">มูลค่า</th><th class="num">คงเหลือ</th><th>สถานะ</th><th>อ้างอิง / หมายเหตุ</th><th></th></tr></thead><tbody>
    ${mv.map(m => { const ap = m.status === "approved"; return `<tr style="${m.status === "rejected" ? "opacity:.6" : ""}"><td>${thDate(m.date, true)}</td>${showItem ? `<td class="bold">${esc(m.itemName)}</td>` : ""}<td><span class="chip ${m.xferDir ? "violet" : MOVE[m.kind].chip}">${m.xferDir === "out" ? "โยกออก" : m.xferDir === "in" ? "รับโยก" : MOVE[m.kind].th}</span>${m.xferDir ? `<div class="muted small">${m.xferDir === "out" ? "→ " : "← "}${esc(m.xferBranch)}</div>` : ""}</td>
      <td class="num bold ${m.qty < 0 ? "neg" : m.qty > 0 ? "pos" : ""}">${ap || m.kind !== "count" ? (m.qty > 0 ? "+" : "") + fmtQ(m.qty) : "±"} <span class="muted small">${esc(m.unit)}</span>${uNote(m)}${m.kind === "count" ? `<div class="muted small">นับได้ ${fmtQ(m.counted)}</div>` : ""}</td>
      <td class="num">${ap || m.kind === "in" ? fmt(m.unitCost) + (m.costFixed != null ? ` <span class="chip plain" title="ต้นทุนกำหนดเอง">กำหนดเอง</span>` : "") : "-"}</td><td class="num">${ap ? fmt(m.amount) : "-"}</td><td class="num">${ap ? fmtQ(m.balance) : "-"}</td>
      <td><span class="chip ${MSTATUS[m.status][1]}">${MSTATUS[m.status][0]}</span>${m.status !== "pending" && m.approvedBy && !m.refRecordId ? `<div class="muted small">${esc(m.approvedBy)}</div>` : ""}${m.rejectReason ? `<div class="small neg">${esc(m.rejectReason)}</div>` : ""}</td>
      <td class="small">${m.docNo ? `<span class="doc">${esc(m.docNo)}</span> ` : ""}${esc(m.note)}<div class="muted">${esc(m.createdBy)}</div></td>
      <td style="white-space:nowrap">${m.status === "pending" && approver("stock") ? `<button class="btn sm primary" data-apmove="${m.id}">อนุมัติ</button> <button class="btn sm" data-rjmove="${m.id}">ไม่อนุมัติ</button>` : ""}${m.canEdit ? `<button class="btn ghost sm icon" data-editmv2="${m.id}" title="แก้ไข">${icon("edit")}</button>` : ""}${canDel(m) ? `<button class="btn ghost sm icon" data-delmove="${m.id}" title="ลบรายการ">${icon("trash")}</button>` : ""}${m.xferId && approver("stock") && !m.xferCharged && m.status !== "rejected" ? `<button class="btn sm" data-xcharge="${m.xferId}" title="สร้างเอกสารรายรับ/รายจ่ายให้การโยกนี้">💰 คิดเงิน</button>` : ""}${m.xferId && m.xferCharged ? `<span class="chip good plain" title="มีเอกสารรายรับ/รายจ่ายแล้ว">คิดเงินแล้ว</span>` : ""}${m.xferId && approver("stock") && m.status === "approved" ? `<button class="btn ghost sm" data-xcancel="${m.xferId}" title="ยกเลิกการโอนทั้งชุด">${icon("x")} ยกเลิกโอน</button>` : ""}</td></tr>`; }).join("")}</tbody></table>`;
}
// อนุมัติ / ไม่อนุมัติ รายการสต็อก
async function stockDecide(ids, ok, after) {
  if (ok) { try { await bapi("POST", "/stock/moves/approve", { ids, approve: true }); S.stockItems = null; toast("อนุมัติ " + ids.length + " รายการแล้ว"); after(); } catch (e) { toast(e.message, "bad"); } return; }
  const reason = await askReason("ไม่อนุมัติรายการสต็อก " + ids.length + " รายการ"); if (!reason) return;
  try { await bapi("POST", "/stock/moves/approve", { ids, approve: false, reason }); toast("บันทึกไม่อนุมัติแล้ว"); after(); } catch (e) { toast(e.message, "bad"); }
}
function askReason(title) {
  return new Promise(res => {
    const m = openModal({ title, body: `<label class="field"><span>เหตุผล <em>*</em></span><textarea class="input" name="reason" rows="3" placeholder="เช่น จำนวนไม่ตรง ให้ตรวจนับใหม่"></textarea></label>`,
      foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn danger solid" data-ok>ไม่อนุมัติ</button>` });
    let done = false; const oc = m.close; m.close = () => { if (!done) { done = true; res(null); } oc(); }; $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
    $("[data-ok]", m.el).onclick = () => { const v = $("[name=reason]", m.el).value.trim(); if (!v) return toast("กรุณาใส่เหตุผล", "bad"); done = true; res(v); oc(); };
  });
}
// เลือกเหตุผลไม่อนุมัติการสั่งซื้อ: ไม่มีของ / ราคาสูง / ... / อื่นๆ (พิมพ์รายละเอียด)
const PO_REASONS = ["ไม่มีของ / ของหมด", "ราคาสูงเกินไป", "ยังมีของพอ / สั่งเกินจำเป็น", "รอสั่งรอบหน้า"];
function askPoReason(title, sub, okText) {
  return new Promise(res => {
    const m = openModal({ title, body: `${sub ? `<div class="muted small" style="margin-bottom:10px">${sub}</div>` : ""}<div class="rsn-list">${PO_REASONS.map((r, i) => `<label class="rsn"><input type="radio" name="rsn" value="${esc(r)}" ${i ? "" : "checked"}><span>${esc(r)}</span></label>`).join("")}
      <label class="rsn"><input type="radio" name="rsn" value="_other"><span>อื่นๆ (ระบุ)</span></label></div>
      <label class="field" data-oth hidden style="margin-top:8px"><span>รายละเอียด <em>*</em></span><textarea class="input" name="other" rows="2" placeholder="เช่น ให้ซื้อยี่ห้ออื่นแทน"></textarea></label>
      <label class="field" style="margin-top:8px" data-more><span>หมายเหตุเพิ่มเติม (ไม่บังคับ)</span><input class="input" name="more"></label>`,
      foot: `<button class="btn" data-close>ปิด</button><button class="btn danger solid" data-ok>${okText || "ไม่อนุมัติ"}</button>` });
    let done = false; const oc = m.close; m.close = () => { if (!done) { done = true; res(null); } oc(); }; $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
    const sync = () => { const o = $("[name=rsn]:checked", m.el).value === "_other"; $("[data-oth]", m.el).hidden = !o; $("[data-more]", m.el).hidden = o; if (o) $("[name=other]", m.el).focus(); };
    $$("[name=rsn]", m.el).forEach(x => { x.onchange = sync; });
    $("[data-ok]", m.el).onclick = () => { const v = $("[name=rsn]:checked", m.el).value; let out;
      if (v === "_other") { out = $("[name=other]", m.el).value.trim(); if (!out) return toast("กรุณาใส่รายละเอียดเหตุผล", "bad"); out = "อื่นๆ: " + out; }
      else { const more = $("[name=more]", m.el).value.trim(); out = v + (more ? " — " + more : ""); }
      done = true; res(out); oc(); };
  });
}
// ใบขอซื้อรออนุมัติ (หน้า รออนุมัติ ของสาขา): ไม่อนุมัติรายรายการได้ พร้อมเหตุผล
function poApproveCards(pos, after) {
  return pos.map(p => `<div class="po-ap" data-poap="${p.id}"><div class="row wrap" style="gap:6px"><div class="grow"><b>${esc(p.poNo)}</b> <span class="muted small">· ${thDate(p.date)} · ขอโดย ${esc(p.createdBy)}${p.note ? " · " + esc(p.note) : ""}</span></div>${p.total ? `<span class="bold">≈ ${baht(p.total)}</span>` : ""}</div>
    <div class="po-ap-lines">${p.lines.map(l => l.st ? `<div class="po-ap-l ${l.st === "no" ? "no" : "ok"}"><span class="grow">${esc(l.name)} <b>${fmtQ(l.qty)} ${esc(l.unit)}</b></span><span class="small">${l.st === "no" ? "✗ " + esc(l.reason) : "✓ อนุมัติแล้ว"}</span></div>`
      : `<div class="po-ap-l" data-pl="${esc(l.shopId)}"><span class="grow">${esc(l.name)} <b>${fmtQ(l.qty)} ${esc(l.unit)}</b>${l.price ? ` <span class="muted small">≈ ${fmt(l.qty * l.price)}</span>` : ""}${l.note ? `<div class="small muted">📝 ${esc(l.note)}</div>` : ""}<div class="small neg" data-plr></div></span><button class="btn sm" data-plx>ไม่อนุมัติ</button></div>`).join("")}</div>
    ${poPhotosHtml(p)}
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:8px"><button class="btn sm" data-porj>ไม่อนุมัติทั้งใบ</button><button class="btn sm primary" data-poyes>อนุมัติ</button></div></div>`).join("");
}
// ยกเลิกใบสั่งซื้อที่อนุมัติแล้ว: ทั้งใบ (shopIds = null) หรือบางรายการ — เฉพาะที่ยังไม่ได้ซื้อ
async function poCancel(p, shopIds, after) {
  const names = shopIds ? p.lines.filter(l => shopIds.includes(l.shopId)).map(l => l.name).join(", ") : "";
  const why = await askPoReason(shopIds ? "ยกเลิกรายการ · " + esc(names) : "ยกเลิกใบสั่งซื้อ " + esc(p.poNo), shopIds ? "รายการจะออกจากใบสั่งซื้อ แล้วกลับไปเป็นร่างใน “ต้องซื้อ” พร้อมเหตุผล (ส่งขอซื้อใหม่ได้)" : "ทุกรายการที่ยังไม่ได้ซื้อจะกลับไปเป็นร่างใน “ต้องซื้อ” พร้อมเหตุผล · รายการที่ซื้อแล้ว/ลงบัญชีแล้วไม่ถูกยกเลิก", "ยืนยันยกเลิก");
  if (!why) return;
  try { const r = await bapi("POST", "/shopping/po/" + p.id + "/cancel", { reason: why, shopIds: shopIds || [] }); toast("ยกเลิกแล้ว " + r.cancelled + " รายการ · กลับไปเป็นร่างใน “ต้องซื้อ”" + (r.status === "cancelled" ? " · ยกเลิกทั้งใบ" : "")); after && after(); } catch (e) { toast(e.message, "bad"); }
}
// หลังอนุมัติ: ถามว่าจะบันทึกการซื้อ (จำนวน/ราคา) เลยไหม
async function askReceive(poId, after) {
  if (!canEdit("stock")) return;
  if (await confirmBox("อนุมัติแล้ว ✅\nซื้อของมาแล้วหรือยัง? บันทึกการซื้อ (จำนวน / หน่วย / ราคาจริง / รูปบิล) เลยไหม\nถ้ายังไม่ได้ซื้อ กด “ยกเลิก” แล้วมาบันทึกทีหลังได้ที่ สต็อก → รายการที่จะซื้อ", { okText: "บันทึกการซื้อเลย", title: "บันทึกการซื้อ" })) receiveModal(poId, after);
}
function bindPoApprove(root, pos, after) {
  bindPoPhotos(root, pos, after);
  $$("[data-poap]", root).forEach(card => { const p = pos.find(x => x.id === card.dataset.poap), rej = {};
    const sync = () => { const n = Object.keys(rej).length, left = $$("[data-pl]", card).length - n; const y = $("[data-poyes]", card); y.textContent = n ? `อนุมัติ ${left} · ไม่อนุมัติ ${n}` : "อนุมัติทั้งใบ"; y.disabled = left === 0; };
    $$("[data-pl]", card).forEach(r => { const b = $("[data-plx]", r); b.onclick = async () => { const id = r.dataset.pl;
      if (rej[id]) { delete rej[id]; r.classList.remove("no"); $("[data-plr]", r).textContent = ""; b.textContent = "ไม่อนุมัติ"; return sync(); }
      const why = await askPoReason("ไม่อนุมัติรายการนี้", esc(p.lines.find(l => l.shopId === id).name)); if (!why) return;
      rej[id] = why; r.classList.add("no"); $("[data-plr]", r).textContent = "✗ " + why; b.textContent = "เลิกทำ"; sync(); }; });
    sync();
    $("[data-poyes]", card).onclick = e => withBtn(e.currentTarget, async () => { const r = await bapi("POST", "/shopping/po/" + p.id + "/approve", { reject: Object.keys(rej).map(shopId => ({ shopId, reason: rej[shopId] })) }); toast(r.status === "rejected" ? "ไม่อนุมัติทุกรายการ" : "อนุมัติแล้ว" + (r.rejected ? " (ไม่อนุมัติ " + r.rejected + " รายการ)" : "")); after(); if (r.status === "approved") askReceive(p.id, after); }).catch(() => {});
    $("[data-porj]", card).onclick = async () => { const why = await askPoReason("ไม่อนุมัติ " + esc(p.poNo) + " ทั้งใบ", "รายการจะกลับไปอยู่ใน “ต้องซื้อ” ของสาขา พร้อมเหตุผล"); if (!why) return; try { await bapi("POST", "/shopping/po/" + p.id + "/reject", { reason: why }); toast("ไม่อนุมัติแล้ว"); after(); } catch (er) { toast(er.message, "bad"); } };
  });
}
function bindMoveDeletes(root, after) {
  $$("[data-xcharge]", root).forEach(b => { b.onclick = () => xferChargeModal(b.dataset.xcharge, after); });
  $$("[data-xcancel]", root).forEach(b => { b.onclick = async () => { if (!await confirmBox("ยกเลิกการโอนสต็อกชุดนี้ทั้งหมด?\n• คืนสต็อกให้สาขาต้นทาง และตัดออกจากสาขาปลายทาง\n• ลบเอกสารรายรับ/รายจ่ายที่เกิดจากการโอน (ถ้ามี)", { danger: true, okText: "ยกเลิกการโอน" })) return;
    try { const r = await bapi("POST", "/stock/transfer/" + b.dataset.xcancel + "/cancel"); S.stockItems = null; toast("ยกเลิกการโอนแล้ว" + (r.docs.length ? " · ลบเอกสาร " + r.docs.join(", ") : "")); after(); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-editmv2]", root).forEach(b => { b.onclick = () => editMoveModal((S._mvCache || []).find(m => m.id === b.dataset.editmv2), after); });
  $$("[data-apmove]", root).forEach(b => { b.onclick = () => stockDecide([b.dataset.apmove], true, after); });
  $$("[data-rjmove]", root).forEach(b => { b.onclick = () => stockDecide([b.dataset.rjmove], false, after); });
  $$("[data-delmove]", root).forEach(b => { b.onclick = async () => { if (!await confirmBox("ลบรายการเคลื่อนไหวนี้? ระบบจะคำนวณยอดคงเหลือและต้นทุนใหม่ให้", { danger: true, okText: "ลบ" })) return;
    try { await bapi("DELETE", "/stock/moves/" + b.dataset.delmove); S.stockItems = null; toast("ลบแล้ว"); after(); } catch (e) { toast(e.message, "bad"); } }; });
}
// v3.7 สรุปยอดเบิกวัตถุดิบรายวัน: แถว = วัตถุดิบ · คอลัมน์ = วัน · รวม + มูลค่าต้นทุน
async function stockUsage(c, st, self) {
  st.uto = st.uto || today(); st.ufrom = st.ufrom || isoAdd2(st.uto, -6); st.uw = st.uw !== false;
  const body = $("[data-body]", c);
  body.innerHTML = `<div class="pr-filters"><div class="seg">${[["1", "วันนี้"], ["7", "7 วัน"], ["14", "14 วัน"], ["31", "31 วัน"]].map(([k, l]) => `<button data-ur="${k}">${l}</button>`).join("")}</div>
    <input type="date" class="input sm" data-uf value="${st.ufrom}"><span class="muted">–</span><input type="date" class="input sm" data-ut value="${st.uto}">
    <label class="pr-tg"><input type="checkbox" data-uw ${st.uw ? "checked" : ""}> รวมของเสีย / ทิ้ง</label><span class="grow"></span><button class="btn sm" data-ucsv>${icon("download")} CSV</button><button class="btn sm" data-uprint>${icon("print")} พิมพ์</button></div>
    <div data-ub><div class="boot" style="height:160px"><div class="spinner"></div></div></div>`;
  const re = () => stockUsage(c, st, self);
  $$("[data-ur]", body).forEach(b => { b.onclick = () => { st.uto = today(); st.ufrom = isoAdd2(st.uto, -(+b.dataset.ur - 1)); re(); }; });
  $("[data-uf]", body).onchange = e => { st.ufrom = e.target.value; re(); }; $("[data-ut]", body).onchange = e => { st.uto = e.target.value; re(); };
  $("[data-uw]", body).onchange = e => { st.uw = e.target.checked; re(); };
  let r; try { r = await bapi("GET", `/stock/usage?from=${st.ufrom}&to=${st.uto}`); } catch (e) { $("[data-ub]", body).innerHTML = `<div class="err-box">${esc(e.message)}</div>`; return; }
  const rows = r.rows.filter(x => st.uw || x.kind === "out");
  const days = []; for (let d = r.to; d >= r.from; d = isoAdd2(d, -1)) days.push(d); // วันล่าสุดอยู่ซ้ายสุด
  const items = {}; rows.forEach(x => { const it = items[x.itemId] = items[x.itemId] || { name: x.name, unit: x.unit, category: x.category, by: {}, waste: 0, q: 0, v: 0 };
    it.by[x.date] = (it.by[x.date] || 0) + x.qty; it.q += x.qty; it.v += x.value || 0; if (x.kind === "waste") it.waste += x.qty; });
  const il = Object.values(items).sort((a, b) => (a.category || "").localeCompare(b.category || "") || a.name.localeCompare(b.name));
  const dayV = d => rows.filter(x => x.date === d).reduce((a, x) => a + (x.value || 0), 0), totV = il.reduce((a, i) => a + i.v, 0);
  const dl = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
  $("[data-ub]", body).innerHTML = !il.length ? `<div class="card card-b">${emptyBox("ไม่มีการเบิกวัตถุดิบในช่วงนี้", "stock")}</div>` : `
    <div class="kpis pr-kpis"><div class="card kpi"><div class="lbl">วัตถุดิบที่เบิก</div><div class="val">${il.length}</div><div class="sub">${thDate(r.from, true)} – ${thDate(r.to, true)}</div></div>
      ${r.showCost ? `<div class="card kpi"><div class="lbl">มูลค่าที่เบิก (ต้นทุน)</div><div class="val">${baht(totV)}</div><div class="sub">เฉลี่ย ${baht(totV / days.length)}/วัน</div></div>` : ""}
      ${st.uw ? `<div class="card kpi"><div class="lbl">ของเสีย / ทิ้ง</div><div class="val">${il.filter(i => i.waste > 0).length}</div><div class="sub">รายการที่มีของเสีย</div></div>` : ""}</div>
    <div class="card"><div class="tbl-wrap"><table class="tbl us-tbl"><thead><tr><th class="us-n">วัตถุดิบ</th>${days.map(d => `<th class="num">${dl(d)}</th>`).join("")}<th class="num">รวม</th>${r.showCost ? `<th class="num">มูลค่า</th>` : ""}</tr></thead><tbody>
      ${il.map(i => `<tr><td class="us-n"><b>${esc(i.name)}</b><div class="muted small">${esc(i.category || "-")} · ${esc(i.unit)}${i.waste ? ` · <span class="neg">เสีย ${fmtQ(i.waste)}</span>` : ""}</div></td>${days.map(d => `<td class="num">${i.by[d] ? fmtQ(i.by[d]) : `<span class="muted">-</span>`}</td>`).join("")}<td class="num"><b>${fmtQ(i.q)}</b></td>${r.showCost ? `<td class="num">${fmt(i.v)}</td>` : ""}</tr>`).join("")}</tbody>
      ${r.showCost ? `<tfoot><tr><td class="us-n">มูลค่ารวมต่อวัน</td>${days.map(d => `<td class="num">${dayV(d) ? fmt(dayV(d)) : "-"}</td>`).join("")}<td></td><td class="num">${fmt(totV)}</td></tr></tfoot>` : ""}</table></div></div>
    <div class="muted small" style="margin-top:6px">นับจากรายการ “เบิกใช้”${st.uw ? " และ “ของเสีย / ทิ้ง”" : ""} ที่อนุมัติแล้ว (ไม่รวมโอนไปสาขาอื่น) · หน่วยตามหน่วยหลักของสินค้า</div>`;
  $("[data-ucsv]", body).onclick = () => downloadCSV(`stock-usage-${r.from}_${r.to}.csv`, [["วัตถุดิบ", "หมวด", "หน่วย", ...days, "รวม", ...(r.showCost ? ["มูลค่า"] : [])], ...il.map(i => [i.name, i.category, i.unit, ...days.map(d => i.by[d] || 0), r4c(i.q), ...(r.showCost ? [Math.round(i.v * 100) / 100] : [])])]);
  $("[data-uprint]", body).onclick = () => { const t = $(".us-tbl", body); if (!t) return toast("ไม่มีข้อมูล", "bad");
    printHTML("สรุปเบิกวัตถุดิบ " + r.from + " ถึง " + r.to, companyHead("สรุปยอดเบิกวัตถุดิบรายวัน", `${thDate(r.from)} – ${thDate(r.to)}`) + t.outerHTML, `@page{size:A4 landscape;margin:10mm}.us-tbl{font-size:11.5px}.us-tbl td,.us-tbl th{padding:5px 6px}`); };
}
// v4.0.5 สรุปผลตรวจนับ: ส่วนต่างทุกสินค้าในช่วง เรียงจากขาดมากสุด + มูลค่า FIFO + % เทียบยอดใช้
async function stockCountReport(c, st, self) {
  const t = today(), mStart = d => d.slice(0, 8) + "01", mEnd = d => { const x = new Date(d.slice(0, 8) + "01T00:00:00Z"); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(0); return x.toISOString().slice(0, 10); };
  st.cfrom = st.cfrom || mStart(t); st.cto = st.cto || t; st.ccat = st.ccat || ""; st.cdiff = st.cdiff !== false; st.copen = st.copen || {};
  const prevM = isoAdd2(mStart(t), -1);
  const body = $("[data-body]", c);
  body.innerHTML = `<div class="pr-filters"><div class="seg">${[["m", "เดือนนี้"], ["pm", "เดือนก่อน"], ["7", "7 วัน"], ["30", "30 วัน"]].map(([k, l]) => `<button data-cr="${k}">${l}</button>`).join("")}</div>
    <input type="date" class="input sm" data-cf value="${st.cfrom}"><span class="muted">–</span><input type="date" class="input sm" data-ct value="${st.cto}">
    <span class="grow"></span><button class="btn sm" data-ccsv>${icon("download")} CSV</button><button class="btn sm" data-cprint>${icon("print")} พิมพ์</button></div>
    <div data-cb><div class="boot" style="height:160px"><div class="spinner"></div></div></div>`;
  const re = () => stockCountReport(c, st, self);
  $$("[data-cr]", body).forEach(b => { b.onclick = () => { const k = b.dataset.cr;
    if (k === "m") { st.cfrom = mStart(t); st.cto = t; } else if (k === "pm") { st.cfrom = mStart(prevM); st.cto = mEnd(prevM); } else { st.cto = t; st.cfrom = isoAdd2(t, -(+k - 1)); } re(); }; });
  $("[data-cf]", body).onchange = e => { st.cfrom = e.target.value; re(); }; $("[data-ct]", body).onchange = e => { st.cto = e.target.value; re(); };
  let r, items; try { [r, items] = await Promise.all([bapi("GET", `/stock/count-report?from=${st.cfrom}&to=${st.cto}`), loadStockItems(true)]); } catch (e) { $("[data-cb]", body).innerHTML = `<div class="err-box">${esc(e.message)}</div>`; return; }
  const IT = {}; (items || []).forEach(i => { IT[i.id] = i; });
  const itOf = x => IT[x.itemId] || { unit: x.unit, units: [], unitPrefs: {} };
  const q = (x, n) => qtyTxt(itOf(x), n);
  const sq = (x, n) => { n = Number(n) || 0; return n > 1e-9 ? `<span class="pos">+${q(x, n)}</span>` : n < -1e-9 ? `<span class="neg">−${q(x, -n)}</span>` : `<span class="muted">ตรง</span>`; };
  const sv = n => n > 0.005 ? `<span class="pos">+${fmt(n)}</span>` : n < -0.005 ? `<span class="neg">−${fmt(-n)}</span>` : `<span class="muted">0.00</span>`;
  const flag = x => { const f = []; if (x.pct != null && x.pct <= -5) f.push(`<span class="chip bad">ขาด ${fmt(-x.pct)}% ของยอดใช้</span>`); if (x.shortN >= 2) f.push(`<span class="chip warn">ขาดซ้ำ ${x.shortN} ครั้ง</span>`); if (x.pct != null && x.pct >= 5) f.push(`<span class="chip">เกิน ${fmt(x.pct)}%</span>`); return f.join(" "); };
  const cats = [...new Set(r.rows.map(x => x.category).filter(Boolean))].sort();
  const T = r.totals;
  const draw = () => {
    const rows = r.rows.filter(x => (!st.ccat || x.category === st.ccat) && (!st.cdiff || Math.abs(x.netQ) > 1e-9 || x.shortQ > 0 || x.overQ > 0));
    const cb = $("[data-cb]", body);
    cb.innerHTML = !r.rows.length ? `<div class="card card-b">${emptyBox("ยังไม่มีการตรวจนับในช่วงนี้ — บันทึกตรวจนับได้ที่แท็บ “เบิก / รับเข้า” → ตรวจนับ", "stock")}</div>` : `
    <div class="kpis pr-kpis">
      <div class="card kpi"><div class="lbl">ตรวจนับ</div><div class="val">${T.counts} ครั้ง</div><div class="sub">${T.items} สินค้า · ${T.days} วัน</div></div>
      <div class="card kpi"><div class="lbl">มูลค่าของขาด</div><div class="val neg">${fmt(T.shortV)}</div><div class="sub">${r.rows.filter(x => x.shortQ > 0).length} สินค้าที่ขาด</div></div>
      <div class="card kpi"><div class="lbl">มูลค่าของเกิน</div><div class="val pos">${fmt(T.overV)}</div><div class="sub">${r.rows.filter(x => x.overQ > 0).length} สินค้าที่เกิน</div></div>
      <div class="card kpi"><div class="lbl">ส่วนต่างสุทธิ</div><div class="val">${sv(T.netV)}</div><div class="sub">${T.useV > 0 ? `${fmt(Math.abs(T.netV) / T.useV * 100)}% ของมูลค่าที่เบิก (${fmt(T.useV)})` : "บาท"}</div></div></div>
    <div class="card"><div class="toolbar"><select class="input" style="width:200px" data-ccat><option value="">ทุกหมวด</option>${cats.map(n => opt(n, n, n === st.ccat)).join("")}</select>
      <label class="check"><input type="checkbox" data-cdiff ${st.cdiff ? "checked" : ""}> เฉพาะที่มีส่วนต่าง</label><span class="grow"></span><span class="muted small">แตะแถวเพื่อดูการนับแต่ละครั้ง</span></div>
    <div class="tbl-wrap"><table class="tbl cr-tbl"><thead><tr><th>สินค้า</th><th class="num">นับ</th><th class="num">ขาดรวม</th><th class="num">เกินรวม</th><th class="num">สุทธิ</th><th class="num">มูลค่าสุทธิ</th><th class="num">ยอดใช้ในช่วง</th><th class="num">% ของยอดใช้</th><th>นับล่าสุด</th></tr></thead><tbody>
    ${rows.map(x => `<tr class="cr-row" data-cri="${x.itemId}"><td><b>${esc(x.name)}</b><div class="muted small">${esc(x.category || "-")}</div>${flag(x) ? `<div class="cr-flags">${flag(x)}</div>` : ""}</td>
      <td class="num">${x.counts}</td><td class="num">${x.shortQ ? `<span class="neg">${q(x, x.shortQ)}</span>` : "-"}</td><td class="num">${x.overQ ? `<span class="pos">${q(x, x.overQ)}</span>` : "-"}</td>
      <td class="num">${sq(x, x.netQ)}</td><td class="num"><b>${sv(x.netV)}</b></td><td class="num">${x.useQ ? q(x, x.useQ) : `<span class="muted">-</span>`}</td>
      <td class="num">${x.pct == null ? `<span class="muted">-</span>` : x.pct < 0 ? `<span class="neg">${fmt(x.pct)}%</span>` : x.pct > 0 ? `<span class="pos">+${fmt(x.pct)}%</span>` : "0%"}</td>
      <td class="small">${thDate(x.lastDate, true)}<div class="muted">นับได้ ${q(x, x.lastCounted)}</div></td></tr>
      ${st.copen[x.itemId] ? `<tr class="cr-ev"><td colspan="9"><table class="tbl cr-sub"><thead><tr><th>วันที่</th><th class="num">ยอดในระบบ</th><th class="num">นับได้</th><th class="num">ส่วนต่าง</th><th class="num">ต้นทุน/หน่วย</th><th class="num">มูลค่า</th><th>ผู้นับ</th><th>หมายเหตุ</th></tr></thead><tbody>
        ${x.events.map(e => `<tr><td>${thDate(e.date, true)}</td><td class="num">${q(x, e.system)}</td><td class="num"><b>${q(x, e.counted)}</b></td><td class="num">${sq(x, e.diff)}</td><td class="num">${fmt(e.unitCost)}</td><td class="num">${sv(e.value)}</td><td>${esc(e.by)}</td><td class="muted">${esc(e.note || "")}</td></tr>`).join("")}</tbody></table></td></tr>` : ""}`).join("") || `<tr><td colspan="9" class="muted" style="text-align:center;padding:18px">ไม่มีสินค้าที่มีส่วนต่างในช่วงนี้ 👍</td></tr>`}</tbody>
    <tfoot><tr><td>รวม ${rows.length} สินค้า</td><td class="num">${rows.reduce((a, x) => a + x.counts, 0)}</td><td></td><td></td><td></td><td class="num"><b>${sv(rows.reduce((a, x) => a + x.netV, 0))}</b></td><td></td><td></td><td></td></tr></tfoot></table></div></div>
    <div class="muted small" style="margin-top:6px;line-height:1.6">ส่วนต่าง = ยอดที่นับได้ − ยอดในระบบตอนนับ (− ขาด / + เกิน) · มูลค่าคิดแบบ FIFO · ยอดใช้ = เบิกใช้ + ของเสียในช่วงเดียวกัน (ไม่รวมโอนสาขา)<br>
      ควรตรวจสอบ: <span class="chip bad">ขาด ≥ 5% ของยอดใช้</span> หรือ <span class="chip warn">ขาดซ้ำหลายครั้ง</span> — ดูที่มาได้ที่ “ประวัติความเคลื่อนไหว” เลือกสินค้านั้น</div>`;
    const cc = $("[data-ccat]", cb); if (cc) cc.onchange = e => { st.ccat = e.target.value; draw(); };
    const cd = $("[data-cdiff]", cb); if (cd) cd.onchange = e => { st.cdiff = e.target.checked; draw(); };
    $$("[data-cri]", cb).forEach(tr => { tr.onclick = () => { const k = tr.dataset.cri; st.copen[k] = !st.copen[k]; draw(); }; });
    S._crRows = rows;
  };
  draw();
  $("[data-ccsv]", body).onclick = () => { const rows = S._crRows || r.rows; downloadCSV(`stock-count-${r.from}_${r.to}.csv`, [["สินค้า", "หมวด", "หน่วย", "จำนวนครั้งที่นับ", "ขาดรวม", "เกินรวม", "สุทธิ", "มูลค่าขาด", "มูลค่าเกิน", "มูลค่าสุทธิ", "ยอดใช้ในช่วง", "% ของยอดใช้", "นับล่าสุด", "นับได้ล่าสุด"],
    ...rows.map(x => [x.name, x.category, x.unit, x.counts, x.shortQ, x.overQ, x.netQ, x.shortV, x.overV, x.netV, x.useQ, x.pct == null ? "" : x.pct, x.lastDate, x.lastCounted])]); };
  $("[data-cprint]", body).onclick = () => { const tb = $(".cr-tbl", body); if (!tb) return toast("ไม่มีข้อมูล", "bad");
    printHTML("สรุปผลตรวจนับ " + r.from + " ถึง " + r.to, companyHead("สรุปผลตรวจนับสต็อก", `${thDate(r.from)} – ${thDate(r.to)} · ของขาด ${fmt(T.shortV)} · ของเกิน ${fmt(T.overV)} · สุทธิ ${fmt(T.netV)} บาท`) + tb.outerHTML,
      `@page{size:A4 landscape;margin:10mm}.cr-tbl{font-size:11px}.cr-tbl td,.cr-tbl th{padding:4px 6px;border-bottom:1px solid #ccc}.neg{color:#b42318}.pos{color:#067647}.chip{font-size:10px;border:1px solid #999;border-radius:8px;padding:0 5px}.q-base{color:#666;font-size:10px}`); };
}
const isoAdd2 = (iso, d) => { const x = new Date(iso + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
function stockItemModal(item, after) {
  const isNew = !item; item = item || { name: "", sku: "", category: listNames("stock_category")[0] || "", unit: "", minQty: "", note: "" };
  const cats = listNames("stock_category");
  const m = openModal({ title: isNew ? "เพิ่มสินค้าในสต็อก" : "แก้ไขสินค้า", size: "lg", body: `<div class="grid g2">
    <label class="field"><span>ชื่อสินค้า / วัตถุดิบ <em>*</em></span><input class="input" name="name" value="${esc(item.name)}" placeholder="เช่น หมูสับ, ข้าวหอมมะลิ"></label>
    <label class="field"><span>รหัสสินค้า (SKU)</span><input class="input" name="sku" value="${esc(item.sku)}"></label>
    <div class="field" style="grid-column:1/-1"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">หมวดสต็อก (แตะเลือก หรือพิมพ์หมวดใหม่)</span>${catPicker(item.category)}</div>
    <label class="field"><span>หน่วยหลัก (หน่วยที่นับสต็อก)</span><input class="input" name="unit" value="${esc(item.unit)}" list="unit-dl2" placeholder="เช่น กก."><datalist id="unit-dl2">${listNames("unit").map(n => opt(n)).join("")}</datalist></label>
    <label class="field"><span>จุดสั่งซื้อ (แจ้งเตือนเมื่อเหลือไม่เกิน)</span><input class="input num" name="minQty" value="${esc(item.minQty || "")}" inputmode="decimal" placeholder="0 = ไม่แจ้งเตือน"></label>
    <label class="field"><span>หมายเหตุ</span><input class="input" name="note" value="${esc(item.note)}"></label>
    ${isNew ? "" : `<label class="check" style="grid-column:1/-1"><input type="checkbox" data-noalert ${item.noAlert ? "checked" : ""}> หยุดแจ้งเตือนใกล้หมด / ยุติการเติม <span class="muted small">(ไม่ส่ง LINE สรุปตอนเย็น จนกว่าจะเติมของ)</span></label>`}
    <div class="units-ed" style="grid-column:1/-1"><div class="bold" style="font-size:13.5px">หน่วยอื่น (ไม่บังคับ) — เช่น ซื้อเป็นถุง / ลัง / แพ็ค</div>
      <div data-urows></div><button type="button" class="btn sm" data-uadd>${icon("plus")} เพิ่มหน่วย</button>
      <div class="field-hint" style="margin-top:6px">สต็อกนับเป็น <b>หน่วยหลัก</b> เสมอ · ตอนรับเข้า / เบิก / ตรวจนับ / ผูกรายจ่าย เลือกหน่วยไหนก็ได้ ระบบแปลงให้ และคิดต้นทุนต่อหน่วยหลักให้ถูกต้อง (เช่น 1 ถุง = 2 กก. ราคาถุงละ 62.50 → ต้นทุน 31.25 / กก.)</div></div>
    <div class="units-ed" style="grid-column:1/-1"><div class="bold" style="font-size:13.5px">หน่วยที่ใช้ในแต่ละงาน</div><div class="muted small" style="margin:2px 0 8px">เลือกหน่วยตั้งต้นตอนทำรายการ เช่น เบิกเป็น “ถุง” แต่ตรวจนับเป็น “กก.”</div>
      <div class="up-grid" data-prefs></div><label class="check" style="margin-top:8px"><input type="checkbox" data-plock ${item.unitPrefs && item.unitPrefs.lock ? "checked" : ""}> บังคับใช้หน่วยที่เลือก (พนักงานเปลี่ยนหน่วยไม่ได้)</label></div>
    <div style="grid-column:1/-1">${photoBox(item.photoV ? stockPhoto(item) : "", "รูปสินค้า (ช่วยให้พนักงานเบิกถูก)")}</div></div>
    ${isNew ? `<div class="section-t" style="margin-top:18px">ยอดยกมา (ไม่บังคับ)</div><div class="grid g3"><label class="field"><span>จำนวนคงเหลือตอนนี้</span><input class="input num" name="openingQty" inputmode="decimal" placeholder="0"></label>
      <label class="field"><span>ต้นทุนต่อหน่วย (บาท)</span><input class="input num" name="openingCost" inputmode="decimal" placeholder="0.00"></label><label class="field"><span>ณ วันที่</span><input type="date" class="input" name="openingDate" value="${today()}"></label></div>` : ""}`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-save>${icon("check")} บันทึก</button>` });
  bindCatPicker(m.el); const getPhoto = bindPhotoBox(m.el);
  // แต่ละหน่วย: a [หน่วยนี้] = b [หน่วยหลัก] — แก้ตัวเลขได้ทั้ง 2 ฝั่ง (เช่น 1 ถุง = 2 กก. หรือ 2 กก. = 1 ถุง)
  const niceAB = f => { if (f >= 1) return { a: 1, b: f }; const inv = 1 / f; return Math.abs(inv - Math.round(inv)) < 1e-6 ? { a: Math.round(inv), b: 1 } : { a: 1, b: f }; };
  const urows = (item.units || []).map(u => u.a && u.b ? { n: u.n, a: u.a, b: u.b } : { n: u.n, ...niceAB(u.f) });
  const drawU = () => { const base = $("[name=unit]", m.el).value.trim() || "หน่วยหลัก";
    $("[data-urows]", m.el).innerHTML = urows.map((u, k) => `<div class="u-row" data-k="${k}"><input class="input sm num u-a" data-ua value="${u.a === "" || u.a == null ? 1 : u.a}" inputmode="decimal"><input class="input sm" data-un value="${esc(u.n || "")}" placeholder="เช่น ถุง" autocomplete="off"><span>=</span><input class="input sm num" data-uf value="${u.b || ""}" inputmode="decimal" placeholder="2"><span class="u-base">${esc(base)}</span><button type="button" class="btn ghost sm icon" data-urm>${icon("trash")}</button></div>`).join("");
    $$(".u-row", m.el).forEach(r => { const k = +r.dataset.k; $("[data-un]", r).oninput = e => { urows[k].n = e.target.value; }; $("[data-uf]", r).oninput = e => { urows[k].b = e.target.value; }; $("[data-ua]", r).oninput = e => { urows[k].a = e.target.value; }; $("[data-urm]", r).onclick = () => { urows.splice(k, 1); drawU(); drawP(); }; }); };
  const prefs = { ...(item.unitPrefs || {}) };
  const PL4 = [["show", "แสดงยอดคงเหลือเป็น"], ["out", "เบิก / ของเสีย"], ["in", "รับเข้า"], ["count", "ตรวจนับ"], ["buy", "สั่งซื้อ / รายการที่จะซื้อ"]];
  const drawP = () => { const base = $("[name=unit]", m.el).value.trim(), names = [base].concat(urows.map(u => String(u.n || "").trim())).filter(Boolean);
    $("[data-prefs]", m.el).innerHTML = PL4.map(([k, l]) => `<label class="field"><span>${l}</span><select class="input" data-pk4="${k}">${names.map(n => opt(n, n + (n === base ? " (หน่วยหลัก)" : ""), n === (prefs[k] || showU({ unit: base, units: urows.map(u => ({ n: String(u.n || "").trim() })), unitPrefs: prefs })))).join("")}</select></label>`).join("");
    $$("[data-pk4]", m.el).forEach(x => { x.onchange = () => { prefs[x.dataset.pk4] = x.value; }; }); };
  $("[data-urows]", m.el).addEventListener("change", drawP); $("[data-urows]", m.el).addEventListener("focusout", drawP);
  $("[name=unit]", m.el).addEventListener("change", drawP);
  $("[data-uadd]", m.el).onclick = () => { urows.push({ n: "", a: 1, b: "" }); drawU(); const ins = $$("[data-un]", m.el); if (ins.length) ins[ins.length - 1].focus(); };
  $("[name=unit]", m.el).addEventListener("input", () => $$(".u-base", m.el).forEach(x => { x.textContent = $("[name=unit]", m.el).value.trim() || "หน่วยหลัก"; }));
  drawU(); drawP();
  const sv = $("[data-save]", m.el);
  sv.onclick = () => withBtn(sv, async () => { const f = formData(m.el); const pv = getPhoto(); if (pv !== undefined) f.photo = pv;
    f.units = urows.filter(u => String(u.n || "").trim() || String(u.b || "").trim()).map(u => { const a = num(u.a) || 1, b = num(u.b); if (!(a > 0) || !(b > 0)) throw new Error(`หน่วย "${u.n}" ต้องใส่ตัวเลขทั้ง 2 ฝั่งมากกว่า 0`); return { n: String(u.n || "").trim(), a, b, f: b / a }; });
    f.minQty = num(f.minQty); f.openingQty = num(f.openingQty); f.openingCost = num(f.openingCost);
    { const base = String(f.unit || "").trim(), up = { lock: $("[data-plock]", m.el).checked }; $$("[data-pk4]", m.el).forEach(x => { if (x.value && x.value !== base) up[x.dataset.pk4] = x.value; else if (x.value === base && up.lock) up[x.dataset.pk4] = base; }); f.unitPrefs = up; delete f.plock; }
    const na = $("[data-noalert]", m.el); delete f.noalert; if (na && na.checked !== !!item.noAlert) await bapi("PUT", "/stock/items/" + item.id + "/alert", { off: na.checked });
    if (f.category && !listNames("stock_category").includes(f.category)) { await bapi("POST", "/lists", { kind: "stock_category", name: f.category }); S.lists = (await bapi("GET", "/lists")).lists; }
    const r = isNew ? await bapi("POST", "/stock/items", f) : await bapi("PUT", "/stock/items/" + item.id, f);
    S.stockItems = null; toast(r.pending ? "บันทึกสินค้าแล้ว · ยอดยกมารออนุมัติ" : "บันทึกสินค้าแล้ว"); m.close(); after(); }).catch(() => {});
}
async function stockItemDetail(id, after) {
  const it = (S.stockItems || await loadStockItems()).find(x => x.id === id); if (!it) return;
  const mv = (await bapi("GET", "/stock/moves?from=2000-01-01&to=2100-12-31&itemId=" + id)).moves;
  const m = openModal({ title: esc(it.name), size: "xl", body: `${it.photoV ? `<div class="detail-ph" data-dph style="background-image:url('${stockPhoto(it)}')"></div>` : ""}<div class="pay-grid" style="margin-bottom:16px"><div class="mini-kpi"><div class="l">คงเหลือ</div><div class="v">${qtyTxt(it, it.qty)}</div></div><div class="mini-kpi"><div class="l">ต้นทุน/หน่วย (FIFO)</div><div class="v">${baht(it.avgCost)}</div></div>
      <div class="mini-kpi"><div class="l">มูลค่าคงเหลือ</div><div class="v">${baht(it.value)}</div></div><div class="mini-kpi"><div class="l">จุดสั่งซื้อ</div><div class="v">${it.minQty ? qtyTxt(it, it.minQty) : "-"}</div></div></div>
    ${unitsHint(it) ? `<div class="info-box" style="margin-bottom:12px">หน่วยอื่น: ${esc(unitsHint(it))} — รับเข้า/เบิกเป็นหน่วยเหล่านี้ได้ ระบบแปลงเป็น ${esc(it.unit)} ให้</div>` : ""}
    <div class="section-t">บัตรสต็อก (Stock Card)</div><div class="card tbl-wrap" data-mv>${movesTable(mv, false)}</div>`,
    foot: canEdit("stock") ? `<div class="left"><button class="btn danger" data-del>${icon("trash")} ลบสินค้า</button><button class="btn" data-act>${it.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}</button>${S.adminToken ? `<button class="btn" data-cpy>${icon("copy")} คัดลอกไปสาขาอื่น</button>` : ""}</div><button class="btn" data-in>${icon("income")} รับเข้า</button><button class="btn" data-out>${icon("expense")} เบิกใช้</button><button class="btn primary" data-edit>${icon("edit")} แก้ไข</button>` : `<button class="btn" data-close>ปิด</button>` });
  const done = () => { m.close(); after(); };
  const dph = $("[data-dph]", m.el); if (dph) dph.onclick = () => lightbox([{ url: stockPhoto(it), name: it.name }], 0);
  bindMoveDeletes(m.el, done);
  if (!canEdit("stock")) return;
  $("[data-edit]", m.el).onclick = () => { m.close(); stockItemModal(it, after); };
  const cpy = $("[data-cpy]", m.el); if (cpy) cpy.onclick = () => { m.close(); copyStockModal(S.bid, after, [id]); };
  $("[data-in]", m.el).onclick = () => { m.close(); stockBatchModal("in", id, after); };
  $("[data-out]", m.el).onclick = () => { m.close(); stockBatchModal("out", id, after); };
  $("[data-act]", m.el).onclick = async () => { await bapi("PUT", "/stock/items/" + id, { active: !it.active }); S.stockItems = null; toast(it.active ? "ปิดใช้งานแล้ว" : "เปิดใช้งานแล้ว"); done(); };
  $("[data-del]", m.el).onclick = async () => { if (!await confirmBox(`ลบสินค้า “${it.name}” และประวัติความเคลื่อนไหวทั้งหมด?`, { danger: true, okText: "ลบสินค้า" })) return; try { await bapi("DELETE", "/stock/items/" + id); S.stockItems = null; toast("ลบสินค้าแล้ว"); done(); } catch (e) { toast(e.message, "bad"); } };
}
/* รับเข้า / ของเสีย / ตรวจนับ / เบิก — เลือกสินค้าแบบแตะการ์ดแยกหมวด (v2.7) */
const BATCH = { in: { t: "รับเข้า / เติมสินค้า", btn: "บันทึกรับเข้า", q: "จำนวน" }, waste: { t: "บันทึกของเสีย / ทิ้ง", btn: "บันทึกของเสีย", q: "จำนวน" },
  count: { t: "ตรวจนับสต็อก", btn: "บันทึกยอดนับ", q: "นับได้จริง" }, out: { t: "เบิกใช้", btn: "บันทึกเบิก", q: "จำนวน" } };
async function stockBatchModal(kind, preId, after) {
  let items; try { items = (await loadStockItems(true)).filter(i => i.active); } catch (e) { return toast(e.message, "bad"); }
  if (!items.length) return toast("ยังไม่มีสินค้า — เพิ่มสินค้าก่อน", "bad");
  const K = BATCH[kind], sel = [], st = { cat: "", q: "" };
  const add = id => { if (!sel.some(l => l.id === id)) { const it = items.find(i => i.id === id); sel.push({ id, qty: "", unit: prefU(it, kind), price: "" }); } };
  if (preId && items.some(i => i.id === preId)) add(preId);
  const needAppr = kind !== "out" && !approver("stock");
  const m = openModal({ title: K.t, size: "xl", sticky: true, body: `
    ${kind === "in" ? `<div class="info-box" style="margin-bottom:12px">แตะสินค้าด้านล่างเพื่อเพิ่ม แล้วใส่จำนวน · เลือกหน่วย (เช่น ถุง / ลัง) · ราคาต่อหน่วยที่เลือก — ระบบแปลงเป็นหน่วยหลักและคิดต้นทุนให้เอง${needAppr ? " · <b>รายการนี้จะรอผู้จัดการอนุมัติ</b>" : ""}<br><span class="small">ถ้าเป็นการซื้อของ แนะนำบันทึกที่ “รายจ่าย” แล้วผูกสต็อก หรือใช้แท็บ “รายการที่จะซื้อ” จะได้ทั้งบัญชีและสต็อก</span></div>` : ""}
    ${kind === "count" ? `<div class="info-box" style="margin-bottom:12px">ใส่จำนวนที่นับได้จริง (เลือกหน่วยได้) ระบบจะปรับยอดคงเหลือให้ตรง และบันทึกส่วนต่างไว้${needAppr ? " · <b>รออนุมัติ</b>" : ""}</div>` : ""}
    ${kind === "waste" && needAppr ? `<div class="info-box" style="margin-bottom:12px">รายการของเสียจะรอผู้จัดการอนุมัติก่อนตัดยอด</div>` : ""}
    <div class="grid g2"><label class="field"><span>วันที่</span><input type="date" class="input" name="date" value="${today()}"></label><label class="field"><span>หมายเหตุ</span><input class="input" name="note" placeholder="${kind === "in" ? "เช่น ซื้อจากแม็คโคร" : kind === "waste" ? "เช่น เน่าเสีย หมดอายุ" : kind === "count" ? "เช่น นับสิ้นเดือน" : "เช่น เบิกเข้าครัว"}"></label></div>
    <div class="section-t" style="margin-top:14px">รายการที่เลือก <span class="muted" data-seln></span></div><div data-sel></div>
    <div class="section-t" style="margin-top:14px">แตะสินค้าเพื่อเพิ่ม</div>
    <div class="search" style="max-width:none;margin-bottom:8px">${icon("search", "")}<input class="input" data-bq placeholder="ค้นหาสินค้า"></div>
    <div class="cat-chips" data-bcats></div><div class="bt-grid" data-bgrid></div>`,
    foot: `${kind === "in" ? `<div class="left bold" data-btotal></div>` : ""}<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} ${K.btn}</button>` });
  const el = m.el;
  const totalOf = () => sel.reduce((a, l) => { const it = items.find(i => i.id === l.id); const pr = l.price === "" ? it.avgCost * ufOf(it, l.unit) : num(l.price); return a + num(l.qty) * pr; }, 0);
  const drawTotal = () => { const t = $("[data-btotal]", el); if (t) t.textContent = sel.length ? "รวม " + baht(totalOf()) : ""; };
  const lineInfo = l => { const it = items.find(i => i.id === l.id), f = ufOf(it, l.unit), bq = num(l.qty) * f;
    if (kind === "count") return l.qty === "" ? `ในระบบ ${qtyTxt(it, it.qty)}` : `ในระบบ ${fmtQ(it.qty)} → ต่าง <b class="${bq - it.qty < 0 ? "neg" : "pos"}">${bq - it.qty > 0 ? "+" : ""}${fmtQ(bq - it.qty)}</b> ${esc(it.unit)}`;
    if (kind === "in") { const pr = l.price === "" ? it.avgCost * f : num(l.price); return `${f !== 1 && l.qty !== "" ? `= ${fmtQ(bq)} ${esc(it.unit)} · ` : ""}${pr ? `ทุน ${fmt(pr / f)} / ${esc(it.unit)} · ` : ""}รวม <b>${fmt(num(l.qty) * pr)}</b>`; }
    const over = bq > it.qty + 1e-9; return `${f !== 1 && l.qty !== "" ? `= ${fmtQ(bq)} ${esc(it.unit)} · ` : ""}<span class="${over ? "neg" : ""}">เหลือ ${qtyTxt(it, it.qty)}${over ? " — ไม่พอ" : ""}</span>`; };
  const drawSel = () => {
    $("[data-seln]", el).textContent = sel.length ? `(${sel.length})` : "";
    $("[data-sel]", el).innerHTML = sel.length ? sel.map((l, k) => { const it = items.find(i => i.id === l.id); const f = ufOf(it, l.unit);
      return `<div class="bt-row" data-k="${k}"><div class="bt-top">${it.photoV ? `<span class="q-ph" style="background-image:url('${stockPhoto(it)}')"></span>` : ""}<div class="grow"><b>${esc(it.name)}</b><div class="muted small">${esc(it.category || NOCAT)} · เหลือ ${qtyTxt(it, it.qty)}${unitsHint(it) ? " · " + esc(unitsHint(it)) : ""}</div></div><button type="button" class="btn ghost sm icon" data-brm title="เอาออก">${icon("x")}</button></div>
        <div class="bt-in"><input class="input num" data-bqty inputmode="decimal" value="${esc(l.qty)}" placeholder="${K.q}">${unitSel(it, l.unit, "data-bu")}
          ${kind === "in" ? `<span class="muted">×</span><input class="input num" data-bpr inputmode="decimal" value="${esc(l.price)}" placeholder="${fmt(it.avgCost * f)}" title="ราคาต่อ ${esc(l.unit)}"><span class="muted small" data-bpu>/ ${esc(l.unit || it.unit)}</span>` : ""}</div>
        ${kind === "in" ? (l.pack ? `<div class="pk-chip" data-bpk>📦 ${packTxt(l.pack)} <span class="pk-ed">แก้</span></div>` : `<button type="button" class="pk-add" data-bpk>${icon("plus")} หน่วยแพ็ค <span class="muted">(ถุง × กก.)</span></button>`) : ""}
        <div class="small muted" data-binfo>${lineInfo(l)}</div></div>`; }).join("") : `<div class="muted small" style="padding:6px 2px">ยังไม่ได้เลือก — แตะการ์ดสินค้าด้านล่าง</div>`;
    $$(".bt-row", el).forEach(r => { const k = +r.dataset.k, l = sel[k], it = items.find(i => i.id === l.id);
      const upd = () => { $("[data-binfo]", r).innerHTML = lineInfo(l); drawTotal(); };
      $("[data-bqty]", r).oninput = e => { l.qty = e.target.value; upd(); };
      if (l.pack) { [$("[data-bqty]", r), $("[data-bpr]", r)].forEach(x => { if (x) { x.readOnly = true; x.dataset.dv = ""; x.tabIndex = -1; } }); const bu0 = $("[data-bu]", r); if (bu0) { bu0.disabled = true; bu0.dataset.dv = ""; bu0.hidden = true; } const pu0 = $("[data-bpu]", r); if (pu0) pu0.textContent = "/ " + l.pack.sub; }
      const bpk = $("[data-bpk]", r); if (bpk) bpk.onclick = async () => { const x = await packModal(l.pack, it, it.name); if (!x) return;
        if (x === "remove") delete l.pack; else { l.pack = x; l.qty = String(packQty(x)); l.unit = x.sub; l.price = String(x.price); } drawSel(); };
      const bu = $("[data-bu]", r); if (bu && lockU(it, kind) && !l.pack) { bu.disabled = true; bu.title = "บังคับใช้หน่วยนี้ (ตั้งที่แก้ไขสินค้า)"; }
      if (bu) bu.onchange = () => { l.unit = bu.value; const pr = $("[data-bpr]", r); if (pr) pr.placeholder = fmt(it.avgCost * ufOf(it, l.unit)); const pu = $("[data-bpu]", r); if (pu) pu.textContent = "/ " + l.unit; upd(); };
      const pr = $("[data-bpr]", r); if (pr) pr.oninput = e => { l.price = e.target.value; upd(); };
      $("[data-brm]", r).onclick = () => { sel.splice(k, 1); drawSel(); drawGrid(); }; });
    drawTotal();
  };
  const drawGrid = () => {
    const q = st.q.toLowerCase();
    const cats = stockCats(items), cnt = n => items.filter(i => (i.category || NOCAT) === n).length, lowN = items.filter(i => i.low || i.qty <= 0).length;
    $("[data-bcats]", el).innerHTML = `<button data-bc="" class="${!st.cat ? "on" : ""}">ทั้งหมด <span>${items.length}</span></button>${cats.map(n => `<button data-bc="${esc(n)}" class="${st.cat === n ? "on" : ""}">${esc(n)} <span>${cnt(n)}</span></button>`).join("")}${lowN ? `<button data-bc="__low" class="low ${st.cat === "__low" ? "on" : ""}">⚠ ใกล้หมด <span>${lowN}</span></button>` : ""}`;
    $$("[data-bc]", el).forEach(b => { b.onclick = () => { st.cat = b.dataset.bc; drawGrid(); }; });
    const show = items.filter(i => (!q || (i.name + " " + i.sku).toLowerCase().includes(q)) && (!st.cat || (st.cat === "__low" ? (i.low || i.qty <= 0) : (i.category || NOCAT) === st.cat)));
    const groups = stockCats(show).map(n => ({ n, list: show.filter(i => (i.category || NOCAT) === n) }));
    $("[data-bgrid]", el).innerHTML = show.length ? groups.map(g => `<div class="q-gh">${esc(g.n)} <span>${g.list.length}</span></div><div class="q-grid">${g.list.map(i => { const on = sel.some(l => l.id === i.id);
      return `<button type="button" class="q-item bt-card ${i.qty <= 0 ? "out" : i.low ? "low" : ""} ${on ? "sel" : ""}" data-bi="${i.id}">${i.photoV ? `<div class="q-head"><span class="q-ph" style="background-image:url('${stockPhoto(i)}')"></span><div class="q-name">${esc(i.name)}</div></div>` : `<div class="q-name">${esc(i.name)}</div>`}
        <div class="q-left">เหลือ ${qtyTxt(i, i.qty, 1)}</div><div class="q-tap">${on ? "✓ เลือกแล้ว" : "+ แตะเพื่อเพิ่ม"}</div></button>`; }).join("")}</div>`).join("") : emptyBox("ไม่พบสินค้า", "stock");
    $$("[data-bi]", el).forEach(b => { b.onclick = () => { const id = b.dataset.bi; const k = sel.findIndex(l => l.id === id);
      if (k < 0) { add(id); drawSel(); drawGrid(); const rows = $$(".bt-row", el); const r = rows[rows.length - 1]; if (r) { r.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => $("[data-bqty]", r).focus({ preventScroll: true }), 250); } }
      else { const r = $$(".bt-row", el)[k]; if (r) { r.scrollIntoView({ block: "center", behavior: "smooth" }); r.classList.add("flash"); setTimeout(() => r.classList.remove("flash"), 800); } } }; });
  };
  $("[data-bq]", el).oninput = debounce(e => { st.q = e.target.value; drawGrid(); }, 150);
  drawSel(); drawGrid();
  const ok = $("[data-ok]", el); ok.onclick = () => withBtn(ok, async () => {
    const lines = sel.filter(l => kind === "count" ? l.qty !== "" : num(l.qty) > 0).map(l => { const it = items.find(i => i.id === l.id);
      return { itemId: l.id, qty: num(l.qty), unit: l.unit, unitCost: kind === "in" ? (l.price === "" ? r2(it.avgCost * ufOf(it, l.unit)) : num(l.price)) : undefined, pack: kind === "in" && l.pack ? l.pack : undefined }; });
    if (!lines.length) throw new Error("กรุณาเลือกสินค้าและใส่จำนวน");
    const r = await bapi("POST", "/stock/moves", { kind, date: $("[name=date]", el).value, note: $("[name=note]", el).value, lines });
    S.stockItems = null; m.close(); toast(r.pending ? "ส่งรออนุมัติแล้ว " + lines.length + " รายการ" : "บันทึกแล้ว " + lines.length + " รายการ"); after();
  }).catch(() => {});
}
async function stockMoveModal(kind, itemId, after) {
  const items = (await loadStockItems()).filter(i => i.active);
  if (!items.length) return toast("ยังไม่มีสินค้า — เพิ่มสินค้าก่อน", "bad");
  const lines = [{ itemId: itemId || "", qty: "", unitCost: "" }];
  const itemOpts = sel => `<option value="">— เลือกสินค้า —</option>` + items.map(i => opt(i.id, i.name + " · เหลือ " + qtyTxt(i, i.qty).replace(/<[^>]+>/g, ""), i.id === sel)).join("");
  const lineRow = (l, i) => { const it = items.find(x => x.id === l.itemId); return `<tr data-i="${i}"><td class="c-name"><select class="input sm" data-f="itemId">${itemOpts(l.itemId)}</select></td>
    <td style="width:130px"><input class="input sm num" data-f="qty" value="${esc(l.qty)}" inputmode="decimal" placeholder="${kind === "count" ? "ยอดนับจริง" : "จำนวน"}"></td>
    ${kind === "in" ? `<td style="width:130px"><input class="input sm num" data-f="unitCost" value="${esc(l.unitCost)}" inputmode="decimal" placeholder="${it ? fmt(it.avgCost) : "0.00"}"></td>` : ""}
    <td class="small muted" style="width:150px;padding-top:12px" data-info>${it ? (kind === "count" ? "ในระบบ " + fmtQ(it.qty) + (l.qty !== "" ? ` → ต่าง <b>${fmtQ(num(l.qty) - it.qty)}</b>` : "") : "คงเหลือ " + qtyTxt(it, it.qty)) : ""}</td>
    <td style="width:36px"><button class="btn ghost sm icon" data-rm>${icon("trash")}</button></td></tr>`; };
  const m = openModal({ title: MOVE[kind].th + "สินค้า", size: "lg", sticky: true, body: `
    ${kind === "in" ? `<div class="info-box" style="margin-bottom:14px">ใช้สำหรับรับของเข้าที่ไม่ได้บันทึกเป็นรายจ่าย (เช่น ยอดยกมา โอนจากที่อื่น) — ถ้าซื้อของ แนะนำให้บันทึกที่ “รายจ่าย” แล้วผูกสต็อก จะได้ทั้งบัญชีและสต็อกในครั้งเดียว</div>` : ""}
    ${kind === "count" ? `<div class="info-box" style="margin-bottom:14px">ใส่จำนวนที่นับได้จริง ระบบจะปรับยอดคงเหลือให้ตรง และบันทึกส่วนต่างไว้เป็นประวัติ</div>` : ""}
    <div class="grid g2"><label class="field"><span>วันที่</span><input type="date" class="input" name="date" value="${today()}"></label><label class="field"><span>หมายเหตุ</span><input class="input" name="note" placeholder="${kind === "out" ? "เช่น เบิกเข้าครัวรอบเช้า" : kind === "waste" ? "เช่น เน่าเสีย หมดอายุ" : ""}"></label></div>
    <table class="doc-lines" style="margin-top:14px"><thead><tr><th>สินค้า</th><th class="num">${kind === "count" ? "นับได้จริง" : "จำนวน"}</th>${kind === "in" ? '<th class="num">ต้นทุน/หน่วย</th>' : ""}<th></th><th></th></tr></thead><tbody data-lines></tbody></table>
    <button class="btn sm" style="margin-top:10px" data-add>${icon("plus")} เพิ่มรายการ</button>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-save>${icon("check")} บันทึก${MOVE[kind].th}</button>` });
  const el = m.el;
  const draw = () => { $("[data-lines]", el).innerHTML = lines.map(lineRow).join("");
    $$("tr[data-i]", el).forEach(tr => { const i = +tr.dataset.i;
      $$("[data-f]", tr).forEach(inp => { inp[inp.tagName === "SELECT" ? "onchange" : "oninput"] = () => { lines[i][inp.dataset.f] = inp.value; if (inp.tagName === "SELECT" || kind === "count") { const pos = inp.selectionStart; draw(); const n = $(`tr[data-i="${i}"] [data-f=${inp.dataset.f}]`, el); if (n) { n.focus(); if (pos != null && n.setSelectionRange) try { n.setSelectionRange(pos, pos); } catch (e) {} } } }; });
      $("[data-rm]", tr).onclick = () => { lines.splice(i, 1); if (!lines.length) lines.push({ itemId: "", qty: "", unitCost: "" }); draw(); }; }); };
  $("[data-add]", el).onclick = () => { lines.push({ itemId: "", qty: "", unitCost: "" }); draw(); };
  draw();
  const sv = $("[data-save]", el);
  sv.onclick = () => withBtn(sv, async () => {
    const ls = lines.filter(l => l.itemId).map(l => ({ itemId: l.itemId, qty: num(l.qty, NaN), unitCost: l.unitCost === "" ? (items.find(x => x.id === l.itemId) || {}).avgCost : num(l.unitCost) }));
    if (!ls.length) throw new Error("กรุณาเลือกสินค้า");
    const r = await bapi("POST", "/stock/moves", { kind, date: $("[name=date]", el).value, note: $("[name=note]", el).value, lines: ls });
    S.stockItems = null; toast(r.pending ? "บันทึก" + MOVE[kind].th + "แล้ว · รอผู้อนุมัติ (ยอดยังไม่เปลี่ยน)" : "บันทึก" + MOVE[kind].th + "แล้ว"); m.close(); after();
  }).catch(() => {});
}

/* ---------- employees ---------- */
BRANCH_PAGES.employees = { title: () => "พนักงาน", async render(c) {
  const self = this;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>พนักงาน</h2><div class="muted small">ข้อมูลพนักงานและอัตราค่าจ้างของสาขา ใช้คำนวณเงินเดือนอัตโนมัติ · ตั้ง PIN ให้พนักงานเพื่อใช้เช็คอินเข้างาน</div></div>${canEdit("employees") ? `<button class="btn primary" data-new>${icon("plus")} เพิ่มพนักงาน</button>` : ""}</div><div class="card"><div class="tbl-wrap" data-tbl><div class="boot" style="height:160px"><div class="spinner"></div></div></div></div>`;
  if ($("[data-new]", c)) $("[data-new]", c).onclick = () => empModal(null, () => self.render(c));
  const er = await bapi("GET", "/employees"); const emps = S.emps = er.employees; S.empMeta = { menus: er.menus || [], my: er.myPerms || { menus: {}, approve: {} } };
  $("[data-tbl]", c).innerHTML = emps.length ? `<table class="tbl"><thead><tr><th>รหัส</th><th>ชื่อ-สกุล</th><th>ตำแหน่ง</th><th>รูปแบบค่าจ้าง</th><th class="num">อัตรา</th><th>ประกันสังคม</th><th>บัญชีรับเงิน</th><th>PIN</th><th>เข้าใช้ระบบ</th><th>สถานะ</th></tr></thead><tbody>
    ${emps.map(e => `<tr class="click" data-id="${e.id}" style="${e.active ? "" : "opacity:.55"}"><td class="muted">${esc(e.code)}</td><td><div class="d-cell">${empAvatar(e)}<div><div class="bold">${esc(e.name)}${e.nickname ? ` <span class="muted">(${esc(e.nickname)})</span>` : ""}</div><div class="muted small">${e.startDate ? "เริ่มงาน " + thDate(e.startDate, true) : ""}${e.fileCount ? ` · ${icon("clip", "").replace("<svg", '<svg style="width:12px;height:12px;vertical-align:-2px"')} เอกสาร ${e.fileCount}` : ""}</div></div></div></td>
      <td>${esc(e.position || "-")}</td><td>${e.payType === "daily" ? "รายวัน" : "รายเดือน"}${e.onPayroll === false ? `<div><span class="chip plain">ไม่รับเงินเดือน</span></div>` : ""}</td><td class="num bold">${baht(e.rate)}<span class="muted small">/${e.payType === "daily" ? "วัน" : "เดือน"}</span></td>
      <td>${e.sso ? `<span class="chip blue">หักประกันสังคม</span>` : `<span class="chip">ไม่หัก</span>`}</td><td class="small">${esc(e.bankName)} ${esc(e.bankAccount)}</td><td>${e.hasPin ? `<span class="chip good plain">ตั้งแล้ว</span>` : `<span class="chip plain">ยังไม่ตั้ง</span>`}</td><td>${e.access && e.access.enabled ? `<span class="chip blue plain">เปิด</span>` : `<span class="muted small">—</span>`}</td><td>${e.active ? `<span class="chip good">ทำงานอยู่</span>` : `<span class="chip">ลาออก / ปิด</span>`}</td></tr>`).join("")}</tbody></table>`
    : emptyBox("ยังไม่มีพนักงาน — กด “เพิ่มพนักงาน”", "users");
  $$("tr[data-id]", c).forEach(tr => { tr.onclick = () => empModal(emps.find(e => e.id === tr.dataset.id), () => self.render(c)); });
} };
const EMP_DOC_TYPES = ["บัตรประชาชน", "ทะเบียนบ้าน", "สัญญาจ้าง", "ใบรับรองแพทย์", "สมุดบัญชีธนาคาร", "ใบอนุญาตทำงาน", "วุฒิการศึกษา", "อื่นๆ"];
async function bindEmpDocs(root, e, ced) {
  const box = $("[data-edocs]", root); if (!box) return;
  let files = [];
  const draw = () => {
    if (!files.length) { box.innerHTML = `<div class="muted small">ยังไม่มีเอกสาร</div>`; return; }
    box.innerHTML = `<div class="file-grid">${files.map(f => { const img = /^image/.test(f.mime);
      return `<div class="file-tile"><div class="th" data-edv="${f.id}" style="${img ? `background-image:url('${authUrl("/emp-files/" + f.id)}')` : ""}">${img ? "" : icon("file")}</div><div class="fn"><b>${esc(f.docType)}</b><br><span class="muted">${thDate(new Date(f.createdAt).toISOString().slice(0, 10), true)}</span></div>${ced ? `<button class="rm" data-edrm="${f.id}" title="ลบเอกสาร">×</button>` : ""}</div>`; }).join("")}</div>`;
    const imgs = files.filter(f => /^image/.test(f.mime));
    $$("[data-edv]", box).forEach(t => { t.onclick = () => { const f = files.find(x => x.id === t.dataset.edv);
      if (/^image/.test(f.mime)) lightbox(imgs.map(x => ({ url: authUrl("/emp-files/" + x.id), name: x.docType + " · " + x.filename })), imgs.indexOf(f)); else window.open(authUrl("/emp-files/" + f.id), "_blank"); }; });
    $$("[data-edrm]", box).forEach(b => { b.onclick = async () => { const f = files.find(x => x.id === b.dataset.edrm);
      if (!await confirmBox(`ลบเอกสาร “${f.docType}” ของ ${e.name}?`, { danger: true, okText: "ลบเอกสาร" })) return;
      try { await bapi("DELETE", "/emp-files/" + f.id); toast("ลบเอกสารแล้ว"); await load(); } catch (er) { toast(er.message, "bad"); } }; });
  };
  const load = async () => { try { files = (await bapi("GET", "/employees/" + e.id + "/files")).files; draw(); } catch (er) { box.innerHTML = `<div class="muted small">${esc(er.message)}</div>`; } };
  const inp = $("[data-edfile]", root);
  if (inp) inp.onchange = async ev => {
    const list = [...ev.target.files]; ev.target.value = ""; if (!list.length) return;
    const docType = $("[data-edtype]", root).value; const lbl = inp.parentElement; lbl.classList.add("disabled");
    try { for (const file of list) { if (file.size > 12 * 1024 * 1024) { toast(file.name + " ใหญ่เกินไป", "bad"); continue; }
        const r = await fileToB64(file, 2000); await bapi("POST", "/employees/" + e.id + "/files", { docType, filename: r.filename, mime: r.mime || "image/jpeg", data: r.data }); }
      toast("แนบเอกสารแล้ว"); await load(); } catch (er) { toast(er.message, "bad"); } finally { lbl.classList.remove("disabled"); }
  };
  load();
}
function empModal(e, after) {
  const isNew = !e; e = e || { code: "", name: "", nickname: "", position: "", phone: "", idCard: "", bankName: "", bankAccount: "", startDate: "", payType: "monthly", rate: "", sso: true, note: "", active: true };
  const ced = canEdit("employees");
  const m = openModal({ title: isNew ? "เพิ่มพนักงาน" : "ข้อมูลพนักงาน", size: "lg", body: `${ced ? `<div style="margin-bottom:14px">${photoBox(e.photoV ? empPhoto(e) : "", "รูปโปรไฟล์พนักงาน", true)}</div>` : (e.photoV ? `<div class="emp-ph-big" style="background-image:url('${empPhoto(e)}')"></div>` : "")}<div class="grid g3">
    <label class="field"><span>รหัสพนักงาน</span><input class="input" name="code" value="${esc(e.code)}" placeholder="ว่าง = สร้างให้อัตโนมัติ"></label>
    <label class="field"><span>ชื่อ-นามสกุล <em>*</em></span><input class="input" name="name" value="${esc(e.name)}"></label>
    <label class="field"><span>ชื่อเล่น</span><input class="input" name="nickname" value="${esc(e.nickname)}"></label>
    <label class="field"><span>ตำแหน่ง</span><input class="input" name="position" value="${esc(e.position)}" placeholder="เช่น พ่อครัว, พนักงานเสิร์ฟ"></label>
    <label class="field"><span>เบอร์โทร</span><input class="input" name="phone" value="${esc(e.phone)}"></label>
    <label class="field"><span>วันที่เริ่มงาน</span><input type="date" class="input" name="startDate" value="${esc(e.startDate)}"></label></div>
    <div class="section-t" style="margin-top:18px">ค่าจ้าง</div><div class="grid g3">
    <label class="field"><span>รูปแบบค่าจ้าง</span><select class="input" name="payType">${opt("monthly", "รายเดือน", e.payType === "monthly")}${opt("daily", "รายวัน", e.payType === "daily")}</select></label>
    <label class="field"><span data-ratelbl>อัตรา (บาท/${e.payType === "daily" ? "วัน" : "เดือน"}) <em>*</em></span><input class="input num" name="rate" value="${esc(e.rate)}" inputmode="decimal"></label>
    <label class="field"><span>ประกันสังคม</span><label class="check" style="height:38px"><input type="checkbox" name="sso" ${e.sso ? "checked" : ""}> หักเงินสมทบ ${S.binfo.sso.rate}%</label></label></div>
    <label class="check chip-check" style="margin-top:10px"><input type="checkbox" name="onPayroll" ${e.onPayroll !== false ? "checked" : ""}> <b>รับเงินเดือนผ่านระบบ</b> — มีชื่อในงวดเงินเดือน/สลิป <span class="muted small">(เอาติ๊กออก = ไม่มีชื่อตอนทำเงินเดือน แต่ยังลงเวลา/เบิก/ลาได้)</span></label>
    <div class="section-t" style="margin-top:18px">ข้อมูลสำหรับสลิป / โอนเงิน</div><div class="grid g3">
    <label class="field"><span>เลขบัตรประชาชน</span><input class="input" name="idCard" value="${esc(e.idCard)}" inputmode="numeric" maxlength="17"></label>
    <label class="field"><span>ธนาคาร</span><input class="input" name="bankName" value="${esc(e.bankName)}" list="bank-dl"><datalist id="bank-dl">${["กสิกรไทย", "ไทยพาณิชย์", "กรุงเทพ", "กรุงไทย", "กรุงศรีอยุธยา", "ทหารไทยธนชาต (ttb)", "ออมสิน", "ธ.ก.ส.", "พร้อมเพย์"].map(n => opt(n)).join("")}</datalist></label>
    <label class="field"><span>เลขที่บัญชี</span><input class="input" name="bankAccount" value="${esc(e.bankAccount)}"></label></div>
    <div class="section-t" style="margin-top:18px">PIN (ใช้เข้าระบบ + เช็คอินเข้า-ออกงาน)</div><div class="grid g3">
    <label class="field"><span>${e.hasPin ? "ตั้ง PIN ใหม่ (เว้นว่าง = ใช้ PIN เดิม)" : "PIN 4-6 หลัก"}</span><input class="input" name="pin" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="${e.hasPin ? "••••" : "เช่น 1234"}"></label>
    <div class="field" style="align-self:end">${e.hasPin ? `<label class="check" style="height:38px"><input type="checkbox" name="clearPin"> ลบ PIN (ปิดการเช็คอินของคนนี้)</label>` : `<div class="field-hint">พนักงานใช้ PIN นี้กดเข้าระบบ และยืนยันตอนเช็คอินบนมือถือ</div>`}</div></div>
    ${ced && S.empMeta ? `<div class="section-t" style="margin-top:18px">สิทธิ์เข้าใช้ระบบ</div>
      <label class="check chip-check"><input type="checkbox" data-acc ${e.access && e.access.enabled ? "checked" : ""}> เปิดให้เข้าใช้ระบบ — ชื่อจะขึ้นที่หน้าเข้าสาขา แตะชื่อแล้วกด PIN</label>
      <div data-accbox style="margin-top:10px"><div class="row wrap" style="margin-bottom:10px"><span class="muted small">ชุดสำเร็จรูป:</span>${Object.keys(PERM_PRESETS).map(k => `<button type="button" class="btn sm" data-preset="${k}">${PERM_PRESETS[k][0]}</button>`).join("")}</div>
        <div class="perm-grid" data-perms></div>
        <div class="row wrap" style="margin-top:10px"><label class="check chip-check"><input type="checkbox" data-ap="approveStock" ${e.access && e.access.approveStock ? "checked" : ""}> อนุมัติสต็อก</label><label class="check chip-check"><input type="checkbox" data-ap="approveLeave" ${e.access && e.access.approveLeave ? "checked" : ""}> อนุมัติการลา</label><label class="check chip-check"><input type="checkbox" data-ap="approveAdvance" ${e.access && e.access.approveAdvance ? "checked" : ""}> อนุมัติเบิกเงิน</label></div></div>` : ""}
    <label class="field" style="margin-top:14px"><span>หมายเหตุ</span><input class="input" name="note" value="${esc(e.note)}"></label>
    <div class="section-t" style="margin-top:18px">เอกสารพนักงาน</div>
    ${isNew ? `<div class="muted small">บันทึกข้อมูลพนักงานก่อน แล้วเปิดอีกครั้งเพื่อแนบเอกสาร (บัตรประชาชน สัญญาจ้าง ฯลฯ)</div>` : `<div data-edocs><div class="muted small">กำลังโหลด…</div></div>
      ${ced ? `<div class="row wrap" style="gap:8px;margin-top:10px"><select class="input sm" style="width:auto" data-edtype>${EMP_DOC_TYPES.map(n => opt(n)).join("")}</select>
        <label class="btn sm">${icon("upload", "")} แนบเอกสาร / ถ่ายรูป<input type="file" accept="image/*,application/pdf" multiple data-edfile hidden></label><span class="muted small">รูปภาพหรือ PDF ไม่เกิน 8MB</span></div>` : ""}`}`,
    foot: !canEdit("employees") ? `<button class="btn" data-close>ปิด</button>` : `${isNew ? "" : `<div class="left"><button class="btn danger" data-del>${icon("trash")} ลบ</button><button class="btn" data-act>${e.active ? "ปิดใช้งาน (ลาออก)" : "เปิดใช้งานอีกครั้ง"}</button></div>`}<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-save>${icon("check")} บันทึก</button>` });
  const getPhoto = ced ? bindPhotoBox(m.el) : () => undefined;
  if (!isNew) bindEmpDocs(m.el, e, ced);
  const bigPh = $(".emp-ph-big", m.el); if (bigPh) bigPh.onclick = () => lightbox([{ url: empPhoto(e), name: e.name }], 0);
  // สิทธิ์เข้าใช้ระบบ (ให้ได้ไม่เกินสิทธิ์ของคนที่ตั้ง)
  const accChk = $("[data-acc]", m.el), perms = { ...((e.access && e.access.perms) || {}) };
  if (accChk) { const meta = S.empMeta, my = meta.my, LVc = { none: 0, view: 1, edit: 2 }, capOk = (k, v) => my.full || LVc[v] <= LVc[(my.menus || {})[k] || "none"];
    const lv = [["none", "ไม่เห็น"], ["view", "ดูอย่างเดียว"], ["edit", "แก้ไขได้"]];
    const drawPerms = () => { $("[data-perms]", m.el).innerHTML = meta.menus.map(x => `<div class="perm-row"><div class="grow">${esc(x.label)}</div><div class="seg">${lv.map(([k, l]) => `<button type="button" data-pk="${x.key}" data-pv="${k}" class="${(perms[x.key] || "none") === k ? "on " + k : ""}" ${capOk(x.key, k) ? "" : "disabled"}>${l}</button>`).join("")}</div></div>`).join("");
      $$("[data-pk]", m.el).forEach(b => { b.onclick = () => { perms[b.dataset.pk] = b.dataset.pv; drawPerms(); }; }); };
    drawPerms();
    $$("[data-ap]", m.el).forEach(x => { const k = { approveStock: "stock", approveLeave: "leave", approveAdvance: "advance" }[x.dataset.ap]; if (!my.full && !(my.approve || {})[k]) { x.disabled = true; x.parentElement.style.opacity = ".5"; } });
    $$("[data-preset]", m.el).forEach(b => { b.onclick = () => { const p = PERM_PRESETS[b.dataset.preset]; Object.keys(perms).forEach(k => delete perms[k]); Object.entries(p[1](meta.menus)).forEach(([k, v]) => { if (capOk(k, v)) perms[k] = v; });
      [["approveStock", "s"], ["approveLeave", "l"], ["approveAdvance", "a"]].forEach(([n, f]) => { const x = $(`[data-ap=${n}]`, m.el); if (!x.disabled) x.checked = !!p[2][f]; }); drawPerms(); }; });
    const sync = () => { $("[data-accbox]", m.el).hidden = !accChk.checked; }; accChk.onchange = sync; sync(); }
  $("[name=payType]", m.el).onchange = ev => { $("[data-ratelbl]", m.el).innerHTML = `อัตรา (บาท/${ev.target.value === "daily" ? "วัน" : "เดือน"}) <em>*</em>`; };
  const sv = $("[data-save]", m.el);
  if (!sv) return;
  sv.onclick = () => withBtn(sv, async () => { const f = formData(m.el); f.rate = num(f.rate, NaN); if (!isFinite(f.rate)) throw new Error("กรุณาใส่อัตราค่าจ้าง");
    f.pin = String(f.pin || "").trim(); if (f.pin && !/^\d{4,6}$/.test(f.pin)) throw new Error("PIN ต้องเป็นตัวเลข 4-6 หลัก");
    const pv = getPhoto(); if (pv !== undefined) f.photo = pv;
    if (accChk) { f.access = { enabled: accChk.checked, perms, ...Object.fromEntries($$("[data-ap]", m.el).map(x => [x.dataset.ap, x.checked])) };
      if (accChk.checked && !f.pin && (!e.hasPin || f.clearPin)) throw new Error("เปิดเข้าใช้ระบบแล้ว กรุณาตั้ง PIN ให้พนักงาน (ใช้กดเข้าระบบ)"); }
    if (isNew) await bapi("POST", "/employees", f); else await bapi("PUT", "/employees/" + e.id, f); toast("บันทึกข้อมูลพนักงานแล้ว"); m.close(); after(); }).catch(() => {});
  const act = $("[data-act]", m.el); if (act) act.onclick = async () => { await bapi("PUT", "/employees/" + e.id, { active: !e.active }); toast("อัปเดตสถานะแล้ว"); m.close(); after(); };
  const del = $("[data-del]", m.el); if (del) del.onclick = async () => { if (!await confirmBox("ลบพนักงาน " + e.name + "?", { danger: true, okText: "ลบ" })) return; try { await bapi("DELETE", "/employees/" + e.id); toast("ลบแล้ว"); m.close(); after(); } catch (err) { toast(err.message, "bad"); } };
}

/* ---------- payroll ---------- */
function ssoCalc(wage, enabled) { const s = S.binfo.sso; if (!enabled || wage <= 0) return 0; return Math.round(Math.min(Math.max(wage, s.min), s.max) * s.rate / 100); }
function daysIn(p) { const [y, m] = p.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
function calcPay(it) { // ต้องตรงกับ calcPayItem ฝั่งเซิร์ฟเวอร์
  const rate = r2(num(it.rate)), wd = r2(num(it.workDays)), base = it.payType === "daily" ? r2(rate * wd) : rate;
  const otRate = it.otRate === "" || it.otRate == null ? (it.payType === "daily" ? rate / 8 * 1.5 : rate / 30 / 8 * 1.5) : num(it.otRate);
  const otAmount = r2(r2(num(it.otHours)) * r2(otRate));
  const gross = r2(base + otAmount + num(it.allowance) + num(it.bonus) + num(it.otherIncome));
  const ssoAuto = ssoCalc(r2(base + otAmount + num(it.allowance) - num(it.absentDeduct)), it.emp.sso !== false);
  const sso = it.ssoOverride !== "" && it.ssoOverride != null ? r2(num(it.ssoOverride)) : ssoAuto;
  const totalDeduct = r2(sso + num(it.tax) + num(it.advance) + num(it.absentDeduct) + num(it.otherDeduct));
  return { base, otRate: r2(otRate), otAmount, gross, sso, ssoAuto, totalDeduct, net: r2(gross - totalDeduct) };
}
BRANCH_PAGES.payroll = { title: rest => rest && rest[0] ? "งวดเงินเดือน" : "เงินเดือน & สลิป", nav: "payroll", async render(c, rest) {
  if (rest && rest[0]) return payrollRun(c, rest[0]);
  const self = this;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>เงินเดือน & สลิปเงินเดือน</h2><div class="muted small">สร้างงวด → กด “ดึงข้อมูลอัตโนมัติ” (วันทำงาน/ขาด-ลา/เบิกล่วงหน้า) → ปรับ OT/เบี้ยเลี้ยง → กด “จ่ายเงินเดือน” ระบบลงรายจ่ายให้อัตโนมัติ</div></div>${canEdit("payroll") ? `<button class="btn primary" data-new>${icon("plus")} สร้างงวดเงินเดือน</button>` : ""}</div><div class="card"><div class="tbl-wrap" data-tbl><div class="boot" style="height:160px"><div class="spinner"></div></div></div></div>`;
  if ($("[data-new]", c)) $("[data-new]", c).onclick = () => {
    const p = today().slice(0, 7);
    const m = openModal({ title: "สร้างงวดเงินเดือน", body: `<div class="grid g2"><label class="field"><span>งวดเดือน</span><input type="month" class="input" name="period" value="${p}"></label><label class="field"><span>วันที่จ่าย</span><input type="date" class="input" name="payDate" value="${monthEnd(p)}"></label></div>
      <label class="field" style="margin-top:14px"><span>ชื่องวด (ไม่บังคับ)</span><input class="input" name="title" placeholder="เช่น เงินเดือน, ค่าแรงครึ่งเดือนแรก"></label><div class="field-hint" style="margin-top:10px">ระบบจะดึงพนักงานที่ทำงานอยู่ทั้งหมดพร้อมอัตราค่าจ้าง และคำนวณประกันสังคมให้อัตโนมัติ</div>`,
      foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>สร้างงวด</button>` });
    $("[name=period]", m.el).onchange = e => { if (e.target.value) $("[name=payDate]", m.el).value = monthEnd(e.target.value); };
    const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const r = await bapi("POST", "/payroll/runs", formData(m.el)); m.close(); go("#/b/" + S.bid + "/payroll/" + r.id); }).catch(() => {});
  };
  const runs = (await bapi("GET", "/payroll/runs")).runs;
  $("[data-tbl]", c).innerHTML = runs.length ? `<table class="tbl"><thead><tr><th>งวด</th><th>ชื่องวด</th><th>วันที่จ่าย</th><th class="num">พนักงาน</th><th class="num">รายได้รวม</th><th class="num">รายการหัก</th><th class="num">จ่ายสุทธิ</th><th>สถานะ</th></tr></thead><tbody>
    ${runs.map(r => `<tr class="click" data-id="${r.id}"><td class="bold">${thMonth(r.period)}</td><td>${esc(r.title || "-")}</td><td>${thDate(r.payDate, true)}</td><td class="num">${r.count}</td><td class="num">${fmt(r.gross)}</td><td class="num">${fmt(r.totalDeduct)}</td><td class="num bold">${fmt(r.net)}</td>
      <td>${r.status === "paid" ? `<span class="chip good">จ่ายแล้ว · ${esc(r.recordDocNo)}</span>` : `<span class="chip warn">ฉบับร่าง</span>`}</td></tr>`).join("")}</tbody></table>`
    : emptyBox("ยังไม่มีงวดเงินเดือน — เพิ่มพนักงานก่อน แล้วกด “สร้างงวดเงินเดือน”", "payroll");
  $$("tr[data-id]", c).forEach(tr => { tr.onclick = () => go("#/b/" + S.bid + "/payroll/" + tr.dataset.id); });
} };
async function payrollRun(c, runId) {
  const run = (await bapi("GET", "/payroll/runs/" + runId)).run;
  const draft = run.status === "draft" && canEdit("payroll");
  const items = run.items.map(it => { const x = { ...it, ssoOverride: "", advSel: ((it.links && it.links.advances) || []).map(a => ({ ...a })) }; if (Math.abs(calcPay({ ...x, otRate: "" }).otRate - x.otRate) < .01) x.otRate = ""; return x; });
  items.forEach(it => { const auto = calcPay({ ...it, ssoOverride: "" }).ssoAuto; if (Math.abs(auto - it.sso) > .001) it.ssoOverride = it.sso; });
  let dirty = false;
  const cell = (it, i, f, w) => draft ? `<input class="input sm num" style="width:${w || 82}px" data-i="${i}" data-f="${f}" value="${it[f] === 0 ? "" : esc(it[f])}" placeholder="0" inputmode="decimal">` : `<span>${fmt(it[f])}</span>`;
  c.innerHTML = `<div class="page-head"><a class="btn ghost icon" href="#/b/${S.bid}/payroll" title="กลับ">${icon("back")}</a><div class="grow"><h2>${esc(run.title || "เงินเดือน")} · ${thMonth(run.period)}</h2>
      <div class="row small muted" style="margin-top:2px">${draft ? `<span class="chip warn">ฉบับร่าง</span>` : `<span class="chip good">จ่ายแล้ว ${thDate(run.payDate)} · ${esc(run.paymentChannel)} · เอกสาร ${esc(run.recordDocNo)}</span>`}<span>สร้างโดย ${esc(run.createdBy)}</span></div></div>
      <button class="btn" data-slips>${icon("print")} พิมพ์สลิปทั้งหมด</button>${draft ? `<button class="btn danger" data-del>${icon("trash")}</button><button class="btn" data-auto>${icon("clock")} ดึงข้อมูลอัตโนมัติ</button><button class="btn" data-save>${icon("check")} บันทึก</button><button class="btn primary" data-pay>${icon("payroll")} จ่ายเงินเดือน</button>` : run.status === "paid" && canEdit("payroll") ? `<button class="btn danger" data-unpay>ยกเลิกการจ่าย</button>` : ""}</div>
    ${draft ? `<div class="card card-b" style="margin-bottom:14px"><div class="grid g3"><label class="field"><span>ชื่องวด</span><input class="input" data-meta="title" value="${esc(run.title)}"></label><label class="field"><span>วันที่จ่าย</span><input type="date" class="input" data-meta="payDate" value="${esc(run.payDate)}"></label><label class="field"><span>หมายเหตุ</span><input class="input" data-meta="note" value="${esc(run.note)}"></label></div></div>` : ""}
    <div class="pay-grid" data-kpi style="margin-bottom:14px"></div>
    <div class="card"><div class="toolbar"><b class="grow">รายละเอียดรายคน</b>${draft ? `<button class="btn sm" data-addemp>${icon("plus")} เพิ่มพนักงานในงวด</button>` : ""}</div><div class="tbl-wrap"><table class="tbl" data-tbl><thead><tr><th>พนักงาน</th><th class="num">วันทำงาน</th><th class="num">ฐาน</th><th class="num">OT (ชม.)</th><th class="num">ค่า OT</th><th class="num">เบี้ยเลี้ยง</th><th class="num">โบนัส</th><th class="num">ขาด/ลา/สาย</th><th class="num">ประกันสังคม</th><th class="num">ภาษี</th><th class="num">เบิกล่วงหน้า</th><th class="num">สุทธิ</th></tr></thead><tbody>
    ${items.map((it, i) => `<tr data-row="${i}"><td style="min-width:190px"><div class="row" style="gap:6px"><div class="grow"><div class="bold" style="white-space:nowrap">${esc(it.emp.name)}</div><div class="muted small" style="white-space:nowrap">${esc(it.emp.position || "")}${it.emp.position ? " · " : ""}${it.payType === "daily" ? "รายวัน " + fmt(it.rate) : "รายเดือน"}</div>${linkNote(it)}</div><button class="btn ghost sm icon" data-more="${i}" title="${draft ? "แก้ไขรายละเอียด" : "ดูรายละเอียด"}">${icon(draft ? "edit" : "more")}</button><button class="btn ghost sm icon" data-slip="${i}" title="พิมพ์สลิป">${icon("print")}</button></div></td>
      <td class="num">${it.payType === "daily" ? `<div class="wd-cell">${cell(it, i, "workDays", 64)}${draft ? `<button type="button" class="btn ghost sm icon" data-wdr="${i}" title="ใส่ช่วงวันที่">📅</button>` : ""}</div><div class="small muted" style="white-space:nowrap" data-wdl="${i}">${it.dayFrom && it.dayTo ? thDate(it.dayFrom, true) + " – " + thDate(it.dayTo, true) : ""}</div>` : `<span class="muted">-</span>`}</td><td class="num" data-c="base"></td><td class="num">${cell(it, i, "otHours", 64)}</td><td class="num" data-c="ot"></td>
      <td class="num">${cell(it, i, "allowance")}</td><td class="num">${cell(it, i, "bonus")}</td><td class="num">${cell(it, i, "absentDeduct")}</td>
      <td class="num">${draft ? `<input class="input sm num" style="width:76px" data-i="${i}" data-f="ssoOverride" value="${esc(it.ssoOverride)}" placeholder="">` : fmt(it.sso)}</td>
      <td class="num">${cell(it, i, "tax", 74)}</td><td class="num"><div class="adv-cell">${draft ? `<input class="input sm num" style="width:82px" data-i="${i}" data-f="advance" value="${it.advance === 0 ? "" : esc(it.advance)}" placeholder="0" inputmode="decimal" ${it.advSel.length ? 'readonly data-dv tabindex="-1"' : ""}><button type="button" class="btn sm ${it.advSel.length ? "primary" : ""}" data-advpick="${i}" title="เลือกรายการเบิกที่จะหัก">${it.advSel.length ? it.advSel.length + " รายการ" : "เลือก"}</button>` : `<span>${fmt(it.advance)}</span>`}</div></td><td class="num bold" data-c="net"></td></tr>`).join("")}</tbody><tfoot data-foot></tfoot></table></div></div>
    <div class="field-hint" style="margin-top:10px">ประกันสังคมคำนวณอัตโนมัติ ${S.binfo.sso.rate}% ของค่าจ้าง (ฐานต่ำสุด ${fmt0(S.binfo.sso.min)} สูงสุด ${fmt0(S.binfo.sso.max)} บาท) — ช่องประกันสังคมเว้นว่างไว้ = ใช้ค่าอัตโนมัติ · OT คิด 1.5 เท่าของค่าจ้างต่อชั่วโมง (แก้อัตราได้ที่ปุ่มแก้ไขรายคน)</div>`;
  const refresh = () => {
    let G = 0, D = 0, N = 0, SS = 0;
    items.forEach((it, i) => { const k = calcPay(it); Object.assign(it, { base: k.base, otAmount: k.otAmount, gross: k.gross, sso: k.sso, totalDeduct: k.totalDeduct, net: k.net, _ssoAuto: k.ssoAuto });
      const tr = $(`tr[data-row="${i}"]`, c); $("[data-c=base]", tr).textContent = fmt(k.base); $("[data-c=ot]", tr).textContent = fmt(k.otAmount); $("[data-c=net]", tr).textContent = fmt(k.net);
      const so = $("[data-f=ssoOverride]", tr); if (so) so.placeholder = fmt(k.ssoAuto);
      G += k.gross; D += k.totalDeduct; N += k.net; SS += k.sso; });
    $("[data-kpi]", c).innerHTML = `<div class="mini-kpi"><div class="l">พนักงานในงวด</div><div class="v">${items.length} คน</div></div><div class="mini-kpi"><div class="l">รายได้รวม</div><div class="v">${baht(G)}</div></div><div class="mini-kpi"><div class="l">รายการหักรวม</div><div class="v">${baht(D)}</div></div><div class="mini-kpi"><div class="l">จ่ายสุทธิ</div><div class="v" style="color:var(--primary)">${baht(N)}</div></div>`;
    $("[data-foot]", c).innerHTML = `<tr><td colspan="2">รวม</td><td class="num">${fmt(items.reduce((a, x) => a + x.base, 0))}</td><td></td><td class="num">${fmt(items.reduce((a, x) => a + x.otAmount, 0))}</td><td class="num">${fmt(items.reduce((a, x) => a + num(x.allowance), 0))}</td><td class="num">${fmt(items.reduce((a, x) => a + num(x.bonus), 0))}</td><td class="num">${fmt(items.reduce((a, x) => a + num(x.absentDeduct), 0))}</td><td class="num">${fmt(SS)}</td><td class="num">${fmt(items.reduce((a, x) => a + num(x.tax), 0))}</td><td class="num">${fmt(items.reduce((a, x) => a + num(x.advance), 0))}</td><td class="num">${fmt(N)}</td></tr>`;
  };
  $$("[data-f]", c).forEach(inp => { inp.oninput = () => { items[+inp.dataset.i][inp.dataset.f] = inp.value; dirty = true; refresh(); }; });
  $$("[data-meta]", c).forEach(inp => { inp.oninput = () => { run[inp.dataset.meta] = inp.value; dirty = true; }; });
  refresh();
  const payload = () => ({ title: run.title, payDate: run.payDate, note: run.note, items: items.map(it => ({ id: it.id, dayFrom: it.dayFrom || "", dayTo: it.dayTo || "", rate: it.rate, workDays: it.payType === "daily" ? num(it.workDays) : it.workDays, otHours: num(it.otHours), otRate: it.otRate, allowance: num(it.allowance), bonus: num(it.bonus), otherIncome: num(it.otherIncome), absentDeduct: num(it.absentDeduct), ssoOverride: it.ssoOverride === "" ? "" : num(it.ssoOverride), tax: num(it.tax), advance: num(it.advance), otherDeduct: num(it.otherDeduct), note: it.note, advances: it.advSel })) });
  const save = async (silent) => { await bapi("PUT", "/payroll/runs/" + runId, payload()); dirty = false; if (!silent) toast("บันทึกงวดเงินเดือนแล้ว"); };
  const sv = $("[data-save]", c); if (sv) sv.onclick = () => withBtn(sv, () => save()).catch(() => {});
  const del = $("[data-del]", c); if (del) del.onclick = async () => { if (!await confirmBox("ลบงวดเงินเดือนฉบับร่างนี้?", { danger: true, okText: "ลบงวด" })) return; await bapi("DELETE", "/payroll/runs/" + runId); toast("ลบงวดแล้ว"); go("#/b/" + S.bid + "/payroll"); };
  const un = $("[data-unpay]", c); if (un) un.onclick = async () => { if (!await confirmBox(`ยกเลิกการจ่ายงวดนี้?\nเอกสารรายจ่าย ${run.recordDocNo} ที่สร้างอัตโนมัติจะถูกลบ และงวดกลับเป็นฉบับร่างให้แก้ไขได้`, { danger: true, okText: "ยกเลิกการจ่าย" })) return; await bapi("POST", "/payroll/runs/" + runId + "/unpay"); toast("ยกเลิกการจ่ายแล้ว"); payrollRun(c, runId); };
  const au = $("[data-auto]", c); if (au) au.onclick = async () => {
    if (!await confirmBox("ดึงข้อมูลอัตโนมัติเข้างวดนี้?\n• พนักงานรายวัน: วันทำงาน = จำนวนวันที่เช็คอิน\n• ขาด/ลา/สาย: ยอดหักจากรายการลาที่อนุมัติแล้วในเดือนนี้\n• เบิกล่วงหน้า: ยอดเบิกที่อนุมัติแล้วและยังไม่ได้หักคืน\n\nช่องวันทำงาน (รายวัน), ขาด/ลา/สาย และเบิกล่วงหน้า จะถูกเขียนทับ", { okText: "ดึงข้อมูล" })) return;
    try { if (dirty) await save(true); const r = await withBtn(au, () => bapi("POST", "/payroll/runs/" + runId + "/autofill"));
      toast(`ดึงข้อมูลแล้ว · วันทำงานจากเช็คอิน ${r.summary.attendance} คน · ลา ${r.summary.leaves} รายการ · เบิก ${r.summary.advances} รายการ`); payrollRun(c, runId); } catch (e) {}
  };
  const pay = $("[data-pay]", c); if (pay) pay.onclick = async () => {
    try { await save(true); } catch (e) { return toast(e.message, "bad"); }
    const r = (await bapi("GET", "/payroll/runs/" + runId)).run; const chans = listNames("payment_channel").filter(n => !isCreditChannel(n));
    const m = openModal({ title: "ยืนยันการจ่ายเงินเดือน", body: `<div class="pay-grid" style="grid-template-columns:repeat(2,1fr);margin-bottom:14px"><div class="mini-kpi"><div class="l">จ่ายสุทธิให้พนักงาน ${r.count} คน</div><div class="v">${baht(r.net)}</div></div><div class="mini-kpi"><div class="l">ประกันสังคม (ลูกจ้าง+นายจ้าง) + ภาษี</div><div class="v">${baht(r.sso * 2 + r.tax)}</div></div></div>
      <div class="grid g2"><label class="field"><span>วันที่จ่าย</span><input type="date" class="input" name="date" value="${esc(r.payDate || today())}"></label><label class="field"><span>จ่ายผ่านช่องทาง</span><select class="input" name="paymentChannel">${(() => { const pick = chans.find(n => /โอน/.test(n) && !isCreditChannel(n)) || chans.find(n => !isCreditChannel(n)) || chans[0]; return chans.map(n => opt(n, n, n === pick)).join(""); })()}</select></label></div>
      <div class="info-box" style="margin-top:14px">ระบบจะสร้าง <b>เอกสารรายจ่าย</b> ให้อัตโนมัติ ยอดรวม <b>${baht(r.net + r.sso * 2 + r.tax)}</b> ประกอบด้วย เงินเดือนสุทธิที่จ่ายพนักงาน + ประกันสังคมส่วนลูกจ้างและนายจ้างที่ต้องนำส่ง + ภาษีหัก ณ ที่จ่าย (เงินเบิกล่วงหน้าที่หักคืนไม่นับซ้ำ)</div>`,
      foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} ยืนยันจ่ายเงินเดือน</button>` });
    const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const x = await bapi("POST", "/payroll/runs/" + runId + "/pay", formData(m.el)); m.close(); toast("จ่ายเงินเดือนแล้ว · สร้างเอกสาร " + x.docNo); payrollRun(c, runId); }).catch(() => {});
  };
  const ae = $("[data-addemp]", c); if (ae) ae.onclick = async () => {
    const emps = (await bapi("GET", "/employees")).employees.filter(e => e.active && e.onPayroll !== false && !items.some(it => it.employeeId === e.id));
    if (!emps.length) return toast("พนักงานทุกคนอยู่ในงวดนี้แล้ว", "bad");
    const m = openModal({ title: "เพิ่มพนักงานในงวด", body: emps.map(e => `<label class="check" style="display:flex;padding:6px 0"><input type="checkbox" value="${e.id}"> ${esc(e.name)} <span class="muted small">${esc(e.position)}</span></label>`).join(""), foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>เพิ่ม</button>` });
    $("[data-ok]", m.el).onclick = async () => { const ids = $$("input:checked", m.el).map(i => i.value); if (dirty) await save(true); await bapi("PUT", "/payroll/runs/" + runId, { ...payload(), addEmployeeIds: ids }); m.close(); payrollRun(c, runId); };
  };
  const wdSync = i => { const it = items[i]; const l = $(`[data-wdl="${i}"]`, c); if (l) l.textContent = it.dayFrom && it.dayTo ? thDate(it.dayFrom, true) + " – " + thDate(it.dayTo, true) : "";
    $$("tr[data-row='" + i + "'] [data-f=workDays]", c).forEach(x => { x.value = it.workDays; }); refresh(); };
  $$("[data-wdr]", c).forEach(b => { b.onclick = () => { const i0 = +b.dataset.wdr, it = items[i0], p0 = run.period + "-01", p1 = run.period + "-" + String(new Date(+run.period.slice(0, 4), +run.period.slice(5, 7), 0).getDate()).padStart(2, "0");
    const m = openModal({ title: "วันทำงาน · " + esc(it.emp.name), body: `<div class="grid g2"><label class="field"><span>ตั้งแต่วันที่</span><input type="date" class="input" data-df value="${esc(it.dayFrom || p0)}"></label><label class="field"><span>ถึงวันที่</span><input type="date" class="input" data-dt value="${esc(it.dayTo || p1)}"></label></div>
      <div class="cf-total" data-n></div><div class="field-hint">นับรวมวันแรกและวันสุดท้าย · ถ้ามีวันหยุดในช่วงนี้ แก้จำนวนวันในตารางได้อีกครั้ง</div>`, foot: `${it.dayFrom ? `<div class="left"><button class="btn ghost" data-clr>ล้างช่วงวันที่</button></div>` : ""}<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>ใช้จำนวนวันนี้</button>` });
    const df = $("[data-df]", m.el), dt = $("[data-dt]", m.el), show = () => { const n = dayCount(df.value, dt.value); $("[data-n]", m.el).innerHTML = n ? `${n} วัน × ${baht(num(it.rate))} = <b>${baht(n * num(it.rate))}</b>` : `<span class="neg">ช่วงวันที่ไม่ถูกต้อง</span>`; };
    df.onchange = () => { if (!dt.value || dt.value < df.value) dt.value = df.value; show(); }; dt.onchange = show; show();
    const clr = $("[data-clr]", m.el); if (clr) clr.onclick = () => { it.dayFrom = ""; it.dayTo = ""; dirty = true; m.close(); wdSync(i0); };
    $("[data-ok]", m.el).onclick = () => { const n = dayCount(df.value, dt.value); if (!n) return toast("ช่วงวันที่ไม่ถูกต้อง", "bad"); it.dayFrom = df.value; it.dayTo = dt.value; it.workDays = n; dirty = true; m.close(); wdSync(i0); };
  }; });
  $$("[data-more]", c).forEach(b => { b.onclick = () => {
    const i = +b.dataset.more, it = items[i];
    const f = (k, l, h) => `<label class="field"><span>${l}</span><input class="input num" name="${k}" value="${it[k] === 0 ? "" : esc(it[k])}" inputmode="decimal" placeholder="${h || "0"}" ${draft ? "" : "readonly"}></label>`;
    const m = openModal({ title: esc(it.emp.name) + " · " + thMonth(run.period), size: "lg", body: `<div class="section-t">รายได้</div><div class="grid g3">${f("rate", it.payType === "daily" ? "ค่าแรงต่อวัน" : "เงินเดือน")}${it.payType === "daily" ? f("workDays", "วันทำงาน") : ""}${it.payType === "daily" ? `<label class="field"><span>ตั้งแต่วันที่</span><input type="date" class="input" data-df value="${esc(it.dayFrom || "")}" ${draft ? "" : "readonly"}></label><label class="field"><span>ถึงวันที่</span><input type="date" class="input" data-dt value="${esc(it.dayTo || "")}" ${draft ? "" : "readonly"}></label>` : ""}${f("otHours", "OT (ชั่วโมง)")}${f("otRate", "อัตรา OT ต่อชั่วโมง", fmt(calcPay({ ...it, otRate: "" }).otRate))}${f("allowance", "เบี้ยเลี้ยง / ค่าตำแหน่ง")}${f("bonus", "โบนัส / ค่าคอม")}${f("otherIncome", "รายได้อื่นๆ")}</div>
      <div class="section-t" style="margin-top:16px">รายการหัก</div><div class="grid g3">${f("ssoOverride", "ประกันสังคม", "อัตโนมัติ " + fmt(it._ssoAuto))}${f("tax", "ภาษีหัก ณ ที่จ่าย")}${f("advance", "เบิกล่วงหน้า")}${f("absentDeduct", "ขาด / ลา / มาสาย")}${f("otherDeduct", "หักอื่นๆ")}</div>
      <label class="field" style="margin-top:14px"><span>หมายเหตุในสลิป</span><input class="input" name="note" value="${esc(it.note)}" ${draft ? "" : "readonly"}></label>`,
      foot: `<button class="btn" data-slip1>${icon("print")} สลิป</button><button class="btn" data-close>ปิด</button>${draft ? `<button class="btn primary" data-ok>ตกลง</button>` : ""}` });
    $("[data-slip1]", m.el).onclick = () => printSlips(run, [it]);
    // ช่วงวันที่ → คำนวณจำนวนวันให้ (นับรวมวันแรก-วันสุดท้าย · แก้จำนวนวันเองได้)
    const dfI = $("[data-df]", m.el), dtI = $("[data-dt]", m.el); if (dfI && draft) { const calcD = () => { const n = dayCount(dfI.value, dtI.value); if (n) $("[name=workDays]", m.el).value = n; }; dfI.onchange = () => { if (!dtI.value || dtI.value < dfI.value) dtI.value = dfI.value; calcD(); }; dtI.onchange = calcD; }
    const ok = $("[data-ok]", m.el); if (ok) ok.onclick = () => { if (dfI) { if (dfI.value && dtI.value && dtI.value < dfI.value) return toast("วันที่สิ้นสุดต้องไม่ก่อนวันเริ่ม", "bad"); it.dayFrom = dfI.value && dtI.value ? dfI.value : ""; it.dayTo = dfI.value && dtI.value ? dtI.value : ""; } $$("[name]", m.el).forEach(inp => { it[inp.name] = inp.name === "note" ? inp.value : (inp.value === "" && (inp.name === "otRate" || inp.name === "ssoOverride") ? "" : inp.value); }); dirty = true; m.close(); payrollRun.redraw = true;
      // วาดตารางใหม่ด้วยค่าที่แก้
      if (it.advSel.length && it.advSel.every(a => a.amount != null)) it.advance = it.advSel.reduce((s2, a) => s2 + num(a.amount), 0);
      $$("tr[data-row='" + i + "'] [data-f]", c).forEach(x => { x.value = it[x.dataset.f] === 0 ? "" : it[x.dataset.f]; }); wdSync(i); };
  }; });
  // เลือกรายการเบิกเงินที่จะหักในงวดนี้ — หักทั้งหมด หรือหักบางส่วนของแต่ละรายการ
  $$("[data-advpick]", c).forEach(b => { b.onclick = async () => { const i = +b.dataset.advpick, it = items[i];
    let list, others = []; try { const r0 = await bapi("GET", "/advances/open?employeeId=" + encodeURIComponent(it.employeeId) + "&runId=" + encodeURIComponent(runId)); list = r0.advances; others = r0.others || []; } catch (e) { return toast(e.message, "bad"); }
    const othH = others.length ? `<div class="section-t" style="margin-top:14px">รายการที่ยังหักไม่ได้</div><div class="advp-list">${others.map(a => `<div class="advp-row" style="opacity:.8;cursor:default"><div class="grow"><div class="bold">${thDate(a.date, true)} · ${baht(a.amount)}</div><div class="small muted">${esc(a.reason || "-")}</div></div>
      ${a.why === "pending" ? `<span class="chip warn">รออนุมัติ — อนุมัติก่อนจึงหักได้</span>` : `<span class="chip good plain">หักครบแล้ว${a.payrollPeriod ? " งวด " + thMonth(a.payrollPeriod) : ""}</span>`}</div>`).join("")}</div>
      ${others.some(a => a.why === "pending") ? `<div class="info-box" style="margin-top:8px">รายการ “รออนุมัติ” ต้องอนุมัติที่เมนู <b>รออนุมัติ</b> หรือ <b>เบิกเงินล่วงหน้า</b> ก่อน (บันทึกงวดเงินเดือนนี้ไว้ก่อน แล้วกลับมาเลือกใหม่)</div>` : ""}` : "";
    const selOf = id => it.advSel.find(a => a.id === id);
    const m = openModal({ title: "หักเงินเบิก · " + esc(it.emp.name), body: list.length ? `<div class="muted small" style="margin-bottom:8px">ติ๊กรายการที่จะหักในงวดนี้ · แก้ยอดเพื่อหักบางส่วน (ส่วนที่เหลือไปหักงวดถัดไปได้)</div>
      <div class="advp-list">${list.map(a => { const s0 = selOf(a.id); return `<label class="advp-row"><input type="checkbox" data-ac="${a.id}" ${s0 ? "checked" : ""}><div class="grow"><div class="bold">${thDate(a.date, true)} · ${baht(a.amount)}</div>
        <div class="small muted">${esc(a.reason || "-")}${a.deducted ? ` · หักไปแล้ว ${fmt(a.deducted)}` : ""} · <b>คงเหลือ ${fmt(a.remaining)}</b>${a.deductPeriod ? " · ตั้งหักงวด " + thMonth(a.deductPeriod) : ""}</div></div>
        <div class="advp-amt"><span class="small muted">หักงวดนี้</span><input class="input sm num" data-aa="${a.id}" inputmode="decimal" value="${s0 && s0.amount != null ? s0.amount : a.remaining}"></div></label>`; }).join("")}</div>
      <div class="cf-total" data-sum></div>${othH}` : (others.length ? othH : emptyBox("พนักงานคนนี้ไม่มีเงินเบิกที่ค้างหัก", "check")),
      foot: `${it.advSel.length ? `<button class="btn ghost" data-clear>ไม่ผูกรายการ (พิมพ์ยอดเอง)</button>` : ""}<button class="btn" data-close>ยกเลิก</button>${list.length ? `<button class="btn primary" data-ok>ตกลง</button>` : ""}` });
    const get = () => list.filter(a => $(`[data-ac="${a.id}"]`, m.el).checked).map(a => ({ a, amount: num($(`[data-aa="${a.id}"]`, m.el).value) }));
    const sum = () => { const x = get(); const el = $("[data-sum]", m.el); if (el) el.innerHTML = `หักรวม <b>${baht(x.reduce((s2, y) => s2 + y.amount, 0))}</b> จาก ${x.length} รายการ`; };
    $$("input", m.el).forEach(x => { x.addEventListener("input", sum); x.addEventListener("change", sum); }); sum();
    const cl = $("[data-clear]", m.el); if (cl) cl.onclick = () => { it.advSel = []; dirty = true; m.close(); payrollRunRedraw(); };
    const ok = $("[data-ok]", m.el); if (ok) ok.onclick = () => { const x = get();
      const bad1 = x.find(y => !(y.amount > 0) || y.amount > y.a.remaining + 0.001); if (bad1) return toast(`ยอดหักต้องมากกว่า 0 และไม่เกินคงเหลือ ${fmt(bad1.a.remaining)}`, "bad");
      it.advSel = x.map(y => ({ id: y.a.id, amount: y.amount })); if (x.length) it.advance = x.reduce((s2, y) => s2 + y.amount, 0); dirty = true; m.close(); payrollRunRedraw(); }; }; });
  const payrollRunRedraw = () => { $$("[data-advpick]", c).forEach(b => { const it = items[+b.dataset.advpick], inp = $(`[data-f=advance][data-i="${b.dataset.advpick}"]`, c);
      b.textContent = it.advSel.length ? it.advSel.length + " รายการ" : "เลือก"; b.classList.toggle("primary", !!it.advSel.length);
      if (inp) { inp.value = it.advance === 0 ? "" : it.advance; if (it.advSel.length) { inp.readOnly = true; inp.dataset.dv = ""; inp.tabIndex = -1; } else { inp.readOnly = false; delete inp.dataset.dv; inp.tabIndex = 0; } } }); refresh(); };
  $$("[data-slip]", c).forEach(b => { b.onclick = () => { refresh(); printSlips(run, [items[+b.dataset.slip]]); }; });
  $("[data-slips]", c).onclick = () => { refresh(); printSlips(run, items); };
  window.onbeforeunload = () => dirty && draft ? "ยังไม่ได้บันทึก" : undefined;
}
function linkNote(it) {
  const l = it.links || {}; const parts = [];
  if (l.attendanceDays != null) parts.push("เช็คอิน " + l.attendanceDays + " วัน");
  if (l.leaveIds && l.leaveIds.length) parts.push("ลา " + l.leaveIds.length + " รายการ");
  if (l.advanceIds && l.advanceIds.length) parts.push("เบิก " + l.advanceIds.length + " รายการ");
  return parts.length ? `<div class="small" style="color:var(--primary);white-space:nowrap">${icon("link", "").replace("<svg", '<svg style="width:12px;height:12px;vertical-align:-2px"')} ${parts.join(" · ")}</div>` : "";
}
function printSlips(run, items) {
  const c = S.binfo.company, b = S.binfo.branch;
  const slip = it => {
    const inc = [[it.payType === "daily" ? `ค่าแรง (${fmtQ(it.workDays)} วัน${it.dayFrom && it.dayTo ? ": " + thDate(it.dayFrom, true) + " – " + thDate(it.dayTo, true) : ""} × ${fmt(it.rate)})` : "เงินเดือน", it.base], ["ค่าล่วงเวลา (OT " + fmtQ(it.otHours) + " ชม.)", it.otAmount], ["เบี้ยเลี้ยง / ค่าตำแหน่ง", it.allowance], ["โบนัส / ค่าคอมมิชชั่น", it.bonus], ["รายได้อื่นๆ", it.otherIncome]].filter((x, k) => k === 0 || num(x[1]) > 0);
    const ded = [["ประกันสังคม", it.sso], ["ภาษีหัก ณ ที่จ่าย", it.tax], ["เบิกล่วงหน้า", it.advance], ["ขาด / ลา / มาสาย", it.absentDeduct], ["หักอื่นๆ", it.otherDeduct]].filter(x => num(x[1]) > 0);
    const n = Math.max(inc.length, ded.length, 3);
    let rows = ""; for (let k = 0; k < n; k++) { const a = inc[k], d = ded[k]; rows += `<tr><td>${a ? esc(a[0]) : ""}</td><td class="num">${a ? fmt(a[1]) : ""}</td><td>${d ? esc(d[0]) : ""}</td><td class="num">${d ? fmt(d[1]) : ""}</td></tr>`; }
    return `<div class="slip"><div class="sh"><div style="display:flex;gap:10px;align-items:center">${c.logo ? `<img src="${esc(c.logo)}" style="width:40px;height:40px;object-fit:contain">` : ""}<div><div style="font-weight:700;font-size:15px">${esc(c.name)}</div><div class="muted">${esc(b.name)}${(b.address || c.address) ? " · " + esc(b.address || c.address) : ""}</div></div></div>
      <div style="text-align:right"><div style="font-weight:700;font-size:15px;color:#1f6feb">สลิปเงินเดือน</div><div class="muted">PAY SLIP · งวด ${thMonth(run.period)}</div><div class="muted">วันที่จ่าย ${thDate(run.payDate)}</div></div></div>
      <table class="info"><tr><td><span class="muted">รหัส</span> ${esc(it.emp.code)}</td><td><span class="muted">ชื่อ-สกุล</span> <b>${esc(it.emp.name)}</b></td><td><span class="muted">ตำแหน่ง</span> ${esc(it.emp.position || "-")}</td></tr>
        <tr><td colspan="2"><span class="muted">บัญชีรับเงิน</span> ${esc(it.emp.bankName || "-")} ${esc(it.emp.bankAccount || "")}</td><td><span class="muted">เลขบัตรประชาชน</span> ${it.emp.idCard ? esc(it.emp.idCard.replace(/^(\d)(\d{4})(\d{5})(\d{2})(\d)$/, "$1-$2-xxxxx-$4-$5")) : "-"}</td></tr></table>
      <table class="lines"><thead><tr><th>รายได้</th><th class="num">จำนวนเงิน</th><th>รายการหัก</th><th class="num">จำนวนเงิน</th></tr></thead><tbody>${rows}</tbody>
        <tfoot><tr><td>รวมรายได้</td><td class="num">${fmt(it.gross)}</td><td>รวมรายการหัก</td><td class="num">${fmt(it.totalDeduct)}</td></tr></tfoot></table>
      <div class="netbox"><div><div class="muted">เงินได้สุทธิ (Net Pay)</div><div class="muted small">(${bahtText(it.net)})</div>${it.note ? `<div class="small">หมายเหตุ: ${esc(it.note)}</div>` : ""}</div><div class="net">฿${fmt(it.net)}</div></div>
      <div class="sig2"><div>ผู้จ่ายเงิน</div><div>ผู้รับเงิน</div></div></div>`;
  };
  printHTML("สลิปเงินเดือน " + run.period, items.map(slip).join(""), `.slip{height:136mm;padding:4mm 2mm;border-bottom:1px dashed #b8c0cc;page-break-inside:avoid;display:flex;flex-direction:column}.slip:nth-child(2n){border-bottom:0;page-break-after:always}
    .sh{display:flex;justify-content:space-between;border-bottom:2px solid #1f6feb;padding-bottom:6px;margin-bottom:8px}.info td{border:0;padding:2px 4px;font-size:12px}.lines{margin-top:8px}.lines th,.lines td{font-size:12px;padding:5px 8px}
    .lines td:nth-child(2){border-right:1px solid #e5e8ef}.netbox{display:flex;justify-content:space-between;align-items:center;background:#eef4ff;border-radius:8px;padding:8px 12px;margin-top:8px}.net{font-size:22px;font-weight:700;color:#1f6feb}
    .sig2{display:flex;justify-content:space-around;margin-top:auto;padding-top:22px;text-align:center;font-size:12px}.sig2 div{width:38%;border-top:1px solid #4a5567;padding-top:4px}.small{font-size:11px}`);
}

/* ---------- shared: employees / status ---------- */
async function loadEmps(force) { if (!S.emps || force) S.emps = (await bapi("GET", "/employees")).employees; return S.emps; }
const RSTATUS = { pending: ["รออนุมัติ", "warn"], approved: ["อนุมัติแล้ว", "good"], rejected: ["ไม่อนุมัติ", "bad"], cancelled: ["ยกเลิกแล้ว", ""] };
const statusCell = x => `<span class="chip ${RSTATUS[x.status][1]}">${RSTATUS[x.status][0]}</span>${x.status !== "pending" && x.approvedBy ? `<div class="muted small">${esc(x.approvedBy)}${x.approvedAt ? " · " + thDateTime(x.approvedAt) : ""}</div>` : ""}${x.rejectReason ? `<div class="small neg">${esc(x.rejectReason)}</div>` : ""}`;
const empOpts = (emps, sel, first) => (first ? opt("", first) : "") + emps.filter(e => e.active || e.id === sel).map(e => opt(e.id, e.name + (e.nickname ? " (" + e.nickname + ")" : ""), e.id === sel)).join("");
const statusSeg = (st, keys) => `<div class="seg" data-stf>${[["", "ทั้งหมด"], ...keys.map(k => [k, RSTATUS[k][0]])].map(([k, l]) => `<button data-sv="${k}" class="${st.status === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
const LEAVE_TH = { sick: "ลาป่วย", personal: "ลากิจ", vacation: "ลาพักร้อน", unpaid: "ลาไม่รับค่าจ้าง", absent: "ขาดงาน", late: "มาสาย" };
const LEAVE_CHIP = { sick: "blue", personal: "blue", vacation: "good", unpaid: "warn", absent: "bad", late: "warn" };

/* ---------- ขาด-ลา ---------- */
BRANCH_PAGES.leave = { title: () => "ขาด-ลา", state: { status: "", emp: "" }, async render(c) {
  const st = this.state, self = this, ed = canEdit("leave");
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>ขาด-ลา / มาสาย</h2><div class="muted small">บันทึกการลา → ผู้อนุมัติกดอนุมัติ → ยอดหักเข้าไปหักในงวดเงินเดือนอัตโนมัติ (กด “ดึงข้อมูลอัตโนมัติ” ในงวด)</div></div>${rangeBar()}${ed ? `<button class="btn primary" data-new>${icon("plus")} บันทึกขาด/ลา</button>` : ""}</div>
    <div class="pay-grid" data-kpi style="margin-bottom:14px"></div>
    <div class="card"><div class="toolbar">${statusSeg(st, ["pending", "approved", "rejected"])}<select class="input" style="width:220px" data-emp></select><div class="grow"></div><button class="btn sm" data-csv>${icon("download")} CSV</button></div><div class="tbl-wrap" data-tbl><div class="boot" style="height:160px"><div class="spinner"></div></div></div></div>`;
  bindRange(c, () => self.render(c));
  const emps = await loadEmps(true);
  $("[data-emp]", c).innerHTML = empOpts(emps, st.emp, "พนักงานทุกคน");
  $("[data-emp]", c).onchange = e => { st.emp = e.target.value; self.render(c); };
  $$("[data-sv]", c).forEach(b => { b.onclick = () => { st.status = b.dataset.sv; self.render(c); }; });
  if (ed) $("[data-new]", c).onclick = () => leaveModal(emps, () => self.render(c));
  const r = await bapi("GET", "/leaves?" + rq() + (st.status ? "&status=" + st.status : "") + (st.emp ? "&employeeId=" + st.emp : ""));
  const L = r.leaves, appr = L.filter(x => x.status === "approved");
  $("[data-kpi]", c).innerHTML = `<div class="mini-kpi"><div class="l">รออนุมัติ</div><div class="v" style="color:${L.some(x => x.status === "pending") ? "var(--warn)" : ""}">${L.filter(x => x.status === "pending").length} รายการ</div></div>
    <div class="mini-kpi"><div class="l">อนุมัติแล้ว</div><div class="v">${appr.length} รายการ</div></div><div class="mini-kpi"><div class="l">วันลารวม (อนุมัติ)</div><div class="v">${fmtQ(appr.reduce((a, x) => a + x.days, 0))} วัน</div></div>
    <div class="mini-kpi"><div class="l">ยอดหักรวม (อนุมัติ)</div><div class="v">${baht(appr.reduce((a, x) => a + x.deduct, 0))}</div></div>`;
  $("[data-tbl]", c).innerHTML = L.length ? `<table class="tbl"><thead><tr><th>วันที่</th><th>พนักงาน</th><th>ประเภท</th><th class="num">จำนวน</th><th class="num">ยอดหัก</th><th>เหตุผล</th><th>สถานะ</th><th>งวดเงินเดือน</th><th></th></tr></thead><tbody>
    ${L.map(x => `<tr><td style="white-space:nowrap">${thDate(x.dateFrom, true)}${x.dateTo !== x.dateFrom ? " – " + thDate(x.dateTo, true) : ""}</td><td class="bold">${esc(x.empName)}</td><td><span class="chip ${LEAVE_CHIP[x.kind]} plain">${esc(x.kindTh)}</span></td>
      <td class="num">${x.kind === "late" ? x.minutes + " นาที" : fmtQ(x.days) + " วัน"}</td><td class="num bold">${fmt(x.deduct)}</td><td class="small"><div class="desc">${esc(x.reason || "-")}</div><div class="muted">โดย ${esc(x.requestedBy)}</div></td><td>${statusCell(x)}</td>
      <td class="small">${x.payrollRunId ? `<span class="chip good plain">หักแล้ว ${thMonth(x.payrollPeriod)}</span>` : x.status === "approved" ? `<span class="muted">รอหักในงวด</span>` : ""}</td>
      <td style="white-space:nowrap">${x.status === "pending" && r.canApprove ? `<button class="btn sm primary" data-ap="${x.id}">อนุมัติ</button> <button class="btn sm" data-rj="${x.id}">ไม่อนุมัติ</button>` : ""}
        ${ed && !x.payrollRunId && (x.status === "pending" || r.canApprove) ? `<button class="btn ghost sm icon" data-del="${x.id}" title="ลบ">${icon("trash")}</button>` : ""}</td></tr>`).join("")}</tbody></table>` : emptyBox("ไม่มีรายการขาด-ลาในช่วงนี้", "calendar");
  const find = id => L.find(x => x.id === id);
  $$("[data-ap]", c).forEach(b => { b.onclick = () => leaveApprove(find(b.dataset.ap), () => self.render(c)); });
  $$("[data-rj]", c).forEach(b => { b.onclick = async () => { const reason = await askReason("ไม่อนุมัติ" + find(b.dataset.rj).kindTh); if (!reason) return; try { await bapi("POST", "/leaves/" + b.dataset.rj + "/approve", { approve: false, reason }); toast("บันทึกแล้ว"); self.render(c); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-del]", c).forEach(b => { b.onclick = async () => { const x = find(b.dataset.del); if (!await confirmBox(`ลบรายการ${x.kindTh} ของ ${x.empName}?`, { danger: true, okText: "ลบ" })) return; try { await bapi("DELETE", "/leaves/" + x.id); toast("ลบแล้ว"); self.render(c); } catch (e) { toast(e.message, "bad"); } }; });
  $("[data-csv]", c).onclick = () => downloadCSV("leaves-" + S.range.from + "_" + S.range.to + ".csv", [["วันที่เริ่ม", "ถึง", "พนักงาน", "ประเภท", "วัน", "นาที", "ยอดหัก", "เหตุผล", "สถานะ", "ผู้ขอ", "ผู้อนุมัติ", "งวดที่หัก"],
    ...L.map(x => [x.dateFrom, x.dateTo, x.empName, x.kindTh, x.days, x.minutes, x.deduct, x.reason, RSTATUS[x.status][0], x.requestedBy, x.approvedBy, x.payrollPeriod])]);
} };
function leaveModal(emps, after) {
  const d = { employeeId: "", kind: "sick", dateFrom: today(), dateTo: today(), days: "", minutes: "", reason: "", deduct: "" };
  const m = openModal({ title: "บันทึกขาด / ลา / มาสาย", size: "lg", body: `<div class="grid g2">
      <label class="field"><span>พนักงาน <em>*</em></span><select class="input" name="employeeId">${empOpts(emps, "", "— เลือกพนักงาน —")}</select></label>
      <label class="field"><span>ประเภท <em>*</em></span><select class="input" name="kind">${Object.keys(LEAVE_TH).map(k => opt(k, LEAVE_TH[k], k === d.kind)).join("")}</select></label>
      <label class="field"><span>ตั้งแต่วันที่</span><input type="date" class="input" name="dateFrom" value="${d.dateFrom}"></label>
      <label class="field" data-towrap><span>ถึงวันที่</span><input type="date" class="input" name="dateTo" value="${d.dateTo}"></label>
      <label class="field" data-dayswrap><span>จำนวนวัน (ครึ่งวัน = 0.5)</span><input class="input num" name="days" inputmode="decimal" placeholder="1"></label>
      <label class="field hidden" data-minwrap><span>มาสายกี่นาที <em>*</em></span><input class="input num" name="minutes" inputmode="numeric" placeholder="เช่น 30"></label>
      <label class="field"><span>ยอดหักจากเงินเดือน (บาท)</span><input class="input num" name="deduct" inputmode="decimal" placeholder="อัตโนมัติ"><div class="field-hint" data-hint></div></label></div>
    <label class="field" style="margin-top:14px"><span>เหตุผล / หมายเหตุ</span><input class="input" name="reason" placeholder="เช่น ไม่สบาย มีใบรับรองแพทย์"></label>
    ${approver("leave") ? `<label class="check" style="margin-top:14px"><input type="checkbox" name="approveNow" checked> อนุมัติทันที (คุณเป็นผู้อนุมัติการลา)</label>` : `<div class="info-box" style="margin-top:14px">รายการนี้จะรอผู้อนุมัติก่อน จึงจะนำไปหักในงวดเงินเดือน</div>`}`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} บันทึก</button>` });
  const el = m.el;
  const preview = debounce(async () => { const f = formData(el); const h = $("[data-hint]", el);
    if (!f.employeeId) { h.textContent = "เลือกพนักงานเพื่อคำนวณยอดหักอัตโนมัติ"; return; }
    try { const p = await bapi("GET", `/leaves/preview?employeeId=${f.employeeId}&kind=${f.kind}&dateFrom=${f.dateFrom}&dateTo=${f.dateTo || f.dateFrom}&days=${encodeURIComponent(f.days)}&minutes=${encodeURIComponent(f.minutes || 0)}`);
      $("[name=deduct]", el).placeholder = "อัตโนมัติ " + fmt(p.deduct);
      if (!f.days && f.kind !== "late") $("[name=days]", el).placeholder = p.days;
      h.innerHTML = `อัตโนมัติ = <b>${fmt(p.deduct)}</b> บาท (ค่าจ้างต่อวัน ${fmt(p.dayRate)}${p.payType === "monthly" ? " = เงินเดือน÷30" : ""}${["sick", "personal", "vacation"].includes(f.kind) ? " · ลาประเภทนี้ได้รับค่าจ้าง ไม่หัก" : f.kind === "late" ? " · ÷8 ชม. ÷60 × นาที" : ""}) · แก้เองได้`;
    } catch (e) { h.textContent = e.message; } }, 250);
  const kindToggle = () => { const late = $("[name=kind]", el).value === "late"; $("[data-minwrap]", el).classList.toggle("hidden", !late); $("[data-dayswrap]", el).classList.toggle("hidden", late); $("[data-towrap]", el).classList.toggle("hidden", late); preview(); };
  $$("[name]", el).forEach(i => { i.addEventListener(i.tagName === "SELECT" || i.type === "date" ? "change" : "input", () => { if (i.name === "dateFrom" && $("[name=dateTo]", el).value < i.value) $("[name=dateTo]", el).value = i.value; if (i.name === "kind") kindToggle(); else if (i.name !== "deduct" && i.name !== "reason") preview(); }); });
  kindToggle();
  const ok = $("[data-ok]", el); ok.onclick = () => withBtn(ok, async () => { const f = formData(el); if (!f.employeeId) throw new Error("กรุณาเลือกพนักงาน");
    if (f.kind === "late") f.dateTo = f.dateFrom;
    const r = await bapi("POST", "/leaves", { ...f, approveNow: f.approveNow !== false });
    toast(r.status === "approved" ? "บันทึกและอนุมัติแล้ว" : "บันทึกแล้ว · รอผู้อนุมัติ"); m.close(); after(); }).catch(() => {});
}
function leaveApprove(x, after) {
  const m = openModal({ title: "อนุมัติ" + esc(x.kindTh) + " · " + esc(x.empName), body: `<div class="pay-grid" style="grid-template-columns:repeat(2,1fr);margin-bottom:14px"><div class="mini-kpi"><div class="l">วันที่</div><div class="v" style="font-size:15px">${thDate(x.dateFrom)}${x.dateTo !== x.dateFrom ? " – " + thDate(x.dateTo) : ""}</div></div>
      <div class="mini-kpi"><div class="l">จำนวน</div><div class="v" style="font-size:15px">${x.kind === "late" ? x.minutes + " นาที" : fmtQ(x.days) + " วัน"}</div></div></div>
    ${x.reason ? `<p><b>เหตุผล:</b> ${esc(x.reason)}</p>` : ""}<p class="muted small">ขอโดย ${esc(x.requestedBy)} · ${thDateTime(x.createdAt)}</p>
    <label class="field"><span>ยอดหักจากเงินเดือน (บาท)</span><input class="input num" name="deduct" value="${x.deduct}" inputmode="decimal"></label><div class="field-hint">ยอดนี้จะถูกหักในงวดเงินเดือนของเดือนที่ลา</div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} อนุมัติ</button>` });
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { await bapi("POST", "/leaves/" + x.id + "/approve", { approve: true, deduct: $("[name=deduct]", m.el).value }); toast("อนุมัติแล้ว"); m.close(); after(); }).catch(() => {});
}

/* ---------- เบิกเงินล่วงหน้า ---------- */
const nextPeriod = p => { const [y, m] = p.split("-").map(Number); return m === 12 ? (y + 1) + "-01" : y + "-" + String(m + 1).padStart(2, "0"); };
const realChannels = () => listNames("payment_channel").filter(n => !isCreditChannel(n));
const chanSelect = (name, sel) => `<select class="input" name="${name}">${opt("", "— เลือกบัญชีที่จ่ายเงิน —")}${realChannels().map(n => opt(n, n, n === sel)).join("")}</select>`;
BRANCH_PAGES.advance = { title: () => "เบิกเงินล่วงหน้า", state: { status: "" }, async render(c) {
  const st = this.state, self = this, ed = canEdit("advance");
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>เบิกเงินล่วงหน้า</h2><div class="muted small">ขอเบิก → ผู้อนุมัติกดอนุมัติพร้อมเลือกบัญชีที่จ่าย → ระบบลงรายจ่ายทันที และหักคืนในงวดเงินเดือนอัตโนมัติ (ไม่บันทึกค่าใช้จ่ายซ้ำ)</div></div>${rangeBar()}${ed ? `<button class="btn primary" data-new>${icon("plus")} ขอเบิกเงิน</button>` : ""}</div>
    <div class="pay-grid" data-kpi style="margin-bottom:14px"></div>
    <div class="card"><div class="toolbar">${statusSeg(st, ["pending", "approved", "rejected", "cancelled"])}<div class="grow"></div><button class="btn sm" data-csv>${icon("download")} CSV</button></div><div class="tbl-wrap" data-tbl><div class="boot" style="height:160px"><div class="spinner"></div></div></div></div>`;
  bindRange(c, () => self.render(c));
  $$("[data-sv]", c).forEach(b => { b.onclick = () => { st.status = b.dataset.sv; self.render(c); }; });
  const emps = await loadEmps(true);
  if (ed) $("[data-new]", c).onclick = () => advanceModal(emps, () => self.render(c));
  const r = await bapi("GET", "/advances?" + rq() + (st.status ? "&status=" + st.status : ""));
  const A = r.advances;
  $("[data-kpi]", c).innerHTML = `<div class="mini-kpi"><div class="l">รออนุมัติ</div><div class="v" style="color:${A.some(x => x.status === "pending") ? "var(--warn)" : ""}">${A.filter(x => x.status === "pending").length} รายการ</div></div>
    <div class="mini-kpi"><div class="l">อนุมัติแล้วในช่วงนี้</div><div class="v">${baht(A.filter(x => x.status === "approved").reduce((a, x) => a + x.amount, 0))}</div></div>
    <div class="mini-kpi"><div class="l">ยังไม่ได้หักคืน (ทั้งหมด)</div><div class="v" style="color:var(--primary)">${baht(r.outstanding.amount)}</div><div class="small muted">${r.outstanding.count} รายการ</div></div>
    <div class="mini-kpi"><div class="l">หักคืนแล้ว (รายการในช่วงนี้)</div><div class="v">${baht(A.reduce((a, x) => a + (x.deducted || 0), 0))}</div></div>`;
  $("[data-tbl]", c).innerHTML = A.length ? `<table class="tbl"><thead><tr><th>วันที่ขอ</th><th>พนักงาน</th><th class="num">จำนวนเงิน</th><th>หักคืนงวด</th><th>เหตุผล</th><th>สถานะ</th><th>จ่ายจาก / เอกสาร</th><th></th></tr></thead><tbody>
    ${A.map(x => `<tr><td>${thDate(x.date, true)}</td><td class="bold">${esc(x.empName)}</td><td class="num bold">${fmt(x.amount)}</td>
      <td class="small">${thMonth(x.deductPeriod)}${x.payrollRunId ? `<div><span class="chip good plain">หักคืนครบแล้ว</span></div>` : x.deducted > 0 ? `<div><span class="chip warn plain">หักแล้ว ${fmt(x.deducted)} · เหลือ ${fmt(x.remaining)}</span></div>` : ""}</td><td class="small"><div class="desc">${esc(x.reason || "-")}</div><div class="muted">โดย ${esc(x.requestedBy)}</div>${x.photos || ed ? `<button class="btn ghost sm" style="margin-top:3px;padding:2px 8px" data-advph="${x.id}">📷 ${x.photos ? x.photos + " รูป" : "แนบรูป"}</button>` : ""}</td><td>${statusCell(x)}</td>
      <td class="small">${x.payChannel ? esc(x.payChannel) + " · " + thDate(x.payDate, true) : ""}${x.docNo ? `<div><a href="#" class="doc" data-doc="${x.recordId}">${esc(x.docNo)}</a></div>` : ""}</td>
      <td style="white-space:nowrap">${x.status === "pending" && r.canApprove ? `<button class="btn sm primary" data-ap="${x.id}">อนุมัติ</button> <button class="btn sm" data-rj="${x.id}">ไม่อนุมัติ</button> ` : ""}
        ${x.status === "approved" && !x.payrollRunId && !x.deducted && r.canApprove ? `<button class="btn sm danger" data-cancel="${x.id}">ยกเลิก</button>` : ""}
        ${ed && (x.status === "pending" || ((x.status === "rejected" || x.status === "cancelled") && r.canApprove)) ? `<button class="btn ghost sm icon" data-del="${x.id}" title="ลบ">${icon("trash")}</button>` : ""}</td></tr>`).join("")}</tbody></table>` : emptyBox("ไม่มีรายการเบิกเงินในช่วงนี้", "cash");
  const find = id => A.find(x => x.id === id);
  $$("[data-doc]", c).forEach(a => { a.onclick = e => { e.preventDefault(); openDoc("expense", a.dataset.doc, () => self.render(c)); }; });
  $$("[data-advph]", c).forEach(b => { b.onclick = () => advPhotos(find(b.dataset.advph), ed, () => self.render(c)); });
  $$("[data-ap]", c).forEach(b => { b.onclick = () => advanceApprove(find(b.dataset.ap), () => self.render(c)); });
  $$("[data-rj]", c).forEach(b => { b.onclick = async () => { const reason = await askReason("ไม่อนุมัติการเบิกเงิน"); if (!reason) return; try { await bapi("POST", "/advances/" + b.dataset.rj + "/approve", { approve: false, reason }); toast("บันทึกแล้ว"); self.render(c); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-cancel]", c).forEach(b => { b.onclick = async () => { const x = find(b.dataset.cancel); if (!await confirmBox(`ยกเลิกการเบิกเงินของ ${x.empName} ${baht(x.amount)}?\nเอกสารรายจ่าย ${x.docNo} ที่สร้างอัตโนมัติจะถูกลบ (เงินกลับเข้าบัญชี ${x.payChannel})`, { danger: true, okText: "ยกเลิกการเบิก" })) return; try { await bapi("POST", "/advances/" + x.id + "/cancel", {}); toast("ยกเลิกแล้ว"); self.render(c); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-del]", c).forEach(b => { b.onclick = async () => { if (!await confirmBox("ลบคำขอเบิกเงินนี้?", { danger: true, okText: "ลบ" })) return; try { await bapi("DELETE", "/advances/" + b.dataset.del); toast("ลบแล้ว"); self.render(c); } catch (e) { toast(e.message, "bad"); } }; });
  $("[data-csv]", c).onclick = () => downloadCSV("advances-" + S.range.from + "_" + S.range.to + ".csv", [["วันที่", "พนักงาน", "จำนวนเงิน", "หักคืนงวด", "เหตุผล", "สถานะ", "ผู้ขอ", "ผู้อนุมัติ", "จ่ายจาก", "เอกสาร", "หักคืนแล้ว"],
    ...A.map(x => [x.date, x.empName, x.amount, x.deductPeriod, x.reason, RSTATUS[x.status][0], x.requestedBy, x.approvedBy, x.payChannel, x.docNo, x.payrollRunId ? "ใช่" : ""])]);
} };
function advanceModal(emps, after) {
  const t = today();
  const m = openModal({ title: "ขอเบิกเงินล่วงหน้า", body: `<div class="grid g2">
      <label class="field"><span>พนักงาน <em>*</em></span><select class="input" name="employeeId">${empOpts(emps, "", "— เลือกพนักงาน —")}</select></label>
      <label class="field"><span>จำนวนเงิน (บาท) <em>*</em></span><input class="input num" name="amount" inputmode="decimal" placeholder="0.00"></label>
      <label class="field"><span>วันที่ขอเบิก</span><input type="date" class="input" name="date" value="${t}"></label>
      <label class="field"><span>หักคืนในงวดเงินเดือน</span><input type="month" class="input" name="deductPeriod" value="${t.slice(0, 7)}"></label></div>
    <label class="field" style="margin-top:14px"><span>เหตุผล</span><input class="input" name="reason" placeholder="เช่น ค่าเทอมลูก"></label>
    <div class="field" style="margin-top:12px"><span style="display:block;font-size:13px;color:var(--text-2);margin-bottom:5px;font-weight:500">แนบรูป (ไม่บังคับ) เช่น ใบเสร็จ / หลักฐาน — จะแนบในเอกสารรายจ่ายตอนอนุมัติ</span><div data-ph></div></div>
    ${approver("advance") ? `<div class="card card-b" style="margin-top:14px;background:var(--surface-2)"><label class="check"><input type="checkbox" name="approveNow"> อนุมัติและจ่ายเงินทันที</label><div class="grid g2 hidden" style="margin-top:10px" data-paywrap>
      <label class="field"><span>จ่ายจากบัญชี</span>${chanSelect("channel", realChannels().find(n => /สด/.test(n)) || "")}</label><label class="field"><span>วันที่จ่าย</span><input type="date" class="input" name="payDate" value="${t}"></label></div></div>` : `<div class="info-box" style="margin-top:14px">คำขอจะรอผู้อนุมัติ เมื่ออนุมัติแล้วระบบจะลงรายจ่ายและหักคืนในงวดเงินเดือนให้อัตโนมัติ</div>`}`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} บันทึก</button>` });
  const an = $("[name=approveNow]", m.el); if (an) an.onchange = () => $("[data-paywrap]", m.el).classList.toggle("hidden", !an.checked);
  const photos = []; photoPicker($("[data-ph]", m.el), photos, "ถ่าย / เลือกรูป");
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const f = formData(m.el); if (!f.employeeId) throw new Error("กรุณาเลือกพนักงาน"); f.amount = num(f.amount, NaN); f.photos = photoBody(photos);
    if (f.approveNow && !f.channel) throw new Error("กรุณาเลือกบัญชีที่จ่ายเงิน");
    const r = await bapi("POST", "/advances", f); toast(r.docNo ? "อนุมัติและลงรายจ่ายแล้ว · " + r.docNo : "บันทึกคำขอแล้ว · รอผู้อนุมัติ"); m.close(); after(); }).catch(() => {});
}
// รูปแนบของการเบิกเงิน: ดู / แนบเพิ่ม (อนุมัติแล้วจะแนบในเอกสารรายจ่ายด้วย)
async function advPhotos(x, ed, after) {
  let fl; try { fl = (await bapi("GET", "/advances/" + x.id + "/files")).files; } catch (e) { return toast(e.message, "bad"); }
  const url = f => authUrl("/att-files/" + f.id);
  const m = openModal({ title: "รูปแนบ · เบิกเงิน " + esc(x.empName) + " " + baht(x.amount), body: `<div class="po-ph">${fl.map(f => `<div class="ph-t" data-v="${f.id}" style="${/^image/.test(f.mime) ? `background-image:url('${url(f)}')` : ""}">${/^image/.test(f.mime) ? "" : "PDF"}${ed ? `<button type="button" data-rmf="${f.id}">×</button>` : ""}</div>`).join("")}
    ${ed ? `<label class="ph-add">${icon("plus")}<span>แนบรูป</span><input type="file" accept="image/*,application/pdf" multiple hidden data-addf></label>` : ""}</div>${!fl.length && !ed ? emptyBox("ไม่มีรูปแนบ", "image") : ""}
    ${x.docNo ? `<div class="small muted" style="margin-top:10px">รูปจะแสดงในเอกสารรายจ่าย ${esc(x.docNo)} ด้วย</div>` : ""}`, foot: `<button class="btn" data-close>ปิด</button>` });
  let changed = false; const oc = m.close; m.close = () => { oc(); if (changed) after(); }; $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
  $$("[data-v]", m.el).forEach(t => { t.onclick = e => { if (e.target.dataset.rmf) return; const imgs = fl.filter(f => /^image/.test(f.mime)), f = fl.find(y => y.id === t.dataset.v);
    if (/^image/.test(f.mime)) lightbox(imgs.map(y => ({ url: url(y), name: y.filename })), imgs.indexOf(f)); else window.open(url(f), "_blank"); }; });
  $$("[data-rmf]", m.el).forEach(b => { b.onclick = async e => { e.stopPropagation(); if (!await confirmBox("ลบรูปนี้?", { danger: true, okText: "ลบ" })) return; try { await bapi("DELETE", "/att-files/" + b.dataset.rmf); changed = true; oc(); advPhotos(x, ed, after); } catch (er) { toast(er.message, "bad"); } }; });
  const af = $("[data-addf]", m.el); if (af) af.onchange = async e => { try { for (const f of Array.from(e.target.files)) { const y = await fileToB64(f, 1800); await bapi("POST", "/advances/" + x.id + "/files", { filename: y.filename, mime: y.mime, data: y.data }); } changed = true; toast("แนบรูปแล้ว"); oc(); advPhotos(x, ed, after); } catch (er) { toast(er.message, "bad"); } };
}
function advanceApprove(x, after) {
  const m = openModal({ title: "อนุมัติเบิกเงิน · " + esc(x.empName), body: `<div class="mini-kpi" style="margin-bottom:14px"><div class="l">จำนวนเงิน</div><div class="v">${baht(x.amount)}</div><div class="small muted">${esc(x.reason || "")} · ขอโดย ${esc(x.requestedBy)}</div></div>
    <div class="grid g2"><label class="field"><span>จ่ายจากบัญชี <em>*</em></span>${chanSelect("channel", realChannels().find(n => /สด/.test(n)) || "")}</label><label class="field"><span>วันที่จ่าย</span><input type="date" class="input" name="date" value="${today()}"></label>
    <label class="field"><span>หักคืนในงวดเงินเดือน</span><input type="month" class="input" name="deductPeriod" value="${esc(x.deductPeriod)}"></label></div>
    <div class="info-box" style="margin-top:14px">ระบบจะสร้าง <b>เอกสารรายจ่าย</b> ${baht(x.amount)} หักเงินจากบัญชีที่เลือกทันที และหักคืนจากเงินเดือนงวดที่ระบุ (ตอนจ่ายเงินเดือนจะลงรายจ่ายเฉพาะยอดสุทธิ จึงไม่ซ้ำ)</div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} อนุมัติและจ่ายเงิน</button>` });
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const f = formData(m.el); if (!f.channel) throw new Error("กรุณาเลือกบัญชีที่จ่ายเงิน");
    const r = await bapi("POST", "/advances/" + x.id + "/approve", { approve: true, ...f }); toast("อนุมัติแล้ว · สร้างเอกสาร " + r.docNo); m.close(); after(); }).catch(() => {});
}

/* ---------- ลงเวลา / เช็คอิน ---------- */
const hhmm = ms => ms ? new Date(ms).toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }) : "-";
const fmtHrs = min => min > 0 ? Math.floor(min / 60) + " ชม. " + String(Math.round(min % 60)).padStart(2, "0") + " น." : "-";
// รวมรายการเข้า-ออกของแต่ละคนต่อวัน
function attDays(entries) {
  const g = {};
  entries.forEach(e => { const k = e.employeeId + "|" + e.date; (g[k] = g[k] || { employeeId: e.employeeId, empName: e.empName, date: e.date, list: [] }).list.push(e); });
  return Object.values(g).map(d => {
    d.list.sort((a, b) => a.at - b.at);
    const ins = d.list.filter(x => x.kind === "in"), outs = d.list.filter(x => x.kind === "out");
    let mins = 0, open = null; d.list.forEach(x => { if (x.kind === "in") open = x.at; else if (open) { mins += (x.at - open) / 60000; open = null; } });
    return { ...d, first: ins[0] || null, last: outs[outs.length - 1] || null, minutes: mins, lateMin: ins[0] ? ins[0].lateMin : 0, manual: d.list.some(x => x.manual), working: !!open };
  }).sort((a, b) => b.date.localeCompare(a.date) || a.empName.localeCompare(b.empName));
}
BRANCH_PAGES.attendance = { title: () => "ลงเวลา / เช็คอิน", state: { tab: "day", day: "", month: "" }, async render(c) {
  const st = this.state, self = this, ed = canEdit("attendance");
  st.day = st.day || today(); st.month = st.month || today().slice(0, 7);
  const link = location.origin + location.pathname + "#/checkin/" + S.bid;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>ลงเวลาเข้า-ออกงาน</h2><div class="muted small">กดปุ่มลงเวลา ระบบบันทึกเวลาจริงให้อัตโนมัติ · หรือพนักงานเช็คอินด้วย GPS ผ่านลิงก์ของสาขา</div></div>${ed ? `<button class="btn primary att-now-btn" data-new>${icon("clock")} ลงเวลาเข้า / ออก</button>` : ""}</div>
    <div class="card" style="margin-bottom:14px" data-linkcard></div>
    <div class="tabs"><button data-tab="day" class="${st.tab === "day" ? "on" : ""}">รายวัน</button><button data-tab="month" class="${st.tab === "month" ? "on" : ""}">สรุปรายเดือน</button></div><div data-body><div class="boot" style="height:160px"><div class="spinner"></div></div></div>`;
  $$("[data-tab]", c).forEach(b => { b.onclick = () => { st.tab = b.dataset.tab; self.render(c); }; });
  const emps = await loadEmps(true);
  if (ed) $("[data-new]", c).onclick = () => attPunchModal(emps, () => self.render(c));
  const from = st.tab === "day" ? st.day : st.month + "-01", to = st.tab === "day" ? st.day : monthEnd(st.month);
  const r = await bapi("GET", `/attendance?from=${from}&to=${to}`);
  const cfg = r.settings;
  $("[data-linkcard]", c).innerHTML = `<div class="card-b row wrap"><div class="acc-ic">${icon("pin")}</div><div class="grow" style="min-width:220px"><div class="bold">ลิงก์เช็คอินของสาขา ${cfg.enabled ? `<span class="chip good">เปิดใช้งาน</span>` : `<span class="chip bad">ปิดอยู่</span>`}</div>
    <div class="muted small">${cfg.enabled ? `เข้างาน ${esc(cfg.workStart)} น. · ผ่อนผัน ${cfg.lateGrace} นาที · ต้องอยู่ห่างร้านไม่เกิน ${fmt0(cfg.radius)} เมตร` : "ผู้ดูแลระบบ (Admin) เปิดใช้และตั้งพิกัดร้านได้ที่ จัดการสาขา → ตั้งค่าเช็คอิน"}</div>
    <div class="small" style="margin-top:4px;word-break:break-all"><a href="${esc(link)}" target="_blank">${esc(link)}</a></div></div><button class="btn sm" data-copy>${icon("copy")} คัดลอกลิงก์</button></div>`;
  $("[data-copy]", c).onclick = () => { navigator.clipboard && navigator.clipboard.writeText(link).then(() => toast("คัดลอกลิงก์แล้ว — ส่งให้พนักงานเปิดบนมือถือ"), () => toast(link)); };
  const days = attDays(r.entries); const body = $("[data-body]", c);
  if (st.tab === "day") {
    const active = emps.filter(e => e.active);
    const rows = active.map(e => ({ e, d: days.find(x => x.employeeId === e.id) }));
    body.innerHTML = `<div class="card"><div class="toolbar"><button class="btn sm icon" data-prev>${icon("back")}</button><input type="date" class="input sm" style="width:160px" value="${st.day}" data-day><button class="btn sm icon" data-next style="transform:scaleX(-1)">${icon("back")}</button><span class="muted small">${wdName(st.day)}</span><div class="grow"></div>
      <span class="small">มาทำงาน <b>${rows.filter(x => x.d).length}</b> / ${active.length} คน · สาย <b>${rows.filter(x => x.d && x.d.lateMin).length}</b> คน</span></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>พนักงาน</th><th>เข้างาน</th><th>ออกงาน</th><th class="num">ชั่วโมงทำงาน</th><th>มาสาย</th><th>ระยะห่าง / ที่มา</th><th></th></tr></thead><tbody>
      ${rows.map(({ e, d }) => !d ? `<tr><td class="bold">${esc(e.name)}</td><td colspan="6" class="muted">ไม่มีการลงเวลา</td></tr>` : `<tr><td class="bold">${esc(e.name)}</td><td>${d.first ? hhmm(d.first.at) : "-"}</td><td>${d.last ? hhmm(d.last.at) : d.working ? `<span class="chip blue">กำลังทำงาน</span>` : "-"}</td>
        <td class="num">${fmtHrs(d.minutes)}</td><td>${d.lateMin ? `<span class="chip warn">สาย ${d.lateMin} นาที</span>` : `<span class="chip good plain">ตรงเวลา</span>`}</td>
        <td class="small">${d.list.map(x => `<div>${x.kind === "in" ? "เข้า" : "ออก"} ${hhmm(x.at)} · ${x.manual ? `<span class="chip plain">บันทึกเอง</span> ${esc(x.createdBy)}${x.note ? " · " + esc(x.note) : ""}` : `${x.distance} ม.${x.lat != null ? ` <a href="https://www.google.com/maps?q=${x.lat},${x.lng}" target="_blank">แผนที่</a>` : ""} · ${esc(uaShort(x.ua))}`}
          ${ed ? ` <button class="btn ghost sm icon" style="height:22px;width:22px" data-delatt="${x.id}" title="ลบ">${icon("x")}</button>` : ""}</div>`).join("")}</td><td></td></tr>`).join("")}</tbody></table></div></div>`;
    $("[data-day]", body).onchange = e => { st.day = e.target.value || today(); self.render(c); };
    $("[data-prev]", body).onclick = () => { st.day = addDays(st.day, -1); self.render(c); };
    $("[data-next]", body).onclick = () => { st.day = addDays(st.day, 1); self.render(c); };
  } else {
    const sum = {}; days.forEach(d => { const s = sum[d.employeeId] = sum[d.employeeId] || { name: d.empName, days: 0, late: 0, lateMin: 0, minutes: 0, manual: 0 }; s.days++; if (d.lateMin) { s.late++; s.lateMin += d.lateMin; } s.minutes += d.minutes; if (d.manual) s.manual++; });
    const list = emps.filter(e => e.active || sum[e.id]).map(e => ({ e, s: sum[e.id] || { days: 0, late: 0, lateMin: 0, minutes: 0, manual: 0 } }));
    body.innerHTML = `<div class="card"><div class="toolbar"><input type="month" class="input sm" style="width:170px" value="${st.month}" data-month><div class="grow"></div><button class="btn sm" data-csv>${icon("download")} CSV</button></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>พนักงาน</th><th class="num">วันมาทำงาน</th><th class="num">มาสาย (ครั้ง)</th><th class="num">สายรวม (นาที)</th><th class="num">ชั่วโมงรวม</th><th class="num">วันที่บันทึกเอง</th></tr></thead><tbody>
      ${list.map(({ e, s }) => `<tr class="click" data-emp="${e.id}"><td class="bold">${esc(e.name)}</td><td class="num bold">${s.days}</td><td class="num ${s.late ? "neg" : ""}">${s.late}</td><td class="num">${s.lateMin}</td><td class="num">${fmtHrs(s.minutes)}</td><td class="num muted">${s.manual}</td></tr>`).join("")}</tbody></table></div></div>
      <div class="field-hint" style="margin-top:10px">กดที่ชื่อเพื่อดูรายวันของคนนั้น · วันมาทำงานของพนักงานรายวันจะถูกดึงเข้างวดเงินเดือนเมื่อกด “ดึงข้อมูลอัตโนมัติ”</div>`;
    $("[data-month]", body).onchange = e => { st.month = e.target.value || today().slice(0, 7); self.render(c); };
    $$("[data-emp]", body).forEach(tr => { tr.onclick = () => { const e = emps.find(x => x.id === tr.dataset.emp); const ds = days.filter(d => d.employeeId === e.id).sort((a, b) => a.date.localeCompare(b.date));
      openModal({ title: esc(e.name) + " · " + thMonth(st.month), size: "lg", body: ds.length ? `<div class="card tbl-wrap"><table class="tbl"><thead><tr><th>วันที่</th><th>เข้า</th><th>ออก</th><th class="num">ชั่วโมง</th><th>สาย</th><th></th></tr></thead><tbody>${ds.map(d => `<tr><td>${thDate(d.date, true)} <span class="muted small">${wdName(d.date)}</span></td><td>${d.first ? hhmm(d.first.at) : "-"}</td><td>${d.last ? hhmm(d.last.at) : "-"}</td><td class="num">${fmtHrs(d.minutes)}</td><td>${d.lateMin ? d.lateMin + " นาที" : "-"}</td><td>${d.manual ? `<span class="chip plain">บันทึกเอง</span>` : ""}</td></tr>`).join("")}</tbody></table></div>` : emptyBox("ไม่มีการลงเวลาในเดือนนี้", "clock"), foot: `<button class="btn" data-close>ปิด</button>` }); }; });
    $("[data-csv]", body).onclick = () => downloadCSV("attendance-" + st.month + ".csv", [["พนักงาน", "วันที่", "เข้า", "ออก", "นาทีทำงาน", "สาย (นาที)", "บันทึกเอง"], ...days.slice().reverse().map(d => [d.empName, d.date, d.first ? hhmm(d.first.at) : "", d.last ? hhmm(d.last.at) : "", Math.round(d.minutes), d.lateMin, d.manual ? "ใช่" : ""])]);
  }
  $$("[data-delatt]", c).forEach(b => { b.onclick = async () => { if (!await confirmBox("ลบรายการลงเวลานี้?", { danger: true, okText: "ลบ" })) return; await bapi("DELETE", "/attendance/" + b.dataset.delatt); toast("ลบแล้ว"); self.render(c); }; });
} };
// ลงเวลาแบบกดปุ่มเดียว — ระบบบันทึกเวลาจริง ณ ตอนกด (ไม่ต้องใส่วันที่/เวลา)
function attPunchModal(emps, after) {
  const clk = () => new Date().toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  let tick = null, changed = false;
  const m = openModal({ title: "ลงเวลาเข้า / ออก", body: `<div class="ci-clock" data-clk>${clk()}</div><div class="muted small" style="text-align:center;margin:-6px 0 12px">${thDate(today())} · กดปุ่มที่ชื่อพนักงาน ระบบบันทึกเวลาตอนกดให้เลย</div>
    <div data-res></div><div class="att-list" data-list><div class="boot" style="height:120px"><div class="spinner"></div></div></div>
    ${S.binfo.full ? `<div style="text-align:center;margin-top:12px"><button class="btn ghost sm" data-back>ลืมลงเวลา? บันทึกย้อนหลัง</button></div>` : ""}`,
    foot: `<button class="btn" data-close>ปิด</button>`, onClose: () => { clearInterval(tick); if (changed) after(); } });
  tick = setInterval(() => { const x = $("[data-clk]", m.el); if (x) x.textContent = clk(); }, 1000);
  const bk = $("[data-back]", m.el); if (bk) bk.onclick = () => { m.close(); attManualModal(emps, today(), after); };
  const draw = async () => {
    const r = await bapi("GET", "/attendance/today"), by = {};
    r.entries.forEach(x => { (by[x.employeeId] = by[x.employeeId] || []).push(x); });
    const list = emps.filter(e => e.active !== false);
    $("[data-list]", m.el).innerHTML = list.length ? list.map(e => { const l = by[e.id] || [], last = l[l.length - 1], isIn = last && last.kind === "in";
      return `<div class="att-row ${isIn ? "in" : ""}"><div class="grow"><div class="bold">${esc(e.name)}${e.nickname ? ` <span class="muted small">(${esc(e.nickname)})</span>` : ""}</div>
        <div class="small muted">${l.length ? l.map(x => `${x.kind === "in" ? "🟢 เข้า" : "🔴 ออก"} ${hhmm(x.at)}`).join(" · ") : "ยังไม่ลงเวลาวันนี้"}</div></div>
        <button class="btn ${isIn ? "att-out" : "primary"}" data-punch="${e.id}">${isIn ? "ลงเวลาออก" : "ลงเวลาเข้า"}</button></div>`; }).join("") : emptyBox("ยังไม่มีพนักงานในสาขานี้", "users");
    $$("[data-punch]", m.el).forEach(b => { b.onclick = () => withBtn(b, async () => {
      const x = await bapi("POST", "/attendance/now", { employeeId: b.dataset.punch }); changed = true;
      const w = x.work || {};
      $("[data-res]", m.el).innerHTML = x.action === "in"
        ? `<div class="ci-res ok">✅ ${esc(x.employee.name)} ลงเวลาเข้า <b>${hhmm(x.at)} น.</b>${x.lateMin ? ` · <span class="neg">สาย ${otTxt(x.lateMin)}</span>` : " · ตรงเวลา 👍"}</div>`
        : `<div class="ci-res ok">👋 ${esc(x.employee.name)} ลงเวลาออก <b>${hhmm(x.at)} น.</b> · ทำงาน ${otTxt(w.workedMin || 0)}${w.otRequested ? `<br><span class="small">⏱ เกินเวลางาน ${otTxt(w.otMin)} — ส่งคำขออนุมัติโอทีให้แล้ว</span>` : ""}</div>`;
      toast((x.action === "in" ? "ลงเวลาเข้า " : "ลงเวลาออก ") + x.employee.name + " " + hhmm(x.at) + " น.");
      await draw(); }).catch(() => {}); });
  };
  draw().catch(e => { $("[data-list]", m.el).innerHTML = `<div class="err-box">${esc(e.message)}</div>`; });
}
function attManualModal(emps, day, after) {
  const m = openModal({ title: "บันทึกเวลาย้อนหลัง (ลืมลงเวลา)", body: `<div class="grid g2"><label class="field"><span>พนักงาน <em>*</em></span><select class="input" name="employeeId">${empOpts(emps, "", "— เลือกพนักงาน —")}</select></label><label class="field"><span>วันที่</span><input type="date" class="input" name="date" value="${day}"></label>
    <label class="field"><span>เวลาเข้า</span><input type="time" class="input" name="timeIn" value="${esc(S.binfo.branch.checkin.workStart)}"></label><label class="field"><span>เวลาออก (ไม่บังคับ)</span><input type="time" class="input" name="timeOut"></label></div>
    <label class="field" style="margin-top:14px"><span>หมายเหตุ</span><input class="input" name="note" placeholder="เช่น ลืมเช็คอิน, มือถือแบตหมด"></label><div class="field-hint" style="margin-top:8px">รายการนี้จะแสดงว่า “บันทึกเอง” พร้อมชื่อผู้บันทึก และเก็บใน Log</div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} บันทึก</button>` });
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const f = formData(m.el); if (!f.employeeId) throw new Error("กรุณาเลือกพนักงาน"); await bapi("POST", "/attendance", f); toast("บันทึกแล้ว"); m.close(); after(); }).catch(() => {});
}

/* ---------- รออนุมัติ ---------- */
BRANCH_PAGES.approvals = { title: () => "รออนุมัติ", async render(c) {
  const self = this;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>รายการรออนุมัติ</h2><div class="muted small">ใบขอซื้อ / รอรับสินค้า / สต็อก / การลา / OT / การเบิกเงิน ที่รอคุณพิจารณา</div></div></div><div data-body><div class="boot" style="height:200px"><div class="spinner"></div></div></div>`;
  const r = await bapi("GET", "/approvals"); const after = async () => { await refreshPending(); if (c.dataset.embed) return self.render(c); renderBranch(S.bid, "approvals", []); };
  let html = "";
  if (r.approve.stock && r.recv) { const nL = r.recv.reduce((a, g) => a + g.lines.length, 0);
    html += `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">📦 รอรับสินค้า <span class="chip warn plain">${nL}</span></h3>${r.recv.length > 1 ? `<button class="btn sm primary" data-recvall>✅ รับทั้งหมด…</button>` : ""}</div>
      ${r.recv.length ? `<div class="muted small" style="padding:0 16px 8px">ซื้อแล้วแต่ยังไม่ได้รับของ — ยังไม่นับเข้าสต็อกจนกว่าจะกดยืนยันรับ</div>` + r.recv.map((g, k) => `<div class="list-row recv-ap"><div class="grow">
          <div class="bold">${esc(g.description || g.lines.map(l => l.name).join(", "))}</div>
          <div class="muted small">${[g.docNo ? esc(g.docNo) : "", g.card ? "ผ่อนบัตร " + esc(g.card) + (g.months ? " " + g.months + " งวด" : "") : "", g.party ? esc(g.party) : "", g.date ? "ซื้อ " + thDate(g.date, true) : "", g.total ? baht(g.total) : ""].filter(Boolean).join(" · ")}</div>
          <div class="recv-chips">${g.lines.map(l => `<span class="chip plain">${esc(l.name)} ${recvLineQty(l)}</span>`).join("")}</div></div>
        <div class="recv-acts"><button class="btn sm primary" data-recvg="${k}">✅ ยืนยันรับ</button>${g.recordId && g.recType ? `<button class="btn sm" data-recvdoc="${k}">เปิดเอกสาร</button>` : ""}</div></div>`).join("")
        : emptyBox("ไม่มีสินค้ารอรับ", "check")}</div>`; }
  if (r.approve.stock && r.pos) html += `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">${icon("file", "").replace("<svg", '<svg style="width:17px;height:17px;vertical-align:-3px"')} ใบขอซื้อ (PO) <span class="chip warn plain">${r.pos.length}</span></h3></div>
    ${r.pos.length ? `<div class="card-b">${poApproveCards(r.pos)}</div>` : emptyBox("ไม่มีใบขอซื้อรออนุมัติ", "check")}</div>`;
  if (r.approve.stock) html += `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">${icon("stock", "").replace("<svg", '<svg style="width:17px;height:17px;vertical-align:-3px"')} สต็อก <span class="chip warn plain">${r.stock.length}</span></h3>${r.stock.length > 1 ? `<button class="btn sm primary" data-allst>อนุมัติที่เลือก</button><button class="btn sm" data-rjst>ไม่อนุมัติที่เลือก</button>` : ""}</div>
    ${r.stock.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:30px"><input type="checkbox" data-chkall checked></th><th>วันที่</th><th>สินค้า</th><th>ประเภท</th><th class="num">จำนวน</th><th class="num">คงเหลือตอนนี้</th><th>ผู้บันทึก / หมายเหตุ</th><th></th></tr></thead><tbody>
      ${r.stock.map(m => `<tr><td><input type="checkbox" data-chk="${m.id}" checked></td><td>${thDate(m.date, true)}</td><td class="bold">${esc(m.itemName)}</td><td><span class="chip ${m.xferDir ? "violet" : MOVE[m.kind].chip}">${m.xferDir === "out" ? "โยกออก" : m.xferDir === "in" ? "รับโยก" : MOVE[m.kind].th}</span>${m.xferDir ? `<div class="muted small">${m.xferDir === "out" ? "→ " : "← "}${esc(m.xferBranch)}</div>` : ""}</td>
        <td class="num bold">${m.kind === "count" ? "นับได้ " + fmtQ(m.counted) : (m.qty > 0 ? "+" : "") + fmtQ(m.qty)} <span class="muted small">${esc(m.unit)}</span>${uNote(m)}${m.kind === "in" && m.unitCost ? `<div class="muted small">@ ${fmt(m.unitCost)}</div>` : ""}</td>
        <td class="num">${fmtQ(m.itemQty)}${m.kind === "count" ? `<div class="small ${m.counted - m.itemQty < 0 ? "neg" : "pos"}">ต่าง ${fmtQ(m.counted - m.itemQty)}</div>` : ""}</td><td class="small">${esc(m.createdBy)}<div class="muted">${thDateTime(m.createdAt)}${m.note ? " · " + esc(m.note) : ""}</div></td>
        <td style="white-space:nowrap"><button class="btn sm primary" data-apmove="${m.id}">อนุมัติ</button> <button class="btn sm" data-rjmove="${m.id}">ไม่อนุมัติ</button></td></tr>`).join("")}</tbody></table></div>` : emptyBox("ไม่มีรายการสต็อกรออนุมัติ", "check")}</div>`;
  if (r.approve.leave) html += `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">${icon("calendar", "").replace("<svg", '<svg style="width:17px;height:17px;vertical-align:-3px"')} ขาด-ลา <span class="chip warn plain">${r.leaves.length}</span></h3></div>
    ${r.leaves.length ? r.leaves.map(x => `<div class="list-row"><div class="grow"><div class="bold">${esc(x.empName)} · <span class="chip ${LEAVE_CHIP[x.kind]} plain">${esc(x.kindTh)}</span></div><div class="muted small">${thDate(x.dateFrom)}${x.dateTo !== x.dateFrom ? " – " + thDate(x.dateTo) : ""} · ${x.kind === "late" ? x.minutes + " นาที" : fmtQ(x.days) + " วัน"} · หัก ${baht(x.deduct)}${x.reason ? " · " + esc(x.reason) : ""} · โดย ${esc(x.requestedBy)}</div></div>
      <button class="btn sm primary" data-aplv="${x.id}">อนุมัติ</button><button class="btn sm" data-rjlv="${x.id}">ไม่อนุมัติ</button></div>`).join("") : emptyBox("ไม่มีรายการลารออนุมัติ", "check")}</div>`;
  if (r.approve.leave) html += `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">${icon("clock", "").replace("<svg", '<svg style="width:17px;height:17px;vertical-align:-3px"')} โอที (OT) <span class="chip warn plain">${(r.ots || []).length}</span></h3></div>
    <div class="muted small" style="padding:0 16px">ระบบส่งคำขออัตโนมัติเมื่อพนักงานลงเวลาออกเกินเวลางาน · อนุมัติแล้วจะถูกดึงเข้างวดเงินเดือน (ปุ่ม “ดึงข้อมูลอัตโนมัติ”)</div>
    ${(r.ots || []).length ? r.ots.map(x => `<div class="list-row"><div class="grow"><div class="bold">${esc(x.empName)} · <span class="chip violet plain">OT ${otTxt(x.minutes)}</span></div><div class="muted small">${thDate(x.date)} · เข้า ${hhmm(x.inAt)} – ออก ${hhmm(x.outAt)} น.</div></div>
      <button class="btn sm primary" data-apot="${x.id}">อนุมัติ</button><button class="btn sm" data-rjot="${x.id}">ไม่อนุมัติ</button></div>`).join("") : emptyBox("ไม่มีคำขอ OT รออนุมัติ", "check")}</div>`;
  if (r.approve.advance) html += `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">${icon("cash", "").replace("<svg", '<svg style="width:17px;height:17px;vertical-align:-3px"')} เบิกเงินล่วงหน้า <span class="chip warn plain">${r.advances.length}</span></h3></div>
    ${r.advances.length ? r.advances.map(x => `<div class="list-row"><div class="grow"><div class="bold">${esc(x.empName)} · ${baht(x.amount)}</div><div class="muted small">${thDate(x.date)} · หักคืนงวด ${thMonth(x.deductPeriod)}${x.reason ? " · " + esc(x.reason) : ""} · โดย ${esc(x.requestedBy)}</div></div>
      <button class="btn sm primary" data-apadv="${x.id}">อนุมัติ</button><button class="btn sm" data-rjadv="${x.id}">ไม่อนุมัติ</button></div>`).join("") : emptyBox("ไม่มีคำขอเบิกเงินรออนุมัติ", "check")}</div>`;
  $("[data-body]", c).innerHTML = html;
  if (c.dataset.embed) { const ph = $(".page-head", c); if (ph) ph.remove(); $$("[data-body] > .card", c).forEach(cd => { if ($(".empty", cd)) cd.remove(); }); if (!$("[data-body] > .card", c)) $("[data-body]", c).innerHTML = emptyBox("ไม่มีรายการรออนุมัติแล้ว 👍", "check"); }
  if (r.recv) { const ra = $("[data-recvall]", c); if (ra) ra.onclick = () => recvGoodsModal(r.recv, after);
    $$("[data-recvg]", c).forEach(b => { b.onclick = () => recvGoodsModal([r.recv[+b.dataset.recvg]], after); });
    $$("[data-recvdoc]", c).forEach(b => { b.onclick = () => { const g = r.recv[+b.dataset.recvdoc]; openDoc(g.recType, g.recordId, after); }; }); }
  if (r.pos) bindPoApprove(c, r.pos, after);
  bindMoveDeletes(c, after);
  const picked = () => $$("[data-chk]", c).filter(x => x.checked).map(x => x.dataset.chk);
  const ca = $("[data-chkall]", c); if (ca) ca.onchange = () => $$("[data-chk]", c).forEach(x => { x.checked = ca.checked; });
  const as = $("[data-allst]", c); if (as) as.onclick = () => { const ids = picked(); if (!ids.length) return toast("ยังไม่ได้เลือกรายการ", "bad"); stockDecide(ids, true, after); };
  const rs = $("[data-rjst]", c); if (rs) rs.onclick = () => { const ids = picked(); if (!ids.length) return toast("ยังไม่ได้เลือกรายการ", "bad"); stockDecide(ids, false, after); };
  $$("[data-aplv]", c).forEach(b => { b.onclick = () => leaveApprove(r.leaves.find(x => x.id === b.dataset.aplv), after); });
  $$("[data-rjlv]", c).forEach(b => { b.onclick = async () => { const reason = await askReason("ไม่อนุมัติการลา"); if (!reason) return; try { await bapi("POST", "/leaves/" + b.dataset.rjlv + "/approve", { approve: false, reason }); toast("บันทึกแล้ว"); after(); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-apot]", c).forEach(b => { b.onclick = () => otApprove(r.ots.find(x => x.id === b.dataset.apot), after); });
  $$("[data-rjot]", c).forEach(b => { b.onclick = async () => { const reason = await askReason("ไม่อนุมัติ OT"); if (!reason) return; try { await bapi("POST", "/ot/" + b.dataset.rjot + "/approve", { approve: false, reason }); toast("บันทึกแล้ว"); after(); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-apadv]", c).forEach(b => { b.onclick = () => advanceApprove(r.advances.find(x => x.id === b.dataset.apadv), after); });
  $$("[data-rjadv]", c).forEach(b => { b.onclick = async () => { const reason = await askReason("ไม่อนุมัติการเบิกเงิน"); if (!reason) return; try { await bapi("POST", "/advances/" + b.dataset.rjadv + "/approve", { approve: false, reason }); toast("บันทึกแล้ว"); after(); } catch (e) { toast(e.message, "bad"); } }; });
} };

const otTxt = m => { m = Math.round(m); const h = Math.floor(m / 60), mm = m % 60; return (h ? h + " ชม. " : "") + (mm || !h ? mm + " นาที" : ""); };
function otApprove(x, after) {
  const md = openModal({ title: "อนุมัติ OT · " + esc(x.empName), body: `<div class="muted small" style="margin-bottom:10px">${thDate(x.date)} · เข้า ${hhmm(x.inAt)} – ออก ${hhmm(x.outAt)} น. · ระบบคำนวณ OT ได้ <b>${otTxt(x.minutes)}</b></div>
    <label class="field"><span>จำนวนนาที OT ที่อนุมัติ (แก้ได้)</span><input class="input num" data-om inputmode="numeric" value="${x.minutes}"></label><div class="muted small" data-oh></div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} อนุมัติ</button>` });
  const inp = $("[data-om]", md.el), upd = () => { $("[data-oh]", md.el).textContent = "= " + otTxt(num(inp.value)) + " (" + (num(inp.value) / 60).toFixed(2) + " ชม.)"; }; inp.oninput = upd; upd();
  const ok = $("[data-ok]", md.el); ok.onclick = () => withBtn(ok, async () => { await bapi("POST", "/ot/" + x.id + "/approve", { approve: true, minutes: num(inp.value) }); md.close(); toast("อนุมัติ OT แล้ว"); after(); }).catch(() => {});
}
/* ---------- งบการเงิน ---------- */
BRANCH_PAGES.statements = { title: () => "งบการเงิน", state: { tab: "pl", date: "", inv: true }, async render(c) {
  const st = this.state, self = this; st.date = st.date || today();
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>งบการเงิน</h2><div class="muted small">ตัวเลขไม่รวม VAT · จัดกลุ่มตามที่ตั้งไว้ในเมนู “หมวด & ช่องทาง” (หมวดที่ยังไม่ตั้ง ระบบเดาจากชื่อ)</div></div>
    ${st.tab === "pl" ? rangeBar() : `<label class="row"><span class="muted small">ณ วันที่</span><input type="date" class="input sm" style="width:160px" value="${st.date}" data-date></label>`}
    <label class="check small" title="ใช้มูลค่าสต็อกจากระบบ ปรับต้นทุนขายด้วยสินค้าคงเหลือต้นงวด/ปลายงวด"><input type="checkbox" data-inv ${st.inv ? "checked" : ""}> ปรับสินค้าคงเหลือ (ตรวจนับ)</label><button class="btn" data-print>${icon("print")} พิมพ์ / PDF</button></div>
    <div class="tabs"><button data-tab="pl" class="${st.tab === "pl" ? "on" : ""}">งบกำไรขาดทุน (P&L)</button><button data-tab="bs" class="${st.tab === "bs" ? "on" : ""}">งบแสดงฐานะการเงิน (BS)</button></div>
    <div data-body><div class="boot" style="height:240px"><div class="spinner"></div></div></div>`;
  $$("[data-tab]", c).forEach(b => { b.onclick = () => { st.tab = b.dataset.tab; self.render(c); }; });
  $("[data-inv]", c).onchange = e => { st.inv = e.target.checked; self.render(c); };
  if (st.tab === "pl") bindRange(c, () => self.render(c)); else $("[data-date]", c).onchange = e => { st.date = e.target.value || today(); self.render(c); };
  const L = (name, v, o = {}) => `<tr class="${o.cls || ""}"><td style="padding-left:${o.indent ? 30 : 14}px">${o.bold ? `<b>${name}</b>` : name}</td><td class="num ${o.bold ? "bold" : ""} ${v < 0 ? "neg" : ""}">${v == null ? "" : (o.paren && v ? "(" + fmt(Math.abs(v)) + ")" : fmt(v))}</td></tr>`;
  const lines = arr => arr.map(x => L(esc(x.name), x.amount, { indent: true })).join("");
  let html, title, sub;
  if (st.tab === "pl") {
    const p = await bapi("GET", `/statements/pl?${rq()}&inv=${st.inv ? 1 : 0}`);
    const sec = (t, o) => o.lines.length ? L(t, null, { bold: true }) + lines(o.lines) + L("รวม" + t, o.total, { cls: "subtot" }) : L(t, 0, { bold: true });
    html = `<table class="tbl fs"><tbody>
      ${L("รายได้จากการขาย", null, { bold: true })}${lines(p.sales.lines)}${L("รวมรายได้จากการขาย", p.sales.total, { cls: "subtot" })}
      ${L("ต้นทุนขาย", null, { bold: true })}${p.useInventory ? L("สินค้าคงเหลือต้นงวด", p.cogs.beginInventory, { indent: true }) : ""}
      ${lines(p.cogs.purchaseLines.map(x => ({ ...x, name: "ซื้อ: " + x.name })))}${p.useInventory && p.cogs.otherIn ? L("รับโยกจากสาขาอื่น / ปรับของผ่อนบัตร", p.cogs.otherIn, { indent: true }) : ""}
      ${p.useInventory ? L("หัก สินค้าคงเหลือปลายงวด", -p.cogs.endInventory, { indent: true, paren: true }) : ""}${L("รวมต้นทุนขาย", p.cogs.total, { cls: "subtot" })}
      ${L("กำไรขั้นต้น", p.grossProfit, { bold: true, cls: "tot" })}<tr><td class="muted small" style="padding-left:30px">อัตรากำไรขั้นต้น</td><td class="num muted small">${p.grossMargin}%</td></tr>
      ${sec("ค่าใช้จ่ายในการขาย", p.selling)}${sec("ค่าใช้จ่ายพนักงาน", p.staff)}${sec("ค่าใช้จ่ายบริหาร", p.admin)}
      ${L("กำไร (ขาดทุน) จากการดำเนินงาน", p.operatingProfit, { bold: true, cls: "tot" })}
      ${p.otherIncome.lines.length ? sec("รายได้อื่น", p.otherIncome) : ""}${p.otherExpense.lines.length ? sec("ค่าใช้จ่ายอื่น", p.otherExpense) : ""}
      ${L("กำไร (ขาดทุน) ก่อนภาษีเงินได้", p.profitBeforeTax, { bold: true, cls: "tot" })}${L("ภาษีเงินได้", p.incomeTax.total, { indent: true })}
      ${L("กำไร (ขาดทุน) สุทธิ", p.netProfit, { bold: true, cls: "grand" })}<tr><td class="muted small" style="padding-left:30px">อัตรากำไรสุทธิ</td><td class="num muted small">${p.netMargin}%</td></tr></tbody></table>`;
    title = "งบกำไรขาดทุน"; sub = "สำหรับงวด " + thDate(p.from) + " – " + thDate(p.to);
  } else {
    const b = await bapi("GET", `/statements/bs?date=${st.date}&inv=${st.inv ? 1 : 0}`);
    html = `<table class="tbl fs"><tbody>${L("สินทรัพย์", null, { bold: true, cls: "head" })}${L("สินทรัพย์หมุนเวียน", null, { bold: true })}
      ${b.assets.current.map(x => L(esc(x.name), x.amount, { indent: true }) + (x.lines && x.lines.length > 1 ? x.lines.map(y => `<tr class="muted small"><td style="padding-left:48px">${esc(y.name)}</td><td class="num">${fmt(y.amount)}</td></tr>`).join("") : "")).join("")}
      ${L("รวมสินทรัพย์หมุนเวียน", b.assets.currentTotal, { cls: "subtot" })}${L("สินทรัพย์ถาวร (ราคาทุน ยังไม่หักค่าเสื่อม)", null, { bold: true })}
      ${b.assets.fixed.length ? b.assets.fixed.map(x => L(esc(x.name), x.amount, { indent: true })).join("") : L("ไม่มี", 0, { indent: true })}
      ${L("รวมสินทรัพย์ถาวร", b.assets.fixedTotal, { cls: "subtot" })}${L("รวมสินทรัพย์", b.assets.total, { bold: true, cls: "grand" })}
      ${L("หนี้สินและส่วนของเจ้าของ", null, { bold: true, cls: "head" })}${L("หนี้สินหมุนเวียน", null, { bold: true })}${b.liabilities.lines.map(x => L(esc(x.name), x.amount, { indent: true })).join("")}
      ${L("รวมหนี้สิน", b.liabilities.total, { cls: "subtot" })}${L("ส่วนของเจ้าของ", null, { bold: true })}
      ${L("ทุน / ยอดยกมา (คำนวณให้งบดุล)", b.equity.capital, { indent: true })}${L("กำไร (ขาดทุน) สะสม", b.equity.retained, { indent: true })}
      <tr class="muted small"><td style="padding-left:48px">ในจำนวนนี้ เป็นกำไรตั้งแต่ต้นปี ${Number(b.date.slice(0, 4)) + 543}</td><td class="num">${fmt(b.equity.retainedYtd)}</td></tr>
      ${L("รวมส่วนของเจ้าของ", b.equity.total, { cls: "subtot" })}${L("รวมหนี้สินและส่วนของเจ้าของ", b.totalLiabEquity, { bold: true, cls: "grand" })}</tbody></table>
      <div class="field-hint" style="padding:10px 14px">“ทุน / ยอดยกมา” คำนวณจาก สินทรัพย์ − หนี้สิน − กำไรสะสม ประกอบด้วยยอดเงินยกมาของแต่ละบัญชี สต็อกยกมา และเงินที่เจ้าของนำเข้า/ถอนออก</div>`;
    title = "งบแสดงฐานะการเงิน"; sub = "ณ วันที่ " + thDate(b.date);
  }
  $("[data-body]", c).innerHTML = `<div class="card fs-card"><div class="card-h"><div class="grow"><h3>${title}</h3><div class="muted small">${sub}${st.inv ? "" : " · ไม่ปรับสินค้าคงเหลือ"}</div></div></div><div class="card-b flush">${html}</div></div>`;
  $("[data-print]", c).onclick = () => printHTML(title, companyHead(title, sub) + html, `.fs td{border-bottom:1px solid #eef0f4}.fs .subtot td{border-top:1px solid #d3d8e2;font-weight:600}.fs .tot td{background:#f4f6fa;font-weight:700}.fs .grand td{border-top:2px solid #18212f;border-bottom:3px double #18212f;font-weight:700}.fs .head td{background:#eef4ff;color:#1f6feb}.neg{color:#d92d20}.muted{color:#7b8597}.small{font-size:11px}.field-hint{font-size:11px;color:#7b8597;margin-top:10px}`);
} };

/* ---------- log การใช้งาน ---------- */
function uaShort(ua) {
  ua = String(ua || ""); if (!ua) return "-";
  const dev = /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? (/Mobile/.test(ua) ? "Android" : "แท็บเล็ต Android") : /Windows/.test(ua) ? "Windows" : /Macintosh|Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : /node|curl/i.test(ua) ? "ระบบ" : "อุปกรณ์อื่น";
  const br = /Edg\//.test(ua) ? "Edge" : /Line\//.test(ua) ? "LINE" : /FBAN|FBAV/.test(ua) ? "Facebook" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return dev + (br ? " · " + br : "");
}
const ACT_TH = { login: "เข้าสู่ระบบ", login_fail: "เข้าระบบไม่สำเร็จ", access_denied: "ไม่มีสิทธิ์", checkin: "เช็คอิน", checkout: "เช็คเอาท์", checkin_fail: "เช็คอินไม่สำเร็จ" };
function activityTable(a, showBranch) {
  if (!a.length) return emptyBox("ไม่มีประวัติในช่วงนี้", "history");
  return `<table class="tbl"><thead><tr><th>เมื่อไร</th><th>ใคร</th>${showBranch ? "<th>สาขา</th>" : ""}<th>ทำอะไร</th><th>อย่างไร (IP · อุปกรณ์ · พิกัด)</th></tr></thead><tbody>${a.map(x => {
    const bad = /fail|denied/.test(x.action);
    return `<tr><td class="small" style="white-space:nowrap">${thDateTime(x.at)}</td><td><span class="chip ${x.kind === "admin" ? "blue" : x.kind === "employee" ? "good" : ""} plain">${esc(x.actor)}</span></td>${showBranch ? `<td class="small">${esc(x.branchName || "-")}</td>` : ""}
      <td>${ACT_TH[x.action] ? `<span class="chip ${bad ? "bad" : "good"} plain">${ACT_TH[x.action]}</span> ` : ""}${esc(x.detail)}</td>
      <td class="small" style="white-space:nowrap">${esc(x.ip || "-")}<div class="muted">${esc(uaShort(x.ua))}</div>${x.lat != null ? `<a href="https://www.google.com/maps?q=${x.lat},${x.lng}" target="_blank">${icon("pin", "").replace("<svg", '<svg style="width:12px;height:12px;vertical-align:-2px"')} ${x.lat.toFixed(5)}, ${x.lng.toFixed(5)}</a>` : ""}</td></tr>`; }).join("")}</tbody></table>`;
}
function activityCsv(name, a) { downloadCSV(name, [["เวลา", "ผู้ใช้", "สาขา", "การกระทำ", "รายละเอียด", "IP", "อุปกรณ์", "User-Agent", "ละติจูด", "ลองจิจูด"], ...a.map(x => [new Date(x.at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }), x.actor, x.branchName, x.action, x.detail, x.ip, uaShort(x.ua), x.ua, x.lat, x.lng])]); }
BRANCH_PAGES.log = { title: () => "Log การใช้งาน", state: { actor: "", kind: "" }, async render(c) {
  const st = this.state, self = this;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>Log การใช้งานของสาขา</h2><div class="muted small">ใคร ทำอะไร เมื่อไร อย่างไร — รวมการใส่รหัสผิด การพยายามเข้าเมนูที่ไม่มีสิทธิ์ และการเช็คอิน</div></div>${rangeBar()}</div>
    <div class="card"><div class="toolbar"><select class="input" style="width:240px" data-actor></select><select class="input" style="width:200px" data-kind>${opt("", "ทุกการกระทำ")}${opt("sec", "เฉพาะความปลอดภัย (รหัสผิด / ไม่มีสิทธิ์)", st.kind === "sec")}${opt("att", "เฉพาะเช็คอิน", st.kind === "att")}</select><div class="grow"></div><button class="btn sm" data-csv>${icon("download")} CSV</button></div><div class="tbl-wrap" data-tbl><div class="boot" style="height:160px"><div class="spinner"></div></div></div></div>`;
  bindRange(c, () => self.render(c));
  const all = (await bapi("GET", "/activity?limit=3000&" + rq())).activity;
  const actors = [...new Set(all.map(x => x.actor))].sort();
  $("[data-actor]", c).innerHTML = opt("", "ผู้ใช้ทุกคน (" + actors.length + ")") + actors.map(a => opt(a, a, a === st.actor)).join("");
  const filt = () => all.filter(x => (!st.actor || x.actor === st.actor) && (!st.kind || (st.kind === "sec" ? /fail|denied/.test(x.action) : /^check/.test(x.action))));
  const draw = () => { $("[data-tbl]", c).innerHTML = activityTable(filt(), false); };
  $("[data-actor]", c).onchange = e => { st.actor = e.target.value; draw(); };
  $("[data-kind]", c).onchange = e => { st.kind = e.target.value; draw(); };
  $("[data-csv]", c).onclick = () => activityCsv("log-" + S.binfo.branch.name + "-" + S.range.from + "_" + S.range.to + ".csv", filt());
  draw();
} };

/* ---------- หน้าเช็คอินพนักงาน (สาธารณะ ใช้บนมือถือ) ---------- */
async function renderCheckin(bid) {
  const app = $("#app");
  let info; try { info = await api("GET", "/api/checkin/" + bid); } catch (e) { app.innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="err-box">${esc(e.message)}</div></div></div>`; return; }
  document.title = "ลงเวลา · " + info.branch.name;
  let saved = {}; try { saved = JSON.parse(localStorage.getItem("ci_" + bid) || "{}"); } catch (e) {}
  const clock = () => new Date().toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const endMin = (() => { const [h, m] = info.workStart.split(":").map(Number); return h * 60 + m + Math.round(info.workHours * 60); })();
  app.innerHTML = `<div class="auth-wrap ci"><div class="auth-card" style="max-width:420px">
    <div class="row">${bdotH(info.branch, `background:${esc(info.branch.color || "#1f6feb")}`)}<div class="grow"><div class="bold">${esc(info.branch.name)}</div><div class="muted small">${esc(info.company.name)} · ลงเวลาเข้า-ออกงาน</div></div></div>
    <div class="ci-clock" data-clock>${clock()}</div><div class="muted small" style="text-align:center;margin-top:-6px">${thDate(today())} · เวลางาน ${esc(info.workStart)}–${esc(info.workEnd)} น. (${info.workHours} ชม.)</div>
    ${!info.enabled ? `<div class="warn-box" style="margin-top:18px">สาขานี้ยังไม่เปิดระบบลงเวลา — แจ้งผู้ดูแลระบบ</div>` : `
    <div data-err style="margin-top:14px"></div><div class="stack">
      <label class="field"><span>ชื่อของคุณ</span><select class="input" name="emp" style="height:46px;font-size:16px">${opt("", "— เลือกชื่อ —")}${info.employees.map(e => opt(e.id, e.name + (e.nickname ? " (" + e.nickname + ")" : "") + (e.hasPin ? "" : " · ยังไม่มี PIN"), e.id === saved.emp)).join("")}</select></label>
      <div data-state></div>
      <label class="field"><span>PIN</span><input class="input" name="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" style="height:46px;font-size:20px;letter-spacing:.4em;text-align:center" placeholder="••••"></label>
      <button class="btn primary ci-btn ci-main" data-go>${icon("income")} ลงเวลาเข้า</button>
      <button class="btn ghost sm" data-status>ดูเวลาของฉันวันนี้</button></div>
    <div data-result style="margin-top:14px"></div>
    <div class="field-hint" style="margin-top:14px;text-align:center">${icon("pin", "").replace("<svg", '<svg style="width:13px;height:13px;vertical-align:-2px"')} ต้องเปิด GPS / Location และอยู่ในระยะ ${fmt0(info.radius)} เมตรจากร้าน</div>`}
  </div></div>`;
  const nowMinBkk = () => { const d = new Date(Date.now() + 7 * 3600000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  const emp = () => info.employees.find(e => e.id === $("[name=emp]").value);
  const drawState = () => { const e = emp(), box = $("[data-state]"), go = $("[data-go]"); if (!box) return;
    const isIn = e && e.state === "in";
    go.innerHTML = isIn ? `${icon("logout")} ลงเวลาออก` : `${icon("income")} ลงเวลาเข้า`; go.classList.toggle("ci-out", !!isIn);
    if (!e) { box.innerHTML = ""; return; }
    if (!isIn) { box.innerHTML = e.state === "out" ? `<div class="ci-st">ลงเวลาออกแล้วเมื่อ ${hhmm(e.lastAt)} น. · ถ้ากลับเข้างานอีกรอบ กด “ลงเวลาเข้า”</div>` : ""; return; }
    const worked = Math.max(0, Math.round((Date.now() - e.lastAt) / 60000)), over = Math.min(worked - info.workHours * 60, nowMinBkk() - endMin);
    box.innerHTML = `<div class="ci-st">🟢 เข้างานเมื่อ <b>${hhmm(e.lastAt)} น.</b> · ทำงานมาแล้ว <b>${otTxt(worked)}</b>${over > 0 ? `<div class="ci-ot">⏱ เกินเวลางานแล้ว <b>${otTxt(over)}</b><br><span class="small">เมื่อกดลงเวลาออก ระบบจะส่งคำขออนุมัติโอทีให้อัตโนมัติ — เจ้าของร้านหรือผู้จัดการเป็นผู้พิจารณา</span></div>` : ""}</div>`;
  };
  const tick = setInterval(() => { const el = $("[data-clock]"); if (!el) return clearInterval(tick); el.textContent = clock(); if (new Date().getSeconds() === 0) drawState(); }, 1000);
  if (!info.enabled) return;
  $("[name=emp]").onchange = () => { $("[data-result]").innerHTML = ""; drawState(); }; drawState();
  const err = m => { $("[data-err]").innerHTML = m ? `<div class="err-box">${esc(m)}</div>` : ""; };
  const getPos = () => new Promise((res, rej) => { if (!navigator.geolocation) return rej(new Error("อุปกรณ์นี้ไม่รองรับ GPS"));
    navigator.geolocation.getCurrentPosition(p => res(p.coords), e => rej(new Error(e.code === 1 ? "กรุณาอนุญาตให้เว็บนี้ใช้ตำแหน่ง (Location) แล้วลองใหม่" : "อ่านตำแหน่งไม่ได้ — ลองออกไปที่โล่ง หรือเปิด GPS")), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); });
  const lateBox = l => l ? `<div class="ci-late">เดือนนี้มาสาย <b>${l.monthCount} ครั้ง</b> (รวม ${otTxt(l.monthMin)}) · ปีนี้ <b>${l.yearCount} ครั้ง</b> (รวม ${otTxt(l.yearMin)})</div>` : "";
  const todayList = r => `<div class="ci-today">${r.today.map(x => `<div class="row small" style="justify-content:space-between;padding:3px 0"><span>${x.kind === "in" ? "🟢 เข้างาน" : "🔴 ออกงาน"}</span><b>${hhmm(x.at)} น.</b><span class="muted">${x.manual ? "บันทึกโดยหัวหน้า" : x.distance + " ม."}${x.lateMin ? ` · <span class="neg">สาย ${x.lateMin} นาที</span>` : ""}</span></div>`).join("") || `<div class="muted small">ยังไม่มีการลงเวลาวันนี้</div>`}</div>`;
  const showResult = r => {
    let head = "";
    if (r.action === "in") head = `<div class="ci-res ok">✅ ลงเวลาเข้า <b>${hhmm(r.at)} น.</b></div>${r.lateMin ? `<div class="ci-res bad">⏰ มาสาย <b>${otTxt(r.lateMin)}</b></div>${lateBox(r.late)}` : `<div class="small muted">ตรงเวลา 👍</div>`}`;
    else if (r.action === "out") { const w = r.work || {};
      head = `<div class="ci-res ok">👋 ลงเวลาออก <b>${hhmm(r.at)} น.</b> · ทำงาน ${otTxt(w.workedMin || 0)}</div>${w.otMin > 0 ? `<div class="ci-ot">⏱ เกินเวลางาน <b>${otTxt(w.otMin)}</b><br>${w.otRequested ? "ระบบส่ง<b>คำขออนุมัติโอที</b>ให้แล้ว — เจ้าของร้านหรือผู้จัดการจะเป็นผู้พิจารณา" : `<span class="small">น้อยกว่าเกณฑ์ขั้นต่ำ ${w.otMinRule} นาที จึงไม่ส่งขอโอที</span>`}</div>` : ""}`; }
    else head = r.late && r.late.monthCount ? lateBox(r.late) : "";
    $("[data-result]").innerHTML = `<div class="card"><div class="card-b"><div class="bold" style="margin-bottom:6px">${esc(r.employee.name)} · วันนี้</div>${head}${todayList(r)}</div></div>`;
  };
  const run = (btn, action) => withBtn(btn, async () => {
    err(""); const id = $("[name=emp]").value, pin = $("[name=pin]").value.trim();
    if (!id) throw new Error("กรุณาเลือกชื่อของคุณ"); if (!pin) throw new Error("กรุณาใส่ PIN");
    try { localStorage.setItem("ci_" + bid, JSON.stringify({ emp: id })); } catch (e) {}
    let pos = {}; if (action !== "status") { const c = await getPos(); pos = { lat: c.latitude, lng: c.longitude, accuracy: c.accuracy }; }
    const r = await api("POST", "/api/checkin/" + bid, { employeeId: id, pin, action, ...pos }, { noRedirect: true });
    const e = emp(); if (e && r.today.length) { const last = r.today[r.today.length - 1]; e.state = last.kind; e.lastAt = last.at; }
    if (action !== "status") toast((r.action === "in" ? "ลงเวลาเข้าแล้ว " : "ลงเวลาออกแล้ว ") + hhmm(r.at) + " น.");
    $("[name=pin]").value = ""; showResult(r); return r;
  }).then(r => { drawState(); if (r && action !== "status") backToStart(); }).catch(e => err(e.message));
  // ลงเวลาเสร็จ → โชว์ผล 6 วินาที แล้วกลับหน้าเริ่มต้น (ล้างชื่อ/PIN) กันคนกดซ้ำ
  let backT = null;
  const backToStart = () => { clearInterval(backT); const go = $("[data-go]"); go.disabled = true; let n = 6; const form = $(".ci .stack"); if (form) form.hidden = true;
    const res = $("[data-result]"), bar = document.createElement("div"); bar.className = "ci-back"; res.appendChild(bar);
    const paint = () => { bar.innerHTML = `กลับหน้าลงเวลาใน ${n} วินาที <button class="btn sm" data-backnow>กลับเลย</button>`; $("[data-backnow]", bar).onclick = reset; };
    const reset = () => { clearInterval(backT); $("[name=emp]").value = ""; $("[name=pin]").value = ""; res.innerHTML = ""; err(""); go.disabled = false; if (form) form.hidden = false; drawState(); window.scrollTo(0, 0); };
    paint(); backT = setInterval(() => { n--; if (n <= 0) reset(); else paint(); }, 1000); };
  $("[data-go]").onclick = e => run(e.currentTarget, "auto");
  $("[data-status]").onclick = e => run(e.currentTarget, "status");
}

/* ---------- บัตรเครดิต ---------- */
const cardOf = n => { const x = S.lists && S.lists.payment_channel.find(c => c.name === n && c.isCredit && c.card); return x ? x.card : null; };
function cardDueFor(date, cut, due) { // ต้องตรงกับฝั่งเซิร์ฟเวอร์
  const ld = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  let [y, m, d] = date.split("-").map(Number);
  if (d > Math.min(cut, ld(y, m))) m++; if (due <= cut) m++;
  while (m > 12) { m -= 12; y++; }
  return y + "-" + String(m).padStart(2, "0") + "-" + String(Math.min(due, ld(y, m))).padStart(2, "0");
}
const BILL_ST = { overdue: ["เลยกำหนด", "bad"], soon: ["ใกล้ครบกำหนด", "warn"], upcoming: ["ยังไม่ถึงกำหนด", ""] };
BRANCH_PAGES.cards = { title: () => "บัตรเครดิต", state: { open: {} }, async render(c) {
  const self = this, ed = canEdit("cards");
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>บัตรเครดิต</h2><div class="muted small">บิลรายเดือนของแต่ละบัตร (รายการที่รูด + งวดผ่อนที่ถึงกำหนด) · กด “ชำระบิล” แล้วเลือกบัญชีที่ใช้จ่าย ระบบจะตัดเงินจากบัญชีนั้นให้</div></div></div><div data-body><div class="boot" style="height:240px"><div class="spinner"></div></div></div>`;
  const r = await bapi("GET", "/cards");
  const after = async () => { await refreshPending(); renderBranch(S.bid, "cards", []); };
  if (!r.cards.length) {
    $("[data-body]", c).innerHTML = `<div class="empty-hero">${icon("wallet")}<h3 style="margin:8px 0 4px">ยังไม่ได้ตั้งค่าบัตรเครดิต</h3><div>ไปที่ <b>หมวด & ช่องทาง → ช่องทางชำระเงิน</b> เพิ่มบัตร (ติ๊ก “มีวันครบกำหนด”) แล้วกด “ตั้งค่าบัตร” ใส่วันตัดรอบและวันครบกำหนดชำระ</div>
      ${r.notSetUp.length ? `<div class="muted small" style="margin-top:10px">ช่องทางเครดิตที่ยังไม่ได้ตั้งค่า: ${r.notSetUp.map(x => esc(x.name)).join(", ")}</div>` : ""}${canEdit("settings") ? `<div style="margin-top:16px"><a class="btn primary" href="#/b/${S.bid}/settings">ไปตั้งค่า</a></div>` : ""}</div>`; return;
  }
  const allOut = r.cards.reduce((a, x) => a + x.outstanding, 0);
  const dueSoon = r.alerts.reduce((a, x) => a + x.total, 0);
  let html = `<div class="pay-grid" style="margin-bottom:14px"><div class="mini-kpi"><div class="l">ยอดค้างทุกบัตร (รวมงวดผ่อนอนาคต)</div><div class="v">${baht(allOut)}</div></div>
    <div class="mini-kpi"><div class="l">ต้องชำระภายใน 7 วัน / เลยกำหนด</div><div class="v" style="color:${dueSoon ? "var(--bad)" : ""}">${baht(dueSoon)}</div><div class="small muted">${r.alerts.length} บิล</div></div>
    <div class="mini-kpi"><div class="l">แผนผ่อนที่ยังผ่อนอยู่</div><div class="v">${r.cards.reduce((a, x) => a + x.plans.filter(p => p.status === "active" && p.remaining > 0).length, 0)} รายการ</div></div>
    <div class="mini-kpi"><div class="l">จำนวนบัตร</div><div class="v">${r.cards.length} ใบ</div></div></div>`;
  r.cards.forEach(cd => {
    const pct = cd.limit ? Math.min(100, cd.outstanding / cd.limit * 100) : 0;
    const billsDue = cd.bills.filter(b => b.status !== "upcoming"), billsLater = cd.bills.filter(b => b.status === "upcoming");
    const billRow = b => `<div class="bill ${b.status}"><div class="row wrap" style="gap:12px"><div class="grow"><div class="bold">บิลครบกำหนด ${thDate(b.dueDate)} <span class="chip ${BILL_ST[b.status][1]}">${BILL_ST[b.status][0]}</span></div><div class="muted small">${b.records.length} รายการ${b.records.some(x => x.installment) ? " · มีงวดผ่อน " + b.records.filter(x => x.installment).length + " งวด" : ""}</div></div>
      <div class="bold num" style="font-size:17px">${baht(b.total)}</div><button class="btn sm" data-tg="${cd.id}|${b.dueDate}">รายการ</button>${ed ? `<button class="btn sm primary" data-pay="${cd.id}|${b.dueDate}">${icon("check")} ชำระบิล</button>` : ""}</div>
      <div class="bill-items ${self.state.open[cd.id + "|" + b.dueDate] ? "" : "hidden"}" data-items="${cd.id}|${b.dueDate}">${b.records.map(x => `<div class="list-row small" data-doc="${x.id}" data-type="${x.type}" style="cursor:pointer"><span class="muted" style="width:70px">${thDate(x.date, true)}</span><span class="doc">${esc(x.docNo)}</span><div class="grow desc">${esc(x.party ? x.party + " · " : "")}${esc(x.description)}</div>${x.installment ? `<span class="chip blue plain">งวด ${x.planSeq}/${x.planCount}</span>` : ""}<b class="num">${fmt(x.total)}</b></div>`).join("")}</div></div>`;
    cd.plans = cd.plans.filter(p => p.count > 0);
    html += `<div class="card" style="margin-bottom:14px"><div class="card-h"><div class="acc-ic">${icon("wallet")}</div><div class="grow"><h3>${esc(cd.name)}</h3><div class="muted small">${cd.dueDay ? `ตัดรอบทุกวันที่ ${cd.cutDay} · ครบกำหนดชำระวันที่ ${cd.dueDay}${cd.dueDay <= cd.cutDay ? " ของเดือนถัดไป" : ""}` : `ยังไม่ได้ตั้งวันตัดรอบ (ไม่บังคับ — ตั้งได้ที่ หมวด & ช่องทาง)`}</div></div>
      <div style="text-align:right"><div class="muted small">ยอดค้างทั้งหมด</div><div class="bold num" style="font-size:18px">${baht(cd.outstanding)}</div>${cd.limit ? `<div class="small muted">วงเงิน ${baht(cd.limit)} · เหลือ ${baht(cd.available)}</div>` : ""}</div></div>
      ${cd.limit ? `<div style="padding:0 18px"><div class="hbar" style="grid-template-columns:1fr;padding:8px 0 0"><div class="tr"><div class="fl" style="width:${pct}%;background:${pct > 80 ? "var(--bad)" : "var(--primary)"}"></div></div></div></div>` : ""}
      <div class="card-b">${billsDue.length ? billsDue.map(billRow).join("") : `<div class="muted small" style="padding:4px 0 10px">${icon("check", "").replace("<svg", '<svg style="width:14px;height:14px;vertical-align:-2px"')} ไม่มีบิลที่ต้องชำระใน 7 วันนี้</div>`}
        ${billsLater.length ? `<div class="section-t" style="margin-top:12px">บิลถัดไป</div>${billsLater.slice(0, 3).map(billRow).join("")}${billsLater.length > 3 ? `<details><summary class="small" style="cursor:pointer;color:var(--primary);padding:6px 0">ดูบิลล่วงหน้าอีก ${billsLater.length - 3} เดือน</summary>${billsLater.slice(3).map(billRow).join("")}</details>` : ""}` : ""}
        ${cd.plans.length ? `<div class="section-t" style="margin-top:14px">แผนผ่อนชำระ</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>วันที่ซื้อ</th><th>รายการ</th><th class="num">ยอดรวม</th><th>ผ่อนแล้ว</th><th class="num">คงเหลือ</th><th>งวดถัดไป</th><th></th></tr></thead><tbody>
          ${cd.plans.map(p => `<tr style="${p.status !== "active" ? "opacity:.6" : ""}"><td>${thDate(p.purchaseDate, true)}</td><td><div class="bold desc">${esc(p.description)}</div><div class="muted small">${esc(p.party)}${p.payDay ? " · จ่ายทุกวันที่ " + p.payDay : ""}${p.interest ? " · ดอกเบี้ย " + fmt(p.interest) : ""}</div></td><td class="num">${fmt(p.total + p.interest)}</td>
            <td><div class="small">${p.paid}/${p.count} งวด${p.status === "cancelled" ? " · ยกเลิก" : p.status === "closed" ? " · ปิดแผน" : ""}</div><div class="hbar" style="grid-template-columns:1fr;padding:2px 0"><div class="tr" style="width:90px"><div class="fl" style="width:${p.count ? p.paid / p.count * 100 : 0}%;background:var(--good)"></div></div></div></td>
            <td class="num bold">${fmt(p.remaining)}</td><td class="small">${p.nextDue ? thDate(p.nextDue, true) : "-"}</td><td style="white-space:nowrap">${ed && p.remaining > 0 && p.status === "active" ? `${p.paid ? "" : `<button class="btn sm" data-editplan="${p.id}">${icon("edit")} แก้ไข</button> `}<button class="btn ghost sm" data-cancelplan="${p.id}">ยกเลิก</button>` : ""}</td></tr>`).join("")}</tbody></table></div>` : ""}
        ${cd.history.length ? `<details style="margin-top:12px"><summary class="section-t" style="cursor:pointer">ประวัติการชำระบิล (${cd.history.length})</summary>${cd.history.map(h => `<div class="list-row small"><div class="grow">${thDate(h.date)} · จ่ายจาก <b>${esc(h.channel)}</b> · ${h.count} รายการ<div class="muted">${esc(h.by)}${h.fee ? " · ดอกเบี้ย/ค่าธรรมเนียม " + fmt(h.fee) : ""}</div></div><b class="num">${fmt(h.total + h.fee)}</b>${ed ? `<button class="btn ghost sm" data-unpay="${h.batch}">ยกเลิกการชำระ</button>` : ""}</div>`).join("")}</details>` : ""}
      </div></div>`;
  });
  if (r.notSetUp.length) html += `<div class="field-hint">ช่องทางเครดิตที่ไม่ได้ตั้งเป็นบัตร (เช่น แอปเดลิเวอรี่รอโอน) จะไม่แสดงในหน้านี้: ${r.notSetUp.map(x => esc(x.name)).join(", ")}</div>`;
  $("[data-body]", c).innerHTML = html;
  const findBill = k => { const [cid, d] = k.split("|"); const cd = r.cards.find(x => x.id === cid); return { cd, bill: cd.bills.find(b => b.dueDate === d) }; };
  $$("[data-tg]", c).forEach(b => { b.onclick = () => { const k = b.dataset.tg; self.state.open[k] = !self.state.open[k]; $(`[data-items="${k}"]`, c).classList.toggle("hidden"); }; });
  $$("[data-doc]", c).forEach(el => { el.onclick = () => openDoc(el.dataset.type, el.dataset.doc, after); });
  $$("[data-pay]", c).forEach(b => { b.onclick = () => { const { cd, bill } = findBill(b.dataset.pay); payBillModal(cd, bill, after); }; });
  $$("[data-unpay]", c).forEach(b => { b.onclick = async () => { if (!await confirmBox("ยกเลิกการชำระบิลนี้?\nรายการจะกลับเป็นค้างจ่าย และเงินจะคืนเข้าบัญชีที่ใช้จ่าย (ดอกเบี้ย/ค่าธรรมเนียมที่บันทึกพร้อมกันจะถูกลบ)", { danger: true, okText: "ยกเลิกการชำระ" })) return;
    try { await bapi("POST", "/cards/unpay", { batch: b.dataset.unpay }); toast("ยกเลิกการชำระแล้ว"); after(); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-cancelplan]", c).forEach(b => { b.onclick = () => cancelPlan(b.dataset.cancelplan, after); });
  $$("[data-editplan]", c).forEach(b => { b.onclick = () => editPlan(b.dataset.editplan, after); });
} };
// v4.0.8 สถานะรับสินค้าของแผนผ่อนบัตร
const recvLineQty = l => l.inQty != null && l.inUnit ? `${fmtQ(l.inQty)} ${esc(l.inUnit)} <span class="muted small">(${fmtQ(l.qty)} ${esc(l.unit)})</span>` : `${fmtQ(l.qty)} ${esc(l.unit)}`;
function planStockBox(st) {
  if (!st.length) return "";
  const wait = st.filter(x => x.status === "await"), got = st.filter(x => x.status !== "await");
  return `<div class="recv-box ${wait.length ? "wait" : "done"}" style="margin-bottom:14px"><div class="row wrap" style="gap:8px"><b class="grow">📦 สินค้าที่ผูกสต็อก ${st.length} รายการ</b>
    ${wait.length ? `<span class="chip warn">รอรับสินค้า ${wait.length}</span>` : `<span class="chip good">รับสินค้าแล้ว ${thDate(got[0].date, true)}</span>`}</div>
    <div class="recv-lines">${st.map(x => `<div class="recv-l"><span class="grow">${esc(x.name)}</span><span>${recvLineQty(x)}</span>${x.amount != null ? `<span class="num muted">${fmt(x.amount)}</span>` : ""}<span class="chip ${x.status === "await" ? "warn" : x.status === "pending" ? "" : x.status === "rejected" ? "bad" : "good"}">${x.status === "await" ? "รอรับ" : x.status === "pending" ? "รอนุมัติ" : x.status === "rejected" ? "ไม่อนุมัติ" : "เข้าสต็อกแล้ว"}</span></div>`).join("")}</div>
    <div class="row wrap" style="margin-top:8px;gap:8px">${wait.length && canEdit("stock") ? `<button class="btn primary" data-recvgo>✅ ยืนยันรับสินค้าแล้ว</button>` : wait.length ? `<span class="small muted">ผู้ที่มีสิทธิ์แก้ไขสต็อกเป็นคนกดยืนยันรับ</span>` : ""}
      ${got.length && approver("stock") ? `<button class="btn sm ghost" data-recvundo>ยกเลิกการรับสินค้า</button>` : ""}</div></div>`;
}
function bindPlanStock(box, ref, st, after) {
  const g = $("[data-recvgo]", box); if (g) g.onclick = () => recvGoodsModal([{ ...ref, lines: st.filter(x => x.status === "await") }], after);
  const u = $("[data-recvundo]", box); if (u) u.onclick = async () => { if (!await confirmBox("ยกเลิกการรับสินค้า?\nสินค้าจะออกจากสต็อก และกลับเป็น “รอรับสินค้า”", { danger: true, okText: "ยกเลิกการรับ" })) return;
    try { await bapi("POST", "/stock/receive/undo", ref); S.stockItems = null; toast("ยกเลิกการรับสินค้าแล้ว"); after(); } catch (e) { toast(e.message, "bad"); } };
}
function recvGoodsModal(groups, after) {
  const sel = {}; groups.forEach(g => g.lines.forEach(l => { sel[l.id] = true; }));
  const m = openModal({ title: "✅ ยืนยันรับสินค้า", body: `<div class="info-box" style="margin-bottom:12px">ติ๊กรายการที่ได้รับของจริงแล้ว · ระบบจะเอาเข้าสต็อกตามวันที่รับ (รายการที่ไม่ติ๊กจะรอรับต่อ)</div>
    ${groups.map(g => `<div class="recv-grp">${g.card || g.description || g.docNo ? `<div class="bold">${esc(g.description || (g.docNo ? "เอกสาร " + g.docNo : "ซื้อผ่อนบัตร"))}</div><div class="small muted" style="margin-bottom:6px">${[g.docNo && g.description ? esc(g.docNo) : "", g.card ? "ผ่อนบัตร " + esc(g.card) : "", g.party ? esc(g.party) : "", g.date ? (g.docNo ? "วันที่ " : "ซื้อ ") + thDate(g.date, true) : "", g.months ? g.months + " งวด" : ""].filter(Boolean).join(" · ")}</div>` : ""}
      ${g.lines.map(l => `<label class="recv-row"><input type="checkbox" data-rl="${l.id}" checked><span class="grow">${esc(l.name)}</span><span>${recvLineQty(l)}</span></label>`).join("")}</div>`).join("")}
    <label class="field" style="margin-top:12px;max-width:220px"><span>วันที่รับสินค้า</span><input type="date" class="input" data-rdate value="${today()}" max="${today()}"></label>
    ${approver("stock") ? "" : `<div class="small muted" style="margin-top:6px">หลังยืนยัน รายการจะ “รออนุมัติ” จากผู้จัดการก่อนเข้าสต็อก</div>`}`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-rok>✅ ยืนยันรับสินค้า</button>` });
  $$("[data-rl]", m.el).forEach(c => { c.onchange = () => { sel[c.dataset.rl] = c.checked; }; });
  $("[data-rok]", m.el).onclick = e => withBtn(e.currentTarget, async () => { const ids = Object.keys(sel).filter(k => sel[k]); if (!ids.length) throw new Error("ยังไม่ได้เลือกรายการ");
    const r = await bapi("POST", "/stock/receive", { ids, date: $("[data-rdate]", m.el).value }); S.stockItems = null;
    toast(`รับสินค้า ${r.count} รายการแล้ว${r.status === "pending" ? " · รอผู้จัดการอนุมัติ" : " · เข้าสต็อกแล้ว"}`); m.close(); after && after(); });
}
async function stockAwaitBanner(box, after) {
  let r; try { r = await bapi("GET", "/stock/awaiting"); } catch (e) { box.innerHTML = ""; return; }
  const n = r.groups.reduce((a, g) => a + g.lines.length, 0);
  if (!n) { box.innerHTML = ""; return; }
  box.innerHTML = `<div class="recv-banner"><div class="grow"><b>📦 รอรับสินค้า ${n} รายการ</b><div class="small muted">${r.groups.map(g => esc(g.description || g.lines.map(l => l.name).join(", "))).slice(0, 3).join(" · ")}${r.groups.length > 3 ? " …" : ""} — ยังไม่นับเข้าสต็อกจนกว่าจะยืนยันรับ</div></div>
    ${canEdit("stock") ? `<button class="btn primary sm" data-recvall>✅ ยืนยันรับสินค้า</button>` : ""}</div>`;
  const b = $("[data-recvall]", box); if (b) b.onclick = () => recvGoodsModal(r.groups, after);
}
// แก้ไขแผนผ่อน = เปิดฟอร์มเดิมให้แก้ แล้วบันทึกเป็นแผนใหม่แทนแผนเดิม (ทำได้ถ้ายังไม่ได้ชำระงวดไหน)
async function editPlan(planId, after, closeCurrent) {
  let p; try { p = (await bapi("GET", "/card-plans/" + planId)).plan; } catch (e) { return toast(e.message, "bad"); }
  if (p.paid) return toast(`แผนนี้ชำระไปแล้ว ${p.paid} งวด แก้ไขไม่ได้ — ใช้ “ยกเลิกแผนผ่อน” (ยกเลิกงวดที่เหลือ) แล้วบันทึกใหม่`, "bad");
  if (closeCurrent) closeCurrent();
  const got = (p.stock || []).filter(x => x.status !== "await"); if (got.length) { p.form.received = true; p.form.receivedDate = got[0].date; }
  openDoc(p.form.type, null, after, { form: p.form, replacePlanId: planId });
}
async function cancelPlan(planId, after) {
  let p; try { p = (await bapi("GET", "/card-plans/" + planId)).plan; } catch (e) { return toast(e.message, "bad"); }
  if (!await confirmBox(p.paid ? `แผนนี้ชำระไปแล้ว ${p.paid}/${p.count} งวด\nยกเลิกงวดที่เหลือทั้งหมด? (งวดที่ยังไม่ชำระจะถูกลบ)` : `ยกเลิกแผนผ่อนนี้ทั้งหมด ${p.count} งวด?\nเอกสารทุกงวด (รวมดอกเบี้ย) จะถูกลบ`, { danger: true, okText: "ยืนยันยกเลิก" })) return;
  try { const r = await bapi("DELETE", "/card-plans/" + planId + (p.paid ? "?remaining=1" : "")); toast("ยกเลิกแล้ว · ลบ " + r.removed + " เอกสาร"); await refreshPending(); after(); } catch (e) { toast(e.message, "bad"); }
}
function payBillModal(cd, bill, after) {
  const chans = listNames("payment_channel").filter(n => !isCreditChannel(n));
  const m = openModal({ title: "ชำระบิล " + esc(cd.name) + " · ครบกำหนด " + thDate(bill.dueDate), size: "lg", body: `
    <div class="card tbl-wrap" style="max-height:300px;overflow:auto"><table class="tbl"><thead><tr><th style="width:30px"><input type="checkbox" data-all checked></th><th>วันที่</th><th>เอกสาร</th><th>รายการ</th><th class="num">ยอด</th></tr></thead><tbody>
      ${bill.records.map(x => `<tr><td><input type="checkbox" data-r="${x.id}" data-amt="${x.total}" checked></td><td>${thDate(x.date, true)}</td><td class="doc">${esc(x.docNo)}</td><td class="desc">${esc(x.description)}${x.installment ? ` <span class="chip blue plain">งวด ${x.planSeq}/${x.planCount}</span>` : ""}</td><td class="num">${fmt(x.total)}</td></tr>`).join("")}</tbody></table></div>
    <div class="grid g3" style="margin-top:14px"><label class="field"><span>จ่ายจากบัญชี <em>*</em></span><select class="input" name="channel">${opt("", "— เลือกบัญชี —")}${(() => { const pick = chans.find(n => /โอน|ธนาคาร|บัญชี/.test(n)); return chans.map(n => opt(n, n, n === pick)).join(""); })()}</select></label>
      <label class="field"><span>วันที่ชำระ</span><input type="date" class="input" name="date" value="${today()}"></label>
      <label class="field"><span>ดอกเบี้ย / ค่าธรรมเนียม / ค่าปรับ (ถ้ามี)</span><input class="input num" name="fee" inputmode="decimal" placeholder="0.00"></label></div>
    <div class="sum-box" style="margin-top:14px"><div class="sum-row"><span>ยอดรายการที่เลือก</span><b class="num" data-sel></b></div><div class="sum-row"><span>ดอกเบี้ย / ค่าธรรมเนียม</span><span class="num" data-fee>0.00</span></div><div class="sum-row total"><span>ยอดที่จ่ายจริง</span><span class="num" data-tot></span></div></div>
    <div class="field-hint" style="margin-top:8px">ระบบจะตัดเงินจากบัญชีที่เลือก และเปลี่ยนรายการเป็น “ชำระแล้ว” · ดอกเบี้ย/ค่าธรรมเนียมจะลงเป็นรายจ่ายหมวด “ค่าธรรมเนียม / ดอกเบี้ยบัตรเครดิต” ให้อัตโนมัติ</div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} ยืนยันชำระบิล</button>` });
  const el = m.el;
  const calc = () => { const s = $$("[data-r]", el).filter(x => x.checked).reduce((a, x) => a + Number(x.dataset.amt), 0), f = num($("[name=fee]", el).value); $("[data-sel]", el).textContent = fmt(s); $("[data-fee]", el).textContent = fmt(f); $("[data-tot]", el).textContent = baht(s + f); };
  $("[data-all]", el).onchange = e => { $$("[data-r]", el).forEach(x => { x.checked = e.target.checked; }); calc(); };
  $$("[data-r]", el).forEach(x => { x.onchange = calc; }); $("[name=fee]", el).oninput = calc; calc();
  const ok = $("[data-ok]", el); ok.onclick = () => withBtn(ok, async () => { const f = formData(el); const ids = $$("[data-r]", el).filter(x => x.checked).map(x => x.dataset.r);
    if (!ids.length) throw new Error("กรุณาเลือกรายการ"); if (!f.channel) throw new Error("กรุณาเลือกบัญชีที่ใช้จ่าย");
    const r = await bapi("POST", "/cards/pay", { card: cd.name, recordIds: ids, channel: f.channel, date: f.date, fee: num(f.fee) });
    toast("ชำระบิลแล้ว " + baht(r.total + r.fee) + " จาก " + f.channel); m.close(); after(); }).catch(() => {});
}
function cardSettingModal(x, call, after) {
  const k = x.card || {};
  const m = openModal({ title: "ตั้งค่าบัตร · " + esc(x.name), body: `<div class="grid g3"><label class="field"><span>วันตัดรอบบัญชี (1-31) <em>*</em></span><input class="input num" name="cutDay" value="${k.cutDay || ""}" inputmode="numeric" placeholder="เช่น 25"></label>
    <label class="field"><span>วันครบกำหนดชำระ (1-31) <em>*</em></span><input class="input num" name="dueDay" value="${k.dueDay || ""}" inputmode="numeric" placeholder="เช่น 10"></label>
    <label class="field"><span>วงเงิน (ไม่บังคับ)</span><input class="input num" name="limit" value="${k.limit == null ? "" : k.limit}" inputmode="decimal"></label></div>
    <div class="info-box" style="margin-top:14px" data-ex></div>`,
    foot: `${x.card ? `<div class="left"><button class="btn danger" data-clear>ยกเลิกการตั้งค่าบัตร</button></div>` : ""}<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>บันทึก</button>` });
  const ex = () => { const f = formData(m.el), c = +f.cutDay, d = +f.dueDay; const t = today();
    $("[data-ex]", m.el).innerHTML = c >= 1 && c <= 31 && d >= 1 && d <= 31 ? `ตัวอย่าง: รูดวันนี้ (${thDate(t)}) → ครบกำหนดชำระ <b>${thDate(cardDueFor(t, c, d))}</b><br>วันครบกำหนดที่น้อยกว่าหรือเท่ากับวันตัดรอบ = ชำระในเดือนถัดจากเดือนที่ตัดรอบ` : "ใส่วันตัดรอบและวันครบกำหนดตามใบแจ้งยอดบัตร"; };
  $$("[name]", m.el).forEach(i => { i.oninput = ex; }); ex();
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const f = formData(m.el); await call("PUT", "/lists/" + x.id, { card: f }); m.close(); toast("บันทึกการตั้งค่าบัตรแล้ว"); after(); }).catch(() => {});
  const cl = $("[data-clear]", m.el); if (cl) cl.onclick = async () => { await call("PUT", "/lists/" + x.id, { card: null }); m.close(); toast("ยกเลิกการตั้งค่าบัตรแล้ว"); after(); };
}

/* ---------- settings: lists ---------- */
const LIST_LABEL = { income_category: "หมวดรายรับ", expense_category: "หมวดรายจ่าย", invest_category: "หมวดสินทรัพย์", vendor: "ผู้ขาย / ร้านค้า", payment_channel: "ช่องทางชำระเงิน", stock_category: "หมวดสต็อก", unit: "หน่วยนับ" };
async function listsEditor(c, bid, token, state) {
  const call = (m, p, b) => api(m, "/api/b/" + bid + p, b, { token });
  const lr = await call("GET", "/lists"); const lists = lr.lists, FSG = lr.fsGroups || {};
  if (bid === S.bid) S.lists = lists;
  const k = state.kind;
  const ro = bid === S.bid && !S.adminToken && !canEdit("settings");
  const fsSel = x => FSG[k] ? `<label class="row small" style="gap:6px"><span class="muted">กลุ่มในงบ</span><select class="input sm" style="width:190px" data-fs="${x.id}" ${ro ? "disabled" : ""}>${opt("", "อัตโนมัติ: " + (FSG[k][x.fsGuess] || "-"), !x.fsGroup)}${Object.keys(FSG[k]).map(g => opt(g, FSG[k][g], g === x.fsGroup)).join("")}</select></label>` : "";
  c.innerHTML = `<div class="tabs">${Object.keys(LIST_LABEL).map(x => `<button data-k="${x}" class="${x === k ? "on" : ""}">${LIST_LABEL[x]} <span class="muted small">${lists[x].length}</span></button>`).join("")}</div>
    <div class="card"><div class="toolbar"><input class="input" style="max-width:360px" placeholder="เพิ่ม${LIST_LABEL[k]}ใหม่…" data-new>${k === "payment_channel" ? `<label class="check"><input type="checkbox" data-credit> มีวันครบกำหนด (เครดิต/ค้างชำระ)</label>` : ""}<button class="btn primary" data-add>${icon("plus")} เพิ่ม</button></div>
    ${k === "payment_channel" ? `<div class="info-box" style="margin:12px 14px 0">ช่องทางที่ติ๊ก “มีวันครบกำหนด” จะให้ใส่วันครบชำระ และแสดงในรายการค้างรับ/ค้างจ่ายจนกว่าจะกดว่าชำระแล้ว · <b>บัตรเครดิต</b>: กด “ตั้งค่าบัตร” ใส่วันตัดรอบ/วันครบกำหนด เพื่อใช้บิลรายเดือน การแบ่งจ่าย และการแจ้งเตือน</div>` : ""}
    <div data-rows>${lists[k].map((x, i) => `<div class="list-row"><div class="row" style="gap:2px"><button class="btn ghost sm icon" data-up="${i}" ${i ? "" : "disabled"}>${icon("up")}</button><button class="btn ghost sm icon" data-dn="${i}" ${i < lists[k].length - 1 ? "" : "disabled"}>${icon("down")}</button></div>
      <div class="grow bold">${esc(x.name)}</div>${fsSel(x)}${k === "payment_channel" ? `<label class="check small"><input type="checkbox" data-cr="${x.id}" ${x.isCredit ? "checked" : ""}> มีวันครบกำหนด</label>${x.isCredit ? `<button class="btn sm ${x.card ? "" : "ghost"}" data-card="${x.id}">${icon("wallet")} ${x.card ? "บัตร: ตัดรอบ " + x.card.cutDay + " / ชำระ " + x.card.dueDay : "ตั้งค่าบัตร"}</button>` : ""}` : ""}
      <button class="btn ghost sm" data-ren="${x.id}">${icon("edit")} เปลี่ยนชื่อ</button><button class="btn ghost sm icon" data-del="${x.id}">${icon("trash")}</button></div>`).join("") || emptyBox("ยังไม่มีรายการ")}</div></div>
    ${lr.synced ? `<div class="info-box" style="margin-top:12px">${icon("link", "").replace("<svg", '<svg style="width:14px;height:14px;vertical-align:-2px"')} <b>ใช้ร่วมกันทุกสาขา (ในธุรกิจเดียวกัน)</b> — เพิ่ม / เปลี่ยนชื่อ / ลบ / เรียงลำดับ / ตั้งกลุ่มในงบ ที่นี่ จะมีผลกับทุกสาขาพร้อมกัน (ยอดยกมาของบัญชีเงินยังแยกตามสาขา)</div>` : ""}
    ${FSG[k] ? `<div class="info-box" style="margin-top:12px">“กลุ่มในงบ” ใช้จัดหมวดนี้ลงในงบกำไรขาดทุน / งบแสดงฐานะการเงิน — ถ้าไม่เลือก ระบบจะเดาจากชื่อหมวด (แสดงในวงเล็บ “อัตโนมัติ”)</div>` : ""}
    <div class="field-hint" style="margin-top:10px">เปลี่ยนชื่อหมวด → เอกสารเก่าที่ใช้ชื่อเดิมจะเปลี่ยนตามให้อัตโนมัติ · ลบหมวด → เอกสารเก่ายังคงชื่อเดิมไว้</div>`;
  if (ro) $$("[data-add],[data-new],[data-credit],[data-up],[data-dn],[data-cr],[data-ren],[data-del]", c).forEach(x => { x.disabled = true; });
  $$("[data-card]", c).forEach(b => { b.onclick = () => cardSettingModal(lists[k].find(y => y.id === b.dataset.card), call, re); });
  if (ro) $$("[data-card]", c).forEach(x => { x.disabled = true; });
  $$("[data-fs]", c).forEach(sel => { sel.onchange = async () => { try { await call("PUT", "/lists/" + sel.dataset.fs, { fsGroup: sel.value }); toast("บันทึกกลุ่มในงบแล้ว"); } catch (e) { toast(e.message, "bad"); } }; });
  const re = () => listsEditor(c, bid, token, state);
  $$("[data-k]", c).forEach(b => { b.onclick = () => { state.kind = b.dataset.k; re(); }; });
  const add = async () => { const v = $("[data-new]", c).value.trim(); if (!v) return; try { await call("POST", "/lists", { kind: k, name: v, isCredit: !!($("[data-credit]", c) || {}).checked }); toast("เพิ่มแล้ว"); re(); } catch (e) { toast(e.message, "bad"); } };
  $("[data-add]", c).onclick = add; $("[data-new]", c).onkeydown = e => { if (e.key === "Enter") add(); };
  const order = async (i, d) => { const ids = lists[k].map(x => x.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; await call("PUT", "/lists/" + ids[0], { order: ids }); re(); };
  $$("[data-up]", c).forEach(b => { b.onclick = () => order(+b.dataset.up, -1); }); $$("[data-dn]", c).forEach(b => { b.onclick = () => order(+b.dataset.dn, 1); });
  $$("[data-cr]", c).forEach(b => { b.onchange = async () => { await call("PUT", "/lists/" + b.dataset.cr, { isCredit: b.checked }); toast("บันทึกแล้ว"); re(); }; });
  $$("[data-del]", c).forEach(b => { b.onclick = async () => { const x = lists[k].find(y => y.id === b.dataset.del); if (!await confirmBox(`ลบ “${x.name}” ออกจาก${LIST_LABEL[k]}?`, { danger: true, okText: "ลบ" })) return; await call("DELETE", "/lists/" + x.id); toast("ลบแล้ว"); re(); }; });
  $$("[data-ren]", c).forEach(b => { b.onclick = () => { const x = lists[k].find(y => y.id === b.dataset.ren);
    const m = openModal({ title: "เปลี่ยนชื่อ", body: `<label class="field"><span>ชื่อใหม่</span><input class="input" name="n" value="${esc(x.name)}"></label>`, foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>บันทึก</button>` });
    const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { await call("PUT", "/lists/" + x.id, { name: $("[name=n]", m.el).value }); m.close(); toast("เปลี่ยนชื่อแล้ว"); re(); }).catch(() => {}); }; });
}
BRANCH_PAGES.settings = { title: () => "หมวด & ช่องทาง", state: { kind: "expense_category" }, async render(c) {
  const inner = document.createElement("div"); c.innerHTML = `<div class="page-head"><div class="grow"><h2>หมวด & ช่องทางของสาขา</h2></div></div>`; c.appendChild(inner);
  await listsEditor(inner, S.bid, tokenFor(S.bid), this.state);
} };
BRANCH_PAGES.password = { title: () => S.binfo.me.kind === "user" ? "เปลี่ยนรหัสผ่านของฉัน" : "เปลี่ยนรหัสผ่านสาขา", async render(c) {
  if (S.binfo.me.kind === "user") {
    c.innerHTML = `${S.binfo.me.employeeId ? `<div class="card" style="max-width:480px;margin-bottom:14px"><div class="card-h"><h3>รหัส PIN เข้าใช้งาน</h3></div><div class="card-b"><div class="muted small" style="margin-bottom:10px">หน้าเข้าสาขา: เลือกชื่อของคุณ แล้วกด PIN ตัวเลข 4–6 หลัก · ${S.binfo.me.hasPin ? `<span class="chip good plain">ตั้งแล้ว</span>` : `<span class="chip warn plain">ยังไม่ได้ตั้ง</span>`}</div><button class="btn primary" data-pin>${icon("key")} ${S.binfo.me.hasPin ? "เปลี่ยน PIN" : "ตั้ง PIN"}</button></div></div>` : ""}
    ${S.binfo.me.employeeId ? "" : `<div class="card" style="max-width:480px"><div class="card-h"><h3>บัญชีผู้ใช้: ${esc(S.binfo.me.username)}</h3></div><form class="card-b stack" data-f>
      <label class="field"><span>รหัสผ่านปัจจุบัน</span>${pwInput("oldPassword", "", "current-password")}</label><label class="field"><span>รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</span>${pwInput("newPassword", "", "new-password")}</label><label class="field"><span>ยืนยันรหัสผ่านใหม่</span>${pwInput("confirm", "", "new-password")}</label>
      <div class="field-hint">อุปกรณ์อื่นที่เข้าด้วยบัญชีนี้อยู่จะถูกออกจากระบบ</div><button class="btn primary">${icon("check")} เปลี่ยนรหัสผ่าน</button></form></div>`}`;
    bindPwEyes(c);
    if (!$("[data-f]", c)) $("[data-pin]", c).onclick = async () => { if (await pinSetup({ token: tokenFor(S.bid), hasPin: S.binfo.me.hasPin })) { S.binfo.me.hasPin = true; this.render(c); } };
    if ($("[data-pin]", c) && $("[data-f]", c)) $("[data-pin]", c).onclick = async () => { if (await pinSetup({ token: tokenFor(S.bid), hasPin: S.binfo.me.hasPin })) { S.binfo.me.hasPin = true; this.render(c); } };
    if ($("[data-f]", c)) $("[data-f]", c).onsubmit = e => { e.preventDefault(); const f = formData(c); if (f.newPassword !== f.confirm) return toast("ยืนยันรหัสผ่านไม่ตรงกัน", "bad");
      withBtn($("button.primary", c), async () => { await api("POST", "/api/user/change-password", f, { token: tokenFor(S.bid) }); toast("เปลี่ยนรหัสผ่านแล้ว"); $("[data-f]", c).reset(); }).catch(() => {}); };
    return;
  }
  const adm = S.binfo.isAdmin;
  c.innerHTML = `<div class="card" style="max-width:480px"><div class="card-h"><h3>${icon("key", "").replace("<svg", '<svg style="width:18px;height:18px;vertical-align:-3px"')} เปลี่ยนรหัสผ่านของ ${esc(S.binfo.branch.name)}</h3></div><form class="card-b stack" data-f>
    ${adm ? `<div class="info-box">คุณเข้าในฐานะผู้ดูแล — ไม่ต้องใส่รหัสเดิม</div>` : `<label class="field"><span>รหัสผ่านเดิม</span>${pwInput("oldPassword", "", "current-password")}</label>`}
    <label class="field"><span>รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</span>${pwInput("newPassword", "", "new-password")}</label><label class="field"><span>ยืนยันรหัสผ่านใหม่</span>${pwInput("confirm", "", "new-password")}</label>
    <div class="field-hint">หลังเปลี่ยนรหัส อุปกรณ์อื่นที่เข้าสาขานี้อยู่จะถูกออกจากระบบ ต้องใส่รหัสใหม่</div><button class="btn primary">${icon("check")} เปลี่ยนรหัสผ่าน</button></form></div>`;
  bindPwEyes(c);
  $("[data-f]", c).onsubmit = e => { e.preventDefault(); const f = formData(c); const btn = $("button.primary", c);
    if (f.newPassword !== f.confirm) return toast("ยืนยันรหัสผ่านไม่ตรงกัน", "bad");
    withBtn(btn, async () => { await bapi("POST", "/change-password", f); toast("เปลี่ยนรหัสผ่านสาขาแล้ว"); $("[data-f]", c).reset(); }).catch(() => {}); };
} };

/* ===================== admin ===================== */
function adminNav() {
  const a = "#/admin/";
  return [{ key: "overview", label: "ภาพรวมทุกสาขา", icon: "dashboard", href: a + "overview" }, { key: "prices", label: "ราคาวัตถุดิบทุกสาขา", icon: "report", href: a + "prices" }, { sec: "จัดการ" }, { key: "businesses", label: "ธุรกิจ", icon: "building", href: a + "businesses" }, { key: "branches", label: "จัดการสาขา", icon: "building", href: a + "branches" },
    { key: "lists", label: "หมวด & ช่องทาง", icon: "settings", href: a + "lists" }, { key: "settings", label: "ตั้งค่าบริษัท & ระบบ", icon: "shield", href: a + "settings" },
    { key: "users", label: "ผู้ใช้งาน & สิทธิ์", icon: "userKey", href: a + "users" }, { key: "admins", label: "ผู้ดูแลระบบ", icon: "users", href: a + "admins" }, { key: "line", label: "แจ้งเตือน LINE", icon: "info", href: a + "line" },
    { sec: "ระบบ" }, { key: "activity", label: "Log การใช้งาน", icon: "history", href: a + "activity" },
    { key: "backup", label: "สำรองข้อมูล", icon: "database", href: a + "backup" }, { key: "account", label: "เปลี่ยนรหัสผ่านของฉัน", icon: "key", href: a + "account" }];
}
async function adminLogout(goHome) {
  const t = S.adminToken; S.adminToken = null; S.admin = null; S.adminBranch = null;
  if (t) api("POST", "/api/logout", null, { token: t, noRedirect: true }).catch(() => {});
  if (S.bid && !S.branchTokens[S.bid]) { S.bid = null; S.binfo = null; }
  if (goHome) go("#/");
}
function adminLoginView() {
  const app = $("#app");
  app.innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="auth-icon">${icon("shield")}</div><h2>เข้าสู่ระบบผู้ดูแล</h2><p>ใส่ชื่อผู้ใช้และรหัสผ่านทุกครั้งที่เข้าหน้าผู้ดูแลระบบ</p><div data-err></div>
    <form data-f class="stack"><label class="field"><span>ชื่อผู้ใช้ (User)</span><input class="input" name="username" autocomplete="username" autocapitalize="off"></label><label class="field"><span>รหัสผ่าน (Password)</span>${pwInput("password")}</label>
    <button class="btn primary">${icon("lock")} เข้าสู่ระบบ</button></form><div style="text-align:center;margin-top:16px"><a href="#/" class="small">← กลับหน้าเลือกสาขา</a></div></div></div>`;
  bindPwEyes(app);
  $("[data-f]").onsubmit = async e => { e.preventDefault(); const f = formData(app); const btn = $("button.primary", app);
    try { await withBtn(btn, async () => { const r = await api("POST", "/api/admin/login", f, { noRedirect: true }); S.adminToken = r.token; S.admin = r.admin; S.adminIdle = r.idleMin || 30; S.adminLastAct = Date.now(); S._lastPw = f.password;
      if (r.admin.mustChange) forceChangeView(); else { S._lastPw = null; go("#/admin/overview"); } }); }
    catch (err) { $("[data-err]", app).innerHTML = `<div class="err-box">${esc(err.message)}</div>`; } };
}
function forceChangeView() {
  const app = $("#app");
  app.innerHTML = `<div class="auth-wrap"><div class="auth-card" style="max-width:440px"><div class="auth-icon">${icon("key")}</div><h2>ตั้งรหัสผ่านใหม่ก่อนใช้งาน</h2><p>เพื่อความปลอดภัย กรุณาเปลี่ยนรหัสผ่านเริ่มต้น (และชื่อผู้ใช้ถ้าต้องการ)</p><div data-err></div>
    <form data-f class="stack"><label class="field"><span>ชื่อผู้ใช้</span><input class="input" name="newUsername" value="${esc(S.admin.username)}" autocapitalize="off"></label><label class="field"><span>รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</span>${pwInput("newPassword", "", "new-password")}</label>
    <label class="field"><span>ยืนยันรหัสผ่านใหม่</span>${pwInput("confirm", "", "new-password")}</label><button class="btn primary">${icon("check")} บันทึกและเข้าใช้งาน</button></form></div></div>`;
  bindPwEyes(app);
  $("[data-f]").onsubmit = async e => { e.preventDefault(); const f = formData(app); const btn = $("button.primary", app);
    if (f.newPassword !== f.confirm) { $("[data-err]", app).innerHTML = `<div class="err-box">ยืนยันรหัสผ่านไม่ตรงกัน</div>`; return; }
    try { await withBtn(btn, async () => { const r = await api("POST", "/api/admin/change-password", { oldPassword: S._lastPw, newPassword: f.newPassword, newUsername: f.newUsername }); S._lastPw = null; S.admin.username = r.username; S.admin.mustChange = false; toast("ตั้งรหัสผ่านใหม่แล้ว"); go("#/admin/overview"); }); }
    catch (err) { $("[data-err]", app).innerHTML = `<div class="err-box">${esc(err.message)}</div>`; } };
}
const ADMIN_PAGES = {};
async function renderAdmin(page, rest) {
  if (!S.adminToken) return adminLoginView();
  if (S.admin && S.admin.mustChange) return forceChangeView();
  S.adminBranch = null;
  if (!S.info) S.info = await api("GET", "/api/public/info").catch(() => null);
  const P = ADMIN_PAGES[page] || ADMIN_PAGES.overview;
  try { S.bizList = (await api("GET", "/api/admin/businesses")).businesses; } catch (e) { S.bizList = S.bizList || []; }
  if (S.biz === undefined) { try { S.biz = localStorage.getItem("biz") || ""; } catch (e) { S.biz = ""; } }
  if (!S.bizList.some(z => z.id === S.biz)) S.biz = S.bizList[0] ? S.bizList[0].id : "";
  const bz = curBiz();
  document.title = "ผู้ดูแลระบบ · " + (bz ? bz.name : "");
  const c = shell({ kind: "admin", nav: adminNav(), active: ADMIN_PAGES[page] ? page : "overview", title: P.title, crumb: "ผู้ดูแลระบบ" + (bz && S.bizList.length > 1 ? " · " + esc(bz.name) : ""), headRight: `${S.bizList.length > 1 ? `<label class="biz-switch" title="สลับธุรกิจ">${bizLogo(bz, 26)}<select data-bizsw>${S.bizList.map(z => opt(z.id, z.name, z.id === S.biz)).join("")}</select></label>` : ""}<button class="user-chip" data-adminme><div class="av">${esc(initials(S.admin.username))}</div><span>${esc(S.admin.username)}</span>${icon("logout", "")}</button>` });
  const sw = $("[data-bizsw]"); if (sw) sw.onchange = () => { setBiz(sw.value); toast("สลับเป็น " + curBiz().name); render(); };
  try { await P.render(c, rest); } catch (e) { if (e.status !== 401) c.innerHTML = `<div class="err-box">${esc(e.message)}</div>`; }
}
function openBranchAsAdmin(id, page) { S.adminBranch = id; S.bid = null; S.binfo = null; go("#/b/" + id + "/" + (page || "dashboard")); }

/* =====================================================================
   POS ขายหน้าร้าน (v3.0)
   ===================================================================== */
const POS_L = {
  th: { sell: "ขายหน้าร้าน", search: "ค้นหาเมนู", all: "ทั้งหมด", cart: "ตะกร้า", empty: "ยังไม่มีรายการ — แตะเมนูเพื่อเพิ่ม", total: "รวม", pay: "ชำระเงิน", clear: "ล้าง", soldout: "หมด", left: "เหลือ",
    type: "แบบ / ขนาด", qty: "จำนวน", addons: "เพิ่ม (Add-on)", note: "หมายเหตุ", notePh: "เช่น ไม่เผ็ด ไม่ใส่ผัก", add: "ใส่ตะกร้า", added: "เพิ่มแล้ว", discount: "ส่วนลด (บาท)", method: "วิธีชำระ",
    qr: "QR โอนเงิน", cash: "เงินสด", other: "ช่องทางอื่น", received: "รับเงินมา", change: "เงินทอน", exact: "พอดี", slip: "แนบสลิป (ไม่บังคับ)", confirmPaid: "ยืนยันรับเงินแล้ว", scan: "ให้ลูกค้าสแกนจ่ายตามยอดนี้",
    queue: "คิว", paidOk: "รับเงินเรียบร้อย", newSale: "ขายต่อ", print: "พิมพ์ใบเสร็จ", orders: "ออเดอร์ / คิว", waiting: "รอทำ", ready: "เสร็จแล้ว", allDay: "ทั้งหมดวันนี้", done: "ทำเสร็จ", undo: "ย้อนกลับ",
    cancel: "ยกเลิก / คืนเงิน", noOrders: "ยังไม่มีออเดอร์", channel: "ช่องทาง", notEnough: "รับเงินไม่พอ", noQr: "ยังไม่ได้ตั้งค่า QR รับเงิน — ให้ผู้จัดการตั้งที่ “เมนู & ตั้งค่า POS”", display: "จอลูกค้า", items: "รายการ",
    noMenu: "ยังไม่มีเมนู — ให้ผู้จัดการเพิ่มที่ “เมนู & ตั้งค่า POS”", fast: "แตะ = เพิ่ม 1", refundDone: "คืนเงินแล้ว", cancelled: "ยกเลิกแล้ว", refunded: "คืนเงินบางส่วน" },
  en: { sell: "Sell", search: "Search menu", all: "All", cart: "Cart", empty: "Cart is empty — tap a menu item", total: "Total", pay: "Pay", clear: "Clear", soldout: "Sold out", left: "Left",
    type: "Type / Size", qty: "Quantity", addons: "Add-ons", note: "Note", notePh: "e.g. not spicy, no vegetables", add: "Add to cart", added: "Added", discount: "Discount (THB)", method: "Payment",
    qr: "QR transfer", cash: "Cash", other: "Other", received: "Cash received", change: "Change", exact: "Exact", slip: "Attach slip (optional)", confirmPaid: "Payment received", scan: "Customer scans to pay this amount",
    queue: "Queue", paidOk: "Payment complete", newSale: "Next sale", print: "Print receipt", orders: "Orders / Queue", waiting: "To cook", ready: "Ready", allDay: "All today", done: "Done", undo: "Undo",
    cancel: "Cancel / Refund", noOrders: "No orders yet", channel: "Channel", notEnough: "Not enough cash", noQr: "Payment QR is not set up — ask the manager", display: "Customer screen", items: "items",
    noMenu: "No menu yet — ask the manager to add items", fast: "Tap = add 1", refundDone: "Refunded", cancelled: "Cancelled", refunded: "Partly refunded" },
  my: { sell: "ရောင်းမည်", search: "မီနူးရှာရန်", all: "အားလုံး", cart: "ခြင်းတောင်း", empty: "ဘာမှမရှိသေးပါ — မီနူးကိုနှိပ်ပါ", total: "စုစုပေါင်း", pay: "ငွေရှင်းမည်", clear: "ရှင်းမည်", soldout: "ကုန်ပြီ", left: "ကျန်",
    type: "အမျိုးအစား / အရွယ်", qty: "အရေအတွက်", addons: "အပိုထည့်ရန်", note: "မှတ်ချက်", notePh: "ဥပမာ မစပ်ပါ၊ ဟင်းသီးဟင်းရွက်မထည့်ပါ", add: "ခြင်းထဲထည့်", added: "ထည့်ပြီး", discount: "လျှော့စျေး (ဘတ်)", method: "ငွေပေးချေမှု",
    qr: "QR ငွေလွှဲ", cash: "ငွေသား", other: "အခြား", received: "လက်ခံငွေ", change: "ပြန်အမ်းငွေ", exact: "အတိအကျ", slip: "ငွေလွှဲစာရွက် (မဖြစ်မနေမဟုတ်)", confirmPaid: "ငွေရပြီ", scan: "ဖောက်သည် QR စကင်ဖတ်ပြီး ပေးချေရန်",
    queue: "တန်းစီနံပါတ်", paidOk: "ငွေရှင်းပြီးပါပြီ", newSale: "နောက်တစ်ခု", print: "ပြေစာထုတ်", orders: "အော်ဒါ / တန်းစီ", waiting: "ချက်ရန်", ready: "ပြီးပြီ", allDay: "ယနေ့အားလုံး", done: "ပြီးပြီ", undo: "ပြန်ပြင်",
    cancel: "ပယ်ဖျက် / ငွေပြန်", noOrders: "အော်ဒါမရှိသေးပါ", channel: "နည်းလမ်း", notEnough: "ငွေမလုံလောက်ပါ", noQr: "QR မသတ်မှတ်ရသေးပါ — မန်နေဂျာကိုပြောပါ", display: "ဖောက်သည်မျက်နှာပြင်", items: "ခု",
    noMenu: "မီနူးမရှိသေးပါ", fast: "နှိပ် = ၁ ခုထည့်", refundDone: "ငွေပြန်ပေးပြီး", cancelled: "ပယ်ဖျက်ပြီး", refunded: "တစ်စိတ်တစ်ပိုင်းပြန်ပေး" },
  lo: { sell: "ຂາຍໜ້າຮ້ານ", search: "ຄົ້ນຫາເມນູ", all: "ທັງໝົດ", cart: "ກະຕ່າ", empty: "ຍັງບໍ່ມີລາຍການ — ແຕະເມນູເພື່ອເພີ່ມ", total: "ລວມ", pay: "ຈ່າຍເງິນ", clear: "ລ້າງ", soldout: "ໝົດ", left: "ເຫຼືອ",
    type: "ແບບ / ຂະໜາດ", qty: "ຈຳນວນ", addons: "ເພີ່ມ (Add-on)", note: "ໝາຍເຫດ", notePh: "ເຊັ່ນ ບໍ່ເຜັດ ບໍ່ໃສ່ຜັກ", add: "ໃສ່ກະຕ່າ", added: "ເພີ່ມແລ້ວ", discount: "ສ່ວນຫຼຸດ (ບາດ)", method: "ວິທີຈ່າຍ",
    qr: "QR ໂອນເງິນ", cash: "ເງິນສົດ", other: "ຊ່ອງທາງອື່ນ", received: "ຮັບເງິນມາ", change: "ເງິນທອນ", exact: "ພໍດີ", slip: "ແນບສະລິບ (ບໍ່ບັງຄັບ)", confirmPaid: "ຢືນຢັນຮັບເງິນແລ້ວ", scan: "ໃຫ້ລູກຄ້າສະແກນຈ່າຍຕາມຍອດນີ້",
    queue: "ຄິວ", paidOk: "ຮັບເງິນສຳເລັດ", newSale: "ຂາຍຕໍ່", print: "ພິມໃບບິນ", orders: "ອໍເດີ / ຄິວ", waiting: "ລໍຖ້າເຮັດ", ready: "ເຮັດແລ້ວ", allDay: "ທັງໝົດມື້ນີ້", done: "ເຮັດແລ້ວ", undo: "ຍ້ອນກັບ",
    cancel: "ຍົກເລີກ / ຄືນເງິນ", noOrders: "ຍັງບໍ່ມີອໍເດີ", channel: "ຊ່ອງທາງ", notEnough: "ຮັບເງິນບໍ່ພໍ", noQr: "ຍັງບໍ່ໄດ້ຕັ້ງ QR ຮັບເງິນ — ບອກຜູ້ຈັດການ", display: "ຈໍລູກຄ້າ", items: "ລາຍການ",
    noMenu: "ຍັງບໍ່ມີເມນູ", fast: "ແຕະ = ເພີ່ມ 1", refundDone: "ຄືນເງິນແລ້ວ", cancelled: "ຍົກເລີກແລ້ວ", refunded: "ຄືນເງິນບາງສ່ວນ" } };
const POS_LANGS = [["th", "ไทย"], ["en", "EN"]]; // v3.8 เอาภาษาลาว/พม่าออก
const posLang = () => { if (!S.posLang) { try { S.posLang = localStorage.getItem("posLang") || "th"; } catch (e) { S.posLang = "th"; } } return POS_L[S.posLang] && POS_LANGS.some(l => l[0] === S.posLang) ? S.posLang : "th"; };
const PT = k => (POS_L[posLang()] || POS_L.th)[k] || POS_L.th[k] || k;
const posName = m => (m && m.names && m.names[posLang()]) || (m && m.name) || "";
const posImg = m => m.imageV ? authUrl("/pos/menu/" + m.id + "/image?v=" + m.imageV) : "";
const posLangBar = () => `<div class="pos-lang">${POS_LANGS.map(([k, l]) => `<button data-plang="${k}" class="${posLang() === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
function bindPosLang(root, redraw) { $$("[data-plang]", root).forEach(b => { b.onclick = () => { S.posLang = b.dataset.plang; try { localStorage.setItem("posLang", S.posLang); } catch (e) {} redraw(); }; }); }
async function posBoot(force) { if (force || !S.posBoot || S.posBoot._bid !== S.bid) { S.posBoot = await bapi("GET", "/pos/boot"); S.posBoot._bid = S.bid; const fr = S.posBoot.config && S.posBoot.config.frame; if (fr && fr.url) { const im = new Image(); im.src = fr.url; S._frPre = im; } } return S.posBoot; }
const posCats = boot => { const used = [...new Set(boot.menu.map(m => m.category || "อื่นๆ"))], order = boot.config.menuCats || []; return used.sort((a, b) => { const ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b, "th"); }); };
const posLineTotal = l => r2(l.price * l.qty + (l.addons || []).reduce((a, x) => a + x.price * x.qty, 0));
// v3.9 ส่งรายละเอียดเต็มไปจอลูกค้า (แบบ/ขนาด · ท็อปปิ้ง · หมายเหตุ)
const dispItems = () => S.posCart.map(l => ({ name: l.name, type: l.type || "", qty: l.qty, price: l.price, total: posLineTotal(l), note: l.note || "", addons: (l.addons || []).map(a => ({ name: a.name, qty: a.qty, price: a.price })) }));
function posStopTimers() { if (S.posTimer) { clearInterval(S.posTimer); S.posTimer = null; } }

/* ---------- QR + เทมเพลตชำระเงิน (กรอบ QR) ---------- */
function qrFramed(svg, fr, cls) {
  if (!fr) return `<div class="qf-plain ${cls || ""}">${svg}</div>`;
  return `<div class="qf ${cls || ""}"><img src="${esc(fr.url)}" alt=""><div class="qf-qr" style="left:${fr.x}%;top:${fr.y}%;width:${fr.size}%">${svg}</div></div>`;
}
function qrCells(svg) { const vb = (svg.match(/viewBox="0 0 (\d+) (\d+)"/) || [])[1], cells = []; const re = /M(\d+) (\d+)h1v1h-1z/g; let m; while ((m = re.exec(svg))) cells.push([+m[1], +m[2]]); return { n: +vb || 0, cells }; }
function qrDraw(cx, svg, x, y, s) { const q = qrCells(svg); if (!q.n) return; const u = s / q.n; cx.fillStyle = "#fff"; cx.fillRect(x, y, s, s); cx.fillStyle = "#000"; q.cells.forEach(([c, r]) => cx.fillRect(Math.floor(x + c * u), Math.floor(y + r * u), Math.ceil(u), Math.ceil(u))); }
const loadImgEl = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("โหลดรูปไม่ได้")); i.src = src; });
// สร้างรูป PNG ของ QR (มีกรอบเทมเพลตถ้าร้านตั้งไว้) + บรรทัดยอดเงินด้านล่าง
async function qrPng(svg, fr, lines) {
  lines = (lines || []).filter(Boolean); const cv = document.createElement("canvas"); let W, H, cx;
  const strip = lines.length ? 70 + lines.length * 46 : 0;
  if (fr) { const bg = await loadImgEl(fr.url); W = Math.min(1600, bg.naturalWidth || 1000); H = Math.round((bg.naturalHeight || 1000) * W / (bg.naturalWidth || 1000));
    cv.width = W; cv.height = H + strip; cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H + strip); cx.drawImage(bg, 0, 0, W, H);
    const s = W * fr.size / 100; qrDraw(cx, svg, W * fr.x / 100 - s / 2, H * fr.y / 100 - s / 2, s); }
  else { W = 900; H = 900; cv.width = W; cv.height = H + strip; cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H + strip); qrDraw(cx, svg, 60, 60, 780); }
  cx.fillStyle = "#111"; cx.textAlign = "center";
  lines.forEach((t, i) => { cx.font = (i === 0 ? "bold 44px" : "32px") + " 'IBM Plex Sans Thai', sans-serif"; cx.fillText(t, W / 2, H + 60 + i * 46); });
  return await new Promise(ok => cv.toBlob(ok, "image/png"));
}
async function saveBlob(blob, name) {
  const file = new File([blob], name, { type: blob.type || "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
/* ---------- หน้าขาย ---------- */
BRANCH_PAGES.pos = { title: () => "POS ขายหน้าร้าน", nav: "pos", state: { cat: "", q: "" }, async render(c) {
  const st = this.state, self = this;
  const boot = await posBoot(true);
  S.posCart = S.posCart || [];
  const left = m => m.dailyLimit == null ? null : Math.max(0, m.dailyLimit - m.soldToday - S.posCart.filter(l => l.menuId === m.id).reduce((a, l) => a + l.qty, 0));
  const isOut = m => m.soldout || (m.dailyLimit != null && left(m) <= 0);
  c.innerHTML = `<div class="pos-wrap"><div class="pos-main">
      <div class="pos-top"><div class="search grow" style="max-width:none">${icon("search")}<input class="input" data-pq placeholder="${PT("search")}" value="${esc(st.q)}"></div><button class="btn sm" data-clinks title="ลิงก์ลูกค้า">🔗 <span class="hide-m">ลิงก์ลูกค้า</span></button>${posLangBar()}</div>
      ${!boot.config.qrReady ? `<div class="info-box warn-box" style="margin-bottom:10px">${PT("noQr")}</div>` : ""}
      <div class="cat-chips pos-cats" data-pcats></div><div class="pos-grid" data-pgrid></div></div>
    <aside class="pos-cart" data-pcart></aside></div>
    <div class="pos-cartbar" data-pbar></div>`;
  const cl0 = $("[data-clinks]", c); if (cl0) cl0.onclick = () => custLinksModal(boot);
  const drawCats = () => { const cats = posCats(boot);
    $("[data-pcats]", c).innerHTML = `<button data-pc="" class="${!st.cat ? "on" : ""}">${PT("all")}</button>` + cats.map(n => `<button data-pc="${esc(n)}" class="${st.cat === n ? "on" : ""}">${esc(n)}</button>`).join("");
    $$("[data-pc]", c).forEach(b => { b.onclick = () => { st.cat = b.dataset.pc; drawCats(); drawGrid(); }; }); };
  const drawGrid = () => {
    const q = st.q.toLowerCase();
    const list = boot.menu.filter(m => m.active && (!st.cat || (m.category || "อื่นๆ") === st.cat) && (!q || (m.name + " " + Object.values(m.names || {}).join(" ")).toLowerCase().includes(q)));
    $("[data-pgrid]", c).innerHTML = list.length ? list.map(m => { const out = isOut(m), lf = left(m), inCart = S.posCart.filter(l => l.menuId === m.id).reduce((a, l) => a + l.qty, 0);
      const minP = m.types.length ? Math.min(...m.types.map(t => t.price)) : m.price;
      return `<button class="pos-item ${out ? "out" : ""}" data-pm="${m.id}">${posImg(m) ? `<span class="pi-img" style="background-image:url('${posImg(m)}')"></span>` : `<span class="pi-img ph">${esc((posName(m) || "?").slice(0, 2))}</span>`}
        ${inCart ? `<span class="pi-badge">${inCart}</span>` : ""}${out ? `<span class="pi-out">${PT("soldout")}</span>` : ""}
        <span class="pi-name">${esc(posName(m))}</span><span class="pi-price">${m.types.length > 1 ? "฿" + fmt(minP).replace(/\.00$/, "") + "+" : "฿" + fmt(minP).replace(/\.00$/, "")}${lf != null && !out ? ` <small>· ${PT("left")} ${lf}</small>` : ""}</span></button>`; }).join("")
      : emptyBox(boot.menu.length ? "—" : PT("noMenu"), "stock");
    $$("[data-pm]", c).forEach(b => { b.onclick = () => { const m = boot.menu.find(x => x.id === b.dataset.pm); if (isOut(m)) return toast(PT("soldout"), "bad");
      if (m.types.length <= 1 && !m.addons.length) { posAdd({ menuId: m.id, name: m.name, names: m.names, type: m.types[0] ? m.types[0].name : "", price: m.types[0] ? m.types[0].price : m.price, qty: 1, addons: [], note: "" }); return; }
      posItemModal(m, left(m)); }; });
  };
  const posAdd = line => { const same = S.posCart.find(l => l.menuId === line.menuId && l.type === line.type && !l.note && !line.note && !(l.addons || []).length && !line.addons.length);
    if (same) same.qty += line.qty; else S.posCart.push({ ...line, key: Math.random().toString(36).slice(2) });
    drawGrid(); drawCart(); pushDisplay(); };
  const pushDisplay = debounce(() => { const tot = S.posCart.reduce((a, l) => a + posLineTotal(l), 0);
    bapi("POST", "/pos/display", S.posCart.length ? { mode: "cart", amount: tot, items: dispItems() } : { mode: "idle" }).catch(() => {}); }, 400);
  const drawCart = () => {
    const tot = r2(S.posCart.reduce((a, l) => a + posLineTotal(l), 0)), n = S.posCart.reduce((a, l) => a + l.qty, 0);
    const html = `<div class="pc-head"><b>${PT("cart")}</b><span class="grow"></span>${S.posCart.length ? `<button class="btn sm ghost" data-pclear>${PT("clear")}</button>` : ""}<button class="btn sm ghost icon pc-x" data-pcx>${icon("x")}</button></div>
      <div class="pc-lines">${S.posCart.length ? S.posCart.map((l, i) => `<div class="pc-line"><div class="grow"><div class="bold">${esc(posName(l))}</div>
          <div class="small muted">${l.type ? esc(l.type) + " · " : ""}฿${fmt(l.price)}${(l.addons || []).map(a => `<br>+ ${esc(a.name)} ×${a.qty}`).join("")}${l.note ? `<br>📝 ${esc(l.note)}` : ""}</div></div>
          <div class="pc-qty"><button data-pdec="${i}">−</button><b>${l.qty}</b><button data-pinc="${i}">+</button></div><div class="pc-amt">${fmt(posLineTotal(l))}</div></div>`).join("") : `<div class="muted small" style="padding:18px 4px;text-align:center">${PT("empty")}</div>`}</div>
      <div class="pc-foot"><div class="pc-total"><span>${PT("total")}</span><b>฿${fmt(tot)}</b></div><button class="btn primary pc-pay" data-ppay ${S.posCart.length && boot.canSell ? "" : "disabled"}>${icon("cash")} ${PT("pay")}</button></div>`;
    $("[data-pcart]", c).innerHTML = html;
    $("[data-pbar]", c).innerHTML = S.posCart.length ? `<button class="pcb-open" data-popen><span class="pcb-n">${n}</span><span class="grow">${PT("cart")} · ฿${fmt(tot)}</span></button><button class="btn primary" data-ppay>${PT("pay")}</button>` : "";
    $("[data-pbar]", c).classList.toggle("show", !!S.posCart.length);
    $$("[data-pdec]", c).forEach(b => { b.onclick = () => { const l = S.posCart[+b.dataset.pdec]; l.qty--; if (l.qty <= 0) S.posCart.splice(+b.dataset.pdec, 1); drawGrid(); drawCart(); pushDisplay(); }; });
    $$("[data-pinc]", c).forEach(b => { b.onclick = () => { const l = S.posCart[+b.dataset.pinc], m = boot.menu.find(x => x.id === l.menuId); if (m && left(m) === 0) return toast(PT("soldout"), "bad"); l.qty++; drawGrid(); drawCart(); pushDisplay(); }; });
    const cl = $("[data-pclear]", c); if (cl) cl.onclick = () => { S.posCart = []; drawGrid(); drawCart(); pushDisplay(); };
    $$("[data-ppay]", c).forEach(b => { b.onclick = () => posCheckout(boot, () => self.render(c)); });
    const op = $("[data-popen]", c); if (op) op.onclick = () => { $(".pos-cart", c).classList.add("open"); };
    $("[data-pcx]", c).onclick = () => $(".pos-cart", c).classList.remove("open");
  };
  $("[data-pcart]", c).addEventListener("click", e => { if (e.target === e.currentTarget) e.currentTarget.classList.remove("open"); });
  function posItemModal(m, lf) {
    let ti = 0, qty = 1; const aq = m.addons.map(() => 0);
    const types = m.types.length ? m.types : [{ name: "", price: m.price }];
    const md = openModal({ title: esc(posName(m)), body: `${posImg(m) ? `<div class="pm-img" style="background-image:url('${posImg(m)}')"></div>` : ""}
      ${types.length > 1 ? `<div class="pm-lbl">${PT("type")}</div><div class="pm-opts">${types.map((t, i) => `<button type="button" class="pm-opt ${i ? "" : "on"}" data-ti="${i}">${esc(t.name)}<b>฿${fmt(t.price).replace(/\.00$/, "")}</b></button>`).join("")}</div>` : ""}
      <div class="pm-lbl">${PT("qty")}${lf != null ? ` <span class="muted small">(${PT("left")} ${lf})</span>` : ""}</div><div class="pm-qty"><button type="button" data-qd>−</button><b data-qv>1</b><button type="button" data-qi>+</button></div>
      ${m.addons.length ? `<div class="pm-lbl">${PT("addons")}</div>${m.addons.map((a, i) => `<div class="pm-add"><span class="grow">${esc(a.name)} <span class="muted">+฿${fmt(a.price).replace(/\.00$/, "")}</span></span><div class="pm-qty sm"><button type="button" data-ad="${i}">−</button><b data-av="${i}">0</b><button type="button" data-ai="${i}">+</button></div></div>`).join("")}` : ""}
      <div class="pm-lbl">${PT("note")}</div><input class="input" data-pnote placeholder="${PT("notePh")}">`,
      foot: `<button class="btn primary pm-addbtn" data-padd>${icon("plus")} ${PT("add")} · <span data-plt></span></button>` });
    const el = md.el, upd = () => { $("[data-qv]", el).textContent = qty; aq.forEach((v, i) => { $(`[data-av="${i}"]`, el).textContent = v; }); $("[data-plt]", el).textContent = "฿" + fmt(types[ti].price * qty + m.addons.reduce((a, x, i) => a + x.price * aq[i], 0)); };
    $$("[data-ti]", el).forEach(b => { b.onclick = () => { ti = +b.dataset.ti; $$("[data-ti]", el).forEach(x => x.classList.toggle("on", x === b)); upd(); }; });
    $("[data-qd]", el).onclick = () => { qty = Math.max(1, qty - 1); upd(); }; $("[data-qi]", el).onclick = () => { if (lf != null && qty >= lf) return toast(PT("left") + " " + lf, "bad"); qty++; upd(); };
    $$("[data-ad]", el).forEach(b => { b.onclick = () => { aq[+b.dataset.ad] = Math.max(0, aq[+b.dataset.ad] - 1); upd(); }; }); $$("[data-ai]", el).forEach(b => { b.onclick = () => { aq[+b.dataset.ai]++; upd(); }; });
    $("[data-padd]", el).onclick = () => { posAdd({ menuId: m.id, name: m.name, names: m.names, type: types[ti].name, price: types[ti].price, qty, addons: m.addons.map((a, i) => ({ name: a.name, price: a.price, qty: aq[i] })).filter(a => a.qty), note: $("[data-pnote]", el).value.trim() }); md.close(); toast(PT("added")); };
    upd();
  }
  $("[data-pq]", c).oninput = debounce(e => { st.q = e.target.value; drawGrid(); }, 120);
  bindPosLang(c, () => self.render(c));
  drawCats(); drawGrid(); drawCart();
} };
/* ---------- ชำระเงิน ---------- */
function posCheckout(boot, after) {
  const sub = r2(S.posCart.reduce((a, l) => a + posLineTotal(l), 0));
  let method = boot.config.qrReady ? "qr" : "cash", disc = 0, slip = null, qrFor = null;
  const total = () => r2(Math.max(0, sub - disc));
  const others = boot.channels.filter(n => n !== boot.config.chQr && n !== boot.config.chCash);
  const m = openModal({ title: PT("pay") + " · ฿" + fmt(sub), size: "lg", body: `<div class="pay-modal">
      <div class="pay-total"><span>${PT("total")}</span><b data-ptot>฿${fmt(sub)}</b></div>
      <div class="pay-methods">${[["qr", "qr", PT("qr")], ["cash", "cash", PT("cash")], ["other", "wallet", PT("other")]].map(([k, ic, l]) => `<button type="button" data-pmeth="${k}" class="${k === method ? "on" : ""}">${icon(ic === "qr" ? "image" : ic)} ${l}</button>`).join("")}</div>
      <div data-ppanel></div>
      <details class="pay-more"><summary>${PT("discount")} / ${PT("note")}</summary><div class="grid g2" style="margin-top:8px"><label class="field"><span>${PT("discount")}</span><input class="input num" data-pdisc inputmode="decimal" placeholder="0"></label><label class="field"><span>${PT("note")}</span><input class="input" data-pnote2></label></div></details></div>`,
    foot: `<button class="btn" data-close>${icon("x")}</button><button class="btn primary pay-ok" data-pok>${icon("check")} ${PT("confirmPaid")}</button>` });
  const el = m.el;
  const oc = m.close; m.close = () => { oc(); bapi("POST", "/pos/display", { mode: "cart", amount: sub, items: dispItems() }).catch(() => {}); };
  $$("[data-close],[data-x]", el).forEach(b => { b.onclick = () => m.close(); });
  const drawPanel = async () => {
    $("[data-ptot]", el).textContent = "฿" + fmt(total());
    $$("[data-pmeth]", el).forEach(b => b.classList.toggle("on", b.dataset.pmeth === method));
    const p = $("[data-ppanel]", el);
    if (method === "qr") {
      if (!boot.config.qrReady) { p.innerHTML = `<div class="info-box warn-box">${PT("noQr")}</div>`; return; }
      // มีเทมเพลตของร้าน → วาดเทมเพลตทันที (ไม่โชว์การ์ดแบบเก่าก่อน) แล้วค่อยใส่ QR เมื่อโหลดเสร็จ
      const fr = boot.config.frame, spin = `<div class="pq-wait"><span class="spinner"></span></div>`;
      p.innerHTML = `<div class="pay-qr">${fr ? `<div class="pq-framewrap">${qrFramed(qrFor === total() && S._posQr ? S._posQr : spin, fr)}<div class="pq-amt2">฿${fmt(total())}</div><div class="small muted">${PT("scan")}</div></div>`
        : `<div class="pq-card"><div class="pq-head">THAI QR PAYMENT</div><div class="pq-box" data-pqbox><div class="muted">…</div></div><div class="pq-amt">฿${fmt(total())}</div><div class="small" style="opacity:.85">${PT("scan")}</div></div>`}
        <label class="btn sm" style="margin-top:10px">${icon("upload")} ${PT("slip")}<input type="file" accept="image/*" data-pslip hidden></label><div data-pslipv></div></div>`;
      if (qrFor !== total()) { try { const r = await bapi("POST", "/pos/qr", { amount: total() }); qrFor = total(); S._posQr = r.svg; } catch (e) { p.innerHTML = `<div class="err-box">${esc(e.message)}</div>`; return; } }
      if (fr) { const q = $(".pq-framewrap .qf-qr", el) || $(".pq-framewrap .qf-plain", el); if (q) q.innerHTML = S._posQr; }
      else $("[data-pqbox]", el).innerHTML = S._posQr;
      $("[data-pslip]", el).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { slip = await resizeToDataUrl(f, 1400, .8); $("[data-pslipv]", el).innerHTML = `<img src="${slip}" class="pay-slip">`; } catch (er) { toast(er.message, "bad"); } };
    } else if (method === "cash") {
      const t = total(), quick = [...new Set([t, ...[20, 50, 100, 500, 1000].map(v => Math.ceil(t / v) * v)].filter(v => v >= t))].slice(0, 5);
      p.innerHTML = `<div class="pay-cash"><label class="field"><span>${PT("received")}</span><input class="input num big" data-pcash inputmode="decimal" placeholder="${fmt(t)}"></label>
        <div class="pay-quick">${quick.map(v => `<button type="button" data-pq="${v}">${v === t ? PT("exact") : "฿" + v.toLocaleString()}</button>`).join("")}</div>
        <div class="pay-change"><span>${PT("change")}</span><b data-pchg>฿0.00</b></div></div>`;
      const inp = $("[data-pcash]", el), upd = () => { const v = num(inp.value); const ch = inp.value === "" ? 0 : v - t; $("[data-pchg]", el).textContent = ch < 0 ? PT("notEnough") : "฿" + fmt(ch); $("[data-pchg]", el).classList.toggle("neg", ch < 0); };
      inp.oninput = upd; $$("[data-pq]", el).forEach(b => { b.onclick = () => { inp.value = b.dataset.pq; upd(); }; }); setTimeout(() => inp.focus(), 50);
      bapi("POST", "/pos/display", { mode: "cart", amount: t, discount: r2(sub - t), items: dispItems() }).catch(() => {});
    } else {
      p.innerHTML = `<label class="field"><span>${PT("channel")}</span><select class="input" data-pch>${(others.length ? others : boot.channels).map(n => opt(n)).join("")}</select></label>`;
    }
  };
  $$("[data-pmeth]", el).forEach(b => { b.onclick = () => { method = b.dataset.pmeth; drawPanel(); }; });
  $("[data-pdisc]", el).oninput = debounce(e => { disc = Math.min(sub, Math.max(0, num(e.target.value))); qrFor = null; drawPanel(); }, 350);
  drawPanel();
  const ok = $("[data-pok]", el); ok.onclick = () => withBtn(ok, async () => {
    const body = { items: S.posCart.map(l => ({ menuId: l.menuId, type: l.type, qty: l.qty, addons: l.addons, note: l.note })), discount: disc, payMethod: method, note: $("[data-pnote2]", el).value };
    if (method === "cash") { const v = $("[data-pcash]", el).value; if (v !== "") { if (num(v) < total()) throw new Error(PT("notEnough")); body.cashReceived = num(v); } }
    if (method === "qr") { if (!boot.config.qrReady) throw new Error(PT("noQr")); if (slip) body.slip = slip; }
    if (method === "other") body.payChannel = $("[data-pch]", el).value;
    const r = await bapi("POST", "/pos/orders", body);
    S.posCart = []; oc(); posDone(r.order, boot, after);
  }).catch(() => {});
}
function posDone(o, boot, after) {
  const m = openModal({ title: PT("paidOk"), body: `<div class="pos-done"><div class="pd-ic">✓</div><div class="muted">${PT("queue")}</div><div class="pd-q">${esc(o.queueNo)}</div>
      <div class="pd-amt">฿${fmt(o.total)} · ${esc(o.payChannel)}</div>${o.change != null ? `<div class="pd-chg">${PT("change")} <b>฿${fmt(o.change)}</b></div>` : ""}</div>`,
    foot: `<button class="btn" data-prc>${icon("print")} ${PT("print")}</button><button class="btn primary" data-pnew>${PT("newSale")}</button>` });
  $("[data-prc]", m.el).onclick = () => posReceipt(o, boot);
  $("[data-pnew]", m.el).onclick = () => { m.close(); bapi("POST", "/pos/display", { mode: "idle" }).catch(() => {}); after(); };
  const oc = m.close; m.close = () => { oc(); after(); };
}
function posReceipt(o, boot) {
  const shop = boot.config.shopName || S.binfo.branch.name, co = S.binfo.company || {};
  const d = new Date(o.createdAt);
  const html = `<div class="rc">${co.logo ? `<img src="${esc(co.logo)}" class="rc-logo">` : ""}<div class="rc-shop">${esc(shop)}</div>${S.binfo.branch.address ? `<div class="rc-s">${esc(S.binfo.branch.address)}</div>` : ""}${co.taxId ? `<div class="rc-s">เลขผู้เสียภาษี ${esc(co.taxId)}</div>` : ""}
    <div class="rc-q">คิว ${esc(o.queueNo)}</div><div class="rc-s">${thDate(o.date)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} · ${esc(o.createdBy)}</div><hr>
    ${o.items.map(i => `<div class="rc-row"><span>${i.qty}× ${esc(i.name)}${i.type ? " (" + esc(i.type) + ")" : ""}</span><span>${fmt(i.price * i.qty)}</span></div>${(i.addons || []).map(a => `<div class="rc-row rc-sub"><span>+ ${esc(a.name)} ×${a.qty}</span><span>${fmt(a.price * a.qty)}</span></div>`).join("")}${i.note ? `<div class="rc-sub">📝 ${esc(i.note)}</div>` : ""}`).join("")}<hr>
    ${o.discount ? `<div class="rc-row"><span>รวม</span><span>${fmt(o.subtotal)}</span></div><div class="rc-row"><span>ส่วนลด</span><span>-${fmt(o.discount)}</span></div>` : ""}
    <div class="rc-row rc-tot"><span>ยอดสุทธิ</span><span>${fmt(o.total)}</span></div><div class="rc-row"><span>${esc(o.payChannel)}</span><span>${o.cashReceived != null ? fmt(o.cashReceived) : fmt(o.total)}</span></div>${o.change != null ? `<div class="rc-row"><span>เงินทอน</span><span>${fmt(o.change)}</span></div>` : ""}
    ${o.refund ? `<div class="rc-row"><span>คืนเงิน</span><span>-${fmt(o.refund)}</span></div>` : ""}<hr><div class="rc-s" style="text-align:center">${esc(boot.config.receiptFooter || "")}</div></div>`;
  printHTML("ใบเสร็จ คิว " + o.queueNo, html, `@page{size:80mm auto;margin:3mm}body{font-size:12px}.rc{width:72mm;margin:0 auto}.rc-logo{display:block;margin:0 auto 4px;max-width:28mm;max-height:18mm}.rc-shop{text-align:center;font-weight:700;font-size:15px}.rc-s{text-align:center;color:#444;font-size:11px}.rc-q{text-align:center;font-size:26px;font-weight:800;margin:6px 0 2px}.rc-row{display:flex;justify-content:space-between;gap:8px;padding:1px 0}.rc-sub{font-size:11px;color:#444;padding-left:10px}.rc-tot{font-weight:800;font-size:15px}hr{border:0;border-top:1px dashed #999;margin:6px 0}`);
}

/* ---------- ออเดอร์ / คิว ---------- */
BRANCH_PAGES.posorders = { title: () => "ออเดอร์ / คิว", nav: "posorders", state: { tab: "paid", date: "", mode: "day", from: "", to: "" }, async render(c) {
  const st = this.state, self = this; posStopTimers();
  const boot = await posBoot();
  st.date = st.date || today(); st.to = st.to || today(); st.from = st.from || isoAdd2(st.to, -6);
  // v3.8 ดูได้ 3 แบบ: วันเดียว / ช่วงวันที่ / ทั้งหมด
  const rng = () => st.mode === "all" ? ["2000-01-01", today()] : st.mode === "range" ? [st.from, st.to] : [st.date, st.date];
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>${PT("orders")}</h2></div><button class="btn sm" data-clinks>🔗 ลิงก์ลูกค้า</button>${posLangBar()}</div>
    <div class="row wrap" style="margin-bottom:12px"><div class="seg" data-otab>${[["pending", "รอยืนยัน"], ["paid", PT("waiting")], ["prepared", PT("ready")], ["", st.mode === "day" ? PT("allDay") : "ทั้งหมด"]].map(([k, l]) => `<button data-ot="${k}" class="${st.tab === k ? "on" : ""}">${l} <span data-on="${k}"></span></button>`).join("")}</div>
      <div class="seg" data-omode>${[["day", "วันเดียว"], ["range", "ช่วงวันที่"], ["all", "ทั้งหมด"]].map(([k, l]) => `<button data-om="${k}" class="${st.mode === k ? "on" : ""}">${l}</button>`).join("")}</div>
      ${st.mode === "day" ? `<input type="date" class="input" style="width:auto" data-odate value="${st.date}">` : st.mode === "range" ? `<input type="date" class="input" style="width:auto" data-ofrom value="${st.from}"><span class="muted">–</span><input type="date" class="input" style="width:auto" data-oto value="${st.to}">` : `<span class="small muted">ทุกวัน (ล่าสุด 2,000 ออเดอร์)</span>`}<label class="check small"><input type="checkbox" data-oonl> เฉพาะสั่งออนไลน์</label><span class="muted small grow" data-oupd></span></div>
    <div class="pos-orders" data-olist></div>`;
  const draw = async () => {
    let o, G = {}; try { const [f0, t0] = rng(); const rr = await bapi("GET", "/pos/orders?online=1&from=" + f0 + "&to=" + t0); o = rr.orders; G = rr.groups || {}; } catch (e) { posStopTimers(); return; }
    const onl = $("[data-oonl]", c); if (onl && onl.checked) o = o.filter(x => x.source !== "pos");
    if (!document.body.contains(c) || location.hash.indexOf("/posorders") < 0) { posStopTimers(); return; }
    const cnt = k => o.filter(x => !k || x.status === k).length;
    ["pending", "paid", "prepared", ""].forEach(k => { const e = $(`[data-on="${k}"]`, c); if (e) e.textContent = cnt(k) ? "(" + cnt(k) + ")" : ""; });
    const pb = $('[data-ot="pending"]', c); if (pb) { pb.hidden = !cnt("pending") && st.tab !== "pending"; pb.classList.toggle("blink", !!cnt("pending")); }
    const list = o.filter(x => !st.tab || x.status === st.tab).sort((a, b) => ["paid", "pending"].includes(st.tab) ? a.createdAt - b.createdAt : b.createdAt - a.createdAt);
    const ST = { pending: ["รอยืนยัน", "info"], paid: [PT("waiting"), "warn"], prepared: [PT("ready"), "good"], cancelled: [PT("cancelled"), "bad"], refunded: [PT("refunded"), "violet"], rejected: ["ไม่รับ (เงินไม่เข้า)", "bad"] };
    $("[data-olist]", c).innerHTML = list.length ? list.map(x => { const d = new Date(x.createdAt);
      const g = x.groupId ? G[x.groupId] : null;
      return `<div class="po-ord ${x.status} ${x.source !== "pos" ? "online" : ""}">${x.source !== "pos" ? `<div class="pod-online">${x.source === "group" ? `🛵 สั่งออนไลน์ · ${g ? esc(gTitle(g)) + " · " + (g.fulfil === "delivery" ? "ร้านจัดส่ง" : "มารับเอง") + " · " + (g.asap ? "⚡ ด่วน" : thDate(g.date, true) + (g.time ? " " + esc(g.time) : "")) : ""}` : "📱 ลูกค้าสั่งเองที่โต๊ะ"}</div>` : ""}<div class="pod-top"><div class="pod-q">${x.source === "group" ? `<span class="pod-name">${esc(x.custName)}</span>` : esc(x.queueNo)}</div><div class="grow"><span class="chip ${(ST[x.status] || ["", ""])[1]}">${(ST[x.status] || [x.status])[0]}</span>${x.source === "self" && x.custName ? ` <span class="chip plain">${esc(x.custName)}</span>` : ""}${x.source === "group" && x.custPhone ? ` <a class="small" href="tel:${esc(x.custPhone)}">${esc(x.custPhone)}</a>` : ""}<div class="small muted">${st.mode !== "day" || x.date !== st.date ? thDate(x.date || today(), true) + " · " : ""}${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} · ${esc(x.createdBy)}</div></div><div class="pod-amt">฿${fmt(x.total)}<div class="small muted">${esc(x.payChannel)}</div></div></div>
        <div class="pod-items">${x.items.map(i => `<div><b>${i.qty}×</b> ${esc(posName(boot.menu.find(mm => mm.id === i.menuId) || i))}${i.type ? ` <span class="muted">(${esc(i.type)})</span>` : ""}${(i.addons || []).map(a => ` <span class="chip plain">+${esc(a.name)}×${a.qty}</span>`).join("")}${i.note ? `<div class="pod-note">📝 ${esc(i.note)}</div>` : ""}</div>`).join("")}${x.note ? `<div class="pod-note">📝 ${esc(x.note)}</div>` : ""}</div>
        ${x.refund ? `<div class="small neg">คืนเงิน ฿${fmt(x.refund)} — ${esc(x.cancelReason)}</div>` : ""}
        ${x.status === "pending" ? `<div class="info-box" style="margin:6px 0">${x.hasSlip ? `<img class="g-slip" style="float:right;margin-left:8px" data-oslip="${x.id}" src="${authUrl("/pos/orders/" + x.id + "/slip")}">ตรวจสลิปและเช็กในแอปธนาคาร` : "เช็กในแอปธนาคาร"}ว่ามีเงินเข้า <b>฿${fmt(x.total)}</b> แล้วกด “ยืนยันรับออเดอร์” — ลูกค้าจะเห็นสถานะในมือถือทันที<div style="clear:both"></div></div>` : ""}${x.status === "rejected" ? `<div class="small neg">ไม่รับออเดอร์: ${esc(x.cancelReason)}</div>` : ""}
        <div class="pod-acts">${x.status === "pending" && boot.canSell ? `<button class="btn primary" data-over="${x.id}">${icon("check")} ยืนยันรับออเดอร์</button><button class="btn sm ghost danger-t" data-orej="${x.id}">เงินไม่เข้า / ไม่รับ</button>` : ""}${x.status === "paid" && boot.canSell ? `<button class="btn primary" data-oprep="${x.id}">${icon("check")} ${PT("done")}</button>` : ""}${x.status === "prepared" && boot.canSell ? `<button class="btn sm ghost" data-ounprep="${x.id}">${PT("undo")}</button>` : ""}
          <button class="btn sm" data-oprint="${x.id}">${icon("print")}</button>${x.hasSlip && x.status !== "pending" ? `<button class="btn sm" data-oslip="${x.id}">${icon("image")} สลิป</button>` : ""}${g ? `<a class="btn sm" href="#/b/${S.bid}/posonline">ลิงก์กลุ่ม</a>` : ""}${["paid", "prepared", "refunded"].includes(x.status) && boot.canSell ? `<button class="btn sm ghost danger-t" data-ocancel="${x.id}">${PT("cancel")}</button>` : ""}</div></div>`; }).join("")
      : emptyBox(PT("noOrders"), "list");
    $("[data-oupd]", c).textContent = "อัปเดต " + new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const act = (id, path, okMsg) => withBtn($(`[data-${path}="${id}"]`, c) || document.createElement("button"), async () => { await bapi("POST", "/pos/orders/" + id + "/" + (path === "oprep" ? "prepared" : "unprepare")); toast(okMsg); draw(); }).catch(() => {});
    $$("[data-oprep]", c).forEach(b => { b.onclick = () => act(b.dataset.oprep, "oprep", PT("done") + " ✓"); });
    $$("[data-ounprep]", c).forEach(b => { b.onclick = () => act(b.dataset.ounprep, "ounprep", PT("undo")); });
    $$("[data-oprint]", c).forEach(b => { b.onclick = () => posReceipt(o.find(x => x.id === b.dataset.oprint), boot); });
    $$("[data-oslip]", c).forEach(b => { b.onclick = () => lightbox([{ url: authUrl("/pos/orders/" + b.dataset.oslip + "/slip"), name: "สลิป" }], 0); });
    $$("[data-ocancel]", c).forEach(b => { b.onclick = () => posCancelModal(o.find(x => x.id === b.dataset.ocancel), draw); });
    $$("[data-over]", c).forEach(b => { b.onclick = () => withBtn(b, async () => { await bapi("POST", "/pos/orders/" + b.dataset.over + "/verify"); toast("ยืนยันรับออเดอร์แล้ว — เข้าคิวรอทำ"); draw(); }).catch(() => {}); });
    $$("[data-orej]", c).forEach(b => { b.onclick = () => posRejectModal(o.find(x => x.id === b.dataset.orej), draw); });
  };
  $$("[data-ot]", c).forEach(b => { b.onclick = () => { st.tab = b.dataset.ot; $$("[data-ot]", c).forEach(x => x.classList.toggle("on", x === b)); draw(); }; });
  const cl1 = $("[data-clinks]", c); if (cl1) cl1.onclick = () => custLinksModal(boot);
  const od = $("[data-odate]", c); if (od) od.onchange = e => { st.date = e.target.value || today(); draw(); };
  const ofr = $("[data-ofrom]", c), oto = $("[data-oto]", c); if (ofr) { ofr.onchange = e => { st.from = e.target.value || st.from; draw(); }; oto.onchange = e => { st.to = e.target.value || st.to; draw(); }; }
  $$("[data-om]", c).forEach(b => { b.onclick = () => { st.mode = b.dataset.om; self.render(c); }; });
  $("[data-oonl]", c).onchange = () => draw();
  bindPosLang(c, () => self.render(c));
  await draw();
  S.posTimer = setInterval(() => { if (!$(".modal-bg")) draw(); }, 8000);
} };
function posRejectModal(o, after) {
  const m = openModal({ title: "ไม่รับออเดอร์ · " + esc(o.custName || o.queueNo), body: `<label class="field"><span>เหตุผล (ลูกค้าจะเห็นข้อความนี้) <em>*</em></span><input class="input" data-rr value="ไม่พบเงินเข้าบัญชี กรุณาติดต่อพนักงาน"></label>`,
    foot: `<button class="btn" data-close>ปิด</button><button class="btn danger" data-ok>ยืนยันไม่รับ</button>` });
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { await bapi("POST", "/pos/orders/" + o.id + "/reject", { reason: $("[data-rr]", m.el).value.trim() }); m.close(); toast("บันทึกแล้ว"); after(); }).catch(() => {});
}
function posCancelModal(o, after) {
  const left = r2(o.total - (o.refund || 0));
  const m = openModal({ title: PT("cancel") + " · " + PT("queue") + " " + esc(o.queueNo), body: `<div class="seg" data-ck style="margin-bottom:12px"><button data-k="all" class="on">ยกเลิกทั้งบิล (คืน ฿${fmt(left)})</button><button data-k="part">คืนเงินบางส่วน</button></div>
      <label class="field" data-amtw hidden><span>ยอดคืน (ไม่เกิน ฿${fmt(left)})</span><input class="input num" data-camt inputmode="decimal"></label>
      <label class="field" style="margin-top:10px"><span>เหตุผล <em>*</em></span><input class="input" data-creason placeholder="เช่น ลูกค้ายกเลิก / ของหมด / ทำผิด"></label>
      <div class="info-box" style="margin-top:10px">รายรับรายวันในบัญชีจะปรับยอดให้อัตโนมัติ</div>`,
    foot: `<button class="btn" data-close>ปิด</button><button class="btn danger" data-ok>ยืนยัน</button>` });
  let k = "all";
  $$("[data-k]", m.el).forEach(b => { b.onclick = () => { k = b.dataset.k; $$("[data-k]", m.el).forEach(x => x.classList.toggle("on", x === b)); $("[data-amtw]", m.el).hidden = k !== "part"; }; });
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => {
    const body = { reason: $("[data-creason]", m.el).value.trim() }; if (k === "part") body.amount = $("[data-camt]", m.el).value;
    await bapi("POST", "/pos/orders/" + o.id + "/cancel", body); m.close(); toast(PT("refundDone")); after();
  }).catch(() => {});
}
/* ---------- แผนที่ปักหมุด (OpenStreetMap ผ่าน Leaflet) ---------- */
function loadLeaflet() {
  if (window.L && window.L.map) return Promise.resolve(window.L);
  if (S._leaflet) return S._leaflet;
  S._leaflet = new Promise((ok, no) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(css);
    const js = document.createElement("script"); js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; js.onload = () => ok(window.L); js.onerror = () => { S._leaflet = null; no(new Error("โหลดแผนที่ไม่ได้ (เช็กอินเทอร์เน็ต)")); }; document.head.appendChild(js);
  });
  return S._leaflet;
}
// el = กล่องแผนที่, st = { lat, lng } (แก้ค่าในนี้ตรงๆ), center = จุดเริ่มต้นถ้ายังไม่ปักหมุด
async function mapPicker(el, st, center, onChange) {
  el.innerHTML = `<div class="map-box" data-map></div><div class="row wrap" style="margin-top:8px"><button type="button" class="btn sm" data-gps>${icon("pin")} ใช้ตำแหน่งปัจจุบัน</button><span class="muted small grow" data-mapinfo>แตะบนแผนที่ หรือลากหมุด เพื่อระบุจุดส่ง</span></div>`;
  const info = $("[data-mapinfo]", el), setInfo = () => { info.textContent = st.lat != null ? "ปักหมุดแล้ว: " + st.lat.toFixed(5) + ", " + st.lng.toFixed(5) : "แตะบนแผนที่ หรือลากหมุด เพื่อระบุจุดส่ง"; };
  let L; try { L = await loadLeaflet(); } catch (e) { $("[data-map]", el).innerHTML = `<div class="muted small" style="padding:20px">${esc(e.message)} — กด “ใช้ตำแหน่งปัจจุบัน” แทนได้</div>`; }
  let map = null, mk = null;
  const put = (lat, lng, pan) => { st.lat = +lat.toFixed(6); st.lng = +lng.toFixed(6); if (map) { if (!mk) { mk = L.marker([st.lat, st.lng], { draggable: true }).addTo(map); mk.on("dragend", () => { const p = mk.getLatLng(); put(p.lat, p.lng); }); } else mk.setLatLng([st.lat, st.lng]); if (pan) map.setView([st.lat, st.lng], Math.max(map.getZoom(), 16)); } setInfo(); onChange && onChange(); };
  if (L) {
    const c0 = st.lat != null ? [st.lat, st.lng] : center ? [center.lat, center.lng] : [18.7883, 98.9853];
    map = L.map($("[data-map]", el), { zoomControl: true }).setView(c0, st.lat != null ? 16 : center ? 14 : 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
    map.on("click", e => put(e.latlng.lat, e.latlng.lng));
    if (st.lat != null) put(st.lat, st.lng);
    setTimeout(() => map.invalidateSize(), 250);
  }
  $("[data-gps]", el).onclick = () => { if (!navigator.geolocation) return toast("เครื่องนี้ไม่รองรับการหาตำแหน่ง", "bad"); info.textContent = "กำลังหาตำแหน่ง…";
    navigator.geolocation.getCurrentPosition(p => put(p.coords.latitude, p.coords.longitude, true), () => { setInfo(); toast("หาตำแหน่งไม่ได้ — อนุญาตให้เข้าถึงตำแหน่ง หรือแตะบนแผนที่แทน", "bad"); }, { enableHighAccuracy: true, timeout: 15000 }); };
  setInfo();
}
const mapsLink = (lat, lng) => "https://www.google.com/maps?q=" + lat + "," + lng;
const pubBase = () => location.origin;
const GSTAT = { submitted: ["ผู้เปิดกลุ่มส่งแล้ว · รอร้านตรวจ", "warn"], open: ["เปิดรับสั่ง", "info"], accepted: ["รับออเดอร์แล้ว · กำลังจัดทำ", "warn"], shipping: ["", "violet"], done: ["จบงานแล้ว", "good"], cancelled: ["ยกเลิก", "bad"] };
const gStatLabel = g => g.status === "open" && g.kind === "customer" ? "ลูกค้ากำลังสั่ง (ยังไม่ส่งให้ร้าน)" : g.status === "shipping" ? (g.fulfil === "delivery" ? "กำลังจัดส่ง" : "พร้อมให้มารับ") : (GSTAT[g.status] || [g.status])[0];
const gTitle = g => g.title || ("กลุ่มของ " + (g.hostName || "ลูกค้า"));
async function shareLink(url, text) {
  if (navigator.share) { try { await navigator.share({ title: text, text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); toast("คัดลอกลิงก์แล้ว"); } catch (e) { prompt("คัดลอกลิงก์นี้", url); }
}
const lineShare = (url, text) => "https://line.me/R/msg/text/?" + encodeURIComponent(text + "\n" + url);

/* ---------- สั่งออนไลน์ / ลิงก์กลุ่ม (ฝั่งร้าน) ---------- */
BRANCH_PAGES.posonline = { title: () => "สั่งออนไลน์ / กลุ่ม", nav: "posonline", state: { tab: "groups", show: "active" }, async render(c) {
  const st = this.state, self = this; posStopTimers();
  const boot = await posBoot(true), cfg = boot.config, rr = () => self.render(c);
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>สั่งออนไลน์ / กลุ่ม</h2><div class="muted small">ลิงก์ให้ลูกค้าสั่งเอง · ลิงก์สั่งกลุ่มนอกร้าน (แต่ละคนจ่ายของตัวเอง + แนบสลิป)</div></div>${st.tab === "groups" && boot.canSell ? `<button class="btn primary" data-gnew>${icon("plus")} สร้างรอบสั่ง</button>` : ""}</div>
    <div class="tabs"><button data-gt="groups" class="${st.tab === "groups" ? "on" : ""}">ลิงก์กลุ่ม / นอกร้าน</button><button data-gt="reviews" class="${st.tab === "reviews" ? "on" : ""}">รีวิวจากลูกค้า</button><button data-gt="links" class="${st.tab === "links" ? "on" : ""}">ลิงก์ & ตั้งค่า</button></div><div data-gb></div>`;
  $$("[data-gt]", c).forEach(b => { b.onclick = () => { st.tab = b.dataset.gt; rr(); }; });
  const body = $("[data-gb]", c);
  if (st.tab === "links") return posOnlineLinks(body, boot, rr);
  if (st.tab === "reviews") return posReviews(body);
  const gn = $("[data-gnew]", c); if (gn) gn.onclick = () => posRoundModal(boot, rr);
  if (!cfg.onlineOrder) body.insertAdjacentHTML("beforeend", `<div class="info-box warn-box" style="margin-bottom:12px">ลิงก์สั่งออนไลน์/สั่งกลุ่มยังปิดอยู่ — เปิดได้ที่แท็บ “ลิงก์ & ตั้งค่า”${boot.canAdmin ? "" : " (ผู้ดูแล POS)"} · รอบสั่งที่ร้านสร้างเองยังใช้ได้</div>`);
  body.insertAdjacentHTML("beforeend", `<div data-help></div>`);
  const drawHelp = async () => { let h; try { h = (await bapi("GET", "/pos/help")).help; } catch (e) { return; } const box = $("[data-help]", body); if (!box) return;
    const nw = h.filter(x => x.status === "new");
    box.innerHTML = nw.length ? `<div class="card help-card"><div class="card-h"><h3>📞 ลูกค้าขอให้ติดต่อกลับ (${nw.length})</h3></div>${nw.map(x => `<div class="list-row"><div class="grow"><b>${esc(x.name || "ลูกค้า")}</b> · <a href="tel:${esc(x.phone.replace(/[^0-9+]/g, ""))}">${esc(x.phone)}</a><div class="small muted">${esc(x.page)} · ${thDateTime(x.createdAt)}${x.message ? " · " + esc(x.message) : ""}</div></div><a class="btn sm" href="tel:${esc(x.phone.replace(/[^0-9+]/g, ""))}">โทร</a>${boot.canSell ? `<button class="btn sm primary" data-hdone="${x.id}">ติดต่อแล้ว</button>` : ""}</div>`).join("")}</div>` : "";
    $$("[data-hdone]", box).forEach(b => { b.onclick = () => withBtn(b, async () => { await bapi("POST", "/pos/help/" + b.dataset.hdone + "/done"); drawHelp(); }).catch(() => {}); }); };
  drawHelp();
  body.insertAdjacentHTML("beforeend", `<div class="seg" style="margin-bottom:12px">${[["active", "กำลังดำเนินการ"], ["done", "จบแล้ว"], ["cancelled", "ยกเลิก"]].map(([k, l]) => `<button data-gs="${k}" class="${st.show === k ? "on" : ""}">${l}</button>`).join("")}</div><div data-glist><div class="muted">กำลังโหลด…</div></div>`);
  $$("[data-gs]", body).forEach(b => { b.onclick = () => { st.show = b.dataset.gs; rr(); }; });
  const draw = async () => {
    let gs; try { gs = (await bapi("GET", "/pos/groups?status=" + st.show)).groups; } catch (e) { posStopTimers(); return; }
    const box = $("[data-glist]", body); if (!box || !document.body.contains(box)) { posStopTimers(); return; }
    box.innerHTML = gs.length ? `<div class="g-grid">${gs.map(g => `<div class="card g-card ${g.status}" data-gopen="${g.id}"><div class="row"><div class="grow"><div class="bold">${esc(gTitle(g))}</div><div class="small muted">${g.kind === "shop" ? "รอบที่ร้านสร้าง" : "ลูกค้าเปิดกลุ่ม · " + esc(g.hostPhone)}</div></div><span class="chip ${(GSTAT[g.status] || ["", ""])[1]}">${gStatLabel(g)}</span></div>
      <div class="g-meta"><span>${g.fulfil === "delivery" ? "🛵 จัดส่ง" : "🏪 มารับเอง"}</span><span>${g.asap ? `<b class="warn-t">⚡ สั่งตอนนี้</b> ${thDate(g.date, true)}` : "📅 " + thDate(g.date, true) + (g.time ? " " + esc(g.time) : "")}</span></div>
      <div class="row" style="margin-top:8px"><div class="grow small">${g.count} ออเดอร์${g.pending ? ` · <b class="warn-t">รอตรวจสลิป ${g.pending}</b>` : ""}</div><b>฿${fmt(g.total)}</b></div></div>`).join("")}</div>`
      : emptyBox(st.show === "active" ? "ยังไม่มีลิงก์กลุ่มที่กำลังดำเนินการ — ลูกค้าเปิดกลุ่มได้จากลิงก์สั่งออนไลน์ หรือกด “สร้างรอบสั่ง”" : "ไม่มีรายการ", "list");
    $$("[data-gopen]", box).forEach(b => { b.onclick = () => posGroupModal(b.dataset.gopen, boot, draw); });
  };
  await draw();
  if (st.show === "active") S.posTimer = setInterval(() => { if (!$(".modal-bg")) draw(); }, 15000);
} };
const starTxt = n => "★".repeat(n) + "☆".repeat(5 - n);
async function posReviews(body) {
  const d = await bapi("GET", "/pos/reviews");
  body.innerHTML = d.count ? `<div class="card" style="padding:16px;margin-bottom:12px"><div class="rv-sum"><div class="rv-avg"><b>${d.avg.toFixed(1)}</b><span class="rv-stars">${starTxt(Math.round(d.avg))}</span><span class="muted small">${d.count} รีวิว</span></div>
      <div class="rv-dist">${[5, 4, 3, 2, 1].map(k => `<div><span>${k}★</span><i><em style="width:${d.count ? d.dist[k - 1] / d.count * 100 : 0}%"></em></i><span class="muted">${d.dist[k - 1]}</span></div>`).join("")}</div></div></div>
    <div class="rv-list">${d.reviews.map(r => `<div class="card rv-item"><div class="row"><span class="rv-stars">${starTxt(r.rating)}</span><span class="grow"></span><span class="chip plain">${r.source === "group" ? "ลิงก์กลุ่ม" : "สั่งเองในร้าน"}</span></div>${r.comment ? `<div class="rv-c">${esc(r.comment)}</div>` : ""}<div class="small muted">${esc(r.name || "ไม่ระบุชื่อ")} · ${thDateTime(r.createdAt)}</div></div>`).join("")}</div>`
    : emptyBox("ยังไม่มีรีวิว — ลูกค้าจะเห็นช่องให้คะแนนหลังจบงานลิงก์กลุ่ม หรือหลังรับอาหารจากการสั่งเอง (ไม่บังคับ)", "star");
}
// v3.8 รวมลิงก์ให้ลูกค้าไว้ที่เดียว: จอลูกค้า (สแกนจ่าย + เรียกคิว) / สั่งเองที่โต๊ะ (ติดตามคิว) / สั่งออนไลน์
async function custLinksModal(boot) {
  const cfg = boot.config, disp = location.origin + location.pathname + "#/display/" + cfg.displayKey, self = pubBase() + "/order/" + cfg.orderKey, online = pubBase() + "/online/" + cfg.orderKey;
  const L = [["d", "🖥️ จอลูกค้า — สแกนจ่ายเงิน + ดูคิว", "เปิดบนแท็บเล็ต/ทีวีที่หันให้ลูกค้า: แสดงรายการในตะกร้า · QR จ่ายเงินตามยอด (เทมเพลตของร้าน) · เลขคิวที่กำลังทำ/เสร็จแล้ว", disp, true],
    ["s", "📱 สั่งเองที่โต๊ะ — สั่ง · สแกนจ่าย · ติดตามคิว", cfg.selfOrder ? "ลูกค้าสแกนสั่งเอง จ่ายด้วย QR แนบสลิป แล้วติดตามสถานะคิวในหน้าเดียวกัน" : "⚠️ ยังปิดอยู่ — เปิดได้ที่ สั่งออนไลน์ / กลุ่ม → ลิงก์ & ตั้งค่า", self, cfg.selfOrder],
    ["o", "🛵 สั่งออนไลน์ / สั่งกลุ่ม", cfg.onlineOrder ? "ลูกค้าเปิดกลุ่มสั่งเอง แต่ละคนจ่ายของตัวเอง ติดตามสถานะในลิงก์กลุ่ม" : "⚠️ ยังปิดอยู่ — เปิดได้ที่ สั่งออนไลน์ / กลุ่ม → ลิงก์ & ตั้งค่า", online, cfg.onlineOrder]];
  const m = openModal({ title: "ลิงก์สำหรับลูกค้า", size: "lg", body: L.map(([k, t, d, u, on]) => `<div class="cl-row ${on ? "" : "off"}"><div class="lb-qr" data-clq="${k}"></div><div class="grow"><div class="bold">${t}</div><div class="small muted" style="margin:2px 0 6px">${d}</div>
      <input class="input sm" readonly value="${esc(u)}"><div class="row wrap" style="margin-top:6px;gap:6px"><button class="btn sm" data-clcp="${esc(u)}">${icon("copy")} คัดลอก / แชร์</button><a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener">${icon("external")} เปิด</a></div></div></div>`).join(""),
    foot: `<button class="btn" data-close>ปิด</button>` });
  $$("[data-clcp]", m.el).forEach(b => { b.onclick = () => shareLink(b.dataset.clcp, "ลิงก์ร้าน"); });
  for (const [k, , , u] of L) { try { const r = await bapi("POST", "/pos/qr-text", { text: u }); const e = $(`[data-clq="${k}"]`, m.el); if (e) e.innerHTML = r.svg; } catch (e) {} }
}
async function posOnlineLinks(body, boot, rr) {
  const cfg = boot.config, ed = boot.canAdmin, self = pubBase() + "/order/" + cfg.orderKey, online = pubBase() + "/online/" + cfg.orderKey;
  body.innerHTML = `<div class="dash-grid even"><div class="card"><div class="card-h"><h3>📱 ลิงก์สั่งเอง (ลูกค้าในร้าน)</h3></div><div class="card-b">
      <label class="check"><input type="checkbox" data-so ${cfg.selfOrder ? "checked" : ""}> เปิดให้ลูกค้าสแกนสั่งเองที่โต๊ะ</label>
      <div class="muted small" style="margin:6px 0 10px">ลูกค้าสั่ง → สแกน QR จ่าย → แนบสลิป (บังคับ) → ได้เลขคิวทันที → พนักงานเช็กเงินเข้าแล้วกด “ยืนยันรับเงิน” ที่หน้า ออเดอร์ / คิว</div>
      <div class="link-box"><div class="lb-qr" data-q1></div><div class="grow"><input class="input" readonly value="${esc(self)}"><div class="row wrap" style="margin-top:8px"><button class="btn sm" data-cp="${esc(self)}">${icon("copy")} คัดลอก</button><a class="btn sm" href="${esc(self)}" target="_blank">${icon("link")} เปิดดู</a><button class="btn sm" data-pr1>${icon("print")} พิมพ์ QR ติดโต๊ะ</button></div></div></div></div></div>
    <div class="card"><div class="card-h"><h3>🛵 ลิงก์สั่งออนไลน์ / สั่งกลุ่ม (นอกร้าน)</h3></div><div class="card-b">
      <label class="check"><input type="checkbox" data-oo ${cfg.onlineOrder ? "checked" : ""}> เปิดให้ลูกค้าเปิดกลุ่มสั่งเอง (ส่งต่อให้เพื่อนได้)</label>
      <div class="row wrap" style="margin:6px 0"><label class="check"><input type="checkbox" data-ap ${cfg.allowPickup ? "checked" : ""}> มารับเองได้</label><label class="check"><input type="checkbox" data-ad ${cfg.allowDelivery ? "checked" : ""}> ให้ร้านจัดส่งได้</label></div>
      <div class="link-box"><div class="lb-qr" data-q2></div><div class="grow"><input class="input" readonly value="${esc(online)}"><div class="row wrap" style="margin-top:8px"><button class="btn sm" data-cp="${esc(online)}">${icon("copy")} คัดลอก</button><a class="btn sm" href="${esc(online)}" target="_blank">${icon("link")} เปิดดู</a><a class="btn sm" target="_blank" href="${esc(lineShare(online, "สั่งอาหาร " + (cfg.shopName || "")))}">ส่งเข้า LINE</a></div></div></div>
      <label class="field" style="margin-top:12px"><span>เงื่อนไขค่าจัดส่ง (ลูกค้าต้องกดยอมรับ)</span><textarea class="input" rows="3" data-terms>${esc(cfg.deliveryTerms)}</textarea></label>
      <div class="grid g2"><label class="field"><span>ข้อความแจ้งลูกค้า (ไม่บังคับ)</span><input class="input" data-onote value="${esc(cfg.onlineNote)}" placeholder="เช่น ส่งเฉพาะในเมือง · ตัดรอบ 10 โมง"></label><label class="field"><span>สั่งล่วงหน้าได้ไม่เกิน (วัน)</span><input class="input num" data-maxd inputmode="numeric" value="${cfg.maxDays}"></label>
        <label class="field"><span>เบอร์ร้านสำหรับปุ่ม “ขอความช่วยเหลือ”</span><input class="input" data-hphone inputmode="tel" value="${esc(cfg.helpPhone || "")}"></label></div></div></div></div>
    ${ed ? `<div class="row wrap"><button class="btn primary" data-osave>${icon("check")} บันทึกการตั้งค่า</button><button class="btn ghost danger-t" data-onew>เปลี่ยนลิงก์ใหม่ (ลิงก์เก่าใช้ไม่ได้)</button></div>` : `<div class="muted small">แก้ไขการตั้งค่าได้เฉพาะผู้ดูแล POS</div>`}
    ${!cfg.qrReady ? `<div class="info-box warn-box" style="margin-top:12px">ยังไม่ได้ตั้งค่าบัญชีรับเงิน QR — ลูกค้าจะสั่งไม่ได้จนกว่าจะตั้งที่ “เมนู & ตั้งค่า POS → รับเงิน & บัญชี”</div>` : ""}`;
  $$("[data-cp]", body).forEach(b => { b.onclick = () => shareLink(b.dataset.cp, "สั่งอาหาร"); });
  const qr = async (sel, url) => { try { const r = await bapi("POST", "/pos/qr-text", { text: url }); const e = $(sel, body); if (e) e.innerHTML = r.svg; return r.svg; } catch (e) { return ""; } };
  const s1 = qr("[data-q1]", self); qr("[data-q2]", online);
  $("[data-pr1]", body).onclick = async () => { const svg = await s1; printHTML("QR สั่งอาหาร", `<div class="tq"><div class="tq-s">${esc(cfg.shopName || "")}</div><div class="tq-t">สแกนเพื่อสั่งอาหาร</div><div class="tq-q">${svg}</div><div class="tq-h">สั่ง → สแกนจ่าย → รับเลขคิว</div><div class="tq-h">Scan to order · ສະແກນສັ່ງອາຫານ</div></div>`,
    `.tq{text-align:center;padding:10mm;border:2px dashed #999;border-radius:6mm;width:120mm;margin:10mm auto}.tq-s{font-size:22px;font-weight:700}.tq-t{font-size:28px;font-weight:800;margin:4mm 0}.tq-q svg{width:90mm;height:90mm}.tq-h{font-size:14px;color:#444;margin-top:2mm}`); };
  if (!ed) { $$("input,textarea", body).forEach(x => { if (!x.readOnly) x.disabled = true; }); return; }
  $("[data-osave]", body).onclick = e => withBtn(e.currentTarget, async () => {
    await bapi("PUT", "/pos/config", { selfOrder: $("[data-so]", body).checked, onlineOrder: $("[data-oo]", body).checked, allowPickup: $("[data-ap]", body).checked, allowDelivery: $("[data-ad]", body).checked,
      deliveryTerms: $("[data-terms]", body).value, onlineNote: $("[data-onote]", body).value, maxDays: $("[data-maxd]", body).value, helpPhone: $("[data-hphone]", body).value });
    S.posBoot = null; toast("บันทึกแล้ว"); rr(); }).catch(() => {});
  $("[data-onew]", body).onclick = async () => { if (!await confirmBox("เปลี่ยนลิงก์ใหม่? ลิงก์/QR เดิมที่แจกไปจะใช้ไม่ได้ (ลิงก์กลุ่มที่เปิดอยู่ยังใช้ได้)", { danger: true, okText: "เปลี่ยน" })) return; await bapi("PUT", "/pos/config", { newOrderKey: true }); S.posBoot = null; toast("เปลี่ยนลิงก์แล้ว"); rr(); };
}
function posRoundModal(boot, after) {
  const cfg = boot.config, pin = { lat: null, lng: null };
  const m = openModal({ title: "สร้างรอบสั่ง (ส่งลิงก์ให้ลูกค้าเข้ามาสั่ง)", size: "lg", body: `<div class="grid g2"><label class="field"><span>ชื่อรอบ <em>*</em></span><input class="input" name="title" placeholder="เช่น รอบส่งวันเสาร์ · ออฟฟิศ ABC"></label>
      <label class="field"><span>รับของแบบ</span><select class="input" name="fulfil">${opt("pickup", "มารับเองที่ร้าน")}${opt("delivery", "ร้านจัดส่ง")}</select></label>
      <label class="field"><span>วันที่รับ/ส่ง <em>*</em></span><input class="input" type="date" name="date" value="${today()}" min="${today()}"></label><label class="field"><span>เวลา (ไม่บังคับ)</span><input class="input" type="time" name="time"></label>
      <label class="field"><span>ผู้ติดต่อ/ผู้รับของ (ไม่บังคับ)</span><input class="input" name="hostName"></label><label class="field"><span>เบอร์โทร (ไม่บังคับ)</span><input class="input" name="hostPhone" inputmode="tel"></label></div>
    <div data-dlv hidden><label class="field"><span>ที่อยู่ / จุดส่ง</span><textarea class="input" name="address" rows="2"></textarea></label><div data-mapw></div></div>
    <label class="field" style="margin-top:10px"><span>หมายเหตุถึงลูกค้า</span><input class="input" name="note" placeholder="เช่น ปิดรับสั่ง 10:00"></label>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} สร้างลิงก์</button>` });
  const sel = $("[name=fulfil]", m.el); let mapOn = false;
  sel.onchange = () => { const d = sel.value === "delivery"; $("[data-dlv]", m.el).hidden = !d; if (d && !mapOn) { mapOn = true; mapPicker($("[data-mapw]", m.el), pin, null); } };
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const f = formData(m.el);
    const r = await bapi("POST", "/pos/groups", { ...f, lat: pin.lat, lng: pin.lng }); m.close(); after();
    const url = pubBase() + "/g/" + r.code; posGroupModal(r.id, boot, after, url); }).catch(() => {});
}
async function posGroupModal(id, boot, after, justCreated) {
  const d = await bapi("GET", "/pos/groups/" + id), g = d.group, url = pubBase() + "/g/" + g.code, os = d.orders;
  const OST = { pending: ["รอตรวจสลิป", "info"], paid: ["ยืนยันแล้ว", "good"], prepared: ["ยืนยันแล้ว", "good"], refunded: ["คืนเงินบางส่วน", "violet"], rejected: ["ไม่รับ", "bad"], cancelled: ["ยกเลิก", "bad"] };
  const can = boot.canSell;
  const m = openModal({ title: esc(gTitle(g)), size: "lg", body: `${justCreated ? `<div class="info-box ok" style="margin-bottom:12px">สร้างลิงก์แล้ว — ส่งลิงก์นี้ให้ลูกค้า/กลุ่มไลน์ได้เลย</div>` : ""}
    <div class="g-status"><span class="chip ${(GSTAT[g.status] || ["", ""])[1]}">${gStatLabel(g)}</span>${g.doneBy ? ` <span class="small muted">โดย ${esc(g.doneBy)}</span>` : ""}${g.cancelReason ? ` <span class="small neg">${esc(g.cancelReason)}</span>` : ""}</div>
    <div class="g-info"><div><span>รับของ</span><b>${g.fulfil === "delivery" ? "🛵 ร้านจัดส่ง (ค่าส่งเก็บปลายทางกับแมส)" : "🏪 มารับเองที่ร้าน"}</b></div><div><span>วันที่</span><b>${gWhen(g)}</b></div>
      ${g.hostName ? `<div><span>ผู้เปิดกลุ่ม/ผู้รับ</span><b>${esc(g.hostName)}${g.hostPhone ? ` · <a href="tel:${esc(g.hostPhone)}">${esc(g.hostPhone)}</a>` : ""}</b></div>` : ""}
      ${g.address ? `<div><span>ที่อยู่</span><b>${esc(g.address)}</b></div>` : ""}${g.lat != null ? `<div><span>พิกัด</span><b><a href="${mapsLink(g.lat, g.lng)}" target="_blank">📍 เปิดใน Google Maps</a></b></div>` : ""}${g.note ? `<div><span>หมายเหตุ</span><b>${esc(g.note)}</b></div>` : ""}</div>
    <div class="row wrap" style="margin:10px 0"><input class="input grow" readonly value="${esc(url)}" style="min-width:200px"><button class="btn sm" data-gcp>${icon("copy")} คัดลอก/แชร์</button><a class="btn sm" target="_blank" href="${esc(lineShare(url, "สั่งอาหารด้วยกัน: " + gTitle(g)))}">ส่งเข้า LINE</a><a class="btn sm" href="${esc(url)}" target="_blank">${icon("link")} เปิดดู</a></div>
    <div class="section-t">ออเดอร์ ${d.sum.count} รายการ · รวม <b>฿${fmt(d.sum.total)}</b></div>
    <div class="g-orders">${os.map(o => `<div class="g-ord ${o.status}"><div class="row"><div class="grow"><b>${esc(o.custName)}</b>${o.custPhone ? ` <a class="small" href="tel:${esc(o.custPhone)}">${esc(o.custPhone)}</a>` : ""} <span class="chip ${(OST[o.status] || ["", ""])[1]}">${(OST[o.status] || [o.status])[0]}</span></div><b>฿${fmt(o.total)}</b></div>
        <div class="small">${o.items.map(i => `${i.qty}× ${esc(i.name)}${i.type ? " (" + esc(i.type) + ")" : ""}${(i.addons || []).map(a => " +" + esc(a.name) + "×" + a.qty).join("")}${i.note ? " 📝" + esc(i.note) : ""}`).join(" · ")}${o.note ? ` · 📝 ${esc(o.note)}` : ""}</div>
        ${o.status === "rejected" ? `<div class="small neg">${esc(o.cancelReason)}</div>` : ""}
        <div class="row wrap" style="margin-top:6px">${o.hasSlip ? `<img class="g-slip" data-gslip="${o.id}" src="${authUrl("/pos/orders/" + o.id + "/slip")}" alt="สลิป">` : ""}${o.status === "pending" && ["open", "submitted"].includes(g.status) && can ? `<button class="btn sm ghost danger-t" data-grej="${o.id}">สลิปไม่ถูก / ไม่รับ</button>` : ""}${["paid", "prepared", "refunded"].includes(o.status) && can ? `<button class="btn sm ghost danger-t" data-gref="${o.id}">คืนเงิน/ยกเลิก</button>` : ""}</div></div>`).join("") || `<div class="muted">ยังไม่มีใครสั่ง</div>`}</div>
    ${(d.reviews || []).length ? `<div class="section-t" style="margin-top:12px">รีวิวจากลูกค้า</div>${d.reviews.map(r => `<div class="rv-item"><span class="rv-stars">${starTxt(r.rating)}</span> ${r.comment ? esc(r.comment) : ""} <span class="small muted">— ${esc(r.name || "ไม่ระบุชื่อ")}</span></div>`).join("")}` : ""}
    ${["accepted", "shipping"].includes(g.status) && can ? `<label class="field" style="margin-top:12px"><span>ลิงก์ติดตามการจัดส่ง (เช่น ลิงก์จาก Lalamove / Grab / LINE MAN)</span><div class="row"><input class="input grow" data-gtrk value="${esc(g.trackingUrl)}" placeholder="https://..."><button class="btn sm" data-gtrks>บันทึก</button></div></label>` : g.trackingUrl ? `<div style="margin-top:10px"><a href="${esc(g.trackingUrl)}" target="_blank">🔗 ลิงก์ติดตามการจัดส่ง</a></div>` : ""}`,
    foot: `<div class="left"><button class="btn" data-gprint>${icon("print")} สรุปยอด + สลิป</button><button class="btn" data-glabel>${icon("print")} ป้ายชื่อติดกล่อง</button>${["open", "submitted"].includes(g.status) && can ? `<button class="btn ghost danger-t" data-gcancel>ยกเลิกลิงก์</button>` : ""}</div>
      ${["open", "submitted"].includes(g.status) && can ? `<button class="btn primary" data-gacc>${icon("check")} รับออเดอร์ทั้งหมด (ปิดรับสั่ง)</button>` : ""}
      ${g.status === "accepted" && can ? `<button class="btn primary" data-gship>${g.fulfil === "delivery" ? "🛵 ส่งของแล้ว" : "🏪 พร้อมให้มารับ"}</button>` : ""}
      ${["accepted", "shipping"].includes(g.status) && can ? `<button class="btn" data-gdone>${icon("check")} ปิดงาน (ส่ง/รับสำเร็จ)</button>` : ""}` });
  const el = m.el, reopen = () => { m.close(); after(); posGroupModal(id, boot, after); };
  $("[data-gcp]", el).onclick = () => shareLink(url, "สั่งอาหารด้วยกัน: " + gTitle(g));
  $$("[data-gslip]", el).forEach(i => { i.onclick = () => { const list = os.filter(o => o.hasSlip); lightbox(list.map(o => ({ url: authUrl("/pos/orders/" + o.id + "/slip"), name: "สลิป " + o.custName + " ฿" + fmt(o.total) })), list.findIndex(o => o.id === i.dataset.gslip)); }; });
  $$("[data-grej]", el).forEach(b => { b.onclick = () => { m.close(); posRejectModal(os.find(o => o.id === b.dataset.grej), () => { after(); posGroupModal(id, boot, after); }); }; });
  $$("[data-gref]", el).forEach(b => { b.onclick = () => { m.close(); posCancelModal(os.find(o => o.id === b.dataset.gref), () => { after(); posGroupModal(id, boot, after); }); }; });
  const acc = $("[data-gacc]", el); if (acc) acc.onclick = async () => { const pend = os.filter(o => o.status === "pending");
    if (!await confirmBox(`รับออเดอร์ทั้งหมด ${d.sum.count} รายการ รวม ฿${fmt(d.sum.total)}?<br><span class="small muted">ตรวจสลิปครบแล้ว (${pend.length} สลิปรอยืนยัน) · ลิงก์จะปิดรับสั่ง ลูกค้าจะเห็นสถานะ “กำลังจัดทำ” · ยอดเข้ารายรับอัตโนมัติ</span>`, { okText: "รับออเดอร์" })) return;
    try { await bapi("POST", "/pos/groups/" + id + "/accept"); toast("รับออเดอร์แล้ว"); reopen(); } catch (e) { toast(e.message, "bad"); } };
  const sh = $("[data-gship]", el); if (sh) sh.onclick = () => withBtn(sh, async () => { const t = $("[data-gtrk]", el); await bapi("POST", "/pos/groups/" + id + "/ship", { trackingUrl: t ? t.value.trim() : "" }); toast("อัปเดตสถานะแล้ว"); reopen(); }).catch(() => {});
  const ts = $("[data-gtrks]", el); if (ts) ts.onclick = () => withBtn(ts, async () => { await bapi("PUT", "/pos/groups/" + id, { trackingUrl: $("[data-gtrk]", el).value.trim() }); toast("บันทึกลิงก์ติดตามแล้ว"); }).catch(() => {});
  const dn = $("[data-gdone]", el); if (dn) dn.onclick = async () => { if (!await confirmBox("ปิดงานลิงก์นี้? (ส่งของ/ลูกค้ารับของเรียบร้อย) หลังปิด ลิงก์จะดูได้อย่างเดียว", { okText: "ปิดงาน" })) return; try { await bapi("POST", "/pos/groups/" + id + "/done"); toast("ปิดงานแล้ว"); reopen(); } catch (e) { toast(e.message, "bad"); } };
  const cn = $("[data-gcancel]", el); if (cn) cn.onclick = () => { m.close(); const mm = openModal({ title: "ยกเลิกลิงก์ " + esc(gTitle(g)), body: `<label class="field"><span>เหตุผล (ลูกค้าจะเห็น) <em>*</em></span><input class="input" data-r placeholder="เช่น ของหมด / ร้านปิด"></label><div class="info-box warn-box" style="margin-top:8px">ลูกค้าที่โอนเงินแล้ว ร้านต้องโอนคืนเอง</div>`, foot: `<button class="btn" data-close>ปิด</button><button class="btn danger" data-ok>ยกเลิกลิงก์</button>` });
    const ok = $("[data-ok]", mm.el); ok.onclick = () => withBtn(ok, async () => { await bapi("POST", "/pos/groups/" + id + "/cancel", { reason: $("[data-r]", mm.el).value.trim() }); mm.close(); toast("ยกเลิกแล้ว"); after(); }).catch(() => {}); };
  $("[data-glabel]", el).onclick = () => { // ป้ายชื่อติดหน้ากล่อง คนละใบ
    const ok = os.filter(o => !["rejected", "cancelled"].includes(o.status));
    if (!ok.length) return toast("ยังไม่มีออเดอร์ที่รับ", "bad");
    printHTML("ป้ายชื่อติดกล่อง " + gTitle(g), `<div class="lbls">${ok.map((o, i) => `<div class="lbl"><div class="l-name">${esc(o.custName)}</div>
      <div class="l-items">${o.items.map(it => `${it.qty}× ${esc(it.name)}${it.type ? " (" + esc(it.type) + ")" : ""}${(it.addons || []).map(a => " +" + esc(a.name) + "×" + a.qty).join("")}${it.note ? " 📝" + esc(it.note) : ""}`).join("<br>")}${o.note ? `<div class="l-note">📝 ${esc(o.note)}</div>` : ""}</div>
      <div class="l-foot">${esc(boot.config.shopName || "")} · ${esc(gTitle(g))}${g.fulfil === "delivery" && g.hostName ? " · ส่งถึง " + esc(g.hostName) : ""} · ${i + 1}/${ok.length}</div></div>`).join("")}</div>`,
      `@page{size:A4;margin:8mm}.lbls{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.lbl{border:1.5px dashed #555;border-radius:3mm;padding:4mm;break-inside:avoid;min-height:42mm;display:flex;flex-direction:column}.l-name{font-size:26px;font-weight:800;line-height:1.15;margin-bottom:2mm}.l-items{font-size:13px;flex:1}.l-note{margin-top:1mm;font-weight:600}.l-foot{font-size:10.5px;color:#555;border-top:1px solid #ccc;padding-top:1.5mm;margin-top:2mm}`);
  };
  $("[data-gprint]", el).onclick = () => {
    const ok = os.filter(o => !["rejected", "cancelled"].includes(o.status));
    printHTML("สรุปออเดอร์ " + gTitle(g), `<h2>${esc(boot.config.shopName || "")} · ${esc(gTitle(g))}</h2><div>${g.fulfil === "delivery" ? "จัดส่ง" : "มารับเอง"} · ${gWhen(g)}${g.hostName ? " · ผู้ติดต่อ " + esc(g.hostName) + " " + esc(g.hostPhone || "") : ""}</div>${g.address ? `<div>ที่อยู่: ${esc(g.address)}</div>` : ""}${g.lat != null ? `<div>แผนที่: ${mapsLink(g.lat, g.lng)}</div>` : ""}
      <table><thead><tr><th>#</th><th>ชื่อ</th><th>รายการ</th><th class="n">ยอด</th><th>สถานะ</th></tr></thead><tbody>${os.map((o, i) => `<tr class="${o.status}"><td>${i + 1}</td><td>${esc(o.custName)}<br><small>${esc(o.custPhone || "")}</small></td><td>${o.items.map(it => `${it.qty}× ${esc(it.name)}${it.type ? " (" + esc(it.type) + ")" : ""}${(it.addons || []).map(a => " +" + esc(a.name) + "×" + a.qty).join("")}${it.note ? " 📝" + esc(it.note) : ""}`).join("<br>")}</td><td class="n">${fmt(o.total)}</td><td>${(OST[o.status] || [o.status])[0]}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td colspan="3">รวม ${ok.length} ออเดอร์ (ไม่นับที่ไม่รับ)</td><td class="n">${fmt(d.sum.total)}</td><td></td></tr></tfoot></table>
      <h3>สลิปการโอน</h3><div class="slips">${os.filter(o => o.hasSlip).map(o => `<figure><img src="${authUrl("/pos/orders/" + o.id + "/slip")}"><figcaption>${esc(o.custName)} · ฿${fmt(o.total)} · ${(OST[o.status] || [o.status])[0]}</figcaption></figure>`).join("")}</div>`,
      `body{font-size:13px}table{width:100%;border-collapse:collapse;margin:10px 0}th,td{border:1px solid #ccc;padding:5px;vertical-align:top;text-align:left}.n{text-align:right}tr.rejected td{color:#b00;text-decoration:line-through}tfoot td{font-weight:700}.slips{display:flex;flex-wrap:wrap;gap:8px}figure{margin:0;width:45mm;break-inside:avoid}figure img{width:100%;border:1px solid #ddd}figcaption{font-size:11px}`);
  };
}
/* ---------- เมนู & ตั้งค่า POS (ผู้ดูแล POS) ---------- */
// อ่าน QR จากรูป: ย่อรูปเป็นขาวดำในเครื่อง แล้วให้เซิร์ฟเวอร์ถอดรหัส (ใช้ได้กับ Safari บน iPhone/iPad)
async function posLoadImage(file) {
  if (window.createImageBitmap) { try { return await createImageBitmap(file); } catch (e) {} }
  return await new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("เปิดรูปนี้ไม่ได้ ลองแคปหน้าจอเป็นรูป PNG/JPG")); im.src = u; });
}
function posGray(img, max) {
  const W0 = img.width || img.naturalWidth, H0 = img.height || img.naturalHeight, k = Math.min(1, max / Math.max(W0, H0));
  const w = Math.max(1, Math.round(W0 * k)), h = Math.max(1, Math.round(H0 * k)), cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
  const d = cx.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
  let bin = ""; for (let i = 0; i < g.length; i += 0x8000) bin += String.fromCharCode.apply(null, g.subarray(i, i + 0x8000));
  return { w, h, gray: btoa(bin) };
}
async function posReadQrImage(file) {
  const img = await posLoadImage(file); let lastErr = null;
  if ("BarcodeDetector" in window) { try { const r = await new BarcodeDetector({ formats: ["qr_code"] }).detect(img); if (r.length) return await bapi("POST", "/pos/qr-info", { text: r[0].rawValue }); } catch (e) {} }
  for (const max of [1200, 700, 1800]) {
    try { return await bapi("POST", "/pos/qr-decode", posGray(img, max)); } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("อ่าน QR จากรูปนี้ไม่ได้");
}
BRANCH_PAGES.posmenu = { title: () => "เมนู & ตั้งค่า POS", nav: "posmenu", state: { tab: "menu" }, async render(c) {
  const st = this.state, self = this; const boot = await posBoot(true), ed = boot.canAdmin, cfg = boot.config;
  const rr = () => self.render(c);
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>เมนู & ตั้งค่า POS</h2><div class="muted small">ยอดขายจะเข้าเป็น “รายรับ” รายวันแยกตามช่องทางให้อัตโนมัติ</div></div>${ed && st.tab === "menu" ? `${S.adminToken ? `<button class="btn" data-mcopy>${icon("copy")} คัดลอกเมนูระหว่างสาขา</button>` : ""}<button class="btn primary" data-mnew>${icon("plus")} เพิ่มเมนู</button>` : ""}</div>
    <div class="tabs"><button data-mt="menu" class="${st.tab === "menu" ? "on" : ""}">เมนู (${boot.menu.length})</button><button data-mt="pay" class="${st.tab === "pay" ? "on" : ""}">รับเงิน & บัญชี</button><button data-mt="display" class="${st.tab === "display" ? "on" : ""}">จอลูกค้า</button><button data-mt="import" class="${st.tab === "import" ? "on" : ""}">นำเข้าจาก POS เดิม</button></div><div data-mb></div>`;
  $$("[data-mt]", c).forEach(b => { b.onclick = () => { st.tab = b.dataset.mt; rr(); }; });
  const body = $("[data-mb]", c);
  if (st.tab === "menu") {
    const cats = posCats(boot);
    body.innerHTML = boot.menu.length ? cats.map(cn => { const list = boot.menu.filter(m => (m.category || "อื่นๆ") === cn);
      return `<div class="q-gh">${esc(cn)} <span>${list.length}</span></div><div class="card pm-list">${list.map(m => `<div class="pm-row ${m.active ? "" : "off"}">${posImg(m) ? `<span class="pm-th" style="background-image:url('${posImg(m)}')"></span>` : `<span class="pm-th ph">${esc(m.name.slice(0, 2))}</span>`}
        <div class="grow" data-medit="${m.id}" style="cursor:pointer"><div class="bold">${esc(m.name)}${m.active ? "" : ` <span class="chip">ปิดอยู่</span>`}${m.soldout ? ` <span class="chip bad">หมด</span>` : ""}</div>
          <div class="small muted">฿${m.types.length ? m.types.map(t => esc(t.name) + " " + fmt(t.price).replace(/\.00$/, "")).join(" · ") : fmt(m.price)}${m.addons.length ? " · Add-on " + m.addons.length : ""}${m.dailyLimit != null ? ` · ขายวันนี้ ${m.soldToday}/${m.dailyLimit}` : m.soldToday ? ` · ขายวันนี้ ${m.soldToday}` : ""}</div></div>
        ${ed ? `<button class="btn sm ${m.soldout ? "primary" : ""}" data-msold="${m.id}">${m.soldout ? "เปิดขาย" : "หมด"}</button><div class="row" style="gap:0"><button class="btn ghost sm icon" data-mup="${m.id}">${icon("up")}</button><button class="btn ghost sm icon" data-mdn="${m.id}">${icon("down")}</button></div>` : ""}</div>`).join("")}</div>`; }).join("")
      : `<div class="empty-hero">${icon("stock")}<h3 style="margin:8px 0 4px">ยังไม่มีเมนู</h3><div>กด “เพิ่มเมนู”${S.adminToken ? ", “คัดลอกเมนูจากสาขาอื่น”" : ""} หรือแท็บ “นำเข้าจาก POS เดิม” เพื่อดึงเมนูทั้งหมดมาจากระบบเดิม</div>${ed && S.adminToken ? `<button class="btn primary" style="margin-top:12px" data-mcopy2>${icon("copy")} คัดลอกเมนูจากสาขาอื่น</button>` : ""}</div>`;
    if (!ed) return;
    $("[data-mnew]", c).onclick = () => posMenuModal(null, boot, rr);
    const mc = $("[data-mcopy]", c); if (mc) mc.onclick = () => posCopyMenuModal(boot.menu.length ? "from" : "to", rr);
    const mc2 = $("[data-mcopy2]", c); if (mc2) mc2.onclick = () => posCopyMenuModal("to", rr);
    $$("[data-medit]", c).forEach(b => { b.onclick = () => posMenuModal(boot.menu.find(m => m.id === b.dataset.medit), boot, rr); });
    $$("[data-msold]", c).forEach(b => { b.onclick = () => withBtn(b, async () => { const m = boot.menu.find(x => x.id === b.dataset.msold); await bapi("PUT", "/pos/menu/" + m.id, { soldout: !m.soldout }); rr(); }).catch(() => {}); });
    const move = async (id, d) => { const ids = boot.menu.map(m => m.id), i = ids.indexOf(id), j = i + d; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; await bapi("POST", "/pos/menu-order", { ids }); rr(); };
    $$("[data-mup]", c).forEach(b => { b.onclick = () => move(b.dataset.mup, -1); }); $$("[data-mdn]", c).forEach(b => { b.onclick = () => move(b.dataset.mdn, 1); });
  } else if (st.tab === "pay") {
    const incCats = listNames("income_category");
    body.innerHTML = `<div class="card"><div class="card-h"><h3>บัญชีรับเงิน QR</h3></div><div class="card-b">
      <div class="seg" data-qm style="margin-bottom:12px">${[["none", "ไม่ใช้ QR"], ["promptpay", "พร้อมเพย์ (เบอร์/เลขบัตร)"], ["merchant", "QR ร้านค้า (ถุงเงิน ฯลฯ)"]].map(([k, l]) => `<button data-q="${k}" class="${cfg.qrMode === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div data-qp="promptpay" ${cfg.qrMode === "promptpay" ? "" : "hidden"}><label class="field" style="max-width:360px"><span>เลขพร้อมเพย์</span><input class="input" data-ppid value="${esc(cfg.promptpayId)}" inputmode="numeric" placeholder="เบอร์มือถือ หรือ เลขประจำตัว 13 หลัก"></label>
        <label class="btn sm">${icon("upload")} อ่านเลขจากรูป QR พร้อมเพย์<input type="file" accept="image/*" data-mqimg2 hidden></label></div>
      <div data-qp="merchant" ${cfg.qrMode === "merchant" ? "" : "hidden"}>${cfg.merchantCode ? `<div class="info-box" style="margin-bottom:10px">ตั้งค่า QR ร้านค้าแล้ว · รหัสร้านค้า <b>${esc(cfg.merchantCode)}</b></div>` : ""}
        <div class="row wrap"><label class="btn primary">${icon("upload")} เลือกรูป QR ร้านค้า<input type="file" accept="image/*" data-mqimg hidden></label><span class="muted small">แคปหน้าจอ QR จากแอปธนาคาร/ถุงเงิน แล้วเลือกรูปนั้น (ใช้ได้ทั้ง iPhone/iPad)</span></div>
        <div data-mqinfo></div>
        <details style="margin-top:10px"><summary class="muted small" style="cursor:pointer">ใส่ข้อความ QR เอง (ไม่จำเป็น)</summary><label class="field" style="margin-top:6px"><span>ข้อมูล QR ร้านค้า (ข้อความ)</span><textarea class="input" rows="2" data-mqtxt placeholder="000201010211...">${""}</textarea></label></details></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-qsave>${icon("check")} บันทึกบัญชีรับเงิน</button>${cfg.qrReady ? `<button class="btn" data-qtest>ทดสอบ QR ฿1</button>` : ""}</div></div></div>
      <div class="card"><div class="card-h"><h3>เทมเพลตชำระเงิน (กรอบ QR)</h3></div><div class="card-b"><div class="muted small" style="margin-bottom:10px">อัปโหลดรูปกรอบ/ดีไซน์ของร้าน ระบบจะวาง QR จ่ายเงินลงบนรูปตามตำแหน่งที่ตั้ง — ใช้ทั้งหน้าจ่ายเงิน จอลูกค้า และรูป QR ที่ลูกค้าดาวน์โหลด (ไม่อัปโหลด = ใช้แบบมาตรฐาน)</div>
        <div class="fr-ed"><div class="fr-prev" data-frprev><div class="muted small">กำลังโหลด…</div></div>
          <div class="fr-ctl"><div class="row wrap"><label class="btn ${cfg.frame ? "" : "primary"}">${icon("upload")} ${cfg.frame ? "เปลี่ยนรูปเทมเพลต" : "อัปโหลดรูปเทมเพลต"}<input type="file" accept="image/*" data-frimg hidden></label>${cfg.frame ? `<button class="btn ghost danger-t" data-frdel>${icon("trash")} ลบ (ใช้แบบมาตรฐาน)</button>` : ""}</div>
            <div data-frpos ${cfg.frame ? "" : "hidden"}><label class="field"><span>ตำแหน่งแนวนอน <b data-frxv></b>%</span><input type="range" min="0" max="100" step="0.5" data-frx></label>
              <label class="field"><span>ตำแหน่งแนวตั้ง <b data-fryv></b>%</span><input type="range" min="0" max="100" step="0.5" data-fry></label>
              <label class="field"><span>ขนาด QR <b data-frsv></b>% ของความกว้างรูป</span><input type="range" min="10" max="100" step="0.5" data-frs></label>
              <button class="btn primary" data-frsave>${icon("check")} บันทึกตำแหน่ง</button></div></div></div></div></div>
      <div class="card"><div class="card-h"><h3>ลงบัญชีอัตโนมัติ</h3></div><div class="card-b"><label class="check"><input type="checkbox" data-auto ${cfg.autoIncome ? "checked" : ""}> สร้าง “รายรับ” จากยอดขายทุกวันให้อัตโนมัติ (1 เอกสารต่อวันต่อช่องทาง · ยกเลิก/คืนเงินแล้วยอดปรับเอง)</label>
        <div class="grid g3" style="margin-top:12px"><label class="field"><span>หมวดรายรับ</span><select class="input" data-icat>${opt("", "อัตโนมัติ (หมวดที่มีคำว่า ขาย/อาหาร)")}${incCats.map(n => opt(n, n, n === cfg.incomeCategory)).join("")}</select></label>
          <label class="field"><span>ช่องทางเมื่อจ่าย QR</span><select class="input" data-chq>${opt("", "อัตโนมัติ (โอน/พร้อมเพย์)")}${boot.channels.map(n => opt(n, n, n === cfg.chQr)).join("")}</select></label>
          <label class="field"><span>ช่องทางเมื่อจ่ายเงินสด</span><select class="input" data-chc>${opt("", "อัตโนมัติ (เงินสด)")}${boot.channels.map(n => opt(n, n, n === cfg.chCash)).join("")}</select></label></div>
        <div class="grid g2"><label class="field"><span>ชื่อร้านบนใบเสร็จ/จอลูกค้า</span><input class="input" data-shop value="${esc(cfg.shopName)}"></label><label class="field"><span>ข้อความท้ายใบเสร็จ</span><input class="input" data-foot value="${esc(cfg.receiptFooter)}"></label></div>
        <label class="field"><span>ลำดับหมวดเมนู (คั่นด้วย ,)</span><input class="input" data-mcats value="${esc((cfg.menuCats || []).join(", "))}" placeholder="เช่น ข้าวซอย, กับข้าว, เครื่องดื่ม"></label>
        <button class="btn primary" data-csave>${icon("check")} บันทึก</button></div></div>`;
    let mode = cfg.qrMode;
    $$("[data-q]", body).forEach(b => { b.onclick = () => { mode = b.dataset.q; $$("[data-q]", body).forEach(x => x.classList.toggle("on", x === b)); $$("[data-qp]", body).forEach(p => { p.hidden = p.dataset.qp !== mode; }); }; });
    const setMode = m => { mode = m; $$("[data-q]", body).forEach(x => x.classList.toggle("on", x.dataset.q === m)); $$("[data-qp]", body).forEach(p => { p.hidden = p.dataset.qp !== m; }); };
    const onQrImg = async e => { const f = e.target.files[0], lbl = e.target.closest("label"); e.target.value = ""; if (!f) return;
      lbl.classList.add("loading");
      try { const r = await posReadQrImage(f);
        if (r.kind === "merchant") { setMode("merchant"); $("[data-mqtxt]", body).value = r.text;
          $("[data-mqinfo]", body).innerHTML = `<div class="info-box ok" style="margin-top:10px">${icon("check")} อ่าน QR ร้านค้าได้แล้ว${r.name ? ` · <b>${esc(r.name)}</b>` : ""}${r.merchantCode ? ` · รหัสร้านค้า <b>${esc(r.merchantCode)}</b>` : ""}<br><span class="small">กด “บันทึกบัญชีรับเงิน” ด้านล่าง แล้วลอง “ทดสอบ QR ฿1” สแกนด้วยแอปธนาคารเพื่อตรวจชื่อร้าน</span></div>`;
          toast("อ่าน QR ร้านค้าแล้ว — กดบันทึก"); }
        else if (r.kind === "promptpay") { setMode("promptpay"); $("[data-ppid]", body).value = r.promptpayId; toast("รูปนี้เป็น QR พร้อมเพย์ส่วนตัว — ใส่เลข " + r.promptpayId + " ให้แล้ว กดบันทึก"); }
        else toast("อ่านได้ แต่ QR นี้ไม่ใช่ QR รับเงิน (Thai QR) — ลองใช้รูป QR รับเงินจากแอปธนาคาร", "bad");
      } catch (er) { toast(er.message, "bad"); } finally { lbl.classList.remove("loading"); } };
    $("[data-mqimg]", body).onchange = onQrImg; $("[data-mqimg2]", body).onchange = onQrImg;
    // เทมเพลตชำระเงิน
    let fr = cfg.frame ? { ...cfg.frame } : null, frSvg = "", frNew = null;
    const frDraw = () => { const pv = $("[data-frprev]", body); if (!pv) return;
      const f = frNew ? { url: frNew, x: fr.x, y: fr.y, size: fr.size } : fr;
      pv.innerHTML = qrFramed(frSvg || "", f, "fr-qf");
      if (f) { $("[data-frxv]", body).textContent = f.x; $("[data-fryv]", body).textContent = f.y; $("[data-frsv]", body).textContent = f.size; } };
    (async () => { try { frSvg = cfg.qrReady ? (await bapi("POST", "/pos/qr", { amount: 1, preview: true })).svg : (await bapi("POST", "/pos/qr-text", { text: "SAMPLE QR" })).svg; } catch (e) {} frDraw(); })();
    if (fr) { $("[data-frx]", body).value = fr.x; $("[data-fry]", body).value = fr.y; $("[data-frs]", body).value = fr.size; }
    [["frx", "x"], ["fry", "y"], ["frs", "size"]].forEach(([k, p]) => { const r = $(`[data-${k}]`, body); r.oninput = () => { if (!fr) return; fr[p] = num(r.value); frDraw(); }; });
    $("[data-frimg]", body).onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; const lbl = e.target.closest("label"); lbl.classList.add("loading");
      try { const img = await resizeToDataUrl(f, 1600, .9); await bapi("PUT", "/pos/frame", { image: img, x: fr ? fr.x : 50, y: fr ? fr.y : 50, size: fr ? fr.size : 45 }); S.posBoot = null; toast("อัปโหลดเทมเพลตแล้ว — เลื่อนปรับตำแหน่ง QR ให้พอดีกรอบ แล้วกดบันทึก"); rr(); } catch (er) { toast(er.message, "bad"); } finally { lbl.classList.remove("loading"); } };
    const fd = $("[data-frdel]", body); if (fd) fd.onclick = async () => { if (!await confirmBox("ลบเทมเพลตชำระเงิน แล้วกลับไปใช้แบบมาตรฐาน?", { danger: true, okText: "ลบ" })) return; await bapi("PUT", "/pos/frame", { image: "" }); S.posBoot = null; toast("ลบแล้ว"); rr(); };
    $("[data-frsave]", body).onclick = e => withBtn(e.currentTarget, async () => { await bapi("PUT", "/pos/frame", { x: fr.x, y: fr.y, size: fr.size }); S.posBoot = null; toast("บันทึกตำแหน่งแล้ว"); }).catch(() => {});
    $("[data-qsave]", body).onclick = e => withBtn(e.currentTarget, async () => { const b2 = { qrMode: mode };
      if (mode === "promptpay") b2.promptpayId = $("[data-ppid]", body).value; if (mode === "merchant" && $("[data-mqtxt]", body).value.trim()) b2.merchantTemplate = $("[data-mqtxt]", body).value.trim();
      await bapi("PUT", "/pos/config", b2); toast("บันทึกบัญชีรับเงินแล้ว"); rr(); }).catch(() => {});
    const qt = $("[data-qtest]", body); if (qt) qt.onclick = async () => { const r = await bapi("POST", "/pos/qr", { amount: 1 }); openModal({ title: "ทดสอบ QR ฿1.00", body: `<div class="pq-box" style="max-width:280px;margin:0 auto">${r.svg}</div><div class="muted small" style="text-align:center;margin-top:8px">สแกนด้วยแอปธนาคาร ต้องขึ้นชื่อร้าน/บัญชีที่ถูกต้อง และยอด 1.00 บาท (ไม่ต้องโอนจริง)</div>`, foot: `<button class="btn primary" data-close>ปิด</button>` }); bapi("POST", "/pos/display", { mode: "idle" }).catch(() => {}); };
    $("[data-csave]", body).onclick = e => withBtn(e.currentTarget, async () => {
      await bapi("PUT", "/pos/config", { autoIncome: $("[data-auto]", body).checked, incomeCategory: $("[data-icat]", body).value, chQr: $("[data-chq]", body).value, chCash: $("[data-chc]", body).value,
        shopName: $("[data-shop]", body).value, receiptFooter: $("[data-foot]", body).value, menuCats: $("[data-mcats]", body).value.split(",").map(s => s.trim()).filter(Boolean) });
      toast("บันทึกแล้ว"); rr(); }).catch(() => {});
    if (!ed) $$("button,input,select,textarea", body).forEach(x => { x.disabled = true; });
  } else if (st.tab === "display") {
    const url = location.origin + location.pathname + "#/display/" + cfg.displayKey;
    body.innerHTML = `<div class="card"><div class="card-b"><h3 style="margin-top:0">จอลูกค้า / จอเรียกคิว</h3>
      <p class="muted">เปิดลิงก์นี้บนแท็บเล็ตหรือทีวีที่หันให้ลูกค้าเห็น (ไม่ต้องล็อกอิน) — แสดงรายการในตะกร้า, QR สำหรับจ่ายเงินตามยอด, เลขคิว และคิวที่ทำเสร็จแล้ว</p>
      <div class="disp-link"><input class="input" readonly value="${esc(url)}" data-durl><button class="btn" data-dcopy>${icon("copy")} คัดลอก</button><a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener">${icon("external")} เปิด</a></div>
      ${ed ? `<button class="btn sm ghost danger-t" data-dnew style="margin-top:12px">เปลี่ยนลิงก์ใหม่ (ลิงก์เดิมจะใช้ไม่ได้)</button>` : ""}</div></div>`;
    $("[data-dcopy]", body).onclick = async () => { try { await navigator.clipboard.writeText(url); toast("คัดลอกลิงก์แล้ว"); } catch (e) { $("[data-durl]", body).select(); } };
    const dn = $("[data-dnew]", body); if (dn) dn.onclick = async () => { if (!await confirmBox("เปลี่ยนลิงก์จอลูกค้า? จอที่เปิดลิงก์เดิมอยู่จะใช้ไม่ได้", { okText: "เปลี่ยน" })) return; await bapi("PUT", "/pos/config", { newDisplayKey: true }); rr(); };
  } else {
    body.innerHTML = `<div class="card"><div class="card-b"><h3 style="margin-top:0">นำเข้าจากระบบ POS เดิม</h3>
      <p class="muted">ใส่ลิงก์ของระบบ POS เดิม (ที่อยู่บน Railway) ระบบจะดึง <b>เมนูทั้งหมด พร้อมรูป แบบ/ขนาด Add-on</b> และ <b>บัญชี QR รับเงิน (QR ร้านค้า/พร้อมเพย์)</b> มาให้ — เมนูที่ชื่อซ้ำจะข้าม · ไม่ยุ่งกับข้อมูลในระบบเดิม</p>
      <div class="disp-link"><input class="input" data-iurl placeholder="เช่น pos-restaurant-production.up.railway.app"><button class="btn primary" data-igo ${ed ? "" : "disabled"}>${icon("download")} นำเข้า</button></div></div></div>`;
    $("[data-igo]", body).onclick = e => withBtn(e.currentTarget, async () => { const r = await bapi("POST", "/pos/import", { url: $("[data-iurl]", body).value });
      toast("นำเข้าเมนู " + r.added + " รายการ" + (r.skipped ? " (ข้ามชื่อซ้ำ " + r.skipped + ")" : "") + (r.qr ? " + " + r.qr : "")); st.tab = "menu"; rr(); }).catch(() => {});
  }
} };
function posMenuModal(m, boot, after) {
  const isNew = !m; m = m || { name: "", names: {}, category: "", price: "", types: [], addons: [], dailyLimit: null, soldout: false, active: true, imageV: 0 };
  const types = m.types.map(x => ({ ...x })), addons = m.addons.map(x => ({ ...x }));
  const cats = [...new Set(posCats(boot).concat(boot.config.menuCats || []))];
  const md = openModal({ title: isNew ? "เพิ่มเมนู" : "แก้ไขเมนู · " + esc(m.name), size: "lg", body: `<div class="grid g2">
      <label class="field"><span>ชื่อเมนู <em>*</em></span><input class="input" name="name" value="${esc(m.name)}" placeholder="เช่น ข้าวซอยไก่"></label>
      <label class="field"><span>หมวด</span><input class="input" name="category" value="${esc(m.category)}" list="pos-cats" placeholder="เช่น ข้าวซอย"><datalist id="pos-cats">${cats.map(n => opt(n)).join("")}</datalist></label>
      <label class="field"><span>ราคา (บาท) <em>*</em></span><input class="input num" name="price" inputmode="decimal" value="${m.price === "" ? "" : m.price}"><div class="field-hint">ถ้ามีหลายแบบ/ขนาด ใช้ราคาในตารางด้านล่าง</div></label>
      <label class="field"><span>จำนวนที่ขายได้ต่อวัน (ไม่บังคับ)</span><input class="input num" name="dailyLimit" inputmode="numeric" value="${m.dailyLimit == null ? "" : m.dailyLimit}" placeholder="ไม่จำกัด"></label></div>
    <div style="margin-top:12px">${photoBox(m.imageV ? posImg(m) : "", "รูปเมนู", false, 700)}</div>
    <div class="section-t" style="margin-top:16px">แบบ / ขนาด (ไม่บังคับ) <span class="muted small">เช่น ธรรมดา 60 · พิเศษ 80</span></div><div data-trows></div><button type="button" class="btn sm" data-tadd>${icon("plus")} เพิ่มแบบ</button>
    <div class="section-t" style="margin-top:16px">Add-on (ไม่บังคับ) <span class="muted small">เช่น ไข่ต้ม +10</span></div><div data-arows></div><button type="button" class="btn sm" data-aadd>${icon("plus")} เพิ่ม Add-on</button>
    <details style="margin-top:16px"><summary class="bold" style="cursor:pointer">ชื่อภาษาอังกฤษ (ให้ลูกค้าต่างชาติอ่าน)</summary><div class="grid g3" style="margin-top:8px">
      <label class="field"><span>English</span><input class="input" name="n_en" value="${esc(m.names.en || "")}"></label><input type="hidden" name="n_my" value="${esc(m.names.my || "")}"><input type="hidden" name="n_lo" value="${esc(m.names.lo || "")}"></div></details>
    <div class="row wrap" style="margin-top:14px"><label class="check"><input type="checkbox" name="active" ${m.active ? "checked" : ""}> เปิดขาย (แสดงในหน้าขาย)</label><label class="check"><input type="checkbox" name="soldout" ${m.soldout ? "checked" : ""}> หมดชั่วคราว</label></div>`,
    foot: `${isNew ? "" : `<div class="left"><button class="btn danger" data-mdel>${icon("trash")} ลบ</button><button class="btn" data-mdup>${icon("copy")} ทำสำเนา</button></div>`}<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-msave>${icon("check")} บันทึก</button>` });
  const el = md.el, getImg = bindPhotoBox(el);
  const rows = (arr, sel, ph) => { const w = $(sel, el); w.innerHTML = arr.map((x, i) => `<div class="u-row"><input class="input sm" data-n="${i}" value="${esc(x.name)}" placeholder="${ph}"><span>฿</span><input class="input sm num" data-p="${i}" value="${x.price}" inputmode="decimal"><button type="button" class="btn ghost sm icon" data-r="${i}">${icon("trash")}</button></div>`).join("");
    $$("[data-n]", w).forEach(x => { x.oninput = () => { arr[+x.dataset.n].name = x.value; }; }); $$("[data-p]", w).forEach(x => { x.oninput = () => { arr[+x.dataset.p].price = x.value; }; });
    $$("[data-r]", w).forEach(x => { x.onclick = () => { arr.splice(+x.dataset.r, 1); rows(arr, sel, ph); }; }); };
  rows(types, "[data-trows]", "เช่น พิเศษ"); rows(addons, "[data-arows]", "เช่น ไข่ต้ม");
  $("[data-tadd]", el).onclick = () => { types.push({ name: types.length ? "" : "ธรรมดา", price: $("[name=price]", el).value || "" }); rows(types, "[data-trows]", "เช่น พิเศษ"); };
  $("[data-aadd]", el).onclick = () => { addons.push({ name: "", price: "" }); rows(addons, "[data-arows]", "เช่น ไข่ต้ม"); };
  const sv = $("[data-msave]", el); sv.onclick = () => withBtn(sv, async () => { const f = formData(el);
    const b = { name: f.name, category: f.category, price: types.length && f.price === "" ? Math.min(...types.map(t => num(t.price))) : f.price, dailyLimit: f.dailyLimit, active: $("[name=active]", el).checked, soldout: $("[name=soldout]", el).checked,
      types: types.filter(t => String(t.name).trim()).map(t => ({ name: t.name, price: num(t.price) })), addons: addons.filter(t => String(t.name).trim()).map(t => ({ name: t.name, price: num(t.price) })), names: { en: f.n_en, my: f.n_my, lo: f.n_lo } };
    const im = getImg(); if (im !== undefined) b.image = im;
    if (isNew) await bapi("POST", "/pos/menu", b); else await bapi("PUT", "/pos/menu/" + m.id, b);
    md.close(); toast("บันทึกเมนูแล้ว"); after(); }).catch(() => {});
  const du = $("[data-mdup]", el); if (du) du.onclick = () => withBtn(du, async () => { const r = await bapi("POST", "/pos/menu/" + m.id + "/duplicate"); md.close(); toast("ทำสำเนาแล้ว — แก้ชื่อ/ราคาได้เลย"); await after();
    const nb = await bapi("GET", "/pos/boot"), nm = nb.menu.find(x => x.id === r.id); if (nm) posMenuModal(nm, nb, after); }).catch(() => {});
  const dl = $("[data-mdel]", el); if (dl) dl.onclick = async () => { if (!await confirmBox("ลบเมนู “" + esc(m.name) + "”? (ออเดอร์เก่ายังอยู่)", { danger: true, okText: "ลบ" })) return; await bapi("DELETE", "/pos/menu/" + m.id); md.close(); toast("ลบแล้ว"); after(); };
}
// ผู้ดูแล: คัดลอกเมนูระหว่างสาขา — dir "from" = จากสาขานี้ไปสาขาอื่น, "to" = ดึงจากสาขาอื่นมาสาขานี้
async function posCopyMenuModal(dir, after) {
  const [br, cnt] = await Promise.all([api("GET", "/api/admin/branches"), api("GET", "/api/admin/pos/menus")]);
  const all = br.branches.filter(b => b.active !== false), here = all.find(b => b.id === S.bid) || { id: S.bid, businessId: S.biz };
  const others = all.filter(b => b.id !== S.bid).sort((a, b) => (a.businessId === here.businessId ? 0 : 1) - (b.businessId === here.businessId ? 0 : 1));
  const st = { dir, src: dir === "from" ? S.bid : ((others.find(b => cnt.counts[b.id]) || {}).id || ""), to: new Set(dir === "to" ? [S.bid] : []), menu: [], pick: new Set() };
  const bname = b => esc(b.name) + (b.businessId && b.businessId !== here.businessId ? ` <span class="chip">ธุรกิจอื่น</span>` : "") + (b.posEnabled ? "" : ` <span class="chip">ยังไม่เปิด POS</span>`);
  const md = openModal({ title: "คัดลอกเมนู POS ระหว่างสาขา", size: "lg", body: `<div class="seg" data-cdir style="margin-bottom:12px"><button data-d="to">ดึงเมนูจากสาขาอื่น มาสาขานี้</button><button data-d="from">ส่งเมนูของสาขานี้ ไปสาขาอื่น</button></div><div data-cb></div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-cgo>${icon("copy")} คัดลอก</button>` });
  const el = md.el, cb = $("[data-cb]", el);
  const loadMenu = async () => { st.menu = st.src ? (await api("GET", "/api/admin/pos/menus?branch=" + encodeURIComponent(st.src))).menu : []; st.pick = new Set(st.menu.map(m => m.id)); };
  const draw = () => {
    $$("[data-d]", el).forEach(b => b.classList.toggle("on", b.dataset.d === st.dir));
    const cats = [...new Set(st.menu.map(m => m.category || "อื่นๆ"))];
    cb.innerHTML = (st.dir === "to"
      ? `<label class="field"><span>คัดลอกจากสาขา</span><select class="input" data-csrc>${opt("", "— เลือกสาขา —")}${others.map(b => opt(b.id, b.name + " (" + (cnt.counts[b.id] || 0) + " เมนู)", b.id === st.src)).join("")}</select></label>`
      : `<div class="section-t">ส่งไปสาขา</div><div class="card pm-list">${others.map(b => `<label class="check pm-row" style="margin:0"><input type="checkbox" data-cto="${b.id}" ${st.to.has(b.id) ? "checked" : ""}> <span class="grow">${bname(b)}</span><span class="muted small">${cnt.counts[b.id] || 0} เมนู</span></label>`).join("") || `<div class="muted" style="padding:12px">ยังไม่มีสาขาอื่น</div>`}</div>`)
      + (st.menu.length ? `<div class="row" style="margin-top:14px"><div class="section-t grow" style="margin:0">เลือกเมนู <span class="muted small">${st.pick.size}/${st.menu.length}</span></div><button class="btn ghost sm" data-call>เลือกทั้งหมด</button><button class="btn ghost sm" data-cnone>ไม่เลือก</button></div>
        <div style="max-height:44vh;overflow:auto">${cats.map(cn => `<div class="q-gh">${esc(cn)}</div><div class="card pm-list">${st.menu.filter(m => (m.category || "อื่นๆ") === cn).map(m => `<label class="check pm-row" style="margin:0"><input type="checkbox" data-cm="${m.id}" ${st.pick.has(m.id) ? "checked" : ""}> <span class="grow">${esc(m.name)}${m.active ? "" : ` <span class="chip">ปิดอยู่</span>`}</span><span class="muted small">฿${fmt(m.price).replace(/\.00$/, "")}</span></label>`).join("")}</div>`).join("")}</div>`
        : st.src ? `<div class="muted" style="margin-top:12px">สาขานี้ยังไม่มีเมนู</div>` : "")
      + `<div class="section-t" style="margin-top:14px">ถ้าสาขาปลายทางมีเมนูชื่อเดียวกันอยู่แล้ว</div>
        <div class="row wrap"><label class="check"><input type="radio" name="cmode" value="skip" checked> ข้าม (ไม่แตะเมนูเดิม)</label><label class="check"><input type="radio" name="cmode" value="update"> อัปเดตราคา/แบบ/Add-on ให้เหมือนต้นทาง</label></div>
        <label class="check" style="margin-top:6px"><input type="checkbox" data-cimg checked> คัดลอกรูปเมนูด้วย</label>
        <div class="info-box" style="margin-top:10px">คัดลอกเฉพาะเมนู (ชื่อ ราคา หมวด แบบ/ขนาด Add-on รูป) — ไม่คัดลอกยอดขาย/ออเดอร์ และไม่แตะบัญชีรับเงิน QR</div>`;
    const sel = $("[data-csrc]", cb); if (sel) sel.onchange = async () => { st.src = sel.value; await loadMenu(); draw(); };
    $$("[data-cto]", cb).forEach(x => { x.onchange = () => { x.checked ? st.to.add(x.dataset.cto) : st.to.delete(x.dataset.cto); }; });
    $$("[data-cm]", cb).forEach(x => { x.onchange = () => { x.checked ? st.pick.add(x.dataset.cm) : st.pick.delete(x.dataset.cm); $(".section-t .muted", cb).textContent = st.pick.size + "/" + st.menu.length; }; });
    const ca = $("[data-call]", cb); if (ca) ca.onclick = () => { st.pick = new Set(st.menu.map(m => m.id)); draw(); };
    const cn = $("[data-cnone]", cb); if (cn) cn.onclick = () => { st.pick = new Set(); draw(); };
  };
  $$("[data-d]", el).forEach(b => { b.onclick = async () => { if (st.dir === b.dataset.d) return; st.dir = b.dataset.d;
    if (st.dir === "from") { st.src = S.bid; st.to = new Set(); } else { st.src = (others.find(x => cnt.counts[x.id]) || {}).id || ""; st.to = new Set([S.bid]); }
    await loadMenu(); draw(); }; });
  await loadMenu(); draw();
  const go = $("[data-cgo]", el); go.onclick = () => withBtn(go, async () => {
    if (!st.src) throw new Error("กรุณาเลือกสาขาต้นทาง"); if (!st.to.size) throw new Error("กรุณาเลือกสาขาปลายทาง"); if (!st.pick.size) throw new Error("กรุณาเลือกเมนูอย่างน้อย 1 รายการ");
    const r = await api("POST", "/api/admin/pos/copy-menu", { from: st.src, to: [...st.to], ids: [...st.pick], mode: ($("[name=cmode]:checked", el) || {}).value, images: $("[data-cimg]", el).checked });
    md.close();
    openModal({ title: "คัดลอกเมนูเรียบร้อย", body: `<table class="tbl"><thead><tr><th>สาขา</th><th class="num">เพิ่มใหม่</th><th class="num">อัปเดต</th><th class="num">ข้าม (ชื่อซ้ำ)</th></tr></thead><tbody>${r.result.map(x => `<tr><td>${esc(x.name)}</td><td class="num">${x.added}</td><td class="num">${x.updated}</td><td class="num">${x.skipped}</td></tr>`).join("")}</tbody></table>
      ${r.result.some(x => !(all.find(b => b.id === x.branchId) || {}).posEnabled) ? `<div class="muted small" style="margin-top:8px">สาขาที่ยังไม่เปิด POS: เมนูถูกเก็บไว้แล้ว จะเห็นเมื่อเปิดใช้ POS ที่ Admin → จัดการสาขา</div>` : ""}`, foot: `<button class="btn primary" data-close>ตกลง</button>` });
    after();}).catch(() => {});
}
/* ---------- รายงานขาย ---------- */
BRANCH_PAGES.posreport = { title: () => "รายงานขาย POS", nav: "posreport", async render(c) {
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>รายงานขาย POS</h2><div class="muted small">ไม่นับบิลที่ยกเลิก · หักยอดคืนเงินแล้ว</div></div>${rangeBar()}</div><div data-rb><div class="muted">กำลังโหลด…</div></div>`;
  bindRange(c, () => BRANCH_PAGES.posreport.render(c));
  const r = await bapi("GET", "/pos/report?" + rq());
  $("[data-rb]", c).innerHTML = `<div class="kpis"><div class="card kpi"><div class="lbl"><i style="background:var(--income)"></i>ยอดขายสุทธิ</div><div class="val">${baht(r.net)}</div><div class="sub">ก่อนคืนเงิน ${baht(r.gross)}${r.refunds ? " · คืน " + baht(r.refunds) : ""}</div></div>
      <div class="card kpi"><div class="lbl"><i style="background:var(--primary)"></i>จำนวนบิล</div><div class="val">${r.bills.toLocaleString()}</div><div class="sub">เฉลี่ย ${baht(r.avgBill)} / บิล</div></div>
      <div class="card kpi"><div class="lbl"><i style="background:var(--bad)"></i>ยกเลิก</div><div class="val">${r.cancelled.bills}</div><div class="sub">${baht(r.cancelled.total)}</div></div></div>
    ${r.days.length > 1 ? `<div class="card"><div class="card-h"><h3>ยอดขายรายวัน</h3></div><div class="card-b"><div data-rch></div></div></div>` : ""}
    <div class="dash-grid even"><div class="card"><div class="card-h"><h3>เมนูขายดี</h3></div><div class="card-b"><table class="tbl"><thead><tr><th>เมนู</th><th class="num">จำนวน</th><th class="num">ยอดขาย</th></tr></thead><tbody>${r.menus.slice(0, 30).map(m => `<tr><td>${esc(m.name)}</td><td class="num">${m.qty}</td><td class="num">${fmt(m.total)}</td></tr>`).join("") || `<tr><td colspan="3" class="muted">ยังไม่มีข้อมูล</td></tr>`}</tbody></table></div></div>
      <div class="card"><div class="card-h"><h3>ตามช่องทางรับเงิน</h3></div><div class="card-b">${hbars(r.channels, "#257de0")}</div><div class="card-h"><h3>ตามช่วงเวลา</h3></div><div class="card-b">${hbars(r.hours.map(h => ({ name: String(h.hour).padStart(2, "0") + ":00", total: h.total })), "#f47230")}</div></div></div>`;
  const ch = $("[data-rch]", c); if (ch) barChart(ch, r.days.map(d => ({ ...d, key: d.date, income: d.total })), [{ k: "income", label: "ยอดขาย", color: "#257de0" }], d => thDate(d.key, true).replace(/\s\d+$/, ""), d => thDate(d.key));
} };
/* ---------- จอลูกค้า (ไม่ต้องล็อกอิน) ---------- */
const DISP_L = {
  th: { items: "รายการ", disc: "ส่วนลด", ready: "เสร็จแล้ว รับได้เลย", wait: "กำลังทำ", scan: "สแกนเพื่อชำระเงิน", total: "รวม", thanks: "ขอบคุณครับ", yourQ: "เลขคิวของคุณ", change: "เงินทอน", conn: "กำลังเชื่อมต่อ…" },
  en: { items: "items", disc: "Discount", ready: "Ready for pickup", wait: "Preparing", scan: "Scan to pay", total: "Total", thanks: "Thank you", yourQ: "Your queue number", change: "Change", conn: "Connecting…" },
  my: { ready: "✅ ပြီးပါပြီ ယူနိုင်ပါပြီ", wait: "⏳ ချက်နေသည်", scan: "ငွေပေးရန် စကင်ဖတ်ပါ", total: "စုစုပေါင်း", thanks: "ကျေးဇူးတင်ပါတယ်", yourQ: "သင့်တန်းစီနံပါတ်", change: "ပြန်အမ်းငွေ", conn: "ချိတ်ဆက်နေသည်…" },
  lo: { ready: "✅ ແລ້ວ ຮັບໄດ້ເລີຍ", wait: "⏳ ກຳລັງເຮັດ", scan: "ສະແກນເພື່ອຈ່າຍເງິນ", total: "ລວມ", thanks: "ຂອບໃຈ", yourQ: "ເລກຄິວຂອງທ່ານ", change: "ເງິນທອນ", conn: "ກຳລັງເຊື່ອມຕໍ່…" } };
// จอลูกค้า: ภาษาไทยอย่างเดียว เว้นแต่ลูกค้ากดเปลี่ยนภาษาเอง (กลับเป็นไทยเองหลังขายบิลถัดไป)
async function renderDisplay(key) {
  const app = $("#app"); document.title = "จอลูกค้า";
  let lang = "th", last = "", lastMode = "";
  const L = k => (DISP_L[lang] || DISP_L.th)[k];
  app.innerHTML = `<div class="disp" data-disp><div class="muted" style="margin:auto">${L("conn")}</div></div>`;
  const draw = d => {
    const s = d.state, q = d.queue;
    const board = `<div class="disp-board"><div class="db-col ready"><div class="db-h">${L("ready")}</div><div class="db-nums">${q.ready.map(n => `<span>${esc(n)}</span>`).join("") || `<em>—</em>`}</div></div>
      <div class="db-col wait"><div class="db-h">${L("wait")}</div><div class="db-nums">${q.waiting.map(n => `<span>${esc(n)}</span>`).join("") || `<em>—</em>`}</div></div></div>`;
    const head = `<div class="disp-head">${d.logo ? `<img src="${esc(d.logo)}">` : ""}<b>${esc(d.shop)}</b><div class="disp-lang">${[["th", "ไทย"], ["en", "EN"]].map(([k, l]) => `<button data-dl="${k}" class="${lang === k ? "on" : ""}">${l}</button>`).join("")}</div></div>`;
    // ใบเสร็จ: รายการ + แบบ/ขนาด + ท็อปปิ้ง + หมายเหตุ
    const slip = (items, amount, disc) => { items = items || []; const n = items.reduce((a, i) => a + Number(i.qty || 0), 0);
      return `<div class="dsl"><div class="dsl-shop">${esc(d.shop)}</div><div class="dsl-meta">${items.length ? `${n} ${L("items")}` : ""}</div><div class="dsl-cut"></div>
        <div class="dsl-list">${items.map(i => `<div class="dsl-it"><div class="dsl-r"><span class="dsl-q">${fmtQ(i.qty)}×</span><span class="dsl-n">${esc(i.name)}</span><span class="dsl-a">${fmt(i.price != null && (i.addons || []).length ? i.price * i.qty : i.total)}</span></div>
          ${i.type ? `<div class="dsl-s"><span>${esc(i.type)}</span></div>` : ""}${(i.addons || []).map(a => `<div class="dsl-s"><span>+ ${esc(a.name)}${a.qty > 1 ? " ×" + fmtQ(a.qty) : ""}</span><span>${a.price ? fmt(a.price * a.qty) : ""}</span></div>`).join("")}${i.note ? `<div class="dsl-s dsl-note"><span>“${esc(i.note)}”</span></div>` : ""}</div>`).join("")}</div>
        <div class="dsl-cut"></div>${disc ? `<div class="dsl-sum"><span>${L("disc")}</span><span>−${fmt(disc)}</span></div>` : ""}<div class="dsl-tot"><span>${L("total")}</span><b>฿${fmt(amount)}</b></div></div>`; };
    let main;
    if (s.mode === "pay") main = `<div class="disp-pay2">${(s.items || []).length ? slip(s.items, s.amount, s.discount) : ""}<div class="disp-pay"><div class="dp-t">${L("scan")}</div>${d.frame ? `<div class="dp-frame">${qrFramed(s.svg, d.frame)}</div>` : `<div class="dp-qr">${s.svg}</div>`}<div class="dp-amt">฿${fmt(s.amount)}</div></div></div>`;
    else if (s.mode === "cart") main = slip(s.items, s.amount, s.discount);
    else if (s.mode === "done") main = `<div class="disp-done"><div class="dd-ok">✓</div><div class="dd-t">${L("thanks")}</div><div class="dd-l">${L("yourQ")}</div><div class="dd-q">${esc(s.queueNo)}</div>${s.change != null ? `<div class="dd-c">${L("change")} <b>฿${fmt(s.change)}</b></div>` : ""}</div>`;
    else main = "";
    $("[data-disp]").innerHTML = head + (main ? `<div class="disp-body"><div class="disp-main">${main}</div>${board}</div>` : `<div class="disp-body idle">${board}</div>`);
    $$("[data-dl]").forEach(b => { b.onclick = () => { lang = b.dataset.dl; draw(d); }; });
  };
  const tick = async () => {
    if (location.hash.indexOf("#/display/") !== 0) { clearInterval(S.dispTimer); S.dispTimer = null; return; }
    let d; try { d = await api("GET", "/api/pos-display/" + encodeURIComponent(key), null, { noRedirect: true }); } catch (e) { $("[data-disp]").innerHTML = `<div class="disp-err">${esc(e.message)}</div>`; return; }
    if (lastMode === "done" && d.state.mode !== "done") lang = "th"; // ลูกค้าคนถัดไป → กลับเป็นภาษาไทย
    lastMode = d.state.mode;
    const sig = JSON.stringify([d.state, d.queue, d.shop, d.frame, lang]); if (sig === last) return; last = sig;
    draw(d);
  };
  clearInterval(S.dispTimer); await tick(); S.dispTimer = setInterval(tick, 1500);
}
/* ===================== หน้าลูกค้า: สั่งเองในร้าน / สั่งออนไลน์ / ลิงก์กลุ่ม (ไม่ต้องล็อกอิน) ===================== */
const PUB_L = {
  th: { all: "ทั้งหมด", soldout: "หมด", add: "ใส่ตะกร้า", qty: "จำนวน", type: "แบบ / ขนาด", addons: "เพิ่ม", note: "หมายเหตุถึงร้าน", notePh: "เช่น ไม่เผ็ด", cart: "ตะกร้า", items: "รายการ", checkout: "ชำระเงิน",
    yourName: "ชื่อของคุณ", yourPhone: "เบอร์โทร", tableName: "ชื่อ / เลขโต๊ะ (ไม่บังคับ)", toPay: "ไปหน้าจ่ายเงิน", total: "ยอดที่ต้องโอน", scan: "สแกน QR นี้ด้วยแอปธนาคาร", save: "บันทึกรูป QR ลงเครื่อง",
    saveHint: "หรือบันทึกรูป แล้วเปิดแอปธนาคาร → สแกน → เลือกรูปจากอัลบั้ม", paid: "ฉันโอนแล้ว", slip: "แนบสลิปการโอน (บังคับ)", slipChange: "เปลี่ยนรูปสลิป", needSlip: "กรุณาแนบสลิปการโอนเงินก่อนส่งออเดอร์", send: "ส่งออเดอร์", back: "กลับ", empty: "ยังไม่มีรายการ",
    stPending: "รอร้านยืนยันรับเงิน", stPaid: "กำลังทำอาหาร", stPrepared: "เสร็จแล้ว! รับที่เคาน์เตอร์ได้เลย", stRejected: "ร้านไม่รับออเดอร์", stCancelled: "ยกเลิกแล้ว", stRefunded: "คืนเงินบางส่วน",
    queue: "เลขคิวของคุณ", orderMore: "สั่งเพิ่ม", orderNote: "หมายเหตุถึงร้าน (ไม่บังคับ)", orderNotePh: "เช่น แยกน้ำซุป · ไม่ใส่ผัก · ขอช้อนส้อม", myOrders: "ออเดอร์ของฉัน", closed: "ร้านปิดรับออเดอร์ทางลิงก์นี้อยู่", noQr: "ร้านยังไม่ได้ตั้งค่า QR รับเงิน" },
  en: { all: "All", soldout: "Sold out", add: "Add to cart", qty: "Qty", type: "Type / Size", addons: "Extras", note: "Note to shop", notePh: "e.g. not spicy", cart: "Cart", items: "items", checkout: "Checkout",
    yourName: "Your name", yourPhone: "Phone", tableName: "Name / table (optional)", toPay: "Go to payment", total: "Amount to pay", scan: "Scan this QR with your banking app", save: "Save QR image",
    saveHint: "Or save the image, then open your banking app → Scan → choose from photos", paid: "I have paid", slip: "Attach transfer slip (required)", slipChange: "Change slip", needSlip: "Please attach the transfer slip before sending", send: "Send order", back: "Back", empty: "Cart is empty",
    stPending: "Waiting for the shop to confirm payment", stPaid: "Cooking now", stPrepared: "Ready! Please pick up at the counter", stRejected: "Order not accepted", stCancelled: "Cancelled", stRefunded: "Partly refunded",
    queue: "Your queue number", orderMore: "Order more", orderNote: "Note to the shop (optional)", orderNotePh: "e.g. soup separately · no vegetables · cutlery please", myOrders: "My orders", closed: "This shop is not taking orders on this link", noQr: "The shop has not set up QR payment" } };
const PU = { lang: "th" };
try { PU.lang = localStorage.getItem("pubLang") || "th"; } catch (e) {}
const PL = k => (PUB_L[PU.lang] || PUB_L.th)[k] || PUB_L.th[k] || k;
const pName = m => (PU.lang !== "th" && m.names && m.names[PU.lang]) || m.name;
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const pubLangBtn = () => `<button class="pub-lang" data-phelp>🙋 ${PU.lang === "th" ? "ช่วยเหลือ" : "Help"}</button><button class="pub-lang" data-plg>${PU.lang === "th" ? "EN" : "ไทย"}</button>`;
function pubHead(shop, sub) { return `<header class="pub-head" style="--brand:${esc(shop.color || "#1f6feb")}">${shop.logo ? `<img src="${esc(shop.logo)}" alt="">` : `<span class="ph-ini">${esc((shop.shop || "?").slice(0, 1))}</span>`}<div class="grow"><b>${esc(shop.shop)}</b><div class="small">${sub || ""}</div></div>${pubLangBtn()}</header>`; }
function pubBindLang(root, redraw) { const b = $("[data-plg]", root); if (b) b.onclick = () => { PU.lang = PU.lang === "th" ? "en" : "th"; try { localStorage.setItem("pubLang", PU.lang); } catch (e) {} redraw(); };
  const h = $("[data-phelp]", root); if (h) h.onclick = () => pubHelp(); }
// ขอความช่วยเหลือ: ให้ร้านโทรกลับ หรือ โทรหาร้านเอง
function pubHelp() {
  const ctx = S.pubHelp || {}, phone = ctx.phone || "081-521-6982", tel = phone.replace(/[^0-9+]/g, "");
  const md = openModal({ title: "ต้องการความช่วยเหลือ?", body: `<div class="help-opts"><button type="button" class="help-opt on" data-ho="call">📞<b>ให้ร้านโทรกลับ</b><span>กรอกเบอร์ไว้ พนักงานจะติดต่อกลับ</span></button><a class="help-opt" href="tel:${esc(tel)}">☎️<b>โทรหาร้านเอง</b><span>${esc(phone)}</span></a></div>
    <div data-hf><div class="grid g2" style="margin-top:12px"><label class="field"><span>ชื่อ</span><input class="input" data-hn value="${esc(lsGet("pubName", ""))}"></label><label class="field"><span>เบอร์ที่ให้ร้านโทรกลับ <em>*</em></span><input class="input" data-hp inputmode="tel" value="${esc(lsGet("pubPhone", ""))}"></label></div>
      <label class="field"><span>เรื่องที่ต้องการให้ช่วย (ไม่บังคับ)</span><textarea class="input" rows="2" data-hm placeholder="เช่น อยากเปลี่ยนเมนู / สแกนจ่ายไม่ได้ / สอบถามการจัดส่ง"></textarea></label></div>`,
    foot: `<button class="btn" data-close>ปิด</button><button class="btn primary" data-hs>📞 ขอให้ร้านโทรกลับ</button>` });
  const el = md.el, sb = $("[data-hs]", el);
  sb.onclick = () => withBtn(sb, async () => {
    const ph = $("[data-hp]", el).value.trim(), nm = $("[data-hn]", el).value.trim();
    if (ph.replace(/\D/g, "").length < 9) throw new Error("กรุณาใส่เบอร์โทรให้ถูกต้อง");
    await api("POST", "/api/pub/help", { key: ctx.key, code: ctx.code, page: ctx.page, name: nm, phone: ph, message: $("[data-hm]", el).value.trim() }, { noRedirect: true });
    lsSet("pubPhone", ph); if (nm) lsSet("pubName", nm); md.close();
    openModal({ title: "ส่งคำขอแล้วครับ 🙏", body: `<div class="pub-done"><div class="pd-ic">📞</div><div>พนักงานจะติดต่อกลับที่เบอร์ <b>${esc(ph)}</b> โดยเร็วที่สุดครับ</div><div class="small muted" style="margin-top:10px">หรือสะดวกโทรหาร้านได้ที่ <a href="tel:${esc(tel)}"><b>${esc(phone)}</b></a></div></div>`, foot: `<button class="btn primary" data-close>ตกลง</button>` });
  }).catch(() => {});
}
const pubGo = p => { history.pushState(null, "", p); render(); };
window.addEventListener("popstate", () => { if (/^\/(order|online|g)\//.test(location.pathname) || S._pubWas) render(); });
async function renderPub(kind, code) {
  S._pubWas = true; document.body.classList.add("pub-body"); const app = $("#app");
  app.innerHTML = `<div class="pub"><div class="boot"><div class="spinner"></div></div></div>`;
  clearInterval(S.pubTimer); S.pubTimer = null;
  try {
    if (kind === "g") { S.pubHelp = { code, page: "group" }; return await pubGroupPage(app, code); }
    const shop = await api("GET", "/api/pub/shop/" + code, null, { noRedirect: true });
    S.pubHelp = { key: code, page: kind === "online" ? "online" : "self", phone: shop.helpPhone };
    if (kind === "online") return pubOnlineStart(app, code, shop);
    return pubSelfPage(app, code, shop);
  } catch (e) { app.innerHTML = `<div class="pub"><div class="pub-err">${icon("x")}<div>${esc(e.message)}</div></div></div>`; }
}
/* ---- เมนู + ตะกร้า (ใช้ร่วมกัน) ---- */
function pubLineTotal(l) { return r2(l.price * l.qty + (l.addons || []).reduce((a, x) => a + x.price * x.qty, 0)); }
function pubMenu(root, shop, cart, onCart) {
  const st = { cat: "" };
  const cats = [...new Set(shop.menu.map(m => m.category || "อื่นๆ"))].sort((a, b) => { const o = shop.menuCats || [], ia = o.indexOf(a), ib = o.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
  const draw = () => {
    const list = shop.menu.filter(m => !st.cat || (m.category || "อื่นๆ") === st.cat);
    root.innerHTML = `<div class="pub-cats">${[["", PL("all")], ...cats.map(x => [x, x])].map(([k, l]) => `<button data-pc="${esc(k)}" class="${st.cat === k ? "on" : ""}">${esc(l)}</button>`).join("")}</div>
      <div class="pub-grid">${list.map(m => { const left = m.dailyLimit != null ? m.dailyLimit - m.soldToday : null, out = m.soldout || (left != null && left <= 0), inCart = cart.filter(l => l.menuId === m.id).reduce((a, l) => a + l.qty, 0);
        return `<button class="pub-item ${out ? "out" : ""}" data-pi="${m.id}" ${out ? "disabled" : ""}>${m.img ? `<span class="pi-img" style="background-image:url('${esc(m.img)}')"></span>` : `<span class="pi-img ph">${esc(m.name.slice(0, 2))}</span>`}
          <span class="pi-name">${esc(pName(m))}</span><span class="pi-price">฿${m.types.length ? fmt(Math.min(...m.types.map(t => t.price))).replace(/\.00$/, "") + "+" : fmt(m.price).replace(/\.00$/, "")}</span>${out ? `<span class="pi-out">${PL("soldout")}</span>` : ""}${inCart ? `<span class="pi-badge">${inCart}</span>` : ""}</button>`; }).join("") || `<div class="muted">—</div>`}</div>`;
    $$("[data-pc]", root).forEach(b => { b.onclick = () => { st.cat = b.dataset.pc; draw(); }; });
    $$("[data-pi]", root).forEach(b => { b.onclick = () => pubItemSheet(shop.menu.find(m => m.id === b.dataset.pi), line => { const same = cart.find(l => l.menuId === line.menuId && l.type === line.type && !l.addons.length && !line.addons.length && !l.note && !line.note); if (same) same.qty += line.qty; else cart.push(line); onCart(); draw(); }); });
  };
  draw(); return draw;
}
function pubItemSheet(m, add) {
  let qty = 1, type = m.types.length ? m.types[0].name : "", adds = {};
  const md = openModal({ title: esc(pName(m)), body: `${m.img ? `<div class="pis-img" style="background-image:url('${esc(m.img)}')"></div>` : ""}
    ${m.types.length ? `<div class="section-t">${PL("type")}</div><div class="pis-opts">${m.types.map((t, i) => `<button data-pt="${i}" class="${i === 0 ? "on" : ""}">${esc(t.name)} <b>฿${fmt(t.price).replace(/\.00$/, "")}</b></button>`).join("")}</div>` : ""}
    ${m.addons.length ? `<div class="section-t">${PL("addons")}</div><div class="pis-adds">${m.addons.map((a, i) => `<div class="pis-add"><span class="grow">${esc(a.name)} <span class="muted">+฿${fmt(a.price).replace(/\.00$/, "")}</span></span><button data-am="${i}">−</button><b data-av="${i}">0</b><button data-ap="${i}">+</button></div>`).join("")}</div>` : ""}
    <label class="field" style="margin-top:10px"><span>${PL("note")}</span><input class="input" data-pn placeholder="${PL("notePh")}"></label>
    <div class="pis-qty"><button data-qm>−</button><b data-qv>1</b><button data-qp>+</button></div>`,
    foot: `<button class="btn primary pis-ok" data-ok>${PL("add")} · <span data-tot></span></button>` });
  const el = md.el, unit = () => m.types.length ? m.types.find(t => t.name === type).price : m.price;
  const tot = () => { $("[data-tot]", el).textContent = "฿" + fmt(unit() * qty + m.addons.reduce((a, x, i) => a + x.price * (adds[i] || 0), 0)); $("[data-qv]", el).textContent = qty; m.addons.forEach((x, i) => { const v = $(`[data-av="${i}"]`, el); if (v) v.textContent = adds[i] || 0; }); };
  $$("[data-pt]", el).forEach(b => { b.onclick = () => { type = m.types[+b.dataset.pt].name; $$("[data-pt]", el).forEach(x => x.classList.toggle("on", x === b)); tot(); }; });
  $$("[data-ap]", el).forEach(b => { b.onclick = () => { adds[b.dataset.ap] = (adds[b.dataset.ap] || 0) + 1; tot(); }; });
  $$("[data-am]", el).forEach(b => { b.onclick = () => { adds[b.dataset.am] = Math.max(0, (adds[b.dataset.am] || 0) - 1); tot(); }; });
  $("[data-qp]", el).onclick = () => { qty = Math.min(99, qty + 1); tot(); }; $("[data-qm]", el).onclick = () => { qty = Math.max(1, qty - 1); tot(); };
  $("[data-ok]", el).onclick = () => { add({ menuId: m.id, name: pName(m), type, price: unit(), qty, addons: m.addons.map((a, i) => ({ name: a.name, price: a.price, qty: adds[i] || 0 })).filter(a => a.qty), note: $("[data-pn]", el).value.trim() }); md.close(); toast("✓ " + pName(m)); };
  tot();
}
function pubCartBar(cart, onOpen) {
  let bar = $(".pub-cartbar"); if (!bar) { bar = document.createElement("div"); bar.className = "pub-cartbar"; $("#app").appendChild(bar); }
  const n = cart.reduce((a, l) => a + l.qty, 0), t = cart.reduce((a, l) => a + pubLineTotal(l), 0);
  bar.hidden = !n; bar.innerHTML = `<button data-cb><span class="cb-n">${n}</span><span class="grow">${PL("cart")} · ${n} ${PL("items")}</span><b>฿${fmt(t)}</b><span>${PL("checkout")} →</span></button>`;
  $("[data-cb]", bar).onclick = onOpen;
}
const cartLinesHtml = cart => cart.map((l, i) => `<div class="pc-line"><div class="grow"><b>${esc(l.name)}</b>${l.type ? ` <span class="muted">(${esc(l.type)})</span>` : ""}${l.addons.map(a => ` <span class="chip plain">+${esc(a.name)}×${a.qty}</span>`).join("")}${l.note ? `<div class="small muted">📝 ${esc(l.note)}</div>` : ""}<div class="small">฿${fmt(pubLineTotal(l))}</div></div><div class="pc-q"><button data-lm="${i}">−</button><b>${l.qty}</b><button data-lp="${i}">+</button></div></div>`).join("");
// ขั้นจ่ายเงิน: ยอด + QR (มีเทมเพลตร้าน) + ปุ่มบันทึกรูป
function pubPayHtml(q, shop) { return `<div class="pub-pay"><div class="pp-t">${PL("total")}</div><div class="pp-amt">฿${fmt(q.total)}</div><div class="pp-qr">${qrFramed(q.svg, shop.frame)}</div><div class="pp-s">${PL("scan")}</div>
  <button type="button" class="btn" data-qsave>${icon("download")} ${PL("save")}</button><div class="small muted" style="margin-top:6px">${PL("saveHint")}</div></div>`; }
function pubBindSave(el, q, shop, label) { $("[data-qsave]", el).onclick = e => withBtn(e.currentTarget, async () => { const blob = await qrPng(q.svg, shop.frame, ["฿" + fmt(q.total), shop.shop + (label ? " · " + label : "")]); await saveBlob(blob, "QR-" + (shop.shop || "pay").replace(/\s+/g, "") + "-" + q.total + ".png"); }).catch(() => {}); }
/* ---- 1) สั่งเองในร้าน ---- */
function pubSelfPage(app, key, shop) {
  const draw = () => {
    if (!shop.selfOrder) { app.innerHTML = `<div class="pub">${pubHead(shop)}<div class="pub-err">${PL("closed")}</div></div>`; pubBindLang(app, draw); return; }
    const mine = lsGet("self:" + key, []).filter(x => x.d === shop.today);
    app.innerHTML = `<div class="pub">${pubHead(shop, PU.lang === "th" ? "สั่งอาหาร · สแกนจ่ายได้เลย" : "Order & pay by QR")}${mine.length ? `<button class="pub-mine" data-mine>🧾 ${PL("myOrders")} (${mine.length})</button>` : ""}<div data-menu></div></div>`;
    pubBindLang(app, draw);
    const cart = S.pubCart = S.pubCart || [];
    const upd = () => pubCartBar(cart, () => pubSelfCheckout(key, shop, cart, () => { upd(); redrawMenu(); }));
    const redrawMenu = pubMenu($("[data-menu]", app), shop, cart, upd); upd();
    const mb = $("[data-mine]", app); if (mb) mb.onclick = () => pubSelfStatus(app, key, shop);
  };
  draw();
}
function pubSelfCheckout(key, shop, cart, after) {
  let q = null, slip = null;
  const md = openModal({ title: PL("cart"), size: "lg", body: `<div data-cl></div><label class="field" style="margin-top:10px"><span>${PL("tableName")}</span><input class="input" data-nm value="${esc(lsGet("pubName", ""))}"></label>
    <label class="field"><span>${PL("orderNote")}</span><textarea class="input" rows="2" data-on placeholder="${PL("orderNotePh")}"></textarea></label><div data-pay></div>`,
    foot: `<button class="btn" data-close>${PL("back")}</button><button class="btn primary" data-go>${PL("toPay")}</button>` });
  const el = md.el, lines = () => { $("[data-cl]", el).innerHTML = cartLinesHtml(cart) || `<div class="muted">${PL("empty")}</div>`;
    $$("[data-lp]", el).forEach(b => { b.onclick = () => { cart[b.dataset.lp].qty++; q = null; lines(); after(); }; });
    $$("[data-lm]", el).forEach(b => { b.onclick = () => { const l = cart[b.dataset.lm]; if (--l.qty < 1) cart.splice(b.dataset.lm, 1); q = null; lines(); after(); if (!cart.length) md.close(); }; });
    $("[data-pay]", el).innerHTML = ""; const go = $("[data-go]", el); go.textContent = PL("toPay"); go.dataset.step = "1"; };
  lines();
  const go = $("[data-go]", el); go.onclick = () => withBtn(go, async () => {
    if (go.dataset.step === "1") {
      if (!shop.qrReady) throw new Error(PL("noQr"));
      q = await api("POST", "/api/pub/shop/" + key + "/quote", { items: cart.map(l => ({ menuId: l.menuId, type: l.type, qty: l.qty, addons: l.addons, note: l.note })) }, { noRedirect: true });
      slip = null;
      $("[data-pay]", el).innerHTML = pubPayHtml(q, shop) + `<div class="pub-slip"><label class="btn primary" data-sllab>${icon("upload")} <span data-slt>${PL("slip")}</span><input type="file" accept="image/*" data-slip hidden></label><div data-slv></div></div>`;
      pubBindSave(el, q, shop);
      $("[data-slip]", el).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { slip = await resizeToDataUrl(f, 1400, .8); $("[data-slv]", el).innerHTML = `<img src="${slip}" class="pay-slip">`; $("[data-slt]", el).textContent = PL("slipChange"); $("[data-sllab]", el).classList.remove("primary"); } catch (er) { toast(er.message, "bad"); } };
      go.dataset.step = "2"; setTimeout(() => { go.innerHTML = "✓ " + PL("send"); go.dataset.t = go.innerHTML; $("[data-pay]", el).scrollIntoView({ behavior: "smooth" }); }, 0); return;
    }
    if (!slip) { const sl = $(".pub-slip", el); if (sl) { sl.scrollIntoView({ behavior: "smooth", block: "center" }); sl.classList.remove("shake"); void sl.offsetWidth; sl.classList.add("shake"); } throw new Error(PL("needSlip")); }
    const nm = $("[data-nm]", el).value.trim(); lsSet("pubName", nm);
    const r = await api("POST", "/api/pub/shop/" + key + "/order", { items: cart.map(l => ({ menuId: l.menuId, type: l.type, qty: l.qty, addons: l.addons, note: l.note })), total: q.total, name: nm, note: $("[data-on]", el).value.trim(), slip }, { noRedirect: true });
    const mine = lsGet("self:" + key, []).filter(x => x.d === shop.today); mine.unshift({ t: r.token, d: shop.today }); lsSet("self:" + key, mine.slice(0, 20));
    cart.length = 0; md.close(); after(); pubSelfStatus($("#app"), key, shop);
  }).catch(() => {});
}
function pubSelfStatus(app, key, shop) {
  const bar = $(".pub-cartbar"); if (bar) bar.hidden = true;
  const ST = { pending: ["stPending", "info"], paid: ["stPaid", "warn"], prepared: ["stPrepared", "good"], rejected: ["stRejected", "bad"], cancelled: ["stCancelled", "bad"], refunded: ["stRefunded", "violet"] };
  const draw = async () => {
    const toks = lsGet("self:" + key, []).filter(x => x.d === shop.today).map(x => x.t);
    let r; try { r = await api("GET", "/api/pub/shop/" + key + "/my?t=" + toks.join(","), null, { noRedirect: true }); } catch (e) { return; }
    if (!document.body.contains(app) || !/^\/order\//.test(location.pathname)) { clearInterval(S.pubTimer); return; }
    app.innerHTML = `<div class="pub">${pubHead(shop, PL("myOrders"))}<div class="pub-status">${r.orders.map(o => `<div class="ps-card ${o.status}"><div class="ps-l">${PL("queue")}</div><div class="ps-q">${esc(o.queueNo)}</div>
        <div class="ps-st chip ${ST[o.status][1]}">${PL(ST[o.status][0])}</div>${o.reason ? `<div class="small neg">${esc(o.reason)}</div>` : ""}
        <div class="ps-items">${o.items.map(i => `${i.qty}× ${esc(i.name)}${i.type ? " (" + esc(i.type) + ")" : ""}`).join("<br>")}</div><div class="ps-tot">฿${fmt(o.total)}</div></div>`).join("") || `<div class="muted">—</div>`}
      ${r.orders.some(o => o.status === "prepared") ? `<div class="pub-thanks"><div class="pt-ic">🙏</div><div class="pt-h">ขอบคุณที่ใช้บริการ ${esc(shop.shop)} ครับ</div><div class="pt-s">ทานให้อร่อยนะครับ</div></div><div data-rev></div>` : ""}
      <button class="btn primary big" data-more>${PL("orderMore")}</button></div></div>`;
    pubBindLang(app, draw);
    const lp = r.orders.find(o => o.status === "prepared"), rvb = $("[data-rev]", app); if (lp && rvb) pubReviewBox(rvb, "o:" + lp.token, "/api/pub/shop/" + key + "/review", { token: lp.token });
    $("[data-more]", app).onclick = () => { clearInterval(S.pubTimer); pubSelfPage(app, key, shop); };
  };
  const busy = () => $(".modal-bg") || $(".pr-stars .on") || (document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-rev]"));
  clearInterval(S.pubTimer); draw(); S.pubTimer = setInterval(() => { if (!busy()) draw(); }, 6000);
}
/* ---- 2) เริ่มสั่งออนไลน์ / เปิดกลุ่ม ---- */
function pubOnlineStart(app, key, shop) {
  const pin = { lat: null, lng: null };
  const draw = () => {
    if (!shop.onlineOrder) { app.innerHTML = `<div class="pub">${pubHead(shop)}<div class="pub-err">${PL("closed")}</div></div>`; pubBindLang(app, draw); return; }
    const maxD = new Date(Date.parse(shop.today + "T00:00:00Z") + shop.maxDays * 86400000).toISOString().slice(0, 10);
    const f0 = shop.allowPickup ? "pickup" : "delivery";
    app.innerHTML = `<div class="pub">${pubHead(shop, "สั่งออนไลน์ / สั่งกลุ่ม")}
      <div class="pub-card"><h2>เปิดลิงก์สั่งอาหาร</h2><div class="muted">กรอกข้อมูลผู้รับ แล้วระบบจะสร้างลิงก์ให้ <b>ส่งต่อให้เพื่อนในกลุ่มได้</b> — แต่ละคนเลือกเมนูและสแกนจ่ายเฉพาะของตัวเอง</div>${shop.note ? `<div class="info-box" style="margin-top:10px">${esc(shop.note)}</div>` : ""}
        <div class="grid g2" style="margin-top:14px"><label class="field"><span>ชื่อผู้สั่ง <em>*</em></span><input class="input" data-hn value="${esc(lsGet("pubName", ""))}"></label><label class="field"><span>เบอร์โทรติดต่อ <em>*</em></span><input class="input" data-hp inputmode="tel" value="${esc(lsGet("pubPhone", ""))}"></label></div>
        <div class="section-t">รับอาหารแบบ</div><div class="pub-ful">${shop.allowPickup ? `<button type="button" data-fu="pickup" class="${f0 === "pickup" ? "on" : ""}">🏪<b>มารับเองที่ร้าน</b></button>` : ""}${shop.allowDelivery ? `<button type="button" data-fu="delivery" class="${f0 === "delivery" ? "on" : ""}">🛵<b>ให้ร้านจัดส่ง</b></button>` : ""}</div>
        <div class="section-t">ต้องการเมื่อไหร่</div><div class="pub-ful"><button type="button" data-wh="now" class="on">⚡<b>สั่งตอนนี้</b><span class="small muted">ทำให้เร็วที่สุด</span></button>${shop.maxDays > 0 ? `<button type="button" data-wh="later">📅<b>สั่งล่วงหน้า</b><span class="small muted">เลือกวันในปฏิทิน</span></button>` : ""}</div>
        <div data-later hidden><div data-cal></div><label class="field" style="margin-top:8px"><span>เวลาที่ต้องการ (ไม่บังคับ)</span><input class="input" type="time" data-tm></label></div>
        <div data-dlv ${f0 === "delivery" ? "" : "hidden"}><label class="field"><span>ที่อยู่ / จุดสังเกต</span><textarea class="input" rows="2" data-ad placeholder="เช่น ตึก A ชั้น 3 ห้องบัญชี"></textarea></label>
          <div class="pin-box" data-pinbox><div class="pin-h"><span class="pin-ic">📍</span><div class="grow"><b>สำคัญมาก! ปักหมุดจุดส่งอาหาร</b><div class="small">กด <b>“ใช้ตำแหน่งปัจจุบัน”</b> หรือแตะบนแผนที่ให้หมุดอยู่ตรงจุดรับของจริง ทุกครั้งที่สั่ง — ถ้าหมุดผิด แมสจะไปส่งผิดที่</div></div></div>
            <div data-map></div><div class="pin-st" data-pinst>⚠️ ยังไม่ได้ปักหมุด</div></div>
          <div class="pub-recv">📦 คุณคือ <b>ผู้รับอาหาร</b> ของลิงก์นี้ — อาหารของเพื่อนทุกคนที่สั่งผ่านลิงก์จะถูกส่งรวมมาที่ชื่อ เบอร์โทร และพิกัดนี้</div>
          <div class="pub-terms"><b>เงื่อนไขค่าจัดส่ง</b><div>${esc(shop.terms)}</div><label class="check"><input type="checkbox" data-acc> ฉันรับทราบและยอมรับเงื่อนไขนี้</label></div></div>
        <button class="btn primary big" data-start style="margin-top:14px;width:100%">สร้างลิงก์ แล้วเริ่มสั่ง →</button></div></div>`;
    pubBindLang(app, draw);
    let ful = f0, mapOn = false, when = "now", date = "";
    const tmr = new Date(Date.parse(shop.today + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
    $$("[data-wh]", app).forEach(b => { b.onclick = () => { when = b.dataset.wh; $$("[data-wh]", app).forEach(x => x.classList.toggle("on", x === b)); $("[data-later]", app).hidden = when !== "later";
      if (when === "later") pubCalendar($("[data-cal]", app), tmr, maxD, date, d => { date = d; }); }; });
    const showDlv = () => { $("[data-dlv]", app).hidden = ful !== "delivery"; if (ful === "delivery" && !mapOn) { mapOn = true; mapPicker($("[data-map]", app), pin, shop.center, () => { const bx = $("[data-pinbox]", app); if (!bx) return; bx.classList.toggle("ok", pin.lat != null); $("[data-pinst]", app).innerHTML = pin.lat != null ? `✅ ปักหมุดแล้ว — ซูมดูให้แน่ใจว่าหมุดอยู่ตรงจุดรับของ · <a href="${mapsLink(pin.lat, pin.lng)}" target="_blank">ดูใน Google Maps</a>` : "⚠️ ยังไม่ได้ปักหมุด"; }); } };
    $$("[data-fu]", app).forEach(b => { b.onclick = () => { ful = b.dataset.fu; $$("[data-fu]", app).forEach(x => x.classList.toggle("on", x === b)); showDlv(); }; }); showDlv();
    const go = $("[data-start]", app); go.onclick = () => withBtn(go, async () => {
      if (when === "later" && !date) throw new Error("กรุณาเลือกวันที่ในปฏิทิน");
      const body = { hostName: $("[data-hn]", app).value.trim(), hostPhone: $("[data-hp]", app).value.trim(), fulfil: ful, when, date: when === "now" ? shop.today : date, time: when === "now" ? "" : $("[data-tm]", app).value, address: $("[data-ad]", app).value.trim(), lat: pin.lat, lng: pin.lng, acceptTerms: $("[data-acc]", app).checked };
      if (ful === "delivery" && pin.lat == null) { const bx = $("[data-pinbox]", app); if (bx) { bx.scrollIntoView({ behavior: "smooth", block: "center" }); bx.classList.add("shake"); setTimeout(() => bx.classList.remove("shake"), 700); } throw new Error("กรุณาปักหมุดจุดส่งบนแผนที่ก่อน (กด ใช้ตำแหน่งปัจจุบัน)"); }
      if (ful === "delivery" && !await confirmBox(`<b>📍 ยืนยันจุดส่งอาหาร</b><br>แมสจะไปส่งตามหมุดนี้ — <a href="${mapsLink(pin.lat, pin.lng)}" target="_blank">เปิดดูหมุดใน Google Maps</a><br><span class="small muted">${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}${$("[data-ad]", app).value.trim() ? " · " + esc($("[data-ad]", app).value.trim()) : ""}</span>`, { okText: "หมุดถูกต้อง สร้างลิงก์" })) return;
      if (ful === "delivery" && !body.acceptTerms) throw new Error("กรุณาติ๊กยอมรับเงื่อนไขค่าจัดส่ง");
      lsSet("pubName", body.hostName); lsSet("pubPhone", body.hostPhone);
      const r = await api("POST", "/api/pub/shop/" + key + "/group", body, { noRedirect: true });
      const hosts = lsGet("gHost", []); hosts.unshift(r.code); lsSet("gHost", hosts.slice(0, 20)); if (r.hostToken) lsSet("gh:" + r.code, r.hostToken);
      pubGo("/g/" + r.code + "?new=1");
    }).catch(() => {});
  };
  draw();
}
// ปฏิทินเลือกวัน (แสดงเป็นตารางเดือน) — min/max เป็น YYYY-MM-DD
function pubCalendar(el, min, max, sel, onPick) {
  const TM = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
  let cur = (sel || min).slice(0, 7);
  const draw = () => {
    const [y, m] = cur.split("-").map(Number), first = new Date(Date.UTC(y, m - 1, 1)), days = new Date(Date.UTC(y, m, 0)).getUTCDate(), pad = first.getUTCDay();
    const ym = (yy, mm) => yy + "-" + String(mm).padStart(2, "0"), prev = m === 1 ? ym(y - 1, 12) : ym(y, m - 1), next = m === 12 ? ym(y + 1, 1) : ym(y, m + 1);
    let cells = ""; for (let i = 0; i < pad; i++) cells += "<span></span>";
    for (let d = 1; d <= days; d++) { const ds = cur + "-" + String(d).padStart(2, "0"), ok = ds >= min && ds <= max; cells += `<button type="button" data-cd="${ds}" ${ok ? "" : "disabled"} class="${ds === sel ? "on" : ""}">${d}</button>`; }
    el.innerHTML = `<div class="pcal"><div class="pcal-h"><button type="button" data-cm="${prev}" ${prev < min.slice(0, 7) ? "disabled" : ""}>‹</button><b>${TM[m - 1]} ${y + 543}</b><button type="button" data-cm="${next}" ${next > max.slice(0, 7) ? "disabled" : ""}>›</button></div>
      <div class="pcal-w">${["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map(x => `<span>${x}</span>`).join("")}</div><div class="pcal-g">${cells}</div>${sel ? `<div class="pcal-sel">เลือกแล้ว: <b>${thDate(sel)}</b></div>` : `<div class="pcal-sel muted">แตะวันที่ต้องการ</div>`}</div>`;
    $$("[data-cm]", el).forEach(b => { b.onclick = () => { cur = b.dataset.cm; draw(); }; });
    $$("[data-cd]", el).forEach(b => { b.onclick = () => { sel = b.dataset.cd; onPick(sel); draw(); }; });
  };
  draw();
}
/* ---- 3) หน้าลิงก์กลุ่ม ---- */
async function pubGroupPage(app, code) {
  let data = null, view = "main";
  const hTok = lsGet("gh:" + code, ""); 
  const load = async () => { const toks = lsGet("g:" + code, []); data = await api("GET", "/api/pub/g/" + code + "?t=" + toks.join(",") + (hTok ? "&h=" + hTok : ""), null, { noRedirect: true }); };
  await load(); S.pubHelp.phone = data.shop.helpPhone;
  const isNew = /new=1/.test(location.search);
  const draw = () => {
    const g = data.group, shop = data.shop, open = g.status === "open", ship = g.fulfil === "delivery";
    const url = location.origin + "/g/" + code, title = g.title || ("สั่งกลุ่มกับ " + g.hostName);
    const steps = [["open", "เปิดรับสั่ง"]].concat(g.kind === "customer" ? [["submitted", "ส่งให้ร้านแล้ว"]] : []).concat([["accepted", "ร้านรับออเดอร์ · กำลังจัดทำ"], ["shipping", ship ? "กำลังจัดส่ง" : "พร้อมให้มารับ"], ["done", ship ? "ได้รับของแล้ว" : "รับของแล้ว"]]);
    const si = steps.findIndex(s => s[0] === g.status);
    const mineCnt = data.orders.filter(o => o.mine).length;
    app.innerHTML = `<div class="pub">${pubHead(shop, esc(title))}
      ${isNew && open ? `<div class="info-box ok pub-pad">สร้างลิงก์แล้ว! ส่งลิงก์นี้ให้เพื่อนในกลุ่มได้เลย แล้วกด “สั่งของฉัน”</div>` : ""}
      ${g.status === "cancelled" ? `<div class="pub-banner bad">ลิงก์นี้ถูกยกเลิก${g.cancelReason ? ": " + esc(g.cancelReason) : ""}</div>` : `<div class="pub-steps">${steps.map((s, i) => `<div class="${i < si ? "done" : i === si ? "cur" : ""}"><i>${i < si || g.status === "done" ? "✓" : i + 1}</i><span>${s[1]}</span></div>`).join("")}</div>`}
      ${g.status === "done" ? `<div class="pub-thanks"><div class="pt-ic">🙏</div><div class="pt-h">ขอบคุณที่ใช้บริการ ${esc(shop.shop)} ครับ</div><div class="pt-s">ขอให้อร่อยกับทุกเมนูนะครับ แล้วแวะมาอุดหนุนกันใหม่ได้ทุกเมื่อครับ</div>${g.doneBy ? `<div class="small muted">ปิดงานโดย ${esc(g.doneBy)}</div>` : ""}</div><div data-rev></div>` : ""}
      ${g.kind === "customer" && open ? (g.isHost ? `<div class="pub-card pub-host"><div class="ph-h">👑 คุณคือผู้เปิดกลุ่ม</div><div class="small">แชร์ลิงก์ให้เพื่อนสั่ง เมื่อทุกคนสั่งและแนบสลิปครบแล้ว กดปุ่มด้านล่างเพื่อส่งออเดอร์ทั้งหมดให้ร้านเริ่มจัดทำ (ร้านจะยังไม่เห็นออเดอร์จนกว่าจะกดส่ง)</div>${(data.drafts || []).length ? `<div class="gst-warn">⏳ ยังมีคนกำลังสั่ง: ${data.drafts.map(d => esc(d.name)).join(", ")} — รอให้สั่งเสร็จก่อนค่อยกดส่ง</div>` : ""}<button class="btn primary big ph-submit" data-submit><span>✅ พร้อมส่งออเดอร์ให้ร้านจัดทำ</span><small>${data.sum.count} ออเดอร์ · รวม ฿${fmt(data.sum.total)}</small></button></div>`
        : `<div class="info-box pub-pad">ร้านจะเริ่มทำอาหารเมื่อผู้เปิดกลุ่ม (${esc(g.hostName)}) กด “ส่งออเดอร์ให้ร้าน” — รีบสั่งก่อนเขาส่งนะครับ</div>`) : ""}
      ${g.status === "submitted" ? `<div class="pub-banner info">📨 ผู้เปิดกลุ่มส่งออเดอร์ให้ร้านแล้ว · ปิดรับสั่ง · รอร้านตรวจสลิปและรับออเดอร์${g.isHost ? `<div style="margin-top:8px"><button class="btn sm" data-reopen>เปิดรับสั่งต่อ (ยังแก้ได้จนกว่าร้านรับ)</button></div>` : ""}</div>` : ""}
      <div class="pub-card g-infocard"><div class="g-info"><div><span>รับอาหาร</span><b>${ship ? "🛵 ร้านจัดส่ง" : "🏪 มารับเองที่ร้าน"}</b></div><div><span>วันที่</span><b>${gWhen(g)}</b></div>${g.hostName ? `<div><span>${g.kind === "shop" ? "ผู้ติดต่อ" : "ผู้เปิดกลุ่ม"}</span><b>${esc(g.hostName)}</b></div>` : ""}${g.address ? `<div><span>ที่อยู่</span><b>${esc(g.address)}</b></div>` : ""}${g.note ? `<div><span>หมายเหตุ</span><b>${esc(g.note)}</b></div>` : ""}</div>
        ${ship ? `<div class="pub-recv">📦 <b>ผู้รับอาหาร:</b> อาหารของทุกคนในลิงก์นี้จะถูกจัดส่งไปที่ <b>${esc(g.hostName || "ผู้เปิดลิงก์")}</b>${g.hostPhoneMasked ? " (" + esc(g.hostPhoneMasked) + ")" : ""} ตามพิกัด/ที่อยู่ที่ผู้เปิดลิงก์ระบุไว้</div>` : ""}
        ${ship ? `<div class="pub-terms small"><b>ค่าจัดส่ง:</b> ${esc(shop.terms)}</div>` : ""}
        ${g.trackingUrl && g.status !== "open" ? `<a class="btn primary big" style="width:100%;margin-top:10px" href="${esc(g.trackingUrl)}" target="_blank" rel="noopener">📍 ติดตามการจัดส่ง</a>` : ""}
        ${g.status === "shipping" ? `<button class="btn good big" style="width:100%;margin-top:10px" data-recv>✅ ${ship ? "ได้รับของแล้ว" : "รับของแล้ว"}</button>` : ""}
        ${open ? `<div class="pub-share"><button class="btn" data-shr>${icon("link")} แชร์ลิงก์ให้เพื่อน</button><a class="btn" href="${esc(lineShare(url, "มาสั่งอาหารด้วยกัน " + shop.shop + " (" + thDate(g.date) + ") แต่ละคนจ่ายของตัวเองนะ"))}" target="_blank">ส่งเข้า LINE</a></div>` : ""}</div>
      <div class="pub-card g-statcard"><div class="row"><h3 class="grow" style="margin:0">สถานะคนในกลุ่ม</h3><b>฿${fmt(data.sum.total)}</b></div>
        <div class="gst-sum">✅ สั่งเรียบร้อย <b>${new Set(data.orders.filter(o => o.status !== "rejected").map(o => o.name)).size}</b> คน${(data.drafts || []).length ? ` · ⏳ กำลังสั่ง <b>${data.drafts.length}</b> คน` : ""}${data.orders.some(o => o.status === "rejected") ? ` · ❌ ร้านไม่รับ ${data.orders.filter(o => o.status === "rejected").length}` : ""}</div>
        ${(data.drafts || []).map(d => `<div class="pg-ord drafting"><div class="row"><b class="grow">⏳ ${esc(d.name)}</b><span class="chip warn">${d.stage === "paying" ? "กำลังชำระเงิน" : "กำลังสั่ง"}</span></div><div class="small muted">${d.count ? `เลือกแล้ว ${d.count} รายการ · ฿${fmt(d.total)} · ` : "กำลังเลือกเมนู · "}ยังไม่ได้แนบสลิป</div></div>`).join("")}
        ${data.orders.map(o => `<div class="pg-ord ${o.mine ? "mine" : ""} ${o.status}"><div class="row"><b class="grow">${esc(o.name)}${o.mine ? ` <span class="chip info">ของฉัน</span>` : ""}</b><span>฿${fmt(o.total)}</span></div><div class="small">${o.items.map(i => `${i.qty}× ${esc(i.name)}${i.type ? " (" + esc(i.type) + ")" : ""}`).join(" · ")}</div>
          <div class="small ${o.status === "rejected" ? "neg" : "pos"}">${o.status === "pending" ? "✅ สั่งเรียบร้อย · แนบสลิปแล้ว" + (g.status === "open" ? "" : " · รอร้านตรวจ") : o.status === "rejected" ? "❌ ร้านไม่รับ: " + esc(o.reason) : ["paid", "prepared", "refunded"].includes(o.status) ? "✅ ร้านยืนยันแล้ว" : esc(o.status)}</div>${o.note ? `<div class="small muted">📝 ${esc(o.note)}</div>` : ""}</div>`).join("") || ((data.drafts || []).length ? "" : `<div class="muted" style="padding:8px 0">ยังไม่มีใครสั่ง — กด “สั่งของฉัน” ได้เลย</div>`)}</div>
      ${open ? `<div class="pub-bottom"><button class="btn primary big" data-order>🛒 ${mineCnt ? "สั่งเพิ่ม (ของฉัน)" : "สั่งของฉัน"}</button></div>` : ""}</div>`;
    pubBindLang(app, draw);
    const sh = $("[data-shr]", app); if (sh) sh.onclick = () => shareLink(url, "มาสั่งอาหารด้วยกัน " + shop.shop);
    const rv = $("[data-recv]", app); if (rv) rv.onclick = async () => { if (!await confirmBox("ยืนยันว่าได้รับของครบแล้ว? (ลิงก์จะปิดงาน)", { okText: "ได้รับแล้ว" })) return;
      try { await api("POST", "/api/pub/g/" + code + "/received", { name: lsGet("pubName", "") }, { noRedirect: true }); await load(); draw(); toast("ขอบคุณครับ 🙏"); } catch (e) { toast(e.message, "bad"); } };
    const ob = $("[data-order]", app); if (ob) ob.onclick = async () => {
      const nm = await askName(); if (!nm) return;
      let cid = lsGet("pubCid", ""); if (!cid) { cid = Math.random().toString(36).slice(2) + Date.now().toString(36); lsSet("pubCid", cid); }
      S.gDraft = { code, cid, stage: "menu" }; gHb("menu"); clearInterval(S.gHbTimer); S.gHbTimer = setInterval(() => { if (view === "menu" && /^\/g\//.test(location.pathname)) gHb(); else clearInterval(S.gHbTimer); }, 20000);
      view = "menu"; drawMenu(); };
    const sb = $("[data-submit]", app); if (sb) sb.onclick = async () => { if (!data.sum.count) return toast("ยังไม่มีใครสั่ง — สั่งอย่างน้อย 1 รายการก่อน", "bad");
      await load(); draw();
      if (!await confirmBox(`${(data.drafts || []).length ? `<div class="gst-warn" style="margin-bottom:8px">⚠️ ยังมีคนกำลังสั่งอยู่: <b>${data.drafts.map(d => esc(d.name)).join(", ")}</b><br>ถ้าส่งตอนนี้ คนเหล่านี้จะสั่งไม่ได้</div>` : ""}ส่งออเดอร์ทั้งหมด ${data.sum.count} ออเดอร์ รวม ฿${fmt(data.sum.total)} ให้ร้านจัดทำ?<br><span class="small muted">หลังส่ง เพื่อนจะสั่งเพิ่มไม่ได้ (กดเปิดรับสั่งต่อได้ จนกว่าร้านจะรับออเดอร์)</span>`, { okText: "ส่งให้ร้าน" })) return;
      try { await api("POST", "/api/pub/g/" + code + "/submit", { h: hTok }, { noRedirect: true }); await load(); draw(); toast("ส่งออเดอร์ให้ร้านแล้วครับ 🙏"); } catch (e) { toast(e.message, "bad"); } };
    const rb = $("[data-reopen]", app); if (rb) rb.onclick = async () => { try { await api("POST", "/api/pub/g/" + code + "/reopen", { h: hTok }, { noRedirect: true }); await load(); draw(); toast("เปิดรับสั่งต่อแล้ว"); } catch (e) { toast(e.message, "bad"); } };
    const rv2 = $("[data-rev]", app); if (rv2) pubReviewBox(rv2, "g:" + code, "/api/pub/g/" + code + "/review", {});
  };
  const drawMenu = () => {
    const shop = data.shop, cart = S.gCart = S.gCart || [];
    app.innerHTML = `<div class="pub">${pubHead(shop, "เลือกเมนูของคุณ")}<button class="pub-mine" data-bk>← กลับหน้ากลุ่ม</button><div data-menu></div></div>`;
    pubBindLang(app, drawMenu);
    const hbD = debounce(() => gHb(), 800);
    const upd = () => { hbD(); pubCartBar(cart, () => pubGroupCheckout(code, data, cart, () => { upd(); redraw(); }, async () => { view = "main"; const b = $(".pub-cartbar"); if (b) b.hidden = true; gHb(null, true); clearInterval(S.gHbTimer); await load(); draw(); })); };
    const redraw = pubMenu($("[data-menu]", app), shop, cart, upd); upd();
    $("[data-bk]", app).onclick = () => { view = "main"; const b = $(".pub-cartbar"); if (b) b.hidden = true; if (!(S.gCart || []).length) gHb(null, true); draw(); };
  };
  draw();
  clearInterval(S.pubTimer);
  S.pubTimer = setInterval(async () => { if (!/^\/g\//.test(location.pathname)) { clearInterval(S.pubTimer); return; } if (view !== "main" || $(".modal-bg")) return; const old = JSON.stringify(data); try { await load(); } catch (e) { return; } if (JSON.stringify(data) !== old) draw(); }, 8000);
}
// กล่องรีวิว (ไม่บังคับ) — ให้ดาว + ความเห็น, จำในเครื่องว่ารีวิวแล้ว
function pubReviewBox(el, lsKey, url, extra) {
  const done = lsGet("rev", {});
  if (done[lsKey]) { el.innerHTML = `<div class="pub-card pub-rev"><div class="pr-done">⭐ ขอบคุณสำหรับรีวิวครับ</div></div>`; return; }
  let rating = 0;
  el.innerHTML = `<div class="pub-card pub-rev"><div class="pr-h">ให้คะแนนร้านหน่อยนะครับ <span class="muted small">(ไม่บังคับ)</span></div>
    <div class="pr-stars">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-st="${i}">★</button>`).join("")}</div><div class="pr-lbl muted small" data-sl>แตะดาวเพื่อให้คะแนน</div>
    <textarea class="input" rows="2" data-rc placeholder="ชอบเมนูไหน หรืออยากให้ร้านปรับอะไร บอกได้เลยครับ"></textarea>
    <div class="row" style="margin-top:8px"><input class="input grow" data-rn placeholder="ชื่อ (ไม่บังคับ)" value="${esc(lsGet("pubName", ""))}"><button class="btn primary" data-rs disabled>ส่งรีวิว</button></div></div>`;
  const LBL = ["", "ต้องปรับปรุง", "พอใช้", "ดี", "ดีมาก", "ประทับใจมาก!"];
  $$("[data-st]", el).forEach(b => { b.onclick = () => { rating = +b.dataset.st; $$("[data-st]", el).forEach(x => x.classList.toggle("on", +x.dataset.st <= rating)); $("[data-sl]", el).textContent = LBL[rating]; $("[data-rs]", el).disabled = false; }; });
  const sb = $("[data-rs]", el); sb.onclick = () => withBtn(sb, async () => {
    await api("POST", url, { ...extra, rating, comment: $("[data-rc]", el).value.trim(), name: $("[data-rn]", el).value.trim() }, { noRedirect: true });
    const d = lsGet("rev", {}); d[lsKey] = 1; lsSet("rev", d); toast("ขอบคุณสำหรับรีวิวครับ 🙏"); pubReviewBox(el, lsKey, url, extra); }).catch(() => {});
}
const gWhen = g => g.asap ? `⚡ สั่งตอนนี้ (${thDate(g.date)} · ทำให้เร็วที่สุด)` : thDate(g.date) + (g.time ? " · " + esc(g.time) + " น." : "");
function askName() {
  return new Promise(res => { let done = false;
    const md = openModal({ title: "ชื่อของคุณ", body: `<div class="muted small" style="margin-bottom:8px">ใช้แสดงสถานะในกลุ่ม และร้านจะเขียนชื่อนี้ไว้หน้ากล่องอาหาร</div><input class="input" data-nm value="${esc(lsGet("pubName", ""))}" placeholder="เช่น บี / พี่ต้อม ฝ่ายบัญชี" style="font-size:17px;height:48px">`,
      foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>เริ่มสั่ง →</button>`, onClose: () => { if (!done) res(""); } });
    const inp = $("[data-nm]", md.el); setTimeout(() => inp.focus(), 100);
    const go = () => { const v = inp.value.trim(); if (!v) { toast("กรุณาใส่ชื่อ", "bad"); return; } lsSet("pubName", v); done = true; md.close(); res(v); };
    $("[data-ok]", md.el).onclick = go; inp.onkeydown = e => { if (e.key === "Enter") go(); }; });
}
// ส่งสถานะ "กำลังสั่ง" ให้คนอื่นในกลุ่มเห็น
function gHb(stage, done) {
  const d = S.gDraft; if (!d) return; const cart = S.gCart || [];
  api("POST", "/api/pub/g/" + d.code + "/draft", done ? { cid: d.cid, done: true } : { cid: d.cid, name: lsGet("pubName", "") || "เพื่อน", count: cart.reduce((a, l) => a + l.qty, 0), total: cart.reduce((a, l) => a + pubLineTotal(l), 0), stage: stage || d.stage || "menu" }, { noRedirect: true }).catch(() => {});
  if (!done && stage) d.stage = stage;
}
function pubGroupCheckout(code, data, cart, after, done) {
  const g = data.group, shop = data.shop; let q = null, slip = null;
  const md = openModal({ title: PL("cart"), size: "lg", body: `<div data-cl></div>
    <div class="grid g2" style="margin-top:10px"><label class="field"><span>${PL("yourName")} <em>*</em></span><input class="input" data-nm value="${esc(lsGet("pubName", ""))}" placeholder="ชื่อที่ร้านจะเขียนหน้ากล่อง"></label><label class="field"><span>${PL("yourPhone")}</span><input class="input" data-ph inputmode="tel" value="${esc(lsGet("pubPhone", ""))}"></label></div>
    <label class="field"><span>${PL("orderNote")}</span><textarea class="input" rows="2" data-on placeholder="${PL("orderNotePh")}"></textarea></label>
    ${g.fulfil === "delivery" ? `<div class="pub-recv">📦 อาหารของคุณจะถูกจัดส่งรวมไปที่ผู้รับ <b>${esc(g.hostName || "ผู้เปิดลิงก์")}</b>${g.hostPhoneMasked ? " (" + esc(g.hostPhoneMasked) + ")" : ""} ตามพิกัดที่ผู้เปิดลิงก์ปักไว้ — ไม่ได้ส่งแยกถึงคุณ</div><div class="pub-terms small"><b>เงื่อนไขค่าจัดส่ง</b><div>${esc(shop.terms)}</div><label class="check"><input type="checkbox" data-acc> ฉันรับทราบและยอมรับ</label></div>` : ""}
    <div data-pay></div>`,
    foot: `<button class="btn" data-close>${PL("back")}</button><button class="btn primary" data-go>${PL("toPay")}</button>` });
  const el = md.el, go = $("[data-go]", el);
  const lines = () => { $("[data-cl]", el).innerHTML = cartLinesHtml(cart) || `<div class="muted">${PL("empty")}</div>`;
    $$("[data-lp]", el).forEach(b => { b.onclick = () => { cart[b.dataset.lp].qty++; reset(); }; });
    $$("[data-lm]", el).forEach(b => { b.onclick = () => { const l = cart[b.dataset.lm]; if (--l.qty < 1) cart.splice(b.dataset.lm, 1); reset(); if (!cart.length) md.close(); }; }); };
  const reset = () => { q = null; slip = null; lines(); after(); $("[data-pay]", el).innerHTML = ""; go.textContent = PL("toPay"); go.dataset.step = "1"; };
  reset();
  go.onclick = () => withBtn(go, async () => {
    const nm = $("[data-nm]", el).value.trim(), ph = $("[data-ph]", el).value.trim(), acc = $("[data-acc]", el);
    if (!nm) throw new Error("กรุณาใส่ชื่อของคุณ (เพื่อให้ร้านรู้ว่าของใคร)");
    if (acc && !acc.checked) throw new Error("กรุณาติ๊กยอมรับเงื่อนไขค่าจัดส่ง");
    lsSet("pubName", nm); lsSet("pubPhone", ph);
    const items = cart.map(l => ({ menuId: l.menuId, type: l.type, qty: l.qty, addons: l.addons, note: l.note }));
    if (go.dataset.step === "1") {
      if (!shop.qrReady) throw new Error(PL("noQr"));
      q = await api("POST", "/api/pub/g/" + code + "/quote", { items }, { noRedirect: true }); gHb("paying");
      $("[data-pay]", el).innerHTML = pubPayHtml(q, shop) + `<div class="pub-slip"><label class="btn ${slip ? "" : "primary"}">${icon("upload")} <span data-slt>${PL("slip")}</span><input type="file" accept="image/*" data-slip hidden></label><div data-slv></div></div>`;
      pubBindSave(el, q, shop, nm);
      $("[data-slip]", el).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { slip = await resizeToDataUrl(f, 1400, .8); $("[data-slv]", el).innerHTML = `<img src="${slip}" class="pay-slip">`; $("[data-slt]", el).textContent = PL("slipChange"); go.disabled = false; } catch (er) { toast(er.message, "bad"); } };
      go.dataset.step = "2"; setTimeout(() => { go.innerHTML = PL("send"); go.dataset.t = go.innerHTML; $("[data-pay]", el).scrollIntoView({ behavior: "smooth" }); }, 0); return;
    }
    if (!slip) throw new Error("กรุณาแนบสลิปการโอนเงินก่อนส่งออเดอร์");
    const r = await api("POST", "/api/pub/g/" + code + "/order", { name: nm, phone: ph, items, total: q.total, slip, acceptTerms: acc ? acc.checked : false, note: $("[data-on]", el).value.trim() }, { noRedirect: true });
    const toks = lsGet("g:" + code, []); toks.push(r.token); lsSet("g:" + code, toks.slice(-20));
    cart.length = 0; md.close(); done();
    openModal({ title: "ส่งออเดอร์เรียบร้อย 🙏", body: `<div class="pub-done"><div class="pd-ic">✓</div><div>ร้านได้รับออเดอร์และสลิปของคุณแล้ว รอร้านตรวจสลิป</div>
      ${g.fulfil === "delivery" ? `<div class="pub-recv" style="margin-top:12px">📦 <b>หมายเหตุ:</b> อาหารจะถูกจัดส่งไปยังผู้รับ คือ <b>${esc(g.hostName || "ผู้เปิดลิงก์")}</b>${g.hostPhoneMasked ? " (" + esc(g.hostPhoneMasked) + ")" : ""} ผู้เปิดลิงก์ ตามชื่อ เบอร์โทร และพิกัดที่ระบุไว้ — กรุณารับอาหารจากผู้รับคนนี้</div>` : `<div class="small muted" style="margin-top:10px">มารับที่ร้านตามวันเวลาที่กลุ่มนัดไว้</div>`}
      <div class="small muted" style="margin-top:10px">ดูสถานะได้ที่ลิงก์นี้ตลอด</div></div>`, foot: `<button class="btn primary" data-close>ตกลง</button>` });
  }).catch(() => {});
}
/* ===================== ธุรกิจ (v2.9) — แยกบัญชีธุรกิจอื่นที่ไม่เกี่ยวข้องกัน ===================== */
const curBiz = () => (S.bizList || []).find(z => z.id === S.biz) || (S.bizList || [])[0] || null;
const bizBranches = br => br.filter(b => !S.biz || !b.businessId || b.businessId === S.biz);
const bizLogo = (z, sz) => z && z.logo ? `<img class="biz-logo" src="${esc(z.logo)}" style="width:${sz}px;height:${sz}px" alt="">` : `<span class="biz-logo ini" style="width:${sz}px;height:${sz}px">${esc(initials(z ? z.name : ""))}</span>`;
ADMIN_PAGES.businesses = { title: "ธุรกิจ", async render(c) {
  const list = (await api("GET", "/api/admin/businesses")).businesses; S.bizList = list;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>ธุรกิจ</h2><div class="muted small">แต่ละธุรกิจมีชื่อ โลโก้ หมวดหมู่ สาขา รายงาน แยกกันทั้งหมด ตัวเลขไม่ปนกัน — ใช้ทำบัญชีธุรกิจอื่นได้ (เช่น ร้านกาแฟ ร้านค้า บริการ)</div></div><button class="btn primary" data-new>${icon("plus")} เพิ่มธุรกิจ</button></div>
    <div class="biz-grid">${list.map(z => `<div class="card biz-card ${z.id === S.biz ? "on" : ""}"><div class="row">${bizLogo(z, 52)}<div class="grow"><div class="bold" style="font-size:16px">${esc(z.name)}</div><div class="muted small">${z.branchCount} สาขา${z.kind ? " · " + esc(z.kind) : ""}${z.taxId ? " · " + esc(z.taxId) : ""}</div></div></div>
      <div class="row wrap" style="margin-top:12px">${z.id === S.biz ? `<span class="chip good">กำลังใช้งาน</span>` : `<button class="btn sm primary" data-use="${z.id}">สลับมาธุรกิจนี้</button>`}<button class="btn sm" data-edit="${z.id}">${icon("edit")} แก้ไข</button>${!z.branchCount && list.length > 1 ? `<button class="btn sm ghost danger-t" data-del="${z.id}">ลบ</button>` : ""}</div></div>`).join("")}</div>`;
  const rr = () => ADMIN_PAGES.businesses.render(c);
  $("[data-new]", c).onclick = () => bizModal(null, rr);
  $$("[data-edit]", c).forEach(b => { b.onclick = () => bizModal(list.find(z => z.id === b.dataset.edit), rr); });
  $$("[data-use]", c).forEach(b => { b.onclick = () => { setBiz(b.dataset.use); render(); }; });
  $$("[data-del]", c).forEach(b => { b.onclick = async () => { const z = list.find(x => x.id === b.dataset.del); if (!await confirmBox("ลบธุรกิจ “" + esc(z.name) + "”?", { danger: true, okText: "ลบ" })) return;
    try { await api("DELETE", "/api/admin/businesses/" + z.id); toast("ลบแล้ว"); if (S.biz === z.id) setBiz(""); rr(); } catch (e) { toast(e.message, "bad"); } }; });
} };
function setBiz(id) { S.biz = id; try { localStorage.setItem("biz", id); } catch (e) {} }
function bizModal(z, after) {
  const isNew = !z; z = z || { name: "", kind: "", taxId: "", phone: "", address: "", logo: "" };
  const m = openModal({ title: isNew ? "เพิ่มธุรกิจใหม่" : "แก้ไขธุรกิจ · " + esc(z.name), body: `<div class="grid g2">
    <label class="field"><span>ชื่อธุรกิจ / บริษัท <em>*</em></span><input class="input" name="name" value="${esc(z.name)}" placeholder="เช่น ร้านกาแฟ ณ เหนือ"></label>
    <label class="field"><span>ประเภทธุรกิจ</span><input class="input" name="kind" value="${esc(z.kind)}" list="biz-kinds" placeholder="เช่น ร้านอาหาร"><datalist id="biz-kinds">${["ร้านอาหาร", "ร้านกาแฟ", "ร้านค้าปลีก", "บริการ", "ที่พัก", "อื่นๆ"].map(n => opt(n)).join("")}</datalist></label>
    <label class="field"><span>เลขประจำตัวผู้เสียภาษี</span><input class="input" name="taxId" value="${esc(z.taxId)}"></label><label class="field"><span>เบอร์โทร</span><input class="input" name="phone" value="${esc(z.phone)}"></label></div>
    <label class="field" style="margin-top:14px"><span>ที่อยู่ (แสดงบนเอกสาร)</span><textarea class="input" name="address" rows="2">${esc(z.address)}</textarea></label>
    <div style="margin-top:14px">${photoBox(z.logo || "", "โลโก้ธุรกิจ (แสดงบนหน้าแรกและเอกสาร)", false, 400)}</div>
    ${isNew ? `<div class="info-box" style="margin-top:14px">ธุรกิจใหม่จะเริ่มด้วยหมวดหมู่มาตรฐาน และไม่ใช้ข้อมูลร่วมกับธุรกิจอื่น · สร้างแล้วไปที่ “จัดการสาขา” เพื่อเพิ่มสาขาแรก</div>` : ""}`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-save>${icon("check")} ${isNew ? "สร้างธุรกิจ" : "บันทึก"}</button>` });
  const getLogo = bindPhotoBox(m.el), sv = $("[data-save]", m.el);
  sv.onclick = () => withBtn(sv, async () => { const f = formData(m.el); const lg = getLogo(); if (lg !== undefined) f.logo = lg;
    if (isNew) { const r = await api("POST", "/api/admin/businesses", f); setBiz(r.id); toast("สร้างธุรกิจแล้ว — เพิ่มสาขาแรกได้ที่ “จัดการสาขา”"); } else { await api("PUT", "/api/admin/businesses/" + z.id, f); toast("บันทึกแล้ว"); }
    S.info = null; m.close(); after(); }).catch(() => {});
}
ADMIN_PAGES.overview = { title: "ภาพรวมทุกสาขา", async render(c) {
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>ภาพรวมทุกสาขา</h2><div class="muted small">เปรียบเทียบผลการดำเนินงานของแต่ละสาขา</div></div>${rangeBar()}</div><div data-body><div class="boot" style="height:300px"><div class="spinner"></div></div></div>`;
  bindRange(c, () => ADMIN_PAGES.overview.render(c));
  const o = await api("GET", "/api/admin/overview?" + rq() + "&biz=" + encodeURIComponent(S.biz || ""));
  const t = o.totals;
  $("[data-body]", c).innerHTML = !o.branches.length ? `<div class="empty-hero">${icon("building")}<h3 style="margin:8px 0 4px">ยังไม่มีสาขา</h3><div>สร้างสาขาแรก แล้วระบบจะสร้างบัญชี สต็อก และเงินเดือนแยกให้สาขานั้นอัตโนมัติ</div><div style="margin-top:16px"><a class="btn primary" href="#/admin/branches">${icon("plus")} สร้างสาขา</a></div></div>` : `
    <div class="kpis"><div class="card kpi"><div class="lbl"><i style="background:var(--income)"></i>รายรับรวมทุกสาขา</div><div class="val">${baht(t.income)}</div><div class="sub">${o.branches.length} สาขา</div></div>
      <div class="card kpi"><div class="lbl"><i style="background:var(--expense)"></i>รายจ่ายรวม</div><div class="val">${baht(t.expense)}</div><div class="sub">งบลงทุน ${baht(t.invest)}</div></div>
      <div class="card kpi"><div class="lbl"><i style="background:${t.net >= 0 ? "var(--good)" : "var(--bad)"}"></i>กำไร (ขาดทุน) สุทธิ <span class="muted small">รวมสต็อก</span></div><div class="val ${t.net < 0 ? "neg" : ""}">${baht(t.net)}</div><div class="sub">รับ−จ่าย ${baht(t.cashNet)} · สต็อก ${t.stockAdj >= 0 ? "+" : ""}${baht(t.stockAdj)} · อัตรากำไร ${t.income ? Math.round(t.net / t.income * 1000) / 10 : 0}%</div></div>
      <div class="card kpi"><div class="lbl"><i style="background:var(--invest)"></i>มูลค่าสต็อกรวม</div><div class="val">${baht(t.stockValue)}</div><div class="sub">พนักงาน ${t.employees} คน</div></div></div>
    <div class="card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">เปรียบเทียบรายสาขา</h3><div class="legend"><span><i style="background:#257de0"></i>รายรับ</span><span><i style="background:#f47230"></i>รายจ่าย</span></div></div><div class="card-b" data-chart></div></div>
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>สาขา</th><th class="num">รายรับ</th><th class="num">รายจ่าย</th><th class="num">กำไรสุทธิ</th><th class="num">ค้างจ่าย</th><th class="num">มูลค่าสต็อก</th><th class="num">พนักงาน</th><th></th></tr></thead><tbody>
      ${o.branches.map(b => `<tr><td><div class="row">${bdotH(b, `width:30px;height:30px;font-size:11px;border-radius:8px;background:${esc(b.color)}`)}<div><div class="bold">${esc(b.name)}</div>${b.active ? "" : `<span class="chip">ปิดใช้งาน</span>`}${b.lowStock ? ` <span class="chip warn">สต็อกใกล้หมด ${b.lowStock}</span>` : ""}</div></div></td>
        <td class="num">${fmt(b.income)}</td><td class="num">${fmt(b.expense)}</td><td class="num bold ${b.net < 0 ? "neg" : ""}">${fmt(b.net)}</td><td class="num">${b.payable ? fmt(b.payable) : "-"}</td><td class="num">${fmt(b.stockValue)}</td><td class="num">${b.employees}</td>
        <td><button class="btn sm" data-open="${b.id}">เปิดบัญชีสาขา →</button></td></tr>`).join("")}</tbody>
      <tfoot><tr><td>รวม</td><td class="num">${fmt(t.income)}</td><td class="num">${fmt(t.expense)}</td><td class="num">${fmt(t.net)}</td><td></td><td class="num">${fmt(t.stockValue)}</td><td class="num">${t.employees}</td><td></td></tr></tfoot></table></div></div>`;
  if (o.branches.length) { const sb = document.createElement("div"); sb.dataset.ovstock = ""; sb.style.marginTop = "14px"; $("[data-body]", c).appendChild(sb); adminStockOverview(sb).catch(e => { sb.innerHTML = `<div class="err-box">${esc(e.message)}</div>`; }); }
  if (o.branches.length) { const sb = document.createElement("div"); sb.dataset.ovshop = ""; sb.style.marginTop = "14px"; $("[data-body]", c).appendChild(sb); adminShopSummary(sb).catch(e => { sb.innerHTML = `<div class="err-box">${esc(e.message)}</div>`; }); }
  if (o.branches.length) { const box = document.createElement("div"); box.dataset.attn = ""; $("[data-body]", c).prepend(box); adminAttention(box).catch(e => { box.innerHTML = `<div class="err-box" style="margin-bottom:14px">${esc(e.message)}</div>`; }); }
  const ch = $("[data-chart]", c); if (ch) barChart(ch, o.branches, [{ k: "income", label: "รายรับ", color: "#257de0" }, { k: "expense", label: "รายจ่าย", color: "#f47230" }], d => d.code || d.name.replace(/^สาขา\s*/, "").slice(0, 10), d => d.name);
  $$("[data-open]", c).forEach(b => { b.onclick = () => openBranchAsAdmin(b.dataset.open); });
} };
// v4.0.13 รายการที่จะสั่งซื้อ รวมทุกสาขา: สินค้า × สาขา (จำนวน) + รวม + ราคาประมาณ · พิมพ์ / PDF / LINE ได้
async function adminShopSummary(box) {
  box.innerHTML = `<div class="card card-b"><div class="boot" style="height:100px"><div class="spinner"></div></div></div>`;
  const r = await api("GET", "/api/admin/shopping-summary?biz=" + encodeURIComponent(S.biz || ""));
  const B = r.branches, st = adminShopSummary.st = adminShopSummary.st || { by: "cat" };
  const short = b => b.code || b.name.replace(/^สาขา\s*/, "");
  const cell = (x, row) => x ? `<b>${fmtQ(x.qty)}</b> <span class="muted small">${esc(row.unit)}</span>${x.parts.length && x.parts.join(" + ") !== fmtQ(x.qty) + " " + row.unit ? `<div class="small muted">${esc(x.parts.join(" + "))}</div>` : ""}${x.status.length ? `<div class="small ss-st">${esc(x.status.join(", "))}</div>` : ""}` : `<span class="muted">-</span>`;
  const groups = () => { const key = st.by === "sup" ? (x => x.parties[0] || "ยังไม่ระบุผู้ค้า") : (x => x.category || "ไม่ระบุหมวด"); const g = {};
    r.rows.forEach(x => { (g[key(x)] = g[key(x)] || []).push(x); }); return Object.entries(g).sort((a, b) => (/^ยังไม่ระบุ|^ไม่ระบุ/.test(a[0]) ? 1 : 0) - (/^ยังไม่ระบุ|^ไม่ระบุ/.test(b[0]) ? 1 : 0) || a[0].localeCompare(b[0], "th")); };
  const tableHtml = forPrint => `<table class="tbl ss-tbl"><thead><tr><th>สินค้า</th>${B.map(b => `<th class="num">${esc(forPrint ? b.name : short(b))}</th>`).join("")}<th class="num">รวม</th><th class="num">≈ ราคา</th></tr></thead><tbody>
    ${groups().map(([gname, xs]) => `<tr class="ss-g"><td colspan="${B.length + 3}">${st.by === "sup" ? "🏪 " : ""}${esc(gname)} <span class="muted small">${xs.length} รายการ · ≈ ${fmt(xs.reduce((a, x) => a + x.totalEst, 0))}</span></td></tr>
      ${xs.map(x => `<tr><td><b>${esc(x.name)}</b>${st.by !== "sup" && x.parties.length ? `<div class="small muted">🏪 ${esc(x.parties.join(", "))}</div>` : ""}</td>${B.map(b => `<td class="num">${cell(x.per[b.id], x)}</td>`).join("")}
        <td class="num"><b>${fmtQ(x.totalQty)}</b> <span class="muted small">${esc(x.unit)}</span></td><td class="num">${x.totalEst ? fmt(x.totalEst) : "-"}</td></tr>`).join("")}`).join("")}</tbody>
    <tfoot><tr><td>รวม ${r.rows.length} รายการ</td>${B.map(b => `<td class="num">${fmt(r.totals.perBranch[b.id] || 0)}</td>`).join("")}<td></td><td class="num"><b>${fmt(r.totals.est)}</b></td></tr></tfoot></table>`;
  const draw = () => {
    box.innerHTML = `<div class="card"><div class="card-h os-h"><h3>🛒 รายการที่จะสั่งซื้อ (รวมทุกสาขา)</h3><span class="muted small">ของที่อยู่ในลิสต์ซื้อ/ใบขอซื้อที่ยังไม่ได้ซื้อ + ของใกล้หมด · ราคาประมาณจากต้นทุนเฉลี่ย</span></div>
      ${!r.rows.length ? `<div class="card-b">${emptyBox("ยังไม่มีรายการที่ต้องซื้อในทุกสาขา 👍", "check")}</div>` : `
      <div class="toolbar"><div class="seg"><button data-ssby="cat" class="${st.by === "cat" ? "on" : ""}">ตามหมวด</button><button data-ssby="sup" class="${st.by === "sup" ? "on" : ""}">ตามผู้ค้า</button></div>
        <span class="grow"></span><span class="muted small">${r.rows.length} รายการ · ≈ <b>${baht(r.totals.est)}</b></span><button class="btn sm primary" data-ssprint>${icon("print")} พิมพ์ / PDF / LINE</button></div>
      <div class="tbl-wrap">${tableHtml(false)}</div>`}</div>`;
    $$("[data-ssby]", box).forEach(b => { b.onclick = () => { st.by = b.dataset.ssby; draw(); }; });
    const pb = $("[data-ssprint]", box); if (pb) pb.onclick = () => printHTML("รายการที่จะสั่งซื้อ รวมทุกสาขา " + today(),
      `<div class="head"><div><h1>รายการที่จะสั่งซื้อ (รวมทุกสาขา)</h1><div class="muted">${thDate(today())} · ${r.rows.length} รายการ · ${st.by === "sup" ? "แยกตามผู้ค้า" : "แยกตามหมวด"} · ประมาณ ${baht(r.totals.est)}</div></div></div>` + tableHtml(true) +
      `<p class="muted" style="font-size:10px;margin-top:8px">* จำนวนเป็นหน่วยหลักของสต็อก (ในวงเล็บคือหน่วยที่ขอซื้อ) · ราคาประมาณจากต้นทุนเฉลี่ยของแต่ละสาขา</p>`,
      `@page{size:A4 ${B.length > 3 ? "landscape" : ""};margin:10mm}.ss-tbl{font-size:11px;width:100%}.ss-tbl td,.ss-tbl th{padding:4px 6px;border-bottom:1px solid #ddd;vertical-align:top}.ss-g td{background:#eef3fb;font-weight:700}.muted{color:#778}.small{font-size:9.5px}.ss-st{color:#b54708}.num{text-align:right}`);
  };
  draw();
}
// v4.0.7 ภาพรวมสต็อกแต่ละสาขา
async function adminStockOverview(box) {
  box.innerHTML = `<div class="card card-b"><div class="boot" style="height:120px"><div class="spinner"></div></div></div>`;
  const r = await api("GET", "/api/admin/overview/stock?" + rq() + "&biz=" + encodeURIComponent(S.biz || ""));
  const T = r.totals, open = adminStockOverview.open = adminStockOverview.open || {};
  const dash = v => v ? fmt(v) : `<span class="muted">-</span>`;
  const qn = (n, u) => `${fmtQ(n)} <span class="muted small">${esc(u)}</span>`;
  const ago = d => { if (!d) return `<span class="muted">ยังไม่เคย</span>`; const n = Math.round((Date.parse(today()) - Date.parse(d)) / 864e5); return `${thDate(d, true)}<div class="small ${n > 7 ? "neg" : "muted"}">${n <= 0 ? "วันนี้" : n + " วันก่อน"}</div>`; };
  const det = b => `<div class="os-grid">
          <div><h4>⚠️ ใกล้หมด / หมด</h4>${b.lowItems.length ? `<table class="tbl os-sub">${b.lowItems.map(x => `<tr><td>${esc(x.name)}</td><td class="num ${x.qty <= 0 ? "neg" : ""}">${qn(x.qty, x.unit)}</td><td class="num muted small">${x.min ? "ขั้นต่ำ " + fmtQ(x.min) : ""}</td></tr>`).join("")}</table>${b.low + b.out > b.lowItems.length ? `<div class="muted small">และอีก ${b.low + b.out - b.lowItems.length} รายการ</div>` : ""}` : `<div class="muted small">ไม่มี 👍</div>`}</div>
          <div><h4>🔥 เบิกใช้มากสุด (บาท)</h4>${b.topUse.length ? `<table class="tbl os-sub">${b.topUse.map(x => `<tr><td>${esc(x.name)}</td><td class="num muted small">${qn(x.qty, x.unit)}</td><td class="num">${fmt(x.value)}</td></tr>`).join("")}</table>` : `<div class="muted small">ไม่มีการเบิกในช่วงนี้</div>`}</div>
          <div><h4>💰 มูลค่าคงเหลือสูงสุด</h4>${b.topValue.length ? `<table class="tbl os-sub">${b.topValue.map(x => `<tr><td>${esc(x.name)}</td><td class="num muted small">${qn(x.qty, x.unit)}</td><td class="num">${fmt(x.value)}</td></tr>`).join("")}</table>` : `<div class="muted small">ไม่มีของคงเหลือ</div>`}</div>
        </div><div style="margin-top:8px;text-align:right"><button class="btn sm" data-osopen="${b.id}">เปิดสต็อกสาขานี้ →</button></div>`;
  const chips = b => `${b.out ? `<span class="chip bad">หมด ${b.out}</span> ` : ""}${b.low ? `<span class="chip warn">ใกล้หมด ${b.low}</span> ` : ""}${b.pending ? `<span class="chip">รออนุมัติ ${b.pending}</span>` : ""}${!b.out && !b.low && !b.pending ? `<span class="chip good">ปกติ</span>` : ""}`;
  const draw = () => {
    box.innerHTML = `<div class="card"><div class="card-h os-h"><h3>สต็อกแต่ละสาขา</h3><span class="muted small">ความเคลื่อนไหว ${thDate(r.from, true)} – ${thDate(r.to, true)} · มูลค่าคงเหลือ ณ ปัจจุบัน (FIFO)</span></div>
      <div class="kpis os-kpis">
        <div class="kpi"><div class="lbl">มูลค่าคงเหลือรวม</div><div class="val">${baht(T.value)}</div><div class="sub">${T.items} รายการ</div></div>
        <div class="kpi"><div class="lbl">รับเข้า</div><div class="val">${baht(T.received)}</div><div class="sub">โอนระหว่างสาขา ${fmt(T.xferIn)}</div></div>
        <div class="kpi"><div class="lbl">เบิกใช้</div><div class="val">${baht(T.used)}</div><div class="sub">ของเสีย ${fmt(T.waste)}${T.used ? ` (${fmt(T.waste / T.used * 100)}%)` : ""}</div></div>
        <div class="kpi"><div class="lbl">ผลตรวจนับ</div><div class="val ${T.short - T.over > 0.005 ? "neg" : ""}">${T.short - T.over > 0.005 ? "ขาด " + fmt(T.short - T.over) : T.over - T.short > 0.005 ? "เกิน " + fmt(T.over - T.short) : "ตรง"}</div><div class="sub">ขาด ${fmt(T.short)} · เกิน ${fmt(T.over)}</div></div>
        <div class="kpi"><div class="lbl">ต้องดูแล</div><div class="val ${T.low + T.out ? "warn-t" : ""}">${T.low + T.out} รายการ</div><div class="sub">ใกล้หมด ${T.low} · หมด ${T.out} · รออนุมัติ ${T.pending}</div></div></div>
      <div class="tbl-wrap os-desk"><table class="tbl os-tbl"><thead><tr><th>สาขา</th><th class="num">มูลค่าคงเหลือ</th><th class="num">รับเข้า</th><th class="num">เบิกใช้</th><th class="num">ของเสีย</th><th class="num">โอนเข้า / ออก</th><th class="num">ตรวจนับ ขาด / เกิน</th><th class="num">พอใช้</th><th>สถานะ</th><th>นับล่าสุด</th></tr></thead><tbody>
      ${r.branches.map(b => `<tr class="os-row" data-osb="${b.id}"><td><div class="row">${bdotH(b, `width:28px;height:28px;font-size:10px;border-radius:8px;background:${esc(b.color)}`)}<div><b>${esc(b.name)}</b><div class="muted small">${b.items} รายการ ${open[b.id] ? "▴" : "▾"}</div></div></div></td>
        <td class="num"><b>${fmt(b.value)}</b></td><td class="num">${dash(b.received)}</td><td class="num">${dash(b.used)}</td>
        <td class="num">${b.waste ? `${fmt(b.waste)}${b.wastePct != null ? `<div class="small ${b.wastePct >= 5 ? "neg" : "muted"}">${fmt(b.wastePct)}% ของเบิก</div>` : ""}` : `<span class="muted">-</span>`}</td>
        <td class="num">${b.xferIn || b.xferOut ? `<span class="pos">+${fmt(b.xferIn)}</span><br><span class="neg">−${fmt(b.xferOut)}</span>` : `<span class="muted">-</span>`}</td>
        <td class="num">${b.counts ? `<span class="${b.short ? "neg" : "muted"}">−${fmt(b.short)}</span><br><span class="${b.over ? "pos" : "muted"}">+${fmt(b.over)}</span>` : `<span class="muted small">ไม่ได้นับ</span>`}</td>
        <td class="num">${b.coverDays == null ? `<span class="muted">-</span>` : `~${b.coverDays} วัน`}</td>
        <td>${chips(b)}</td>
        <td class="small">${ago(b.lastCount)}</td></tr>
        ${open[b.id] ? `<tr class="os-det"><td colspan="10">${det(b)}</td></tr>` : ""}`).join("")}</tbody>
      <tfoot><tr><td>รวม</td><td class="num">${fmt(T.value)}</td><td class="num">${fmt(T.received)}</td><td class="num">${fmt(T.used)}</td><td class="num">${fmt(T.waste)}</td><td class="num">+${fmt(T.xferIn)} / −${fmt(T.xferOut)}</td><td class="num">−${fmt(T.short)} / +${fmt(T.over)}</td><td></td><td></td><td></td></tr></tfoot></table></div>
      <div class="os-mob">${r.branches.map(b => `<div class="os-card"><div class="os-ch" data-osb="${b.id}"><div class="row">${bdotH(b, `width:28px;height:28px;font-size:10px;border-radius:8px;background:${esc(b.color)}`)}<div class="grow"><b>${esc(b.name)}</b><div class="muted small">${b.items} รายการ · คงเหลือ <b>${fmt(b.value)}</b></div></div><span class="muted">${open[b.id] ? "▴" : "▾"}</span></div><div style="margin-top:6px">${chips(b)}</div></div>
        <div class="os-mg"><div><small>รับเข้า</small>${dash(b.received)}</div><div><small>เบิกใช้</small>${dash(b.used)}</div>
          <div><small>ของเสีย</small>${b.waste ? fmt(b.waste) + (b.wastePct != null ? ` <span class="small ${b.wastePct >= 5 ? "neg" : "muted"}">(${fmt(b.wastePct)}%)</span>` : "") : `<span class="muted">-</span>`}</div>
          <div><small>โอนเข้า / ออก</small>${b.xferIn || b.xferOut ? `<span class="pos">+${fmt(b.xferIn)}</span> / <span class="neg">−${fmt(b.xferOut)}</span>` : `<span class="muted">-</span>`}</div>
          <div><small>ตรวจนับ ขาด / เกิน</small>${b.counts ? `<span class="${b.short ? "neg" : "muted"}">−${fmt(b.short)}</span> / <span class="${b.over ? "pos" : "muted"}">+${fmt(b.over)}</span>` : `<span class="muted">ไม่ได้นับ</span>`}</div>
          <div><small>พอใช้ / นับล่าสุด</small>${b.coverDays == null ? "-" : "~" + b.coverDays + " วัน"} · ${b.lastCount ? thDate(b.lastCount, true) : `<span class="muted">ยังไม่เคย</span>`}</div></div>
        ${open[b.id] ? `<div class="os-mdet">${det(b)}</div>` : ""}</div>`).join("")}</div>
      <div class="muted small" style="padding:8px 14px 12px;line-height:1.6">มูลค่าเป็นบาท · <b>พอใช้</b> = มูลค่าคงเหลือ ÷ ยอดเบิกเฉลี่ยต่อวันในช่วงที่เลือก · ของเสียเกิน 5% ของเบิกจะเป็นสีแดง · นับล่าสุดเกิน 7 วันเป็นสีแดง · แตะแถวเพื่อดูรายละเอียด</div></div>`;
    $$("[data-osb]", box).forEach(tr => { tr.onclick = () => { open[tr.dataset.osb] = !open[tr.dataset.osb]; draw(); }; });
    $$("[data-osopen]", box).forEach(b => { b.onclick = e => { e.stopPropagation(); openBranchAsAdmin(b.dataset.osopen, "stock"); }; });
  };
  draw();
}
/* ===== v3.6 ราคาวัตถุดิบตามช่วงเวลา (กราฟ) — สาขาเดียว หรือทุกสาขา (ผู้ดูแล) ===== */
const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"]; // ลำดับคงที่ ผ่าน CVD
const isoAdd = (iso, mo) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + mo); return d.toISOString().slice(0, 10); };
const dms = iso => Date.parse(iso + "T00:00:00Z");
function bucketOf(iso, mode) { if (mode === "m") return iso.slice(0, 7); const d = new Date(iso + "T00:00:00Z"), wd = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - wd); return d.toISOString().slice(0, 10); }
const bucketMid = (b, mode) => mode === "m" ? dms(b + "-15") : dms(b) + 3.5 * 864e5;
const bucketLbl = (b, mode) => mode === "m" ? TH_M[+b.slice(5, 7) - 1] + " " + String(+b.slice(0, 4) + 543).slice(2) : thDate(b, true);
const wavg = ps => { let q = 0, a = 0; ps.forEach(p => { const w = p.qty > 0 ? p.qty : 1; q += w; a += p.price * w; }); return q ? a / q : 0; };
function priceGroups(points, mode) {
  const g = {};
  points.forEach(p => { const x = g[p.key] = g[p.key] || { key: p.key, name: p.name, unit: p.unit, category: p.category, pts: [], src: new Set() }; x.pts.push(p); x.src.add(p.src); });
  return Object.values(g).map(x => { const bk = {}; x.pts.forEach(p => { (bk[bucketOf(p.date, mode)] = bk[bucketOf(p.date, mode)] || []).push(p); });
    const keys = Object.keys(bk).sort(), avgs = keys.map(k => ({ b: k, v: wavg(bk[k]) })), last = x.pts[x.pts.length - 1];
    const first = avgs[0].v, lastAvg = avgs[avgs.length - 1].v, prices = x.pts.map(p => p.price);
    return { ...x, avgs, last, avg: wavg(x.pts), min: Math.min(...prices), max: Math.max(...prices), chg: avgs.length > 1 && first ? (lastAvg - first) / first : null,
      spend: x.pts.reduce((a, p) => a + p.price * p.qty, 0), n: x.pts.length }; });
}
function sparkSvg(avgs) {
  if (avgs.length < 2) return `<svg class="spark" viewBox="0 0 96 26"><circle cx="48" cy="13" r="2.5" fill="#257de0"/></svg>`;
  const vs = avgs.map(a => a.v), lo = Math.min(...vs), hi = Math.max(...vs), sp = hi - lo || 1;
  const pt = (v, i) => [4 + i * 88 / (vs.length - 1), 22 - (v - lo) / sp * 18];
  const d = vs.map((v, i) => pt(v, i).map(n => n.toFixed(1)).join(",")).join(" "), e = pt(vs[vs.length - 1], vs.length - 1);
  return `<svg class="spark" viewBox="0 0 96 26" aria-hidden="true"><polyline points="${d}" fill="none" stroke="#257de0" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="2.5" fill="#257de0"/></svg>`;
}
const chgHtml = c => c == null ? `<span class="muted">-</span>` : Math.abs(c) < 0.005 ? `<span class="chg flat">≈ 0%</span>` : `<span class="chg ${c > 0 ? "up" : "down"}">${c > 0 ? "▲" : "▼"} ${Math.abs(c * 100).toFixed(c > -0.1 && c < 0.1 ? 1 : 0)}%</span>`;
// กราฟเส้นราคาเฉลี่ยรายช่วง (แกนเดียว) + จุดทุกครั้งที่ซื้อ · แตะ/ลากเพื่อดูค่า
function priceChart(box, series, mode, unit, from, to) {
  const W = Math.round(Math.min(760, Math.max(300, box.clientWidth || 680))), H = W < 480 ? 230 : 270, L = 46, R = 10, T = 14, Bm = 30;
  const all = series.flatMap(s => s.avgs.map(a => a.v).concat(s.dots.map(d => d.price)));
  if (!all.length) { box.innerHTML = emptyBox("ไม่มีข้อมูลในช่วงนี้", "report"); return; }
  let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.12 || hi * 0.1 || 1; lo = Math.max(0, lo - pad); hi = hi + pad;
  const x0 = dms(from), x1 = Math.max(dms(to), x0 + 864e5), X = t => L + 10 + (t - x0) / (x1 - x0) * (W - L - R - 14), Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - Bm);
  const nice = (() => { const st = (hi - lo) / 4, p = Math.pow(10, Math.floor(Math.log10(st))), m = st / p; const k = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; const out = []; for (let v = Math.ceil(lo / k) * k; v <= hi; v += k) out.push(v); return out; })();
  const ticks = []; { let d = new Date(from.slice(0, 7) + "-01T00:00:00Z"); const months = Math.max(1, Math.round((x1 - x0) / (30 * 864e5))), every = Math.max(1, Math.ceil(months / Math.max(3, Math.floor((W - L) / 64))));
    for (let i = 0; i < 40 && d.getTime() <= x1; i++) { if (d.getTime() >= x0 && d.getUTCMonth() % every === 0) ticks.push(d.toISOString().slice(0, 10)); d.setUTCMonth(d.getUTCMonth() + 1); } }
  const multi = series.length > 1;
  box.innerHTML = `${multi ? `<div class="pc-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</div>` : ""}
  <div class="pc-wrap"><svg class="pc" viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟราคา">
    ${nice.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="pc-grid"/><text x="${L - 8}" y="${(Y(v) + 4).toFixed(1)}" class="pc-yl" text-anchor="end">${fmtShort(v)}</text>`).join("")}
    ${ticks.map(t => `<text x="${X(dms(t)).toFixed(1)}" y="${H - 9}" class="pc-xl" text-anchor="middle">${TH_M[+t.slice(5, 7) - 1]}${t.slice(5, 7) === "01" || t === ticks[0] ? " " + String(+t.slice(0, 4) + 543).slice(2) : ""}</text>`).join("")}
    <line x1="${L}" x2="${W - R}" y1="${H - Bm}" y2="${H - Bm}" class="pc-axis"/>
    ${series.map(s => s.dots.map(d => `<circle cx="${X(dms(d.date)).toFixed(1)}" cy="${Y(d.price).toFixed(1)}" r="3.2" fill="${s.color}" fill-opacity=".28"/>`).join("")).join("")}
    ${series.map(s => s.avgs.length > 1 ? `<polyline points="${s.avgs.map(a => X(bucketMid(a.b, mode)).toFixed(1) + "," + Y(a.v).toFixed(1)).join(" ")}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : "").join("")}
    ${series.map(s => s.avgs.map(a => `<circle cx="${X(bucketMid(a.b, mode)).toFixed(1)}" cy="${Y(a.v).toFixed(1)}" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2"/>`).join("")).join("")}
    <line class="pc-hair" data-hair x1="0" x2="0" y1="${T}" y2="${H - Bm}" visibility="hidden"/>
    <rect data-hit x="${L}" y="${T}" width="${W - L - R}" height="${H - T - Bm}" fill="transparent"/></svg><div class="pc-tip" data-tip hidden></div></div>
  <div class="muted small" style="margin-top:4px">เส้น = ราคาเฉลี่ย${mode === "m" ? "รายเดือน" : "รายสัปดาห์"} (ถ่วงตามปริมาณ) · จุดจาง = ราคาแต่ละครั้งที่ซื้อ · บาท / ${esc(unit)}</div>`;
  const svg = $("svg", box), hit = $("[data-hit]", box), hair = $("[data-hair]", box), tip = $("[data-tip]", box);
  const bks = [...new Set(series.flatMap(s => s.avgs.map(a => a.b)))].sort();
  const show = e => { const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; if (!bks.length) return;
    let best = bks[0]; bks.forEach(b => { if (Math.abs(X(bucketMid(b, mode)) - px) < Math.abs(X(bucketMid(best, mode)) - px)) best = b; });
    const cx = X(bucketMid(best, mode)); hair.setAttribute("x1", cx); hair.setAttribute("x2", cx); hair.setAttribute("visibility", "visible");
    tip.hidden = false; tip.replaceChildren(); const h = document.createElement("b"); h.textContent = bucketLbl(best, mode); tip.appendChild(h);
    series.forEach(s => { const a = s.avgs.find(x => x.b === best); const row = document.createElement("div"); const i = document.createElement("i"); i.style.background = s.color; row.appendChild(i);
      row.appendChild(document.createTextNode((multi ? s.name + ": " : "เฉลี่ย ") + (a ? fmt(a.v) + " / " + unit : "-"))); tip.appendChild(row); });
    const tx = cx / W * r.width; tip.style.left = Math.min(Math.max(tx - 70, 0), r.width - 150) + "px"; };
  hit.addEventListener("pointermove", show); hit.addEventListener("pointerdown", show);
  hit.addEventListener("pointerleave", () => { hair.setAttribute("visibility", "hidden"); tip.hidden = true; });
}
const fmtShort = v => v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k" : (Math.round(v * 100) / 100).toString();
async function pricePage(c, admin) {
  const st = pricePage.st = pricePage.st || { range: "6", from: isoAdd(today(), -6), to: today(), exp: false, q: "", cat: "", sort: "chg", br: "" };
  const head = `<div class="page-head"><div class="grow"><h2>ราคาวัตถุดิบ${admin ? "ทุกสาขา" : ""}</h2><div class="muted small">ราคาต่อหน่วยจากทุกครั้งที่ซื้อ/รับเข้า — ดูว่าแต่ละช่วงราคาขึ้นหรือลง</div></div></div>
    <div class="pr-filters"><div class="seg">${[["3", "3 เดือน"], ["6", "6 เดือน"], ["12", "1 ปี"], ["c", "กำหนดเอง"]].map(([k, l]) => `<button data-rg="${k}" class="${st.range === k ? "on" : ""}">${l}</button>`).join("")}</div>
      ${st.range === "c" ? `<input type="date" class="input sm" data-df value="${st.from}"><span class="muted">–</span><input type="date" class="input sm" data-dt value="${st.to}">` : ""}
      <label class="pr-tg"><input type="checkbox" data-exp ${st.exp ? "checked" : ""}> รวมรายจ่ายที่ไม่ได้ผูกสต็อก</label></div><div data-body><div class="boot" style="height:200px"><div class="spinner"></div></div></div>`;
  c.innerHTML = head;
  const re = () => pricePage(c, admin);
  $$("[data-rg]", c).forEach(b => { b.onclick = () => { st.range = b.dataset.rg; if (st.range !== "c") { st.to = today(); st.from = isoAdd(st.to, -(+st.range)); } re(); }; });
  const df = $("[data-df]", c), dt = $("[data-dt]", c); if (df) { df.onchange = () => { st.from = df.value; re(); }; dt.onchange = () => { st.to = dt.value; re(); }; }
  $("[data-exp]", c).onchange = e => { st.exp = e.target.checked; re(); };
  const q = `?from=${st.from}&to=${st.to}${st.exp ? "&exp=1" : ""}`;
  let r; try { r = admin ? await api("GET", "/api/admin/stock/prices" + q + "&biz=" + encodeURIComponent(S.biz || "")) : await bapi("GET", "/stock/prices" + q); }
  catch (e) { $("[data-body]", c).innerHTML = `<div class="err-box">${esc(e.message)}</div>`; return; }
  const brs = admin ? r.branches : [], colorOf = id => SERIES[Math.max(0, brs.findIndex(b => b.id === id)) % SERIES.length], bName = id => (brs.find(b => b.id === id) || {}).name || "";
  const days = (dms(r.to) - dms(r.from)) / 864e5, mode = days <= 100 ? "w" : "m";
  const pts = r.points.filter(p => !st.br || p.branchId === st.br);
  const groups = priceGroups(pts, mode);
  const cats = [...new Set(groups.map(g => g.category).filter(Boolean))].sort();
  const draw = () => {
    const qq = st.q.trim().toLowerCase();
    let gl = groups.filter(g => (!qq || g.name.toLowerCase().includes(qq)) && (!st.cat || g.category === st.cat));
    gl.sort(st.sort === "name" ? (a, b) => a.name.localeCompare(b.name) : st.sort === "spend" ? (a, b) => b.spend - a.spend : (a, b) => Math.abs(b.chg || 0) - Math.abs(a.chg || 0) || b.spend - a.spend);
    const up = groups.filter(g => g.chg > 0.005).length, dn = groups.filter(g => g.chg < -0.005).length, spend = groups.reduce((a, g) => a + g.spend, 0);
    $("[data-body]", c).innerHTML = !groups.length ? `<div class="card card-b">${emptyBox("ยังไม่มีข้อมูลราคาในช่วงนี้ — ราคาจะเก็บอัตโนมัติเมื่อบันทึกรายจ่ายที่ผูกสต็อก หรือรับเข้าสต็อกพร้อมต้นทุน", "report")}</div>` : `
      <div class="kpis pr-kpis"><div class="card kpi"><div class="lbl">วัตถุดิบที่มีข้อมูล</div><div class="val">${groups.length}</div><div class="sub">${thDate(r.from, true)} – ${thDate(r.to, true)}</div></div>
        <div class="card kpi"><div class="lbl">ราคาขึ้น</div><div class="val"><span class="chg up">▲ ${up}</span></div><div class="sub">รายการ (เทียบช่วงแรก→ล่าสุด)</div></div>
        <div class="card kpi"><div class="lbl">ราคาลง</div><div class="val"><span class="chg down">▼ ${dn}</span></div><div class="sub">รายการ</div></div>
        <div class="card kpi"><div class="lbl">ยอดซื้อรวม</div><div class="val">${baht(spend)}</div><div class="sub">${pts.length} ครั้งที่ซื้อ</div></div></div>
      <div class="card"><div class="card-h wrap" style="gap:8px"><input class="input sm" data-q placeholder="ค้นหาวัตถุดิบ…" value="${esc(st.q)}" style="max-width:200px">
        <select class="input sm" data-cat style="max-width:160px"><option value="">ทุกหมวด</option>${cats.map(x => opt(x, x, x === st.cat)).join("")}</select>
        ${admin ? `<select class="input sm" data-br style="max-width:180px"><option value="">ทุกสาขา</option>${brs.map(b => opt(b.id, b.name, b.id === st.br)).join("")}</select>` : ""}
        <span class="grow"></span><select class="input sm" data-sort style="max-width:190px">${[["chg", "เรียง: ราคาเปลี่ยนมากสุด"], ["spend", "เรียง: ซื้อเยอะสุด (บาท)"], ["name", "เรียง: ชื่อ"]].map(([k, l]) => opt(k, l, k === st.sort)).join("")}</select></div>
      <div class="tbl-wrap"><table class="tbl pr-tbl"><thead><tr><th>วัตถุดิบ</th><th class="num">ล่าสุด</th><th class="num">เฉลี่ยช่วงนี้</th><th class="num">ต่ำสุด – สูงสุด</th><th class="num">เปลี่ยน</th><th>แนวโน้ม</th><th class="num">ซื้อ</th></tr></thead><tbody>
      ${gl.map(g => `<tr class="pr-row" data-k="${esc(g.key)}"><td><b>${esc(g.name)}</b><div class="muted small">${esc(g.category || "-")}${g.src.has("line") && !g.src.has("exp") && !g.src.has("stock") ? " · จากรายจ่าย" : ""}</div></td>
        <td class="num"><b>${fmt(g.last.price)}</b><span class="small muted">/${esc(g.unit)}</span>${(() => { const ku = kgUnitOf(g); return ku ? `<div class="small" style="color:#1f6feb">≈ ${fmt(g.last.price * ku.f)}/${esc(ku.n)}</div>` : ""; })()}<div class="muted small">${thDate(g.last.date, true)}</div></td>
        <td class="num">${fmt(g.avg)}</td><td class="num small">${fmt(g.min)} – ${fmt(g.max)}</td><td class="num">${chgHtml(g.chg)}</td><td>${sparkSvg(g.avgs)}</td><td class="num small">${g.n} ครั้ง</td></tr>`).join("") || `<tr><td colspan="7">${emptyBox("ไม่พบวัตถุดิบที่ค้นหา", "search")}</td></tr>`}</tbody></table></div></div>`;
    if (!groups.length) return;
    const qi = $("[data-q]", c); qi.oninput = debounce(() => { st.q = qi.value; draw(); const n = $("[data-q]", c); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 200);
    $("[data-cat]", c).onchange = e => { st.cat = e.target.value; draw(); };
    $("[data-sort]", c).onchange = e => { st.sort = e.target.value; draw(); };
    const bs = $("[data-br]", c); if (bs) bs.onchange = e => { st.br = e.target.value; re(); };
    $$("[data-k]", c).forEach(tr => { tr.onclick = () => priceDetail(groups.find(g => g.key === tr.dataset.k), r, mode, admin && !st.br ? brs : null, colorOf, bName); });
  };
  draw();
}
// หน่วยที่ใช้ดูราคา: หน่วยหลัก หรือหน่วยอื่นของสินค้า (เช่น ดูราคาต่อ กก. ทั้งที่สต็อกนับเป็นถุง) — ราคา/หน่วยนั้น = ราคา/หน่วยหลัก × (หน่วยหลักต่อ 1 หน่วยนั้น)
const unitsOfG = g => { const p = g.pts.find(x => x.units && x.units.length); return [{ n: g.unit, f: 1 }].concat(p ? p.units : []); };
const kgUnitOf = g => { if (/^(กก|กิโล|kg)/i.test(g.unit)) return null; return unitsOfG(g).find(u => /^(กก|กิโล|kg)/i.test(u.n)) || null; };
function priceDetail(g0, r, mode, brs, colorOf, bName, unitSel0) {
  const us = unitsOfG(g0), cu = us.find(u => u.n === unitSel0) || kgUnitOf(g0) || us[0];
  const conv = p => ({ ...p, price: p.price * cu.f, qty: p.qty / cu.f });
  const g = cu.f === 1 ? g0 : (() => { const pts = g0.pts.map(conv); const prices = pts.map(p => p.price); return { ...g0, unit: cu.n, pts, last: pts[pts.length - 1], avg: wavg(pts), min: Math.min(...prices), max: Math.max(...prices), avgs: g0.avgs.map(a => ({ ...a, v: a.v * cu.f })) }; })();
  const reopen = u => { const mm = $(".modal:last-child"); if (mm) { const x = $("[data-x]", mm) || $("[data-close]", mm); if (x) x.click(); } priceDetail(g0, r, mode, brs, colorOf, bName, u); };
  const series = brs ? brs.filter(b => g.pts.some(p => p.branchId === b.id)).map(b => { const ps = g.pts.filter(p => p.branchId === b.id); const bk = {}; ps.forEach(p => { (bk[bucketOf(p.date, mode)] = bk[bucketOf(p.date, mode)] || []).push(p); });
      return { name: b.name, color: colorOf(b.id), dots: ps, avgs: Object.keys(bk).sort().map(k => ({ b: k, v: wavg(bk[k]) })) }; })
    : [{ name: g.name, color: SERIES[0], dots: g.pts, avgs: g.avgs }];
  const sup = {}; g.pts.forEach(p => { const k = p.party || (p.src === "stock" ? "รับเข้าสต็อกโดยตรง" : "ไม่ระบุร้าน"); (sup[k] = sup[k] || []).push(p); });
  const sl = Object.entries(sup).map(([k, ps]) => ({ k, real: !!ps[0].party, avg: wavg(ps), n: ps.length, last: ps[ps.length - 1] })).sort((a, b) => (b.real - a.real) || a.avg - b.avg);
  const cheapest = sl.filter(x => x.real).length > 1 ? sl.filter(x => x.real)[0].k : null;
  const m = openModal({ title: esc(g.name) + ` <span class="muted small">· บาท/${esc(g.unit)}</span>`, size: "lg", body: `${us.length > 1 ? `<div class="row wrap" style="gap:8px;margin-bottom:10px"><span class="small muted">ดูราคาต่อ</span><div class="seg">${us.map(u => `<button data-pu4="${esc(u.n)}" class="${u.n === cu.n ? "on" : ""}">${esc(u.n)}</button>`).join("")}</div>${cu.f !== 1 ? `<span class="small muted">(${uRel(cu, g0.unit)})</span>` : ""}</div>` : ""}
    <div class="pr-stats"><div><span>ล่าสุด</span><b>${fmt(g.last.price)}</b><small>${thDate(g.last.date, true)}</small></div><div><span>เฉลี่ย</span><b>${fmt(g.avg)}</b><small>${g.n} ครั้ง</small></div>
      <div><span>ต่ำสุด</span><b>${fmt(g.min)}</b></div><div><span>สูงสุด</span><b>${fmt(g.max)}</b></div><div><span>เปลี่ยน</span><b>${chgHtml(g.chg)}</b><small>ช่วงแรก → ล่าสุด</small></div></div>
    <div data-chart style="margin-top:10px"></div>
    ${sl.length > 1 ? `<div class="section-t" style="margin:16px 0 6px">เทียบร้านที่ซื้อ</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>ร้าน / ผู้ขาย</th><th class="num">ราคาเฉลี่ย</th><th class="num">ล่าสุด</th><th class="num">ครั้ง</th></tr></thead><tbody>
      ${sl.map(x => `<tr><td>${x.real ? esc(x.k) : `<span class="muted">${esc(x.k)}</span>`}${x.k === cheapest ? ` <span class="chip good plain">ถูกสุด</span>` : ""}</td><td class="num"><b>${fmt(x.avg)}</b></td><td class="num">${fmt(x.last.price)} <span class="muted small">${thDate(x.last.date, true)}</span></td><td class="num">${x.n}</td></tr>`).join("")}</tbody></table></div>` : ""}
    <div class="section-t" style="margin:16px 0 6px">ทุกครั้งที่ซื้อ</div><div class="tbl-wrap" style="max-height:280px;overflow:auto"><table class="tbl"><thead><tr><th>วันที่</th>${brs ? "<th>สาขา</th>" : ""}<th>ร้าน</th><th class="num">ปริมาณ</th><th class="num">ราคา/${esc(g.unit)}</th><th>เอกสาร</th></tr></thead><tbody>
      ${g.pts.slice().reverse().map(p => `<tr><td>${thDate(p.date, true)}</td>${brs ? `<td>${esc(bName(p.branchId))}</td>` : ""}<td>${esc(p.party || "-")}</td><td class="num">${fmtQ(p.qty)} ${esc(g.unit)}${p.pack ? `<div class="muted small">📦 ${esc(p.pack)}</div>` : ""}</td><td class="num"><b>${fmt(p.price)}</b></td><td class="small">${esc(p.docNo || (p.src === "stock" ? "รับเข้าสต็อก" : "-"))}</td></tr>`).join("")}</tbody></table></div>`,
    foot: `<button class="btn" data-close>ปิด</button>` });
  priceChart($("[data-chart]", m.el), series, mode, g.unit, r.from, r.to);
  $$("[data-pu4]", m.el).forEach(b => { b.onclick = () => { m.close(); priceDetail(g0, r, mode, brs, colorOf, bName, b.dataset.pu4); }; });
}
BRANCH_PAGES.prices = { title: () => "ราคาวัตถุดิบ", async render(c) { await pricePage(c, false); } };
ADMIN_PAGES.prices = { title: "ราคาวัตถุดิบทุกสาขา", async render(c) { await pricePage(c, true); } };
/* ===== v3.5 ภาพรวมทุกสาขา: แจ้งเตือน / รออนุมัติ / รายการสั่งซื้อรวม ===== */
const ATT_KINDS = [["po", "ใบขอซื้อรออนุมัติ", "approvals", "warn"], ["stock", "สต็อกรออนุมัติ", "approvals", "warn"], ["leave", "ลารออนุมัติ", "approvals", "warn"], ["ot", "OT รออนุมัติ", "approvals", "warn"], ["advance", "เบิกเงินรออนุมัติ", "approvals", "warn"],
  ["online", "ออเดอร์ออนไลน์รอยืนยัน", "posorders", "blue"], ["help", "ลูกค้าขอให้ติดต่อกลับ", "posonline", "bad"], ["lowStock", "สต็อกใกล้หมด", "stock", "plain"], ["cards", "บิลบัตรเครดิตใกล้ครบกำหนด", "cards", "plain"]];
// เรียก API ของสาขาด้วยสิทธิ์ผู้ดูแล (หน้าภาพรวมทุกสาขา)
const aapi = (bid, m, p, b) => api(m, "/api/b/" + bid + p, b, { token: S.adminToken });
// ซื้อแล้ว (จากภาพรวม): ใส่จำนวน + ราคาต่อหน่วยที่ซื้อจริง → บันทึก "ซื้อแล้ว · รอลงบัญชี" ที่แต่ละสาขา
function adminBuyModal(ls, bOf, after) {
  const groups = {}; ls.forEach(l => { const k = l.name.trim().toLowerCase() + "|" + l.unit; (groups[k] = groups[k] || []).push(l); });
  const m = openModal({ title: "ซื้อแล้ว · " + ls.length + " บรรทัด", size: "lg", body: `<div class="muted small" style="margin-bottom:8px">ใส่จำนวนที่ได้จริงและราคาต่อหน่วย — ใส่ราคาที่หัวสินค้าครั้งเดียวใช้ทุกสาขา · บันทึกเป็น “ซื้อแล้ว รอลงบัญชี” ที่สาขา แล้วไปกด “ดึงรายการที่ซื้อ” ในหน้ารายจ่ายของสาขา</div>
    ${Object.values(groups).map((g, gi) => `<div class="abuy-g"><div class="row" style="gap:8px"><b class="grow">${esc(g[0].name)} <span class="muted small">(${esc(g[0].unit)})</span></b><span class="small muted">ราคา/${esc(g[0].unit)}</span><input class="input sm num" style="width:96px" data-gp="${gi}" inputmode="decimal" placeholder="${g[0].price ? fmt(g[0].price) : "0.00"}"></div>
      ${g.map(l => `<div class="abuy-l" data-l="${l.shopId}"><span class="grow">${esc(bOf(l.branchId).name)} <span class="muted small">· ${esc(l.poNo)}</span></span><input class="input sm num" style="width:80px" data-q inputmode="decimal" value="${l.qty}"><span class="small">${esc(l.unit)}</span><input class="input sm num" style="width:90px" data-p data-g="${gi}" inputmode="decimal" placeholder="ราคา"></div>`).join("")}</div>`).join("")}
    <div class="cf-total" data-sum></div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("check")} บันทึกว่าซื้อแล้ว</button>` });
  const sum = () => { let t = 0; $$("[data-l]", m.el).forEach(r => { t += num($("[data-q]", r).value) * num($("[data-p]", r).value || $(`[data-gp="${$("[data-p]", r).dataset.g}"]`, m.el).value); }); $("[data-sum]", m.el).innerHTML = `รวม <b>${baht(t)}</b>`; };
  $$("[data-gp]", m.el).forEach(x => { x.oninput = () => { $$(`[data-p][data-g="${x.dataset.gp}"]`, m.el).forEach(p => { p.placeholder = x.value || "ราคา"; }); sum(); }; });
  $$("input", m.el).forEach(x => x.addEventListener("input", sum)); sum();
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => {
    const byB = {}; for (const r of $$("[data-l]", m.el)) { const l = ls.find(x => x.shopId === r.dataset.l), q = num($("[data-q]", r).value), pv = $("[data-p]", r).value || $(`[data-gp="${$("[data-p]", r).dataset.g}"]`, m.el).value;
      if (!(q > 0)) throw new Error("ใส่จำนวนที่ซื้อ: " + l.name); (byB[l.branchId] = byB[l.branchId] || []).push({ shopId: l.shopId, qty: q, unit: l.unit, price: pv === "" ? (l.price || "") : num(pv) }); }
    let n = 0; for (const [bid, lines] of Object.entries(byB)) n += (await aapi(bid, "POST", "/shopping/receive", { lines })).count;
    toast(`บันทึกซื้อแล้ว ${n} รายการ · ไปลงบัญชีที่หน้ารายจ่ายของแต่ละสาขา (ดึงรายการที่ซื้อ)`); m.close(); after(); }).catch(() => {});
}
// แจ้งเตือนของสาขา → เปิดหน้าต่างรายการจริง ดำเนินการ/ปิดงานได้เลย (ทำงานในบริบทของสาขานั้นชั่วคราว)
async function adminAlertModal(bid, kind, after) {
  const keep = { bid: S.bid, binfo: S.binfo, lists: S.lists, stockItems: S.stockItems, emps: S.emps, adminBranch: S.adminBranch, pending: S.pending };
  try { S.adminBranch = bid; S.bid = bid; S.binfo = await bapi("GET", "/info"); S.lists = (await bapi("GET", "/lists")).lists; S.stockItems = null; S.emps = null; }
  catch (e) { Object.assign(S, keep); return toast(e.message, "bad"); }
  const restore = () => { Object.assign(S, keep); };
  const K = ATT_KINDS.find(k => k[0] === kind) || [kind, kind];
  const isAp = ["po", "stock", "leave", "ot", "advance"].includes(kind);
  const m = openModal({ title: esc(S.binfo.branch.name) + " · " + (isAp ? "รออนุมัติ" : K[1]), size: "lg", body: `<div data-ab><div class="boot" style="height:140px"><div class="spinner"></div></div></div>`,
    foot: `<button class="btn ghost" data-open>เปิดหน้าสาขา →</button><button class="btn" data-close>ปิด</button>` });
  const oc = m.close; let closed = false; m.close = () => { if (closed) return; closed = true; oc(); restore(); after(); }; $$("[data-close],[data-x]", m.el).forEach(b => { b.onclick = () => m.close(); });
  $("[data-open]", m.el).onclick = () => { m.close(); openBranchAsAdmin(bid, isAp ? "approvals" : K[2]); };
  const box = $("[data-ab]", m.el);
  const draw = async () => { if (closed) return; box.innerHTML = `<div class="boot" style="height:140px"><div class="spinner"></div></div>`;
    try { await (ALERT_VIEW[isAp ? "ap" : kind] || ALERT_VIEW.none)(box, draw, m); } catch (e) { box.innerHTML = `<div class="err-box">${esc(e.message)}</div>`; } };
  draw();
}
const ALERT_VIEW = {
  none: async box => { box.innerHTML = emptyBox("ไม่มีรายการ", "check"); },
  // รออนุมัติ: ใช้หน้าอนุมัติของสาขา (ใบขอซื้อ / สต็อก / ลา / OT / เบิกเงิน) — ซ่อนกล่องที่ว่าง
  ap: async box => { box.dataset.embed = "1"; await BRANCH_PAGES.approvals.render(box); },
  online: async (box, re) => { const r = await bapi("GET", "/pos/orders?online=1"); const os = (r.orders || []).filter(o => o.status === "pending");
    box.innerHTML = os.length ? os.map(o => `<div class="al-card"><div class="row wrap" style="gap:8px"><b class="grow">คิว ${esc(o.queueNo)} · ${esc(o.custName || o.name || "ลูกค้า")}</b><b>${baht(o.total)}</b></div>
      <div class="small muted">${(o.items || []).map(i => esc(i.name) + " ×" + i.qty).join(", ")}${o.note ? " · 📝 " + esc(o.note) : ""} · ${thDateTime(o.createdAt)}</div>
      <div class="row" style="gap:8px;margin-top:8px">${o.hasSlip ? `<a class="btn sm" target="_blank" href="${authUrl("/pos/orders/" + o.id + "/slip")}">ดูสลิป</a>` : `<span class="chip warn plain">ไม่มีสลิป</span>`}<span class="grow"></span><button class="btn sm" data-orj="${o.id}">ไม่รับ</button><button class="btn sm primary" data-ovf="${o.id}">${icon("check")} ยืนยันรับเงิน</button></div></div>`).join("") : emptyBox("ไม่มีออเดอร์รอยืนยันแล้ว 👍", "check");
    $$("[data-ovf]", box).forEach(b => { b.onclick = () => withBtn(b, async () => { await bapi("POST", "/pos/orders/" + b.dataset.ovf + "/verify"); toast("ยืนยันรับออเดอร์แล้ว"); re(); }).catch(() => {}); });
    $$("[data-orj]", box).forEach(b => { b.onclick = async () => { const why = await askReason("ไม่รับออเดอร์นี้"); if (!why) return; try { await bapi("POST", "/pos/orders/" + b.dataset.orj + "/reject", { reason: why }); toast("บันทึกแล้ว"); re(); } catch (e) { toast(e.message, "bad"); } }; }); },
  help: async (box, re) => { const r = await bapi("GET", "/pos/help"); const hs = r.help.filter(h => h.status === "new");
    box.innerHTML = hs.length ? hs.map(h => `<div class="al-card"><div class="row wrap" style="gap:8px"><b class="grow">${esc(h.name || "ลูกค้า")}</b><span class="small muted">${thDateTime(h.createdAt)}</span></div>
      <div class="small">${h.message ? esc(h.message) : "ขอให้ร้านติดต่อกลับ"}</div><div class="row" style="gap:8px;margin-top:8px">${h.phone ? `<a class="btn sm" href="tel:${esc(h.phone)}">📞 ${esc(h.phone)}</a>` : ""}<span class="grow"></span><button class="btn sm primary" data-hd="${h.id}">${icon("check")} ติดต่อแล้ว · ปิดงาน</button></div></div>`).join("") : emptyBox("ไม่มีคำขอค้าง 👍", "check");
    $$("[data-hd]", box).forEach(b => { b.onclick = () => withBtn(b, async () => { await bapi("POST", "/pos/help/" + b.dataset.hd + "/done"); toast("ปิดงานแล้ว"); re(); }).catch(() => {}); }); },
  lowStock: async (box, re) => { const its = (await bapi("GET", "/stock/items")).items.filter(i => i.active !== false && i.minQty > 0 && i.qty <= i.minQty && !i.noAlert);
    const sh = await bapi("GET", "/shopping").catch(() => ({ items: [] })); const inList = new Set(sh.items.filter(x => x.status === "open" && x.itemId).map(x => x.itemId));
    box.innerHTML = its.length ? `<div class="muted small" style="margin-bottom:8px">เพิ่มเข้า “รายการที่จะซื้อ” ของสาขา หรือกดปิดแจ้งเตือนถ้าไม่ต้องเติมแล้ว</div>` + its.map(i => `<div class="al-card row wrap" style="gap:8px"><div class="grow"><b>${esc(i.name)}</b><div class="small muted">เหลือ <span class="neg">${qtyTxt(i, i.qty, 1)}</span> · จุดสั่งซื้อ ${qtyTxt(i, i.minQty)}</div></div>
      ${inList.has(i.id) ? `<span class="chip good plain">อยู่ในรายการที่จะซื้อแล้ว</span>` : `<button class="btn sm primary" data-lsadd="${i.id}">+ รายการที่จะซื้อ</button>`}<button class="btn sm ghost" data-lsoff="${i.id}">ปิดแจ้งเตือน</button></div>`).join("") : emptyBox("ไม่มีสินค้าใกล้หมดแล้ว 👍", "check");
    $$("[data-lsadd]", box).forEach(b => { b.onclick = () => withBtn(b, async () => { await bapi("POST", "/shopping", { itemId: b.dataset.lsadd }); toast("เพิ่มในรายการที่จะซื้อแล้ว"); re(); }).catch(() => {}); });
    $$("[data-lsoff]", box).forEach(b => { b.onclick = () => withBtn(b, async () => { await bapi("PUT", "/stock/items/" + b.dataset.lsoff + "/alert", { off: true }); toast("ปิดแจ้งเตือนแล้ว (จะแจ้งใหม่เมื่อเติมของ)"); re(); }).catch(() => {}); }); },
  cards: async (box, re, m) => { const r = await bapi("GET", "/cards"); const bills = r.cards.flatMap(cd => cd.bills.filter(b => b.status !== "upcoming").map(b => ({ ...b, card: cd.name })));
    box.innerHTML = bills.length ? bills.map(b => `<div class="al-card row wrap" style="gap:8px"><div class="grow"><b>${esc(b.card)}</b><div class="small muted">ครบกำหนด ${thDate(b.dueDate)} · ${b.records.length} รายการ <span class="chip ${BILL_ST[b.status][1]}">${BILL_ST[b.status][0]}</span></div></div><b>${baht(b.total)}</b></div>`).join("")
      + `<div style="text-align:right;margin-top:8px"><button class="btn primary" data-gocards>ไปชำระบิลที่หน้าบัตรเครดิต →</button></div>` : emptyBox("ไม่มีบิลที่ต้องชำระ 👍", "check");
    const g = $("[data-gocards]", box); if (g) g.onclick = () => { const bid = S.bid; m.close(); openBranchAsAdmin(bid, "cards"); }; },
};
async function adminAttention(box, keep) {
  const st = adminAttention.st = keep ? adminAttention.st : { tab: "pending", open: {}, sel: {} };
  const r = await api("GET", "/api/admin/attention?biz=" + encodeURIComponent(S.biz || ""));
  const val = (b, k) => ["lowStock", "help", "online", "cards"].includes(k) ? b[k] : (b.pending[k] || 0);
  const brs = r.branches, bOf = id => brs.find(b => b.id === id) || { name: "?" };
  const alerts = brs.map(b => ({ b, items: ATT_KINDS.filter(([k]) => val(b, k) > 0).map(([k, t, pg, cl]) => ({ k, t, pg, cl, n: val(b, k) })) })).filter(x => x.items.length);
  const total = alerts.reduce((a, x) => a + x.items.filter(i => i.pg === "approvals").reduce((s2, i) => s2 + i.n, 0), 0);
  const lines = r.lines.filter(l => l.state === st.tab), pendN = r.lines.filter(l => l.state === "pending").length, apprN = r.lines.length - pendN;
  // รวมตามสินค้า (ชื่อ + หน่วย) แยกคอลัมน์ตามสาขา
  // v4.0.15 แยกตามผู้ค้า + บอกปริมาณต่อหน่วย (เช่น 1 ถุง = 2 กก.)
  const groups = {}; lines.forEach(l => { const pa = (l.party || "").trim(), k = pa.toLowerCase() + "|" + l.name.trim().toLowerCase() + "|" + l.unit;
    const g = groups[k] = groups[k] || { k, party: pa, name: l.name, unit: l.unit, category: l.category, lines: [], by: {}, per: null, baseUnit: "" }; g.lines.push(l); g.by[l.branchId] = (g.by[l.branchId] || 0) + Number(l.qty);
    if (l.baseQty && l.baseUnit && l.baseUnit !== l.unit && Number(l.qty) > 0) { g.per = Math.round(l.baseQty / Number(l.qty) * 10000) / 10000; g.baseUnit = l.baseUnit; } });
  const gl = Object.values(groups).sort((a, b) => (a.category ? 0 : 1) - (b.category ? 0 : 1) || (a.category || "").localeCompare(b.category || "", "th") || (a.party ? 0 : 1) - (b.party ? 0 : 1) || a.party.localeCompare(b.party, "th") || a.name.localeCompare(b.name, "th"));
  const perTxt = g => g.per ? `1 ${esc(g.unit)} = ${fmtQ(g.per)} ${esc(g.baseUnit)}` : "";
  const qBase = (g, q) => g.per ? ` <span class="muted small">(${fmtQ(q * g.per)} ${esc(g.baseUnit)})</span>` : "";
  const sups = [...new Set(gl.map(g => g.party))], multiSup = sups.length > 1 || sups[0];
  const cols = brs.filter(b => lines.some(l => l.branchId === b.id));
  const est = l => (Number(l.price) || 0) * Number(l.qty), grand = lines.reduce((a, l) => a + est(l), 0);
  const nm = b => esc(b.code || b.name.replace(/^สาขา\s*/, "").slice(0, 12));
  const pend = st.tab === "pending";
  box.innerHTML = `<div class="card attn-card" style="margin-bottom:14px"><div class="card-h"><h3 class="grow">🔔 แจ้งเตือน & รออนุมัติ ทุกสาขา</h3>${total ? `<span class="chip warn">รออนุมัติรวม ${total}</span>` : ""}</div>
    ${alerts.length ? `<div class="attn-grid">${alerts.map(({ b, items }) => `<div class="attn-b"><div class="row" style="gap:8px;margin-bottom:6px">${bdotH(b, `width:26px;height:26px;font-size:10px;border-radius:7px;background:${esc(b.color)}`)}<b class="grow">${esc(b.name)}</b></div>
      ${items.map(i => `<button class="attn-i ${i.cl}" data-go="${b.id}|${i.pg}|${i.k}"><span class="grow">${i.t}</span><b>${i.n}</b><span>›</span></button>`).join("")}</div>`).join("")}</div>` : `<div class="card-b muted">ไม่มีรายการค้าง ทุกสาขาเรียบร้อย 👍</div>`}</div>
  <div class="card" style="margin-bottom:14px"><div class="card-h wrap"><h3 class="grow">🛒 รายการสั่งซื้อรวมทุกสาขา</h3>${!pend && lines.length ? `${multiSup ? `<button class="btn sm" data-prt2>${icon("print")} แยกใบตามผู้ค้า</button>` : ""}${new Set(gl.map(g => g.category || "")).size > 1 ? `<button class="btn sm" data-prt3>${icon("print")} แยกใบตามหมวด</button>` : ""}<button class="btn sm" data-prt>${icon("print")} พิมพ์ใบสั่งของรวม</button>` : ""}</div>
    <div class="tabs" style="padding:0 16px"><button data-tab="pending" class="${pend ? "on" : ""}">รออนุมัติ (${pendN})</button><button data-tab="approved" class="${pend ? "" : "on"}">อนุมัติแล้ว รอซื้อ (${apprN})</button></div>
    ${!gl.length ? emptyBox(pend ? "ไม่มีรายการขอซื้อรออนุมัติ" : "ไม่มีรายการที่อนุมัติแล้วรอซื้อ", "check") : `
    <div class="muted small" style="padding:8px 16px 0">${pend ? "ติ๊กเลือกแล้วกดอนุมัติ/ไม่อนุมัติด้านล่าง · แตะชื่อสินค้าเพื่อตัดสินแยกรายสาขา" : "รายการที่อนุมัติแล้วแต่สาขายังไม่ได้กด “ซื้อแล้ว” — ใช้สั่งของรวมครั้งเดียว"}</div>
    <div class="tbl-wrap"><table class="tbl po-sum"><thead><tr><th style="width:30px"><input type="checkbox" data-sall></th><th>รายการ</th>${cols.map(b => `<th class="num" title="${esc(b.name)}">${nm(b)}</th>`).join("")}<th class="num">รวมต้องสั่ง</th><th class="num">≈ ราคา</th></tr></thead><tbody>
    ${gl.map((g, gi) => { const gEst = g.lines.reduce((a, l) => a + est(l), 0), on = st.open[g.k];
      const hd = (gi === 0 || (gl[gi - 1].category || "") !== (g.category || "")) ? `<tr class="po-cath"><td colspan="${cols.length + 4}">${esc(g.category || "ไม่ระบุหมวด")}</td></tr>` : "";
      return hd + `<tr class="po-g ${on ? "open" : ""}"><td><input type="checkbox" data-sg="${esc(g.k)}" ${st.sel[g.k] ? "checked" : ""}></td><td><button class="linkish" data-og="${esc(g.k)}"><b>${esc(g.name)}</b> <span class="muted">${on ? "▾" : "▸"}</span></button><div class="muted small">${[g.party ? "🏪 " + esc(g.party) : "", perTxt(g), g.category ? esc(g.category) : ""].filter(Boolean).join(" · ")}</div></td>
        ${cols.map(b => `<td class="num">${g.by[b.id] ? `<b>${fmtQ(g.by[b.id])}</b>` : `<span class="muted">-</span>`}</td>`).join("")}<td class="num"><b class="po-tot">${fmtQ(g.lines.reduce((a, l) => a + Number(l.qty), 0))}</b> <span class="small">${esc(g.unit)}</span>${qBase(g, g.lines.reduce((a, l) => a + Number(l.qty), 0))}</td><td class="num">${gEst ? fmt(gEst) : "-"}</td></tr>
        ${on ? g.lines.map(l => `<tr class="po-sub"><td></td><td colspan="${cols.length + 3}"><div class="row wrap" style="gap:8px"><span class="grow"><b>${esc(bOf(l.branchId).name)}</b> · ${fmtQ(l.qty)} ${esc(l.unit)} · ${esc(l.poNo)}${l.photos ? ` · 📷 ${l.photos} รูป` : ""} · ขอโดย ${esc(l.createdBy)}${l.left != null ? ` · เหลือ ${fmtQ(l.left)}` : ""}${l.note ? `<br><span class="small">📝 ${esc(l.note)}</span>` : ""}</span>
          ${pend ? `<button class="btn sm primary" data-l1="${l.poId}|${l.shopId}">อนุมัติ</button><button class="btn sm" data-l0="${l.poId}|${l.shopId}">ไม่อนุมัติ</button>` : `<button class="btn sm primary" data-lbuy="${l.shopId}">ซื้อแล้ว</button><button class="btn sm ghost danger-t" data-lcx="${l.branchId}|${l.poId}|${l.shopId}">ยกเลิก</button>`}</div></td></tr>`).join("") : ""}`; }).join("")}</tbody>
    <tfoot><tr><td></td><td>รวม ${gl.length} รายการ</td>${cols.map(b => `<td class="num small">${lines.filter(l => l.branchId === b.id).length} รายการ</td>`).join("")}<td></td><td class="num">${grand ? fmt(grand) : "-"}</td></tr></tfoot></table></div>
    ${!pend ? `<div class="po-actbar"><span class="grow small" data-selinfo></span><button class="btn" data-cxsel>ยกเลิกที่เลือก</button><button class="btn primary" data-buysel>${icon("check")} ซื้อแล้วที่เลือก</button></div>
    <div class="po-actbar" style="border-top:0;padding-top:0"><span class="grow small muted">ลงค่าใช้จ่าย + เข้าสต็อก (แนบบิล) ที่หน้าสาขา:</span>${cols.map(b => `<button class="btn sm" data-recvb="${b.id}">${esc(b.name)} →</button>`).join("")}</div>` : ""}
    ${pend ? `<div class="po-actbar"><span class="grow small" data-selinfo></span><button class="btn" data-rjsel>ไม่อนุมัติที่เลือก</button><button class="btn primary" data-apsel>อนุมัติที่เลือก</button></div>` : ""}`}</div>`;
  const re = () => adminAttention(box, true).catch(e => toast(e.message, "bad"));
  // ยกเลิก (กลับเป็นร่างใน "ต้องซื้อ") / ซื้อแล้ว (ใส่จำนวน+ราคาจริง → รอลงบัญชีที่สาขา)
  const cancelLines = async (ls, label) => { const why = await askPoReason("ยกเลิก · " + label, "รายการจะออกจากใบสั่งซื้อ แล้วกลับไปเป็นร่างใน “ต้องซื้อ” ของสาขา พร้อมเหตุผล", "ยืนยันยกเลิก"); if (!why) return;
    const byPo = {}; ls.forEach(l => { (byPo[l.poId] = byPo[l.poId] || { bid: l.branchId, ids: [] }).ids.push(l.shopId); });
    let n = 0; try { for (const [poId, x] of Object.entries(byPo)) n += (await aapi(x.bid, "POST", "/shopping/po/" + poId + "/cancel", { reason: why, shopIds: x.ids })).cancelled; toast("ยกเลิกแล้ว " + n + " รายการ · กลับเป็นร่างที่สาขา"); st.sel = {}; re(); } catch (e) { toast(e.message, "bad"); re(); } };
  $$("[data-lcx]", box).forEach(b => { b.onclick = () => { const l = lines.find(x => x.shopId === b.dataset.lcx.split("|")[2]); cancelLines([l], esc(l.name) + " (" + esc(bOf(l.branchId).name) + ")"); }; });
  $$("[data-lbuy]", box).forEach(b => { b.onclick = () => adminBuyModal(lines.filter(x => x.shopId === b.dataset.lbuy), bOf, re); });
  const selLines = () => gl.filter(g => st.sel[g.k]).flatMap(g => g.lines);
  const bs = $("[data-buysel]", box); if (bs) bs.onclick = () => { const ls = selLines(); if (!ls.length) return toast("ยังไม่ได้เลือกรายการ", "bad"); adminBuyModal(ls, bOf, () => { st.sel = {}; re(); }); };
  const cs = $("[data-cxsel]", box); if (cs) cs.onclick = () => { const ls = selLines(); if (!ls.length) return toast("ยังไม่ได้เลือกรายการ", "bad"); cancelLines(ls, ls.length + " บรรทัด"); };
  $$("[data-recvb]", box).forEach(b => { b.onclick = () => { BRANCH_PAGES.stock.state.tab = "shop"; openBranchAsAdmin(b.dataset.recvb, "stock"); }; });
  $$("[data-go]", box).forEach(b => { b.onclick = () => { const [id, pg, k] = b.dataset.go.split("|"); adminAlertModal(id, k, re); }; });
  $$("[data-tab]", box).forEach(b => { b.onclick = () => { st.tab = b.dataset.tab; st.sel = {}; re(); }; });
  $$("[data-og]", box).forEach(b => { b.onclick = () => { st.open[b.dataset.og] = !st.open[b.dataset.og]; re(); }; });
  const selInfo = () => { const n = gl.filter(g => st.sel[g.k]); const x = $("[data-selinfo]", box); if (x) x.textContent = n.length ? `เลือก ${n.length} รายการ (${n.reduce((a, g) => a + g.lines.length, 0)} บรรทัดจาก ${new Set(n.flatMap(g => g.lines.map(l => l.branchId))).size} สาขา)` : "ยังไม่ได้เลือก"; };
  $$("[data-sg]", box).forEach(x => { x.onchange = () => { if (x.checked) st.sel[x.dataset.sg] = 1; else delete st.sel[x.dataset.sg]; selInfo(); }; });
  const sa = $("[data-sall]", box); if (sa) { sa.checked = gl.length && gl.every(g => st.sel[g.k]); sa.onchange = () => { gl.forEach(g => { if (sa.checked) st.sel[g.k] = 1; else delete st.sel[g.k]; }); $$("[data-sg]", box).forEach(x => { x.checked = sa.checked; }); selInfo(); }; }
  selInfo();
  const decide = async (items, approve, label) => { if (!items.length) return toast("ยังไม่ได้เลือกรายการ", "bad");
    let reason = ""; if (!approve) { reason = await askPoReason("ไม่อนุมัติ" + (label ? " · " + label : ""), items.length > 1 ? items.length + " บรรทัด — รายการจะกลับไปอยู่ใน “ต้องซื้อ” ของแต่ละสาขา พร้อมเหตุผล" : "รายการจะกลับไปอยู่ใน “ต้องซื้อ” ของสาขา พร้อมเหตุผล"); if (!reason) return; }
    else if (items.length > 1 && !await confirmBox(`อนุมัติ ${items.length} บรรทัด?`, { okText: "อนุมัติ" })) return;
    try { const x = await api("POST", "/api/admin/po/decide", { items, approve, reason }); toast(approve ? `อนุมัติแล้ว ${x.approved} รายการ` : `ไม่อนุมัติ ${x.rejected} รายการ`); st.sel = {}; re(); } catch (e) { toast(e.message, "bad"); } };
  const selItems = () => gl.filter(g => st.sel[g.k]).flatMap(g => g.lines.map(l => ({ poId: l.poId, shopId: l.shopId })));
  const ap = $("[data-apsel]", box); if (ap) ap.onclick = () => decide(selItems(), true);
  const rj = $("[data-rjsel]", box); if (rj) rj.onclick = () => decide(selItems(), false);
  $$("[data-l1]", box).forEach(b => { b.onclick = () => { const [poId, shopId] = b.dataset.l1.split("|"); decide([{ poId, shopId }], true); }; });
  $$("[data-l0]", box).forEach(b => { b.onclick = () => { const [poId, shopId] = b.dataset.l0.split("|"); const l = lines.find(x => x.shopId === shopId); decide([{ poId, shopId }], false, l.name + " (" + bOf(l.branchId).name + ")"); }; });
  // ใบสั่งของรวม: แยกหัวข้อตามผู้ค้า + ปริมาณต่อหน่วย · perSup = หน้าละ 1 ผู้ค้า (ส่งให้แต่ละร้าน)
  // ใบสั่งของรวม: ผู้ค้า → หมวด (เนื้อสัตว์ / ผัก ...) + ปริมาณต่อหน่วย · mode: "" = ใบเดียว · "sup" = หน้าละผู้ค้า · "cat" = หน้าละหมวด
  const printAll = mode => {
    const tot = g => g.lines.reduce((a, l) => a + Number(l.qty), 0), catOf = g => g.category || "ไม่ระบุหมวด";
    const sortCat = arr => [...new Set(arr)].sort((x, y) => (x === "ไม่ระบุหมวด" ? 1 : 0) - (y === "ไม่ระบุหมวด" ? 1 : 0) || x.localeCompare(y, "th"));
    const sortSup = arr => [...new Set(arr)].sort((x, y) => (x ? 0 : 1) - (y ? 0 : 1) || x.localeCompare(y, "th"));
    const sumOf = xs => xs.reduce((a, g) => a + g.lines.reduce((b, l) => b + est(l), 0), 0);
    const tbl = (gs, colsX, showSup) => { const span = colsX.length + 5; let n = 0;
      const rowH = g => `<tr><td>${++n}</td><td><b>${esc(g.name)}</b>${g.per ? `<div class="small">📦 ${perTxt(g)}</div>` : ""}${!showSup && multiSup && g.party ? `<div class="muted small">🏪 ${esc(g.party)}</div>` : ""}${g.lines.filter(l => l.note).map(l => `<div class="small">📝 ${esc(nm(bOf(l.branchId)))}: ${esc(l.note)}</div>`).join("")}</td>
        ${colsX.map(b => `<td class="num">${g.by[b.id] ? fmtQ(g.by[b.id]) : "-"}</td>`).join("")}<td class="num"><b>${fmtQ(tot(g))}</b>${g.per ? `<div class="small muted">= ${fmtQ(tot(g) * g.per)} ${esc(g.baseUnit)}</div>` : ""}</td><td>${esc(g.unit)}</td><td class="ck">☐</td></tr>`;
      const cats = xs => sortCat(xs.map(catOf)).map(c => { const ys = xs.filter(g => catOf(g) === c).sort((a, b) => a.name.localeCompare(b.name, "th"));
        return `<tr class="po-cat"><td colspan="${span}">${esc(c)} <small>${ys.length} รายการ</small></td></tr>` + ys.map(rowH).join(""); }).join("");
      return `<table class="po-t"><thead><tr><th>#</th><th>รายการ</th>${colsX.map(b => `<th class="num">${nm(b)}</th>`).join("")}<th class="num">รวม</th><th>หน่วย</th><th class="ck">✓</th></tr></thead><tbody>
        ${showSup ? sortSup(gs.map(g => g.party)).map(pa => { const xs = gs.filter(g => g.party === pa), sub = sumOf(xs);
          return `<tr class="po-sup"><td colspan="${span}">🏪 ${esc(pa || "ยังไม่ระบุผู้ค้า")} <small>${xs.length} รายการ${sub ? " · ≈ " + fmt(sub) : ""}</small></td></tr>` + cats(xs); }).join("") : cats(gs)}</tbody></table>`; };
    const head = (sub, tag) => `<div class="head"><div><h1>ใบสั่งของรวมทุกสาขา</h1><div class="muted">${tag ? tag + " · " : ""}รายการที่อนุมัติแล้ว รอซื้อ</div></div><div style="text-align:right"><h2>${thDate(today())}</h2><div class="muted">${sub}</div></div></div>`;
    const legend = cs => `<div class="muted small" style="margin-top:10px">สาขา: ${cs.map(b => `${nm(b)} = ${esc(b.name)}`).join(" · ")}</div>`;
    const page = (gs, tag, showSup, last) => { const cs = cols.filter(b => gs.some(g => g.by[b.id]));
      return `<div${last ? "" : ' style="page-break-after:always;break-after:page"'}>` + head(`${gs.length} รายการ · ${cs.length} สาขา`, tag) + tbl(gs, cs, showSup) + legend(cs) + `</div>`; };
    let html;
    if (mode === "sup") { const ks = sortSup(gl.map(g => g.party)); html = ks.map((su, k) => page(gl.filter(g => g.party === su), `ผู้ค้า: <b>${esc(su || "ยังไม่ระบุ")}</b>`, false, k === ks.length - 1)).join(""); }
    else if (mode === "cat") { const ks = sortCat(gl.map(catOf)); html = ks.map((c, k) => page(gl.filter(g => catOf(g) === c), `หมวด: <b>${esc(c)}</b>`, multiSup, k === ks.length - 1)).join(""); }
    else html = head(`${gl.length} รายการ · ${cols.length} สาขา${multiSup ? " · " + sups.length + " ผู้ค้า" : ""}`) + tbl(gl, cols, multiSup) + legend(cols);
    printHTML("ใบสั่งของรวม " + today() + (mode === "sup" ? " (แยกตามผู้ค้า)" : mode === "cat" ? " (แยกตามหมวด)" : ""), html, PO_PRINT_CSS + `.po-cat td{background:#fafbfd !important;font-weight:600;color:#334;padding:5px 8px 5px 18px;border-top:1px solid #dde3ee}.po-cat small{font-weight:400;color:#889}`);
  };
  const pr = $("[data-prt]", box); if (pr) pr.onclick = () => printAll("");
  const pr2 = $("[data-prt2]", box); if (pr2) pr2.onclick = () => printAll("sup");
  const pr3 = $("[data-prt3]", box); if (pr3) pr3.onclick = () => printAll("cat");
}
const COLORS = ["#1f6feb", "#0f8a4a", "#f47230", "#6a4ce2", "#d92d20", "#0891b2", "#c2410c", "#be185d", "#4d7c0f", "#18212f"];
ADMIN_PAGES.branches = { title: "จัดการสาขา", async render(c) {
  const self = this;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>สาขาทั้งหมด</h2><div class="muted small">เมื่อสร้างสาขาใหม่ ระบบจะสร้างบัญชี สต็อก และระบบเงินเดือนของสาขานั้นแยกให้ทันที</div></div><button class="btn primary" data-new>${icon("plus")} สร้างสาขาใหม่</button></div><div class="card"><div class="tbl-wrap" data-tbl><div class="boot" style="height:160px"><div class="spinner"></div></div></div></div>`;
  const br = bizBranches((await api("GET", "/api/admin/branches")).branches);
  $("[data-new]", c).onclick = () => branchModal(null, br, () => self.render(c));
  $("[data-tbl]", c).innerHTML = br.length ? `<table class="tbl"><thead><tr><th></th><th>สาขา</th><th>ติดต่อ</th><th>สถานะ</th><th>เข้าใช้ล่าสุด</th><th>เปลี่ยนรหัสล่าสุด</th><th></th></tr></thead><tbody>
    ${br.map((b, i) => `<tr><td style="width:64px"><div class="row" style="gap:0"><button class="btn ghost sm icon" data-up="${i}" ${i ? "" : "disabled"}>${icon("up")}</button><button class="btn ghost sm icon" data-dn="${i}" ${i < br.length - 1 ? "" : "disabled"}>${icon("down")}</button></div></td>
      <td><div class="row">${bdotH(b, `width:34px;height:34px;font-size:12px;border-radius:9px;background:${esc(b.color)}`)}<div><div class="bold">${esc(b.name)}</div><div class="muted small">${esc(b.code)}${b.taxId ? " · เลขผู้เสียภาษี " + esc(b.taxId) : ""}</div></div></div></td>
      <td class="small">${esc(b.phone || "-")}<div class="muted desc" style="max-width:220px">${esc(b.address)}</div></td><td>${b.active ? `<span class="chip good">ใช้งาน</span>` : `<span class="chip">ปิดใช้งาน</span>`}</td>
      <td class="small">${thDateTime(b.lastLoginAt)}</td><td class="small">${thDateTime(b.passChangedAt)}</td>
      <td style="white-space:nowrap"><button class="btn sm" data-open="${b.id}">เปิดบัญชี</button> <button class="btn sm" data-edit="${b.id}">${icon("edit")} แก้ไข</button> <button class="btn sm" data-pw="${b.id}">${icon("key")} ตั้งรหัสใหม่</button> <button class="btn sm" data-ci="${b.id}">${icon("pin")} เช็คอิน${b.checkin.enabled ? ` <span class="chip good plain" style="padding:0 6px">เปิด</span>` : ""}</button></td></tr>`).join("")}</tbody></table>`
    : emptyBox("ยังไม่มีสาขา — กด “สร้างสาขาใหม่”", "building");
  const find = id => br.find(b => b.id === id);
  $$("[data-open]", c).forEach(b => { b.onclick = () => openBranchAsAdmin(b.dataset.open); });
  $$("[data-edit]", c).forEach(b => { b.onclick = () => branchModal(find(b.dataset.edit), br, () => self.render(c)); });
  $$("[data-ci]", c).forEach(b => { b.onclick = () => checkinConfigModal(find(b.dataset.ci), () => self.render(c)); });
  $$("[data-pw]", c).forEach(b => { b.onclick = () => { const x = find(b.dataset.pw);
    const m = openModal({ title: "ตั้งรหัสผ่านใหม่ · " + esc(x.name), body: `<div class="stack"><label class="field"><span>รหัสผ่านใหม่ของสาขา (อย่างน้อย 6 ตัว)</span>${pwInput("password", "", "new-password")}</label><label class="field"><span>ยืนยันรหัสผ่าน</span>${pwInput("confirm", "", "new-password")}</label><div class="warn-box">ทุกอุปกรณ์ที่เข้าสาขานี้อยู่จะถูกออกจากระบบทันที</div></div>`, foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>บันทึกรหัสใหม่</button>` });
    bindPwEyes(m.el);
    const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const f = formData(m.el); if (f.password !== f.confirm) throw new Error("ยืนยันรหัสผ่านไม่ตรงกัน"); await api("POST", "/api/admin/branches/" + x.id + "/password", { password: f.password }); m.close(); toast("ตั้งรหัสผ่านใหม่ให้ " + x.name + " แล้ว"); self.render(c); }).catch(() => {}); }; });
  const order = async (i, d) => { const ids = br.map(x => x.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; await api("POST", "/api/admin/branches/x/order", { ids }); self.render(c); };
  $$("[data-up]", c).forEach(b => { b.onclick = () => order(+b.dataset.up, -1); }); $$("[data-dn]", c).forEach(b => { b.onclick = () => order(+b.dataset.dn, 1); });
} };
function checkinConfigModal(b, after) {
  const k = b.checkin; const link = location.origin + location.pathname + "#/checkin/" + b.id;
  const m = openModal({ title: "ตั้งค่าเช็คอิน · " + esc(b.name), size: "lg", body: `<label class="check" style="margin-bottom:14px"><input type="checkbox" name="enabled" ${k.enabled ? "checked" : ""}> <b>เปิดระบบเช็คอินเข้า-ออกงานของสาขานี้</b></label>
    <div class="section-t">พิกัดร้าน</div><div class="grid g3"><label class="field"><span>ละติจูด (Latitude)</span><input class="input num" name="lat" value="${k.lat == null ? "" : k.lat}" inputmode="decimal" placeholder="เช่น 18.788343"></label>
      <label class="field"><span>ลองจิจูด (Longitude)</span><input class="input num" name="lng" value="${k.lng == null ? "" : k.lng}" inputmode="decimal" placeholder="เช่น 98.985300"></label>
      <div class="field" style="align-self:end"><button type="button" class="btn" style="width:100%" data-here>${icon("pin")} ใช้ตำแหน่งปัจจุบัน</button></div></div>
    <div class="field-hint" data-maplink style="margin-top:6px"></div><div class="field-hint">วิธีหาพิกัด: ยืนอยู่ที่ร้านแล้วกด “ใช้ตำแหน่งปัจจุบัน” หรือเปิด Google Maps → กดค้างที่ร้าน → คัดลอกตัวเลข 2 ชุด</div>
    <div class="section-t" style="margin-top:16px">กติกา</div><div class="grid g3"><label class="field"><span>ระยะห่างสูงสุดจากร้าน (เมตร)</span><input class="input num" name="radius" value="${k.radius}" inputmode="numeric"><div class="field-hint">แนะนำ 50–200 ม. (GPS มือถือคลาดเคลื่อนได้ 10–50 ม.)</div></label>
      <label class="field"><span>เวลาเข้างาน</span><input type="time" class="input" name="workStart" value="${esc(k.workStart)}"></label>
      <label class="field"><span>ผ่อนผันก่อนนับว่าสาย (นาที)</span><input class="input num" name="lateGrace" value="${k.lateGrace}" inputmode="numeric"></label>
      <label class="field"><span>ชั่วโมงทำงานต่อวัน (รวมพัก)</span><input class="input num" name="workHours" value="${k.workHours || 9}" inputmode="decimal"></label>
      <label class="field"><span>เกินเวลางานกี่นาที ถึงส่งขอ OT</span><input class="input num" name="otMin" value="${k.otMin == null ? 30 : k.otMin}" inputmode="numeric"></label></div>
    <div class="field-hint">ตัวอย่าง: เข้างาน 09:00 ทำงาน 9 ชม. = เลิกงาน 18:00 · ถ้าลงเวลาออกเลยเวลาเลิกงานตั้งแต่ “นาทีขั้นต่ำ” ขึ้นไป ระบบส่งคำขอ OT ให้เจ้าของ/ผู้จัดการ (ผู้อนุมัติการลา) อนุมัติ</div>
    <div class="info-box" style="margin-top:16px">ลิงก์เช็คอินสำหรับพนักงาน (ส่งให้เปิดบนมือถือ หรือทำ QR ติดหน้าร้าน):<div style="margin-top:4px;word-break:break-all"><b>${esc(link)}</b></div><div class="small" style="margin-top:4px">พนักงานต้องมี PIN — ตั้งได้ที่เมนู “พนักงาน” ของสาขา</div></div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn" data-copy>${icon("copy")} คัดลอกลิงก์</button><button class="btn primary" data-ok>${icon("check")} บันทึก</button>` });
  const ml = () => { const f = formData(m.el); $("[data-maplink]", m.el).innerHTML = f.lat && f.lng ? `<a href="https://www.google.com/maps?q=${encodeURIComponent(f.lat)},${encodeURIComponent(f.lng)}" target="_blank">${icon("pin", "").replace("<svg", '<svg style="width:12px;height:12px;vertical-align:-2px"')} ตรวจตำแหน่งบน Google Maps</a>` : ""; };
  $$("[name=lat],[name=lng]", m.el).forEach(i => { i.oninput = ml; }); ml();
  $("[data-copy]", m.el).onclick = () => { navigator.clipboard && navigator.clipboard.writeText(link).then(() => toast("คัดลอกลิงก์แล้ว")); };
  const here = $("[data-here]", m.el); here.onclick = () => withBtn(here, () => new Promise((res, rej) => { if (!navigator.geolocation) return rej(new Error("เบราว์เซอร์นี้ไม่รองรับ GPS"));
    navigator.geolocation.getCurrentPosition(p => { $("[name=lat]", m.el).value = p.coords.latitude.toFixed(6); $("[name=lng]", m.el).value = p.coords.longitude.toFixed(6); ml(); toast("ได้ตำแหน่งแล้ว (คลาดเคลื่อน ±" + Math.round(p.coords.accuracy) + " ม.)"); res(); },
      e => rej(new Error(e.code === 1 ? "กรุณาอนุญาตให้เว็บนี้ใช้ตำแหน่ง" : "อ่านตำแหน่งไม่ได้")), { enableHighAccuracy: true, timeout: 15000 }); })).catch(() => {});
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { const f = formData(m.el); await api("PUT", "/api/admin/branches/" + b.id + "/checkin", f); m.close(); toast("บันทึกการตั้งค่าเช็คอินแล้ว"); after(); }).catch(() => {});
}
function branchModal(b, all, after) {
  const isNew = !b; b = b || { name: "", code: "", color: COLORS[all.length % COLORS.length], phone: "", taxId: "", address: "", active: true };
  const m = openModal({ title: isNew ? "สร้างสาขาใหม่" : "แก้ไขสาขา · " + esc(b.name), size: "lg", body: `<div class="grid g2">
    <label class="field"><span>ชื่อสาขา <em>*</em></span><input class="input" name="name" value="${esc(b.name)}" placeholder="เช่น สาขาสยาม"></label>
    <label class="field"><span>รหัสสาขา (ย่อ)</span><input class="input" name="code" value="${esc(b.code)}" maxlength="6" placeholder="เช่น SY, 01"></label>
    ${(S.bizList || []).length > 1 ? `<label class="field" style="grid-column:1/-1"><span>อยู่ในธุรกิจ</span><select class="input" name="businessId">${S.bizList.map(z => opt(z.id, z.name, z.id === (b.businessId || S.biz))).join("")}</select>${!isNew ? `<div class="field-hint">ย้ายธุรกิจ = ข้อมูลของสาขานี้ไปรวมในรายงานของธุรกิจใหม่</div>` : ""}</label>` : ""}
    <label class="field"><span>เบอร์โทร</span><input class="input" name="phone" value="${esc(b.phone)}"></label>
    <label class="field"><span>เลขประจำตัวผู้เสียภาษี (ถ้าแยกจากบริษัท)</span><input class="input" name="taxId" value="${esc(b.taxId)}"></label></div>
    <label class="field" style="margin-top:14px"><span>ที่อยู่</span><textarea class="input" name="address" rows="2">${esc(b.address)}</textarea></label>
    <div style="margin-top:14px">${photoBox(b.logo || "", "รูปโปรไฟล์ / โลโก้สาขา (แสดงแทนรหัสสาขา)", false, 320)}</div>
    <label class="check pos-toggle" style="margin-top:14px"><input type="checkbox" name="posEnabled" ${b.posEnabled ? "checked" : ""}> <span><b>เปิดใช้ระบบ POS ขายหน้าร้าน</b><br><span class="muted small">มีเมนูขายหน้าร้าน ออเดอร์/คิว จอลูกค้า · ยอดขายเข้ารายรับรายวันอัตโนมัติ</span></span></label>
    <div class="field" style="margin-top:14px"><span class="small" style="display:block;margin-bottom:6px;color:var(--text-2);font-weight:500">สีประจำสาขา</span><div class="color-pick">${COLORS.map(x => `<button type="button" data-color="${x}" class="${x === b.color ? "on" : ""}" style="background:${x}"></button>`).join("")}</div></div>
    ${isNew ? `<div class="section-t" style="margin-top:18px">รหัสผ่านเข้าสาขา</div><div class="grid g2"><label class="field"><span>รหัสผ่าน (อย่างน้อย 6 ตัว) <em>*</em></span>${pwInput("password", "", "new-password")}</label><label class="field"><span>ยืนยันรหัสผ่าน <em>*</em></span>${pwInput("confirm", "", "new-password")}</label></div>
      <label class="field" style="margin-top:14px"><span>หมวด / ช่องทาง / หน่วยนับเริ่มต้น</span><select class="input" name="copyFrom">${opt("", "ใช้ค่าเริ่มต้นของระบบ (ร้านอาหาร)", !all.length)}${all.map((x, i) => opt(x.id, "คัดลอกจาก " + x.name, i === 0)).join("")}</select></label>` : ""}
    ${!isNew ? `<div class="section-t" style="margin-top:18px">อันตราย</div><div class="row wrap"><button type="button" class="btn" data-toggle>${b.active ? "ปิดใช้งานสาขา (ซ่อนจากหน้าแรก)" : "เปิดใช้งานสาขาอีกครั้ง"}</button><button type="button" class="btn danger" data-delete>${icon("trash")} ลบสาขาและข้อมูลทั้งหมด</button></div>` : ""}`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-save>${icon("check")} ${isNew ? "สร้างสาขา" : "บันทึก"}</button>` });
  bindPwEyes(m.el); const getLogo = bindPhotoBox(m.el);
  let color = b.color;
  $$("[data-color]", m.el).forEach(x => { x.onclick = () => { color = x.dataset.color; $$("[data-color]", m.el).forEach(y => y.classList.toggle("on", y === x)); }; });
  const sv = $("[data-save]", m.el);
  sv.onclick = () => withBtn(sv, async () => { const f = formData(m.el); f.color = color; f.posEnabled = $("[name=posEnabled]", m.el).checked; const lg = getLogo(); if (lg !== undefined) f.logo = lg;
    if (isNew) { if (f.password !== f.confirm) throw new Error("ยืนยันรหัสผ่านไม่ตรงกัน"); await api("POST", "/api/admin/branches", f); } else await api("PUT", "/api/admin/branches/" + b.id, f);
    m.close(); toast(isNew ? "สร้างสาขา " + f.name + " แล้ว" : "บันทึกแล้ว"); after(); }).catch(() => {});
  const tg = $("[data-toggle]", m.el); if (tg) tg.onclick = async () => { await api("PUT", "/api/admin/branches/" + b.id, { active: !b.active }); m.close(); toast("อัปเดตสถานะสาขาแล้ว"); after(); };
  const dl = $("[data-delete]", m.el); if (dl) dl.onclick = () => { m.close();
    const d = openModal({ title: "ลบสาขา " + esc(b.name), body: `<div class="err-box">การลบจะลบ <b>เอกสารบัญชี ไฟล์แนบ สต็อก พนักงาน และเงินเดือน</b> ทั้งหมดของสาขานี้ถาวร กู้คืนไม่ได้ (แนะนำให้ดาวน์โหลดไฟล์สำรองข้อมูลก่อน)</div>
      <div class="stack"><label class="field"><span>พิมพ์ชื่อสาขา “${esc(b.name)}” เพื่อยืนยัน</span><input class="input" name="confirmName"></label><label class="field"><span>รหัสผ่านผู้ดูแลของคุณ</span>${pwInput("adminPassword")}</label></div>`,
      foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn danger solid" data-ok>ลบถาวร</button>` });
    bindPwEyes(d.el);
    const ok = $("[data-ok]", d.el); ok.onclick = () => withBtn(ok, async () => { await api("DELETE", "/api/admin/branches/" + b.id, formData(d.el)); delete S.branchTokens[b.id]; saveBT(); d.close(); toast("ลบสาขาแล้ว"); after(); }).catch(() => {}); };
}
ADMIN_PAGES.lists = { title: "หมวด & ช่องทาง", state: { kind: "expense_category", bid: "" }, async render(c) {
  const br = bizBranches((await api("GET", "/api/admin/branches")).branches); const st = this.state;
  if (!br.length) { c.innerHTML = emptyBox("ธุรกิจนี้ยังไม่มีสาขา", "building"); return; }
  if (!br.some(b => b.id === st.bid)) st.bid = br[0].id;
  const synced = (await api("GET", "/api/admin/settings")).settings.lists_sync_all === "1";
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>หมวด & ช่องทาง</h2><div class="muted small">${synced ? "โหมด <b>ใช้ร่วมกันทุกสาขา (ในธุรกิจเดียวกัน)</b> — แก้ที่สาขาไหนก็มีผลทุกสาขา" : "โหมดแยกสาขา — แต่ละสาขาตั้งหมวดของตัวเอง"} · เปลี่ยนโหมดได้ที่ ตั้งค่าบริษัท & ระบบ</div></div>
    <label class="row"><span class="muted small">สาขา</span><select class="input" style="width:220px" data-bid>${br.map(b => opt(b.id, b.name, b.id === st.bid)).join("")}</select></label>
    ${br.length > 1 ? `<button class="btn" data-copystock>${icon("stock")} คัดลอกสินค้าสต็อก</button><button class="btn primary" data-copy>${icon("copy")} คัดลอกจากสาขาหนึ่งไปสาขาอื่น</button>` : ""}</div><div data-ed></div>`;
  $("[data-bid]", c).onchange = e => { st.bid = e.target.value; ADMIN_PAGES.lists.render(c); };
  if ($("[data-copy]", c)) $("[data-copy]", c).onclick = () => copyListsModal(br, st.bid, () => ADMIN_PAGES.lists.render(c));
  if ($("[data-copystock]", c)) $("[data-copystock]", c).onclick = () => copyStockModal(st.bid);
  await listsEditor($("[data-ed]", c), st.bid, S.adminToken, st);
} };
// คัดลอกหมวด / ช่องทาง / ผู้ขาย / หน่วย (และสินค้าสต็อก) จากสาขาต้นทาง ไปสาขาอื่น
/* Admin: คัดลอกสินค้าสต็อกที่เลือก ไปสาขาอื่น — คัดลอกเฉพาะรายละเอียด ไม่คัดลอกจำนวน (v2.6) */
async function copyStockModal(fromId, after, preIds) {
  let br; try { br = (await api("GET", "/api/admin/branches")).branches; } catch (e) { return toast(e.message, "bad"); }
  if (br.length < 2) return toast("มีสาขาเดียว ยังไม่มีสาขาให้คัดลอกไป", "bad");
  if (!br.some(b => b.id === fromId)) fromId = br[0].id;
  let items = [], sel = new Set();
  const m = openModal({ title: "คัดลอกสินค้าสต็อกไปสาขาอื่น", size: "lg", body: `
    <div class="info-box" style="margin-bottom:12px">คัดลอกเฉพาะ <b>รายละเอียด</b> (ชื่อ รหัส หมวด หน่วย จุดสั่งซื้อ หมายเหตุ รูป) — <b>ไม่คัดลอกจำนวนคงเหลือและต้นทุน</b> สาขาปลายทางจะเริ่มที่ 0</div>
    <label class="field"><span>จากสาขา (ต้นทาง)</span><select class="input" name="from">${br.map(b => opt(b.id, b.name, b.id === fromId)).join("")}</select></label>
    <div class="section-t row" style="margin-top:14px"><span class="grow">เลือกสินค้า <span class="muted" data-cnt></span></span><button type="button" class="btn sm" data-all>เลือกทั้งหมด</button><button type="button" class="btn sm ghost" data-none>ล้าง</button></div>
    <div class="search" style="margin-bottom:8px;max-width:none">${icon("search", "")}<input class="input" data-q placeholder="ค้นหาสินค้า"></div>
    <div class="cs-list" data-list><div class="muted small">กำลังโหลด…</div></div>
    <div class="section-t" style="margin-top:14px">ไปยังสาขา (ปลายทาง)</div><div class="row wrap" data-tgs></div>
    <label class="check" style="margin-top:12px"><input type="checkbox" name="withPhoto" checked> คัดลอกรูปสินค้าด้วย</label>
    <label class="check" style="margin-top:6px"><input type="checkbox" name="updateExisting"> ถ้าสาขาปลายทางมีสินค้าชื่อเดียวกันแล้ว ให้อัปเดตรายละเอียดตามต้นทาง (จำนวนคงเหลือไม่เปลี่ยน)</label>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("copy")} คัดลอก</button>` });
  const el = m.el;
  const drawT = () => { const f = $("[name=from]", el).value; $("[data-tgs]", el).innerHTML = br.filter(b => b.id !== f).map(b => `<label class="check chip-check"><input type="checkbox" data-tg="${b.id}" ${br.length === 2 ? "checked" : ""}> ${esc(b.name)}</label>`).join(""); };
  const drawL = () => {
    const q = $("[data-q]", el).value.trim().toLowerCase();
    const show = items.filter(i => !q || (i.name + " " + i.sku + " " + i.category).toLowerCase().includes(q));
    const cats = [...new Set(show.map(i => i.category || NOCAT))];
    $("[data-list]", el).innerHTML = !items.length ? `<div class="muted small">สาขานี้ยังไม่มีสินค้าในสต็อก</div>` : !show.length ? `<div class="muted small">ไม่พบสินค้า</div>` :
      cats.map(cn => `<div class="cs-gh">${esc(cn)}</div>` + show.filter(i => (i.category || NOCAT) === cn).map(i => `<label class="cs-item ${i.active ? "" : "off"}"><input type="checkbox" data-it="${i.id}" ${sel.has(i.id) ? "checked" : ""}><span class="grow"><b>${esc(i.name)}</b> <span class="muted small">${esc(i.unit || "")}${i.sku ? " · " + esc(i.sku) : ""}${i.active ? "" : " · ปิดใช้งาน"}${i.hasPhoto ? " · มีรูป" : ""}</span></span></label>`).join("")).join("");
    $$("[data-it]", el).forEach(c => { c.onchange = () => { c.checked ? sel.add(c.dataset.it) : sel.delete(c.dataset.it); cnt(); }; });
    cnt();
  };
  const cnt = () => { $("[data-cnt]", el).textContent = `(เลือก ${sel.size} / ${items.length})`; };
  const load = async () => { sel = new Set(preIds || []); preIds = null; $("[data-list]", el).innerHTML = `<div class="muted small">กำลังโหลด…</div>`;
    try { items = (await api("GET", "/api/admin/stock/items?branch=" + encodeURIComponent($("[name=from]", el).value))).items; } catch (e) { items = []; toast(e.message, "bad"); } drawL(); };
  $("[name=from]", el).onchange = () => { drawT(); load(); };
  $("[data-q]", el).oninput = debounce(drawL, 150);
  $("[data-all]", el).onclick = () => { const q = $("[data-q]", el).value.trim().toLowerCase(); items.filter(i => i.active && (!q || (i.name + " " + i.sku + " " + i.category).toLowerCase().includes(q))).forEach(i => sel.add(i.id)); drawL(); };
  $("[data-none]", el).onclick = () => { sel.clear(); drawL(); };
  drawT(); load();
  const ok = $("[data-ok]", el); ok.onclick = () => withBtn(ok, async () => {
    const to = $$("[data-tg]", el).filter(x => x.checked).map(x => x.dataset.tg);
    if (!sel.size) throw new Error("กรุณาเลือกสินค้าอย่างน้อย 1 รายการ");
    if (!to.length) throw new Error("กรุณาเลือกสาขาปลายทาง");
    const r = await api("POST", "/api/admin/stock/copy", { from: $("[name=from]", el).value, to, itemIds: [...sel], withPhoto: $("[name=withPhoto]", el).checked, updateExisting: $("[name=updateExisting]", el).checked });
    m.close();
    openModal({ title: `คัดลอก ${r.count} รายการจาก ${esc(r.from)} แล้ว`, body: `<table class="tbl"><thead><tr><th>สาขา</th><th class="num">เพิ่มใหม่</th><th class="num">อัปเดต</th><th class="num">ข้าม (มีอยู่แล้ว)</th></tr></thead><tbody>
      ${r.result.map(x => `<tr><td>${esc(x.branch)}</td><td class="num bold">${x.added}</td><td class="num">${x.updated}</td><td class="num muted">${x.skipped}</td></tr>`).join("")}</tbody></table>
      <div class="muted small" style="margin-top:10px">สินค้าที่เพิ่มใหม่มีจำนวนคงเหลือ 0 — สาขาปลายทางรับเข้า/ตรวจนับเองได้เลย</div>`, foot: `<button class="btn primary" data-close>ตกลง</button>` });
    if (after) after();
  }).catch(() => {});
}
function copyListsModal(br, fromId, after) {
  const m = openModal({ title: "คัดลอกหมวด & รายการ ระหว่างสาขา", size: "lg", body: `<div class="grid g2"><label class="field"><span>คัดลอกจากสาขา (ต้นทาง)</span><select class="input" name="from">${br.map(b => opt(b.id, b.name, b.id === fromId)).join("")}</select></label><div></div></div>
    <div class="section-t" style="margin-top:16px">ไปยังสาขา (ปลายทาง)</div><label class="check" style="margin-bottom:8px"><input type="checkbox" data-alltg> ทุกสาขา</label><div class="row wrap" data-tgs></div>
    <div class="section-t" style="margin-top:16px">คัดลอกอะไรบ้าง</div><div class="row wrap">${Object.keys(LIST_LABEL).map(k => `<label class="check chip-check"><input type="checkbox" data-kind="${k}" checked> ${LIST_LABEL[k]}</label>`).join("")}</div>
    <label class="check chip-check" style="margin-top:10px"><input type="checkbox" name="stockItems" checked> รายการสินค้าในสต็อก (ชื่อ รหัส หมวด หน่วย จุดสั่งซื้อ — <b>ไม่</b>คัดลอกจำนวนคงเหลือ)</label>
    <label class="check" style="margin-top:12px"><input type="checkbox" name="removeExtra"> ลบรายการในสาขาปลายทางที่ไม่มีในสาขาต้นทาง (ให้เหมือนกันทุกอย่าง)</label>
    <div class="info-box" style="margin-top:14px">ระบบจะ <b>เพิ่ม</b> รายการที่สาขาปลายทางยังไม่มี และปรับลำดับ / เครดิต / กลุ่มในงบ ให้เหมือนต้นทาง · ไม่แตะเอกสาร ยอดเงิน ยอดยกมา หรือจำนวนสต็อกของสาขาปลายทาง · สินค้าที่ชื่อซ้ำจะข้าม</div>`,
    foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>${icon("copy")} คัดลอก</button>` });
  const drawT = () => { const f = $("[name=from]", m.el).value; $("[data-tgs]", m.el).innerHTML = br.filter(b => b.id !== f).map(b => `<label class="check chip-check"><input type="checkbox" data-tg="${b.id}" ${br.length === 2 ? "checked" : ""}> ${esc(b.name)}</label>`).join(""); };
  $("[name=from]", m.el).onchange = drawT; drawT();
  $("[data-alltg]", m.el).onchange = e => $$("[data-tg]", m.el).forEach(x => { x.checked = e.target.checked; });
  const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => {
    const to = $$("[data-tg]", m.el).filter(x => x.checked).map(x => x.dataset.tg), kinds = $$("[data-kind]", m.el).filter(x => x.checked).map(x => x.dataset.kind);
    if (!to.length) throw new Error("กรุณาเลือกสาขาปลายทาง");
    const removeExtra = $("[name=removeExtra]", m.el).checked;
    if (removeExtra && !await confirmBox("ยืนยันลบรายการในสาขาปลายทางที่ไม่มีในต้นทาง?\n(เอกสารเก่ายังเก็บชื่อเดิมไว้ ไม่หาย)", { danger: true, okText: "ยืนยัน" })) return;
    const r = await api("POST", "/api/admin/lists/copy", { from: $("[name=from]", m.el).value, to, kinds, stockItems: $("[name=stockItems]", m.el).checked, removeExtra });
    m.close();
    openModal({ title: "คัดลอกจาก " + esc(r.from) + " เรียบร้อย", body: `<table class="tbl"><thead><tr><th>สาขา</th><th class="num">เพิ่มใหม่</th><th class="num">ปรับให้ตรง</th><th class="num">ลบ</th><th class="num">สินค้าสต็อกใหม่</th></tr></thead><tbody>${r.result.map(x => `<tr><td class="bold">${esc(x.branch)}</td><td class="num">${x.added}</td><td class="num">${x.updated}</td><td class="num">${x.removed}</td><td class="num">${x.stockAdded}</td></tr>`).join("")}</tbody></table>`, foot: `<button class="btn primary" data-close>ตกลง</button>` });
    after();
  }).catch(() => {});
}
ADMIN_PAGES.settings = { title: "ตั้งค่าบริษัท & ระบบ", async render(c) {
  const s = (await api("GET", "/api/admin/settings")).settings;
  const bz = curBiz(); if (bz) Object.assign(s, { company_name: bz.name, company_tax_id: bz.taxId, company_phone: bz.phone, company_address: bz.address, company_logo: bz.logo });
  let logo = s.company_logo || "";
  const inp = (k, l, h, t) => `<label class="field"><span>${l}</span><input class="input ${t === "num" ? "num" : ""}" name="${k}" value="${esc(s[k])}" ${t === "num" ? 'inputmode="decimal"' : ""}>${h ? `<div class="field-hint">${h}</div>` : ""}</label>`;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>ตั้งค่าบริษัท & ระบบ</h2></div><button class="btn primary" data-save>${icon("check")} บันทึกการตั้งค่า</button></div><form data-f class="stack" style="max-width:900px">
    <div class="card"><div class="card-h"><h3>ข้อมูลบริษัท / ร้าน${(S.bizList || []).length > 1 ? ` <span class="chip blue">ธุรกิจ: ${esc(bz.name)}</span>` : ""}</h3></div><div class="card-b"><div class="row" style="gap:16px;align-items:flex-start;margin-bottom:14px"><div class="brand-logo" style="width:64px;height:64px;font-size:22px" data-logo>${logo ? `<img src="${esc(logo)}">` : esc(initials(s.company_name))}</div>
      <div><div class="bold">โลโก้</div><div class="muted small" style="margin-bottom:8px">แสดงบนหน้าแรก เอกสาร และสลิปเงินเดือน (ไม่เกิน 1MB)</div><div class="row"><button type="button" class="btn sm" data-up>อัปโหลดโลโก้</button><button type="button" class="btn sm ghost" data-rm>ลบโลโก้</button><input type="file" accept="image/*" hidden data-file></div></div></div>
      <div class="grid g2">${inp("company_name", "ชื่อบริษัท / ร้าน")}${inp("company_tax_id", "เลขประจำตัวผู้เสียภาษี")}${inp("company_phone", "เบอร์โทร")}</div><label class="field" style="margin-top:14px"><span>ที่อยู่</span><textarea class="input" name="company_address" rows="2">${esc(s.company_address)}</textarea></label></div></div>
    <div class="card"><div class="card-h"><h3>หมวด & ช่องทาง ของสาขา</h3></div><div class="card-b"><label class="field" style="max-width:520px"><span>การใช้หมวดหมู่ / ช่องทาง / ผู้ขาย / หน่วยนับ</span><select class="input" name="lists_sync_all">${opt("1", "ใช้ร่วมกันทุกสาขา (เพิ่ม/แก้/ลบ ที่ไหนก็มีผลทุกสาขา)", s.lists_sync_all === "1")}${opt("0", "แยกแต่ละสาขา", s.lists_sync_all !== "1")}</select>
      <div class="field-hint">เปิดใช้ร่วมกันแล้ว ถ้าสาขาเดิมมีหมวดไม่ตรงกัน ให้ไปที่ “หมวด & ช่องทาง” → “คัดลอกจากสาขาหนึ่งไปสาขาอื่น” หนึ่งครั้ง</div></label></div></div>
    <div class="card"><div class="card-h"><h3>เงินเดือน / ประกันสังคม</h3></div><div class="card-b"><div class="grid g3">${inp("sso_rate", "อัตราเงินสมทบ (%)", "", "num")}${inp("sso_min", "ฐานค่าจ้างต่ำสุด (บาท)", "", "num")}${inp("sso_max", "ฐานค่าจ้างสูงสุด (บาท)", "ปี 2569–2571 = 17,500 (หักสูงสุด 875 บาท)", "num")}</div></div></div>
    <div class="card"><div class="card-h"><h3>ความปลอดภัย</h3></div><div class="card-b"><div class="grid g2">${inp("admin_idle_min", "ออกจากระบบผู้ดูแลอัตโนมัติเมื่อไม่ใช้งาน (นาที)", "5–240 นาที · และต้องใส่ User/Password ใหม่ทุกครั้งที่เปิดหน้าผู้ดูแล", "num")}${inp("branch_idle_hours", "ออกจากระบบสาขาอัตโนมัติเมื่อไม่ใช้งาน (ชั่วโมง)", "1–168 ชั่วโมง", "num")}</div></div></div>
    <div class="card"><div class="card-h"><h3>เลขที่เอกสาร</h3></div><div class="card-b"><div class="grid g3">${inp("doc_prefix_income", "คำนำหน้ารายรับ", "เช่น RE2611-0001")}${inp("doc_prefix_expense", "คำนำหน้ารายจ่าย", "เช่น EX2611-0001")}${inp("doc_prefix_invest", "คำนำหน้าสินทรัพย์", "เช่น AS2611-0001")}</div><div class="field-hint" style="margin-top:8px">เลขรันใหม่ทุกเดือน แยกตามสาขา</div></div></div></form>`;
  $("[data-up]", c).onclick = () => $("[data-file]", c).click();
  $("[data-file]", c).onchange = async e => { const f = e.target.files[0]; if (!f) return; const x = await fileToB64(f, 512); logo = x.url.startsWith("data:") ? x.url : "data:" + x.mime + ";base64," + x.data; $("[data-logo]", c).innerHTML = `<img src="${logo}">`; };
  $("[data-rm]", c).onclick = () => { logo = ""; $("[data-logo]", c).textContent = initials(s.company_name); };
  const sv = $("[data-save]", c);
  sv.onclick = () => withBtn(sv, async () => { const f = formData($("[data-f]", c)); f.company_logo = logo;
    if (bz) await api("PUT", "/api/admin/businesses/" + bz.id, { name: f.company_name, taxId: f.company_tax_id, phone: f.company_phone, address: f.company_address, kind: bz.kind, logo });
    await api("PUT", "/api/admin/settings", f); S.info = null; toast("บันทึกการตั้งค่าแล้ว"); render(); }).catch(() => {});
} };
ADMIN_PAGES.admins = { title: "ผู้ดูแลระบบ", async render(c) {
  const self = this; const ad = (await api("GET", "/api/admin/admins")).admins;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>ผู้ดูแลระบบ</h2><div class="muted small">ผู้ดูแลเข้าได้ทุกสาขาและตั้งค่าทุกอย่าง — ผู้ดูแลใหม่ต้องเปลี่ยนรหัสผ่านเมื่อเข้าครั้งแรก</div></div><button class="btn primary" data-new>${icon("plus")} เพิ่มผู้ดูแล</button></div>
    <div class="card"><table class="tbl"><thead><tr><th>ชื่อผู้ใช้</th><th>ชื่อ</th><th>สถานะ</th><th>เข้าใช้ล่าสุด</th><th></th></tr></thead><tbody>${ad.map(a => `<tr><td class="bold">${esc(a.username)} ${a.isMe ? `<span class="chip blue plain">คุณ</span>` : ""}</td><td>${esc(a.name)}</td>
      <td>${a.active ? (a.mustChange ? `<span class="chip warn">รอเปลี่ยนรหัส</span>` : `<span class="chip good">ใช้งาน</span>`) : `<span class="chip">ปิดใช้งาน</span>`}</td><td class="small">${thDateTime(a.lastLoginAt)}</td>
      <td style="white-space:nowrap">${a.isMe ? `<a class="btn sm" href="#/admin/account">เปลี่ยนรหัสของฉัน</a>` : `<button class="btn sm" data-reset="${a.id}">${icon("key")} รีเซ็ตรหัส</button> <button class="btn sm" data-tog="${a.id}">${a.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}</button> <button class="btn sm danger icon" data-del="${a.id}">${icon("trash")}</button>`}</td></tr>`).join("")}</tbody></table></div>`;
  const find = id => ad.find(a => a.id === id);
  $("[data-new]", c).onclick = () => { const m = openModal({ title: "เพิ่มผู้ดูแลระบบ", body: `<div class="stack"><label class="field"><span>ชื่อผู้ใช้ (a-z, 0-9)</span><input class="input" name="username" autocapitalize="off"></label><label class="field"><span>ชื่อที่แสดง</span><input class="input" name="name"></label><label class="field"><span>รหัสผ่านชั่วคราว (อย่างน้อย 6 ตัว)</span>${pwInput("password", "", "new-password")}</label></div>`, foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>เพิ่ม</button>` });
    bindPwEyes(m.el); const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { await api("POST", "/api/admin/admins", formData(m.el)); m.close(); toast("เพิ่มผู้ดูแลแล้ว"); self.render(c); }).catch(() => {}); };
  $$("[data-reset]", c).forEach(b => { b.onclick = () => { const a = find(b.dataset.reset); const m = openModal({ title: "รีเซ็ตรหัส · " + esc(a.username), body: `<label class="field"><span>รหัสผ่านชั่วคราวใหม่</span>${pwInput("password", "", "new-password")}</label><div class="field-hint">ผู้ดูแลคนนี้ต้องเปลี่ยนรหัสเมื่อเข้าครั้งถัดไป</div>`, foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>บันทึก</button>` });
    bindPwEyes(m.el); const ok = $("[data-ok]", m.el); ok.onclick = () => withBtn(ok, async () => { await api("PUT", "/api/admin/admins/" + a.id, { password: $("[name=password]", m.el).value }); m.close(); toast("รีเซ็ตรหัสแล้ว"); self.render(c); }).catch(() => {}); }; });
  $$("[data-tog]", c).forEach(b => { b.onclick = async () => { const a = find(b.dataset.tog); try { await api("PUT", "/api/admin/admins/" + a.id, { active: !a.active }); self.render(c); } catch (e) { toast(e.message, "bad"); } }; });
  $$("[data-del]", c).forEach(b => { b.onclick = async () => { const a = find(b.dataset.del); if (!await confirmBox("ลบผู้ดูแล " + a.username + "?", { danger: true, okText: "ลบ" })) return; try { await api("DELETE", "/api/admin/admins/" + a.id); self.render(c); } catch (e) { toast(e.message, "bad"); } }; });
} };
ADMIN_PAGES.activity = { title: "Log การใช้งาน", state: { bid: "", actor: "", kind: "" }, async render(c) {
  const st = this.state; const br = (await api("GET", "/api/admin/branches")).branches;
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>Log การใช้งาน</h2><div class="muted small">ใคร · ทำอะไร · สาขาไหน · เมื่อไร · อย่างไร (IP / อุปกรณ์ / พิกัดตอนเช็คอิน) — รวมการใส่รหัสผิดและการพยายามเข้าสาขาหรือเมนูที่ไม่มีสิทธิ์</div></div>${rangeBar()}</div>
    <div class="card"><div class="toolbar"><select class="input" style="width:200px" data-bid><option value="">ทุกสาขา + ระบบ</option>${opt("_system", "เฉพาะระบบ / Admin", st.bid === "_system")}${br.map(b => opt(b.id, b.name, b.id === st.bid)).join("")}</select>
      <select class="input" style="width:230px" data-actor></select><select class="input" style="width:210px" data-kind>${opt("", "ทุกการกระทำ")}${opt("sec", "เฉพาะความปลอดภัย (รหัสผิด / ไม่มีสิทธิ์)", st.kind === "sec")}${opt("login", "เฉพาะการเข้าสู่ระบบ", st.kind === "login")}${opt("att", "เฉพาะเช็คอิน", st.kind === "att")}</select>
      <div class="grow"></div><button class="btn sm" data-csv>${icon("download")} CSV</button></div><div class="tbl-wrap" data-tbl><div class="boot" style="height:160px"><div class="spinner"></div></div></div></div>`;
  bindRange(c, () => ADMIN_PAGES.activity.render(c));
  $("[data-bid]", c).onchange = e => { st.bid = e.target.value; ADMIN_PAGES.activity.render(c); };
  const a = (await api("GET", "/api/admin/activity?limit=5000&" + rq() + (st.bid ? "&branchId=" + st.bid : ""))).activity;
  const actors = [...new Set(a.map(x => x.actor))].sort();
  if (st.actor && !actors.includes(st.actor)) st.actor = "";
  $("[data-actor]", c).innerHTML = opt("", "ผู้ใช้ทุกคน (" + actors.length + ")") + actors.map(x => opt(x, x, x === st.actor)).join("");
  const filt = () => a.filter(x => (!st.actor || x.actor === st.actor) && (!st.kind || (st.kind === "sec" ? /fail|denied/.test(x.action) : st.kind === "login" ? /^login/.test(x.action) : /^check/.test(x.action))));
  const draw = () => { $("[data-tbl]", c).innerHTML = activityTable(filt(), true); };
  $("[data-actor]", c).onchange = e => { st.actor = e.target.value; draw(); };
  $("[data-kind]", c).onchange = e => { st.kind = e.target.value; draw(); };
  $("[data-csv]", c).onclick = () => activityCsv("log-" + S.range.from + "_" + S.range.to + ".csv", filt());
  draw();
} };
const PERM_PRESETS = {
  owner: ["ผู้จัดการ / เจ้าของ (ทุกเมนู + อนุมัติทั้งหมด)", m => Object.fromEntries(m.map(x => [x.key, "edit"])), { s: 1, l: 1, a: 1 }],
  account: ["พนักงานบัญชี", () => ({ dashboard: "view", income: "edit", expense: "edit", invest: "edit", ledger: "view", accounts: "edit", statements: "view", cards: "edit", stock: "view", settings: "view" }), {}],
  stock: ["พนักงานร้าน (สต็อกอย่างเดียว)", () => ({ stock: "edit" }), {}],
  cashier: ["แคชเชียร์ / พนักงานหน้าร้าน (POS + เบิกของ)", () => ({ pos: "edit", stock: "edit" }), {}],
  lead: ["หัวหน้างาน (ลา/เบิก/ลงเวลา)", () => ({ stock: "edit", leave: "edit", advance: "edit", attendance: "edit", employees: "view" }), {}],
  viewer: ["ดูอย่างเดียว (ทุกเมนู)", m => Object.fromEntries(m.map(x => [x.key, "view"])), {}]
};
ADMIN_PAGES.users = { title: "ผู้ใช้งาน & สิทธิ์", async render(c) {
  const self = this;
  const [{ users, menus }, { branches }] = await Promise.all([api("GET", "/api/admin/users"), api("GET", "/api/admin/branches")]);
  const bname = id => (branches.find(b => b.id === id) || {}).name || "(สาขาถูกลบ)";
  const permSummary = u => { const e = menus.filter(m => u.perms[m.key] === "edit").length, v = menus.filter(m => u.perms[m.key] === "view").length;
    if (e === menus.length) return "ทุกเมนู (แก้ไขได้)"; const names = menus.filter(m => u.perms[m.key] !== "none").map(m => m.label + (u.perms[m.key] === "view" ? " (ดู)" : ""));
    return names.length > 4 ? names.slice(0, 4).join(", ") + ` +${names.length - 4}` : names.join(", ") || "-"; };
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>ผู้ใช้งาน & สิทธิ์</h2><div class="muted small">สร้างบัญชีให้พนักงาน กำหนดสาขาที่เข้าได้ สิทธิ์แต่ละเมนู (ไม่เห็น / ดูอย่างเดียว / แก้ไขได้) และสิทธิ์อนุมัติ · ผู้ใช้ใหม่ต้องเปลี่ยนรหัสเมื่อเข้าครั้งแรก</div></div><button class="btn primary" data-new>${icon("plus")} เพิ่มผู้ใช้</button></div>
    <div class="card"><div class="tbl-wrap">${users.length ? `<table class="tbl"><thead><tr><th>ผู้ใช้</th><th>สาขาที่เข้าได้</th><th>สิทธิ์เมนู</th><th>อนุมัติ</th><th>สถานะ</th><th>เข้าใช้ล่าสุด</th><th></th></tr></thead><tbody>${users.map(u => `<tr class="click" data-id="${u.id}" style="${u.active ? "" : "opacity:.55"}">
      <td><div class="bold">${esc(u.name)}</div><div class="muted small">${esc(u.username)}</div></td><td class="small">${u.allBranches ? `<span class="chip blue plain">ทุกสาขา</span>` : u.branchIds.map(id => esc(bname(id))).join(", ")}</td>
      <td class="small" style="max-width:300px">${esc(permSummary(u))}</td><td class="small">${[u.approveStock && "สต็อก", u.approveLeave && "การลา", u.approveAdvance && "เบิกเงิน"].filter(Boolean).map(x => `<span class="chip good plain">${x}</span>`).join(" ") || "-"}</td>
      <td>${!u.active ? `<span class="chip">ปิดใช้งาน</span>` : u.mustChange ? `<span class="chip warn">รอเปลี่ยนรหัส</span>` : `<span class="chip good">ใช้งาน</span>`}</td><td class="small">${thDateTime(u.lastLoginAt)}</td><td>${icon("edit")}</td></tr>`).join("")}</tbody></table>`
      : emptyBox("ยังไม่มีผู้ใช้ — กด “เพิ่มผู้ใช้” เพื่อสร้างบัญชีให้พนักงาน", "userKey")}</div></div>
    <div class="info-box" style="margin-top:14px">ตั้งแต่เวอร์ชัน 3.9.1 พนักงานเข้าสาขาด้วย <b>ชื่อพนักงาน + PIN</b> — เปิดสิทธิ์และเลือกเมนูที่ใช้ได้ที่เมนู <b>พนักงาน</b> ของแต่ละสาขา (แก้ไขพนักงาน → สิทธิ์เข้าใช้ระบบ) · บัญชีในหน้านี้เป็นแบบเดิม ไม่ได้แสดงที่หน้าเข้าสาขาแล้ว</div>`;
  $("[data-new]", c).onclick = () => userModal(null, menus, branches, () => self.render(c));
  $$("tr[data-id]", c).forEach(tr => { tr.onclick = () => userModal(users.find(u => u.id === tr.dataset.id), menus, branches, () => self.render(c)); });
} };
function userModal(u, menus, branches, after) {
  const isNew = !u; u = u || { username: "", name: "", allBranches: false, branchIds: branches.length === 1 ? [branches[0].id] : [], perms: {}, approveStock: false, approveLeave: false, approveAdvance: false, note: "", active: true };
  const perms = { ...u.perms };
  const lv = [["none", "ไม่เห็น"], ["view", "ดูอย่างเดียว"], ["edit", "แก้ไขได้"]];
  const m = openModal({ title: isNew ? "เพิ่มผู้ใช้งาน" : "แก้ไขผู้ใช้ · " + esc(u.username), size: "xl", sticky: true, body: `<div class="grid g3">
      <label class="field"><span>ชื่อผู้ใช้ (ใช้เข้าระบบ) <em>*</em></span><input class="input" name="username" value="${esc(u.username)}" autocapitalize="off" ${isNew ? "" : "readonly"} placeholder="เช่น somchai"></label>
      <label class="field"><span>ชื่อที่แสดง</span><input class="input" name="name" value="${esc(u.name)}" placeholder="เช่น สมชาย (ครัว)"></label>
      ${isNew ? `<label class="field"><span>รหัสผ่านชั่วคราว (อย่างน้อย 6 ตัว) <em>*</em></span>${pwInput("password", "", "new-password")}</label>` : `<div class="field" style="align-self:end"><button type="button" class="btn" style="width:100%" data-reset>${icon("key")} รีเซ็ตรหัสผ่าน</button></div>`}</div>
    <div class="section-t" style="margin-top:18px">ก) สาขาที่เข้าได้</div>
    <label class="check"><input type="checkbox" name="allBranches" ${u.allBranches ? "checked" : ""}> ทุกสาขา (รวมสาขาที่สร้างใหม่ในอนาคต)</label>
    <div class="row wrap" style="margin-top:8px" data-brs>${branches.map(b => `<label class="check chip-check"><input type="checkbox" data-br="${b.id}" ${u.branchIds.includes(b.id) ? "checked" : ""}> ${esc(b.name)}</label>`).join("")}</div>
    <div class="section-t" style="margin-top:18px">ข) สิทธิ์แต่ละเมนู</div>
    <div class="row wrap" style="margin-bottom:10px"><span class="muted small">ชุดสำเร็จรูป:</span>${Object.keys(PERM_PRESETS).map(k => `<button type="button" class="btn sm" data-preset="${k}">${PERM_PRESETS[k][0]}</button>`).join("")}</div>
    <div class="perm-grid" data-perms></div>
    <div class="section-t" style="margin-top:18px">ค) สิทธิ์อนุมัติ</div>
    <div class="row wrap"><label class="check chip-check"><input type="checkbox" name="approveStock" ${u.approveStock ? "checked" : ""}> อนุมัติสต็อก (รับเข้า/เบิก/ของเสีย/ตรวจนับ)</label><label class="check chip-check"><input type="checkbox" name="approveLeave" ${u.approveLeave ? "checked" : ""}> อนุมัติการลา</label><label class="check chip-check"><input type="checkbox" name="approveAdvance" ${u.approveAdvance ? "checked" : ""}> อนุมัติเบิกเงิน (และเลือกบัญชีจ่าย)</label></div>
    <div class="field-hint" style="margin-top:6px">คนที่ไม่มีสิทธิ์อนุมัติสต็อก เมื่อเพิ่ม/ลดสต็อก รายการจะ “รออนุมัติ” และยังไม่กระทบยอด · ผู้อนุมัติจะเห็นเมนู “รออนุมัติ” พร้อมตัวเลขแจ้งเตือน</div>
    <label class="field" style="margin-top:14px"><span>หมายเหตุ</span><input class="input" name="note" value="${esc(u.note)}"></label>`,
    foot: `${isNew ? "" : `<div class="left"><button class="btn danger" data-del>${icon("trash")} ลบ</button><button class="btn" data-tog>${u.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}</button></div>`}<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-save>${icon("check")} บันทึก</button>` });
  bindPwEyes(m.el);
  const drawPerms = () => { $("[data-perms]", m.el).innerHTML = menus.map(x => `<div class="perm-row"><div class="grow">${esc(x.label)}</div><div class="seg">${lv.map(([k, l]) => `<button type="button" data-pk="${x.key}" data-pv="${k}" class="${(perms[x.key] || "none") === k ? "on " + k : ""}">${l}</button>`).join("")}</div></div>`).join("");
    $$("[data-pk]", m.el).forEach(b => { b.onclick = () => { perms[b.dataset.pk] = b.dataset.pv; drawPerms(); }; }); };
  drawPerms();
  const allB = $("[name=allBranches]", m.el); const syncB = () => { $("[data-brs]", m.el).style.opacity = allB.checked ? ".45" : ""; $$("[data-br]", m.el).forEach(x => { x.disabled = allB.checked; }); }; allB.onchange = syncB; syncB();
  $$("[data-preset]", m.el).forEach(b => { b.onclick = () => { const p = PERM_PRESETS[b.dataset.preset]; Object.keys(perms).forEach(k => delete perms[k]); Object.assign(perms, p[1](menus));
    $("[name=approveStock]", m.el).checked = !!p[2].s; $("[name=approveLeave]", m.el).checked = !!p[2].l; $("[name=approveAdvance]", m.el).checked = !!p[2].a; drawPerms(); }; });
  const sv = $("[data-save]", m.el);
  sv.onclick = () => withBtn(sv, async () => { const f = formData(m.el);
    const body = { username: f.username.trim(), name: f.name, password: f.password, allBranches: !!f.allBranches, branchIds: $$("[data-br]", m.el).filter(x => x.checked).map(x => x.dataset.br),
      perms, approveStock: !!f.approveStock, approveLeave: !!f.approveLeave, approveAdvance: !!f.approveAdvance, note: f.note };
    if (isNew) await api("POST", "/api/admin/users", body); else { delete body.password; await api("PUT", "/api/admin/users/" + u.id, body); }
    toast(isNew ? "สร้างผู้ใช้ " + body.username + " แล้ว — แจ้งรหัสชั่วคราวให้พนักงาน" : "บันทึกแล้ว"); m.close(); after(); }).catch(() => {});
  const cp = $("[data-clrpin]", m.el); if (cp) cp.onclick = async e => { e.preventDefault(); if (!await confirmBox("ลบ PIN ของ " + u.username + "?\nผู้ใช้ต้องเข้าด้วยรหัสผ่าน แล้วตั้ง PIN ใหม่", { okText: "ลบ PIN" })) return; await api("PUT", "/api/admin/users/" + u.id, { clearPin: true }); toast("ลบ PIN แล้ว"); m.close(); after(); };
  const rs = $("[data-reset]", m.el); if (rs) rs.onclick = e => { if (e) e.preventDefault(); const x = openModal({ title: "รีเซ็ตรหัส · " + esc(u.username), body: `<label class="field"><span>รหัสผ่านชั่วคราวใหม่</span>${pwInput("password", "", "new-password")}</label><div class="field-hint">ผู้ใช้จะถูกออกจากระบบ และต้องเปลี่ยนรหัสเมื่อเข้าครั้งถัดไป</div>`, foot: `<button class="btn" data-close>ยกเลิก</button><button class="btn primary" data-ok>บันทึก</button>` });
    bindPwEyes(x.el); const ok = $("[data-ok]", x.el); ok.onclick = () => withBtn(ok, async () => { await api("PUT", "/api/admin/users/" + u.id, { password: $("[name=password]", x.el).value }); x.close(); toast("รีเซ็ตรหัสแล้ว"); }).catch(() => {}); };
  const tg = $("[data-tog]", m.el); if (tg) tg.onclick = async () => { await api("PUT", "/api/admin/users/" + u.id, { active: !u.active }); m.close(); toast("อัปเดตสถานะแล้ว"); after(); };
  const dl = $("[data-del]", m.el); if (dl) dl.onclick = async () => { if (!await confirmBox("ลบผู้ใช้ " + u.username + "?\nประวัติใน Log ยังอยู่", { danger: true, okText: "ลบ" })) return; await api("DELETE", "/api/admin/users/" + u.id); m.close(); toast("ลบแล้ว"); after(); };
}
/* ---------- แจ้งเตือน LINE (Messaging API) ---------- */
ADMIN_PAGES.line = { title: "แจ้งเตือน LINE", async render(c) {
  const self = this, r = await api("GET", "/api/admin/line"), hook = location.origin + r.webhook;
  const tgName = id => { const t = r.targets.find(x => x.id === id); return t ? (t.name || (t.type === "group" ? "กลุ่ม" : t.type === "user" ? "ผู้ใช้" : "ห้อง") + " …" + t.id.slice(-6)) : ""; };
  c.innerHTML = `<div class="page-head"><div class="grow"><h2>แจ้งเตือน LINE</h2><div class="muted small">ส่งแจ้งเตือนเข้ากลุ่ม LINE ของร้านผ่าน LINE Official Account (Messaging API)</div></div></div>
    <div class="dash-grid even">
    <div class="card"><div class="card-h"><h3>1. เชื่อมต่อ LINE Official Account</h3></div><div class="card-b">
      ${r.hasToken ? `<div class="info-box ok" style="margin-bottom:10px">${icon("check")} เชื่อมต่อแล้ว (token ลงท้าย …${esc(r.tokenTail)})${r.hasSecret ? " · มี Channel secret" : " · <b>ยังไม่มี Channel secret</b>"}</div>` : ""}
      ${r.quota ? (r.quota.error ? `<div class="info-box warn-box" style="margin-bottom:10px">${esc(r.quota.error)}</div>` : `<div class="lq"><div class="row"><span class="grow">ใช้ข้อความเดือนนี้</span><b>${fmt0(r.quota.used)}${r.quota.limit ? " / " + fmt0(r.quota.limit) : ""}</b></div>${r.quota.limit ? `<i><em style="width:${Math.min(100, r.quota.used / r.quota.limit * 100)}%"></em></i>` : ""}<div class="muted small">นับตามจำนวนคนในกลุ่ม (ส่ง 1 ครั้งเข้ากลุ่ม 5 คน = 5 ข้อความ)</div></div>`) : ""}
      <label class="field"><span>Channel access token (long-lived)</span><input class="input" data-tok placeholder="${r.hasToken ? "ใส่ใหม่เฉพาะเมื่อต้องการเปลี่ยน" : "วาง token ที่นี่"}" autocomplete="off"></label>
      <label class="field"><span>Channel secret</span><input class="input" data-sec placeholder="${r.hasSecret ? "ใส่ใหม่เฉพาะเมื่อต้องการเปลี่ยน" : "วาง Channel secret ที่นี่"}" autocomplete="off"></label>
      <label class="field"><span>Webhook URL (นำไปใส่ใน LINE Developers → Messaging API → Webhook settings แล้วเปิด Use webhook)</span><div class="row"><input class="input grow" readonly value="${esc(hook)}"><button class="btn sm" data-cph>${icon("copy")}</button></div></label>
      <details class="small" style="margin-top:6px"><summary style="cursor:pointer;font-weight:600">วิธีตั้งค่าทีละขั้น</summary><ol class="line-steps">
        <li>สมัคร / เข้า <b>LINE Official Account Manager</b> (manager.line.biz) สร้างบัญชีร้าน (แพ็กฟรีได้)</li>
        <li>ในบัญชีนั้น ไปที่ <b>ตั้งค่า → Messaging API</b> กดเปิดใช้งาน (จะสร้าง Channel ใน LINE Developers ให้)</li>
        <li>เข้า <b>developers.line.biz</b> → เลือก Channel → แท็บ <b>Basic settings</b> คัดลอก <b>Channel secret</b></li>
        <li>แท็บ <b>Messaging API</b> → <b>Channel access token (long-lived)</b> กด Issue แล้วคัดลอก</li>
        <li>ในแท็บเดียวกัน ใส่ <b>Webhook URL</b> ด้านบน กด Verify แล้วเปิด <b>Use webhook</b> และเปิด <b>Allow bot to join group chats</b></li>
        <li>วาง token + secret ในหน้านี้ กดบันทึก แล้ว<b>เชิญบัญชี LINE OA เข้ากลุ่มไลน์ร้าน</b> — บอทจะทักทายและกลุ่มจะขึ้นในรายการข้อ 2</li></ol></details>
      <div class="row wrap" style="margin-top:10px"><button class="btn primary" data-lsave>${icon("check")} บันทึกการเชื่อมต่อ</button>${r.hasToken ? `<button class="btn ghost danger-t" data-lclear>ยกเลิกการเชื่อมต่อ</button>` : ""}</div></div></div>
    <div class="card"><div class="card-h"><h3>2. กลุ่ม LINE ที่บอทอยู่</h3><button class="btn sm" data-lref>${icon("history")} รีเฟรช</button></div><div class="card-b">
      ${r.targets.length ? r.targets.map(t => `<div class="list-row"><div class="grow"><b>${esc(tgName(t.id))}</b><div class="muted small">${t.type === "group" ? "กลุ่ม" : t.type === "user" ? "แชทส่วนตัว" : "ห้อง"} · พบเมื่อ ${thDateTime(t.addedAt)}</div></div><button class="btn sm" data-ltest="${t.id}">ส่งทดสอบ</button><button class="btn sm ghost danger-t" data-ldel="${t.id}">${icon("trash")}</button></div>`).join("")
        : `<div class="muted">ยังไม่พบกลุ่ม — เชิญบัญชี LINE OA ของร้านเข้ากลุ่มไลน์ (หรือพิมพ์อะไรก็ได้ในกลุ่มที่บอทอยู่) แล้วกดรีเฟรช</div>`}
      ${r.outbox.pending || r.outbox.failed ? `<div class="info-box ${r.outbox.failed ? "warn-box" : ""}" style="margin-top:10px">รอส่ง ${r.outbox.pending} รายการ${r.outbox.failed ? ` · ส่งไม่สำเร็จ ${r.outbox.failed} รายการ${r.outbox.error ? " (" + esc(r.outbox.error.slice(0, 120)) + ")" : ""} <button class="btn sm" data-lretry>ลองส่งใหม่</button>` : ""}</div>` : ""}</div></div></div>
    <div class="card" style="margin-top:14px"><div class="card-h"><h3>3. เลือกกลุ่มและเรื่องที่จะแจ้ง แยกตามสาขา</h3></div><div class="card-b">
      <div class="grid g2" style="margin-bottom:12px"><label class="field"><span>รวมแจ้งเตือนเป็นข้อความเดียว ทุก ๆ (นาที)</span><select class="input" data-batch>${[[0, "ส่งทันที (เปลืองโควต้า)"], [5, "5 นาที"], [10, "10 นาที (แนะนำ)"], [15, "15 นาที"], [30, "30 นาที"], [60, "1 ชั่วโมง"]].map(([v, l]) => opt(v, l, +v === r.batchMin)).join("")}</select></label>
        <label class="field"><span>เวลาส่งสรุปสต็อกใกล้หมด (ทุกวัน)</span><input type="time" class="input" data-stime value="${esc(r.stockTime)}"></label></div>
      <div class="tbl-wrap"><table class="tbl line-tbl"><thead><tr><th>สาขา</th><th>ส่งเข้ากลุ่ม</th>${Object.entries(r.events).map(([k, l]) => `<th class="c">${esc(l)}</th>`).join("")}<th></th></tr></thead><tbody>
        ${r.branchList.map(b => { const bc = r.branches[b.id] || { target: "", events: {} }; return `<tr data-lb="${b.id}"><td class="bold">${esc(b.name)}</td><td><select class="input sm" data-lt>${opt("", "— ไม่แจ้ง —")}${r.targets.map(t => opt(t.id, tgName(t.id), t.id === bc.target)).join("")}</select></td>
          ${Object.keys(r.events).map(k => `<td class="c"><input type="checkbox" data-le="${k}" ${(bc.events || {})[k] ? "checked" : ""}></td>`).join("")}<td><button class="btn sm ghost" data-lstock="${b.id}" title="ส่งสรุปสต็อกใกล้หมดตอนนี้">ส่งสต็อกตอนนี้</button></td></tr>`; }).join("")}</tbody></table></div>
      <div class="muted small" style="margin-top:8px">ออเดอร์ออนไลน์ = ลูกค้าสั่งเองในร้าน / สั่งกลุ่ม · ยกเลิก/คืนเงิน = บิล POS · คำขออนุมัติ = สต็อก ลา เบิกเงิน ใบสั่งซื้อ OT · สต็อกใกล้หมด = สรุปทุกเย็นจนกว่าจะเติม หรือกด “หยุดแจ้งเตือน” ที่สินค้า</div>
      <button class="btn primary" style="margin-top:12px" data-lsave2>${icon("check")} บันทึกการแจ้งเตือน</button></div></div>`;
  const rr = () => self.render(c);
  $("[data-cph]", c).onclick = () => shareLink(hook, "Webhook URL");
  $("[data-lsave]", c).onclick = e => withBtn(e.currentTarget, async () => { const tok = $("[data-tok]", c).value.trim(), sec = $("[data-sec]", c).value.trim(); if (!tok && !sec) throw new Error("กรุณาวาง token หรือ secret");
    await api("PUT", "/api/admin/line", { token: tok, secret: sec }); toast("บันทึกแล้ว"); rr(); }).catch(() => {});
  const lc = $("[data-lclear]", c); if (lc) lc.onclick = async () => { if (!await confirmBox("ยกเลิกการเชื่อมต่อ LINE? (ลบ token และ secret)", { danger: true, okText: "ยกเลิกการเชื่อมต่อ" })) return; await api("PUT", "/api/admin/line", { clearToken: true }); rr(); };
  $("[data-lref]", c).onclick = rr;
  $$("[data-ltest]", c).forEach(b => { b.onclick = () => withBtn(b, async () => { await api("POST", "/api/admin/line/test", { target: b.dataset.ltest }); toast("ส่งข้อความทดสอบแล้ว — เช็กในกลุ่มไลน์"); }).catch(() => {}); });
  $$("[data-ldel]", c).forEach(b => { b.onclick = async () => { if (!await confirmBox("ลบกลุ่มนี้ออกจากรายการ?", { danger: true, okText: "ลบ" })) return; await api("DELETE", "/api/admin/line/targets/" + b.dataset.ldel); rr(); }; });
  const lr = $("[data-lretry]", c); if (lr) lr.onclick = () => withBtn(lr, async () => { await api("POST", "/api/admin/line/retry"); toast("ลองส่งใหม่แล้ว"); rr(); }).catch(() => {});
  const collect = () => { const br = {}; $$("[data-lb]", c).forEach(tr => { const ev = {}; $$("[data-le]", tr).forEach(x => { ev[x.dataset.le] = x.checked; }); br[tr.dataset.lb] = { target: $("[data-lt]", tr).value, events: ev }; }); return br; };
  $$("[data-lt]", c).forEach(sel => { sel.onchange = () => { const tr = sel.closest("tr"), boxes = $$("[data-le]", tr); if (sel.value && !boxes.some(x => x.checked)) boxes.forEach(x => { x.checked = true; }); }; });
  $("[data-lsave2]", c).onclick = e => withBtn(e.currentTarget, async () => { await api("PUT", "/api/admin/line", { branches: collect(), batchMin: $("[data-batch]", c).value, stockTime: $("[data-stime]", c).value }); toast("บันทึกการแจ้งเตือนแล้ว"); }).catch(() => {});
  $$("[data-lstock]", c).forEach(b => { b.onclick = () => withBtn(b, async () => { await api("PUT", "/api/admin/line", { branches: collect() }); const x = await api("POST", "/api/admin/line/stock-now", { branchId: b.dataset.lstock }); toast(x.sent ? "ส่งสรุปสต็อกแล้ว" : "ไม่มีสินค้าใกล้หมด หรือยังไม่ได้ตั้งกลุ่ม/ติ๊กสต็อก"); }).catch(() => {}); });
} };
ADMIN_PAGES.backup = { title: "สำรองข้อมูล", async render(c) {
  c.innerHTML = `<div class="card" style="max-width:640px"><div class="card-h"><h3>สำรองข้อมูลทั้งระบบ</h3></div><div class="card-b stack"><p style="margin:0">ดาวน์โหลดข้อมูลทุกสาขา (เอกสารบัญชี สต็อก พนักงาน เงินเดือน การตั้งค่า) เป็นไฟล์ JSON เก็บไว้ในเครื่อง แนะนำให้ทำทุกสิ้นเดือน</p>
    <div class="info-box">Railway มีระบบ Backup ของฐานข้อมูล PostgreSQL ด้วย (แท็บ Backups ของตัวฐานข้อมูล) ใช้คู่กันจะปลอดภัยที่สุด</div>
    <div class="row wrap"><button class="btn primary" data-dl="0">${icon("download")} ดาวน์โหลด (ไม่รวมไฟล์แนบ)</button><button class="btn" data-dl="1">${icon("download")} ดาวน์โหลดรวมไฟล์แนบ (ไฟล์ใหญ่)</button></div></div></div>`;
  $$("[data-dl]", c).forEach(b => { b.onclick = () => withBtn(b, async () => { const r = await fetch("/api/admin/backup?files=" + b.dataset.dl, { headers: { Authorization: "Bearer " + S.adminToken } }); if (!r.ok) throw new Error("ดาวน์โหลดไม่สำเร็จ");
    const blob = await r.blob(); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "backup-" + today() + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast("ดาวน์โหลดไฟล์สำรองแล้ว"); }).catch(() => {}); });
} };
ADMIN_PAGES.account = { title: "เปลี่ยนรหัสผ่านของฉัน", async render(c) {
  c.innerHTML = `<div class="card" style="max-width:480px"><div class="card-h"><h3>บัญชีผู้ดูแล: ${esc(S.admin.username)}</h3></div><form class="card-b stack" data-f>
    <label class="field"><span>ชื่อผู้ใช้ (User)</span><input class="input" name="newUsername" value="${esc(S.admin.username)}" autocapitalize="off"></label>
    <label class="field"><span>รหัสผ่านปัจจุบัน</span>${pwInput("oldPassword", "", "current-password")}</label><label class="field"><span>รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</span>${pwInput("newPassword", "", "new-password")}</label><label class="field"><span>ยืนยันรหัสผ่านใหม่</span>${pwInput("confirm", "", "new-password")}</label>
    <button class="btn primary">${icon("check")} บันทึก</button></form></div>`;
  bindPwEyes(c);
  $("[data-f]", c).onsubmit = e => { e.preventDefault(); const f = formData(c); if (f.newPassword !== f.confirm) return toast("ยืนยันรหัสผ่านไม่ตรงกัน", "bad");
    withBtn($("button.primary", c), async () => { const r = await api("POST", "/api/admin/change-password", f); S.admin.username = r.username; toast("บันทึกแล้ว"); renderAdmin("account"); }).catch(() => {}); };
} };

/* ===================== router ===================== */
let rendering = false, pending = false;
async function render() {
  if (rendering) { pending = true; return; } rendering = true;
  try {
    window.onbeforeunload = null; posStopTimers();
    $("#modal-root").innerHTML = "";
    const pp = location.pathname.match(/^\/(order|online|g)\/([A-Za-z0-9]+)/);
    if (pp) { await renderPub(pp[1], pp[2]); return; }
    if (S._pubWas) { S._pubWas = false; document.body.classList.remove("pub-body"); clearInterval(S.pubTimer); }
    const parts = (location.hash.slice(1) || "/").split("/").filter(Boolean);
    // ออกจากหน้าผู้ดูแลเมื่อไหร่ ต้องใส่ User/Password ใหม่ทุกครั้ง
    const inAdmin = parts[0] === "admin" || (parts[0] === "b" && S.adminToken && S.adminBranch === parts[1]);
    if (S.adminToken && !inAdmin) await adminLogout(false);
    if (parts[0] === "admin") await renderAdmin(parts[1] || "overview", parts.slice(2));
    else if (parts[0] === "b" && parts[1]) await renderBranch(parts[1], parts[2] || "home", parts.slice(3));
    else if (parts[0] === "checkin" && parts[1]) await renderCheckin(parts[1]);
    else if (parts[0] === "display" && parts[1]) { await renderDisplay(parts[1]); return; }
    else { S.bid = null; S.binfo = null; await renderLanding(); }
    window.scrollTo(0, 0);
  } finally { rendering = false; if (pending) { pending = false; render(); } }
}
window.addEventListener("hashchange", render);
// ผู้ดูแลไม่ได้ใช้งานนานเกินกำหนด → ล็อกอัตโนมัติ (เซิร์ฟเวอร์ตรวจซ้ำอีกชั้น)
["click", "keydown"].forEach(ev => document.addEventListener(ev, () => { if (S.adminToken) S.adminLastAct = Date.now(); }, true));
setInterval(() => { if (S.adminToken && Date.now() - S.adminLastAct > (S.adminIdle || 30) * 60000) { adminLogout(false); toast("ออกจากระบบผู้ดูแลอัตโนมัติ (ไม่ได้ใช้งานนาน)", "bad"); go("#/admin"); } }, 30000);
render();
})();
