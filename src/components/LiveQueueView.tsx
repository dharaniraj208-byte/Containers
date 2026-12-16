import { useState } from 'react';
import { Check, Copy, Play, RefreshCw, RotateCcw, Terminal } from 'lucide-react';
import type { QueueSnapshot } from '../types';

interface LiveQueueViewProps {
  queue: QueueSnapshot | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onTakeToken: () => Promise<number | null>;
  onCallNext: (staffKey: string) => Promise<void>;
  onResetQueue: () => Promise<void>;
}

export function LiveQueueView({
  queue,
  loading,
  error,
  onRefresh,
  onTakeToken,
  onCallNext,
  onResetQueue,
}: LiveQueueViewProps) {
  const [myTokenId, setMyTokenId] = useState<number | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [calling, setCalling] = useState(false);
  const [staffKey, setStaffKey] = useState('practice-key-123');
  const [staffMessage, setStaffMessage] = useState<string | null>(null);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [endpointOutput, setEndpointOutput] = useState<string | null>(null);
  const [activeEndpoint, setActiveEndpoint] = useState<'healthz' | 'readyz' | 'metrics' | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  // Interactive container restart simulator state
  const [volumeMount, setVolumeMount] = useState<'/var/lib/postgresql' | '/var/lib/postgresql/data'>('/var/lib/postgresql');
  const [containerState, setContainerState] = useState<'running' | 'stopped'>('running');
  const [rememberedToken, setRememberedToken] = useState<number>(104);
  const [simResult, setSimResult] = useState<string>(
    'Container stack running. Volume pgdata is mounted at /var/lib/postgresql (Postgres 18 layout).'
  );

  const handleTake = async () => {
    setIssuing(true);
    try {
      const id = await onTakeToken();
      if (id !== null) {
        setMyTokenId(id);
        setRememberedToken(id);
      }
    } finally {
      setIssuing(false);
    }
  };

  const handleCallNext = async (e: React.FormEvent) => {
    e.preventDefault();
    setCalling(true);
    setStaffMessage(null);
    setStaffError(null);
    try {
      await onCallNext(staffKey);
      setStaffMessage('Queue advanced to the next waiting token.');
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Unable to call next token');
    } finally {
      setCalling(false);
    }
  };

  const inspectEndpoint = async (endpoint: 'healthz' | 'readyz' | 'metrics') => {
    setActiveEndpoint(endpoint);
    try {
      const res = await fetch(`/${endpoint}`);
      const text = await res.text();
      if (endpoint === 'metrics') {
        setEndpointOutput(text.trim());
      } else {
        setEndpointOutput(JSON.stringify(JSON.parse(text), null, 2));
      }
    } catch (err) {
      setEndpointOutput(err instanceof Error ? err.message : 'Request failed');
    }
  };

  const handleSimCycle = (mode: 'down_up' | 'down_v_up') => {
    setContainerState('stopped');
    setTimeout(() => {
      setContainerState('running');
      if (mode === 'down_v_up') {
        setSimResult(
          `FAIL: Ran docker compose down -v. Named volume pgdata was deleted; token #${rememberedToken} no longer exists.`
        );
      } else if (volumeMount === '/var/lib/postgresql/data') {
        setSimResult(
          `FAIL: Token #${rememberedToken} vanished after docker compose down! Postgres 18 stores data in /var/lib/postgresql, not /var/lib/postgresql/data.`
        );
      } else {
        setSimResult(
          `PASS: docker compose down && docker compose up -d completed. Token #${rememberedToken} survived inside pgdata (/var/lib/postgresql).`
        );
      }
    }, 180);
  };

  const copySmokeCommand = async () => {
    await navigator.clipboard.writeText(
      'docker compose up --build -d && curl -s http://localhost:8080/readyz'
    );
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  const myTokenInWaiting = queue?.waitingTokens.findIndex((t) => t.id === myTokenId) ?? -1;
  const isServingMine = queue?.serving === myTokenId && myTokenId !== null;
  const isServedMine = queue?.recentServed.some((t) => t.id === myTokenId) ?? false;

  return (
    <div className="space-y-8">
      {/* Header summary */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            Canteen Queue Service · Store: {queue?.store ?? 'loading'} · Version {queue?.version ?? '0.3.0'}
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Live Application & Persistence Verification
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Test the real Express queue API running on this server, inspect container health probes and redacted JSON logs, and verify how PostgreSQL 18 volume mounts preserve tokens across restarts.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh State
          </button>
          <button
            type="button"
            onClick={onResetQueue}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Queue
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800" role="alert">
          Error loading queue: {error}
        </div>
      )}

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-xs font-medium text-slate-500">Now Serving</span>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {queue?.serving ? `#${queue.serving}` : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-500">Active counter token</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-xs font-medium text-slate-500">Tokens Waiting</span>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {queue?.waitingCount ?? 0}
          </div>
          <p className="mt-1 text-xs text-slate-500">Queued in order</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-xs font-medium text-slate-500">Estimated Wait</span>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {queue ? `${queue.nextWaitMinutes} min` : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-500">For a new token</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-xs font-medium text-slate-500">Storage Backend</span>
          <div className="mt-2 text-lg font-semibold text-slate-900 font-mono">
            {queue?.store === 'postgres' ? 'PostgreSQL 18' : 'In-Memory'}
          </div>
          <p className="mt-1 text-xs text-slate-500 truncate">
            {queue?.store === 'postgres' ? 'DATABASE_URL connected' : 'Set DATABASE_URL via Compose'}
          </p>
        </div>
      </div>

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Customer Token & Staff Counter */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Take a Queue Token</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Issues a persistent token row via <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">POST /api/tokens</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTake}
                disabled={issuing}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {issuing ? 'Issuing...' : 'Take a Token'}
              </button>
            </div>

            <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-xs font-medium text-slate-500">Your Token</span>
                <div className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
                  {myTokenId !== null ? `#${myTokenId}` : 'None yet'}
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {myTokenId === null && 'Click "Take a Token" to join the queue.'}
                  {isServingMine && 'It is your turn at the counter now.'}
                  {isServedMine && 'Your token has already been served.'}
                  {myTokenId !== null && !isServingMine && !isServedMine && myTokenInWaiting >= 0 && (
                    <>Position {myTokenInWaiting + 1} in line · Est. {(myTokenInWaiting + 1) * 3} min wait</>
                  )}
                </p>
              </div>

              <div>
                <span className="text-xs font-medium text-slate-500">Waiting Line</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {queue?.waitingTokens.length ? (
                    queue.waitingTokens.map((t) => (
                      <span
                        key={t.id}
                        className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md border ${
                          t.id === myTokenId
                            ? 'bg-blue-50 border-blue-200 text-blue-800 font-semibold'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        #{t.id}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">No tokens waiting</span>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">Counter Staff Controls</h2>
            <p className="mt-1 text-sm text-slate-600">
              Authenticated via <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">STAFF_KEY</code> environment variable. Default preview key: <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">practice-key-123</code>.
            </p>
            <form onSubmit={handleCallNext} className="mt-4 flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label htmlFor="staff-key" className="sr-only">Staff key</label>
                <input
                  id="staff-key"
                  type="password"
                  value={staffKey}
                  onChange={(e) => setStaffKey(e.target.value)}
                  placeholder="Enter STAFF_KEY"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 font-mono"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={calling}
                className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {calling ? 'Calling...' : 'Call Next Token'}
              </button>
            </form>
            {staffMessage && <p className="mt-2.5 text-xs font-medium text-emerald-700">{staffMessage}</p>}
            {staffError && <p className="mt-2.5 text-xs font-medium text-red-700">{staffError}</p>}
          </section>

          {/* Health Probes & Metrics */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Container Health & Metrics Probes</h2>
                <p className="mt-1 text-xs text-slate-600">
                  Live responses from the Express endpoints queried by Dockerfile HEALTHCHECK and Compose.
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg shrink-0">
                {(['healthz', 'readyz', 'metrics'] as const).map((ep) => (
                  <button
                    key={ep}
                    type="button"
                    onClick={() => inspectEndpoint(ep)}
                    className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      activeEndpoint === ep
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    /{ep}
                  </button>
                ))}
              </div>
            </div>
            {endpointOutput ? (
              <pre className="mt-4 p-4 bg-slate-950 text-slate-100 text-xs font-mono rounded-lg overflow-x-auto leading-relaxed">
                {endpointOutput}
              </pre>
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                Select <code className="font-mono">/healthz</code>, <code className="font-mono">/readyz</code>, or <code className="font-mono">/metrics</code> above to inspect live container probe output.
              </p>
            )}
          </section>
        </div>

        {/* Right: Volume Persistence Simulator & Redacted Logs */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">Postgres 18 Volume Persistence Lab</h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Postgres 18 stores data in <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">/var/lib/postgresql</code>. Using the legacy v17 path (<code className="font-mono bg-slate-100 px-1 py-0.5 rounded">/var/lib/postgresql/data</code>) causes tokens to vanish on restart.
            </p>

            <div className="mt-4 space-y-3">
              <div className="text-xs font-medium text-slate-700">Volume mount path in docker-compose.yml</div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setVolumeMount('/var/lib/postgresql')}
                  className={`text-left px-3 py-2 text-xs font-mono rounded-lg border transition-colors cursor-pointer ${
                    volumeMount === '/var/lib/postgresql'
                      ? 'bg-blue-50 border-blue-300 text-blue-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  pgdata:/var/lib/postgresql (Postgres 18 — Correct)
                </button>
                <button
                  type="button"
                  onClick={() => setVolumeMount('/var/lib/postgresql/data')}
                  className={`text-left px-3 py-2 text-xs font-mono rounded-lg border transition-colors cursor-pointer ${
                    volumeMount === '/var/lib/postgresql/data'
                      ? 'bg-amber-50 border-amber-300 text-amber-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  pgdata:/var/lib/postgresql/data (Postgres 17 path — Bug)
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSimCycle('down_up')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Run down &amp;&amp; up -d
              </button>
              <button
                type="button"
                onClick={() => handleSimCycle('down_v_up')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Run down -v &amp;&amp; up -d
              </button>
            </div>

            <div
              className={`mt-4 p-3.5 rounded-lg border text-xs font-mono leading-relaxed ${
                containerState === 'stopped'
                  ? 'bg-slate-100 border-slate-200 text-slate-600'
                  : simResult.startsWith('PASS')
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : simResult.startsWith('FAIL')
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {containerState === 'stopped' ? 'Stopping containers and recreating network...' : simResult}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-600 truncate">
                <Terminal className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <code className="font-mono truncate">docker compose up --build -d</code>
              </div>
              <button
                type="button"
                onClick={copySmokeCommand}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors shrink-0 cursor-pointer"
              >
                {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCmd ? 'Copied' : 'Copy'}
              </button>
            </div>
          </section>

          {/* Structured JSON Log Stream */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Structured JSON Logs</h2>
              <span className="text-xs font-mono text-slate-500">Secrets redacted</span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Every log line emits <code className="font-mono">database</code> status without exposing credentials.
            </p>
            <div className="mt-3 max-h-64 overflow-y-auto space-y-2 bg-slate-950 rounded-lg p-3.5">
              {(queue?.logs ?? []).map((entry, idx) => (
                <div key={`${entry.ts}-${idx}`} className="text-[11px] font-mono text-slate-200 leading-relaxed break-all">
                  {JSON.stringify(entry)}
                </div>
              ))}
              {(!queue?.logs || queue.logs.length === 0) && (
                <div className="text-xs font-mono text-slate-400">Waiting for application events...</div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
