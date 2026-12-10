import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '../worker/lib/crypto';

describe('PBKDF2 password hashing', () => {
  it('hashes and verifies a password', async () => {
    const hash = await hashPassword('Ratul@2026#Admin');
    expect(hash.startsWith('pbkdf2$100000$')).toBe(true);
    expect(await verifyPassword('Ratul@2026#Admin', hash)).toBe(true);
    expect(await verifyPassword('wrong-pass', hash)).toBe(false);
  });
});
