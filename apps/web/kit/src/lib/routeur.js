"use client";

/**
 * Remplace `react-router-dom` dans le kit : mêmes noms et même usage (`Link to=`,
 * `useNavigate`, `useParams`, `useLocation`), mais sur la navigation de Next.js, qui gère
 * déjà les pages de Y-COM. Les composants du kit n'ont pas à changer.
 */
import NextLink from "next/link";
import { forwardRef, useMemo } from "react";
import { useParams as useNextParams, usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Pages du kit → pages de Y-COM (le paiement, le catalogue et le tableau de bord de
 * Y-COM utilisent le même panier, les mêmes produits et la même connexion).
 */
const CORRESPONDANCES = [
  [/^\/checkout(?=$|[?#])/, "/commander"],
  [/^\/(produits|demande-vehicule)(?=$|[?#])/, "/catalogue"],
  [/^\/category\/([^/?#]+)/, (_, c) => `/catalogue?categorie=${c}`],
  [/^\/livraison(?=$|[?#])/, "/commander"],
  [/^\/admin\/orders/, "/dashboard/commandes"],
  [/^\/admin\/products/, "/dashboard/produits"],
  [/^\/admin\/apercu-(clients|finances|produits)/, (_, v) => `/dashboard/apercu/${v}`],
  [/^\/admin\/(reviews|flash-sales|appointments)/, "/dashboard"],
  [/^\/admin(?=$|[?#])/, "/dashboard/apercu"],
  [/^\/admin(?=\/)/, "/dashboard"],
];
export function versYcom(chemin) {
  for (const [motif, cible] of CORRESPONDANCES) if (motif.test(chemin)) return chemin.replace(motif, cible);
  return chemin;
}

/** Pages servies par le kit (accueil, fiche produit, aperçus du tableau de bord). Pour toute autre page, la page
 *  est rechargée : le kit et ses styles ne restent jamais actifs sur une page de Y-COM. */
const pageDuKit = (chemin) => chemin === "/" || /^\/product\//.test(chemin) || /^\/dashboard\/apercu(?=$|[/?#])/.test(chemin) || /^[?#]/.test(chemin);

export const Link = forwardRef(function Link({ to, replace, state: _state, ...props }, ref) {
  const href = versYcom((typeof to === "string" ? to : `${to?.pathname ?? ""}${to?.search ?? ""}${to?.hash ?? ""}`) || "/");
  if (!pageDuKit(href) && href.startsWith("/")) return <a ref={ref} href={href} {...props} />;
  return <NextLink ref={ref} href={href} replace={replace} {...props} />;
});

export function useNavigate() {
  const router = useRouter();
  return useMemo(
    () => (to, options = {}) => {
      if (typeof to === "number") {
        if (to < 0) router.back();
        else router.forward();
        return;
      }
      const cible = versYcom(to);
      if (!pageDuKit(cible)) {
        if (options.replace) window.location.replace(cible);
        else window.location.assign(cible);
        return;
      }
      if (options.replace) router.replace(cible);
      else router.push(cible);
    },
    [router],
  );
}

export function useParams() {
  const params = useNextParams() ?? {};
  return Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v.join("/") : v]));
}

export function useLocation() {
  const pathname = usePathname() ?? "/";
  const search = useSearchParams()?.toString() ?? "";
  return useMemo(() => ({ pathname, search: search ? `?${search}` : "", hash: "", state: null }), [pathname, search]);
}
