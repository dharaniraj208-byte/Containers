export interface TokenRecord {
  id: number;
  status: 'waiting' | 'serving' | 'served';
  createdAt: string;
  calledAt: string | null;
}

export interface LogEntry {
  ts: string;
  level: 'info' | 'warn' | 'error';
  event: string;
  store: 'postgres' | 'memory';
  database: string;
  detail?: string;
}

export interface QueueSnapshot {
  serving: number | null;
  waitingCount: number;
  nextWaitMinutes: number;
  waitingTokens: TokenRecord[];
  recentServed: TokenRecord[];
  store: 'postgres' | 'memory';
  databaseStatus: string;
  uptimeSeconds: number;
  version: string;
  logs: LogEntry[];
}

export interface AuditCheck {
  id: string;
  category: string;
  label: string;
  status: 'PASS' | 'FAIL';
  detail: string;
}

export interface RepoFilesPayload {
  checks: AuditCheck[];
  files: Record<string, string>;
}

export type ActiveSection = 'live' | 'files' | 'compose' | 'runbook';
