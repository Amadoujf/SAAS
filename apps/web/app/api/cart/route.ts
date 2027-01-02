import { lirePanier } from "@/lib/vague/panier";
import { routePanier } from "@/lib/vague/route-panier";

/** Panier du visiteur (modèle « Vague ») : lignes, prix et stock relus, total calculé. */
export async function GET(request: Request) {
  return routePanier(request, (t, v) => lirePanier(t, v), { modifie: false });
}
