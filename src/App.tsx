import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  Eye,
  Keyboard,
  PenLine,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Dialog } from "./Dialog";
import { Markdown } from "./markdown";
import {
  STORAGE_KEY,
  countChars,
  formatDateTime,
  formatRelative,
  loadNotebook,
  newId,
  noteExcerpt,
  noteTitle,
  parseNotebook,
  seedNotebook,
  sortNotes,
  type Mode,
  type Notebook,
} from "./notebook";

type Pane = "list" | "editor";

const SHORTCUTS = [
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

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export default function App() {
  const [notebook, setNotebook] = useState<Notebook>(seedNotebook);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const [pane, setPane] = useState<Pane>("list");
  const [helpOpen, setHelpOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [saveError, setSaveError] = useState("");
  const [focusRequest, setFocusRequest] = useState(0);

  const searchRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  const notebookRef = useRef(notebook);
  const queryRef = useRef(query);
  const visibleRef = useRef<Notebook["notes"]>([]);
  const dialogOpenRef = useRef(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortNotes(notebook.notes).filter(
      (note) => !q || `${noteTitle(note.body)}\n${note.body}`.toLowerCase().includes(q),
    );
  }, [notebook.notes, query]);

  const active = notebook.notes.find((n) => n.id === notebook.activeId) ?? null;

  notebookRef.current = notebook;
  queryRef.current = query;
  visibleRef.current = visible;
  dialogOpenRef.current = helpOpen || deleteOpen;

  // Load saved notes after mount, and refresh relative times every 30s.
  useEffect(() => {
    const saved = loadNotebook();
    if (saved) setNotebook(saved);
    setLoaded(true);
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Persist on every change (after the initial load).
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notebook));
      setSaveError("");
    } catch {
      setSaveError("บันทึกไม่สำเร็จ — พื้นที่ในเบราว์เซอร์เต็ม");
    }
  }, [notebook, loaded]);

  // Keep other tabs in sync.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      const next = parseNotebook(e.newValue);
      if (next) setNotebook(next);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!active) return;
    const title = noteTitle(active.body);
    document.title = title === "ไม่มีชื่อ" ? "หมึก" : `${title} · หมึก`;
  }, [active]);

  // Auto-grow the textarea to fit its content.
  useLayoutEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [active?.body, active?.id, notebook.mode]);

  useEffect(() => {
    if (focusRequest === 0) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, [focusRequest]);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [active?.id]);

  function updateBody(id: string, body: string) {
    setNotebook((nb) => ({
      ...nb,
      notes: nb.notes.map((n) =>
        n.id === id ? { ...n, body, updatedAt: Date.now() } : n,
      ),
    }));
  }

  function createNote() {
    const id = newId();
    const t = Date.now();
    setNotebook((nb) => ({
      ...nb,
      mode: "write",
      activeId: id,
      notes: [{ id, body: "", createdAt: t, updatedAt: t }, ...nb.notes],
    }));
    setQuery("");
    setPane("editor");
    setFocusRequest((n) => n + 1);
    setAnnouncement("สร้างโน้ตใหม่แล้ว");
  }

  function toggleMode() {
    setNotebook((nb) => ({ ...nb, mode: nb.mode === "write" ? "preview" : "write" }));
  }

  function setMode(mode: Mode) {
    setNotebook((nb) => ({ ...nb, mode }));
  }

  function selectNote(id: string) {
    setNotebook((nb) => ({ ...nb, activeId: id }));
  }

  function openActive() {
    const id = notebookRef.current.activeId ?? visibleRef.current[0]?.id;
    if (!id) return;
    setNotebook((nb) => ({ ...nb, activeId: id, mode: "write" }));
    setPane("editor");
    setFocusRequest((n) => n + 1);
  }

  function move(delta: 1 | -1, keepEditorFocus: boolean) {
    const list = visibleRef.current;
    if (list.length === 0) return;
    const currentId = notebookRef.current.activeId;
    const index = list.findIndex((n) => n.id === currentId);
    const nextIndex =
      index === -1
        ? delta === 1
          ? 0
          : list.length - 1
        : Math.min(list.length - 1, Math.max(0, index + delta));
    const next = list[nextIndex];
    if (!next || next.id === currentId) {
      if (!keepEditorFocus) document.getElementById(`note-${next?.id ?? ""}`)?.focus();
      return;
    }
    setNotebook((nb) => ({ ...nb, activeId: next.id }));
    if (keepEditorFocus) {
      setFocusRequest((n) => n + 1);
    } else {
      window.requestAnimationFrame(() => {
        document.getElementById(`note-${next.id}`)?.focus();
      });
    }
  }

  function askDelete() {
    if (notebookRef.current.activeId) setDeleteOpen(true);
  }

  function confirmDelete() {
    const current = notebookRef.current;
    const title = noteTitle(
      current.notes.find((n) => n.id === current.activeId)?.body ?? "",
    );
    setNotebook((nb) => {
      const sorted = sortNotes(nb.notes);
      const index = sorted.findIndex((n) => n.id === nb.activeId);
      const remaining = nb.notes.filter((n) => n.id !== nb.activeId);
      const neighbour = sorted[index + 1] ?? sorted[index - 1];
      const nextId =
        neighbour && remaining.some((n) => n.id === neighbour.id)
          ? neighbour.id
          : (remaining[0]?.id ?? null);
      return { ...nb, notes: remaining, activeId: nextId };
    });
    setDeleteOpen(false);
    setPane("list");
    setAnnouncement(`ลบ “${title}” แล้ว`);
  }

  function toggleTask(line: number) {
    if (!active) return;
    const lines = active.body.split("\n");
    const target = lines[line];
    if (!target) return;
    lines[line] = target.includes("[ ]")
      ? target.replace("[ ]", "[x]")
      : target.replace(/\[[xX]\]/, "[ ]");
    updateBody(active.id, lines.join("\n"));
  }

  function backToList() {
    setPane("list");
    const id = notebookRef.current.activeId;
    if (id) document.getElementById(`note-${id}`)?.focus();
    else searchRef.current?.focus();
  }

  const actionsRef = useRef({
    createNote,
    toggleMode,
    move,
    askDelete,
    openActive,
    backToList,
  });
  actionsRef.current = { createNote, toggleMode, move, askDelete, openActive, backToList };

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.isComposing || e.key === "Process" || dialogOpenRef.current) return;
      const mod = e.metaKey || e.ctrlKey;
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "INPUT" ||
        !!target?.isContentEditable;
      const inSearch = target === searchRef.current;
      const actions = actionsRef.current;

      if (mod && e.code === "KeyN") {
        e.preventDefault();
        actions.createNote();
      } else if (mod && e.code === "Backslash") {
        e.preventDefault();
        actions.toggleMode();
      } else if (mod && e.shiftKey && e.code === "Backspace") {
        e.preventDefault();
        actions.askDelete();
      } else if (mod && e.altKey && (e.code === "ArrowDown" || e.code === "ArrowUp")) {
        e.preventDefault();
        actions.move(e.code === "ArrowDown" ? 1 : -1, true);
      } else if (e.code === "Escape") {
        if (queryRef.current) {
          e.preventDefault();
          setQuery("");
          return;
        }
        if (target === editorRef.current) actions.backToList();
      } else if (inSearch && (e.code === "ArrowDown" || e.code === "ArrowUp")) {
        e.preventDefault();
        actions.move(e.code === "ArrowDown" ? 1 : -1, false);
      } else if (inSearch && e.code === "Enter") {
        e.preventDefault();
        actions.openActive();
      } else if (!typing) {
        if (e.code === "Slash" && !mod && !e.altKey) {
          e.preventDefault();
          searchRef.current?.focus();
          searchRef.current?.select();
        } else if (e.code === "ArrowDown" || (e.code === "KeyJ" && !mod && !e.altKey)) {
          e.preventDefault();
          actions.move(1, false);
        } else if (e.code === "ArrowUp" || (e.code === "KeyK" && !mod && !e.altKey)) {
          e.preventDefault();
          actions.move(-1, false);
        } else if (e.key === "?" && !mod) {
          e.preventDefault();
          setHelpOpen(true);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const when = (ms: number) => (now == null ? formatDateTime(ms) : formatRelative(ms, now));
  const chars = active ? countChars(active.body) : 0;
  const activeVisible = visible.some((n) => n.id === notebook.activeId);

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    openActive();
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-paper text-ink">
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <aside
        aria-label="รายการโน้ต"
        className={cx(
          "w-full shrink-0 flex-col bg-paper-deep md:flex md:w-80 md:border-r md:border-line",
          pane === "editor" ? "hidden" : "flex",
        )}
      >
        <div className="px-4 pt-5 pb-3">
          <div className="flex items-center justify-between gap-3">
            <h1 className="flex items-center gap-2 font-serif text-2xl leading-none tracking-tight">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-accent" />
              หมึก
            </h1>
            <p className="text-sm text-ink-soft tabular-nums">{notebook.notes.length} โน้ต</p>
          </div>
          <p className="mt-2 text-sm text-ink-soft">สมุดส่วนตัวบนเครื่องนี้</p>
        </div>

        <div className="px-4 pb-3">
          <form role="search" onSubmit={onSearchSubmit}>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft"
              />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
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

        <div
          className="pane-scroll min-h-0 flex-1 overflow-y-auto px-2"
          role="listbox"
          aria-label="โน้ต"
        >
          {visible.length === 0 ? (
            <div className="px-3 py-10 text-center">
              <p className="font-serif text-xl text-balance">
                {notebook.notes.length === 0 ? "สมุดยังว่าง" : `ไม่พบ “${query.trim()}”`}
              </p>
              <p className="mt-2 text-sm text-ink-soft">
                {notebook.notes.length === 0
                  ? "สร้างโน้ตแรก แล้วเริ่มจากบรรทัดว่าง"
                  : "ลองคำอื่น หรือสร้างโน้ตใหม่"}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-1 pb-3">
              {visible.map((note, i) => {
                const selected = note.id === notebook.activeId;
                const title = noteTitle(note.body);
                const excerpt = noteExcerpt(note.body);
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      id={`note-${note.id}`}
                      role="option"
                      aria-selected={selected}
                      tabIndex={selected || (!activeVisible && i === 0) ? 0 : -1}
                      onClick={() => {
                        selectNote(note.id);
                        setPane("editor");
                        if (notebook.mode === "write") setFocusRequest((n) => n + 1);
                      }}
                      className={cx(
                        "relative w-full rounded-md px-3 py-3 text-left transition-colors duration-150",
                        selected ? "bg-sheet" : "hover:bg-paper",
                      )}
                    >
                      {selected && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-accent"
                        />
                      )}
                      <span className="flex items-baseline gap-3">
                        <span className="min-w-0 flex-1 truncate font-serif text-lg leading-snug">
                          {title}
                        </span>
                        <time
                          dateTime={new Date(note.updatedAt).toISOString()}
                          title={formatDateTime(note.updatedAt)}
                          className="shrink-0 text-sm text-ink-soft tabular-nums"
                        >
                          {when(note.updatedAt)}
                        </time>
                      </span>
                      {excerpt && (
                        <span className="mt-1 line-clamp-2 block text-sm text-ink-soft">
                          {excerpt}
                        </span>
                      )}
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
            onClick={() => setHelpOpen(true)}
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
        className={cx(
          "min-w-0 flex-1 flex-col bg-sheet",
          pane === "editor" ? "flex" : "hidden md:flex",
        )}
      >
        {active ? (
          <>
            <header className="flex items-center gap-1 border-b border-line px-2 py-1.5 md:px-5">
              <button
                type="button"
                onClick={() => setPane("list")}
                className="grid size-11 shrink-0 place-items-center rounded-md text-ink md:hidden"
                aria-label="กลับไปรายการ"
              >
                <ArrowLeft className="size-5" />
              </button>
              <p className="min-w-0 flex-1 truncate px-1 text-sm text-ink-soft">
                แก้ไขล่าสุด · {when(active.updatedAt)}
              </p>
              <div
                className="flex shrink-0 items-center gap-1"
                role="group"
                aria-label="โหมดการอ่าน"
              >
                <button
                  type="button"
                  aria-pressed={notebook.mode === "write"}
                  onClick={() => setMode("write")}
                  className={cx(
                    "flex h-11 items-center gap-1.5 rounded-md px-2 md:px-3",
                    notebook.mode === "write" ? "bg-paper-deep text-ink" : "text-ink-soft",
                  )}
                >
                  <PenLine className="size-4" />
                  <span className="hidden md:inline">เขียน</span>
                  <span className="sr-only md:hidden">เขียน</span>
                </button>
                <button
                  type="button"
                  aria-pressed={notebook.mode === "preview"}
                  onClick={() => setMode("preview")}
                  className={cx(
                    "flex h-11 items-center gap-1.5 rounded-md px-2 md:px-3",
                    notebook.mode === "preview" ? "bg-paper-deep text-ink" : "text-ink-soft",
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

            <div ref={scrollRef} className="pane-scroll min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-prose px-5 py-8 md:px-8 md:py-10">
                {notebook.mode === "write" ? (
                  <textarea
                    key={active.id}
                    ref={editorRef}
                    value={active.body}
                    onChange={(e) => updateBody(active.id, e.target.value)}
                    placeholder="เริ่มเขียนที่นี่ บรรทัดแรกจะเป็นชื่อโน้ต"
                    aria-label="เนื้อหาโน้ต"
                    spellCheck={true}
                    className="sheet-input"
                  />
                ) : active.body.trim() ? (
                  <Markdown source={active.body} onToggleTask={toggleTask} />
                ) : (
                  <p className="font-serif text-xl text-ink-soft">ยังไม่มีข้อความให้อ่าน</p>
                )}
              </div>
            </div>

            <footer className="flex items-center justify-between gap-3 border-t border-line px-4 py-2 text-sm text-ink-soft md:px-8">
              <p className="tabular-nums">{chars} ตัวอักษร</p>
              <p className={saveError ? "text-accent" : undefined}>
                {saveError || "เก็บบนเครื่องนี้"}
              </p>
            </footer>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="font-serif text-3xl text-balance">ยังไม่มีหน้าที่เปิดอยู่</p>
            <p className="mt-3 max-w-sm text-ink-soft">
              สร้างโน้ตแล้วเขียนมาร์กดาวน์ได้ทันที บรรทัดแรกคือชื่อ
            </p>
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

      <Dialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        alert
        labelledBy="delete-title"
        describedBy="delete-description"
        initialFocusRef={cancelDeleteRef}
        className="dialog-pop rounded-lg border border-line bg-sheet p-5 shadow-lift"
      >
        <h2 id="delete-title" className="font-serif text-2xl">
          ลบโน้ตนี้?
        </h2>
        <p id="delete-description" className="mt-2 text-ink-soft">
          “{active ? noteTitle(active.body) : "โน้ต"}” จะหายจากเครื่องนี้ และกู้คืนไม่ได้
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelDeleteRef}
            type="button"
            onClick={() => setDeleteOpen(false)}
            className="h-11 rounded-md border border-line bg-sheet px-4 text-sm"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={confirmDelete}
            className="h-11 rounded-md bg-accent px-4 text-sm font-medium text-sheet"
          >
            ลบ
          </button>
        </div>
      </Dialog>

      <Dialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        labelledBy="help-title"
        describedBy="help-description"
        className="dialog-pop rounded-lg border border-line bg-sheet p-5 shadow-lift"
      >
        <h2 id="help-title" className="font-serif text-2xl">
          แป้นพิมพ์
        </h2>
        <p id="help-description" className="mt-1 text-sm text-ink-soft">
          ใช้ได้ทั้ง Ctrl และ ⌘ บนแมค
        </p>
        <ul className="mt-4 divide-y divide-line">
          {SHORTCUTS.map((s) => (
            <li key={s.keys} className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-sm">{s.label}</span>
              <span className="kbd shrink-0">{s.keys}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setHelpOpen(false)}
            className="h-11 rounded-md border border-line px-4 text-sm"
          >
            ปิด
          </button>
        </div>
      </Dialog>
    </div>
  );
}
