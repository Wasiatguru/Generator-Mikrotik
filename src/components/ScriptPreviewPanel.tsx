import React from 'react';
import { AlertCircle, AlertTriangle, Check, CheckCircle2, Copy, Download, Terminal, XCircle } from 'lucide-react';
import type { GeneratedOutput } from '../types/mikrotik';
import type { LabAuditReport } from '../utils/labAuditor';

interface ScriptPreviewPanelProps {
  output: GeneratedOutput;
  labReport: LabAuditReport;
  onDownload: () => void;
}

type ScriptFilter = 'all' | 'part1' | 'part2' | 'part3' | 'audit';

export const ScriptPreviewPanel: React.FC<ScriptPreviewPanelProps> = ({
  output,
  labReport,
  onDownload,
}) => {
  const [filter, setFilter] = React.useState<ScriptFilter>('all');
  const [copied, setCopied] = React.useState(false);
  const [wrapLines, setWrapLines] = React.useState(true);

  const activeScript =
    filter === 'all'
      ? output.fullScript
      : output.sections.find((s) => s.part === filter)?.script || output.fullScript;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeScript);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy via textarea if clipboard permission is restricted
      const textarea = document.createElement('textarea');
      textarea.value = activeScript;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <aside className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 flex flex-col overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold text-white truncate">
            Script RouterOS v7 (.rsc)
          </span>
        </div>
        <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
          {activeScript.split('\n').length} baris
        </span>
      </div>

      {/* Filter Tabs + Actions */}
      <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90">
        <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg">
          {(
            [
              ['all', 'Semua'],
              ['part1', 'Part 1'],
              ['part2', 'Part 2'],
              ['part3', 'Part 3'],
              ['audit', `Audit Lab (${labReport.passedCount}/${labReport.totalCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWrapLines((w) => !w)}
            aria-pressed={wrapLines}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {wrapLines ? 'Wrap: On' : 'Wrap: Off'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Salin Script
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh .rsc
          </button>
        </div>
      </div>

      {/* Validation Warnings/Errors */}
      {output.issues.length > 0 && (
        <div className="px-4 py-2.5 bg-slate-800/70 border-b border-slate-800 space-y-1.5">
          {output.issues.map((issue, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-2 text-xs ${
                issue.severity === 'error' ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Code Viewport or Lab Audit Report */}
      {filter === 'audit' ? (
        <div
          data-testid="lab-audit-report"
          className="p-4 space-y-3 overflow-auto max-h-[680px] bg-slate-900"
        >
          <div className="pb-3 border-b border-slate-800 flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-white">
                Verifikasi Laboratorium RouterOS v7 (hAP ax²)
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Memeriksa konflik mangle PCC vs Queue Tree, scope recursive route, Hotspot NAT OpenDNS 443, dan subnet pool.
              </p>
            </div>
            <span
              className={`text-xs font-mono font-semibold shrink-0 ${
                labReport.overallStatus === 'pass'
                  ? 'text-emerald-400'
                  : labReport.overallStatus === 'warn'
                    ? 'text-amber-300'
                    : 'text-rose-400'
              }`}
            >
              {labReport.passedCount}/{labReport.totalCount} Lulus
            </span>
          </div>

          <div className="divide-y divide-slate-800">
            {labReport.items.map((item) => (
              <div key={item.id} className="py-3 first:pt-1 last:pb-1 flex items-start gap-2.5">
                {item.status === 'pass' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : item.status === 'warn' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100">{item.title}</div>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <pre
          data-testid="rsc-script-output"
          className={`p-4 text-xs leading-relaxed font-mono text-slate-200 overflow-auto max-h-[680px] ${
            wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
          }`}
        >
          {activeScript}
        </pre>
      )}
    </aside>
  );
};
