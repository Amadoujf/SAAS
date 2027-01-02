import "server-only";
import { isSameOriginRequest } from "@/lib/domains/same-origin";
import { boutiqueDeLaRequete } from "./produits";
import { FicheErreur } from "./fiche";
import { erreur, ok } from "./reponse";

/** Enveloppe des routes de la fiche « Vague » : boutique de l'adresse, erreurs `{ detail }`. */
export async function routeFiche(request: Request, action: (tenantId: string, corps: Record<string, unknown>) => Promise<unknown>, { modifie = false } = {}) {
  if (modifie && !isSameOriginRequest(request as never)) return erreur(403, "Origine refusée.");
  const boutique = await boutiqueDeLaRequete(request);
  if (!boutique) return erreur(404, "Boutique introuvable.");
  const corps = modifie ? await request.json().catch(() => null) : {};
  if (corps === null || typeof corps !== "object") return erreur(400, "Requête invalide.");
  try {
    return ok(await action(boutique.tenantId, corps as Record<string, unknown>));
  } catch (e) {
    if (e instanceof FicheErreur) return erreur(e.status, e.message);
    throw e;
  }
}
