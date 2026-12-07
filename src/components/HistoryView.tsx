import React, { useMemo, useState } from 'react';
import { Download, MessageSquare, Search } from 'lucide-react';
import { LANGUAGE_KEYS } from '../shared/constants';
import {
  computeHistoryStats,
  filterHistoryRecords,
  formatHistoryRecords,
  generateHistoryCsv,
  getUniqueDaysDescending,
} from '../shared/formatters';
import type { StoredMessageRow } from '../types';

interface HistoryViewProps {
  rows: StoredMessageRow[];
  isLoading: boolean;
  error: string | null;
  onStartChat: () => void;
}

export function HistoryView({ rows, isLoading, error, onStartChat }: HistoryViewProps) {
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
      <div className="p-6 sm:p-8 max-w-6xl mx-auto w-full space-y-6" aria-label="Loading full history">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-20 bg-zinc-100 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-zinc-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 sm:p-8 max-w-6xl mx-auto w-full">
        <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
          {error}
        </div>
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <div className="p-6 sm:p-8 max-w-4xl mx-auto w-full py-16">
        <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">
            Complete Question &amp; Answer Record
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            No messages yet — start chatting and they&apos;ll appear here with full UTC timestamps, language tags, and CSV export.
          </p>
          <button
            type="button"
            onClick={onStartChat}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            <span>Start a Conversation</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download as CSV</span>
          </button>
        </div>

        <section
          aria-label="Quick stats"
          className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-zinc-200 border border-zinc-200 rounded-xl overflow-hidden"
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
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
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
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-slate-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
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
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
          </div>
        </section>

        {filtered.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center space-y-3">
            <p className="text-sm text-slate-700">
              No messages match the current filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3.5 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="sm:hidden bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-200">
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
                  <p className="text-sm text-slate-900 whitespace-pre-wrap break-words">
                    {rec.message}
                  </p>
                </article>
              ))}
            </div>

            <div className="hidden sm:block bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-slate-600">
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
                  <tbody className="divide-y divide-zinc-200 text-sm text-slate-800">
                    {filtered.map((rec) => (
                      <tr key={rec.id} className="hover:bg-zinc-50 transition-colors align-top">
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
                        <td className="py-3 px-4 text-sm text-slate-900 whitespace-pre-wrap break-words max-w-xl">
                          {rec.message}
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
