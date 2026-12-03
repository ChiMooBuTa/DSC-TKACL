import { S, audit, onLeave } from './app.js';
import { h, guard, fmtTime } from './ui.js';

// กัน Excel ตีความค่าเป็นสูตร
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };

export function dashboardView(main) {
  let cases = [], logs = [];
  const stats = h('div', { class: 'grid' }), kpi = h('div'), list = h('div'), logBox = h('div');
  const active = () => S.params.filter(p => p.active);

  function completeness(c) {
    const req = active().filter(p => p.required);
    return req.length ? Math.round(100 * req.filter(p => c.values?.[p.id]?.v).length / req.length) : 0;
  }
  function draw() {
    const stat = (n, label) => h('div', { class: 'card' }, h('div', { class: 'stat' }, String(n)), label);
    const avg = cases.length ? Math.round(cases.reduce((a, c) => a + completeness(c), 0) / cases.length) : 0;
    stats.replaceChildren(stat(cases.length, 'เคสทั้งหมด'), stat(cases.filter(c => c.locked).length, 'ตรวจสอบแล้ว'), stat(avg + '%', 'ความครบถ้วนเฉลี่ย (ช่องจำเป็น)'));
    const rows = active().filter(p => p.type === 'number' || p.type === 'yesno').map(p => {
      const vals = cases.map(c => c.values?.[p.id]?.v).filter(v => v != null && v !== '');
      let result = '–';
      if (vals.length && p.type === 'yesno') { const y = vals.filter(v => v === 'ใช่').length; result = `ใช่ ${(100 * y / vals.length).toFixed(1)}% (${y}/${vals.length})`; }
      else if (vals.length) result = `เฉลี่ย ${(vals.reduce((a, v) => a + Number(v), 0) / vals.length).toFixed(1)} ${p.unit}`;
      return h('tr', {}, h('td', {}, p.phase), h('td', {}, p.label), h('td', {}, String(vals.length)), h('td', {}, result));
    });
    kpi.replaceChildren(table(['ระยะ', 'ตัวชี้วัด', 'n', 'ผล'], rows));
    list.replaceChildren(table(['HN', 'เข่า', 'วันผ่าตัด', 'ศัลยแพทย์', 'ครบถ้วน', 'สถานะ'],
      [...cases].sort((a, b) => b.surgeryDate.localeCompare(a.surgeryDate)).map(c =>
        h('tr', {}, [c.hn, c.side, c.surgeryDate, c.surgeon, completeness(c) + '%', c.locked ? 'ตรวจแล้ว' : 'เปิดอยู่'].map(v => h('td', {}, v))))));
    logBox.replaceChildren(table(['เวลา', 'ผู้ใช้', 'การกระทำ', 'HN', 'รายละเอียด'],
      logs.slice(0, 50).map(l => h('tr', {}, [fmtTime(l.at), l.name, l.action, l.hn, l.detail].map(v => h('td', {}, v))))));
  }
  const table = (heads, rows) => h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, heads.map(t => h('th', {}, t)))), h('tbody', {}, rows)));

  const exportCsv = guard(async () => {
    const ps = S.params; // รวมตัวแปรที่ปิดใช้แล้ว เพื่อไม่ให้ข้อมูลเก่าหาย
    const head = ['HN', 'ข้าง', 'วันผ่าตัด', 'ศัลยแพทย์', 'ตรวจสอบโดย', ...ps.map(p => `${p.phase}: ${p.label}`)];
    const body = cases.map(c => [c.hn, c.side, c.surgeryDate, c.surgeon, c.verifiedBy, ...ps.map(p => c.values?.[p.id]?.v)]);
    const csv = '﻿' + [head, ...body].map(r => r.map(csvCell).join(',')).join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: `tka-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click(); URL.revokeObjectURL(a.href);
    await audit('ส่งออก CSV', '', `${cases.length} เคส`);
  });

  const card = (title, content, extra) => h('div', { class: 'card' }, h('div', { class: 'row' }, h('h3', { class: 'grow' }, title), extra), content);
  main.append(stats, card('ตัวชี้วัดรายตัวแปร', kpi),
    card('รายการเคส', list, h('button', { onclick: exportCsv }, 'ส่งออก CSV')),
    card('ประวัติการใช้งานล่าสุด', logBox));
  onLeave(S.store.watch('cases', l => { cases = l; draw(); }));
  onLeave(S.store.watchAudit(l => { logs = l; draw(); }));
  addEventListener('params-changed', draw);
  onLeave(() => removeEventListener('params-changed', draw));
}
