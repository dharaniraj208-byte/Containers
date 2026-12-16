import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const APP_VERSION = process.env.APP_VERSION || '0.3.0';
const STAFF_KEY = process.env.STAFF_KEY || 'practice-key-123';
const DATABASE_URL = process.env.DATABASE_URL || '';
const AVG_SERVICE_MINUTES = 3;
const startedAt = Date.now();

interface TokenRecord {
  id: number;
  status: 'waiting' | 'serving' | 'served';
  createdAt: string;
  calledAt: string | null;
}

interface LogEntry {
  ts: string;
  level: 'info' | 'warn' | 'error';
  event: string;
  store: 'postgres' | 'memory';
  database: string;
  detail?: string;
}

const logs: LogEntry[] = [];
const metrics = {
  requestsTotal: 0,
  tokensIssuedTotal: 0,
  tokensServedTotal: 0,
};

function recordLog(level: 'info' | 'warn' | 'error', event: string, detail?: string): void {
  const entry: LogEntry = {
    ts: new Date().toISOString(),
    level,
    event,
    store: pool ? 'postgres' : 'memory',
    database: DATABASE_URL ? 'set (hidden)' : 'not set',
    ...(detail ? { detail } : {}),
  };
  logs.unshift(entry);
  if (logs.length > 40) {
    logs.length = 40;
  }
  console.log(JSON.stringify(entry));
}

// Store implementation: PostgreSQL when DATABASE_URL is configured, memory fallback otherwise
let pool: Pool | null = null;

interface MemoryState {
  nextId: number;
  tokens: TokenRecord[];
}

const memoryState: MemoryState = {
  nextId: 105,
  tokens: [
    { id: 101, status: 'served', createdAt: new Date(Date.now() - 18 * 60000).toISOString(), calledAt: new Date(Date.now() - 14 * 60000).toISOString() },
    { id: 102, status: 'serving', createdAt: new Date(Date.now() - 9 * 60000).toISOString(), calledAt: new Date(Date.now() - 2 * 60000).toISOString() },
    { id: 103, status: 'waiting', createdAt: new Date(Date.now() - 5 * 60000).toISOString(), calledAt: null },
    { id: 104, status: 'waiting', createdAt: new Date(Date.now() - 2 * 60000).toISOString(), calledAt: null },
  ],
};

async function initStore(): Promise<void> {
  if (!DATABASE_URL) {
    recordLog('info', 'started', 'Running with in-memory store (set DATABASE_URL for PostgreSQL)');
    return;
  }

  pool = new Pool({ connectionString: DATABASE_URL });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tokens (
      id SERIAL PRIMARY KEY,
      status TEXT NOT NULL CHECK (status IN ('waiting', 'serving', 'served')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      called_at TIMESTAMPTZ
    );
  `);
  recordLog('info', 'started', 'Connected to PostgreSQL store');
}

async function getQueueSnapshot() {
  if (pool) {
    const res = await pool.query<{
      id: number;
      status: 'waiting' | 'serving' | 'served';
      created_at: Date;
      called_at: Date | null;
    }>('SELECT id, status, created_at, called_at FROM tokens ORDER BY id ASC');

    const rows: TokenRecord[] = res.rows.map((r) => ({
      id: r.id,
      status: r.status,
      createdAt: r.created_at.toISOString(),
      calledAt: r.called_at ? r.called_at.toISOString() : null,
    }));
    return formatSnapshot(rows);
  }
  return formatSnapshot(memoryState.tokens);
}

function formatSnapshot(tokens: TokenRecord[]) {
  const serving = tokens.find((t) => t.status === 'serving') || null;
  const waitingTokens = tokens.filter((t) => t.status === 'waiting');
  const recentServed = tokens.filter((t) => t.status === 'served').slice(-5).reverse();
  const waitingCount = waitingTokens.length;
  return {
    serving: serving ? serving.id : null,
    waitingCount,
    nextWaitMinutes: (waitingCount + (serving ? 1 : 0)) * AVG_SERVICE_MINUTES,
    waitingTokens,
    recentServed,
    store: pool ? ('postgres' as const) : ('memory' as const),
    databaseStatus: DATABASE_URL ? 'set (hidden)' : 'not set (in-memory fallback)',
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    version: APP_VERSION,
    logs: logs.slice(0, 20),
  };
}

async function issueToken(): Promise<{ token: TokenRecord; position: number; estimatedWaitMinutes: number }> {
  if (pool) {
    const res = await pool.query<{
      id: number;
      status: 'waiting';
      created_at: Date;
      called_at: Date | null;
    }>("INSERT INTO tokens (status) VALUES ('waiting') RETURNING id, status, created_at, called_at");
    const row = res.rows[0];
    const token: TokenRecord = {
      id: row.id,
      status: 'waiting',
      createdAt: row.created_at.toISOString(),
      calledAt: null,
    };
    const countRes = await pool.query<{ count: string }>("SELECT COUNT(*) AS count FROM tokens WHERE status = 'waiting' AND id <= $1", [token.id]);
    const position = Number(countRes.rows[0]?.count || 1);
    metrics.tokensIssuedTotal += 1;
    recordLog('info', 'token_issued', `Token #${token.id} added at position ${position}`);
    return { token, position, estimatedWaitMinutes: position * AVG_SERVICE_MINUTES };
  }

  const token: TokenRecord = {
    id: memoryState.nextId++,
    status: 'waiting',
    createdAt: new Date().toISOString(),
    calledAt: null,
  };
  memoryState.tokens.push(token);
  const position = memoryState.tokens.filter((t) => t.status === 'waiting').length;
  metrics.tokensIssuedTotal += 1;
  recordLog('info', 'token_issued', `Token #${token.id} added at position ${position}`);
  return { token, position, estimatedWaitMinutes: position * AVG_SERVICE_MINUTES };
}

async function getTokenStatus(id: number) {
  if (pool) {
    const res = await pool.query<{
      id: number;
      status: 'waiting' | 'serving' | 'served';
      created_at: Date;
      called_at: Date | null;
    }>('SELECT id, status, created_at, called_at FROM tokens WHERE id = $1', [id]);
    const row = res.rows[0];
    if (!row) return null;
    const aheadRes = await pool.query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM tokens WHERE status = 'waiting' AND id < $1",
      [id]
    );
    const ahead = row.status === 'waiting' ? Number(aheadRes.rows[0]?.count || 0) : 0;
    return {
      token: {
        id: row.id,
        status: row.status,
        createdAt: row.created_at.toISOString(),
        calledAt: row.called_at ? row.called_at.toISOString() : null,
      },
      ahead,
      estimatedWaitMinutes: row.status === 'waiting' ? (ahead + 1) * AVG_SERVICE_MINUTES : 0,
    };
  }

  const token = memoryState.tokens.find((t) => t.id === id);
  if (!token) return null;
  const ahead =
    token.status === 'waiting'
      ? memoryState.tokens.filter((t) => t.status === 'waiting' && t.id < id).length
      : 0;
  return {
    token,
    ahead,
    estimatedWaitMinutes: token.status === 'waiting' ? (ahead + 1) * AVG_SERVICE_MINUTES : 0,
  };
}

async function callNextToken(): Promise<{ called: number | null }> {
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("UPDATE tokens SET status = 'served' WHERE status = 'serving'");
      const nextRes = await client.query<{ id: number }>(
        "SELECT id FROM tokens WHERE status = 'waiting' ORDER BY id ASC LIMIT 1 FOR UPDATE SKIP LOCKED"
      );
      const nextRow = nextRes.rows[0];
      if (nextRow) {
        await client.query("UPDATE tokens SET status = 'serving', called_at = NOW() WHERE id = $1", [nextRow.id]);
        await client.query('COMMIT');
        metrics.tokensServedTotal += 1;
        recordLog('info', 'token_called', `Now serving token #${nextRow.id}`);
        return { called: nextRow.id };
      }
      await client.query('COMMIT');
      recordLog('info', 'queue_empty', 'Staff called next, but no tokens are waiting');
      return { called: null };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  const current = memoryState.tokens.find((t) => t.status === 'serving');
  if (current) {
    current.status = 'served';
  }
  const next = memoryState.tokens.find((t) => t.status === 'waiting');
  if (next) {
    next.status = 'serving';
    next.calledAt = new Date().toISOString();
    metrics.tokensServedTotal += 1;
    recordLog('info', 'token_called', `Now serving token #${next.id}`);
    return { called: next.id };
  }
  recordLog('info', 'queue_empty', 'Staff called next, but no tokens are waiting');
  return { called: null };
}

async function resetQueue(): Promise<void> {
  if (pool) {
    await pool.query('TRUNCATE TABLE tokens RESTART IDENTITY');
    recordLog('warn', 'queue_reset', 'All tokens cleared from PostgreSQL table');
    return;
  }
  memoryState.nextId = 105;
  memoryState.tokens = [
    { id: 101, status: 'served', createdAt: new Date(Date.now() - 18 * 60000).toISOString(), calledAt: new Date(Date.now() - 14 * 60000).toISOString() },
    { id: 102, status: 'serving', createdAt: new Date(Date.now() - 9 * 60000).toISOString(), calledAt: new Date(Date.now() - 2 * 60000).toISOString() },
    { id: 103, status: 'waiting', createdAt: new Date(Date.now() - 5 * 60000).toISOString(), calledAt: null },
    { id: 104, status: 'waiting', createdAt: new Date(Date.now() - 2 * 60000).toISOString(), calledAt: null },
  ];
  recordLog('warn', 'queue_reset', 'Demo queue reset to initial tokens');
}

function readRepoFile(filename: string): string {
  const fullPath = path.resolve(__dirname, filename);
  if (!fs.existsSync(fullPath)) {
    return '';
  }
  return fs.readFileSync(fullPath, 'utf-8');
}

function runDockerAudit() {
  const dockerfile = readRepoFile('Dockerfile');
  const dockerfileFirst = readRepoFile('Dockerfile.first');
  const dockerignore = readRepoFile('.dockerignore');
  const compose = readRepoFile('docker-compose.yml');
  const envExample = readRepoFile('.env.example');
  const readme = readRepoFile('README.md');

  const checks = [
    {
      id: 'pinned-alpine',
      category: 'Dockerfile',
      label: 'Pinned Alpine base image',
      status: /FROM\s+(\$\{NODE_IMAGE\}|node:\d+-alpine)/i.test(dockerfile) ? 'PASS' : 'FAIL',
      detail: 'Uses node:22-alpine via ARG NODE_IMAGE so builds are reproducible and compact.',
    },
    {
      id: 'multi-stage',
      category: 'Dockerfile',
      label: 'Multi-stage build (deps, builder, runtime)',
      status: (dockerfile.match(/^FROM\s+/gim) || []).length >= 2 ? 'PASS' : 'FAIL',
      detail: 'Discards build toolchain and devDependencies before producing the final image.',
    },
    {
      id: 'omit-dev',
      category: 'Dockerfile',
      label: 'Production-only dependencies (npm ci --omit=dev)',
      status: /npm\s+ci\s+--omit=dev/.test(dockerfile) ? 'PASS' : 'FAIL',
      detail: 'Installs deterministic lockfile dependencies without dev tools.',
    },
    {
      id: 'non-root',
      category: 'Dockerfile',
      label: 'Non-root container user (USER node)',
      status: /^\s*USER\s+node/m.test(dockerfile) ? 'PASS' : 'FAIL',
      detail: 'Drops root privileges before running the Node.js process.',
    },
    {
      id: 'healthcheck',
      category: 'Dockerfile',
      label: 'Container HEALTHCHECK probing /healthz',
      status: /HEALTHCHECK[\s\S]*\/healthz/.test(dockerfile) ? 'PASS' : 'FAIL',
      detail: 'Uses built-in Node fetch() against /healthz without requiring curl.',
    },
    {
      id: 'exec-cmd',
      category: 'Dockerfile',
      label: 'Exec-form CMD for clean SIGTERM shutdown',
      status: /CMD\s+\[\s*"node"\s*,\s*"server\.ts"\s*\]/.test(dockerfile) ? 'PASS' : 'FAIL',
      detail: 'Node receives SIGTERM directly so docker stop finishes in ~1 second.',
    },
    {
      id: 'dockerignore',
      category: 'Context',
      label: '.dockerignore excludes node_modules, .git, and .env',
      status:
        /node_modules/.test(dockerignore) && /\.git/.test(dockerignore) && /\.env/.test(dockerignore)
          ? 'PASS'
          : 'FAIL',
      detail: 'Prevents host packages, git history, and secret files from entering build context.',
    },
    {
      id: 'compose-db-host',
      category: 'Compose',
      label: 'DATABASE_URL targets Compose service name (@db:5432)',
      status: /@db:5432/.test(compose) ? 'PASS' : 'FAIL',
      detail: 'Avoids localhost inside containers by routing to the db service.',
    },
    {
      id: 'compose-health',
      category: 'Compose',
      label: 'depends_on waits for db condition: service_healthy',
      status: /condition:\s*service_healthy/.test(compose) && /pg_isready/.test(compose) ? 'PASS' : 'FAIL',
      detail: 'App waits until PostgreSQL accepts connections rather than crashing on boot.',
    },
    {
      id: 'compose-volume',
      category: 'Compose',
      label: 'Named volume pgdata mounted at /var/lib/postgresql (Postgres 18)',
      status: /pgdata:\/var\/lib\/postgresql\b/.test(compose) && !/pgdata:\/var\/lib\/postgresql\/data/.test(compose) ? 'PASS' : 'FAIL',
      detail: 'Matches PostgreSQL 18 volume layout so tokens survive docker compose down.',
    },
    {
      id: 'env-safety',
      category: 'Security',
      label: 'No hardcoded passwords in Compose; .env.example provided',
      status: /\$\{POSTGRES_PASSWORD:\?/.test(compose) && /POSTGRES_PASSWORD=/.test(envExample) ? 'PASS' : 'FAIL',
      detail: 'Compose requires .env values at runtime without committing secrets.',
    },
    {
      id: 'readme-docs',
      category: 'Docs',
      label: 'README documents one-command docker compose up --build',
      status: /docker compose up --build/.test(readme) ? 'PASS' : 'FAIL',
      detail: 'Includes one-command run instructions, service table, and verification steps.',
    },
  ];

  return {
    checks,
    files: {
      Dockerfile: dockerfile,
      'Dockerfile.first': dockerfileFirst,
      '.dockerignore': dockerignore,
      'docker-compose.yml': compose,
      '.env.example': envExample,
      'README.md': readme,
    },
  };
}

async function startServer(): Promise<void> {
  try {
    await initStore();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Database connection error';
    recordLog('error', 'startup_failed', message);
    process.exit(1);
  }

  const app = express();
  app.use(express.json());
  app.use((_req, _res, next) => {
    metrics.requestsTotal += 1;
    next();
  });

  app.get('/healthz', (_req, res) => {
    res.json({
      ok: true,
      version: APP_VERSION,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    });
  });

  app.get('/readyz', async (_req, res) => {
    try {
      if (pool) {
        await pool.query('SELECT 1');
      }
      res.json({
        ok: true,
        store: pool ? 'postgres' : 'memory',
        database: DATABASE_URL ? 'set (hidden)' : 'not set',
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        store: pool ? 'postgres' : 'memory',
        error: err instanceof Error ? err.message : 'Unavailable',
      });
    }
  });

  app.get('/metrics', async (_req, res) => {
    const snapshot = await getQueueSnapshot();
    const lines = [
      '# HELP canteen_requests_total Total HTTP requests received',
      '# TYPE canteen_requests_total counter',
      `canteen_requests_total ${metrics.requestsTotal}`,
      '# HELP canteen_tokens_issued_total Total queue tokens issued',
      '# TYPE canteen_tokens_issued_total counter',
      `canteen_tokens_issued_total ${metrics.tokensIssuedTotal}`,
      '# HELP canteen_tokens_served_total Total tokens called by counter staff',
      '# TYPE canteen_tokens_served_total counter',
      `canteen_tokens_served_total ${metrics.tokensServedTotal}`,
      '# HELP canteen_queue_waiting Current number of waiting tokens',
      '# TYPE canteen_queue_waiting gauge',
      `canteen_queue_waiting ${snapshot.waitingCount}`,
    ];
    res.type('text/plain; version=0.0.4').send(lines.join('\n') + '\n');
  });

  app.get('/api/queue', async (_req, res) => {
    try {
      const snapshot = await getQueueSnapshot();
      res.json(snapshot);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load queue' });
    }
  });

  app.post('/api/tokens', async (_req, res) => {
    try {
      const result = await issueToken();
      res.status(201).json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to issue token' });
    }
  });

  app.get('/api/tokens/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid token id' });
      return;
    }
    const status = await getTokenStatus(id);
    if (!status) {
      res.status(404).json({ error: 'Token not found' });
      return;
    }
    res.json(status);
  });

  app.post('/api/staff/call', async (req, res) => {
    const providedKey = String(req.headers['x-staff-key'] || req.body?.staffKey || '');
    if (providedKey !== STAFF_KEY) {
      recordLog('warn', 'unauthorized_staff_call', 'Rejected invalid staff key');
      res.status(401).json({ error: 'Invalid staff key' });
      return;
    }
    try {
      const result = await callNextToken();
      const snapshot = await getQueueSnapshot();
      res.json({ ...result, ...snapshot });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to call next token' });
    }
  });

  app.post('/api/queue/reset', async (_req, res) => {
    try {
      await resetQueue();
      const snapshot = await getQueueSnapshot();
      res.json(snapshot);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to reset queue' });
    }
  });

  app.get('/api/files', (_req, res) => {
    res.json(runDockerAudit());
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, HOST, () => {
    recordLog('info', 'listening', `Server listening on http://${HOST}:${PORT}`);
  });

  const shutdown = async (signal: string) => {
    recordLog('info', 'stopping', `Received ${signal}, closing HTTP server`);
    server.close(async () => {
      if (pool) {
        await pool.end();
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
}

void startServer();
