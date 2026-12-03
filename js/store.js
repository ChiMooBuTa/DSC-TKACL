// ชั้นข้อมูล: ใช้ interface เดียวกันทั้งโหมดสาธิตและ Firebase
import { firebaseConfig } from './config.js';
import { SETTINGS, PARAMS } from './defaults.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.3.0';
export const isDemo = !firebaseConfig;
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function createStore() { return isDemo ? demoStore() : firebaseStore(); }

function demoStore() {
  const KEY = 'tka-demo-v1', SES = 'tka-demo-user';
  const listeners = new Set(); let authCb = () => {};
  const seed = () => ({
    settings: { app: { ...SETTINGS } },
    parameters: Object.fromEntries(PARAMS.map(p => [p.id, p])),
    users: {
      admin: { email: 'admin@demo.local', name: 'ผู้ดูแลระบบ', role: 'admin', active: true, pw: 'demo1234' },
      sup: { email: 'super@demo.local', name: 'หัวหน้าหอผู้ป่วย', role: 'supervisor', active: true, pw: 'demo1234' },
      nurse: { email: 'user@demo.local', name: 'พยาบาลหน้างาน', role: 'user', active: true, pw: 'demo1234' }
    },
    patients: { '660001': { hn: '660001', firstName: 'สมหญิง', lastName: 'ตัวอย่าง', sex: 'หญิง', birthDate: '1958-04-12' } },
    cases: { demo1: { hn: '660001', side: 'ขวา', surgeryDate: '2026-11-20', surgeon: 'นพ.ทดสอบ', locked: false, values: {} } },
    audit: {}
  });
  const load = () => { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s); const d = seed(); localStorage.setItem(KEY, JSON.stringify(d)); return d; };
  const rows = (db, col, f) => Object.entries(db[col] || {}).map(([id, d]) => ({ id, ...d })).filter(r => !f || r[f[0]] === f[1]);
  const emit = () => listeners.forEach(fn => fn());
  const mutate = fn => { const db = load(); fn(db); localStorage.setItem(KEY, JSON.stringify(db)); emit(); };
  addEventListener('storage', e => e.key === KEY && emit()); // เรียลไทม์ข้ามแท็บ
  const listen = fn => { listeners.add(fn); fn(); return () => listeners.delete(fn); };
  const current = () => { const id = sessionStorage.getItem(SES); const u = id && load().users[id]; return u && u.active ? { uid: id, ...u } : null; };
  return {
    onAuth(cb) { authCb = cb; let last; listen(() => { const u = current(), k = JSON.stringify(u); if (k !== last) { last = k; authCb(u); } }); },
    async login(email, pw) {
      const hit = rows(load(), 'users').find(u => u.email === email && u.pw === pw && u.active);
      if (!hit) throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
      sessionStorage.setItem(SES, hit.id); emit();
    },
    async logout() { sessionStorage.removeItem(SES); emit(); },
    watch(col, cb, filter) { return listen(() => cb(rows(load(), col, filter))); },
    watchDoc(col, id, cb) { return listen(() => { const d = load()[col]?.[id]; cb(d ? { id, ...d } : null); }); },
    async get(col, id) { const d = load()[col]?.[id]; return d ? { id, ...d } : null; },
    async set(col, id, data) { mutate(db => { (db[col] ||= {})[id] = { ...db[col][id], ...data }; }); },
    async create(col, id, data) { if (load()[col]?.[id]) throw new Error('มีข้อมูลนี้อยู่แล้ว'); await this.set(col, id, data); },
    // patch รองรับ key แบบ "values.bmi"
    async update(col, id, patch) {
      mutate(db => { for (const [path, v] of Object.entries(patch)) { const k = path.split('.'); const last = k.pop(); let o = db[col][id]; for (const p of k) o = (o[p] ||= {}); o[last] = v; } });
    },
    async log(entry) { mutate(db => { (db.audit ||= {})[newId()] = entry; }); },
    watchAudit(cb) { return listen(() => cb(rows(load(), 'audit').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200))); },
    async createUser({ email, password, name, role }) {
      if (rows(load(), 'users').some(u => u.email === email)) throw new Error('อีเมลนี้มีผู้ใช้แล้ว');
      await this.set('users', newId(), { email, name, role, active: true, pw: password });
    },
    async resetPassword() { throw new Error('โหมดสาธิตไม่รองรับการส่งอีเมล'); },
    async seedDefaults() {}
  };
}

async function firebaseStore() {
  const [{ initializeApp, deleteApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(`${SDK}/firebase-${m}.js`)));
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app), db = F.getFirestore(app);
  await A.setPersistence(auth, A.browserSessionPersistence); // ปิดเบราว์เซอร์ = ออกจากระบบ
  const row = s => ({ id: s.id, ...s.data() });
  const fail = e => { console.error(e); dispatchEvent(new CustomEvent('store-error', { detail: e.message })); };
  const q = (col, f) => f ? F.query(F.collection(db, col), F.where(f[0], '==', f[1])) : F.collection(db, col);
  const ref = (col, id) => F.doc(db, col, id);
  return {
    onAuth(cb) {
      let stop = () => {};
      A.onAuthStateChanged(auth, u => {
        stop();
        if (!u) return cb(null);
        let last;
        stop = F.onSnapshot(ref('users', u.uid), s => {
          const d = s.data();
          if (!d || !d.active) { fail(new Error('บัญชีนี้ยังไม่ได้รับสิทธิ์หรือถูกระงับ')); A.signOut(auth); return; }
          const user = { uid: u.uid, ...d }, k = JSON.stringify(user);
          if (k !== last) { last = k; cb(user); }
        }, fail);
      });
    },
    async login(email, pw) { try { await A.signInWithEmailAndPassword(auth, email, pw); } catch { throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง'); } },
    logout: () => A.signOut(auth),
    watch: (col, cb, f) => F.onSnapshot(q(col, f), s => cb(s.docs.map(row)), fail),
    watchDoc: (col, id, cb) => F.onSnapshot(ref(col, id), s => cb(s.exists() ? row(s) : null), fail),
    async get(col, id) { const s = await F.getDoc(ref(col, id)); return s.exists() ? row(s) : null; },
    set: (col, id, data) => F.setDoc(ref(col, id), data, { merge: true }),
    create: (col, id, data) => F.runTransaction(db, async t => {
      if ((await t.get(ref(col, id))).exists()) throw new Error('มีข้อมูลนี้อยู่แล้ว');
      t.set(ref(col, id), data);
    }),
    update: (col, id, patch) => F.updateDoc(ref(col, id), patch),
    log: entry => F.addDoc(F.collection(db, 'audit'), { ...entry, ts: F.serverTimestamp() }),
    watchAudit: cb => F.onSnapshot(F.query(F.collection(db, 'audit'), F.orderBy('ts', 'desc'), F.limit(200)), s => cb(s.docs.map(row)), fail),
    async createUser({ email, password, name, role }) {
      // ใช้ app สำรอง เพื่อไม่ให้ admin หลุดจากระบบตอนสร้างบัญชีใหม่
      const tmp = initializeApp(firebaseConfig, 'tmp-' + newId());
      try {
        const a2 = A.initializeAuth(tmp, { persistence: A.inMemoryPersistence });
        const { user } = await A.createUserWithEmailAndPassword(a2, email, password);
        await F.setDoc(ref('users', user.uid), { email, name, role, active: true });
      } finally { await deleteApp(tmp); }
    },
    resetPassword: email => A.sendPasswordResetEmail(auth, email),
    async seedDefaults() {
      const batch = F.writeBatch(db);
      batch.set(ref('settings', 'app'), SETTINGS);
      PARAMS.forEach(p => batch.set(ref('parameters', p.id), p));
      await batch.commit();
    }
  };
}
