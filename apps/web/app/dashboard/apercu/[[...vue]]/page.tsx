import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { withTenant } from "@yamacommerce/database";
import { auth, signOut } from "@/lib/auth";
import { getCurrentTenantMembership } from "@/lib/current-tenant";
import { requireTenantPermission } from "@/lib/tenant-permissions";
import TableauClient from "@/kit/src/TableauClient";

export const metadata: Metadata = { title: "Aperçu — Y-COM", robots: { index: false, follow: false } };

const VUES: Record<string, string> = { clients: "apercu-clients", finances: "apercu-finances", produits: "apercu-produits" };

/**
 * Tableau de bord du modèle « Vague » (vues chiffrées du kit). Réservé aux boutiques
 * qui utilisent ce modèle ; session et permission `orders.view` vérifiées ici, puis
 * à nouveau par /api/dashboard/tableau.
 */
export default async function ApercuVague(props: { params: Promise<{ vue?: string[] }> }) {
  const { vue } = await props.params;
  if (vue && (vue.length > 1 || !VUES[vue[0] ?? ""])) notFound();
  const session = await auth();
  const membership = await getCurrentTenantMembership();
  if (!session?.user || !membership) redirect("/connexion");
  if (!(await requireTenantPermission(membership.tenantId, "orders.view"))) redirect("/dashboard");

  const { tenant, domaine } = await withTenant(membership.tenantId, async (tx) => ({
    tenant: await tx.tenant.findUnique({ where: { id: membership.tenantId }, select: { name: true, branding: true } }),
    domaine: await tx.domain.findFirst({ where: { tenantId: membership.tenantId, lifecycleStatus: "ACTIVE" }, orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }], select: { domain: true } }),
  }));
  const branding = (tenant?.branding ?? {}) as { templatePreference?: string; logoUrl?: string };
  if (branding.templatePreference !== "vague") redirect("/dashboard");

  const proto = (await headers()).get("x-forwarded-proto") === "http" ? "http" : "https";
  async function sortir() {
    "use server";
    await signOut({ redirectTo: "/" });
  }
  return (
    <TableauClient
      page={vue ? VUES[vue[0]!] : ""}
      user={{ name: session.user.name ?? membership.tenantName, email: session.user.email ?? "" }}
      boutique={{ nom: tenant?.name ?? membership.tenantName, logo: branding.logoUrl ?? null, site: domaine ? `${proto}://${domaine.domain}` : "" }}
      sortir={sortir}
    />
  );
}
