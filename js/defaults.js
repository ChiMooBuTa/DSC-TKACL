// ค่าตั้งต้น (ตัวอย่าง) — ทีมคลินิกต้องทบทวนก่อนใช้จริง
export const SETTINGS = {
  orgName: 'ชื่อสถาบันของท่าน', unitName: 'TKA Disease Specific Care', footer: '', logo: '',
  primary: '#0f5c73', accent: '#d9822b', hnPattern: '', idleMinutes: 15,
  phases: ['ก่อนผ่าตัด', 'ระหว่างผ่าตัด', 'หลังผ่าตัด (ผู้ป่วยใน)', 'ติดตาม 30 วัน', 'ติดตาม 3 เดือน', 'ติดตาม 6 เดือน', 'ติดตาม 12 เดือน']
};
const [PRE, INTRA, POST, D30, M3, M6, M12] = SETTINGS.phases;
const rows = [
  [PRE, 'bmi', 'BMI', 'number', 'kg/m²', 10, 80],
  [PRE, 'asa', 'ASA class', 'select', '', 'I,II,III,IV'],
  [PRE, 'hba1c', 'HbA1c', 'number', '%', 3, 20],
  [PRE, 'hb_pre', 'Hemoglobin ก่อนผ่าตัด', 'number', 'g/dL', 3, 25],
  [PRE, 'kl', 'Kellgren-Lawrence grade', 'select', '', '1,2,3,4'],
  [PRE, 'flex_pre', 'ROM flexion', 'number', 'องศา', 0, 160],
  [PRE, 'pain_pre', 'Pain score (NRS)', 'number', '0-10', 0, 10],
  [PRE, 'oks_pre', 'Oxford Knee Score', 'number', '0-48', 0, 48],
  [INTRA, 'anes', 'ชนิดการระงับความรู้สึก', 'select', '', 'Spinal,General,Combined'],
  [INTRA, 'abx', 'ให้ยาปฏิชีวนะภายใน 60 นาทีก่อนลงมีด', 'yesno'],
  [INTRA, 'txa', 'ได้รับ Tranexamic acid', 'yesno'],
  [INTRA, 'tq', 'Tourniquet time', 'number', 'นาที', 0, 300],
  [INTRA, 'ebl', 'Estimated blood loss', 'number', 'mL', 0, 5000],
  [INTRA, 'implant', 'Implant / Lot no.', 'text'],
  [POST, 'pain_pod1', 'Pain score วันที่ 1', 'number', '0-10', 0, 10],
  [POST, 'amb24', 'ลุกเดินภายใน 24 ชั่วโมง', 'yesno'],
  [POST, 'vte', 'ได้รับการป้องกัน VTE', 'yesno'],
  [POST, 'flex_dc', 'ROM flexion วันจำหน่าย', 'number', 'องศา', 0, 160],
  [POST, 'los', 'จำนวนวันนอน', 'number', 'วัน', 0, 365],
  [POST, 'comp', 'ภาวะแทรกซ้อน (รายละเอียด)', 'textarea'],
  [D30, 'ssi', 'ติดเชื้อแผลผ่าตัด (SSI)', 'yesno'],
  [D30, 'dvt', 'เกิด DVT / PE', 'yesno'],
  [D30, 'readmit', 'กลับมานอน รพ. ซ้ำ', 'yesno'],
  [M3, 'flex_3m', 'ROM flexion', 'number', 'องศา', 0, 160],
  [M6, 'oks_6m', 'Oxford Knee Score', 'number', '0-48', 0, 48],
  [M12, 'oks_12m', 'Oxford Knee Score', 'number', '0-48', 0, 48]
];
export const PARAMS = rows.map(([phase, id, label, type, unit = '', a, b], i) => ({
  id, phase, label, type, unit, order: (i + 1) * 10, active: true, required: type !== 'textarea',
  options: type === 'select' ? a.split(',') : [],
  min: type === 'number' ? a : null, max: type === 'number' ? b : null
}));
