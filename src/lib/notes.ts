export type Mode = "write" | "preview";

export type Note = {
  id: string;
  body: string;
  createdAt: number;
  updatedAt: number;
};

export type Notebook = {
  v: 1;
  notes: Note[];
  activeId: string | null;
  mode: Mode;
};

export const STORAGE_KEY = "muek.notebook.v1";

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

function bangkokParts(ts: number) {
  const x = new Date(ts + 7 * 60 * 60 * 1000);
  return {
    day: x.getUTCDate(),
    month: MONTHS[x.getUTCMonth()] ?? "",
    year: x.getUTCFullYear() + 543,
    hours: x.getUTCHours(),
    minutes: x.getUTCMinutes(),
  };
}

/** Fixed calendar label — identical on the server and in the browser. */
export function formatExact(ts: number): string {
  const p = bangkokParts(ts);
  const hh = String(p.hours).padStart(2, "0");
  const mm = String(p.minutes).padStart(2, "0");
  return `${p.day} ${p.month} ${p.year} ${hh}:${mm}`;
}

export function formatEdited(ts: number, now: number): string {
  const delta = Math.max(0, now - ts);
  const min = Math.floor(delta / 60000);
  if (min < 1) return "เมื่อสักครู่";
  if (min < 60) return `${min} นาทีที่แล้ว`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} ชม.ที่แล้ว`;
  const day = Math.floor(hr / 24);
  if (day === 1) return "เมื่อวาน";
  if (day < 7) return `${day} วันที่แล้ว`;
  const p = bangkokParts(ts);
  return `${p.day} ${p.month}`;
}

export function noteTitle(body: string): string {
  const line = body.split("\n").find((l) => l.trim().length > 0) ?? "";
  const cleaned = line
    .replace(/^#{1,6}\s+/, "")
    .replace(/^[-*+]\s+(\[[ xX]\]\s+)?/, "")
    .replace(/[*_`>#]/g, "")
    .trim();
  return cleaned || "ไม่มีชื่อ";
}

export function noteExcerpt(body: string): string {
  return body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(1, 3)
    .map((l) =>
      l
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

export function noteStats(body: string): { chars: number } {
  return { chars: [...body.replace(/\s/g, "")].length };
}

export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
}

export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `n-${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`;
}

function isNote(value: unknown): value is Note {
  if (!value || typeof value !== "object") return false;
  const n = value as Note;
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
  const welcomeAt = Date.parse("2026-12-29T09:40:00+07:00");
  const listAt = Date.parse("2026-12-29T07:15:00+07:00");
  const thoughtAt = Date.parse("2026-12-27T21:05:00+07:00");
  return {
    v: 1,
    mode: "write",
    activeId: "seed-welcome",
    notes: [
      {
        id: "seed-welcome",
        createdAt: welcomeAt - 86400000,
        updatedAt: welcomeAt,
        body: [
          "# ยินดีต้อนรับสู่หมึก",
          "",
          "สมุดเล่มนี้ตั้งใจให้เงียบ — รายการโน้ตอยู่ทางซ้าย หน้ากระดาษอยู่ตรงกลาง และการค้นหาตอบทันทีที่พิมพ์",
          "",
          "บรรทัดแรกคือชื่อของโน้ต ทุกอย่างถูกเก็บไว้ในเบราว์เซอร์เครื่องนี้ ไม่มีบัญชีให้จำ",
          "",
          "ลองสลับเป็นหน้าอ่าน แล้วกลับมาแก้ต่อได้ทุกเมื่อ",
        ].join("\n"),
      },
      {
        id: "seed-list",
        createdAt: listAt,
        updatedAt: listAt,
        body: [
          "# รายการเช้านี้",
          "",
          "- [x] ชงกาแฟให้เข้มกว่าเมื่อวาน",
          "- [ ] ตอบจดหมายที่ค้างไว้",
          "- [ ] เดินสิบนาทีก่อนเปิดงาน",
          "",
          "> สิ่งที่เสร็จก่อนเที่ยง มักเป็นสิ่งที่สำคัญจริง",
          "",
          "ในหน้าอ่าน สามารถติ๊กช่องได้ ข้อความในโน้ตจะเปลี่ยนตาม",
        ].join("\n"),
      },
      {
        id: "seed-thought",
        createdAt: thoughtAt,
        updatedAt: thoughtAt,
        body: [
          "# เศษความคิด",
          "",
          "ประโยคที่ยังไม่จบก็เก็บไว้ได้ ไม่ต้องรอให้เป็นบทความ",
          "",
          "บางทีบันทึกที่ดีคือประโยคเดียวที่ไม่อยากให้หาย",
          "",
          "`พักหนึ่งแก้ว แล้วค่อยกลับมาอ่าน`",
        ].join("\n"),
      },
    ],
  };
}

export function parseNotebook(raw: string): Notebook | null {
  try {
    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== "object") return null;
    const rec = data as Partial<Notebook>;
    if (!Array.isArray(rec.notes)) return null;
    const notes = rec.notes.filter(isNote);
    const mode: Mode = rec.mode === "preview" ? "preview" : "write";
    const activeId = notes.some((n) => n.id === rec.activeId) ? (rec.activeId as string) : (notes[0]?.id ?? null);
    return { v: 1, notes, activeId, mode };
  } catch {
    return null;
  }
}

export function loadNotebook(): Notebook | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseNotebook(raw);
  } catch {
    return null;
  }
}
