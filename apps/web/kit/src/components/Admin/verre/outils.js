import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate } from "framer-motion";

/** Délai (secondes) avant que la vitre d'une carte soit posée : ses chiffres et graphiques partent à ce moment. */
export const Arrivee = createContext(0);
/** Taille intérieure de la carte, pour dessiner les graphiques à la bonne largeur. */
export const Taille = createContext({ l: 300, h: 200 });
export const useTaille = () => useContext(Taille);
export const calme = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.mouvement === "reduit";

const nf = new Intl.NumberFormat("fr-FR");
const dec = (v, n) => v.toLocaleString("fr-FR", { maximumFractionDigits: n });
export const fmt = {
  n: (v) => nf.format(Math.round(v)),
  f: (v) => `${nf.format(Math.round(v))} F`,
  /** Grand montant abrégé : le montant exact reste au survol. */
  court: (v) => (Math.abs(v) >= 1e6 ? `${dec(v / 1e6, 2)} M F` : `${nf.format(Math.round(v))} F`),
  axe: (v) => (v >= 1e6 ? `${dec(v / 1e6, 1)} M` : v >= 1000 ? `${dec(v / 1000, 1)} k` : dec(v, v < 10 ? 1 : 0)),
  pc: (v) => `${dec(v, 1)} %`,
};

/** Chiffre qui compte depuis zéro à l'arrivée de sa carte, puis glisse d'une valeur à l'autre. */
export function Nombre({ v, format = fmt.n, taille = "titre", exact }) {
  const delai = useContext(Arrivee);
  const ref = useRef(null); const vu = useRef(0); const f = useRef(format); f.current = format;
  useLayoutEffect(() => {
    const ecrire = (x) => { vu.current = x; if (ref.current) ref.current.textContent = f.current(x); };
    if (calme()) { ecrire(v); return undefined; }
    ecrire(vu.current);
    const a = animate(vu.current, v, { duration: 0.62, delay: vu.current ? 0 : delai, ease: [0.16, 1, 0.3, 1], onUpdate: ecrire });
    return () => a.stop();
  }, [v, delai]);
  return <span className="lg-num" data-taille={taille} title={exact}><span ref={ref} aria-hidden="true">{format(0)}</span><span className="sr-only">{exact || format(v)}</span></span>;
}

export function Evolution({ v, bon = "hausse" }) {
  if (v === null || v === undefined) return null;
  const hausse = v >= 0;
  return (
    <span className="lg-evo" data-bon={(bon === "hausse") === hausse ? "oui" : "non"} title="Par rapport à la période précédente">
      <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d={hausse ? "M5 1.5 9 7.5H1z" : "M5 8.5 1 2.5h8z"} fill="currentColor" /></svg>
      <span className="sr-only">{hausse ? "hausse de " : "baisse de "}</span>{fmt.pc(Math.abs(v))}
    </span>
  );
}

/** Courbe douce passant par les points. */
export function douce(pts, k = 0.16, sol = Infinity) {
  if (!pts.length) return "";
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1] || pts[i], pts[i], pts[i + 1]]; const e = pts[i + 2] || c; const y = (v) => Math.min(sol, v).toFixed(1);
    d += ` C${(b[0] + (c[0] - a[0]) * k).toFixed(1)} ${y(b[1] + (c[1] - a[1]) * k)} ${(c[0] - (e[0] - b[0]) * k).toFixed(1)} ${y(c[1] - (e[1] - b[1]) * k)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  return d;
}

let numero = 0;
export const useCle = (p) => useRef(`${p}-${++numero}`).current;

/** Valeurs qui voyagent de l'ancienne courbe à la nouvelle. */
export function useGlisse(cible, duree = 0.7) {
  const [vu, setVu] = useState(cible); const courant = useRef(cible); const cle = cible.join();
  useEffect(() => {
    const de = courant.current;
    if (de.join() === cle) return undefined;
    if (calme()) { courant.current = cible; setVu(cible); return undefined; }
    const lire = (i) => { const u = (i / Math.max(1, cible.length - 1)) * (de.length - 1); const a = Math.floor(u); return de[a] + ((de[a + 1] ?? de[a]) - de[a]) * (u - a); };
    const depart = cible.map((_, i) => lire(i) || 0);
    const a = animate(0, 1, { duration: duree, ease: [0.87, 0, 0.13, 1], onUpdate: (t) => { courant.current = cible.map((v, i) => depart[i] + (v - depart[i]) * t); setVu(courant.current); } });
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, duree]);
  return vu.length === cible.length ? vu : cible;
}

/** Petite courbe qui se trace à l'arrivée. */
export function Trait({ valeurs, l = 96, h = 38, couleur = "var(--lg-a1)" }) {
  const id = useCle("lg-trait"); const max = Math.max(...valeurs, 0); const min = Math.min(...valeurs); const e = max - min || 1;
  const pts = valeurs.map((v, i) => [(i / Math.max(1, valeurs.length - 1)) * l, max ? 4 + (1 - (v - min) / e) * (h - 8) : h - 4]); const d = douce(pts, 0.16, h - 2); const fin = pts[pts.length - 1];
  return (
    <svg width={l} height={h} viewBox={`0 0 ${l} ${h}`} overflow="visible" aria-hidden="true" className="lg-trait">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: couleur, stopOpacity: 0.32 }} /><stop offset="1" style={{ stopColor: couleur, stopOpacity: 0 }} /></linearGradient></defs>
      <g className="lg-devoile"><path d={`${d} L${l} ${h} L0 ${h}Z`} fill={`url(#${id})`} /><path d={d} fill="none" style={{ stroke: couleur }} strokeWidth="1.8" strokeLinecap="round" /></g>
      <circle className="lg-apparait" cx={fin[0]} cy={fin[1]} r="3" style={{ fill: couleur }} />
    </svg>
  );
}

export const Tete = ({ titre, note, droite }) => <div className="lg-tete"><div className="min-w-0"><h2 className="lg-titre">{titre}</h2>{note && <p className="lg-note">{note}</p>}</div>{droite}</div>;
export const Vide = ({ children }) => <p className="lg-vide">{children}</p>;
export const Point = ({ c }) => <span className="lg-point" style={{ background: c }} />;

/** Choix segmenté : la pilule de verre glisse d'une option à l'autre. */
export function Choix({ valeur, options, onChange, nom }) {
  const cadre = useRef(null); const pilule = useRef(null); const pose = useRef(false);
  useLayoutEffect(() => {
    const b = cadre.current?.querySelector(`[data-opt="${valeur}"]`); if (!b) return;
    pilule.current.style.transition = pose.current && !calme() ? "" : "none"; pose.current = true;
    Object.assign(pilule.current.style, { transform: `translateX(${b.offsetLeft}px)`, width: `${b.offsetWidth}px` });
  }, [valeur]);
  return (
    <div ref={cadre} className="lg-seg" role="group" aria-label={nom}>
      <span ref={pilule} className="lg-seg-pilule" />
      {options.map(([id, texte]) => <button key={id} type="button" data-opt={id} aria-pressed={id === valeur} onClick={() => onChange(id)}>{texte}</button>)}
    </div>
  );
}

export const Barre = ({ part, couleur = "var(--lg-a1)", h = 6, rang = 0 }) => (
  <span className="lg-barre" style={{ height: h }}><span style={{ background: couleur, "--part": Math.max(0, Math.min(1, part || 0)), "--rang": rang }} /></span>
);
