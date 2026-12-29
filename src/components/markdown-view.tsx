import type { ReactNode } from "react";
import { Check } from "lucide-react";

type Item =
  | { kind: "task"; checked: boolean; text: string; line: number }
  | { kind: "text"; text: string; line: number };

type Block =
  | { type: "h"; level: 1 | 2 | 3; text: string }
  | { type: "p"; lines: string[] }
  | { type: "quote"; lines: string[] }
  | { type: "code"; text: string }
  | { type: "hr" }
  | { type: "ul"; items: Item[] }
  | { type: "ol"; items: { text: string; line: number }[] };

function isSpecial(line: string): boolean {
  return (
    line.trim().startsWith("```") ||
    /^(-{3,}|\*{3,}|_{3,})$/.test(line.trim()) ||
    /^#{1,6}\s+/.test(line) ||
    line.startsWith(">") ||
    /^[-*+]\s+/.test(line) ||
    /^\d+[.)]\s+/.test(line)
  );
}

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";

    if (line.trim().startsWith("```")) {
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        buf.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", text: buf.join("\n") });
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = Math.min(heading[1].length, 3) as 1 | 2 | 3;
      blocks.push({ type: "h", level, text: heading[2] ?? "" });
      i += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && (lines[i] ?? "").startsWith(">")) {
        buf.push((lines[i] ?? "").replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "quote", lines: buf });
      continue;
    }

    if (/^[-*+]\s+/.test(line)) {
      const items: Item[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i] ?? "")) {
        const raw = lines[i] ?? "";
        const task = /^[-*+]\s+\[([ xX])\]\s*(.*)$/.exec(raw);
        if (task) {
          items.push({
            kind: "task",
            checked: task[1].toLowerCase() === "x",
            text: task[2] ?? "",
            line: i,
          });
        } else {
          items.push({ kind: "text", text: raw.replace(/^[-*+]\s+/, ""), line: i });
        }
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(line)) {
      const items: { text: string; line: number }[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i] ?? "")) {
        items.push({ text: (lines[i] ?? "").replace(/^\d+[.)]\s+/, ""), line: i });
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const buf: string[] = [];
    while (i < lines.length && (lines[i] ?? "").trim() !== "" && !isSpecial(lines[i] ?? "")) {
      buf.push(lines[i] ?? "");
      i += 1;
    }
    blocks.push({ type: "p", lines: buf });
  }

  return blocks;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const re =
    /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let n = 0;
  while ((match = re.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${n}`;
    if (match[2]) {
      nodes.push(
        <img
          key={key}
          src={match[2]}
          alt={match[1] ?? ""}
          loading="lazy"
          crossOrigin="anonymous"
        />,
      );
    } else if (match[3]) {
      nodes.push(<strong key={key}>{match[3]}</strong>);
    } else if (match[4]) {
      nodes.push(<em key={key}>{match[4]}</em>);
    } else if (match[5]) {
      nodes.push(<code key={key}>{match[5]}</code>);
    } else if (match[6] && match[7]) {
      nodes.push(
        <a key={key} href={match[7]} target="_blank" rel="noopener noreferrer">
          {match[6]}
        </a>,
      );
    }
    last = match.index + match[0].length;
    n += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function Lines({ lines, prefix }: { lines: string[]; prefix: string }) {
  return lines.map((line, index) => (
    <span key={`${prefix}-${index}`}>
      {index > 0 && <br />}
      {renderInline(line, `${prefix}-i${index}`)}
    </span>
  ));
}

export function MarkdownView({
  source,
  onToggleTask,
}: {
  source: string;
  onToggleTask?: (line: number) => void;
}) {
  const blocks = parseBlocks(source);
  return (
    <div className="prose-ink">
      {blocks.map((block, index) => {
        const key = `b${index}`;
        if (block.type === "h") {
          const Tag = block.level === 1 ? "h1" : block.level === 2 ? "h2" : "h3";
          return <Tag key={key}>{renderInline(block.text, key)}</Tag>;
        }
        if (block.type === "p") return <p key={key}>{<Lines lines={block.lines} prefix={key} />}</p>;
        if (block.type === "quote") {
          return (
            <blockquote key={key}>
              <Lines lines={block.lines} prefix={key} />
            </blockquote>
          );
        }
        if (block.type === "code") {
          return (
            <pre key={key}>
              <code>{block.text}</code>
            </pre>
          );
        }
        if (block.type === "hr") return <hr key={key} />;
        if (block.type === "ol") {
          return (
            <ol key={key} className="space-y-1">
              {block.items.map((item, itemIndex) => (
                <li key={item.line} className="flex gap-3">
                  <span className="w-6 shrink-0 pt-0.5 text-right text-ink-soft tabular-nums">
                    {itemIndex + 1}.
                  </span>
                  <span className="min-w-0">{renderInline(item.text, `${key}-${item.line}`)}</span>
                </li>
              ))}
            </ol>
          );
        }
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
                        {item.checked && <Check className="size-3.5 text-accent" strokeWidth={2.5} />}
                      </span>
                      <span className={item.checked ? "text-ink-soft line-through" : undefined}>
                        {renderInline(item.text, `${key}-${item.line}`)}
                      </span>
                    </button>
                  </li>
                );
              }
              return (
                <li key={item.line} className="flex gap-3 py-1">
                  <span aria-hidden="true" className="mt-3 size-1.5 shrink-0 rounded-full bg-accent" />
                  <span className="min-w-0">{renderInline(item.text, `${key}-${item.line}`)}</span>
                </li>
              );
            })}
          </ul>
        );
      })}
    </div>
  );
}
