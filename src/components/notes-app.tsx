import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, Eye, Keyboard, PenLine, Plus, Search, Trash2, X } from "lucide-react";
import { clsx } from "clsx";
import { MarkdownView } from "@/components/markdown-view";
import {
  STORAGE_KEY,
  formatEdited,
  formatExact,
  loadNotebook,
  noteExcerpt,
  noteStats,
  noteTitle,
  parseNotebook,
  seedNotebook,
  sortNotes,
  uid,
  type Mode,
  type Note,
  type Notebook,
} from "@/lib/notes";

type MoveDir = 1 | -1;

const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: "Ctrl N", label: "โน้ตใหม่" },
  { keys: "/", label: "โฟกัสช่องค้นหา" },
  { keys: "Ctrl \\", label: "สลับเขียนกับหน้าอ่าน" },
  { keys: "↑ ↓", label: "เลื่อนในรายการ เมื่อไม่ได้พิมพ์" },
  { keys: "J K", label: "เลื่อนในรายการเช่นกัน" },
  { keys: "Ctrl Alt ↑ ↓", label: "เปลี่ยนโน้ตขณะกำลังเขียน" },
  { keys: "Enter", label: "เปิดโน้ตที่เลือก" },
  { keys: "Ctrl Shift ⌫", label: "ลบโน้ตที่เปิดอยู่" },
  { keys: "Esc", label: "ล้างคำค้น หรือกลับไปรายการ" },
];

export function NotesApp() {
  const [data, setData] = useState<Notebook>(seedNotebook);
  const [hydrated, setHydrated] = useState(false);
  const [query, setQuery] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const [mobilePane, setMobilePane] = useState<"list" | "editor">("list");
  const [help, setHelp] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [live, setLive] = useState("");
  const [saveError, setSaveError] = useState("");
  const [focusTick, setFocusTick] = useState(0);

  const searchRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const editorScrollRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef(data);
  const queryRef = useRef(query);
  const filteredRef = useRef<Note[]>([]);
  const dialogRef = useRef(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortNotes(data.notes).filter((note) => {
      if (!q) return true;
      return `${noteTitle(note.body)}\n${note.body}`.toLowerCase().includes(q);
    });
  }, [data.notes, query]);

  const active = data.notes.find((note) => note.id === data.activeId) ?? null;

  dataRef.current = data;
  queryRef.current = query;
  filteredRef.current = filtered;
  dialogRef.current = help || confirmDelete;

  useEffect(() => {
    const stored = loadNotebook();
    if (stored) setData(stored);
    setHydrated(true);
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setSaveError("");
    } catch {
      setSaveError("บันทึกไม่สำเร็จ — พื้นที่ในเบราว์เซอร์เต็ม");
    }
  }, [data, hydrated]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      const parsed = parseNotebook(event.newValue);
      if (parsed) setData(parsed);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!active) return;
    const title = noteTitle(active.body);
    document.title = title === "ไม่มีชื่อ" ? "หมึก" : `${title} · หมึก`;
  }, [active]);

  useLayoutEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [active?.body, active?.id, data.mode]);

  useEffect(() => {
    if (focusTick === 0) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, [focusTick]);

  useEffect(() => {
    editorScrollRef.current?.scrollTo(0, 0);
  }, [active?.id]);

  function updateBody(id: string, body: string) {
    setData((current) => ({
      ...current,
      notes: current.notes.map((note) =>
        note.id === id ? { ...note, body, updatedAt: Date.now() } : note,
      ),
    }));
  }

  function createNote() {
    const id = uid();
    const stamp = Date.now();
    setData((current) => ({
      ...current,
      mode: "write",
      activeId: id,
      notes: [{ id, body: "", createdAt: stamp, updatedAt: stamp }, ...current.notes],
    }));
    setQuery("");
    setMobilePane("editor");
    setFocusTick((tick) => tick + 1);
    setLive("สร้างโน้ตใหม่แล้ว");
  }

  function toggleMode() {
    setData((current) => ({
      ...current,
      mode: current.mode === "write" ? "preview" : "write",
    }));
  }

  function setMode(mode: Mode) {
    setData((current) => ({ ...current, mode }));
  }

  function selectNote(id: string) {
    setData((current) => ({ ...current, activeId: id }));
  }

  function openActive() {
    const id = dataRef.current.activeId ?? filteredRef.current[0]?.id;
    if (!id) return;
    setData((current) => ({ ...current, activeId: id, mode: "write" }));
    setMobilePane("editor");
    setFocusTick((tick) => tick + 1);
  }

  function move(dir: MoveDir, keepEditor: boolean) {
    const list = filteredRef.current;
    if (list.length === 0) return;
    const currentId = dataRef.current.activeId;
    const index = list.findIndex((note) => note.id === currentId);
    const nextIndex =
      index === -1 ? (dir === 1 ? 0 : list.length - 1) : Math.min(list.length - 1, Math.max(0, index + dir));
    const next = list[nextIndex];
    if (!next || next.id === currentId) {
      if (!keepEditor) document.getElementById(`note-${next?.id ?? ""}`)?.focus();
      return;
    }
    setData((current) => ({ ...current, activeId: next.id }));
    if (keepEditor) {
      setFocusTick((tick) => tick + 1);
    } else {
      window.requestAnimationFrame(() => {
        document.getElementById(`note-${next.id}`)?.focus();
      });
    }
  }

  function askDelete() {
    if (!dataRef.current.activeId) return;
    setConfirmDelete(true);
  }

  function removeActive() {
    const removed = noteTitle(
      dataRef.current.notes.find((note) => note.id === dataRef.current.activeId)?.body ?? "",
    );
    setData((current) => {
      const ordered = sortNotes(current.notes);
      const index = ordered.findIndex((note) => note.id === current.activeId);
      const notes = current.notes.filter((note) => note.id !== current.activeId);
      const neighbor = ordered[index + 1] ?? ordered[index - 1];
      const activeId = neighbor && notes.some((note) => note.id === neighbor.id) ? neighbor.id : (notes[0]?.id ?? null);
      return { ...current, notes, activeId };
    });
    setConfirmDelete(false);
    setMobilePane("list");
    setLive(`ลบ “${removed}” แล้ว`);
  }

  function toggleTask(line: number) {
    if (!active) return;
    const lines = active.body.split("\n");
    const currentLine = lines[line];
    if (!currentLine) return;
    lines[line] = currentLine.includes("[ ]")
      ? currentLine.replace("[ ]", "[x]")
      : currentLine.replace(/\[[xX]\]/, "[ ]");
    updateBody(active.id, lines.join("\n"));
  }

  const apiRef = useRef({
    createNote,
    toggleMode,
    move,
    askDelete,
    openActive,
    clearQuery: () => setQuery(""),
    backToList: () => {
      setMobilePane("list");
      const id = dataRef.current.activeId;
      if (id) document.getElementById(`note-${id}`)?.focus();
      else searchRef.current?.focus();
    },
    openHelp: () => setHelp(true),
  });
  apiRef.current = {
    createNote,
    toggleMode,
    move,
    askDelete,
    openActive,
    clearQuery: () => setQuery(""),
    backToList: () => {
      setMobilePane("list");
      const id = dataRef.current.activeId;
      if (id) document.getElementById(`note-${id}`)?.focus();
      else searchRef.current?.focus();
    },
    openHelp: () => setHelp(true),
  };

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.isComposing || event.key === "Process") return;
      if (dialogRef.current) return;
      const meta = event.metaKey || event.ctrlKey;
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "TEXTAREA" || target?.tagName === "INPUT" || Boolean(target?.isContentEditable);
      const inSearch = target === searchRef.current;

      if (meta && event.code === "KeyN") {
        event.preventDefault();
        apiRef.current.createNote();
        return;
      }
      if (meta && event.code === "Backslash") {
        event.preventDefault();
        apiRef.current.toggleMode();
        return;
      }
      if (meta && event.shiftKey && event.code === "Backspace") {
        event.preventDefault();
        apiRef.current.askDelete();
        return;
      }
      if (meta && event.altKey && (event.code === "ArrowDown" || event.code === "ArrowUp")) {
        event.preventDefault();
        apiRef.current.move(event.code === "ArrowDown" ? 1 : -1, true);
        return;
      }
      if (event.code === "Escape") {
        if (queryRef.current) {
          event.preventDefault();
          apiRef.current.clearQuery();
          return;
        }
        if (target === editorRef.current) apiRef.current.backToList();
        return;
      }
      if (inSearch && (event.code === "ArrowDown" || event.code === "ArrowUp")) {
        event.preventDefault();
        apiRef.current.move(event.code === "ArrowDown" ? 1 : -1, false);
        return;
      }
      if (inSearch && event.code === "Enter") {
        event.preventDefault();
        apiRef.current.openActive();
        return;
      }
      if (typing) return;
      if (event.code === "Slash" && !meta && !event.altKey) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (event.code === "ArrowDown" || (event.code === "KeyJ" && !meta && !event.altKey)) {
        event.preventDefault();
        apiRef.current.move(1, false);
        return;
      }
      if (event.code === "ArrowUp" || (event.code === "KeyK" && !meta && !event.altKey)) {
        event.preventDefault();
        apiRef.current.move(-1, false);
        return;
      }
      if (event.key === "?" && !meta) {
        event.preventDefault();
        apiRef.current.openHelp();
      }
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const stampLabel = (ts: number) => (now == null ? formatExact(ts) : formatEdited(ts, now));
  const chars = active ? noteStats(active.body).chars : 0;

  return (
    <div className="flex h-dvh overflow-hidden bg-paper text-ink">
      <p className="sr-only" aria-live="polite">
        {live}
      </p>

      <aside
        aria-label="รายการโน้ต"
        className={clsx(
          "w-full shrink-0 flex-col bg-paper-deep md:flex md:w-80 md:border-r md:border-line",
          mobilePane === "editor" ? "hidden" : "flex",
        )}
      >
        <div className="px-4 pt-5 pb-3">
          <div className="flex items-center justify-between gap-3">
            <h1 className="flex items-center gap-2 font-serif text-2xl leading-none tracking-tight">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-accent" />
              หมึก
            </h1>
            <p className="text-sm text-ink-soft tabular-nums">{data.notes.length} โน้ต</p>
          </div>
          <p className="mt-2 text-sm text-ink-soft">สมุดส่วนตัวบนเครื่องนี้</p>
        </div>

        <div className="px-4 pb-3">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              openActive();
            }}
          >
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft"
              />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="ค้นหาโน้ต"
                aria-label="ค้นหาโน้ต"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                className="h-11 w-full rounded-md border border-line bg-sheet pr-12 pl-10 text-base text-ink placeholder:text-ink-soft"
              />
              {query && (
                <button
                  type="button"
                  aria-label="ล้างคำค้น"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-0 grid size-11 -translate-y-1/2 place-items-center text-ink-soft"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={createNote}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-accent text-sm font-medium text-sheet transition-opacity duration-150 hover:opacity-90 active:opacity-80"
          >
            <Plus className="size-4" />
            โน้ตใหม่
          </button>
        </div>

        <div className="pane-scroll min-h-0 flex-1 overflow-y-auto px-2" role="listbox" aria-label="โน้ต">
          {filtered.length === 0 ? (
            <div className="px-3 py-10 text-center">
              <p className="font-serif text-xl text-balance">
                {data.notes.length === 0 ? "สมุดยังว่าง" : `ไม่พบ “${query.trim()}”`}
              </p>
              <p className="mt-2 text-sm text-ink-soft">
                {data.notes.length === 0 ? "สร้างโน้ตแรก แล้วเริ่มจากบรรทัดว่าง" : "ลองคำอื่น หรือสร้างโน้ตใหม่"}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-1 pb-3">
              {filtered.map((note) => {
                const selected = note.id === data.activeId;
                const selectedInList = filtered.some((item) => item.id === data.activeId);
                const title = noteTitle(note.body);
                const excerpt = noteExcerpt(note.body);
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      id={`note-${note.id}`}
                      role="option"
                      aria-selected={selected}
                      tabIndex={selected || (!selectedInList && note.id === filtered[0]?.id) ? 0 : -1}
                      onClick={() => {
                        selectNote(note.id);
                        setMobilePane("editor");
                        if (data.mode === "write") setFocusTick((tick) => tick + 1);
                      }}
                      className={clsx(
                        "relative w-full rounded-md px-3 py-3 text-left transition-colors duration-150",
                        selected ? "bg-sheet" : "hover:bg-paper",
                      )}
                    >
                      {selected && (
                        <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-accent" />
                      )}
                      <span className="flex items-baseline gap-3">
                        <span className="min-w-0 flex-1 truncate font-serif text-lg leading-snug">{title}</span>
                        <time
                          dateTime={new Date(note.updatedAt).toISOString()}
                          title={formatExact(note.updatedAt)}
                          className="shrink-0 text-sm text-ink-soft tabular-nums"
                        >
                          {stampLabel(note.updatedAt)}
                        </time>
                      </span>
                      {excerpt && <span className="mt-1 line-clamp-2 block text-sm text-ink-soft">{excerpt}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-line px-4 py-2">
          <button
            type="button"
            onClick={() => setHelp(true)}
            className="flex h-11 items-center gap-2 text-sm text-ink-soft"
          >
            <Keyboard className="size-4" />
            แป้นพิมพ์
          </button>
          <p className="text-sm text-ink-soft">
            <span className="kbd">/</span> ค้นหา
          </p>
        </footer>
      </aside>

      <main
        aria-label="ตัวแก้ไข"
        className={clsx(
          "min-w-0 flex-1 flex-col bg-sheet",
          mobilePane === "editor" ? "flex" : "hidden md:flex",
        )}
      >
        {active ? (
          <>
            <header className="flex items-center gap-1 border-b border-line px-2 py-1.5 md:px-5">
              <button
                type="button"
                onClick={() => setMobilePane("list")}
                className="grid size-11 shrink-0 place-items-center rounded-md text-ink md:hidden"
                aria-label="กลับไปรายการ"
              >
                <ArrowLeft className="size-5" />
              </button>
              <p className="min-w-0 flex-1 truncate px-1 text-sm text-ink-soft">
                แก้ไขล่าสุด · {stampLabel(active.updatedAt)}
              </p>
              <div className="flex shrink-0 items-center gap-1" role="group" aria-label="โหมดการอ่าน">
                <button
                  type="button"
                  aria-pressed={data.mode === "write"}
                  onClick={() => setMode("write")}
                  className={clsx(
                    "flex h-11 items-center gap-1.5 rounded-md px-2 md:px-3",
                    data.mode === "write" ? "bg-paper-deep text-ink" : "text-ink-soft",
                  )}
                >
                  <PenLine className="size-4" />
                  <span className="hidden md:inline">เขียน</span>
                  <span className="sr-only md:hidden">เขียน</span>
                </button>
                <button
                  type="button"
                  aria-pressed={data.mode === "preview"}
                  onClick={() => setMode("preview")}
                  className={clsx(
                    "flex h-11 items-center gap-1.5 rounded-md px-2 md:px-3",
                    data.mode === "preview" ? "bg-paper-deep text-ink" : "text-ink-soft",
                  )}
                >
                  <Eye className="size-4" />
                  <span className="hidden md:inline">ดูตัวอย่าง</span>
                  <span className="sr-only md:hidden">ดูตัวอย่าง</span>
                </button>
              </div>
              <button
                type="button"
                onClick={askDelete}
                className="grid size-11 shrink-0 place-items-center rounded-md text-ink-soft hover:text-accent"
                aria-label="ลบโน้ต"
              >
                <Trash2 className="size-4" />
              </button>
            </header>

            <div ref={editorScrollRef} className="pane-scroll min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-prose px-5 py-8 md:px-8 md:py-10">
                {data.mode === "write" ? (
                  <textarea
                    key={active.id}
                    ref={editorRef}
                    value={active.body}
                    onChange={(event) => updateBody(active.id, event.target.value)}
                    placeholder="เริ่มเขียนที่นี่ บรรทัดแรกจะเป็นชื่อโน้ต"
                    aria-label="เนื้อหาโน้ต"
                    spellCheck
                    className="sheet-input"
                  />
                ) : active.body.trim() ? (
                  <MarkdownView source={active.body} onToggleTask={toggleTask} />
                ) : (
                  <p className="font-serif text-xl text-ink-soft">ยังไม่มีข้อความให้อ่าน</p>
                )}
              </div>
            </div>

            <footer className="flex items-center justify-between gap-3 border-t border-line px-4 py-2 text-sm text-ink-soft md:px-8">
              <p className="tabular-nums">{chars} ตัวอักษร</p>
              <p className={saveError ? "text-accent" : undefined}>{saveError || "เก็บบนเครื่องนี้"}</p>
            </footer>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="font-serif text-3xl text-balance">ยังไม่มีหน้าที่เปิดอยู่</p>
            <p className="mt-3 max-w-sm text-ink-soft">สร้างโน้ตแล้วเขียนมาร์กดาวน์ได้ทันที บรรทัดแรกคือชื่อ</p>
            <button
              type="button"
              onClick={createNote}
              className="mt-6 flex h-11 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-sheet"
            >
              <Plus className="size-4" />
              โน้ตใหม่
            </button>
          </div>
        )}
      </main>

      <AlertDialog.Root open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
          <AlertDialog.Content className="dialog-pop rounded-lg border border-line bg-sheet p-5 shadow-lift">
            <AlertDialog.Title className="font-serif text-2xl">ลบโน้ตนี้?</AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-ink-soft">
              “{active ? noteTitle(active.body) : "โน้ต"}” จะหายจากเครื่องนี้ และกู้คืนไม่ได้
            </AlertDialog.Description>
            <div className="mt-5 flex justify-end gap-2">
              <AlertDialog.Cancel className="h-11 rounded-md border border-line bg-sheet px-4 text-sm">
                ยกเลิก
              </AlertDialog.Cancel>
              <AlertDialog.Action
                onClick={removeActive}
                className="h-11 rounded-md bg-accent px-4 text-sm font-medium text-sheet"
              >
                ลบ
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>

      <Dialog.Root open={help} onOpenChange={setHelp}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
          <Dialog.Content className="dialog-pop rounded-lg border border-line bg-sheet p-5 shadow-lift">
            <Dialog.Title className="font-serif text-2xl">แป้นพิมพ์</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-ink-soft">
              ใช้ได้ทั้ง Ctrl และ ⌘ บนแมค
            </Dialog.Description>
            <ul className="mt-4 divide-y divide-line">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="flex items-center justify-between gap-4 py-2.5">
                  <span className="text-sm">{item.label}</span>
                  <span className="kbd shrink-0">{item.keys}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-end">
              <Dialog.Close className="h-11 rounded-md border border-line px-4 text-sm">ปิด</Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
