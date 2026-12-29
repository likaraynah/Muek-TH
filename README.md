<p align="center">
  <a href="https://likaraynah.github.io/Muek-TH/"><img src="public/favicon.svg" width="96" alt="Muek-TH logo"></a>
</p>

<h1 align="center">Muek-TH</h1>

<p align="center">
  <em>สมุดโน้ตมาร์กดาวน์ที่เงียบและมุ่งเน้น เก็บไว้ในเบราว์เซอร์เครื่องนี้</em>
</p>

<p align="center">
  <a href="https://likaraynah.github.io/Muek-TH/"><img src="https://img.shields.io/badge/Live%20Demo-Muek--TH-111111?style=flat-square" alt="Live Demo"></a>
  <img src="https://img.shields.io/badge/React-19-111111?style=flat-square" alt="React-19">
  <img src="https://img.shields.io/badge/_-TypeScript-111111?style=flat-square" alt="TypeScript">
  <img src="https://img.shields.io/badge/_-Vite-111111?style=flat-square" alt="Vite">
  <img src="https://img.shields.io/badge/_-TanStack%20Start-111111?style=flat-square" alt="TanStack Start">
</p>

<p align="center">
  <a href="https://likaraynah.github.io/Muek-TH/"><img src="assets/screenshot.png" width="880" alt="หน้า Muek-TH: รายการโน้ตทางซ้าย และหน้ากระดาษสำหรับเขียนมาร์กดาวน์ทางขวา"></a>
</p>

<p align="center">
  <strong>เขียน · ดูตัวอย่าง · ค้นหา · เก็บไว้ในเครื่อง ไม่ต้องล็อกอิน</strong>
</p>

---

## คืออะไร

หมึก คือสมุดโน้ตมาร์กดาวน์ภาษาไทยที่ออกแบบให้เงียบ รายการโน้ตอยู่ทางซ้าย หน้ากระดาษอยู่ตรงกลาง ค้นหาได้ทันทีที่พิมพ์ และบรรทัดแรกของโน้ตคือชื่อโน้ต

A quiet, focused Thai markdown notebook that keeps your notes in this browser.

## ฟีเจอร์

- สร้าง แก้ไข และลบโน้ต ก่อนลบจะมีหน้าต่างถามยืนยัน
- รายการโน้ตเรียงตามเวลาที่แก้ไขล่าสุด พร้อมชื่อ ตัวอย่างข้อความ และเวลาแบบภาษาไทย (เช่น "3 ชม.ที่แล้ว")
- ค้นหาโน้ตจากชื่อและเนื้อหา ตอบทันทีที่พิมพ์
- สลับโหมด **เขียน** กับ **ดูตัวอย่าง** ที่แสดงผลมาร์กดาวน์: หัวข้อ ตัวหนา ตัวเอียง โค้ด ลิงก์ รูปภาพ รายการ คำอ้างอิง และเส้นคั่น
- รายการติ๊ก `- [ ]` กดติ๊กได้ในหน้าดูตัวอย่าง ข้อความในโน้ตจะเปลี่ยนตาม
- นับจำนวนตัวอักษร (ไม่นับช่องว่าง) และบันทึกอัตโนมัติลงในเบราว์เซอร์
- ทางลัดแป้นพิมพ์ เช่น `Ctrl N` โน้ตใหม่, `/` ค้นหา, `Ctrl \` สลับโหมด และ `?` เปิดรายการทางลัด
- ใช้บนมือถือได้ รายการโน้ตเต็มจอ แตะโน้ตเพื่อเปิด แล้วกดลูกศรย้อนกลับเพื่อกลับไปรายการ
- เปิดครั้งแรกจะมีโน้ตตัวอย่าง 3 โน้ต ถ้าลบทั้งหมดจะเป็นสมุดว่างและไม่ใส่ตัวอย่างกลับมาเอง
- ซิงก์ระหว่างแท็บที่เปิดพร้อมกันในเบราว์เซอร์เดียวกัน

## เริ่มใช้งาน

ต้องมี Node.js และ npm

```bash
git clone https://github.com/likaraynah/Muek-TH.git
cd Muek-TH
npm install
npm run dev
```

เปิด [http://localhost:8080](http://localhost:8080)

| คำสั่ง | การทำงาน |
| --- | --- |
| `npm run dev` | เปิดเซิร์ฟเวอร์สำหรับพัฒนาที่พอร์ต 8080 |
| `npm run build` | สร้างไฟล์สำหรับใช้งานจริงด้วย `vite build` แล้วรัน migration (ข้ามถ้าไม่ได้ตั้ง `DATABASE_URL`) |
| `npm run preview` | เปิดดูไฟล์ที่ build แล้วที่พอร์ต 8081 |
| `npm run typecheck` | ตรวจชนิดข้อมูลด้วย `tsc --noEmit` |
| `npm run lint` | ตรวจโค้ดด้วย ESLint |
| `npm test` | รันเทสต์ด้วย `node --test` |

## ทำงานอย่างไร

TanStack Start (React 19 + TanStack Router) + TypeScript + Vite + Tailwind CSS 4 สร้างด้วยตัวสร้างแอปของ grok.com โค้ดในรีโปนี้คือซอร์สต้นฉบับจากตัวสร้างแอปนั้น

แอปมีหน้าเดียวที่ `src/routes/index.tsx` ซึ่งแสดง `src/components/notes-app.tsx` ส่วนหน้าตาและตรรกะของโน้ตอยู่ในไฟล์นี้ และตัวแสดงผลมาร์กดาวน์อยู่ใน `src/components/markdown-view.tsx`

โน้ต โน้ตที่เปิดอยู่ และโหมดเขียน/ดูตัวอย่าง เก็บรวมกันใน `localStorage` ที่คีย์ `muek.notebook.v1` ตอนโหลด ข้อมูลจะถูกตรวจรูปแบบ โน้ตที่รูปแบบไม่ถูกต้องจะถูกข้าม ไม่ต้องใช้เซิร์ฟเวอร์หรือฐานข้อมูล ระบบล็อกอินและฐานข้อมูลที่ติดมากับโครงของตัวสร้างแอปถูกปิดไว้ (`VITE_AUTH_ENABLED` เป็น `false`)

ตัวแสดงผลมาร์กดาวน์เขียนขึ้นเองแบบเบา ๆ รองรับเฉพาะไวยากรณ์ที่ใช้บ่อย และลิงก์หรือรูปภาพต้องขึ้นต้นด้วย `http://` หรือ `https://`

หน้าเว็บเผยแพร่บน GitHub Pages จาก branch `gh-pages` โดย build ซอร์สนี้เป็นเว็บแบบ static สำหรับ path `/Muek-TH/`

## FAQ

**ข้อมูลซิงก์ข้ามเครื่องไหม**
ไม่ซิงก์ ข้อมูลอยู่ในเบราว์เซอร์ของเครื่องที่คุณใช้ แต่ถ้าเปิดหลายแท็บในเบราว์เซอร์เดียวกัน โน้ตจะอัปเดตตามกัน

**ลบโน้ตแล้วกู้คืนได้ไหม**
ไม่ได้ โน้ตที่ลบจะหายจากเครื่องนี้ จึงมีหน้าต่างถามยืนยันก่อนลบทุกครั้ง

**ลบโน้ตตัวอย่างแล้ว มันจะกลับมาไหม**
ไม่กลับมา ตัวอย่างถูกใส่เฉพาะตอนที่ยังไม่เคยมีข้อมูลในเครื่อง

**ชื่อโน้ตมาจากไหน**
มาจากบรรทัดแรกที่ไม่ว่างของโน้ต ถ้ายังไม่มีข้อความ จะแสดงว่า "ไม่มีชื่อ"

---

<p align="center">
  <sub>
    <a href="https://likaraynah.github.io/likaraynah/">Portfolio</a>
    &nbsp;·&nbsp;
    <a href="https://github.com/likaraynah/Muek-TH">GitHub Repo</a>
    &nbsp;·&nbsp;
    <a href="https://github.com/likaraynah">@likaraynah</a>
  </sub>
</p>
