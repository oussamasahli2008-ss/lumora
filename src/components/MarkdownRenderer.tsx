import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  InlineToken,
  detectTextDirection,
  parseMarkdownBlocks,
  tokenizeInlineMarkdown,
} from '../lib/markdown';

interface MarkdownRendererProps {
  content: string;
  copyLabel: string;
  copiedLabel: string;
  compact?: boolean;
}

function CodeBlock({
  language,
  code,
  copyLabel,
  copiedLabel,
}: {
  language: string;
  code: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div
      dir="ltr"
      className="my-4 overflow-hidden rounded-lg border border-line bg-subtle text-start"
    >
      <div className="flex items-center justify-between border-b border-line bg-surface/60 px-3.5 py-2">
        <span className="font-mono text-[12px] text-ink-muted">{language || 'text'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-[12px] font-medium text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
          aria-label={copied ? copiedLabel : `${copyLabel} ${language} code`}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-status-ok" />
              <span>{copiedLabel}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>{copyLabel}</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[13px] leading-[1.6] text-ink">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(tokens: InlineToken[], keyPrefix: string): React.ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}_${idx}`;
    switch (token.type) {
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-ink">
            {token.value}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {token.value}
          </em>
        );
      case 'code':
        return (
          <code
            key={key}
            dir="ltr"
            className="mx-0.5 inline-block rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-[0.86em] text-ink align-baseline"
          >
            {token.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
          >
            {token.label}
          </a>
        );
      default:
        return <React.Fragment key={key}>{token.value}</React.Fragment>;
    }
  });
}

export function MarkdownRenderer({
  content,
  copyLabel,
  copiedLabel,
  compact = false,
}: MarkdownRendererProps) {
  const blocks = parseMarkdownBlocks(content);
  const proseSize = compact ? 'text-[14px] leading-[1.65]' : 'text-[15px] leading-[1.7]';

  return (
    <div className={`space-y-3 text-ink ${proseSize}`}>
      {blocks.map((block, index) => {
        const key = `blk_${index}`;
        switch (block.type) {
          case 'heading': {
            const dir = detectTextDirection(block.text);
            const cls =
              block.level === 1
                ? 'mt-6 mb-2 text-[20px] font-semibold tracking-tight text-ink font-display'
                : block.level === 2
                  ? 'mt-5 mb-2 text-[17px] font-semibold tracking-tight text-ink font-display'
                  : 'mt-4 mb-1.5 text-[15px] font-semibold text-ink font-display';
            return (
              <h3 key={key} dir={dir} className={cls}>
                {renderInline(tokenizeInlineMarkdown(block.text), key)}
              </h3>
            );
          }
          case 'paragraph': {
            const dir = detectTextDirection(block.text);
            const lines = block.text.split('\n');
            return (
              <p key={key} dir={dir} className="whitespace-pre-wrap text-ink">
                {lines.map((line, li) => (
                  <React.Fragment key={`${key}_l${li}`}>
                    {renderInline(tokenizeInlineMarkdown(line), `${key}_l${li}`)}
                    {li < lines.length - 1 ? <br /> : null}
                  </React.Fragment>
                ))}
              </p>
            );
          }
          case 'code':
            return (
              <CodeBlock
                key={key}
                language={block.language}
                code={block.code}
                copyLabel={copyLabel}
                copiedLabel={copiedLabel}
              />
            );
          case 'blockquote': {
            const dir = detectTextDirection(block.text);
            return (
              <blockquote
                key={key}
                dir={dir}
                className="my-3 rounded-lg border border-line bg-subtle px-4 py-3 text-ink-secondary"
              >
                {renderInline(tokenizeInlineMarkdown(block.text), key)}
              </blockquote>
            );
          }
          case 'ul': {
            const dir = detectTextDirection(block.items.join(' '));
            return (
              <ul
                key={key}
                dir={dir}
                className="my-2 list-disc space-y-1.5 ps-5 text-ink marker:text-ink-muted"
              >
                {block.items.map((item, idx) => (
                  <li key={`${key}_i${idx}`}>
                    {renderInline(tokenizeInlineMarkdown(item), `${key}_i${idx}`)}
                  </li>
                ))}
              </ul>
            );
          }
          case 'ol': {
            const dir = detectTextDirection(block.items.join(' '));
            return (
              <ol
                key={key}
                dir={dir}
                className="my-2 list-decimal space-y-1.5 ps-5 text-ink marker:text-ink-muted"
              >
                {block.items.map((item, idx) => (
                  <li key={`${key}_i${idx}`}>
                    {renderInline(tokenizeInlineMarkdown(item), `${key}_i${idx}`)}
                  </li>
                ))}
              </ol>
            );
          }
          case 'hr':
            return <hr key={key} className="my-5 border-line" />;
          case 'table': {
            const tableDir = detectTextDirection(block.data.headers.join(' '));
            return (
              <div
                key={key}
                dir={tableDir}
                className="my-4 overflow-x-auto rounded-lg border border-line bg-surface"
              >
                <table className="w-full border-collapse text-[13.5px]">
                  <thead>
                    <tr className="border-b border-line bg-subtle">
                      {block.data.headers.map((header, hi) => (
                        <th
                          key={`${key}_h${hi}`}
                          className="px-3.5 py-2.5 text-start font-medium text-ink"
                        >
                          {renderInline(tokenizeInlineMarkdown(header), `${key}_h${hi}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.data.rows.map((row, ri) => (
                      <tr
                        key={`${key}_r${ri}`}
                        className="border-b border-line last:border-b-0"
                      >
                        {row.map((cell, ci) => (
                          <td
                            key={`${key}_r${ri}_c${ci}`}
                            className="px-3.5 py-2.5 text-start text-ink-secondary align-top tabular-nums"
                          >
                            {renderInline(tokenizeInlineMarkdown(cell), `${key}_r${ri}_c${ci}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          default:
            return null;
        }
      })}
    </div>
  );
}
