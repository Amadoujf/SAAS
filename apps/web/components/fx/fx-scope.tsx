"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { AnimationLevel, MobileAnimation } from "@yamacommerce/design-tokens";
import { AnimationLevelProvider, useAnimationLevel } from "@/lib/motion/animation-level-context";

/**
 * Couche « futuriste » d'un site d'entreprise : fournit le niveau d'animation du site
 * (design tokens) à toute la page et ajoute, par amélioration progressive (le HTML reste
 * complet et lisible sans JavaScript) :
 * - cartes en 3D qui s'inclinent sous le pointeur, avec reflet (`[data-fx-tilt]`, et
 *   automatiquement les cartes illustrées des grilles) ;
 * - titres de section qui se dévoilent et sections qui sortent du flou au défilement ;
 * - parallaxe du hero (`[data-fx-hero]`) ;
 * - halo lumineux qui suit la souris et barre de progression de lecture.
 *
 * Niveau « discret », « aucun » ou `prefers-reduced-motion` : rien n'est ajouté.
 * Écrans tactiles : ni inclinaison ni halo (aucun pointeur à suivre).
 */
export function FxScope({ level, mobile, children }: { level: AnimationLevel; mobile?: MobileAnimation; children: ReactNode }) {
  return (
    <AnimationLevelProvider level={level} mobile={mobile}>
      <FxEffects>{children}</FxEffects>
    </AnimationLevelProvider>
  );
}

/** Cartes illustrées : marquées explicitement, ou repérées dans les listes et grilles. */
const CARD_SELECTOR = "[data-fx-tilt], main li:has(img), main article:has(img), main [class*='grid'] > :is(a, div, article):has(img)";

function FxEffects({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const level = useAnimationLevel();
  const on = level === "dynamic" || level === "immersive";

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !on) return;
    const cleanups: (() => void)[] = [];
    const fine = window.matchMedia("(pointer: fine)").matches;

    // 1. Sections et titres qui apparaissent au défilement (seulement ce qui est sous la
    //    ligne de flottaison au chargement : rien de visible ne disparaît).
    const sections = Array.from(root.querySelectorAll<HTMLElement>("main section, main h2"));
    const below = sections.filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.92);
    if (below.length && typeof IntersectionObserver !== "undefined") {
      below.forEach((el) => el.setAttribute("data-fx-in", el.tagName === "H2" ? "title" : "section"));
      const io = new IntersectionObserver(
        (entries) => entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.setAttribute("data-fx-shown", "");
          io.unobserve(e.target);
        }),
        { rootMargin: "0px 0px -8% 0px" },
      );
      below.forEach((el) => io.observe(el));
      cleanups.push(() => {
        io.disconnect();
        below.forEach((el) => { el.removeAttribute("data-fx-in"); el.removeAttribute("data-fx-shown"); });
      });
    }

    // 2. Défilement : parallaxe du hero et barre de progression (une seule écoute, rAF).
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        root.style.setProperty("--fx-progress", String(max > 0 ? window.scrollY / max : 0));
        root.style.setProperty("--fx-hero", String(Math.min(1, window.scrollY / Math.max(1, window.innerHeight))));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    cleanups.push(() => window.removeEventListener("scroll", onScroll));

    if (fine) {
      // 3. Cartes en 3D — délégation : la carte est trouvée au survol, ce qui marche aussi
      //    pour les grilles reconstruites après un filtre ou un chargement.
      let current: HTMLElement | null = null;
      const reset = (card: HTMLElement) => {
        card.style.setProperty("--fx-rx", "0deg");
        card.style.setProperty("--fx-ry", "0deg");
        card.removeAttribute("data-fx-active");
      };
      const onCardMove = (e: PointerEvent) => {
        const target = e.target instanceof Element ? e.target : null;
        const found = target?.closest<HTMLElement>(CARD_SELECTOR) ?? null;
        const card = found && !found.closest("[data-fx-hero], header, footer, nav") && found.offsetWidth < 760 ? found : null;
        if (current && current !== card) reset(current);
        current = card;
        if (!card) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.setAttribute("data-fx-card", "");
        card.style.setProperty("--fx-rx", `${(0.5 - y) * 10}deg`);
        card.style.setProperty("--fx-ry", `${(x - 0.5) * 12}deg`);
        card.style.setProperty("--fx-gx", `${x * 100}%`);
        card.style.setProperty("--fx-gy", `${y * 100}%`);
        card.setAttribute("data-fx-active", "");
      };
      const onCardLeave = () => { if (current) reset(current); current = null; };
      root.parentElement?.addEventListener("pointermove", onCardMove, { passive: true });
      root.parentElement?.addEventListener("pointerleave", onCardLeave);
      cleanups.push(() => {
        root.parentElement?.removeEventListener("pointermove", onCardMove);
        root.parentElement?.removeEventListener("pointerleave", onCardLeave);
        root.parentElement?.querySelectorAll("[data-fx-card]").forEach((el) => { el.removeAttribute("data-fx-card"); el.removeAttribute("data-fx-active"); });
      });

      // 4. Halo lumineux qui suit la souris (interpolé pour rester doux).
      const glow = glowRef.current;
      if (glow) {
        const pos = { x: -400, y: -400, tx: -400, ty: -400 };
        let raf = 0;
        const follow = () => {
          pos.x += (pos.tx - pos.x) * 0.14;
          pos.y += (pos.ty - pos.y) * 0.14;
          glow.style.transform = `translate3d(${pos.x - 300}px, ${pos.y - 300}px, 0)`;
          raf = Math.abs(pos.tx - pos.x) + Math.abs(pos.ty - pos.y) > 0.5 ? requestAnimationFrame(follow) : 0;
        };
        const onMove = (e: PointerEvent) => {
          pos.tx = e.clientX;
          pos.ty = e.clientY;
          glow.style.opacity = "1";
          if (!raf) raf = requestAnimationFrame(follow);
        };
        const onOut = () => { glow.style.opacity = "0"; };
        window.addEventListener("pointermove", onMove, { passive: true });
        document.addEventListener("pointerleave", onOut);
        cleanups.push(() => {
          cancelAnimationFrame(raf);
          window.removeEventListener("pointermove", onMove);
          document.removeEventListener("pointerleave", onOut);
        });
      }
    }
    return () => cleanups.forEach((c) => c());
  }, [on]);

  return (
    <div ref={rootRef} data-fx={on ? "on" : "off"} className="fx-root contents">
      {on && <div ref={barRef} aria-hidden="true" className="fx-progress" />}
      {on && <div ref={glowRef} aria-hidden="true" className="fx-glow" />}
      {children}
    </div>
  );
}
