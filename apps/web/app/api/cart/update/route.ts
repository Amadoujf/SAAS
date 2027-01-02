import { changerQuantite } from "@/lib/vague/panier";
import { routePanier } from "@/lib/vague/route-panier";

/** Nouvelle quantité d'une ligne du panier du visiteur (stock vérifié). */
export async function PUT(request: Request) {
  return routePanier(request, changerQuantite);
}
