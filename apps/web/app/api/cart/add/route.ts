import { ajouterAuPanier } from "@/lib/vague/panier";
import { routePanier } from "@/lib/vague/route-panier";

/** Ajout : produit, option et quantité ; prix et stock vérifiés par le serveur. */
export async function POST(request: Request) {
  return routePanier(request, ajouterAuPanier);
}
