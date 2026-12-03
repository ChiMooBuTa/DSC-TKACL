// สร้าง DOM โดยไม่ใช้ innerHTML กับข้อมูลผู้ใช้ (กัน XSS)
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') continue;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false));
  if (attrs?.value != null) el.value = attrs.value;
  return el;
}
export function toast(msg, bad) {
  const t = h('div', { class: bad ? 'bad' : '' }, msg);
  document.getElementById('toast').append(t);
  setTimeout(() => t.remove(), 4000);
}
export const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { console.error(e); toast(e.message || 'เกิดข้อผิดพลาด', true); } };
export const field = (label, input) => h('label', {}, label, input);
export const select = (attrs, options) => h('select', attrs, options.map(o => Array.isArray(o) ? h('option', { value: o[0] }, o[1]) : h('option', { value: o }, o)));
export const fmtTime = iso => iso ? new Date(iso).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '';
