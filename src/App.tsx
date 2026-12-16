import { useCallback, useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { ComposeStackView } from './components/ComposeStackView';
import { ContainerFilesView } from './components/ContainerFilesView';
import { LiveQueueView } from './components/LiveQueueView';
import { RunbookProofView } from './components/RunbookProofView';
import type { ActiveSection, QueueSnapshot, RepoFilesPayload } from './types';

const NAV_ITEMS: { id: ActiveSection; label: string }[] = [
  { id: 'live', label: 'Live App' },
  { id: 'files', label: 'Container Files' },
  { id: 'compose', label: 'Compose Stack' },
  { id: 'runbook', label: 'Runbook & Proof' },
];

export default function App() {
  const [section, setSection] = useState<ActiveSection>('live');
  const [queue, setQueue] = useState<QueueSnapshot | null>(null);
  const [queueLoading, setQueueLoading] = useState(true);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [audit, setAudit] = useState<RepoFilesPayload | null>(null);
  const [auditLoading, setAuditLoading] = useState(true);
  const [copiedOneCmd, setCopiedOneCmd] = useState(false);

  const loadQueue = useCallback(async () => {
    setQueueLoading(true);
    setQueueError(null);
    try {
      const res = await fetch('/api/queue');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as QueueSnapshot;
      setQueue(data);
    } catch (err) {
      setQueueError(err instanceof Error ? err.message : 'Unable to reach queue API');
    } finally {
      setQueueLoading(false);
    }
  }, []);

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    try {
      const res = await fetch('/api/files');
      if (res.ok) {
        const data = (await res.json()) as RepoFilesPayload;
        setAudit(data);
      }
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
    void loadAudit();
  }, [loadQueue, loadAudit]);

  const handleTakeToken = async (): Promise<number | null> => {
    const res = await fetch('/api/tokens', { method: 'POST' });
    if (!res.ok) {
      return null;
    }
    const payload = (await res.json()) as { token: { id: number } };
    await loadQueue();
    return payload.token.id;
  };

  const handleCallNext = async (staffKey: string): Promise<void> => {
    const res = await fetch('/api/staff/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffKey }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `Request failed (${res.status})`);
    }
    const nextSnapshot = (await res.json()) as QueueSnapshot;
    setQueue(nextSnapshot);
  };

  const handleResetQueue = async (): Promise<void> => {
    const res = await fetch('/api/queue/reset', { method: 'POST' });
    if (res.ok) {
      const nextSnapshot = (await res.json()) as QueueSnapshot;
      setQueue(nextSnapshot);
    }
  };

  const handleCopyOneCommand = async () => {
    await navigator.clipboard.writeText('cp .env.example .env && docker compose up --build');
    setCopiedOneCmd(true);
    setTimeout(() => setCopiedOneCmd(false), 1800);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#live"
            onClick={(e) => {
              e.preventDefault();
              setSection('live');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Canteen Queue
          </a>

          <nav className="hidden md:flex items-center gap-6" aria-label="Workspace sections">
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-slate-900 border-blue-600'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleCopyOneCommand}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedOneCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedOneCmd ? 'Command Copied' : 'Copy Run Command'}
          </button>
        </div>

        {/* Mobile Nav Strip */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                section === item.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8">
        {section === 'live' && (
          <LiveQueueView
            queue={queue}
            loading={queueLoading}
            error={queueError}
            onRefresh={loadQueue}
            onTakeToken={handleTakeToken}
            onCallNext={handleCallNext}
            onResetQueue={handleResetQueue}
          />
        )}
        {section === 'files' && <ContainerFilesView audit={audit} loading={auditLoading} />}
        {section === 'compose' && <ComposeStackView />}
        {section === 'runbook' && <RunbookProofView />}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Canteen Queue · Containerised Application Workbench</span>
          <span>Multi-stage Dockerfile · .dockerignore · docker-compose.yml · PostgreSQL 18</span>
        </div>
      </footer>
    </div>
  );
}
