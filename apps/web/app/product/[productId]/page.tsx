import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { resolveStore } from "@/lib/storefront/store-context";
import { vagueBoutique } from "@/lib/vague/boutique";
import VagueClient from "@/kit/src/VagueClient";
import { PublicSiteSuspended } from "@/components/public-site-suspended";
import { PublicSiteBillingSuspended } from "@/components/public-site-billing-suspended";

/** Fiche produit du modèle « Vague » (kit). Les autres modèles gardent leur fiche /p/… */
export default async function FicheVague(props: { params: Promise<{ productId: string }> }) {
  const { productId } = await props.params;
  if (!/^[\w-]{1,120}$/.test(productId)) notFound();
  const resolution = await resolveStore(`/product/${productId}`);
  if (resolution.status === "suspended") return <PublicSiteSuspended tenantName={resolution.tenantName} />;
  if (resolution.status === "billing_suspended") return <PublicSiteBillingSuspended tenantName={resolution.tenantName} />;
  if (resolution.store.layout !== "vague") permanentRedirect(`/p/${productId}`);
  const host = (await headers()).get("host") ?? "";
  return <VagueClient page="fiche" boutique={await vagueBoutique(resolution.store, host)} />;
}
