import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { DesignDocument } from '../src/lib/design';
import type { SupportTicket } from '../src/lib/support';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  emailVerified?: boolean;
  role?: 'user' | 'admin';
  stripeCustomerId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface StoredSession {
  id: string;
  userId: string;
  tokenHash: string;
  csrfHash: string;
  createdAt: number;
  expiresAt: number;
}

export interface StoredAuthToken {
  id: string;
  userId: string;
  type: 'email_verification' | 'password_reset';
  tokenHash: string;
  createdAt: number;
  expiresAt: number;
  usedAt?: number;
}

export interface StoredProject {
  id: string;
  userId: string;
  name: string;
  document: DesignDocument;
  createdAt: number;
  updatedAt: number;
}

export interface StoredSubscription {
  id: string;
  userId: string;
  planId: string;
  interval: 'month' | 'year';
  status: 'active' | 'trialing' | 'canceled' | 'past_due';
  currentPeriodEnd: number | null;
  stripeSubscriptionId?: string;
  updatedAt: number;
}

export interface StoreData {
  users: StoredUser[];
  sessions: StoredSession[];
  authTokens: StoredAuthToken[];
  projects: StoredProject[];
  subscriptions: StoredSubscription[];
  supportTickets: SupportTicket[];
}

function emptyData(): StoreData {
  return { users: [], sessions: [], authTokens: [], projects: [], subscriptions: [], supportTickets: [] };
}

function isStoreData(value: unknown): value is StoreData {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<StoreData>;
  return (
    Array.isArray(data.users) &&
    Array.isArray(data.sessions) &&
    (data.authTokens === undefined || Array.isArray(data.authTokens)) &&
    Array.isArray(data.projects) &&
    (data.subscriptions === undefined || Array.isArray(data.subscriptions)) &&
    (data.supportTickets === undefined || Array.isArray(data.supportTickets))
  );
}

export class JsonStore {
  private readonly filePath: string;
  private queue: Promise<void> = Promise.resolve();

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  private async read(): Promise<StoreData> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      if (!isStoreData(parsed)) throw new Error('Account data file is corrupt.');
      return { ...parsed, authTokens: parsed.authTokens ?? [], subscriptions: parsed.subscriptions ?? [], supportTickets: parsed.supportTickets ?? [] };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyData();
      throw error;
    }
  }

  private async write(data: StoreData): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true, mode: 0o700 });
    const temporary = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(data, null, 2), { mode: 0o600 });
    await fs.rename(temporary, this.filePath);
  }

  async readData(): Promise<StoreData> {
    await this.queue;
    return this.read();
  }

  async update<T>(mutator: (data: StoreData) => Promise<T> | T): Promise<T> {
    const run = this.queue.then(async () => {
      const data = await this.read();
      const result = await mutator(data);
      await this.write(data);
      return result;
    });
    this.queue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }
}
