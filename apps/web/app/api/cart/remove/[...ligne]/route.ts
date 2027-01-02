import { retirerDuPanier } from "@/lib/vague/panier";
import { routePanier } from "@/lib/vague/route-panier";

/** Retrait d'une ligne (`?line_key=`) du panier du visiteur. */
export async function DELETE(request: Request) {
  const ligne = new URL(request.url).searchParams.get("line_key");
  return routePanier(request, (t, v) => retirerDuPanier(t, v, ligne));
}
