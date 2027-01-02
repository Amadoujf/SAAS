import { useSyncExternalStore } from "react";

/**
 * Ajout au panier : le produit décolle, suit un arc et tombe dans le sac de l'en-tête, qui s'écrase et rebondit.
 * D'après le modèle choisi par le propriétaire, refait avec les animations du navigateur (aucune bibliothèque).
 * L'envol ne part qu'après la confirmation du serveur : voir BoutonPanier.
 */
const DECOLLAGE = 260;
const VOL = 950;
const POSE = DECOLLAGE + VOL;

// ---- État partagé avec l'en-tête : le compteur attend que le produit se pose, puis le mini-panier s'ouvre.
let etat = { retenu: 0, ajout: null };
const abonnes = new Set();
const poser = (e) => { etat = { ...etat, ...e }; abonnes.forEach((f) => f()); };
const abonner = (f) => { abonnes.add(f); return () => abonnes.delete(f); };
export const useEnvol = () => useSyncExternalStore(abonner, () => etat);
export const retenir = () => poser({ retenu: etat.retenu + 1 });
export const liberer = () => poser({ retenu: Math.max(0, etat.retenu - 1) });
export const montrerAjout = (ajout) => poser({ ajout: ajout && { ...ajout, cle: Date.now() } });

export const mouvementReduit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.mouvement === "reduit";
const sac = () => document.querySelector('[data-testid="nav-cart-btn"]');
const douxDeuxCotes = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const sinus = (t) => (1 - Math.cos(Math.PI * t)) / 2;
const cubique = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;

/** Trajectoire complète, en images clés. `de` et `vers` : centres et largeurs à l'écran. */
export function trajectoire(de, vers, large = false) {
  const haut = { x: de.x - 6, y: de.y - 22 };
  const recul = Math.min(150, Math.abs(vers.x - de.x) * 0.45 + 24);
  const c1 = { x: haut.x - (large ? 60 : 26), y: vers.y + (haut.y - vers.y) * 0.12 };
  const c2 = { x: vers.x - recul, y: vers.y - 4 };
  const fin = Math.min(0.5, Math.max(0.05, vers.l / de.l));
  const cle = (ms, x, y, e, r, ey = e, o = 1) => ({ offset: ms / POSE, transform: `translate(${(x - de.x).toFixed(1)}px, ${(y - de.y).toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${e.toFixed(4)}, ${ey.toFixed(4)})`, opacity: o });
  const cles = [];
  for (let i = 0; i <= 6; i++) { const t = 1 - (1 - i / 6) ** 3; cles.push(cle((DECOLLAGE * i) / 6, de.x - 6 * t, de.y - 22 * t, 1 + 0.08 * t, -10 * t)); }
  for (let i = 1; i <= 26; i++) {
    const t = i / 26; const u = douxDeuxCotes(t); const e = 1.08 + (fin - 1.08) * u;
    const ecrase = t > 0.85 ? 1 - 0.25 * ((t - 0.85) / 0.15) ** 2 : 1; // il passe l'ouverture du sac
    cles.push(cle(DECOLLAGE + VOL * t, cubique(haut.x, c1.x, c2.x, vers.x, u), cubique(haut.y, c1.y, c2.y, vers.y + 2, u), e, -10 + 34 * sinus(t), e * ecrase, t > 0.96 ? 1 - (t - 0.96) / 0.04 : 1));
  }
  return cles;
}

function calque() {
  let c = document.querySelector(".y-envol");
  if (!c) { c = document.createElement("div"); c.className = "y-envol"; c.setAttribute("aria-hidden", "true"); document.body.append(c); }
  return c;
}

const visible = (r) => r.width > 24 && r.height > 24 && r.bottom > 40 && r.top < window.innerHeight - 20 && r.right > 0 && r.left < window.innerWidth;

/** Photo à faire décoller : celle désignée par `source`, sinon la plus proche du bouton. À défaut, l'image donnée part du bouton. */
export function trouverPhoto(bouton, source, image) {
  let img = source ? [...document.querySelectorAll(source)].find((e) => visible(e.getBoundingClientRect())) : null;
  if (!source) for (let p = bouton.parentElement, n = 0; p && !img && n < 8; p = p.parentElement, n++) img = [...p.querySelectorAll("img")].find((e) => { const r = e.getBoundingClientRect(); return r.width > 40 && visible(r); });
  if (img) {
    const s = getComputedStyle(img);
    return { img, src: img.currentSrc || img.src, r: img.getBoundingClientRect(), detoure: Boolean(img.closest(".v-objet")) && !img.classList.contains("v-photo"), marge: s.padding, ajuste: s.objectFit };
  }
  const b = bouton.getBoundingClientRect();
  if (!image) return { r: { left: b.left + b.width / 2 - 28, top: b.top + b.height / 2 - 28, width: 56, height: 56 } }; // sans photo : une goutte
  return { src: image, r: { left: b.left + b.width / 2 - 48, top: b.top + b.height / 2 - 48, width: 96, height: 96 }, ajuste: "contain" };
}

/** Rebond du sac, deux ondes et une gerbe d'étincelles là où le produit est tombé. */
export function impact() {
  const b = sac(); const icone = b?.querySelector("svg");
  if (!icone || mouvementReduit()) return;
  b.animate({ transform: ["none", "scale(.8) rotate(-12deg)", "scale(1.14) rotate(9deg)", "scale(.96) rotate(-5deg)", "scale(1.02) rotate(2deg)", "none"] }, { duration: 700, easing: "ease-in-out" });
  icone.animate({ transform: ["none", "translateY(3px)", "translateY(-2.5px)", "translateY(.5px)", "none"] }, { duration: 500, easing: "ease-in-out" });
  const r = icone.getBoundingClientRect(); const c = calque();
  const point = (classe, cles, options) => {
    const e = document.createElement("i"); e.className = classe;
    e.style.left = `${r.left + r.width / 2}px`; e.style.top = `${r.top + r.height / 2}px`;
    c.append(e); e.animate(cles, { fill: "both", ...options }).onfinish = () => e.remove();
  };
  [0, 1].forEach((i) => point("y-envol-onde", { transform: ["scale(.85)", `scale(${2.3 + i * 0.5})`], opacity: [0.7, 0] }, { duration: 750, delay: 20 + i * 120, easing: "cubic-bezier(.2, .7, .3, 1)" }));
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10 - 0.5) * Math.PI * 1.7 + (Math.random() - 0.5) * 0.3; const d = 30 + Math.random() * 22;
    const en = (k, e, y = 0) => `translate(${(Math.cos(a) * d * k).toFixed(1)}px, ${(Math.sin(a) * d * k + y).toFixed(1)}px) scale(${e})`;
    point(`y-envol-eclat y-envol-eclat-${i % 3}`, { transform: [en(0, 0), en(0.7, 1.15), en(1, 0.2, 6)], opacity: [1, 1, 0] }, { duration: 550 + Math.random() * 200, delay: 30 + Math.random() * 60, easing: "cubic-bezier(.2, .7, .3, 1)" });
  }
}

/** Fait voler une ou plusieurs photos vers le sac. `auSol(dernier)` est appelé à l'instant où chacune passe l'ouverture. */
export function envoler(photos, auSol) {
  const liste = photos.filter(Boolean); const icone = sac()?.querySelector("svg");
  if (!liste.length || !icone || mouvementReduit()) { setTimeout(() => auSol(true), 50); return; }
  liste.forEach((p, n) => {
    const q = icone.getBoundingClientRect(); const { r } = p;
    const de = { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.width };
    const cles = trajectoire(de, { x: q.left + q.width / 2, y: q.top + q.height / 2, l: q.width }, window.innerWidth >= 1024);
    const copie = (opacite, retard, flou) => {
      const e = document.createElement(p.src ? "img" : "i");
      if (p.src) { e.src = p.src; e.alt = ""; }
      e.className = `y-envol-photo${p.detoure ? " y-envol-photo--detouree" : ""}${p.src ? "" : " y-envol-photo--goutte"}`;
      Object.assign(e.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, objectFit: p.ajuste || "", padding: p.marge || 0, filter: flou ? `blur(${flou}px)` : "" });
      calque().append(e);
      const a = e.animate(cles.map((k) => ({ ...k, opacity: k.opacity * opacite })), { duration: POSE, delay: n * 130 + retard, fill: "both" });
      a.onfinish = a.oncancel = () => e.remove();
    };
    copie(0.12, 90, 3); copie(0.25, 45, 1.5); copie(1, 0, 0);
    // La photo de la page s'efface pendant le vol, puis revient en rebondissant.
    p.img?.animate([{ opacity: 1, scale: 1 }, { opacity: 0.18, scale: 0.94, offset: 0.15 }, { opacity: 0.18, scale: 0.94, offset: 0.62, easing: "cubic-bezier(.34, 1.7, .5, 1)" }, { opacity: 1, scale: 1 }], { duration: 1470, delay: n * 130 });
    setTimeout(() => auSol(n === liste.length - 1), n * 130 + POSE - 90);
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
