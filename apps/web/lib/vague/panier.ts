import "server-only";
import { CartStockError, withTenant } from "@yamacommerce/database";
import { addCartItemAction, getCartAction, removeCartItemAction, updateCartItemQuantityAction } from "@/lib/storefront/cart-pipeline";

/**
 * Panier du modèle « Vague », au format du kit (anciennement demo/serveur.mjs), posé sur
 * le panier de Y-COM : attaché au visiteur par un cookie protégé (l'en-tête
 * X-Cart-Session du kit est ignoré), prix et stock relus en base à chaque appel, total
 * calculé ici. Le navigateur n'envoie qu'un produit, une option et une quantité.
 */

export class PanierErreur extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

const attribut = (attrs: unknown, ...cles: string[]) => {
  const a = (attrs && typeof attrs === "object" ? attrs : {}) as Record<string, unknown>;
  for (const c of cles) if (typeof a[c] === "string" && (a[c] as string).trim()) return (a[c] as string).trim();
  return undefined;
};

type Panier = NonNullable<Awaited<ReturnType<typeof getCartAction>>>;

/** Lignes et total au format du kit. */
async function versKit(tenantId: string, panier: Panier) {
  const ids = panier.lines.map((l) => l.productVariantId);
  const variantes = ids.length
    ? await withTenant(tenantId, (tx) =>
        tx.productVariant.findMany({
          where: { tenantId, id: { in: ids } },
          select: { id: true, attributes: true, product: { select: { slug: true, _count: { select: { variants: true } } } } },
        }),
      )
    : [];
  const parId = new Map(variantes.map((v) => [v.id, v]));
  const items = panier.lines.map((l) => {
    const v = parId.get(l.productVariantId);
    const options = (v?.product._count.variants ?? 1) > 1;
    const color = attribut(v?.attributes, "color", "couleur");
    const size = attribut(v?.attributes, "size", "taille", "pointure");
    return {
      line_key: l.id,
      product_id: v?.product.slug ?? l.productId,
      ...(options ? { variant_id: l.productVariantId } : {}),
      ...(color ? { color } : {}),
      ...(size ? { size } : {}),
      quantity: l.quantity,
      name: l.productName,
      image: l.imageUrl,
      price: l.unitPrice,
      stock: l.availableQuantity,
      ...(options ? { variant: { id: l.productVariantId, label: l.variantName, price: l.unitPrice, stock: l.availableQuantity, color, size } } : {}),
    };
  });
  // Total recalculé ici : prix relus en base × quantités du panier.
  return { items, total: items.reduce((s, x) => s + x.price * x.quantity, 0) };
}

export async function lirePanier(tenantId: string, visiteur: string) {
  const panier = await getCartAction(tenantId, visiteur);
  if (!panier) throw new PanierErreur(404, "Panier indisponible pour cette boutique.");
  return versKit(tenantId, panier);
}

/** Variante visée : la seule du produit, celle demandée (du MÊME produit), ou celle qui
 *  correspond à la couleur et la taille choisies. Sinon : « Choisissez une option. » */
async function varianteDemandee(tenantId: string, corps: { product_id?: unknown; variant_id?: unknown; color?: unknown; size?: unknown }) {
  if (typeof corps.product_id !== "string" || !corps.product_id) throw new PanierErreur(400, "Produit manquant.");
  const produit = await withTenant(tenantId, (tx) =>
    tx.product.findFirst({
      where: { tenantId, slug: corps.product_id as string, status: "PUBLISHED", deletedAt: null },
      select: { name: true, slug: true, variants: { select: { id: true, price: true, attributes: true } } },
    }),
  );
  if (!produit || !produit.variants.length) throw new PanierErreur(404, "Produit non trouvé");
  if (produit.variants.length === 1) return { produit, variante: produit.variants[0]! };
  const parId = typeof corps.variant_id === "string" ? produit.variants.find((v) => v.id === corps.variant_id) : undefined;
  const parOptions = produit.variants.filter((v) =>
    (typeof corps.color !== "string" || attribut(v.attributes, "color", "couleur") === corps.color) &&
    (typeof corps.size !== "string" || attribut(v.attributes, "size", "taille", "pointure") === corps.size),
  );
  const variante = parId ?? (typeof corps.color === "string" || typeof corps.size === "string" ? (parOptions.length === 1 ? parOptions[0] : undefined) : undefined);
  if (!variante) throw new PanierErreur(409, "Choisissez une option.", "variant_required");
  return { produit, variante };
}

const quantiteValide = (q: unknown, min: number) => {
  const n = typeof q === "number" ? q : 1;
  if (!Number.isInteger(n) || n < min || n > 99) throw new PanierErreur(400, "Quantité invalide.");
  return n;
};

const traduire = (e: unknown): never => {
  if (e instanceof PanierErreur) throw e;
  if (e instanceof CartStockError) throw new PanierErreur(409, e.message);
  throw new PanierErreur(400, e instanceof Error ? e.message : "Erreur.");
};

export async function ajouterAuPanier(tenantId: string, visiteur: string, corps: Record<string, unknown>) {
  const quantity = quantiteValide(corps.quantity ?? 1, 1);
  const { produit, variante } = await varianteDemandee(tenantId, corps);
  try {
    const panier = await addCartItemAction(tenantId, visiteur, { productVariantId: variante.id, quantity });
    if (!panier) throw new PanierErreur(404, "Panier indisponible pour cette boutique.");
  } catch (e) {
    traduire(e);
  }
  return { item: { product_id: produit.slug, name: produit.name, price: variante.price, quantity } };
}

export async function changerQuantite(tenantId: string, visiteur: string, corps: Record<string, unknown>) {
  if (typeof corps.line_key !== "string" || !corps.line_key) throw new PanierErreur(400, "Article manquant.");
  const quantity = quantiteValide(corps.quantity, 1);
  try {
    const panier = await updateCartItemQuantityAction(tenantId, visiteur, corps.line_key, quantity);
    if (!panier) throw new PanierErreur(404, "Panier indisponible pour cette boutique.");
  } catch (e) {
    if (e instanceof Error && /introuvable|not found|n'appartient pas/i.test(e.message)) throw new PanierErreur(404, "Article absent du panier");
    traduire(e);
  }
  return {};
}

export async function retirerDuPanier(tenantId: string, visiteur: string, ligne: string | null) {
  if (!ligne) throw new PanierErreur(400, "Article manquant.");
  try {
    await removeCartItemAction(tenantId, visiteur, ligne);
  } catch (e) {
    if (e instanceof Error && /introuvable|not found|n'appartient pas/i.test(e.message)) return {};
    traduire(e);
  }
  return {};
}

export async function viderPanier(tenantId: string, visiteur: string) {
  const { items } = await lirePanier(tenantId, visiteur);
  for (const l of items) await removeCartItemAction(tenantId, visiteur, l.line_key);
  return {};
}
