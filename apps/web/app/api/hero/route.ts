import { boutiqueDeLaRequete, produitsKit, scenesDeLaBoutique } from "@/lib/vague/produits";
import { erreur, ok } from "@/lib/vague/reponse";

/** Accueil « Vague » : scènes (catégories de la boutique) et sélection (produits en stock). */
export async function GET(request: Request) {
  const boutique = await boutiqueDeLaRequete(request);
  if (!boutique) return erreur(404, "Boutique introuvable.");
  const produits = await produitsKit(boutique.tenantId);
  return ok({
    duree: 6,
    automatique: true,
    animations: { vague: "normale", flottement: true },
    scenes: scenesDeLaBoutique(produits),
    selection: produits.filter((p) => p.stock > 0).slice(0, 12),
  });
}
