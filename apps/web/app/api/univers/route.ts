import { boutiqueDeLaRequete, produitsKit, scenesDeLaBoutique } from "@/lib/vague/produits";
import { erreur, ok } from "@/lib/vague/reponse";

/** Carrousel des univers : les catégories de la boutique, avec leur nombre d'articles. */
export async function GET(request: Request) {
  const boutique = await boutiqueDeLaRequete(request);
  if (!boutique) return erreur(404, "Boutique introuvable.");
  const produits = await produitsKit(boutique.tenantId);
  return ok(
    scenesDeLaBoutique(produits).map((s) => ({
      id: s.id,
      nom: s.titre,
      texte: s.description,
      lien: s.lien,
      total: produits.filter((p) => p.category === s.id).length || s.produits.length,
      image: s.produits[0]?.image ?? null,
    })),
  );
}
