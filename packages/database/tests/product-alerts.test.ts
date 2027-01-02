import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/client";
import { withSuperAdminAccess, withTenant } from "../src/tenant-context";
import { testOwnerClient } from "./test-owner-client";
import { adjustStock, createProduct, createProductVariant, getOrCreateMainShop, setProductStatus, updateProductVariant, upsertInventoryItem } from "../src/catalog-registry";
import {
  ProductAlertError,
  cancelProductAlert,
  findTenantsWithActiveProductAlerts,
  isAlertDue,
  normalizeAlertEmail,
  planProductAlerts,
  subscribeProductAlert,
} from "../src/product-alert-registry";

/**
 * Alertes stock / prix sur PostgreSQL RÉEL : prix relu en base, déclenchement unique,
 * journal `queued` (jamais `sent`), désinscription, isolation entre entreprises.
 */
let databaseAvailable = true;
try {
  await prisma.$queryRaw`SELECT 1`;
} catch (error) {
  if (process.env.REQUIRE_DB_TESTS === "true") {
    throw new Error(`REQUIRE_DB_TESTS=true mais PostgreSQL est injoignable : ${error instanceof Error ? error.message : String(error)}`);
  }
  databaseAvailable = false;
  // eslint-disable-next-line no-console
  console.warn("[product-alerts.test] Base de données injoignable — suite ignorée (skip).");
}

describe("règles pures des alertes", () => {
  const etat = { id: "p", slug: "p", name: "P", published: true, price: 80_000, stock: 2 };
  it("e-mail normalisé, adresses invalides refusées", () => {
    expect(normalizeAlertEmail("  Awa@Exemple.SN ")).toBe("awa@exemple.sn");
    expect(normalizeAlertEmail("pas-un-email")).toBeNull();
    expect(normalizeAlertEmail("a@b")).toBeNull();
    expect(normalizeAlertEmail(42)).toBeNull();
  });
  it("due seulement si le produit est publié ET disponible ; prix : sous le prix d'inscription et au plus le prix souhaité", () => {
    expect(isAlertDue({ type: "stock", basePrice: 80_000, targetPrice: null }, etat)).toBe(true);
    expect(isAlertDue({ type: "stock", basePrice: 80_000, targetPrice: null }, { ...etat, stock: 0 })).toBe(false);
    expect(isAlertDue({ type: "stock", basePrice: 80_000, targetPrice: null }, { ...etat, published: false })).toBe(false);
    expect(isAlertDue({ type: "price", basePrice: 90_000, targetPrice: null }, etat)).toBe(true);
    expect(isAlertDue({ type: "price", basePrice: 80_000, targetPrice: null }, etat)).toBe(false);
    expect(isAlertDue({ type: "price", basePrice: 90_000, targetPrice: 75_000 }, etat)).toBe(false);
    expect(isAlertDue({ type: "price", basePrice: 90_000, targetPrice: 80_000 }, etat)).toBe(true);
    expect(isAlertDue({ type: "price", basePrice: 90_000, targetPrice: null }, undefined)).toBe(false);
  });
});

describe.skipIf(!databaseAvailable)("alertes stock / prix (PostgreSQL)", () => {
  const suffix = Math.random().toString(36).slice(2, 10);
  const tenantIds: string[] = [];
  let a = "";
  let b = "";
  let variantId = "";
  let itemId = "";
  const origin = "https://boutique-a.test";

  beforeAll(async () => {
    await withSuperAdminAccess(async (tx) => {
      for (const k of ["a", "b"]) {
        const t = await tx.tenant.create({ data: { slug: `test-alertes-${k}-${suffix}`, name: `Boutique ${k}`, businessType: "ECOMMERCE", status: "ACTIVE" } });
        tenantIds.push(t.id);
      }
    });
    [a, b] = tenantIds as [string, string];
    await withTenant(a, async (tx) => {
      const p = await createProduct(tx, a, { name: "Sac Elena", slug: "sac-elena", basePrice: 90_000 });
      const v = await createProductVariant(tx, a, p.id, { name: "Noir", price: 90_000 });
      variantId = v.id;
      const shop = await getOrCreateMainShop(tx, a);
      itemId = (await upsertInventoryItem(tx, a, { variantId: v.id, shopId: shop.id, initialQuantity: 0 })).id;
      await setProductStatus(tx, a, p.id, "PUBLISHED");
    });
  });

  afterAll(async () => {
    const o = testOwnerClient();
    await o.notificationLog.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await o.productAlert.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await o.stockMovement.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await o.inventoryItem.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await o.productVariant.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await o.product.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await o.shop.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await o.tenant.deleteMany({ where: { id: { in: tenantIds } } });
    await o.$disconnect();
  });

  it("inscription : produit épuisé seulement pour le stock, prix souhaité contrôlé, doublon reconnu", async () => {
    await withTenant(a, async (tx) => {
      const r = await subscribeProductAlert(tx, a, { productSlug: "sac-elena", type: "stock", email: "Awa@Exemple.sn", siteOrigin: origin });
      expect(r).toMatchObject({ alreadySubscribed: false, price: 90_000 });
      expect((await subscribeProductAlert(tx, a, { productSlug: "sac-elena", type: "stock", email: "awa@exemple.sn", siteOrigin: origin })).alreadySubscribed).toBe(true);
      await expect(subscribeProductAlert(tx, a, { productSlug: "sac-elena", type: "price", email: "awa@exemple.sn", targetPrice: 95_000, siteOrigin: origin })).rejects.toThrow(/inférieur au prix actuel/);
      await expect(subscribeProductAlert(tx, a, { productSlug: "inconnu", type: "stock", email: "awa@exemple.sn", siteOrigin: origin })).rejects.toBeInstanceOf(ProductAlertError);
      await expect(subscribeProductAlert(tx, a, { productSlug: "sac-elena", type: "stock", email: "nope", siteOrigin: origin })).rejects.toThrow(/e-mail invalide/);
      const prix = await subscribeProductAlert(tx, a, { productSlug: "sac-elena", type: "price", email: "binta@exemple.sn", targetPrice: "80000", siteOrigin: origin });
      expect(prix).toMatchObject({ alreadySubscribed: false, targetPrice: 80_000 });
      // Épuisé : rien n'est dû.
      expect(await planProductAlerts(tx, a)).toEqual([]);
    });
  });

  it("isolation : une autre entreprise ne voit ni ne déclenche les alertes, et ne trouve pas le produit", async () => {
    await withTenant(b, async (tx) => {
      expect(await tx.productAlert.count()).toBe(0);
      expect(await planProductAlerts(tx, b)).toEqual([]);
      await expect(subscribeProductAlert(tx, b, { productSlug: "sac-elena", type: "stock", email: "x@exemple.sn", siteOrigin: origin })).rejects.toThrow(/introuvable/);
    });
    expect(await findTenantsWithActiveProductAlerts(500)).toContain(a);
  });

  it("retour en stock : une seule notification « en file » par alerte, jamais « envoyée », avec liens produit et désinscription", async () => {
    await withTenant(a, (tx) => adjustStock(tx, a, { inventoryItemId: itemId, type: "in", quantity: 3 }));
    const planned = await withTenant(a, (tx) => planProductAlerts(tx, a));
    expect(planned).toHaveLength(1);
    expect(planned[0]).toMatchObject({ event: "product_back_in_stock", recipient: "awa@exemple.sn", channel: "email" });
    expect(planned[0]!.variables).toMatchObject({ productName: "Sac Elena", price: 90_000, productUrl: `${origin}/p/sac-elena` });
    expect(String(planned[0]!.variables.unsubscribeUrl)).toMatch(new RegExp(`^${origin}/alertes/desabonner\\?t=[\\w-]{16,}$`));
    const log = await withTenant(a, (tx) => tx.notificationLog.findUniqueOrThrow({ where: { id: planned[0]!.logId } }));
    expect(log).toMatchObject({ status: "queued", event: "product_back_in_stock", recipient: "awa@exemple.sn" });
    // Deuxième passage (ou passages simultanés) : aucun doublon.
    const again = await Promise.all([withTenant(a, (tx) => planProductAlerts(tx, a)), withTenant(a, (tx) => planProductAlerts(tx, a))]);
    expect(again.flat()).toEqual([]);
  });

  it("baisse de prix : due seulement au prix souhaité ou moins", async () => {
    await withTenant(a, (tx) => updateProductVariant(tx, a, variantId, { price: 85_000 }));
    expect(await withTenant(a, (tx) => planProductAlerts(tx, a))).toEqual([]);
    await withTenant(a, (tx) => updateProductVariant(tx, a, variantId, { price: 79_000 }));
    const planned = await withTenant(a, (tx) => planProductAlerts(tx, a));
    expect(planned).toHaveLength(1);
    expect(planned[0]).toMatchObject({ event: "product_price_drop", recipient: "binta@exemple.sn" });
    expect(planned[0]!.variables).toMatchObject({ price: 79_000, previousPrice: 90_000 });
  });

  it("désinscription par jeton : l'alerte n'est plus déclenchée ; jeton d'une autre entreprise refusé", async () => {
    await withTenant(a, (tx) => adjustStock(tx, a, { inventoryItemId: itemId, type: "out", quantity: 3 }));
    await withTenant(a, (tx) => subscribeProductAlert(tx, a, { productSlug: "sac-elena", type: "stock", email: "coumba@exemple.sn", siteOrigin: origin }));
    const { token } = await withTenant(a, (tx) => tx.productAlert.findFirstOrThrow({ where: { email: "coumba@exemple.sn" } }));
    expect(await withTenant(b, (tx) => cancelProductAlert(tx, b, token))).toBe(false);
    expect(await withTenant(a, (tx) => cancelProductAlert(tx, a, "trop-court"))).toBe(false);
    expect(await withTenant(a, (tx) => cancelProductAlert(tx, a, token))).toBe(true);
    await withTenant(a, (tx) => adjustStock(tx, a, { inventoryItemId: itemId, type: "in", quantity: 1 }));
    expect(await withTenant(a, (tx) => planProductAlerts(tx, a))).toEqual([]);
  });

  it("une entreprise suspendue n'envoie aucune alerte", async () => {
    await withTenant(a, (tx) => adjustStock(tx, a, { inventoryItemId: itemId, type: "out", quantity: 1 }));
    await withTenant(a, (tx) => subscribeProductAlert(tx, a, { productSlug: "sac-elena", type: "stock", email: "fatou@exemple.sn", siteOrigin: origin }));
    await withTenant(a, (tx) => adjustStock(tx, a, { inventoryItemId: itemId, type: "in", quantity: 1 }));
    await withSuperAdminAccess((tx) => tx.tenant.update({ where: { id: a }, data: { status: "SUSPENDED" } }));
    expect(await withTenant(a, (tx) => planProductAlerts(tx, a))).toEqual([]);
    await withSuperAdminAccess((tx) => tx.tenant.update({ where: { id: a }, data: { status: "ACTIVE" } }));
    expect(await withTenant(a, (tx) => planProductAlerts(tx, a))).toHaveLength(1);
  });
});
