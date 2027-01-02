import "server-only";
import { listProducts, withTenant } from "@yamacommerce/database";
import { resolveActiveTenant } from "@/lib/rendering/resolve-public-site";
import { isCatalogModuleEnabled } from "@/lib/catalog/require-catalog-module";

/**
 * Serveur du modèle « Vague » : les réponses attendues par le kit (voir l'ancien
 * demo/serveur.mjs), calculées depuis la base de la boutique. Le prix et le stock
 * viennent TOUJOURS d'ici (variantes et inventaire), jamais du navigateur.
 * La boutique est celle de l'adresse visitée (Host), jamais un identifiant envoyé.
 */

export type Boutique = { tenantId: string };

/** Boutique de l'adresse visitée, si elle est active et vend en ligne ; sinon `null`. */
export async function boutiqueDeLaRequete(request: Request): Promise<Boutique | null> {
  const host = request.headers.get("host") ?? "";
  const active = await resolveActiveTenant(host);
  if (active.status !== "ok") return null;
  if (!(await isCatalogModuleEnabled(active.tenantId))) return null;
  return { tenantId: active.tenantId };
}

export interface KitVariante {
  id: string;
  label: string;
  price: number;
  stock: number;
  color?: string;
  size?: string;
  capacity?: string;
  image?: string;
}

export interface KitProduit {
  product_id: string;
  name: string;
  category: string | null;
  category_name: string | null;
  price: number;
  original_price?: number;
  stock: number;
  images: string[];
  detourables: string[];
  detoure: false;
  short_description: string;
  description: string;
  specs: Record<string, string>;
  is_new: boolean;
  has_variants: boolean;
  variants?: KitVariante[];
  /** Nom de l'option principale à l'écran (« Capacité » dans le kit ; « Taille » quand les
   *  variantes de la boutique sont des tailles). */
  option_label?: string;
  /** Teinte de la scène de la catégorie (mêmes couleurs qu'à l'accueil). */
  scene_style?: string;
}

type ProduitBase = Awaited<ReturnType<typeof listProducts>>[number];

const attribut = (attrs: unknown, ...cles: string[]) => {
  const a = (attrs && typeof attrs === "object" ? attrs : {}) as Record<string, unknown>;
  for (const c of cles) if (typeof a[c] === "string" && (a[c] as string).trim()) return (a[c] as string).trim();
  return undefined;
};

const TRENTE_JOURS = 30 * 24 * 3600 * 1000;

export function versKit(p: ProduitBase, stockParVariante: Map<string, number>): KitProduit {
  const variantes: KitVariante[] = p.variants.map((v) => ({
    id: v.id,
    label: v.name,
    price: v.price,
    stock: Math.max(0, stockParVariante.get(v.id) ?? 0),
    color: attribut(v.attributes, "color", "couleur"),
    size: attribut(v.attributes, "size", "taille", "pointure"),
    capacity: attribut(v.attributes, "capacity", "capacite", "capacité", "contenance"),
  }));
  // Le kit choisit une option « capacité » puis une couleur : des tailles y prennent la
  // place de la capacité (libellé « Taille »).
  const tailles = !variantes.some((v) => v.capacity) && variantes.some((v) => v.size);
  if (tailles) for (const v of variantes) v.capacity = v.size;
  const price = variantes.length ? Math.min(...variantes.map((v) => v.price)) : p.basePrice;
  const stock = variantes.reduce((s, v) => s + v.stock, 0);
  const specs: Record<string, string> = {};
  if (p.brand) specs.marque = p.brand;
  return {
    product_id: p.slug,
    name: p.name,
    category: p.category?.slug ?? null,
    category_name: p.category?.name ?? null,
    price,
    ...(p.compareAtPrice && p.compareAtPrice > price ? { original_price: p.compareAtPrice } : {}),
    stock,
    images: p.images.map((i) => i.url),
    detourables: [],
    detoure: false,
    short_description: p.shortDescription ?? "",
    description: p.description ?? "",
    specs,
    is_new: Date.now() - p.createdAt.getTime() < TRENTE_JOURS,
    has_variants: variantes.length > 1,
    ...(variantes.length > 1 ? { variants: variantes } : {}),
    ...(tailles ? { option_label: "Taille" } : {}),
  };
}

/** Produits publiés de la boutique, au format du kit, avec le stock réel. */
export async function produitsKit(tenantId: string, limite = 200): Promise<KitProduit[]> {
  return withTenant(tenantId, async (tx) => {
    const produits = await listProducts(tx, tenantId, { status: "PUBLISHED", limit: limite });
    const stock = await tx.inventoryItem.groupBy({
      by: ["productVariantId"],
      where: { tenantId, productVariantId: { in: produits.flatMap((p) => p.variants.map((v) => v.id)) } },
      _sum: { availableQuantity: true },
    });
    const parVariante = new Map(stock.map((s) => [s.productVariantId, s._sum.availableQuantity ?? 0]));
    return produits.map((p) => versKit(p, parVariante));
  });
}

const STYLES = ["tech", "cuisine", "deco", "beaute", "auto"] as const;
const motCourt = (nom: string) => (nom.split(/[\s&,/]+/)[0] ?? nom).toLocaleUpperCase("fr-FR").slice(0, 12);

/** Scènes de l'accueil : une par catégorie qui a des produits (cinq au plus), sinon une
 *  par produit. Textes et images : ceux de la boutique, rien d'inventé. */
export function scenesDeLaBoutique(produits: KitProduit[]) {
  const parCategorie = new Map<string, { nom: string; produits: KitProduit[] }>();
  for (const p of produits) {
    if (!p.category || !p.images.length) continue;
    const c = parCategorie.get(p.category) ?? { nom: p.category_name ?? p.category, produits: [] };
    c.produits.push(p);
    parCategorie.set(p.category, c);
  }
  const groupes = parCategorie.size
    ? [...parCategorie.entries()].slice(0, 5).map(([slug, c]) => ({ id: slug, nom: c.nom, produits: c.produits, lien: `/catalogue?categorie=${encodeURIComponent(slug)}` }))
    : produits.filter((p) => p.images.length).slice(0, 5).map((p) => ({ id: p.product_id, nom: p.name, produits: [p], lien: `/product/${p.product_id}` }));
  return groupes.map((g, i) => ({
    id: g.id,
    mot: motCourt(g.nom),
    titre: g.nom,
    style: STYLES[i % STYLES.length],
    description: g.produits.length > 1 ? `${g.produits.length} articles à découvrir.` : (g.produits[0]?.short_description || "À découvrir."),
    note: "",
    bouton: "Découvrir",
    cible: "page",
    message: "",
    lien: g.lien,
    choisis: [],
    produits: g.produits.slice(0, 5).map((p) => ({ product_id: p.product_id, nom: p.name, image: p.images[0], detoure: false })),
  }));
}
