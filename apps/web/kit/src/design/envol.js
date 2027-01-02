import { useSyncExternalStore } from "react";

/**
 * Ajout au panier, « aspiration liquide » (mouvement propre à Y-COM, écrit ici) :
 *  1. la photo se condense sur place en une goutte ronde aux couleurs de la marque ;
 *  2. la goutte file en LIGNE DROITE vers le sac, en accélérant et en s'étirant dans son
 *     sens de déplacement ;
 *  3. le sac se remplit comme un niveau de liquide, avec une seule onde douce.
 * Animations du navigateur, aucune bibliothèque. L'envol ne part qu'après la
 * confirmation du serveur (voir BoutonPanier). Mouvement réduit : aucun déplacement.
 */
const CONDENSE = 260;
const COURSE = 480;
const POSE = CONDENSE + COURSE;
const GOUTTE = 40; // diamètre de la goutte, en pixels

// ---- État partagé avec l'en-tête : le compteur attend que la goutte arrive, puis le mini-panier s'ouvre.
let etat = { retenu: 0, ajout: null };
const abonnes = new Set();
const poser = (e) => { etat = { ...etat, ...e }; abonnes.forEach((f) => f()); };
const abonner = (f) => { abonnes.add(f); return () => abonnes.delete(f); };
export const useEnvol = () => useSyncExternalStore(abonner, () => etat, () => etat);
export const retenir = () => poser({ retenu: etat.retenu + 1 });
export const liberer = () => poser({ retenu: Math.max(0, etat.retenu - 1) });
export const montrerAjout = (ajout) => poser({ ajout: ajout && { ...ajout, cle: Date.now() } });

export const mouvementReduit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.mouvement === "reduit";
const sac = () => document.querySelector('[data-testid="nav-cart-btn"]');

function calque() {
  let c = document.querySelector(".y-envol");
  if (!c) { c = document.createElement("div"); c.className = "y-envol"; c.setAttribute("aria-hidden", "true"); document.body.append(c); }
  return c;
}

const visible = (r) => r.width > 24 && r.height > 24 && r.bottom > 40 && r.top < window.innerHeight - 20 && r.right > 0 && r.left < window.innerWidth;

/** Photo de départ : celle désignée par `source`, sinon la plus proche du bouton. À défaut, l'image donnée part du bouton. */
export function trouverPhoto(bouton, source, image) {
  let img = source ? [...document.querySelectorAll(source)].find((e) => visible(e.getBoundingClientRect())) : null;
  if (!source) for (let p = bouton.parentElement, n = 0; p && !img && n < 8; p = p.parentElement, n++) img = [...p.querySelectorAll("img")].find((e) => { const r = e.getBoundingClientRect(); return r.width > 40 && visible(r); });
  if (img) return { img, src: img.currentSrc || img.src, r: img.getBoundingClientRect(), ajuste: getComputedStyle(img).objectFit };
  const b = bouton.getBoundingClientRect();
  if (!image) return { r: { left: b.left + b.width / 2 - GOUTTE / 2, top: b.top + b.height / 2 - GOUTTE / 2, width: GOUTTE, height: GOUTTE } };
  return { src: image, r: { left: b.left + b.width / 2 - 48, top: b.top + b.height / 2 - 48, width: 96, height: 96 }, ajuste: "contain" };
}

/** Arrivée : le sac se remplit (niveau qui monte derrière l'icône) et une onde s'en échappe. */
export function impact() {
  const b = sac(); const icone = b?.querySelector("svg");
  if (!b || !icone || mouvementReduit()) return;
  const r = b.getBoundingClientRect(); const c = calque();
  const niveau = document.createElement("i"); niveau.className = "y-envol-niveau";
  Object.assign(niveau.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  c.append(niveau);
  niveau.animate({ clipPath: ["inset(100% 0 0 0 round 50%)", "inset(0 0 0 0 round 50%)", "inset(0 0 0 0 round 50%)"], opacity: [0.9, 0.9, 0] }, { duration: 620, easing: "cubic-bezier(.3, .7, .2, 1)", fill: "both" }).onfinish = () => niveau.remove();
  const onde = document.createElement("i"); onde.className = "y-envol-onde";
  Object.assign(onde.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` });
  c.append(onde);
  onde.animate({ transform: ["scale(1)", "scale(2.4)"], opacity: [0.55, 0] }, { duration: 680, delay: 120, easing: "cubic-bezier(.2, .8, .3, 1)", fill: "both" }).onfinish = () => onde.remove();
}

/** Condense chaque photo en goutte et l'envoie vers le sac. `auSol(dernier)` : à l'arrivée de chacune. */
export function envoler(photos, auSol) {
  const liste = photos.filter(Boolean); const cible = sac();
  if (!liste.length || !cible || mouvementReduit()) { setTimeout(() => auSol(true), 50); return; }
  liste.forEach((p, n) => {
    const { r } = p; const q = cible.getBoundingClientRect();
    const de = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const vers = { x: q.left + q.width / 2, y: q.top + q.height / 2 };
    const dx = vers.x - de.x; const dy = vers.y - de.y;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const retard = n * 110;

    // 1. La photo se condense en goutte (coins arrondis, réduction, teinte de la marque).
    const e = document.createElement(p.src ? "img" : "i");
    if (p.src) { e.src = p.src; e.alt = ""; }
    e.className = "y-envol-photo";
    Object.assign(e.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, objectFit: p.ajuste || "cover" });
    calque().append(e);
    const echelle = GOUTTE / Math.max(r.width, r.height);
    const condense = e.animate(
      [{ borderRadius: "18px", transform: "none", filter: "none" }, { borderRadius: "50%", transform: `scale(${echelle})`, filter: "saturate(1.4)" }],
      { duration: CONDENSE, delay: retard, easing: "cubic-bezier(.5, 0, .2, 1)", fill: "both" },
    );
    const voile = document.createElement("i"); voile.className = "y-envol-goutte";
    Object.assign(voile.style, { left: `${de.x - GOUTTE / 2}px`, top: `${de.y - GOUTTE / 2}px`, width: `${GOUTTE}px`, height: `${GOUTTE}px` });
    calque().append(voile);
    voile.animate({ opacity: [0, 1] }, { duration: CONDENSE, delay: retard, easing: "ease-in", fill: "both" });

    // 2. Course en ligne droite, qui accélère ; la goutte s'étire dans son sens de déplacement.
    const course = (el, depuisCentre) => el.animate(
      [0, 0.35, 0.8, 1].map((t, i) => {
        const etire = [1, 1.6, 1.9, 0.6][i]; const serre = [1, 0.8, 0.7, 0.6][i];
        const base = depuisCentre ? "" : `scale(${echelle})`;
        return { offset: t, transform: `translate(${(dx * t * t).toFixed(1)}px, ${(dy * t * t).toFixed(1)}px) rotate(${angle}deg) scale(${etire}, ${serre}) rotate(${-angle}deg) ${base}`, opacity: i === 3 ? 0 : 1 };
      }),
      { duration: COURSE, delay: retard + CONDENSE, easing: "linear", fill: "both" },
    );
    condense.onfinish = () => { course(e, false).onfinish = () => e.remove(); };
    course(voile, true).onfinish = () => voile.remove();

    // La photo de la page pâlit pendant l'envoi, puis revient.
    p.img?.animate([{ opacity: 1 }, { opacity: 0.35, offset: 0.2 }, { opacity: 0.35, offset: 0.7 }, { opacity: 1 }], { duration: POSE + 300, delay: retard });
    setTimeout(() => auSol(n === liste.length - 1), retard + POSE - 40);
  });
}

/** Il manque un choix (taille, couleur…) : la rangée secoue la tête et s'entoure. */
export function secouer(e, ampleur = 10) {
  if (!e) return;
  if (!mouvementReduit()) e.animate({ translate: [0, -1, 0.9, -0.6, 0.4, -0.2, 0].map((k) => `${k * ampleur}px 0`) }, { duration: 500, easing: "ease-in-out" });
}
export function reclamer(selecteur) {
  const e = [...document.querySelectorAll(selecteur)].find((x) => x.offsetParent);
  if (!e) return;
  const r = e.getBoundingClientRect();
  if (r.top < 90 || r.bottom > window.innerHeight - 90) e.scrollIntoView({ block: "center", behavior: mouvementReduit() ? "auto" : "smooth" });
  e.dataset.manque = ""; secouer(e);
  setTimeout(() => delete e.dataset.manque, 2600);
}
