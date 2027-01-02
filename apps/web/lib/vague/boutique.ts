import "server-only";
import { withTenant } from "@yamacommerce/database";
import type { StoreContext } from "@/lib/storefront/store-context";
import { alertesProposees } from "@/lib/catalog/product-alerts";

/** Informations publiques de la boutique passées au kit « Vague » (nom, logo, WhatsApp,
 *  téléphone, adresse du site) : les réglages de l'entreprise, jamais des valeurs fixes. */
export interface VagueBoutique {
  nom: string;
  logo: string | null;
  whatsapp: string;
  telephone: string;
  site: string;
  /** Vraies conditions de la boutique, affichées sur la fiche (jamais des promesses fixes). */
  livraison: string[];
  paiements: string[];
  retours: string | null;
  /** Alertes stock / prix : seulement si l'envoi d'e-mails est configuré sur le serveur. */
  alertes: boolean;
}

const PAIEMENTS: Record<string, string> = {
  cod: "Paiement à la livraison",
  wave_direct: "Wave",
  orange_money_direct: "Orange Money",
  paydunya: "Paiement en ligne",
  paytech: "Paiement en ligne",
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : "");

export async function vagueBoutique(store: StoreContext, host: string): Promise<VagueBoutique> {
  // Quatre transactions courtes plutôt qu'une longue : aucune ne risque le délai de 5 s.
  const id = store.tenantId;
  const [tenant, zones, moyens, legal] = await Promise.all([
    withTenant(id, (tx) => tx.tenant.findUnique({ where: { id }, select: { branding: true } })),
    withTenant(id, (tx) => tx.deliveryZone.findMany({ where: { tenantId: id, isActive: true }, orderBy: { fee: "asc" }, select: { name: true, region: true, estimatedDays: true } })),
    withTenant(id, (tx) => tx.paymentProviderConfig.findMany({ where: { tenantId: id, isEnabled: true }, select: { provider: true, label: true } })),
    withTenant(id, (tx) => tx.tenantLegalProfile.findUnique({ where: { tenantId: id }, select: { returnPolicy: true } })),
  ]);
  const b = (tenant?.branding ?? {}) as Record<string, unknown>;
  const jours = (n: number | null) => (n == null ? "" : n <= 1 ? " : 1 jour" : ` : ${n} jours`);
  return {
    nom: store.tenantName,
    logo: store.logoUrl,
    whatsapp: str(b.contactWhatsapp).replace(/[^\d]/g, ""),
    telephone: str(b.contactPhone),
    site: host ? `https://${host.split(":")[0]}` : "",
    livraison: zones.slice(0, 4).map((z) => `${z.name ?? z.region}${jours(z.estimatedDays)}`),
    paiements: [...new Set(moyens.map((m) => m.label?.trim() || PAIEMENTS[m.provider] || "").filter(Boolean))],
    retours: legal?.returnPolicy?.split(/\n\s*\n/)[0]?.trim() || null,
    alertes: alertesProposees(),
  };
}
