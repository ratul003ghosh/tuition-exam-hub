/// <reference types="@cloudflare/workers-types" />

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

export type UserRole = 'teacher' | 'student';

export interface AuthUser {
  id: number;
  full_name: string;
  username: string;
  role: UserRole;
  group_id: number | null;
  group_name: string | null;
}

export interface AppVariables {
  user: AuthUser;
  sessionId: string;
}
