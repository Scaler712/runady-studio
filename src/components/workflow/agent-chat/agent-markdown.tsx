'use client';

import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

interface AgentMarkdownProps {
  children: string;
  className?: string;
}

function AgentMarkdownInner({ children, className }: AgentMarkdownProps) {
  return (
    <div
      className={cn(
        // Prose tuned for a narrow dark panel — tight margins, small type.
        'prose prose-sm prose-invert max-w-none',
        'prose-p:my-1 prose-p:leading-relaxed',
        'prose-headings:my-1.5 prose-headings:text-[#eaeaea] prose-headings:font-semibold',
        'prose-h1:text-[14px] prose-h2:text-[13px] prose-h3:text-[12.5px] prose-h4:text-[12.5px]',
        'prose-ul:my-1 prose-ul:pl-4 prose-ol:my-1 prose-ol:pl-5 prose-li:my-0.5',
        'prose-strong:text-[#f2f2f2]',
        'prose-em:text-[#cfcfcf]',
        'prose-a:text-[#E08961] prose-a:underline prose-a:underline-offset-2',
        'prose-blockquote:border-l-2 prose-blockquote:border-white/15 prose-blockquote:text-[#b8b8ba] prose-blockquote:my-1.5 prose-blockquote:pl-2.5',
        'prose-hr:border-white/10 prose-hr:my-2',
        'prose-code:text-[#e6c9b5] prose-code:bg-white/[0.06] prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-[11px] prose-code:before:content-none prose-code:after:content-none',
        'prose-pre:bg-black/40 prose-pre:border prose-pre:border-white/[0.06] prose-pre:rounded-md prose-pre:text-[11px] prose-pre:my-1.5 prose-pre:p-2 prose-pre:overflow-x-auto',
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Tables can overflow a 380px panel — scroll horizontally instead.
          table: ({ node, ...props }) => (
            <div className="my-1.5 overflow-x-auto rounded-md border border-white/[0.08]">
              <table
                {...props}
                className="w-full text-[11px] border-collapse"
              />
            </div>
          ),
          thead: ({ node, ...props }) => (
            <thead {...props} className="bg-white/[0.04]" />
          ),
          th: ({ node, ...props }) => (
            <th
              {...props}
              className="px-2 py-1 text-left font-medium text-[#e0e0e0] border-b border-white/[0.08]"
            />
          ),
          td: ({ node, ...props }) => (
            <td
              {...props}
              className="px-2 py-1 text-[#c8c8ca] border-b border-white/[0.04] align-top"
            />
          ),
          a: ({ node, ...props }) => (
            <a {...props} target="_blank" rel="noreferrer noopener" />
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

// Memoized so streaming re-renders of the parent don't re-parse the tree
// when the bubble's content hasn't actually changed.
export const AgentMarkdown = memo(
  AgentMarkdownInner,
  (prev, next) => prev.children === next.children && prev.className === next.className,
);
