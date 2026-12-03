import { createStore, isDemo } from './store.js';
import { SETTINGS } from './defaults.js';
import { h, toast, guard, field } from './ui.js';
import { lookupView, patientView } from './views-care.js';
import { dashboardView } from './views-dashboard.js';
import { adminView } from './views-admin.js';

export const S = { store: null, user: null, settings: { ...SETTINGS }, params: [], patient: null };
const root = document.getElementById('app');
let route = 'lookup', cleanups = [], globalStops = [], uid = null, role = null, shell = null;

export const can = level => ({ user: 1, supervisor: 2, admin: 3 })[S.user?.role] >= ({ user: 1, supervisor: 2, admin: 3 })[level];
export const audit = (action, hn = '', detail = '') =>
  S.store.log({ at: new Date().toISOString(), uid: S.user.uid, name: S.user.name, action, hn, detail }).catch(e => toast('บันทึกประวัติไม่สำเร็จ: ' + e.message, true));
export const onLeave = fn => cleanups.push(fn);
export function go(to) {
  if (to !== 'patient') S.patient = null;
  route = to; render();
}

function theme() {
  const s = S.settings, r = document.documentElement.style;
  const [R, G, B] = [1, 3, 5].map(i => parseInt(s.primary.slice(i, i + 2), 16));
  r.setProperty('--primary', s.primary); r.setProperty('--accent', s.accent);
  r.setProperty('--on-primary', R * .299 + G * .587 + B * .114 > 150 ? '#111' : '#fff');
  document.title = `${s.unitName} · ${s.orgName}`;
}
const demoBar = () => isDemo && h('div', { class: 'demo' }, 'โหมดสาธิต: ข้อมูลอยู่ในเบราว์เซอร์นี้เท่านั้น ห้ามใส่ข้อมูลคนไข้จริง');
const logo = () => S.settings.logo && h('img', { src: S.settings.logo, alt: 'logo' });

function loginView() {
  const email = h('input', { type: 'email', required: true, autocomplete: 'username' });
  const pw = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
  root.replaceChildren(...[demoBar(), h('div', { class: 'login' },
    logo(), h('h2', { class: 'mt' }, S.settings.orgName), h('p', { class: 'muted' }, S.settings.unitName),
    h('form', { class: 'card', onsubmit: guard(async e => { e.preventDefault(); await S.store.login(email.value.trim(), pw.value); }) },
      field('อีเมล', email), h('div', { class: 'mt' }, field('รหัสผ่าน', pw)),
      h('button', { class: 'mt', style: 'width:100%' }, 'เข้าสู่ระบบ'),
      isDemo && h('p', { class: 'small muted' }, 'บัญชีทดลอง: user@demo.local, super@demo.local, admin@demo.local · รหัส demo1234')))].filter(Boolean));
}

function buildShell() {
  const head = h('header'), nav = h('nav'), main = h('main'), foot = h('footer');
  root.replaceChildren(...[demoBar(), head, nav, main, foot].filter(Boolean));
  shell = { head, nav, main, foot };
  drawChrome();
}
function drawChrome() {
  if (!shell) return;
  const s = S.settings, u = S.user;
  shell.head.replaceChildren(...[logo(), h('div', { class: 'org' }, h('b', {}, s.orgName), h('small', {}, s.unitName)),
    h('small', {}, `${u.name} (${u.role})`), h('button', { class: 'ghost', onclick: () => S.store.logout() }, 'ออกจากระบบ')].filter(Boolean));
  const items = [['lookup', 'ค้นหาคนไข้', 'user'], ['dashboard', 'ติดตามคุณภาพ', 'supervisor'], ['admin', 'ตั้งค่าระบบ', 'admin']];
  shell.nav.replaceChildren(...items.filter(i => can(i[2])).map(([id, label]) =>
    h('button', { class: 'ghost' + (route === id || (id === 'lookup' && route === 'patient') ? ' on' : ''), onclick: () => go(id) }, label)));
  shell.foot.textContent = s.footer || '';
}
function render() {
  cleanups.forEach(f => f()); cleanups = [];
  if (!S.user) { shell = null; return loginView(); }
  if (!shell) buildShell(); else drawChrome();
  const view = { lookup: lookupView, patient: patientView, dashboard: dashboardView, admin: adminView }[route];
  shell.main.replaceChildren();
  view(shell.main);
}

// ออกจากระบบอัตโนมัติเมื่อไม่มีการใช้งาน (เครื่องส่วนกลางในหอผู้ป่วย)
let lastActive = Date.now();
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { lastActive = Date.now(); }));
setInterval(() => { if (S.user && Date.now() - lastActive > (S.settings.idleMinutes || 15) * 60000) { S.store.logout(); toast('ออกจากระบบเนื่องจากไม่มีการใช้งาน'); } }, 15000);
addEventListener('store-error', e => toast(e.detail, true));

guard(async () => {
  S.store = await createStore();
  S.store.watchDoc('settings', 'app', d => { S.settings = { ...SETTINGS, ...d }; theme(); if (S.user) drawChrome(); else loginView(); });
  S.store.onAuth(user => {
    const changed = user?.uid !== uid || user?.role !== role;
    S.user = user; uid = user?.uid; role = user?.role;
    if (!changed) return drawChrome();
    globalStops.forEach(f => f()); globalStops = [];
    route = 'lookup'; S.patient = null; shell = null; lastActive = Date.now();
    if (user) globalStops.push(S.store.watch('parameters', list => {
      S.params = list.sort((a, b) => a.order - b.order);
      dispatchEvent(new Event('params-changed'));
    }));
    render();
  });
})();
