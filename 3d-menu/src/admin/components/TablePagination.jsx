import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Reusable pagination footer for Super Admin (light) and Restaurant Panel (light/dark) tables.
 */
export default function TablePagination({
  currentPage = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  itemLabel = 'items',
  isDark = false,
  rightExtra = null
}) {
  if (!totalItems || totalItems <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  // Build compact page number list with ellipsis
  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    if (safePage > 3) pages.push('ellipsis-left');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let p = start; p <= end; p++) pages.push(p);
    if (safePage < totalPages - 2) pages.push('ellipsis-right');
    pages.push(totalPages);
    return pages;
  };

  const borderCls = isDark ? 'border-slate-800' : 'border-slate-200';
  const textMutedCls = isDark ? 'text-slate-400' : 'text-slate-500';
  const btnBaseCls = isDark
    ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-orange-500 hover:text-white'
    : 'border-slate-200 bg-white text-slate-700 hover:border-[#f76b00] hover:text-[#e66000]';
  const btnDisabledCls = isDark
    ? 'border-slate-800 bg-slate-900/50 text-slate-600 cursor-not-allowed'
    : 'border-slate-200/80 bg-slate-50 text-slate-300 cursor-not-allowed';

  return (
    <div className={`px-5 py-3 border-t ${borderCls} flex flex-wrap items-center justify-between gap-3 text-xs ${textMutedCls}`}>
      <div className="flex items-center gap-3 flex-wrap">
        <span className="tabular-nums">
          Showing <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{startIdx}–{endIdx}</strong> of{' '}
          <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{totalItems}</strong> {itemLabel}
        </span>
        {rightExtra && <span className="hidden sm:inline opacity-80">· {rightExtra}</span>}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
          className={`h-7 px-2 rounded-[6px] border inline-flex items-center gap-1 text-[11px] font-bold transition-colors ${
            safePage <= 1 ? btnDisabledCls : `${btnBaseCls} cursor-pointer`
          }`}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {getPageNumbers().map((p, idx) =>
          typeof p === 'string' ? (
            <span key={`${p}-${idx}`} className="px-1.5 text-[11px] select-none">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`min-w-[28px] h-7 px-2 rounded-[6px] border text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                p === safePage
                  ? 'bg-[#f76b00] border-[#f76b00] text-white shadow-2xs'
                  : btnBaseCls
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
          className={`h-7 px-2 rounded-[6px] border inline-flex items-center gap-1 text-[11px] font-bold transition-colors ${
            safePage >= totalPages ? btnDisabledCls : `${btnBaseCls} cursor-pointer`
          }`}
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
