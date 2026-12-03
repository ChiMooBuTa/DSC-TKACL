# TKA Care Tracking

ระบบจัดเก็บและติดตามข้อมูลผู้ป่วยผ่าตัดเปลี่ยนข้อเข่า (TKA) สำหรับงาน Disease Specific Care

## ทดลองใช้ (โหมดสาธิต)
เมื่อ `js/config.js` เป็น `null` ระบบจะใช้ข้อมูลจำลองในเบราว์เซอร์
เปิดผ่านเว็บเซิร์ฟเวอร์ (ดับเบิลคลิกไฟล์ไม่ได้): `python3 -m http.server 8000` แล้วเปิด http://localhost:8000

| บัญชี | Role |
|---|---|
| user@demo.local | user |
| super@demo.local | supervisor |
| admin@demo.local | admin |

รหัสผ่าน `demo1234` · คนไข้ตัวอย่าง HN `660001` ชื่อ สมหญิง ตัวอย่าง

## สิทธิ์
| งาน | user | supervisor | admin |
|---|:-:|:-:|:-:|
| ค้นหา ลงทะเบียน เปิดเคส บันทึกข้อมูล | ✓ | ✓ | ✓ |
| แก้เคสที่ล็อกแล้ว / ล็อก ปลดล็อก | | ✓ | ✓ |
| ภาพรวมคุณภาพ ประวัติการใช้งาน ส่งออก CSV | | ✓ | ✓ |
| จัดการผู้ใช้ ตัวแปร Logo ธีม | | | ✓ |

## ติดตั้งกับ Firebase
1. https://console.firebase.google.com → สร้างโปรเจกต์
2. **Authentication → Sign-in method** เปิด Email/Password
3. **Firestore Database → Create database** เลือก location `asia-southeast3` (กรุงเทพฯ) — เปลี่ยนภายหลังไม่ได้ — เลือก production mode
4. **Firestore → Rules** วางเนื้อหาจาก `firestore.rules` แล้ว Publish
5. **Project settings → Your apps → Web** คัดลอกค่า config ไปใส่ `js/config.js`
6. สร้าง admin คนแรก:
   - Authentication → Users → Add user แล้วคัดลอก **User UID**
   - Firestore → สร้าง collection `users`, Document ID = UID นั้น, ฟิลด์:
     `email` (string), `name` (string), `role` (string) = `admin`, `active` (boolean) = `true`
7. เข้าระบบด้วย admin → ตั้งค่าระบบ → ตัวแปรที่จัดเก็บ → **นำเข้าชุดตั้งต้น TKA**

## ขึ้น GitHub Pages
1. สร้าง repository แล้วอัปโหลดไฟล์ทั้งหมด (รวม `.nojekyll`)
2. Settings → Pages → Deploy from a branch → `main` / root
3. Firebase → Authentication → Settings → Authorized domains เพิ่ม `<ชื่อบัญชี>.github.io`

บัญชี GitHub Free ใช้ Pages ได้เฉพาะ repository แบบ public

### ทางเลือกที่แนะนำสำหรับใช้จริง
GitHub ระบุว่า Pages ไม่ควรใช้กับธุรกรรมที่อ่อนไหว เช่น การส่งรหัสผ่าน
แนะนำเก็บโค้ดบน GitHub แต่เผยแพร่ด้วย Firebase Hosting:
`npm i -g firebase-tools && firebase login && firebase deploy --project <project-id>`

## ก่อนใช้กับข้อมูลคนไข้จริง
- [ ] ขออนุมัติจาก IT / DPO / คณะกรรมการข้อมูลของสถาบัน (ข้อมูลสุขภาพเป็นข้อมูลอ่อนไหวตาม PDPA)
- [ ] ทีมคลินิกทบทวนตัวแปร หน่วย และช่วงค่า (ชุดตั้งต้นเป็นเพียงตัวอย่าง)
- [ ] ทดสอบ Security Rules ใน Rules Playground ด้วยทุก role
- [ ] เปิด App Check และจำกัด API key ตามโดเมน
- [ ] วางแผนสำรองข้อมูล และตรวจโควตาของแพ็กเกจ Firebase
- [ ] ห้าม commit ไฟล์ข้อมูลคนไข้หรือ CSV ขึ้น GitHub

## ข้อจำกัด
- การยืนยันชื่อ-สกุลเป็นขั้นตอนป้องกันผิดคนบนหน้าจอ ไม่ใช่การจำกัดสิทธิ์: เจ้าหน้าที่ที่ login แล้วมีสิทธิ์อ่านข้อมูลตาม Rules
- ประวัติการใช้งานบันทึกจากฝั่งเบราว์เซอร์ แก้หรือลบย้อนหลังไม่ได้ แต่ผู้ใช้ที่ดัดแปลงโค้ดอาจข้ามการบันทึกได้ หากต้องการ audit ที่เข้มงวดควรใช้ Cloud Functions
- "ลบผู้ใช้" ทำเป็นการระงับสิทธิ์ (เก็บประวัติไว้) ลบบัญชีถาวรทำใน Firebase Console
- ต้องต่ออินเทอร์เน็ต ไม่รองรับการทำงานออฟไลน์

## โครงสร้างข้อมูล
`users/{uid}` · `settings/app` · `parameters/{id}` · `patients/{HN}` · `cases/{id}` (1 การผ่าตัด = 1 เคส, ค่าอยู่ใน `values.{paramId}`) · `audit/{id}`
