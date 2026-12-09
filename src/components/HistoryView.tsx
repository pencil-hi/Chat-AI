import React, { useMemo, useState } from 'react';
import { Download, MessageSquare, RefreshCw, Search } from 'lucide-react';
import { LANGUAGE_KEYS } from '../shared/constants';
import {
  computeHistoryStats,
  filterHistoryRecords,
  formatHistoryRecords,
  generateHistoryCsv,
  getUniqueDaysDescending,
} from '../shared/formatters';
import type { StoredMessageRow } from '../types';
import { MarkdownMessage } from './MarkdownMessage';

interface HistoryViewProps {
  rows: StoredMessageRow[];
  isLoading: boolean;
  error: string | null;
  onStartChat: () => void;
  onRetry?: () => void;
}

export function HistoryView({ rows, isLoading, error, onStartChat, onRetry }: HistoryViewProps) {
  const [langFilter, setLangFilter] = useState('All');
  const [dayFilter, setDayFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const records = useMemo(() => formatHistoryRecords(rows), [rows]);
  const stats = useMemo(() => computeHistoryStats(records), [records]);
  const availableDays = useMemo(() => getUniqueDaysDescending(records), [records]);

  const filtered = useMemo(
    () =>
      filterHistoryRecords(records, {
        language: langFilter,
        day: dayFilter,
        searchQuery,
      }),
    [records, langFilter, dayFilter, searchQuery]
  );

  const handleDownloadCsv = () => {
    const csvContent = generateHistoryCsv(filtered);
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `mychat_history_${dateStamp}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setLangFilter('All');
    setDayFilter('All');
    setSearchQuery('');
  };

  if (isLoading) {
    return (
      <div className="flex-1 bg-[#F5F6F8] overflow-y-auto">
        <div className="p-6 sm:p-8 max-w-6xl mx-auto w-full space-y-6" aria-label="Loading full history">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-20 bg-[#EAECEF] rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="h-80 bg-[#EAECEF] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 sm:p-8 max-w-6xl mx-auto w-full">
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800"
        >
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-300 rounded-lg hover:bg-red-100 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <div className="p-6 sm:p-8 max-w-4xl mx-auto w-full py-16">
        <div className="bg-white border border-[#E2E5EC] rounded-xl p-8 text-center space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h2 className="text-xl font-semibold text-slate-900">
            Complete Question &amp; Answer Record
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            No messages yet — start chatting and they&apos;ll appear here with full UTC timestamps, language tags, and CSV export.
          </p>
          <button
            type="button"
            onClick={onStartChat}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#172E4D] transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            <span>Start a Conversation</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 bg-[#F5F6F8]">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Complete Question &amp; Answer Record
            </h2>
            <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
              Showing {filtered.length} of {records.length} messages.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-[#D5D9E2] rounded-lg hover:bg-[#FAFBFD] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download as CSV</span>
          </button>
        </div>

        <section
          aria-label="Quick stats"
          className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E2E5EC] border border-[#E2E5EC] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <div className="bg-white p-4 sm:px-5">
            <p className="text-xs font-medium text-slate-500">Total messages</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {stats.totalMessages}
            </p>
          </div>
          <div className="bg-white p-4 sm:px-5">
            <p className="text-xs font-medium text-slate-500">Questions asked</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {stats.questionsAsked}
            </p>
          </div>
          <div className="bg-white p-4 sm:px-5">
            <p className="text-xs font-medium text-slate-500">Days active</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {stats.daysActive}
            </p>
          </div>
          <div className="bg-white p-4 sm:px-5">
            <p className="text-xs font-medium text-slate-500">Languages used</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {stats.languagesUsed}
            </p>
          </div>
        </section>

        <section aria-label="History filters" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="history-filter-language"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Filter by language
            </label>
            <select
              id="history-filter-language"
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D5D9E2] rounded-lg text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            >
              <option value="All">All</option>
              {LANGUAGE_KEYS.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="history-filter-day"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Filter by day
            </label>
            <select
              id="history-filter-day"
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D5D9E2] rounded-lg text-slate-900 tabular-nums shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            >
              <option value="All">All</option>
              {availableDays.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="history-search"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Search messages
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="history-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search text or model..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D5D9E2] rounded-lg text-slate-900 placeholder:text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>
          </div>
        </section>

        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E2E5EC] rounded-xl p-8 text-center space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <p className="text-sm text-slate-700">
              No messages match the current filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3.5 py-2 text-sm font-medium text-[#1E3A5F] bg-[#F0F2F5] border border-[#E2E5EC] rounded-lg hover:bg-[#E4E7EE] transition-colors"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="sm:hidden bg-white border border-[#E2E5EC] rounded-xl divide-y divide-[#EAECEF] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              {filtered.map((rec) => (
                <article key={rec.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-medium text-slate-900">{rec.type}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rec.language}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {rec.day} {rec.timeUtc} UTC
                    </span>
                  </div>
                  {rec.type.startsWith('Answer') ? (
                    <div className="break-words">
                      <MarkdownMessage content={rec.message} compact />
                    </div>
                  ) : (
                    <p className="text-sm leading-relaxed text-slate-900 whitespace-pre-wrap break-words">
                      {rec.message}
                    </p>
                  )}
                </article>
              ))}
            </div>

            <div className="hidden sm:block bg-white border border-[#E2E5EC] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E5EC] bg-[#FAFBFD] text-xs font-semibold text-slate-600">
                      <th scope="col" className="py-3 px-4 whitespace-nowrap">
                        Day
                      </th>
                      <th scope="col" className="py-3 px-4 whitespace-nowrap">
                        Time (UTC)
                      </th>
                      <th scope="col" className="py-3 px-4 whitespace-nowrap">
                        Type
                      </th>
                      <th scope="col" className="py-3 px-4 whitespace-nowrap">
                        Language
                      </th>
                      <th scope="col" className="py-3 px-4 min-w-[260px]">
                        Message
                      </th>
                      <th scope="col" className="py-3 px-4 whitespace-nowrap">
                        Conversation
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECEF] text-sm text-slate-800">
                    {filtered.map((rec) => (
                      <tr key={rec.id} className="hover:bg-[#FAFBFD] transition-colors align-top">
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                          {rec.day}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                          {rec.timeUtc}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-800 whitespace-nowrap">
                          {rec.type}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {rec.language}
                        </td>
                        <td className="py-3 px-4 text-sm leading-relaxed text-slate-900 break-words max-w-xl">
                          {rec.type.startsWith('Answer') ? (
                            <MarkdownMessage content={rec.message} compact />
                          ) : (
                            <div className="whitespace-pre-wrap">{rec.message}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                          {rec.conversation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
