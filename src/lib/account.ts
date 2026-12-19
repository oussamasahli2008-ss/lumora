import type { DesignDocument } from './design';

export type AccountRole = 'user' | 'admin';

export interface AccountUser {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  emailVerified?: boolean;
  createdAt: number;
}

export interface AccountProjectSummary {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface AccountProject extends AccountProjectSummary {
  document: DesignDocument;
}
