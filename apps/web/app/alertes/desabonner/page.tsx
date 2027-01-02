import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { resolveActiveTenant } from "@/lib/rendering/resolve-public-site";

export const metadata: Metadata = { title: "Ne plus recevoir cette alerte", robots: { index: false, follow: false } };

const JETON = /^[\w-]{16,64}$/;

async function boutique() {
  const active = await resolveActiveTenant((await headers()).get("host") ?? "");
  if (active.status !== "ok") notFound();
  return active;
}

/** Lien de désinscription présent dans chaque e-mail d'alerte stock / prix. */
export default async function DesabonnerAlerte(props: { searchParams: Promise<{ t?: string; etat?: string }> }) {
  const { t, etat } = await props.searchParams;
  // Le bouton envoie un formulaire HTML classique à /api/alertes/desabonner : la
  // désinscription n'a lieu qu'après un clic, jamais à la simple ouverture du lien
  // (que certains logiciels de messagerie visitent automatiquement).
  const { tenantName } = await boutique();
  const valide = typeof t === "string" && JETON.test(t);
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center gap-5 px-6 py-16 text-center">
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{tenantName}</p>
      {etat === "fait" ? (
        <>
          <h1 className="text-2xl font-semibold">Alerte supprimée</h1>
          <p className="text-slate-600 dark:text-slate-300">Vous ne recevrez plus d&apos;e-mail pour cette alerte.</p>
        </>
      ) : etat === "inconnu" || !valide ? (
        <>
          <h1 className="text-2xl font-semibold">Lien non reconnu</h1>
          <p className="text-slate-600 dark:text-slate-300">Ce lien de désinscription n&apos;est pas valable pour cette boutique. Il a peut-être été copié en partie.</p>
        </>
      ) : (
        <form method="post" action="/api/alertes/desabonner" className="flex flex-col items-center gap-5">
          <h1 className="text-2xl font-semibold">Ne plus recevoir cette alerte ?</h1>
          <p className="text-slate-600 dark:text-slate-300">Vous ne recevrez plus l&apos;e-mail demandé sur ce produit. Vos autres alertes éventuelles ne changent pas.</p>
          <input type="hidden" name="t" value={t} />
          <button type="submit" className="rounded-lg bg-slate-900 px-5 py-3 font-medium text-white hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200">Confirmer la désinscription</button>
        </form>
      )}
    </main>
  );
}
