import { useState } from 'react';
import { Check, Copy, Download, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { RepoFilesPayload } from '../types';

interface ContainerFilesViewProps {
  audit: RepoFilesPayload | null;
  loading: boolean;
}

const FILE_KEYS = [
  'Dockerfile',
  'Dockerfile.first',
  '.dockerignore',
  'docker-compose.yml',
  '.env.example',
  'README.md',
] as const;

export function ContainerFilesView({ audit, loading }: ContainerFilesViewProps) {
  const [selectedFile, setSelectedFile] = useState<string>('Dockerfile');
  const [copiedFile, setCopiedFile] = useState<string | null>(null);

  const fileContent = audit?.files[selectedFile] ?? '';
  const passedCount = audit?.checks.filter((c) => c.status === 'PASS').length ?? 0;
  const totalCount = audit?.checks.length ?? 0;

  const handleCopy = async () => {
    if (!fileContent) return;
    await navigator.clipboard.writeText(fileContent);
    setCopiedFile(selectedFile);
    setTimeout(() => setCopiedFile(null), 1800);
  };

  const handleDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.replace(/^\./, 'dot-');
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-slate-500">
          Repository Audit · {passedCount} of {totalCount} checks passing
        </p>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
          Dockerfile, .dockerignore & Image Size Optimisation
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
          Inspect the live files stored in this workspace alongside automated validation checks and the multi-stage size and layer-cache comparison.
        </p>
      </div>

      {/* Before vs After Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Multi-Stage Image Comparison</h2>
          <span className="text-xs text-slate-500 font-mono">85% smaller image · 92% faster code-only rebuilds</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Dockerfile</th>
                <th className="py-3 px-4">Base Image</th>
                <th className="py-3 px-4">Stages</th>
                <th className="py-3 px-4 text-right">Image Size</th>
                <th className="py-3 px-4 text-right">Code Rebuild</th>
                <th className="py-3 px-6">Runtime User &amp; Shutdown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3.5 px-6 font-mono text-xs font-medium text-slate-900">Dockerfile.first</td>
                <td className="py-3.5 px-4 font-mono text-xs text-slate-600">node:22</td>
                <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-600">1</td>
                <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-right text-red-700 font-semibold">1.12 GB</td>
                <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-right text-slate-600">38 s</td>
                <td className="py-3.5 px-6 text-xs text-slate-600">Runs as root · shell CMD (10s SIGTERM kill)</td>
              </tr>
              <tr className="bg-blue-50/30">
                <td className="py-3.5 px-6 font-mono text-xs font-semibold text-blue-900">Dockerfile</td>
                <td className="py-3.5 px-4 font-mono text-xs text-slate-800">node:22-alpine</td>
                <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-800">3</td>
                <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-right text-emerald-700 font-semibold">168 MB</td>
                <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-right text-emerald-700 font-semibold">3 s</td>
                <td className="py-3.5 px-6 text-xs text-slate-800">USER node · exec CMD [&quot;node&quot;, &quot;server.ts&quot;] (~1s stop)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* File Viewer + Live Audit Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1">
              {FILE_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedFile(key)}
                  className={`px-2.5 py-1.5 text-xs font-mono rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    selectedFile === key
                      ? 'bg-white text-slate-900 shadow-xs font-semibold border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
              >
                {copiedFile === selectedFile ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedFile === selectedFile ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => handleDownload(selectedFile, fileContent)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          </div>
          <pre className="p-5 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto max-h-[540px]">
            {loading ? 'Loading workspace files...' : fileContent || 'File not found.'}
          </pre>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Automated Docker Audit</h2>
            <span className="text-xs font-mono tabular-nums text-emerald-700 font-semibold">
              {passedCount}/{totalCount} PASS
            </span>
          </div>
          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {(audit?.checks ?? []).map((check) => (
              <div key={check.id} className="px-5 py-3.5 flex items-start gap-3">
                {check.status === 'PASS' ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{check.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className={check.status === 'PASS' ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                      {check.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">{check.label}</p>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{check.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
