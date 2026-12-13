/**
 * Routes d'administration sensibles — réservées au Super Admin réel.
 */
import { Router } from 'express';
import { requireAuth, requireRole, type AuthedRequest } from '../auth-middleware.ts';
import { resetFigures } from '../reset-figures.ts';
import { writeAuditLog } from '../helpers.ts';
import { recoveryStatus, setRecoveryCode, clearRecoveryCode, RECOVERY_MIN_LENGTH } from '../recovery-code.ts';

export const adminRouter = Router();

// Mot de confirmation exigé dans le corps de la requête (double sécurité UI + serveur).
const CONFIRM_PHRASE = 'REINITIALISER';

/**
 * POST /api/admin/reset-figures
 * Remet les chiffres à zéro (stock, ventes, achats, soldes clients…) en conservant
 * le catalogue produits, les clients et les fournisseurs. Super Admin uniquement.
 */
adminRouter.post('/reset-figures', requireAuth, requireRole('Super Admin'), async (req: AuthedRequest, res) => {
  const confirm = String(req.body?.confirm ?? '').trim().toUpperCase();
  if (confirm !== CONFIRM_PHRASE) {
    return res.status(400).json({ error: `Confirmation invalide (attendu « ${CONFIRM_PHRASE} »).` });
  }
  try {
    const cleared = await resetFigures();
    // Journalise l'opération (audit_logs vient d'être purgé → cette ligne en devient la 1re).
    await writeAuditLog({
      userId: req.user!.sub,
      userName: req.user!.name,
      action: 'Remise à zéro des chiffres (stock, ventes, achats, règlements, soldes clients…)',
      module: 'Configuration',
      entityId: 'reset-figures',
    });
    res.json({ ok: true, cleared });
  } catch (err) {
    console.error('reset-figures error:', err);
    res.status(500).json({ error: 'Erreur lors de la remise à zéro des chiffres.' });
  }
});

/**
 * Code secret de « Mot de passe oublié » — Super Admin uniquement.
 * GET : état (réglé dans l'appli ? via RECOVERY_CODE ?) sans jamais renvoyer le code.
 * PUT { code } : définit/remplace le code (stocké haché). DELETE : le supprime.
 */
adminRouter.get('/recovery-code', requireAuth, requireRole('Super Admin'), async (_req, res) => {
  try {
    res.json(await recoveryStatus());
  } catch (err) {
    console.error('recovery-code status error:', err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

adminRouter.put('/recovery-code', requireAuth, requireRole('Super Admin'), async (req: AuthedRequest, res) => {
  const code = String(req.body?.code ?? '').trim();
  if (code.length < RECOVERY_MIN_LENGTH) {
    return res.status(400).json({ error: `Le code secret doit contenir au moins ${RECOVERY_MIN_LENGTH} caractères.` });
  }
  try {
    await setRecoveryCode(code);
    await writeAuditLog({
      userId: req.user!.sub,
      userName: req.user!.name,
      action: 'Code secret « Mot de passe oublié » défini',
      module: 'Configuration',
      entityId: 'recovery-code',
    });
    res.json({ ok: true, ...(await recoveryStatus()) });
  } catch (err) {
    console.error('recovery-code set error:', err);
    res.status(500).json({ error: 'Erreur lors de l\'enregistrement du code secret.' });
  }
});

adminRouter.delete('/recovery-code', requireAuth, requireRole('Super Admin'), async (req: AuthedRequest, res) => {
  try {
    await clearRecoveryCode();
    await writeAuditLog({
      userId: req.user!.sub,
      userName: req.user!.name,
      action: 'Code secret « Mot de passe oublié » supprimé',
      module: 'Configuration',
      entityId: 'recovery-code',
    });
    res.json({ ok: true, ...(await recoveryStatus()) });
  } catch (err) {
    console.error('recovery-code clear error:', err);
    res.status(500).json({ error: 'Erreur lors de la suppression du code secret.' });
  }
});
