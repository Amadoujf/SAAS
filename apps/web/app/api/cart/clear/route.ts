import { viderPanier } from "@/lib/vague/panier";
import { routePanier } from "@/lib/vague/route-panier";

/** Vide le panier du visiteur. */
export async function DELETE(request: Request) {
  return routePanier(request, (t, v) => viderPanier(t, v));
}
