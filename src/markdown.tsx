import { Fragment, type ReactNode } from "react";
import { Check } from "lucide-react";

type ListItem =
  | { kind: "task"; checked: boolean; text: string; line: number }
  | { kind: "text"; text: string; line: number };

type Block =
  | { type: "h"; level: number; text: string }
  | { type: "p"; lines: string[] }
  | { type: "quote"; lines: string[] }
  | { type: "code"; text: string }
  | { type: "hr" }
  | { type: "ul"; items: ListItem[] }
  | { type: "ol"; items: { text: string; line: number }[] };

const HR = /^(-{3,}|\*{3,}|_{3,})$/;
const UL = /^[-*+]\s+/;
const OL = /^\d+[.)]\s+/;
const TASK = /^[-*+]\s+\[([ xX])\]\s*(.*)$/;

function startsBlock(line: string): boolean {
  return (
    line.trim().startsWith("```") ||
    HR.test(line.trim()) ||
    /^#{1,6}\s+/.test(line) ||
    line.startsWith(">") ||
    UL.test(line) ||
    OL.test(line)
  );
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";

    if (line.trim().startsWith("```")) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        code.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", text: code.join("\n") });
      continue;
    }

    if (HR.test(line.trim())) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({
        type: "h",
        level: Math.min(heading[1].length, 3),
        text: heading[2] ?? "",
      });
      i += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && (lines[i] ?? "").startsWith(">")) {
        quote.push((lines[i] ?? "").replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "quote", lines: quote });
      continue;
    }

    if (UL.test(line)) {
      const items: ListItem[] = [];
      while (i < lines.length && UL.test(lines[i] ?? "")) {
        const item = lines[i] ?? "";
        const task = TASK.exec(item);
        if (task) {
          items.push({
            kind: "task",
            checked: task[1].toLowerCase() === "x",
            text: task[2] ?? "",
            line: i,
          });
        } else {
          items.push({ kind: "text", text: item.replace(UL, ""), line: i });
        }
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (OL.test(line)) {
      const items: { text: string; line: number }[] = [];
      while (i < lines.length && OL.test(lines[i] ?? "")) {
        items.push({ text: (lines[i] ?? "").replace(OL, ""), line: i });
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const para: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() !== "" &&
      !startsBlock(lines[i] ?? "")
    ) {
      para.push(lines[i] ?? "");
      i += 1;
    }
    blocks.push({ type: "p", lines: para });
  }
  return blocks;
}

const INLINE =
  /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

/** Inline markdown: images, bold, italic, code and links (http/https only). */
export function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const re = new RegExp(INLINE.source, "g");
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = `${keyPrefix}-${n}`;
    if (m[2]) {
      out.push(
        <img
          key={key}
          src={m[2]}
          alt={m[1] ?? ""}
          loading="lazy"
          crossOrigin="anonymous"
        />,
      );
    } else if (m[3]) {
      out.push(<strong key={key}>{m[3]}</strong>);
    } else if (m[4]) {
      out.push(<em key={key}>{m[4]}</em>);
    } else if (m[5]) {
      out.push(<code key={key}>{m[5]}</code>);
    } else if (m[6] && m[7]) {
      out.push(
        <a key={key} href={m[7]} target="_blank" rel="noopener noreferrer">
          {m[6]}
        </a>,
      );
    }
    last = m.index + m[0].length;
    n += 1;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Lines({ lines, prefix }: { lines: string[]; prefix: string }) {
  return lines.map((line, i) => (
    <span key={`${prefix}-${i}`}>
      {i > 0 && <br />}
      {renderInline(line, `${prefix}-i${i}`)}
    </span>
  ));
}

interface MarkdownProps {
  source: string;
  onToggleTask?: (line: number) => void;
}

export function Markdown({ source, onToggleTask }: MarkdownProps) {
  const blocks = parseMarkdown(source);
  return (
    <div className="prose-ink">
      {blocks.map((block, index) => {
        const key = `b${index}`;
        switch (block.type) {
          case "h": {
            const Tag = block.level === 1 ? "h1" : block.level === 2 ? "h2" : "h3";
            return <Tag key={key}>{renderInline(block.text, key)}</Tag>;
          }
          case "p":
            return (
              <p key={key}>
                <Lines lines={block.lines} prefix={key} />
              </p>
            );
          case "quote":
            return (
              <blockquote key={key}>
                <Lines lines={block.lines} prefix={key} />
              </blockquote>
            );
          case "code":
            return (
              <pre key={key}>
                <code>{block.text}</code>
              </pre>
            );
          case "hr":
            return <hr key={key} />;
          case "ol":
            return (
              <ol key={key} className="space-y-1">
                {block.items.map((item, i) => (
                  <li key={item.line} className="flex gap-3">
                    <span className="w-6 shrink-0 pt-0.5 text-right text-ink-soft tabular-nums">
                      {i + 1}.
                    </span>
                    <span className="min-w-0">
                      {renderInline(item.text, `${key}-${item.line}`)}
                    </span>
                  </li>
                ))}
              </ol>
            );
          case "ul":
            return (
              <ul key={key} className="space-y-1">
                {block.items.map((item) => {
                  if (item.kind === "task") {
                    const label = `${item.checked ? "เสร็จแล้ว" : "ยังไม่เสร็จ"} ${item.text}`;
                    return (
                      <li key={item.line}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.checked}
                          aria-label={label}
                          onClick={() => onToggleTask?.(item.line)}
                          className="flex min-h-11 w-full items-start gap-3 rounded-md py-1 text-left"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-1 grid size-5 shrink-0 place-items-center rounded-sm border border-line bg-sheet"
                          >
                            {item.checked && (
                              <Check className="size-3.5 text-accent" strokeWidth={2.5} />
                            )}
                          </span>
                          <span
                            className={
                              item.checked ? "text-ink-soft line-through" : undefined
                            }
                          >
                            {renderInline(item.text, `${key}-${item.line}`)}
                          </span>
                        </button>
                      </li>
                    );
                  }
                  return (
                    <li key={item.line} className="flex gap-3 py-1">
                      <span
                        aria-hidden="true"
                        className="mt-3 size-1.5 shrink-0 rounded-full bg-accent"
                      />
                      <span className="min-w-0">
                        {renderInline(item.text, `${key}-${item.line}`)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            );
          default:
            return <Fragment key={key} />;
        }
      })}
    </div>
  );
}
