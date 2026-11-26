import { useState } from 'react';
import { api } from '../api';

const MODEL_COLORS = {
  GPT: 'bg-emerald-50 text-emerald-700',
  Claude: 'bg-orange-50 text-orange-700',
  Gemini: 'bg-sky-50 text-sky-700',
  Llama: 'bg-violet-50 text-violet-700',
  Grok: 'bg-slate-100 text-slate-900',
  Other: 'bg-slate-100 text-slate-600',
};

const timeAgo = (date) => {
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

export default function PromptCard({ prompt, onUpdate, onDelete, onTagClick }) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(prompt.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
    onUpdate(await api.copy(prompt._id));
  };

  const handleUpvote = async () => onUpdate(await api.upvote(prompt._id));

  return (
    <article className="flex gap-5 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/5 md:p-6">
      <button
        className="group hidden h-17 w-15 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition hover:border-brand-600 hover:bg-brand-50 hover:text-brand-600 md:flex"
        onClick={handleUpvote}
        title="Upvote"
      >
        <span className="text-sm">▲</span>
        <strong className="text-lg text-slate-900 group-hover:text-brand-600">{prompt.upvotes}</strong>
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex flex-col items-start gap-2 md:flex-row md:justify-between md:gap-4">
          <div>
            <h3 className="mb-0.5 text-lg font-bold md:text-xl">{prompt.title}</h3>
            <span className="text-sm text-slate-500">
              {prompt.author} · {timeAgo(prompt.createdAt)}
            </span>
          </div>
          <div className="flex shrink-0 gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${MODEL_COLORS[prompt.model] || MODEL_COLORS.Other}`}
            >
              {prompt.model}
            </span>
            <span className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-slate-500">
              {prompt.category}
            </span>
          </div>
        </div>

        {prompt.description && <p className="text-slate-700">{prompt.description}</p>}

        <pre
          className={`overflow-hidden rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-[0.8rem] leading-relaxed whitespace-pre-wrap text-slate-700 md:px-4 md:py-3 md:text-sm ${expanded ? '' : 'max-h-17'}`}
        >
          {prompt.content}
        </pre>

        <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {prompt.tags.map((t) => (
              <button key={t} className="chip" onClick={() => onTagClick(t)}>
                #{t}
              </button>
            ))}
          </div>
          <div className="flex justify-between gap-1 border-t border-slate-200 pt-2 md:border-0 md:pt-0">
            <button className="btn-ghost font-bold text-slate-700 md:hidden" onClick={handleUpvote} title="Upvote">
              ▲ {prompt.upvotes}
            </button>
            <button className="btn-ghost" onClick={() => setExpanded((e) => !e)}>
              {expanded ? 'Show less' : 'Show more'}
            </button>
            <button className="btn-ghost" onClick={handleCopy}>
              {copied ? '✓ Copied' : `⧉ Copy · ${prompt.copies}`}
            </button>
            <button
              className="btn-ghost hover:bg-red-50 hover:text-red-600"
              onClick={() => onDelete(prompt._id)}
              title="Delete"
            >
              🗑
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
