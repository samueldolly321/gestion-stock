/**
 * Code secret de « Mot de passe oublié » (Super Admin).
 *
 * Deux sources possibles, l'une OU l'autre suffit :
 *  1. Réglé dans l'application (Configuration ERP → Sécurité, Super Admin) :
 *     stocké HACHÉ (bcrypt) dans app_meta — jamais en clair, jamais renvoyé au navigateur.
 *  2. Variable d'environnement RECOVERY_CODE (Render → Environment, ou .env à côté du .exe).
 * Longueur minimale : 8 caractères.
 */
import bcrypt from 'bcryptjs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '../db/index.ts';

export const RECOVERY_MIN_LENGTH = 8;
const META_KEY = 'recovery_code_hash';

function envCode(): string | null {
  const c = (process.env.RECOVERY_CODE || '').trim();
  return c.length >= RECOVERY_MIN_LENGTH ? c : null;
}

async function storedHash(): Promise<string | null> {
  const r: any = await db.execute(sql`SELECT value FROM app_meta WHERE key = ${META_KEY}`);
  const rows = r?.rows ?? r;
  return rows?.[0]?.value || null;
}

/** État affiché dans la Configuration (sans jamais révéler le code). */
export async function recoveryStatus(): Promise<{ app: boolean; env: boolean }> {
  return { app: !!(await storedHash()), env: !!envCode() };
}

export async function isRecoveryEnabled(): Promise<boolean> {
  const s = await recoveryStatus();
  return s.app || s.env;
}

/** Vrai si le code saisi correspond au code de l'application OU à RECOVERY_CODE. */
export async function verifyRecoveryCode(given: unknown): Promise<boolean> {
  const code = String(given ?? '').trim();
  let ok = false;
  const env = envCode();
  if (env) {
    // Comparaison à temps constant (empreintes SHA-256 de même longueur).
    const h = (v: string) => createHash('sha256').update(v).digest();
    ok = timingSafeEqual(h(code), h(env));
  }
  const hash = await storedHash();
  if (!ok && hash && code) ok = await bcrypt.compare(code, hash);
  return ok;
}

export async function setRecoveryCode(code: string): Promise<void> {
  const hash = await bcrypt.hash(code.trim(), 10);
  await db.execute(sql`INSERT INTO app_meta (key, value) VALUES (${META_KEY}, ${hash})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`);
}

export async function clearRecoveryCode(): Promise<void> {
  await db.execute(sql`DELETE FROM app_meta WHERE key = ${META_KEY}`);
}
