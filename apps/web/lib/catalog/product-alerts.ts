import "server-only";
import { after } from "next/server";
import { planProductAlerts, withTenant } from "@yamacommerce/database";
import { InMemoryRateLimiter, RedisRateLimiter, redisConnection, type RateLimitResult } from "@yamacommerce/queue";
import { dispatchPlannedNotifications } from "@/lib/orders/notify";

/**
 * Alertes « retour en stock » / « baisse de prix » côté application.
 * - `alertesProposees` : les boutons ne s'affichent que si l'envoi d'e-mails est
 *   réellement configuré sur le serveur — jamais une promesse de rappel impossible.
 * - `declencherAlertes` : appelé APRÈS une modification de stock ou de prix ; relit
 *   l'état en base et met en file les e-mails dus. Exécuté après la réponse : une
 *   panne de la file ne fait jamais échouer l'enregistrement du marchand (les lignes
 *   restent « en file », visibles comme telles). Le balayage du worker (5 min)
 *   rattrape les autres cas (annulations, réservations expirées).
 */
export function alertesProposees(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

const DELAI_FILE_MS = 10_000;

function avecDelai<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`délai de ${ms} ms dépassé`)), ms))]);
}

async function verifier(tenantId: string, productIds?: string[]) {
  const planned = await withTenant(tenantId, (tx) => planProductAlerts(tx, tenantId, productIds));
  if (!planned.length) return;
  try {
    await avecDelai(dispatchPlannedNotifications(tenantId, planned), DELAI_FILE_MS);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("[alertes] e-mails non mis en file (restent « en file » dans le journal)", error);
  }
}

export function declencherAlertes(tenantId: string, productIds?: string[]) {
  const tache = () =>
    verifier(tenantId, productIds).catch((error) => {
      // eslint-disable-next-line no-console
      console.error("[alertes] vérification impossible", error);
    });
  try {
    after(tache);
  } catch {
    // Hors requête (script, test) : exécution directe, sans bloquer l'appelant.
    void tache();
  }
}

const redis = new RedisRateLimiter(redisConnection);
const memoire = new InMemoryRateLimiter();

/** Limite de fréquence : Redis si disponible, sinon repli en mémoire (par instance). */
export async function limiterFrequence(cle: string, limite: number, fenetreMs: number): Promise<RateLimitResult> {
  try {
    return await avecDelai(redis.consume(cle, limite, fenetreMs), 1500);
  } catch {
    return memoire.consume(cle, limite, fenetreMs);
  }
}
