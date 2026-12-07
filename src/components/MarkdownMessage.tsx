import React from 'react';
import { parseMarkdownBlocks, type InlineToken } from '../shared/markdown';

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
          ? 'space-y-2 text-sm leading-relaxed text-slate-800'
          : 'space-y-3 text-[15px] leading-[1.65] text-slate-800'
      }
    >
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading': {
            const headingClasses =
              block.level === 1
                ? 'text-base font-bold text-slate-900 pt-1'
                : block.level === 2
                  ? 'text-[15px] font-semibold text-slate-900 pt-1'
                  : 'text-sm font-semibold text-slate-900 pt-0.5';
            return (
              <h3 key={idx} className={headingClasses}>
                {renderInlines(block.inlines)}
              </h3>
            );
          }
          case 'ul':
            return (
              <ul key={idx} className="list-disc pl-5 space-y-1.5">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlines(item)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={idx} className="list-decimal pl-5 space-y-1.5">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlines(item)}</li>
                ))}
              </ol>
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
