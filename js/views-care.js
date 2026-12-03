// ค้นหาด้วย HN (พิมพ์ / QR / Barcode) → ยืนยันชื่อ-สกุล → บันทึกข้อมูล
import { S, can, audit, go, onLeave } from './app.js';
import { h, toast, guard, field, select, fmtTime } from './ui.js';
import { newId } from './store.js';

const pid = hn => encodeURIComponent(hn); // HN ที่มี "/" ใช้เป็น document id ตรง ๆ ไม่ได้
const THAI_KEYS = { 'ๅ': '1', '/': '2', '-': '3', 'ภ': '4', 'ถ': '5', 'ุ': '6', 'ึ': '7', 'ค': '8', 'ต': '9', 'จ': '0' };

export function parseHN(raw, pattern) {
  let s = String(raw).trim();
  // เครื่องสแกนยิงขณะคีย์บอร์ดเป็นภาษาไทย → แปลงกลับเป็นตัวเลข
  if (/^[ๅ\/\-ภถุึคตจ]+$/.test(s) && /[ก-๙]/.test(s)) s = [...s].map(c => THAI_KEYS[c]).join('');
  if (pattern) { try { const m = s.match(new RegExp(pattern)); if (m) s = m[1] || m[0]; } catch { /* regex ผิด: ใช้ค่าดิบ */ } }
  return s.toUpperCase().replace(/\s+/g, '');
}
const norm = s => s.normalize('NFC').replace(/[\s​]+/g, '').toLowerCase()
  .replace(/^(นาย|นางสาว|นาง|น\.ส\.|mr\.?|mrs\.?|ms\.?)/, '');

export function lookupView(main) {
  const input = h('input', { class: 'hn', placeholder: 'พิมพ์ HN หรือยิง Barcode', autocomplete: 'off', 'aria-label': 'HN' });
  const result = h('div'), reader = h('div', { id: 'reader' });
  let cam = null;
  const stopCam = async () => { const c = cam; cam = null; if (c) { try { await c.stop(); c.clear(); } catch { /* ปิดไปแล้ว */ } } };
  onLeave(stopCam);

  const search = guard(async raw => {
    const hn = parseHN(raw, S.settings.hnPattern);
    input.value = hn; result.replaceChildren();
    if (!hn) return;
    if (hn.length > 30) throw new Error('HN ยาวผิดปกติ');
    const p = await S.store.get('patients', pid(hn));
    result.replaceChildren(p ? confirmCard(p) : registerCard(hn));
    result.querySelector('input')?.focus();
  });

  const scan = guard(async () => {
    if (cam) return stopCam();
    if (!window.Html5Qrcode) throw new Error('โหลดตัวอ่านกล้องไม่สำเร็จ ตรวจสอบอินเทอร์เน็ต');
    cam = new window.Html5Qrcode('reader');
    try {
      await cam.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 180 } },
        async text => { if (!cam) return; await stopCam(); search(text); });
    } catch { cam = null; throw new Error('เปิดกล้องไม่ได้ (ต้องใช้ https และอนุญาตกล้อง)'); }
  });

  main.append(h('div', { class: 'card' }, h('h2', {}, 'ค้นหาคนไข้ด้วย HN'),
    h('form', { class: 'row', onsubmit: e => { e.preventDefault(); search(input.value); } },
      h('div', { class: 'grow' }, input), h('button', {}, 'ค้นหา'),
      h('button', { type: 'button', class: 'ghost', onclick: scan }, '📷 สแกน QR / Barcode')),
    h('p', { class: 'small muted' }, 'เครื่องอ่าน Barcode แบบ USB/Bluetooth: คลิกที่ช่อง HN แล้วยิงได้เลย'),
    reader), result);
  input.focus();
}

function confirmCard(p) {
  const first = h('input', { required: true, autocomplete: 'off' }), last = h('input', { required: true, autocomplete: 'off' });
  return h('form', { class: 'card', onsubmit: guard(async e => {
    e.preventDefault();
    if (norm(first.value) !== norm(p.firstName) || norm(last.value) !== norm(p.lastName)) {
      await audit('ยืนยันตัวตนไม่ผ่าน', p.hn);
      throw new Error('ชื่อ-นามสกุลไม่ตรงกับ HN นี้ กรุณาตรวจสอบตัวผู้ป่วย');
    }
    await audit('เปิดข้อมูลคนไข้', p.hn);
    S.patient = p; go('patient');
  }) },
    h('h3', {}, `พบ HN ${p.hn} — ยืนยันตัวผู้ป่วย`),
    h('p', { class: 'muted' }, 'ให้ผู้ป่วยบอกชื่อ-นามสกุล หรืออ่านจากป้ายข้อมือ แล้วพิมพ์ (ไม่ต้องใส่คำนำหน้า)'),
    h('div', { class: 'grid' }, field('ชื่อ', first), field('นามสกุล', last)),
    h('button', { class: 'mt' }, 'ยืนยันและเปิดข้อมูล'));
}

function registerCard(hn) {
  const f = {
    firstName: h('input', { required: true }), lastName: h('input', { required: true }),
    sex: select({}, ['หญิง', 'ชาย']), birthDate: h('input', { type: 'date', required: true })
  };
  return h('form', { class: 'card', onsubmit: guard(async e => {
    e.preventDefault();
    const p = { hn, ...Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value.trim()])) };
    if (!p.firstName || !p.lastName) throw new Error('กรุณากรอกชื่อและนามสกุล');
    await S.store.create('patients', pid(hn), p);
    await audit('ลงทะเบียนคนไข้', hn);
    S.patient = p; go('patient');
  }) },
    h('h3', {}, `ไม่พบ HN ${hn} — ลงทะเบียนใหม่`),
    h('div', { class: 'grid' }, field('ชื่อ', f.firstName), field('นามสกุล', f.lastName), field('เพศ', f.sex), field('วันเกิด', f.birthDate)),
    h('button', { class: 'mt' }, 'ลงทะเบียน'));
}

export function patientView(main) {
  const p = S.patient;
  const picker = h('div', { class: 'tabs mt' }), adder = h('div'), body = h('div');
  let cases = [], caseId = null, form = null, adding = false;
  const age = p.birthDate ? Math.floor((Date.now() - new Date(p.birthDate)) / 31557600000) : '-';

  function newCaseForm() {
    const side = select({}, ['ขวา', 'ซ้าย', 'สองข้าง']), date = h('input', { type: 'date', required: true }), surgeon = h('input', { required: true });
    return h('form', { class: 'card', onsubmit: guard(async e => {
      e.preventDefault();
      const id = newId();
      await S.store.create('cases', id, { hn: p.hn, side: side.value, surgeryDate: date.value, surgeon: surgeon.value.trim(), locked: false, values: {}, createdBy: S.user.uid });
      await audit('เปิดเคสผ่าตัด', p.hn, `เข่า${side.value} ${date.value}`);
      adding = false; caseId = id; refresh();
    }) },
      h('h3', {}, 'เปิดเคส TKA ใหม่'),
      h('div', { class: 'grid' }, field('ข้างที่ผ่าตัด', side), field('วันผ่าตัด', date), field('ศัลยแพทย์', surgeon)),
      h('button', { class: 'mt' }, 'สร้างเคส'));
  }

  function refresh() {
    if (!cases.some(c => c.id === caseId)) caseId = cases[0]?.id || null;
    picker.replaceChildren(
      ...cases.map(c => h('button', { class: c.id === caseId ? '' : 'ghost', onclick: () => { if (form?.dirty() && !confirm('ยังไม่ได้บันทึก ต้องการเปลี่ยนเคส?')) return; caseId = c.id; refresh(); } },
        `เข่า${c.side} · ${c.surgeryDate}${c.locked ? ' 🔒' : ''}`)),
      h('button', { class: 'ghost', onclick: () => { adding = !adding; refresh(); } }, '+ เคสใหม่'));
    if (!adding && cases.length) adder.replaceChildren(); else if (!adder.firstChild) adder.replaceChildren(newCaseForm());
    const c = cases.find(x => x.id === caseId);
    if (!c) { body.replaceChildren(); form = null; return; }
    if (form?.id !== c.id) { form = caseForm(c, p); body.replaceChildren(form.el); } else form.update(c);
  }

  main.append(h('div', { class: 'card' },
    h('div', { class: 'row' }, h('div', { class: 'grow' }, h('h2', {}, `${p.firstName} ${p.lastName}`),
      h('div', { class: 'muted' }, `HN ${p.hn} · เพศ${p.sex} · อายุ ${age} ปี`)),
      h('button', { class: 'ghost', onclick: () => { if (!form?.dirty() || confirm('ยังไม่ได้บันทึก ต้องการปิด?')) go('lookup'); } }, 'ปิดข้อมูลคนไข้')),
    picker), adder, body);

  onLeave(S.store.watch('cases', list => { cases = list.sort((a, b) => b.surgeryDate.localeCompare(a.surgeryDate)); refresh(); }, ['hn', p.hn]));
  const onParams = () => { if (form && !form.dirty()) form = null; refresh(); };
  addEventListener('params-changed', onParams);
  onLeave(() => removeEventListener('params-changed', onParams));
}

function inputFor(p) {
  if (p.type === 'select') return select({}, [['', '— เลือก —'], ...p.options]);
  if (p.type === 'yesno') return select({}, [['', '— เลือก —'], 'ใช่', 'ไม่ใช่']);
  if (p.type === 'textarea') return h('textarea', { rows: 3, maxlength: 2000 });
  return h('input', { type: p.type === 'number' ? 'number' : p.type === 'date' ? 'date' : 'text', step: 'any', min: p.min, max: p.max, maxlength: 500 });
}

function caseForm(initial, patient) {
  let c = initial;
  const phases = S.settings.phases;
  let phase = phases.find(ph => S.params.some(p => p.active && p.phase === ph && !c.values?.[p.id]?.v)) || phases[0];
  const fields = new Map(); // id -> {param, input, wrap, meta, base, dirty}
  const tabs = h('div', { class: 'tabs' }), grid = h('div', { class: 'grid' }), status = h('div', { class: 'row' });
  const saveBtn = h('button', {}, 'บันทึกข้อมูล');
  const val = id => c.values?.[id]?.v ?? '';
  const readOnly = () => c.locked && !can('supervisor');
  const dirty = () => [...fields.values()].some(f => f.dirty);

  function drawTabs() {
    tabs.replaceChildren(...phases.map(ph => {
      const req = S.params.filter(p => p.active && p.required && p.phase === ph);
      const done = req.filter(p => val(p.id) !== '').length;
      return h('button', { type: 'button', class: ph === phase ? '' : 'ghost', onclick: () => {
        if (dirty() && !confirm('ยังไม่ได้บันทึก ต้องการเปลี่ยนระยะ?')) return;
        phase = ph; drawFields(); sync();
      } }, `${ph} ${req.length ? `(${done}/${req.length})` : ''}`);
    }));
  }
  function drawFields() {
    fields.clear();
    const list = S.params.filter(p => p.active && p.phase === phase);
    grid.replaceChildren(...list.map(p => {
      const input = inputFor(p), meta = h('div', { class: 'small muted' });
      input.value = val(p.id);
      const wrap = h('div', { class: 'field' }, field(`${p.label}${p.unit ? ` (${p.unit})` : ''}${p.required ? ' *' : ''}`, input), meta);
      const f = { param: p, input, wrap, meta, base: val(p.id), dirty: false };
      input.addEventListener('input', () => { f.dirty = input.value !== f.base; wrap.classList.toggle('dirty', f.dirty); });
      fields.set(p.id, f);
      return wrap;
    }));
    if (!list.length) grid.append(h('p', { class: 'muted' }, 'ยังไม่มีรายการข้อมูลในระยะนี้'));
  }
  // อัปเดตแบบเรียลไทม์ โดยไม่ทับช่องที่เรากำลังพิมพ์ค้างอยู่
  function sync() {
    for (const [id, f] of fields) {
      const remote = val(id), e = c.values?.[id];
      f.meta.className = 'small muted';
      f.meta.textContent = e ? `โดย ${e.byName} · ${fmtTime(e.at)}` : '';
      if (!f.dirty) { f.base = remote; f.input.value = remote; }
      else if (remote !== f.base) { f.meta.className = 'small warn'; f.meta.textContent = `⚠ ${e.byName} เพิ่งบันทึกค่า "${remote}" — ถ้ากดบันทึกจะเขียนทับ`; }
      f.input.disabled = readOnly();
    }
    saveBtn.disabled = readOnly();
    status.replaceChildren(...[h('span', { class: 'badge' + (c.locked ? ' ok' : '') }, c.locked ? `🔒 ตรวจสอบแล้วโดย ${c.verifiedBy}` : 'กำลังเก็บข้อมูล'),
      h('span', { class: 'small muted grow' }, `ศัลยแพทย์ ${c.surgeon}`),
      can('supervisor') && h('button', { type: 'button', class: 'ghost', onclick: guard(async () => {
        const locked = !c.locked;
        await S.store.update('cases', c.id, { locked, verifiedBy: locked ? S.user.name : '' });
        await audit(locked ? 'ตรวจสอบและล็อกเคส' : 'ปลดล็อกเคส', patient.hn);
      }) }, c.locked ? 'ปลดล็อก' : 'ตรวจสอบและล็อกเคส')].filter(Boolean));
    drawTabs();
  }
  const el = h('form', { class: 'card', onsubmit: guard(async e => {
    e.preventDefault();
    const changed = [...fields].filter(([, f]) => f.dirty);
    if (!changed.length) return toast('ไม่มีข้อมูลที่เปลี่ยนแปลง');
    const at = new Date().toISOString(), patch = {}, notes = [];
    for (const [id, f] of changed) {
      patch[`values.${id}`] = { v: f.input.value, by: S.user.uid, byName: S.user.name, at };
      notes.push(`${f.param.label}: "${val(id)}" → "${f.input.value}"`);
    }
    changed.forEach(([, f]) => { f.dirty = false; f.base = f.input.value; f.wrap.classList.remove('dirty'); });
    try { await S.store.update('cases', c.id, patch); }
    catch (err) { changed.forEach(([, f]) => { f.dirty = true; f.wrap.classList.add('dirty'); }); throw err; }
    await audit('บันทึกข้อมูล', patient.hn, notes.join('; ').slice(0, 1000));
    toast('บันทึกแล้ว');
  }) }, status, h('div', { class: 'mt' }, tabs), grid, h('div', { class: 'mt' }, saveBtn));

  drawFields(); sync();
  return { id: c.id, el, dirty, update(next) { c = next; sync(); } };
}
