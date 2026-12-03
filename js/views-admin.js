import { S, audit, onLeave } from './app.js';
import { h, toast, guard, field, select } from './ui.js';
import { newId, isDemo } from './store.js';

const ROLES = ['user', 'supervisor', 'admin'];
const TYPES = [['number', 'ตัวเลข'], ['text', 'ข้อความสั้น'], ['textarea', 'ข้อความยาว'], ['select', 'ตัวเลือก'], ['yesno', 'ใช่ / ไม่ใช่'], ['date', 'วันที่']];
let tab = 'users';

export function adminView(main) {
  const tabs = h('div', { class: 'tabs' }), body = h('div');
  let stop = () => {};
  onLeave(() => stop());
  const show = () => {
    stop(); stop = () => {};
    tabs.replaceChildren(...[['users', 'ผู้ใช้งาน'], ['params', 'ตัวแปรที่จัดเก็บ'], ['brand', 'องค์กรและธีม']].map(([id, label]) =>
      h('button', { class: id === tab ? '' : 'ghost', onclick: () => { tab = id; show(); } }, label)));
    body.replaceChildren();
    stop = ({ users, params, brand })[tab](body) || (() => {});
  };
  main.append(tabs, body);
  show();
}

function users(body) {
  const name = h('input', { required: true }), email = h('input', { type: 'email', required: true, autocomplete: 'off' });
  const pw = h('input', { type: 'password', required: true, minlength: 8, autocomplete: 'new-password' }), role = select({}, ROLES);
  const rows = h('tbody');
  body.append(
    h('form', { class: 'card', onsubmit: guard(async e => {
      e.preventDefault(); const form = e.target;
      await S.store.createUser({ name: name.value.trim(), email: email.value.trim(), password: pw.value, role: role.value });
      await audit('เพิ่มผู้ใช้', '', `${email.value} (${role.value})`);
      form.reset(); toast('เพิ่มผู้ใช้แล้ว');
    }) }, h('h3', {}, 'เพิ่มผู้ใช้'),
      h('div', { class: 'grid' }, field('ชื่อ-สกุล', name), field('อีเมล', email), field('รหัสผ่านเริ่มต้น (8 ตัวขึ้นไป)', pw), field('Role', role)),
      h('button', { class: 'mt' }, 'เพิ่มผู้ใช้')),
    h('div', { class: 'card scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['ชื่อ', 'อีเมล', 'Role', 'สถานะ', ''].map(t => h('th', {}, t)))), rows)));
  return S.store.watch('users', list => rows.replaceChildren(...list.map(u => {
    const self = u.id === S.user.uid;
    const change = guard(async (patch, note) => { await S.store.update('users', u.id, patch); await audit('แก้ไขผู้ใช้', '', `${u.email}: ${note}`); });
    return h('tr', {}, h('td', {}, u.name), h('td', {}, u.email),
      h('td', {}, select({ value: u.role, disabled: self, onchange: e => change({ role: e.target.value }, 'role ' + e.target.value) }, ROLES)),
      h('td', {}, h('span', { class: 'badge' + (u.active ? ' ok' : '') }, u.active ? 'ใช้งาน' : 'ระงับ')),
      h('td', {}, h('div', { class: 'row' },
        !self && h('button', { class: 'ghost', onclick: () => change({ active: !u.active }, u.active ? 'ระงับ' : 'เปิดใช้') }, u.active ? 'ระงับ' : 'เปิดใช้'),
        !isDemo && h('button', { class: 'ghost', onclick: guard(async () => { await S.store.resetPassword(u.email); toast('ส่งอีเมลตั้งรหัสใหม่แล้ว'); }) }, 'รีเซ็ตรหัส'))));
  })));
}

function params(body) {
  const f = {
    label: h('input', { required: true }), phase: select({}, S.settings.phases), type: select({}, TYPES), unit: h('input'),
    options: h('input', { placeholder: 'เช่น A,B,C' }), min: h('input', { type: 'number', step: 'any' }), max: h('input', { type: 'number', step: 'any' }),
    order: h('input', { type: 'number' }), required: h('input', { type: 'checkbox' })
  };
  let editing = null;
  const title = h('h3', {}, 'เพิ่มตัวแปร'), rows = h('tbody');
  const clear = () => { editing = null; form.reset(); f.type.disabled = false; title.textContent = 'เพิ่มตัวแปร'; };
  const form = h('form', { class: 'card', onsubmit: guard(async e => {
    e.preventDefault();
    const num = el => el.value === '' ? null : Number(el.value);
    const options = f.options.value.split(',').map(s => s.trim()).filter(Boolean);
    if (f.type.value === 'select' && !options.length) throw new Error('กรุณาระบุตัวเลือก');
    const id = editing || 'p' + newId();
    await S.store.set('parameters', id, {
      id, label: f.label.value.trim(), phase: f.phase.value, type: f.type.value, unit: f.unit.value.trim(), options,
      min: num(f.min), max: num(f.max), order: num(f.order) ?? (Math.max(0, ...S.params.map(p => p.order)) + 10),
      required: f.required.checked, ...(editing ? {} : { active: true })
    });
    await audit(editing ? 'แก้ไขตัวแปร' : 'เพิ่มตัวแปร', '', f.label.value);
    clear(); toast('บันทึกตัวแปรแล้ว');
  }) }, title,
    h('div', { class: 'grid' }, field('ชื่อตัวแปร', f.label), field('ระยะ', f.phase), field('ชนิด', f.type), field('หน่วย', f.unit),
      field('ตัวเลือก (คั่นด้วย ,)', f.options), field('ค่าต่ำสุด', f.min), field('ค่าสูงสุด', f.max), field('ลำดับ', f.order), field('จำเป็นต้องกรอก ', f.required)),
    h('div', { class: 'row mt' }, h('button', {}, 'บันทึก'), h('button', { type: 'button', class: 'ghost', onclick: clear }, 'ล้างฟอร์ม')));

  const seed = h('button', { class: 'ghost', onclick: guard(async () => {
    if (!confirm('นำเข้าชุดตัวแปร TKA ตั้งต้น? ค่าตั้งค่าองค์กรจะถูกรีเซ็ตด้วย')) return;
    await S.store.seedDefaults(); toast('นำเข้าแล้ว');
  }) }, 'นำเข้าชุดตั้งต้น TKA');

  const draw = () => {
    seed.hidden = isDemo || S.params.length > 0;
    rows.replaceChildren(...S.params.map(p => h('tr', {}, h('td', {}, p.phase), h('td', {}, p.label + (p.required ? ' *' : '')),
      h('td', {}, TYPES.find(t => t[0] === p.type)?.[1] || p.type),
      h('td', {}, h('span', { class: 'badge' + (p.active ? ' ok' : '') }, p.active ? 'เก็บอยู่' : 'ปิด')),
      h('td', {}, h('div', { class: 'row' },
        h('button', { class: 'ghost', onclick: () => {
          editing = p.id; title.textContent = 'แก้ไข: ' + p.label;
          for (const k of ['label', 'phase', 'type', 'unit', 'min', 'max', 'order']) f[k].value = p[k] ?? '';
          f.options.value = (p.options || []).join(','); f.required.checked = p.required; f.type.disabled = true;
          form.scrollIntoView({ behavior: 'smooth' });
        } }, 'แก้ไข'),
        h('button', { class: 'ghost', onclick: guard(async () => {
          await S.store.update('parameters', p.id, { active: !p.active });
          await audit(p.active ? 'ปิดตัวแปร' : 'เปิดตัวแปร', '', p.label);
        }) }, p.active ? 'เอาออก' : 'นำกลับ'))))));
  };
  body.append(form, h('div', { class: 'card scroll' }, h('p', { class: 'small muted' }, '“เอาออก” จะซ่อนจากหน้าบันทึก แต่ข้อมูลเดิมยังอยู่และส่งออกได้'), seed,
    h('table', {}, h('thead', {}, h('tr', {}, ['ระยะ', 'ตัวแปร', 'ชนิด', 'สถานะ', ''].map(t => h('th', {}, t)))), rows)));
  draw();
  addEventListener('params-changed', draw);
  return () => removeEventListener('params-changed', draw);
}

function brand(body) {
  const s = S.settings;
  let logo = s.logo;
  const preview = h('img', { src: logo || null, alt: '', style: 'max-height:80px;display:block' });
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', onchange: guard(async () => {
    const img = await createImageBitmap(file.files[0]);
    const k = Math.min(1, 240 / Math.max(img.width, img.height));
    const cv = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    logo = cv.toDataURL('image/png'); preview.src = logo;
  }) });
  const f = {
    orgName: h('input', { value: s.orgName, required: true }), unitName: h('input', { value: s.unitName, required: true }),
    footer: h('textarea', { value: s.footer, rows: 3, placeholder: 'ที่อยู่ / เบอร์ติดต่อ / วิสัยทัศน์' }),
    primary: h('input', { type: 'color', value: s.primary }), accent: h('input', { type: 'color', value: s.accent }),
    hnPattern: h('input', { value: s.hnPattern, placeholder: 'เว้นว่าง = ใช้ข้อความที่สแกนได้ทั้งหมด' }),
    idleMinutes: h('input', { type: 'number', min: 1, max: 240, value: s.idleMinutes }),
    phases: h('textarea', { value: s.phases.join('\n'), rows: 7 })
  };
  body.append(h('form', { class: 'card', onsubmit: guard(async e => {
    e.preventDefault();
    const data = Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value.trim()]));
    data.phases = data.phases.split('\n').map(x => x.trim()).filter(Boolean);
    data.idleMinutes = Number(data.idleMinutes) || 15;
    data.logo = logo;
    const orphan = S.params.find(p => p.active && !data.phases.includes(p.phase));
    if (orphan) throw new Error(`ยังมีตัวแปรอยู่ในระยะ "${orphan.phase}" กรุณาย้ายหรือเอาออกก่อน`);
    if (data.hnPattern) new RegExp(data.hnPattern);
    await S.store.set('settings', 'app', data);
    await audit('แก้ไขข้อมูลองค์กร/ธีม');
    toast('บันทึกแล้ว');
  }) }, h('h3', {}, 'อัตลักษณ์องค์กร'),
    h('div', { class: 'grid' }, field('ชื่อสถาบัน', f.orgName), field('ชื่อหน่วยงาน / โปรแกรม', f.unitName),
      field('สีหลัก', f.primary), field('สีเน้น', f.accent), h('div', {}, field('Logo', file), preview,
        h('button', { type: 'button', class: 'ghost mt', onclick: () => { logo = ''; preview.removeAttribute('src'); file.value = ''; } }, 'ลบ Logo')),
      field('ข้อความท้ายหน้า', f.footer)),
    h('h3', { class: 'mt' }, 'การทำงาน'),
    h('div', { class: 'grid' }, field('ระยะการดูแล (บรรทัดละ 1 ระยะ)', f.phases), field('ออกจากระบบอัตโนมัติ (นาที)', f.idleMinutes),
      field('Regex ดึง HN จาก QR (ขั้นสูง)', f.hnPattern)),
    h('button', { class: 'mt' }, 'บันทึกการตั้งค่า')));
}
