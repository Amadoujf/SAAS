/**
 * Boutique de TEST du modèle « Vague » (kit repris dans apps/web/src) : catégories,
 * produits publiés avec stock réel, un produit à options (couleurs, dont une épuisée) et
 * un produit épuisé, pour vérifier l'accueil, le panier et la fiche. Données fictives,
 * entreprise marquée « démonstration ». Script de DÉVELOPPEMENT uniquement.
 *
 *   pnpm --filter @yamacommerce/database exec tsx src/seed-vague-demo.ts
 */
import { prisma } from "./client";
import { assertDemoSeedAllowed } from "./demo-guard";
import { withSuperAdminAccess, withTenant } from "./tenant-context";
import { createDeliveryZone } from "./commerce-registry";
import { createOwnerAccount, provisionTenantForOwner } from "./tenant-provisioning";

const SLUG = "boutique-vague";
const IMG = "/demo-templates/sunu-marche";

async function main() {
  assertDemoSeedAllowed();
  const existing = await withSuperAdminAccess((tx) => tx.tenant.findUnique({ where: { slug: SLUG } }));
  if (existing) {
    console.info(`« ${SLUG} » existe déjà : rien n'est modifié.`);
    return;
  }
  const owner = await createOwnerAccount({ email: "vague@boutique-vague.sn", fullName: "Test Vague", password: "Demo!2026" });
  const { tenantId } = await provisionTenantForOwner({
    ownerUserId: owner.id,
    name: "Vague (test)",
    subdomain: SLUG,
    subdomainSuffix: process.env.PLATFORM_SUBDOMAIN_SUFFIX ?? "yamacommerce.ai",
    sectorKey: "ecommerce",
    planName: "Business",
    templatePreference: "vague",
  });
  await withSuperAdminAccess((tx) => tx.tenant.update({ where: { id: tenantId }, data: { isDemo: true } }));

  const categories = [
    { slug: "high-tech", name: "High-Tech" },
    { slug: "maison", name: "Maison" },
    { slug: "decoration", name: "Décoration" },
    { slug: "sacs", name: "Sacs" },
  ];
  const produits: { slug: string; name: string; cat: string; img: string; desc: string; variantes: { nom: string; prix: number; stock: number; attrs: Record<string, string> }[]; compare?: number }[] = [
    { slug: "casque-sonar-pro", name: "Casque Sonar Pro", cat: "high-tech", img: "produit-casque-sonar", desc: "Casque sans fil à réduction de bruit. 30 h d'autonomie.", compare: 135_000, variantes: [{ nom: "Standard", prix: 120_000, stock: 8, attrs: {} }] },
    { slug: "plaid-nofi", name: "Plaid Nofi", cat: "maison", img: "produit-plaid-nofi", desc: "Plaid en coton tissé main, franges nouées.", variantes: [{ nom: "Standard", prix: 32_000, stock: 12, attrs: {} }] },
    { slug: "lampe-aura", name: "Lampe Aura", cat: "decoration", img: "produit-lampe-aura", desc: "Lampe champignon en céramique émaillée.", variantes: [{ nom: "Standard", prix: 45_000, stock: 5, attrs: {} }] },
    { slug: "vase-terre-bleue", name: "Vase Terre Bleue", cat: "decoration", img: "produit-vase-terre-bleue", desc: "Céramique artisanale émaillée bleu profond.", variantes: [{ nom: "Standard", prix: 28_000, stock: 0, attrs: {} }] },
    {
      slug: "sac-elena", name: "Sac Éléna", cat: "sacs", img: "produit-sac-elena", desc: "Sac en cuir véritable, fermoir doré, bandoulière amovible.",
      variantes: [
        { nom: "Cognac", prix: 85_000, stock: 3, attrs: { color: "Cognac" } },
        { nom: "Noir", prix: 89_000, stock: 2, attrs: { color: "Noir" } },
        { nom: "Ivoire", prix: 89_000, stock: 0, attrs: { color: "Ivoire" } },
      ],
    },
  ];

  await withTenant(tenantId, async (tx) => {
    const shop = (await tx.shop.findFirst({ where: { tenantId, isMain: true } }))!;
    const catId: Record<string, string> = {};
    for (const c of categories) catId[c.slug] = (await tx.category.create({ data: { tenantId, slug: c.slug, name: c.name } })).id;
    for (const p of produits) {
      const prixMin = Math.min(...p.variantes.map((v) => v.prix));
      const produit = await tx.product.create({
        data: {
          tenantId, slug: p.slug, name: p.name, description: p.desc, shortDescription: p.desc.split(".")[0], basePrice: prixMin,
          compareAtPrice: p.compare ?? null, status: "PUBLISHED", categoryId: catId[p.cat]!,
          images: { create: [{ url: `${IMG}/${p.img}.webp`, altText: p.name, position: 0 }] },
        },
      });
      for (const v of p.variantes) {
        const variante = await tx.productVariant.create({ data: { tenantId, productId: produit.id, name: v.nom, price: v.prix, attributes: v.attrs } });
        await tx.inventoryItem.create({ data: { tenantId, productVariantId: variante.id, shopId: shop.id, availableQuantity: v.stock, lowStockThreshold: 1 } });
      }
    }
    await createDeliveryZone(tx, tenantId, { name: "Dakar", region: "Dakar", commune: "Dakar", fee: 2_000, freeThreshold: 100_000, estimatedDays: 1 });
    await createDeliveryZone(tx, tenantId, { name: "Thiès", region: "Thiès", fee: 3_500, estimatedDays: 2 });
  });
  console.info(`Boutique de test « ${SLUG} » créée (vague@boutique-vague.sn / Demo!2026), modèle « vague ».`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
