export type Mode = "write" | "preview";

export interface Note {
  id: string;
  body: string;
  createdAt: number;
  updatedAt: number;
}

export interface Notebook {
  v: 1;
  mode: Mode;
  activeId: string | null;
  notes: Note[];
}

/** Same key as the original app, so existing notes carry over. */
export const STORAGE_KEY = "muek.notebook.v1";

const THAI_MONTHS = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const BANGKOK_OFFSET = 7 * 60 * 60 * 1000;

function bangkokParts(ms: number) {
  const d = new Date(ms + BANGKOK_OFFSET);
  return {
    day: d.getUTCDate(),
    month: THAI_MONTHS[d.getUTCMonth()] ?? "",
    year: d.getUTCFullYear() + 543,
    hours: d.getUTCHours(),
    minutes: d.getUTCMinutes(),
  };
}

/** e.g. "29 ธ.ค. 2569 09:40" (Bangkok time, Buddhist year). */
export function formatDateTime(ms: number): string {
  const p = bangkokParts(ms);
  const hh = String(p.hours).padStart(2, "0");
  const mm = String(p.minutes).padStart(2, "0");
  return `${p.day} ${p.month} ${p.year} ${hh}:${mm}`;
}

/** Relative time in Thai, falling back to "day month" after a week. */
export function formatRelative(ms: number, now: number): string {
  const diff = Math.max(0, now - ms);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "เมื่อสักครู่";
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ชม.ที่แล้ว`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "เมื่อวาน";
  if (days < 7) return `${days} วันที่แล้ว`;
  const p = bangkokParts(ms);
  return `${p.day} ${p.month}`;
}

/** Title = first non-empty line, with markdown markers stripped. */
export function noteTitle(body: string): string {
  const first = body.split("\n").find((line) => line.trim().length > 0) ?? "";
  return (
    first
      .replace(/^#{1,6}\s+/, "")
      .replace(/^[-*+]\s+(\[[ xX]\]\s+)?/, "")
      .replace(/[*_`>#]/g, "")
      .trim() || "ไม่มีชื่อ"
  );
}

/** Preview = the next two non-empty lines after the title line. */
export function noteExcerpt(body: string): string {
  return body
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(1, 3)
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, "")
        .replace(/^>\s?/, "")
        .replace(/^[-*+]\s+(\[[ xX]\]\s+)?/, "")
        .replace(/^\d+[.)]\s+/, "")
        .replace(/[*_`]/g, "")
        .trim(),
    )
    .filter(Boolean)
    .join(" ");
}

/** Character count ignores whitespace. */
export function countChars(body: string): number {
  return [...body.replace(/\s/g, "")].length;
}

export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort(
    (a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt,
  );
}

export function newId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `n-${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`;
}

function isNote(value: unknown): value is Note {
  if (!value || typeof value !== "object") return false;
  const n = value as Record<string, unknown>;
  return (
    typeof n.id === "string" &&
    n.id.length > 0 &&
    typeof n.body === "string" &&
    typeof n.createdAt === "number" &&
    Number.isFinite(n.createdAt) &&
    typeof n.updatedAt === "number" &&
    Number.isFinite(n.updatedAt)
  );
}

export function seedNotebook(): Notebook {
  const welcome = Date.parse("2026-12-29T09:40:00+07:00");
  const list = Date.parse("2026-12-29T07:15:00+07:00");
  const thought = Date.parse("2026-12-27T21:05:00+07:00");
  return {
    v: 1,
    mode: "write",
    activeId: "seed-welcome",
    notes: [
      {
        id: "seed-welcome",
        createdAt: welcome - 86_400_000,
        updatedAt: welcome,
        body: `# ยินดีต้อนรับสู่หมึก

สมุดเล่มนี้ตั้งใจให้เงียบ — รายการโน้ตอยู่ทางซ้าย หน้ากระดาษอยู่ตรงกลาง และการค้นหาตอบทันทีที่พิมพ์

บรรทัดแรกคือชื่อของโน้ต ทุกอย่างถูกเก็บไว้ในเบราว์เซอร์เครื่องนี้ ไม่มีบัญชีให้จำ

ลองสลับเป็นหน้าอ่าน แล้วกลับมาแก้ต่อได้ทุกเมื่อ`,
      },
      {
        id: "seed-list",
        createdAt: list,
        updatedAt: list,
        body: `# รายการเช้านี้

- [x] ชงกาแฟให้เข้มกว่าเมื่อวาน
- [ ] ตอบจดหมายที่ค้างไว้
- [ ] เดินสิบนาทีก่อนเปิดงาน

> สิ่งที่เสร็จก่อนเที่ยง มักเป็นสิ่งที่สำคัญจริง

ในหน้าอ่าน สามารถติ๊กช่องได้ ข้อความในโน้ตจะเปลี่ยนตาม`,
      },
      {
        id: "seed-thought",
        createdAt: thought,
        updatedAt: thought,
        body: `# เศษความคิด

ประโยคที่ยังไม่จบก็เก็บไว้ได้ ไม่ต้องรอให้เป็นบทความ

บางทีบันทึกที่ดีคือประโยคเดียวที่ไม่อยากให้หาย

\`พักหนึ่งแก้ว แล้วค่อยกลับมาอ่าน\``,
      },
    ],
  };
}

export function parseNotebook(raw: string): Notebook | null {
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const d = data as Record<string, unknown>;
    if (!Array.isArray(d.notes)) return null;
    const notes = d.notes.filter(isNote);
    const mode: Mode = d.mode === "preview" ? "preview" : "write";
    const activeId = notes.some((n) => n.id === d.activeId)
      ? (d.activeId as string)
      : (notes[0]?.id ?? null);
    return { v: 1, notes, activeId, mode };
  } catch {
    return null;
  }
}

export function loadNotebook(): Notebook | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseNotebook(raw) : null;
  } catch {
    return null;
  }
}
