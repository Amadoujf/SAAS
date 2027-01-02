import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { courbes, durees, plans } from "./tokens";
import { useNiveau } from "./niveaux";
import { cn } from "../lib/utils";

/**
 * Moteur d'animation : tout mouvement du site passe par ici.
 * Mêmes durées, mêmes courbes, mêmes plans de profondeur (tokens.js).
 * Règles : transform et opacity seulement ; rien ne bloque un clic ou un défilement ;
 * rien ne tourne hors écran ou dans un onglet caché.
 */
const s = (ms) => ms / 1000;
export const transitions = {
  retour: { duration: s(durees.retour), ease: courbes.passage },
  passage: { duration: s(durees.transition), ease: courbes.passage },
  arrivee: { duration: s(durees.entree), ease: courbes.arrivee },
  depart: { duration: s(durees.retour), ease: courbes.depart },
};

/** Vrai seulement si l'élément est à l'écran ET l'onglet visible. Toute boucle doit s'y soumettre. */
export function useActif(ref) {
  const [actif, setActif] = useState(false);
  useEffect(() => {
    let vu = false;
    const maj = () => setActif(vu && !document.hidden);
    const io = new IntersectionObserver(([e]) => { vu = e.isIntersecting; maj(); });
    if (ref.current) io.observe(ref.current);
    document.addEventListener("visibilitychange", maj);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", maj); };
  }, [ref]);
  return actif;
}

// Un seul observateur pour toute la page. Marge haute immense : ce qui a été dépassé d'un coup de pouce est affiché aussi.
let observateur;
const observer = (el) => {
  observateur ||= new IntersectionObserver((entrees) => entrees.forEach((e) => {
    if (e.isIntersecting) { e.target.dataset.vu = "oui"; observateur.unobserve(e.target); }
  }), { rootMargin: "100000px 0px -8% 0px" });
  observateur.observe(el);
  return () => observateur.unobserve(el);
};

/**
 * Apparition à l'arrivée à l'écran, une seule fois. CSS pur, à tous les niveaux.
 * Ce qui est déjà visible au chargement n'est jamais masqué (LCP), et sans JavaScript tout reste visible.
 */
export function Apparition({ as: Balise = "div", rang = 0, className, style, children, ...reste }) {
  const ref = useRef(null);
  const { mouvementReduit } = useNiveau();
  useEffect(() => {
    const el = ref.current;
    if (!el || mouvementReduit || el.getBoundingClientRect().top < window.innerHeight) return undefined;
    el.dataset.vu = "non";
    const arreter = observer(el);
    return () => { arreter(); delete el.dataset.vu; };
  }, [mouvementReduit]);
  return (
    <Balise ref={ref} className={cn("y-apparition", className)} style={{ ...style, "--rang": Math.min(rang, 5) }} {...reste}>
      {children}
    </Balise>
  );
}

/** Remplace un contenu par un autre (étape, onglet, message). `cle` change = transition. */
export function Passage({ cle, className, children }) {
  const { niveau, mouvementReduit } = useNiveau();
  if (niveau === "leger" || mouvementReduit) {
    return <div key={cle} className={cn("y-fondu", className)}>{children}</div>;
  }
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={cle}
        className={className}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0, transition: transitions.passage }}
        exit={{ opacity: 0, y: -6, transition: transitions.depart }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

const RESSORT = { stiffness: 170, damping: 24, mass: 0.6 };

/**
 * Objet en relief : il s'incline vers le pointeur et ses <Plan> glissent selon leur hauteur.
 * Souris seulement, Standard et Ultra. Ailleurs : même mise en page, immobile.
 */
export function Relief({ angle = 7, className, children, ...reste }) {
  const { niveau } = useNiveau();
  const anime = niveau !== "leger";
  const x = useSpring(useMotionValue(0), RESSORT);
  const y = useSpring(useMotionValue(0), RESSORT);
  const rotateY = useTransform(x, [-1, 1], [-angle, angle]);
  const rotateX = useTransform(y, [-1, 1], [angle, -angle]);
  if (!anime) return <div className={className} {...reste}>{typeof children === "function" ? children(null) : children}</div>;
  const bouger = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set(((e.clientX - r.left) / r.width) * 2 - 1);
    y.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  return (
    <div className={className} style={{ perspective: 1100 }} onPointerMove={bouger} onPointerLeave={() => { x.set(0); y.set(0); }} {...reste}>
      <motion.div className="h-full" style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}>
        {typeof children === "function" ? children({ x, y }) : children}
      </motion.div>
    </div>
  );
}

export function Plan({ hauteur = 1, pointeur, className, style, children }) {
  return pointeur
    ? <PlanMobile {...{ hauteur, pointeur, className, style }}>{children}</PlanMobile>
    : <div className={className} style={style}>{children}</div>;
}

function PlanMobile({ hauteur, pointeur, className, style, children }) {
  const { z, parallaxe } = plans[hauteur];
  const x = useTransform(pointeur.x, (v) => v * parallaxe);
  const y = useTransform(pointeur.y, (v) => v * parallaxe * 0.6);
  return <motion.div className={className} style={{ ...style, x, y, z }}>{children}</motion.div>;
}

/**
 * Célébration (3 s au plus). `confirme` doit venir de la réponse du serveur, jamais du clic.
 * Le texte s'affiche tout de suite ; l'animation passe par-dessus sans rien bloquer.
 */
export function Celebration({ confirme, children }) {
  if (confirme !== true) return null;
  return (
    <div role="status" className="y-celebration">
      <span className="y-celebration-signe" aria-hidden="true">
        <i /><i /><i />
        <svg viewBox="0 0 48 48" fill="none"><path d="M14 25.5 21 32l14-16" pathLength="1" /></svg>
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
