import "server-only";
import { computeZoneShipping, withTenant } from "@yamacommerce/database";
import { produitsKit, scenesDeLaBoutique, type KitProduit } from "./produits";

/**
 * Fiche produit du modèle « Vague » : produit, produits similaires, zones et devis de
 * livraison, avis. Tout est relu en base de la boutique ; le devis utilise le MÊME calcul
 * que le paiement (computeZoneShipping), le montant affiché est celui qui sera facturé.
 */

export class FicheErreur extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Produit publié, au format du kit, avec la teinte de sa catégorie (comme à l'accueil). */
export async function produitDeLaBoutique(tenantId: string, slug: string): Promise<{ produit: KitProduit; tous: KitProduit[] }> {
  const tous = await produitsKit(tenantId);
  const produit = tous.find((p) => p.product_id === slug);
  if (!produit) throw new FicheErreur(404, "Produit non trouvé");
  const scene = scenesDeLaBoutique(tous).find((s) => s.id === produit.category);
  return { produit: { ...produit, ...(scene ? { scene_style: scene.style } : {}) }, tous };
}

/** Produits de la même catégorie d'abord, puis les autres ; jamais le produit lui-même. */
export async function similaires(tenantId: string, slug: string): Promise<KitProduit[]> {
  const { produit, tous } = await produitDeLaBoutique(tenantId, slug);
  const autres = tous.filter((p) => p.product_id !== slug && p.stock > 0);
  return [...autres.filter((p) => p.category === produit.category), ...autres.filter((p) => p.category !== produit.category)].slice(0, 8);
}

const libelleZone = (z: { name: string | null; region: string; commune: string | null }) => z.name ?? (z.commune ? `${z.commune} (${z.region})` : z.region);

/** Zones de livraison actives (format du kit : une « ville » par zone). */
export async function zonesDeLivraison(tenantId: string) {
  const zones = await withTenant(tenantId, (tx) => tx.deliveryZone.findMany({ where: { tenantId, isActive: true }, orderBy: { fee: "asc" } }));
  return { zones: zones.map((z) => ({ id: z.id, label: libelleZone(z), neighborhoods: [libelleZone(z)] })), standard: [], categories: [], installation: [] };
}

/** Devis de livraison pour des articles et une zone : prix relus, calcul du paiement. */
export async function devisLivraison(tenantId: string, corps: Record<string, unknown>) {
  const ville = typeof corps.city === "string" ? corps.city : typeof corps.neighborhood === "string" ? corps.neighborhood : "";
  const lignes = Array.isArray(corps.items) ? corps.items.slice(0, 50) : [];
  return withTenant(tenantId, async (tx) => {
    const zones = await tx.deliveryZone.findMany({ where: { tenantId, isActive: true } });
    const zone = zones.find((z) => libelleZone(z) === ville);
    if (!zone) throw new FicheErreur(404, "Zone de livraison inconnue.");
    const slugs = lignes.map((l) => (l && typeof l === "object" ? (l as Record<string, unknown>).product_id : null)).filter((s): s is string => typeof s === "string");
    const produits = await tx.product.findMany({
      where: { tenantId, slug: { in: slugs }, status: "PUBLISHED", deletedAt: null },
      select: { slug: true, basePrice: true, categoryId: true, isBulky: true, isDeliverable: true, variants: { select: { price: true } } },
    });
    const parSlug = new Map(produits.map((p) => [p.slug, p]));
    let subtotal = 0;
    for (const l of lignes as Record<string, unknown>[]) {
      const p = parSlug.get(String(l?.product_id));
      const q = Number.isInteger(l?.quantity) ? Math.min(99, Math.max(1, l.quantity as number)) : 1;
      if (p) subtotal += (p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : p.basePrice) * q;
    }
    const calcul = computeZoneShipping(zone, {
      subtotal,
      hasBulky: produits.some((p) => p.isBulky),
      hasNonDeliverable: produits.some((p) => !p.isDeliverable),
      categoryIds: [...new Set(produits.map((p) => p.categoryId).filter((c): c is string => !!c))],
    });
    if (!calcul.available) throw new FicheErreur(409, "Livraison indisponible dans cette zone pour ces articles.");
    return { delivery_fee: calcul.fee, free_shipping: calcul.freeShippingApplied };
  });
}

/** Avis APPROUVÉS du produit, avec leur résumé (prénom du client seulement). */
export async function avisDuProduit(tenantId: string, slug: string) {
  const avis = await withTenant(tenantId, (tx) =>
    tx.review.findMany({
      where: { status: "approved", product: { tenantId, slug } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, rating: true, comment: true, createdAt: true, customer: { select: { firstName: true } } },
    }),
  );
  const breakdown: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const a of avis) breakdown[a.rating] = (breakdown[a.rating] ?? 0) + 1;
  return {
    reviews: avis.map((a) => ({ review_id: a.id, rating: a.rating, comment: a.comment ?? "", user_name: a.customer.firstName, created_at: a.createdAt.toISOString(), photos: [], helpful_count: 0 })),
    rating_summary: { total: avis.length, average: avis.length ? Math.round((avis.reduce((s, a) => s + a.rating, 0) / avis.length) * 10) / 10 : 0, breakdown },
  };
}
