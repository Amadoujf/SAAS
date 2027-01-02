import "server-only";
import { withTenant, countOrdersByQueue } from "@yamacommerce/database";
import { calculerTableau, type DonneesTableau } from "./tableau-calcul";

export { JOURS_TABLEAU, type Jours } from "./tableau-calcul";

const REVENU = ["PAID", "CONFIRMED", "PREPARING", "READY", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"] as const;
const JOUR = 86_400_000;

/**
 * Chiffres du tableau de bord « Vague », au format attendu par le kit
 * (`demo/tableau.json`). Tout vient des données de l'entreprise, lues sous RLS
 * (`withTenant`). Plusieurs transactions courtes plutôt qu'une longue.
 */
export async function tableauDeBord(tenantId: string, jours: number, now = new Date()) {
  const debut = Math.min(now.getTime() - 2 * jours * JOUR, Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 6, 1), now.getTime() - 12 * 7 * JOUR);
  const depuis = new Date(debut);

  const [commandes, clients, catalogue, file] = await Promise.all([
    withTenant(tenantId, (tx) =>
      tx.order.findMany({
        where: { tenantId, createdAt: { gte: depuis } },
        select: {
          id: true, orderNumber: true, createdAt: true, status: true, paymentStatus: true, paymentMethod: true,
          total: true, subtotal: true, shippingTotal: true, discountTotal: true, customerId: true, deliveryZoneId: true, deliveryAddressId: true,
          items: { select: { quantity: true, total: true, productNameSnapshot: true, variant: { select: { productId: true } } } },
        },
        orderBy: { createdAt: "asc" },
        take: 50_000,
      }),
    ),
    withTenant(tenantId, async (tx) => ({
      comptes: await tx.customer.count({ where: { tenantId } }),
      inscrits: await tx.customer.findMany({ where: { tenantId, createdAt: { gte: depuis } }, select: { createdAt: true } }),
      premiers: await tx.order.groupBy({ by: ["customerId"], where: { tenantId, status: { in: [...REVENU] } }, _min: { createdAt: true }, _count: { _all: true } }),
    })),
    withTenant(tenantId, async (tx) => ({
      zones: await tx.deliveryZone.findMany({ where: { tenantId }, select: { id: true, region: true, commune: true, name: true } }),
      produits: await tx.product.findMany({
        where: { tenantId, deletedAt: null },
        select: { id: true, name: true, basePrice: true, category: { select: { name: true } }, images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 } },
      }),
      stocks: await tx.inventoryItem.findMany({ where: { tenantId }, select: { availableQuantity: true, lowStockThreshold: true, variant: { select: { productId: true } } } }),
      avis: await tx.review.findMany({ where: { status: "approved", product: { tenantId } }, select: { productId: true, rating: true } }),
    })),
    withTenant(tenantId, async (tx) => ({
      queues: await countOrdersByQueue(tx, tenantId),
      recentes: await tx.order.findMany({
        where: { tenantId },
        select: {
          orderNumber: true, createdAt: true, status: true, paymentStatus: true, paymentMethod: true, total: true,
          customer: { select: { firstName: true, lastName: true } },
          items: { select: { quantity: true, productNameSnapshot: true, variant: { select: { product: { select: { images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 } } } } } } },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    })),
  ]);

  // Adresse de livraison : seulement pour les commandes sans zone.
  const idsAdresses = [...new Set(commandes.filter((c) => !c.deliveryZoneId && c.deliveryAddressId).map((c) => c.deliveryAddressId as string))];
  const adresses = idsAdresses.length
    ? await withTenant(tenantId, (tx) => tx.customerAddress.findMany({ where: { tenantId, id: { in: idsAdresses } }, select: { id: true, region: true, commune: true } }))
    : [];

  const donnees: DonneesTableau = {
    commandes: commandes.map((c) => ({
      createdAt: c.createdAt, status: c.status, paymentStatus: c.paymentStatus, paymentMethod: c.paymentMethod,
      total: c.total, subtotal: c.subtotal, shippingTotal: c.shippingTotal, discountTotal: c.discountTotal, customerId: c.customerId,
      zoneId: c.deliveryZoneId, adresseId: c.deliveryAddressId,
      articles: c.items.map((i) => ({ quantite: i.quantity, total: i.total, produitId: i.variant.productId, nom: i.productNameSnapshot })),
    })),
    comptes: clients.comptes,
    inscrits: clients.inscrits.map((c) => c.createdAt),
    premiers: clients.premiers.map((p) => ({ client: p.customerId, premier: p._min.createdAt as Date, nombre: p._count._all })),
    zones: catalogue.zones,
    adresses,
    produits: catalogue.produits.map((p) => ({ id: p.id, nom: p.name, prix: p.basePrice, rayon: p.category?.name ?? null, image: p.images[0]?.url ?? null })),
    stocks: catalogue.stocks.map((s) => ({ produitId: s.variant.productId, dispo: s.availableQuantity, seuil: s.lowStockThreshold })),
    avis: catalogue.avis,
    aPreparer: file.queues.toProcess,
    enAttente: file.queues.awaitingPayment,
    recentes: file.recentes.map((o) => ({
      id: o.orderNumber, createdAt: o.createdAt, status: o.status, paymentStatus: o.paymentStatus, paymentMethod: o.paymentMethod, total: o.total,
      client: [o.customer.firstName, o.customer.lastName ? `${o.customer.lastName[0]}.` : ""].filter(Boolean).join(" "),
      nom: o.items[0]?.productNameSnapshot ?? "Commande",
      image: o.items[0]?.variant.product.images[0]?.url ?? null,
      articles: o.items.reduce((s, i) => s + i.quantity, 0),
    })),
  };
  return calculerTableau(donnees, jours, now);
}
