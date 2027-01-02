"use client";

/**
 * Remplace `react-router-dom` dans le kit : mêmes noms et même usage (`Link to=`,
 * `useNavigate`, `useParams`, `useLocation`), mais sur la navigation de Next.js, qui gère
 * déjà les pages de Y-COM. Les composants du kit n'ont pas à changer.
 */
import NextLink from "next/link";
import { forwardRef, useMemo } from "react";
import { useParams as useNextParams, usePathname, useRouter, useSearchParams } from "next/navigation";

export const Link = forwardRef(function Link({ to, replace, state: _state, ...props }, ref) {
  const href = typeof to === "string" ? to : `${to?.pathname ?? ""}${to?.search ?? ""}${to?.hash ?? ""}`;
  return <NextLink ref={ref} href={href || "/"} replace={replace} {...props} />;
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
      if (options.replace) router.replace(to);
      else router.push(to);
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
