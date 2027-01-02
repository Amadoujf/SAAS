import { useLayoutEffect, useSyncExternalStore } from "react";

/** En haut de la fiche, le menu est transparent sur la couleur du rayon ; dès que la page défile, il redevient plein. */
export function useEnteteScene(encre) {
  useLayoutEffect(() => {
    const html = document.documentElement;
    let trame = 0;
    const voir = () => { trame = 0; html.toggleAttribute("data-entete-vague", window.scrollY < 12); };
    const defiler = () => { trame ||= requestAnimationFrame(voir); };
    html.style.setProperty("--v-nav", encre);
    html.setAttribute("data-fiche", "");
    voir();
    window.addEventListener("scroll", defiler, { passive: true });
    return () => { cancelAnimationFrame(trame); window.removeEventListener("scroll", defiler); html.removeAttribute("data-entete-vague"); html.removeAttribute("data-fiche"); html.style.removeProperty("--v-nav"); };
  }, [encre]);
}

const requete = () => window.matchMedia("(min-width: 1024px)");
const suivre = (f) => { const m = requete(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };
export const useGrandEcran = () => useSyncExternalStore(suivre, () => requete().matches);
