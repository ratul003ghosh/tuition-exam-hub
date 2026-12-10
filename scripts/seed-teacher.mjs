#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { webcrypto } from 'node:crypto';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
function getArg(name, fallback = '') {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const username = getArg('username', 'teacher').trim();
const fullName = getArg('name', 'Teacher Admin').trim();
const password = getArg('password', '');
const isRemote = args.includes('--remote');

if (!username || !fullName || password.length < 8) {
  console.error('Usage: node scripts/seed-teacher.mjs --username <user> --name "<Full Name>" --password "<min 8 chars>" [--remote]');
  process.exit(1);
}

const salt = webcrypto.getRandomValues(new Uint8Array(16));
const keyMaterial = await webcrypto.subtle.importKey(
  'raw',
  new TextEncoder().encode(password),
  'PBKDF2',
  false,
  ['deriveBits']
);
const derived = await webcrypto.subtle.deriveBits(
  { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
  keyMaterial,
  256
);

const toHex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const hash = `pbkdf2$100000$${toHex(salt)}$${toHex(derived)}`;

const esc = (s) => s.replace(/'/g, "''");
const sql = `INSERT INTO users (full_name, username, password_hash, role)
SELECT '${esc(fullName)}', '${esc(username)}', '${esc(hash)}', 'teacher'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE role = 'teacher');`;

const tmpSqlFile = join(tmpdir(), `seed-teacher-${Date.now()}.sql`);
writeFileSync(tmpSqlFile, sql, 'utf8');

const wranglerArgs = [
  'wrangler',
  'd1',
  'execute',
  'exam-platform-db',
  isRemote ? '--remote' : '--local',
  '--file',
  tmpSqlFile,
];

try {
  execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', wranglerArgs, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  console.log(`Initial teacher check/seed completed (${isRemote ? 'remote' : 'local'} D1) for username '${username}'.`);
} finally {
  try {
    unlinkSync(tmpSqlFile);
  } catch {
    // ignore cleanup error
  }
}
