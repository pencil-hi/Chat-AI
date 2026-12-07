import React, { useState } from 'react';
import { Download, ImageOff } from 'lucide-react';
import { parseMarkdownBlocks, type InlineToken } from '../shared/markdown';

function GeneratedPicture({
  url,
  alt,
  compact,
}: {
  url: string;
  alt: string;
  compact: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex items-center gap-2.5 p-3 rounded-lg bg-[#FAFBFD] border border-[#E2E5EC] text-xs text-slate-600">
        <ImageOff className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        <span>Picture unavailable ({alt})</span>
      </div>
    );
  }

  return (
    <figure className={compact ? 'max-w-[220px]' : 'space-y-2'}>
      <img
        src={url}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={
          compact
            ? 'rounded-lg border border-[#E2E5EC] max-h-36 w-auto object-cover bg-[#FAFBFD]'
            : 'rounded-xl border border-[#E2E5EC] max-h-[420px] w-auto max-w-full object-contain bg-[#FAFBFD]'
        }
      />
      {!compact && (
        <figcaption className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span className="truncate">{alt}</span>
          <a
            href={url}
            download
            className="inline-flex items-center gap-1 text-[#1E3A5F] hover:underline font-medium shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download</span>
          </a>
        </figcaption>
      )}
    </figure>
  );
}

function renderInlines(tokens: InlineToken[]): React.ReactNode[] {
  return tokens.map((token, idx) => {
    switch (token.type) {
      case 'bold':
        return (
          <strong key={idx} className="font-semibold text-slate-900">
            {token.value}
          </strong>
        );
      case 'italic':
        return (
          <em key={idx} className="italic">
            {token.value}
          </em>
        );
      case 'code':
        return (
          <code
            key={idx}
            className={`font-mono text-[13px] bg-[#F1F3F6] text-[#1E3A5F] px-1.5 py-0.5 rounded border border-[#E2E5EC] ${
              token.value.length <= 24 ? 'whitespace-nowrap' : 'break-all'
            }`}
          >
            {token.value}
          </code>
        );
      default:
        return <React.Fragment key={idx}>{token.value}</React.Fragment>;
    }
  });
}

export function MarkdownMessage({
  content,
  compact = false,
}: {
  content: string;
  compact?: boolean;
}) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div
      className={
        compact
          ? 'space-y-2.5 text-sm leading-relaxed text-slate-800'
          : 'space-y-3.5 text-[15px] leading-[1.7] text-slate-800'
      }
    >
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading': {
            const headingClasses =
              block.level === 1
                ? 'text-base font-bold text-slate-900 pt-2'
                : block.level === 2
                  ? 'text-[15px] font-semibold text-slate-900 pt-2'
                  : 'text-sm font-semibold text-slate-900 pt-1';
            return (
              <h3 key={idx} className={headingClasses}>
                {renderInlines(block.inlines)}
              </h3>
            );
          }
          case 'ul':
            return (
              <ul key={idx} className="list-disc pl-5 space-y-2">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlines(item)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={idx} className="list-decimal pl-5 space-y-2">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlines(item)}</li>
                ))}
              </ol>
            );
          case 'blockquote':
            return (
              <blockquote
                key={idx}
                className="border-l-2 border-[#1E3A5F]/40 pl-3.5 py-0.5 text-slate-700 bg-[#FAFBFD] rounded-r-md"
              >
                {renderInlines(block.inlines)}
              </blockquote>
            );
          case 'hr':
            return <hr key={idx} className="border-t border-[#E2E5EC] my-2" />;
          case 'image':
            return (
              <GeneratedPicture
                key={idx}
                url={block.url}
                alt={block.alt}
                compact={compact}
              />
            );
          case 'code':
            return (
              <pre
                key={idx}
                className="font-mono text-[13px] leading-relaxed bg-[#F6F7F9] text-slate-900 border border-[#E2E5EC] rounded-lg p-3.5 overflow-x-auto"
              >
                <code>{block.value}</code>
              </pre>
            );
          default:
            return <p key={idx}>{renderInlines(block.inlines)}</p>;
        }
      })}
    </div>
  );
}
