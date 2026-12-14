import type { ReactNode } from 'react';

interface MarkdownProps {
  text: string;
  className?: string;
  /** Рендерити лише вбудовану розмітку без обгортки абзаців */
  inline?: boolean;
}

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const INLINE_PATTERN =
  /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))/g;

export function renderInlineMarkdown(
  text: string,
  keyPrefix = 'md',
): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let tokenIndex = 0;
  let match: RegExpExecArray | null;
  const pattern = new RegExp(INLINE_PATTERN.source, 'g');

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${tokenIndex}`;
    tokenIndex += 1;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-bold text-ink">
          {renderInlineMarkdown(token.slice(2, -2), key)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded-sm border border-line bg-[#f4efe4] px-1 py-0.5 font-mono text-[0.9em] text-ink"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-rust underline underline-offset-2 hover:text-rust-dark"
          >
            {renderInlineMarkdown(linkMatch[1], key)}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      nodes.push(
        <em key={key}>{renderInlineMarkdown(token.slice(1, -1), key)}</em>,
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

const HEADING_CLASSES: Record<number, string> = {
  1: 'font-serif text-lg font-bold leading-snug text-ink sm:text-xl',
  2: 'font-serif text-base font-bold leading-snug text-ink sm:text-lg',
  3: 'text-sm font-bold uppercase tracking-[0.06em] text-ink',
};

/**
 * Базовий безпечний Markdown-рендерер (без innerHTML):
 * заголовки # ## ###, списки - / * / • / 1., **жирний**, *курсив*,
 * `код`, [текст](https://…), цитати >, горизонтальні лінії ---, блоки ```.
 */
export function Markdown({ text, className = '', inline = false }: MarkdownProps) {
  if (inline) {
    return <span className={className}>{renderInlineMarkdown(text)}</span>;
  }

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let index = 0;
  let blockKey = 0;

  function nextKey(): string {
    const key = `md-block-${blockKey}`;
    blockKey += 1;
    return key;
  }

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) {
        index += 1;
      }
      blocks.push(
        <pre
          key={nextKey()}
          className="overflow-x-auto rounded-sm border border-line bg-[#f4efe4] p-3 font-mono text-xs leading-relaxed text-ink"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line.trim());
    if (heading) {
      const level = heading[1].length;
      const content = renderInlineMarkdown(heading[2], nextKey());
      blocks.push(
        level === 1 ? (
          <h3 key={nextKey()} className={HEADING_CLASSES[1]}>
            {content}
          </h3>
        ) : level === 2 ? (
          <h4 key={nextKey()} className={HEADING_CLASSES[2]}>
            {content}
          </h4>
        ) : (
          <h5 key={nextKey()} className={HEADING_CLASSES[3]}>
            {content}
          </h5>
        ),
      );
      index += 1;
      continue;
    }

    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*•]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*•]\s+/, ''));
        index += 1;
      }
      const listKey = nextKey();
      blocks.push(
        <ul
          key={listKey}
          className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-rust"
        >
          {items.map((item, itemIndex) => (
            <li key={`${listKey}-${itemIndex}`}>
              {renderInlineMarkdown(item, `${listKey}-${itemIndex}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+[.)]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+[.)]\s+/, ''));
        index += 1;
      }
      const listKey = nextKey();
      blocks.push(
        <ol
          key={listKey}
          className="list-decimal space-y-1.5 pl-5 leading-relaxed marker:font-mono marker:text-xs marker:text-rust"
        >
          {items.map((item, itemIndex) => (
            <li key={`${listKey}-${itemIndex}`}>
              {renderInlineMarkdown(item, `${listKey}-${itemIndex}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^\s*>\s?/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      blocks.push(
        <blockquote
          key={nextKey()}
          className="border-l-2 border-line-strong pl-3 italic text-ink-soft"
        >
          {quoteLines.map((quoteLine, quoteIndex) => (
            <span key={quoteIndex}>
              {quoteIndex > 0 && <br />}
              {renderInlineMarkdown(quoteLine, `${nextKey()}-${quoteIndex}`)}
            </span>
          ))}
        </blockquote>,
      );
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      blocks.push(<hr key={nextKey()} className="border-line" />);
      index += 1;
      continue;
    }

    const paragraphLines: string[] = [];
    while (index < lines.length) {
      const current = lines[index];
      if (!current.trim()) {
        break;
      }
      if (
        /^(#{1,3})\s+/.test(current.trim()) ||
        /^\s*[-*•]\s+/.test(current) ||
        /^\s*\d+[.)]\s+/.test(current) ||
        current.trim().startsWith('```') ||
        /^\s*>\s?/.test(current) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(current.trim())
      ) {
        break;
      }
      paragraphLines.push(current);
      index += 1;
    }

    const paragraphKey = nextKey();
    blocks.push(
      <p key={paragraphKey}>
        {paragraphLines.map((paragraphLine, lineIndex) => (
          <span key={`${paragraphKey}-${lineIndex}`}>
            {lineIndex > 0 && <br />}
            {renderInlineMarkdown(paragraphLine, `${paragraphKey}-${lineIndex}`)}
          </span>
        ))}
      </p>,
    );
  }

  return <div className={className}>{blocks}</div>;
}
