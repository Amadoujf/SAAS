import "server-only";
import { withTenant } from "@yamacommerce/database";
import type { StoreContext } from "@/lib/storefront/store-context";

/** Informations publiques de la boutique passées au kit « Vague » (nom, logo, WhatsApp,
 *  téléphone, adresse du site) : les réglages de l'entreprise, jamais des valeurs fixes. */
export interface VagueBoutique {
  nom: string;
  logo: string | null;
  whatsapp: string;
  telephone: string;
  site: string;
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : "");

export async function vagueBoutique(store: StoreContext, host: string): Promise<VagueBoutique> {
  const tenant = await withTenant(store.tenantId, (tx) => tx.tenant.findUnique({ where: { id: store.tenantId }, select: { branding: true } }));
  const b = (tenant?.branding ?? {}) as Record<string, unknown>;
  return {
    nom: store.tenantName,
    logo: store.logoUrl,
    whatsapp: str(b.contactWhatsapp).replace(/[^\d]/g, ""),
    telephone: str(b.contactPhone),
    site: host ? `https://${host.split(":")[0]}` : "",
  };
}
