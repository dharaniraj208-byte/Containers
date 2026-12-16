import { useEffect, useState } from 'react';
import { Check, Copy, CheckSquare, Square } from 'lucide-react';

interface ChecklistItem {
  id: string;
  label: string;
  category: 'Passing' | 'Upgrade';
  detail: string;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'dockerfile-small',
    label: 'Dockerfile written with small pinned base image (node:22-alpine)',
    category: 'Passing',
    detail: 'Multi-stage build separates dependency install, frontend build, and minimal runtime.',
  },
  {
    id: 'dockerignore',
    label: '.dockerignore excludes node_modules, .git, and .env',
    category: 'Passing',
    detail: 'Keeps build context lean and prevents credentials from leaking into image layers.',
  },
  {
    id: 'compose-env',
    label: 'docker-compose.yml runs app + Postgres 18 with env vars from .env',
    category: 'Passing',
    detail: 'Uses depends_on condition: service_healthy, @db:5432, and pgdata:/var/lib/postgresql.',
  },
  {
    id: 'one-command-docs',
    label: 'One-command build & run documented in README.md',
    category: 'Passing',
    detail: 'Includes cp .env.example .env && docker compose up --build plus restart verification.',
  },
  {
    id: 'non-root-sigterm',
    label: 'Runs as non-root USER node with HEALTHCHECK & exec-form CMD',
    category: 'Upgrade',
    detail: 'Drops privileges and handles SIGTERM so docker stop completes in ~1 second.',
  },
  {
    id: 'registry-push',
    label: 'Multi-stage image tagged and pushed publicly to GHCR or Docker Hub',
    category: 'Upgrade',
    detail: 'Built with org.opencontainers.image.source label and verified via pull after logout.',
  },
];

const RUNBOOK_ROWS = [
  {
    scenario: 'Deploy latest commit',
    action: 'git pull && docker compose up -d --build',
    notes: 'Rebuilds only changed layers; pgdata volume preserves database rows.',
  },
  {
    scenario: 'Roll back bad release',
    action: 'Set previous APP_VERSION in .env && docker compose up -d',
    notes: 'Restarts app container against the existing image tag.',
  },
  {
    scenario: 'Inspect service logs',
    action: 'docker compose logs -f app db',
    notes: 'App emits structured JSON lines with database credentials redacted.',
  },
  {
    scenario: 'App crashes before DB is ready',
    action: 'Verify depends_on: db: condition: service_healthy',
    notes: 'Ensure DB healthcheck uses pg_isready and DATABASE_URL uses @db:5432.',
  },
  {
    scenario: 'Tokens vanish on compose down',
    action: 'Check volume mount is pgdata:/var/lib/postgresql',
    notes: 'Postgres 18 requires /var/lib/postgresql (not /var/lib/postgresql/data).',
  },
  {
    scenario: 'exec format error on cloud host',
    action: 'Rebuild with --platform linux/amd64 --push',
    notes: 'Required when building on Apple Silicon (arm64) for amd64 servers.',
  },
];

export function RunbookProofView() {
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('canteen_docker_checklist');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage read errors
    }
    return {
      'dockerfile-small': true,
      dockerignore: true,
      'compose-env': true,
      'one-command-docs': true,
      'non-root-sigterm': true,
    };
  });

  const [registry, setRegistry] = useState<'ghcr' | 'dockerhub'>('ghcr');
  const [handle, setHandle] = useState('your-github-name');
  const [tag, setTag] = useState('0.3.0');
  const [appleSilicon, setAppleSilicon] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('canteen_docker_checklist', JSON.stringify(checked));
    } catch {
      // ignore storage write errors
    }
  }, [checked]);

  const toggleItem = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const normalizedHandle = (handle || 'your-name').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-');
  const imageRef =
    registry === 'ghcr'
      ? `ghcr.io/${normalizedHandle}/canteen-queue:${tag || '0.3.0'}`
      : `${normalizedHandle}/canteen-queue:${tag || '0.3.0'}`;

  const pushCommands =
    registry === 'ghcr'
      ? [
          `docker login ghcr.io -u ${handle || 'YOUR-GITHUB-NAME'}`,
          appleSilicon
            ? `docker buildx build --platform linux/amd64 --label "org.opencontainers.image.source=https://github.com/${handle || 'YOUR-GITHUB-NAME'}/canteen-queue" -t ${imageRef} --push .`
            : `docker build --label "org.opencontainers.image.source=https://github.com/${handle || 'YOUR-GITHUB-NAME'}/canteen-queue" -t ${imageRef} .\ndocker push ${imageRef}`,
          `# Verify anyone can pull without credentials:\ndocker logout ghcr.io\ndocker image rm ${imageRef}\ndocker run --rm -p 8080:8080 -e STAFF_KEY=practice-key-123 ${imageRef}`,
        ].join('\n')
      : [
          `docker login`,
          appleSilicon
            ? `docker buildx build --platform linux/amd64 -t ${imageRef} --push .`
            : `docker build -t ${imageRef} .\ndocker push ${imageRef}`,
          `# Verify clean pull:\ndocker image rm ${imageRef}\ndocker run --rm -p 8080:8080 -e STAFF_KEY=practice-key-123 ${imageRef}`,
        ].join('\n');

  const oneCommandSnippet = `cp .env.example .env\ndocker compose up --build`;

  const copyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const completedCount = CHECKLIST_ITEMS.filter((item) => checked[item.id]).length;

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-slate-500">
          Documentation · {completedCount} of {CHECKLIST_ITEMS.length} checklist items verified
        </p>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
          One-Command Startup, Registry Push & Runbook
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
          Everything needed to build and run the stack from a fresh clone, verify data persistence across restarts, publish the multi-stage image, and troubleshoot common failures.
        </p>
      </div>

      {/* One-Command Setup + Passing Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Build &amp; Run With One Command</h2>
            <button
              type="button"
              onClick={() => copyText('one-cmd', oneCommandSnippet)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              {copiedId === 'one-cmd' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === 'one-cmd' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono rounded-lg overflow-x-auto leading-relaxed">
            {oneCommandSnippet}
          </pre>
          <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
            <p>
              <strong className="text-slate-900">1. App &amp; Database startup:</strong> Compose starts <code className="font-mono">db</code> (<code className="font-mono">postgres:18-alpine</code>), waits for <code className="font-mono">pg_isready</code> to report healthy, then starts <code className="font-mono">app</code> on port <code className="font-mono">8080</code>.
            </p>
            <p>
              <strong className="text-slate-900">2. Verify persistence across restarts:</strong> Issue a token via <code className="font-mono">POST /api/tokens</code>, run <code className="font-mono">docker compose down &amp;&amp; docker compose up -d</code>, and check <code className="font-mono">GET /api/queue</code> to confirm the token remains intact in <code className="font-mono">pgdata</code>.
            </p>
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Submission Checklist</h2>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {completedCount}/{CHECKLIST_ITEMS.length}
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {CHECKLIST_ITEMS.map((item) => {
              const isDone = Boolean(checked[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className="w-full text-left px-6 py-3.5 flex items-start gap-3 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  {isDone ? (
                    <CheckSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-xs text-slate-500">{item.category}</div>
                    <div className={`text-sm font-medium ${isDone ? 'text-slate-900' : 'text-slate-700'}`}>
                      {item.label}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{item.detail}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Registry Push Command Builder */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Container Registry Push Generator</h2>
            <p className="mt-1 text-xs text-slate-600">
              Automatically enforces lowercase repository names for GHCR and optional <code className="font-mono">linux/amd64</code> cross-builds for Apple Silicon Macs.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setRegistry('ghcr')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                registry === 'ghcr' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              GitHub Container Registry
            </button>
            <button
              type="button"
              onClick={() => setRegistry('dockerhub')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                registry === 'dockerhub' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Docker Hub
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="reg-handle" className="block text-xs font-medium text-slate-700 mb-1">
              {registry === 'ghcr' ? 'GitHub Username' : 'Docker Hub Username'}
            </label>
            <input
              id="reg-handle"
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label htmlFor="reg-tag" className="block text-xs font-medium text-slate-700 mb-1">
              Version Tag
            </label>
            <input
              id="reg-tag"
              type="text"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setAppleSilicon((v) => !v)}
              className={`w-full px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                appleSilicon
                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Apple Silicon (--platform linux/amd64): {appleSilicon ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => copyText('push-cmds', pushCommands)}
            className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md cursor-pointer"
          >
            {copiedId === 'push-cmds' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedId === 'push-cmds' ? 'Copied' : 'Copy'}
          </button>
          <pre className="p-4 pr-24 bg-slate-950 text-slate-100 text-xs font-mono rounded-lg overflow-x-auto leading-relaxed">
            {pushCommands}
          </pre>
        </div>
      </section>

      {/* Runbook Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Operations Runbook &amp; Troubleshooting</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Scenario</th>
                <th className="py-3 px-4">Command / Fix</th>
                <th className="py-3 px-6">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {RUNBOOK_ROWS.map((row) => (
                <tr key={row.scenario} className="hover:bg-slate-50/70">
                  <td className="py-3 px-6 font-medium text-slate-900 text-xs">{row.scenario}</td>
                  <td className="py-3 px-4 font-mono text-xs text-blue-800">{row.action}</td>
                  <td className="py-3 px-6 text-xs text-slate-600">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
