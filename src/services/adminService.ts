/**
 * Service front pour les actions d'administration sensibles (Super Admin).
 */
import { apiFetch } from './api';

export interface ResetFiguresResult {
  ok: boolean;
  cleared: Record<string, number>;
}

/**
 * Remet les chiffres à zéro (stock, ventes, achats, soldes clients…) en gardant
 * le catalogue produits, les clients et les fournisseurs. Le mot de confirmation
 * (« REINITIALISER ») est revérifié côté serveur.
 */
export function resetFigures(confirm: string): Promise<ResetFiguresResult> {
  return apiFetch<ResetFiguresResult>('/admin/reset-figures', {
    method: 'POST',
    body: JSON.stringify({ confirm }),
  });
}

/** État du code secret « Mot de passe oublié » (le code lui-même n'est jamais renvoyé). */
export interface RecoveryCodeStatus {
  app: boolean; // réglé dans l'application
  env: boolean; // fourni par la variable RECOVERY_CODE (Render / .env)
}

export function getRecoveryCodeStatus(): Promise<RecoveryCodeStatus> {
  return apiFetch<RecoveryCodeStatus>('/admin/recovery-code');
}

export function saveRecoveryCode(code: string): Promise<RecoveryCodeStatus> {
  return apiFetch<RecoveryCodeStatus>('/admin/recovery-code', { method: 'PUT', body: JSON.stringify({ code }) });
}

export function deleteRecoveryCode(): Promise<RecoveryCodeStatus> {
  return apiFetch<RecoveryCodeStatus>('/admin/recovery-code', { method: 'DELETE' });
}
