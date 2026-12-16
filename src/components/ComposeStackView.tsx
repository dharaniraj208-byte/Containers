import { useState } from 'react';
import { Check, Copy, Download, AlertCircle, CheckCircle2 } from 'lucide-react';

export function ComposeStackView() {
  const [pgUser, setPgUser] = useState('canteen');
  const [pgPassword, setPgPassword] = useState('canteen2026pass');
  const [pgDb, setPgDb] = useState('canteen');
  const [staffKey, setStaffKey] = useState('canteenStaffKey99');
  const [hostPort, setHostPort] = useState('8080');
  const [appVersion, setAppVersion] = useState('0.3.0');
  const [copiedEnv, setCopiedEnv] = useState(false);

  const hasUnsafePasswordChars = /[@:/\s?#]/.test(pgPassword);
  const isStaffKeyShort = staffKey.trim().length < 12;

  const generatedEnv = [
    `# Generated .env (keep untracked; never commit to git)`,
    `POSTGRES_USER=${pgUser || 'canteen'}`,
    `POSTGRES_PASSWORD=${pgPassword || 'change_me_123'}`,
    `POSTGRES_DB=${pgDb || 'canteen'}`,
    `PORT=${hostPort || '8080'}`,
    `HOST=0.0.0.0`,
    `STAFF_KEY=${staffKey || 'change_me_staff_key_min_12_chars'}`,
    `APP_VERSION=${appVersion || '0.3.0'}`,
  ].join('\n');

  const copyEnv = async () => {
    await navigator.clipboard.writeText(generatedEnv);
    setCopiedEnv(true);
    setTimeout(() => setCopiedEnv(false), 1800);
  };

  const downloadEnv = () => {
    const blob = new Blob([generatedEnv + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dot-env.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-slate-500">
          Docker Compose Stack · App + PostgreSQL 18 + Optional Adminer
        </p>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
          Compose Topology & Environment Configuration
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
          Configure environment variables cleanly outside the image, inspect how Compose isolates internal database traffic, and validate credentials before launching.
        </p>
      </div>

      {/* Custom SVG Architecture Diagram */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <h2 className="text-base font-semibold text-slate-900">Service & Volume Architecture</h2>
          <span className="text-xs font-mono text-slate-500">docker-compose.yml</span>
        </div>
        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 920 260"
            className="w-full min-w-[680px] h-auto"
            role="img"
            aria-label="Docker Compose architecture diagram showing host ports, app container, PostgreSQL 18 database container, and pgdata volume"
          >
            {/* Compose Private Network Boundary */}
            <rect x="210" y="16" width="520" height="228" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="6 4" />
            <text x="230" y="40" fill="#475569" fontSize="12" fontWeight="600" fontFamily="JetBrains Mono, monospace">
              Compose Private Network (default)
            </text>

            {/* Host Machine */}
            <rect x="16" y="64" width="150" height="128" rx="10" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
            <text x="32" y="92" fill="#0f172a" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              Host Machine
            </text>
            <text x="32" y="116" fill="#475569" fontSize="11.5" fontFamily="JetBrains Mono, monospace">
              localhost:{hostPort || '8080'}
            </text>
            <text x="32" y="140" fill="#64748b" fontSize="11" fontFamily="DM Sans, sans-serif">
              .env injected at
            </text>
            <text x="32" y="156" fill="#64748b" fontSize="11" fontFamily="DM Sans, sans-serif">
              container startup
            </text>

            {/* Arrow Host -> App */}
            <line x1="166" y1="128" x2="236" y2="128" stroke="#2563eb" strokeWidth="2" />
            <polygon points="236,123 246,128 236,133" fill="#2563eb" />
            <text x="176" y="118" fill="#1d4ed8" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
              :{hostPort || '8080'}:8080
            </text>

            {/* App Service */}
            <rect x="248" y="64" width="210" height="128" rx="10" fill="#ffffff" stroke="#2563eb" strokeWidth="1.5" />
            <text x="266" y="90" fill="#0f172a" fontSize="13.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              app (Node 22 Alpine)
            </text>
            <text x="266" y="112" fill="#334155" fontSize="11" fontFamily="JetBrains Mono, monospace">
              USER node · PORT 8080
            </text>
            <text x="266" y="132" fill="#475569" fontSize="11" fontFamily="JetBrains Mono, monospace">
              HEALTHCHECK /healthz
            </text>
            <text x="266" y="152" fill="#475569" fontSize="11" fontFamily="JetBrains Mono, monospace">
              depends_on: service_healthy
            </text>
            <text x="266" y="174" fill="#1d4ed8" fontSize="11" fontFamily="JetBrains Mono, monospace">
              POST /api/tokens · /readyz
            </text>

            {/* Arrow App -> DB */}
            <line x1="458" y1="128" x2="508" y2="128" stroke="#0f172a" strokeWidth="2" />
            <polygon points="508,123 518,128 508,133" fill="#0f172a" />
            <text x="463" y="118" fill="#334155" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
              @db:5432
            </text>

            {/* DB Service */}
            <rect x="520" y="64" width="190" height="128" rx="10" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
            <text x="538" y="90" fill="#0f172a" fontSize="13.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              db (Postgres 18 Alpine)
            </text>
            <text x="538" y="112" fill="#334155" fontSize="11" fontFamily="JetBrains Mono, monospace">
              Internal port: 5432
            </text>
            <text x="538" y="132" fill="#475569" fontSize="11" fontFamily="JetBrains Mono, monospace">
              Check: pg_isready
            </text>
            <text x="538" y="152" fill="#475569" fontSize="11" fontFamily="JetBrains Mono, monospace">
              DB: {pgDb || 'canteen'}
            </text>
            <text x="538" y="174" fill="#16a34a" fontSize="11" fontFamily="JetBrains Mono, monospace">
              No public host port
            </text>

            {/* Arrow DB -> Volume */}
            <line x1="710" y1="128" x2="760" y2="128" stroke="#0f172a" strokeWidth="2" />
            <polygon points="760,123 770,128 760,133" fill="#0f172a" />

            {/* Named Volume */}
            <rect x="772" y="76" width="132" height="104" rx="10" fill="#eff6ff" stroke="#93c5fd" strokeWidth="1.5" />
            <text x="786" y="104" fill="#1e3a8a" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              pgdata volume
            </text>
            <text x="786" y="126" fill="#1e40af" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
              /var/lib/postgresql
            </text>
            <text x="786" y="148" fill="#1e40af" fontSize="10.5" fontFamily="DM Sans, sans-serif">
              Survives compose down
            </text>
          </svg>
        </div>
      </section>

      {/* Interactive .env Configurator + Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Environment Variable Configurator</h2>
            <p className="mt-1 text-xs text-slate-600">
              Generate a valid local <code className="font-mono">.env</code> file matching <code className="font-mono">docker-compose.yml</code> without special characters that break URI parsing.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pg-user" className="block text-xs font-medium text-slate-700 mb-1">
                POSTGRES_USER
              </label>
              <input
                id="pg-user"
                type="text"
                value={pgUser}
                onChange={(e) => setPgUser(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="pg-db" className="block text-xs font-medium text-slate-700 mb-1">
                POSTGRES_DB
              </label>
              <input
                id="pg-db"
                type="text"
                value={pgDb}
                onChange={(e) => setPgDb(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pg-pass" className="block text-xs font-medium text-slate-700 mb-1">
              POSTGRES_PASSWORD
            </label>
            <input
              id="pg-pass"
              type="text"
              value={pgPassword}
              onChange={(e) => setPgPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {hasUnsafePasswordChars ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Avoid @, :, /, ?, #, or spaces in POSTGRES_PASSWORD because they break DATABASE_URL parsing.
              </p>
            ) : (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                URL-safe alphanumeric password for PostgreSQL connection string.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="cfg-staff-key" className="block text-xs font-medium text-slate-700 mb-1">
              STAFF_KEY
            </label>
            <input
              id="cfg-staff-key"
              type="text"
              value={staffKey}
              onChange={(e) => setStaffKey(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {isStaffKeyShort ? (
              <p className="mt-1.5 text-xs text-amber-700">Use at least 12 characters for STAFF_KEY.</p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">Passed to the app container at runtime; never baked into the image.</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-port" className="block text-xs font-medium text-slate-700 mb-1">
                Host PORT
              </label>
              <input
                id="cfg-port"
                type="text"
                value={hostPort}
                onChange={(e) => setHostPort(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="cfg-ver" className="block text-xs font-medium text-slate-700 mb-1">
                APP_VERSION
              </label>
              <input
                id="cfg-ver"
                type="text"
                value={appVersion}
                onChange={(e) => setAppVersion(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Generated .env &amp; Resolved DATABASE_URL</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={copyEnv}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                {copiedEnv ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedEnv ? 'Copied' : 'Copy .env'}
              </button>
              <button
                type="button"
                onClick={downloadEnv}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          </div>
          <pre className="p-5 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto">
            {generatedEnv}
          </pre>
          <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-2">
            <div className="text-xs font-semibold text-slate-700">Resolved internal connection string inside app container:</div>
            <code className="block p-3 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-800 break-all">
              postgresql://{pgUser || 'canteen'}:{'•'.repeat(Math.min(12, pgPassword.length || 8))}@db:5432/{pgDb || 'canteen'}
            </code>
            <p className="text-xs text-slate-500">
              Notice the hostname is <code className="font-mono">db</code> (the Compose service name), never <code className="font-mono">localhost</code>.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
