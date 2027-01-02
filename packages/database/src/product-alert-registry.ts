import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { recordNotification } from "./notification-registry";
import { withSuperAdminAccess } from "./tenant-context";

/**
 * Alertes « retour en stock » et « baisse de prix » — voir `ProductAlert`
 * (schema.prisma).
 * - Inscription : l'e-mail est saisi par la personne sur la boutique ; le prix de
 *   référence est RELU en base (jamais celui du navigateur).
 * - Déclenchement : `planProductAlerts` relit prix et stock, « réserve » chaque alerte
 *   due (`active` → `notified` par un UPDATE gardé : jamais deux e-mails pour la même
 *   alerte, même si deux passages se croisent) et crée la ligne `NotificationLog`
 *   `queued` dans la MÊME transaction. La mise en file se fait après le commit ; seul
 *   le worker, sur réponse du fournisseur, passe la ligne à `sent`.
 * - Désinscription : lien à jeton dans chaque e-mail.
 */

export type ProductAlertType = "stock" | "price";

export class ProductAlertError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ProductAlertError";
  }
}

/** Garde-fous contre l'inscription massive d'adresses. */
export const MAX_ACTIVE_ALERTS_PER_EMAIL = 20;
export const MAX_ACTIVE_ALERTS_PER_PRODUCT = 1000;

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

export function normalizeAlertEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  return email.length >= 3 && email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

export interface ProductState {
  id: string;
  slug: string;
  name: string;
  published: boolean;
  /** Prix affiché par la boutique : plus bas prix des options, sinon prix de base. */
  price: number;
  /** Somme des quantités disponibles (déjà nettes des réservations). */
  stock: number;
}

async function productStates(tx: Prisma.TransactionClient, tenantId: string, where: Prisma.ProductWhereInput) {
  const products = await tx.product.findMany({
    where: { ...where, tenantId, deletedAt: null },
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      basePrice: true,
      variants: { select: { price: true, inventoryItems: { select: { availableQuantity: true } } } },
    },
  });
  return new Map<string, ProductState>(
    products.map((p) => [
      p.id,
      {
        id: p.id,
        slug: p.slug,
        name: p.name,
        published: p.status === "PUBLISHED",
        price: p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : p.basePrice,
        stock: p.variants.reduce((s, v) => s + v.inventoryItems.reduce((t, i) => t + Math.max(0, i.availableQuantity), 0), 0),
      },
    ]),
  );
}

/** Une alerte est-elle due, d'après l'état RÉEL du produit ? (pure, testée) */
export function isAlertDue(alert: { type: string; basePrice: number; targetPrice: number | null }, state: ProductState | undefined): boolean {
  if (!state?.published || state.stock <= 0) return false;
  if (alert.type === "stock") return true;
  if (alert.type === "price") return state.price < alert.basePrice && (alert.targetPrice === null || state.price <= alert.targetPrice);
  return false;
}

export interface SubscribeProductAlertInput {
  productSlug: string;
  type: ProductAlertType;
  email: unknown;
  targetPrice?: unknown;
  /** Adresse de la boutique (protocole + hôte de la requête, déjà résolue vers ce tenant). */
  siteOrigin: string;
}

export async function subscribeProductAlert(tx: Prisma.TransactionClient, tenantId: string, input: SubscribeProductAlertInput) {
  const email = normalizeAlertEmail(input.email);
  if (!email) throw new ProductAlertError(400, "Adresse e-mail invalide.");
  const states = await productStates(tx, tenantId, { slug: input.productSlug, status: "PUBLISHED" });
  const state = [...states.values()][0];
  if (!state) throw new ProductAlertError(404, "Produit introuvable.");

  let targetPrice: number | null = null;
  if (input.type === "stock") {
    if (state.stock > 0) throw new ProductAlertError(409, "Ce produit est disponible : vous pouvez le commander dès maintenant.");
  } else if (input.targetPrice !== undefined && input.targetPrice !== null && input.targetPrice !== "") {
    const t = Number(input.targetPrice);
    if (!Number.isInteger(t) || t <= 0 || t >= state.price) {
      throw new ProductAlertError(400, "Le prix souhaité doit être inférieur au prix actuel.");
    }
    targetPrice = t;
  }

  const key = { tenantId_productId_type_email: { tenantId, productId: state.id, type: input.type, email } };
  const existing = await tx.productAlert.findUnique({ where: key, select: { status: true } });
  if (existing?.status === "active") {
    if (input.type === "price") await tx.productAlert.update({ where: key, data: { basePrice: state.price, targetPrice } });
    return { alreadySubscribed: true, productName: state.name, price: state.price, targetPrice };
  }

  const [byEmail, byProduct] = await Promise.all([
    tx.productAlert.count({ where: { tenantId, email, status: "active" } }),
    tx.productAlert.count({ where: { tenantId, productId: state.id, status: "active" } }),
  ]);
  if (byEmail >= MAX_ACTIVE_ALERTS_PER_EMAIL || byProduct >= MAX_ACTIVE_ALERTS_PER_PRODUCT) {
    throw new ProductAlertError(429, "Trop d'alertes en cours pour cette adresse ou ce produit.");
  }

  const data = { basePrice: state.price, targetPrice, siteOrigin: input.siteOrigin.slice(0, 300), status: "active", notifiedAt: null };
  if (existing) await tx.productAlert.update({ where: key, data });
  else await tx.productAlert.create({ data: { ...data, tenantId, productId: state.id, type: input.type, email, token: randomBytes(24).toString("base64url") } });
  return { alreadySubscribed: false, productName: state.name, price: state.price, targetPrice };
}

export interface PlannedProductAlert {
  logId: string;
  channel: "email";
  recipient: string;
  event: "product_back_in_stock" | "product_price_drop";
  variables: Record<string, unknown>;
}

/**
 * Alertes dues pour ces produits (ou toute l'entreprise) : réservées et journalisées
 * dans la transaction courante. Rien n'est envoyé ici.
 */
export async function planProductAlerts(tx: Prisma.TransactionClient, tenantId: string, productIds?: string[], limit = 500): Promise<PlannedProductAlert[]> {
  const tenant = await tx.tenant.findFirst({ where: { id: tenantId }, select: { name: true, status: true } });
  if (tenant?.status !== "ACTIVE") return [];
  const alerts = await tx.productAlert.findMany({
    where: { tenantId, status: "active", ...(productIds ? { productId: { in: productIds } } : {}) },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  if (!alerts.length) return [];
  const states = await productStates(tx, tenantId, { id: { in: [...new Set(alerts.map((a) => a.productId))] } });

  const planned: PlannedProductAlert[] = [];
  for (const alert of alerts) {
    const state = states.get(alert.productId);
    if (!state || !isAlertDue(alert, state)) continue;
    const { count } = await tx.productAlert.updateMany({
      where: { id: alert.id, tenantId, status: "active" },
      data: { status: "notified", notifiedAt: new Date() },
    });
    if (count !== 1) continue;
    const event = alert.type === "stock" ? "product_back_in_stock" : "product_price_drop";
    const log = await recordNotification(tx, tenantId, { orderId: null, event, audience: "customer", channel: "email", recipient: alert.email });
    planned.push({
      logId: log.id,
      channel: "email",
      recipient: alert.email,
      event,
      variables: {
        tenantName: tenant.name,
        productName: state.name,
        price: state.price,
        previousPrice: alert.basePrice,
        productUrl: `${alert.siteOrigin}/p/${encodeURIComponent(state.slug)}`,
        unsubscribeUrl: `${alert.siteOrigin}/alertes/desabonner?t=${alert.token}`,
      },
    });
  }
  return planned;
}

/** Désinscription par le lien de l'e-mail. `false` si le jeton est inconnu pour cette boutique. */
export async function cancelProductAlert(tx: Prisma.TransactionClient, tenantId: string, token: string) {
  if (!/^[\w-]{16,64}$/.test(token)) return false;
  const alert = await tx.productAlert.findFirst({ where: { tenantId, token }, select: { id: true } });
  if (!alert) return false;
  await tx.productAlert.updateMany({ where: { id: alert.id, tenantId, status: "active" }, data: { status: "canceled" } });
  return true;
}

/** Balayage du worker : entreprises ayant au moins une alerte en attente. */
export async function findTenantsWithActiveProductAlerts(limit: number): Promise<string[]> {
  const rows = await withSuperAdminAccess((tx) =>
    tx.productAlert.findMany({ where: { status: "active" }, distinct: ["tenantId"], select: { tenantId: true }, take: limit }),
  );
  return rows.map((r) => r.tenantId);
}
