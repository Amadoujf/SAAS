import { useContext, useMemo, useState } from "react";
import { Arrivee, douce, fmt, useCle, useGlisse } from "./outils";

const A = (i) => `var(--lg-a${(i % 4) + 1})`;
/** Échelle ronde à quatre pas qui contient les données. */
function haut(max) {
  if (!(max > 0)) return 4;
  const brut = max / 4; const p = 10 ** Math.floor(Math.log10(brut));
  return Math.max(4, ([1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].find((k) => k * p >= brut * 0.999) || 10) * p * 4);
}
const delaiCss = (d) => ({ "--delai": `${d}s` });

function Grille({ gauche, l, y0, ph, max, axe }) {
  return [0, 1, 2, 3, 4].map((i) => (
    <g key={i}>
      <line className="lg-ligne" x1={gauche} x2={l} y1={y0 + (ph * i) / 4} y2={y0 + (ph * i) / 4} />
      <text className="lg-axe" x={gauche - 8} y={y0 + (ph * i) / 4 + 3.5} textAnchor="end">{axe((max * (4 - i)) / 4)}</text>
    </g>
  ));
}
/** Dates sous le graphique : autant que la largeur en permet, toujours la dernière. */
function Dates({ libelles, x, y, l }) {
  const n = libelles.length; const pas = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(l / 74))));
  return libelles.map((t, i) => ((n - 1 - i) % pas === 0 ? <text key={i} className="lg-axe" x={x(i)} y={y} textAnchor={i === n - 1 ? "end" : i === 0 ? "start" : "middle"}>{t}</text> : null));
}
function useViseur(n, gauche, pw, l) {
  const [i, set] = useState(null);
  const viser = (e) => { const r = e.currentTarget.getBoundingClientRect(); const k = Math.round((((e.clientX - r.left) / r.width) * l - gauche) / pw * (n - 1)); set(k >= 0 && k < n ? k : null); };
  return [i !== null && i < n ? i : null, { onPointerMove: viser, onPointerDown: viser, onPointerLeave: () => set(null) }];
}
export const Bulle = ({ x, y, l, titre, lignes }) => (
  <div className="lg-bulle" style={{ left: Math.max(0, Math.min(l - 184, x > l * 0.6 ? x - 196 : x + 14)), top: Math.max(-6, y) }}>
    <b>{titre}</b>
    {lignes.map(([nom, valeur, couleur]) => <div key={nom}><span className="lg-point" style={{ background: couleur }} /><span>{nom}</span><b>{valeur}</b></div>)}
  </div>
);

/** Courbe dans le temps ; changer de mesure déforme la même courbe vers la nouvelle. */
export function Tendance({ series, actif, libelles, l, h }) {
  const id = useCle("lg-t"); const delai = useContext(Arrivee);
  const s = series.find((x) => x.id === actif) || series[0]; const n = libelles.length;
  const G = 46; const pw = l - G - 4; const ph = h - 30; const cible = haut(Math.max(...s.valeurs));
  const vus = useGlisse(useMemo(() => [...s.valeurs, cible], [s, cible]));
  const max = vus[vus.length - 1] || 1; const x = (i) => G + (i / Math.max(1, n - 1)) * pw; const y = (v) => 6 + (1 - v / max) * ph;
  const d = douce(vus.slice(0, -1).map((v, i) => [x(i), y(v)]), 0.16, 6 + ph); const [i, viseur] = useViseur(n, G, pw, l);
  const pic = s.valeurs.indexOf(Math.max(...s.valeurs)); const c = s.couleur;
  return (
    <div className="lg-graphe" style={{ width: l, height: h, ...delaiCss(delai) }} {...viseur} role="img" aria-label={`${s.nom} : ${s.valeurs.map((v, k) => `${libelles[k]} ${s.format(v)}`).filter((_, k) => s.valeurs[k]).join(", ") || "aucune donnée"}`}>
      <svg width={l} height={h} overflow="visible" aria-hidden="true">
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: c, stopOpacity: 0.36, transition: "stop-color .5s" }} /><stop offset="1" style={{ stopColor: c, stopOpacity: 0, transition: "stop-color .5s" }} /></linearGradient></defs>
        <Grille gauche={G} l={l} y0={6} ph={ph} max={max} axe={s.axe} />
        <Dates libelles={libelles} x={x} y={h - 4} l={pw} />
        <g className="lg-devoile lent"><path d={`${d} L${x(n - 1)} ${6 + ph} L${G} ${6 + ph}Z`} fill={`url(#${id})`} /><path d={d} fill="none" style={{ stroke: c, transition: "stroke .5s" }} strokeWidth="2.4" strokeLinecap="round" /></g>
        {s.valeurs[pic] > 0 && i === null && <circle className="lg-apparait" cx={x(pic)} cy={y(vus[pic])} r="4.5" style={{ fill: c, stroke: "var(--lg-base)" }} strokeWidth="2" />}
        {i !== null && <g><line x1={x(i)} x2={x(i)} y1={6} y2={6 + ph} style={{ stroke: "var(--lg-e3)" }} /><circle cx={x(i)} cy={y(vus[i])} r="9" style={{ fill: c, opacity: 0.22 }} /><circle cx={x(i)} cy={y(vus[i])} r="4.5" style={{ fill: c, stroke: "var(--lg-base)" }} strokeWidth="2" /></g>}
      </svg>
      {i !== null && <Bulle l={l} x={x(i)} y={y(vus[i]) - 70} titre={libelles[i]} lignes={[[s.nom, s.format(s.valeurs[i]), c]]} />}
    </div>
  );
}

/** Deux courbes : l'écart est vert quand la première passe devant, rouge quand elle est derrière. */
export function Croisement({ a, b, noms, libelles, l, h }) {
  const id = useCle("lg-c"); const delai = useContext(Arrivee); const n = libelles.length;
  const G = 46; const pw = l - G - 4; const ph = h - 30; const cible = haut(Math.max(...a, ...b));
  const vus = useGlisse(useMemo(() => [...a, ...b, cible], [a, b, cible]), 0.75);
  const max = vus[vus.length - 1] || 1; const x = (i) => G + (i / Math.max(1, n - 1)) * pw; const y = (v) => 6 + (1 - v / max) * ph;
  const [va, vb] = [vus.slice(0, n), vus.slice(n, 2 * n)]; const [i, viseur] = useViseur(n, G, pw, l);
  // chaque écart est coupé exactement là où les courbes se croisent
  const aires = { oui: "", non: "" }; const croix = [];
  for (let k = 0; k < n - 1; k++) {
    const [d0, d1] = [va[k] - vb[k], va[k + 1] - vb[k + 1]]; const P = (i0, v) => `${x(i0).toFixed(1)} ${y(v).toFixed(1)}`;
    if (d0 * d1 < 0) {
      const t = d0 / (d0 - d1); const m = va[k] + (va[k + 1] - va[k]) * t; croix.push([x(k + t), y(m)]);
      aires[d0 > 0 ? "oui" : "non"] += `M${P(k, va[k])}L${P(k + t, m)}L${P(k, vb[k])}Z`; aires[d1 > 0 ? "oui" : "non"] += `M${P(k + t, m)}L${P(k + 1, va[k + 1])}L${P(k + 1, vb[k + 1])}Z`;
    } else if (d0 || d1) aires[d0 + d1 > 0 ? "oui" : "non"] += `M${P(k, va[k])}L${P(k + 1, va[k + 1])}L${P(k + 1, vb[k + 1])}L${P(k, vb[k])}Z`;
  }
  const trace = (v) => v.map((z, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(z).toFixed(1)}`).join(""); const e = i === null ? 0 : a[i] - b[i];
  return (
    <div className="lg-graphe" style={{ width: l, height: h, ...delaiCss(delai) }} {...viseur} role="img" aria-label={`${noms[0]} : ${fmt.f(a[n - 1])} à la fin. ${noms[1]} : ${fmt.f(b[n - 1])}.`}>
      <svg width={l} height={h} overflow="visible" aria-hidden="true">
        <defs>{["bon", "mal"].map((k) => <linearGradient key={k} id={`${id}${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: `var(--lg-${k})`, stopOpacity: k === "bon" ? 0.55 : 0.2 }} /><stop offset="1" style={{ stopColor: `var(--lg-${k})`, stopOpacity: k === "bon" ? 0.14 : 0.55 }} /></linearGradient>)}</defs>
        <Grille gauche={G} l={l} y0={6} ph={ph} max={max} axe={fmt.axe} />
        <Dates libelles={libelles} x={x} y={h - 4} l={pw} />
        <g className="lg-devoile lent">
          <path d={aires.oui} fill={`url(#${id}bon)`} /><path d={aires.non} fill={`url(#${id}mal)`} />
          <path d={trace(vb)} fill="none" stroke="var(--lg-a4)" strokeWidth="2.2" strokeLinejoin="round" /><path d={trace(va)} fill="none" stroke="var(--lg-a1)" strokeWidth="2.6" strokeLinejoin="round" />
        </g>
        {croix.length < 9 && croix.map(([cx, cy], k) => <circle key={k} className="lg-apparait" cx={cx} cy={cy} r="3.5" style={{ fill: "var(--lg-base)", stroke: "var(--lg-e1)" }} strokeWidth="2" />)}
        {i !== null && <g><line x1={x(i)} x2={x(i)} y1={6} y2={6 + ph} style={{ stroke: "var(--lg-e3)" }} /><circle cx={x(i)} cy={y(va[i])} r="5" fill="var(--lg-a1)" /><circle cx={x(i)} cy={y(vb[i])} r="5" fill="var(--lg-a4)" /></g>}
      </svg>
      {i !== null && <Bulle l={l} x={x(i)} y={16} titre={libelles[i]} lignes={[[noms[0], fmt.f(a[i]), "var(--lg-a1)"], [noms[1], fmt.f(b[i]), "var(--lg-a4)"], ["Écart", `${e > 0 ? "+" : ""}${fmt.f(e)}`, e >= 0 ? "var(--lg-bon)" : "var(--lg-mal)"]]} />}
    </div>
  );
}

/** Anneau de parts. */
export function Anneau({ parts, taille, epais = 16, children, nom }) {
  const delai = useContext(Arrivee); const total = parts.reduce((s, p) => s + p.valeur, 0); const r = (taille - epais) / 2; let debut = 0;
  return (
    <div className="lg-anneau" style={{ width: taille, height: taille, ...delaiCss(delai) }} role="img" aria-label={`${nom} : ${parts.map((p) => `${p.nom} ${total ? Math.round((p.valeur / total) * 100) : 0} %`).join(", ")}`}>
      <svg width={taille} height={taille} aria-hidden="true">
        <circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke="var(--lg-creux)" strokeWidth={epais} />
        <g transform={`rotate(-90 ${taille / 2} ${taille / 2})`}>
          {total > 0 && parts.map((p) => {
            const part = (p.valeur / total) * 100; const de = debut; debut += part;
            return <circle key={p.nom} className="lg-part" cx={taille / 2} cy={taille / 2} r={r} fill="none" pathLength="100" stroke={p.couleur} strokeWidth={epais} style={{ "--part": Math.max(0.3, part - (parts.length > 1 ? 0.8 : 0)), "--de": -de }} />;
          })}
        </g>
      </svg>
      <div>{children}</div>
    </div>
  );
}
/** Jauge circulaire (0 à 100 %) aux couleurs de la marque. */
export function Jauge({ pc, taille, children, nom }) {
  const id = useCle("lg-j"); const delai = useContext(Arrivee); const r = (taille - 14) / 2; const v = Math.min(100, pc);
  return (
    <div className="lg-anneau" style={{ width: taille, height: taille, ...delaiCss(delai) }} role="img" aria-label={nom}>
      <svg width={taille} height={taille} aria-hidden="true">
        <defs><linearGradient id={id} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--lg-a1)" /><stop offset="1" stopColor="var(--lg-a2)" /></linearGradient></defs>
        <circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke="var(--lg-creux)" strokeWidth="14" />
        {v > 0 && <circle className="lg-part" transform={`rotate(-90 ${taille / 2} ${taille / 2})`} cx={taille / 2} cy={taille / 2} r={r} fill="none" pathLength="100" stroke={`url(#${id})`} strokeWidth="14" strokeLinecap="round" style={{ "--part": v, "--de": 0 }} />}
      </svg>
      <div>{children}</div>
    </div>
  );
}

/** Colonnes simples ou empilées. `piles` : une liste de valeurs par colonne. */
export function Colonnes({ piles, noms, libelles, format = fmt.n, axe = fmt.axe, l, h, nu = false, couleurs = [A(0), A(1), A(2), A(3)], courant }) {
  const delai = useContext(Arrivee); const n = piles.length; const [i, setI] = useState(null);
  const G = nu ? 0 : 42; const bas = nu ? 0 : 24; const ph = h - bas - 6; const max = nu ? Math.max(1, ...piles.map((p) => p.reduce((s, v) => s + v, 0))) : haut(Math.max(...piles.map((p) => p.reduce((s, v) => s + v, 0))));
  const pas = (l - G) / n; const large = Math.min(nu ? pas * 0.74 : pas * 0.6, 34); const x = (k) => G + pas * (k + 0.5);
  const saut = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((l - G) / 52))));
  return (
    <div className="lg-graphe" style={{ width: l, height: h, ...delaiCss(delai) }} onPointerLeave={() => setI(null)} role="img" aria-label={piles.map((p, k) => `${libelles[k]} : ${p.map((v, j) => `${noms[j]} ${format(v)}`).join(", ")}`).join(" ; ")}>
      <svg width={l} height={h} overflow="visible" aria-hidden="true">
        {!nu && <Grille gauche={G} l={l} y0={6} ph={ph} max={max} axe={axe} />}
        {piles.map((p, k) => {
          let cumul = 0; const vide = !p.some(Boolean);
          return (
            <g key={k} opacity={i === null || i === k ? 1 : 0.5} style={{ transition: "opacity .2s" }}>
              <g className="lg-colonne" style={{ "--rang": k, transformOrigin: `0 ${6 + ph}px` }}>
                {vide && nu && <rect x={x(k) - large / 2} y={6 + ph - 4} width={large} height="4" rx="2" fill="var(--lg-creux)" />}
                {p.map((v, j) => { if (!v) return null; const hh = Math.max(2, (v / max) * ph - (p.length > 1 ? 1.5 : 0)); cumul += (v / max) * ph; return <rect key={j} x={x(k) - large / 2} y={6 + ph - cumul} width={large} height={hh} rx={Math.min(5, large / 3, hh / 2)} fill={couleurs[j]} opacity={nu && courant !== undefined && k !== courant ? 0.6 : 1} />; })}
              </g>
              {!nu && (n - 1 - k) % saut === 0 && <text className="lg-axe" x={x(k)} y={h - 4} textAnchor="middle">{libelles[k]}</text>}
              <rect x={x(k) - pas / 2} y="0" width={pas} height={h} fill="transparent" onPointerEnter={() => setI(k)} onPointerDown={() => setI(k)} />
            </g>
          );
        })}
      </svg>
      {i !== null && <Bulle l={l} x={x(i)} y={nu ? -58 : 0} titre={libelles[i]} lignes={piles[i].map((v, j) => [noms[j], format(v), couleurs[j]])} />}
    </div>
  );
}

/* ---- Le Sénégal en points : contour simplifié et chefs-lieux des 14 régions (longitude, latitude). */
const PAYS = [[-17.53, 14.75], [-17.15, 14.93], [-16.85, 15.35], [-16.52, 15.95], [-16.5, 16.07], [-16.3, 16.5], [-15.65, 16.6], [-15.1, 16.68], [-14.5, 16.63], [-14.0, 16.25], [-13.4, 16.05], [-13.05, 15.55], [-12.85, 15.2], [-12.25, 14.75], [-12.2, 14.3], [-12.0, 13.9], [-11.9, 13.4], [-11.4, 12.95], [-11.4, 12.4], [-12.1, 12.4], [-12.9, 12.5], [-13.7, 12.67], [-15.2, 12.68], [-15.7, 12.45], [-16.7, 12.35], [-16.8, 12.75], [-16.75, 13.06], [-15.8, 13.15], [-15.3, 13.35], [-14.6, 13.32], [-13.82, 13.4], [-14.3, 13.6], [-15.0, 13.8], [-15.5, 13.6], [-16.5, 13.6], [-16.6, 13.9], [-16.95, 14.35], [-17.15, 14.65]];
export const REGIONS = { dakar: [-17.33, 14.75], thies: [-16.93, 14.79], diourbel: [-16.23, 14.66], fatick: [-16.41, 14.34], kaolack: [-16.07, 14.15], kaffrine: [-15.55, 14.1], louga: [-15.9, 15.55], "saint-louis": [-15.7, 16.35], matam: [-13.45, 15.45], tambacounda: [-13.67, 13.9], kedougou: [-12.18, 12.75], kolda: [-14.95, 12.9], sedhiou: [-15.55, 12.78], ziguinchor: [-16.27, 12.58] };
const simple = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, "-");
export const placeDe = (nom) => REGIONS[simple(nom)] || null;
const dedans = (x, y) => PAYS.reduce((r, [xi, yi], i) => { const [xj, yj] = PAYS[(i || PAYS.length) - 1]; return (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi ? !r : r; }, false);

export function CarteSenegal({ regions, l, h }) {
  const delai = useContext(Arrivee); const [vue, setVue] = useState(null);
  const [O, E, S, N] = [-17.6, -11.3, 12.25, 16.75]; const k = Math.min((l - 20) / ((E - O) * 0.97), (h - 16) / (N - S)); const dx = (l - (E - O) * 0.97 * k) / 2; const dy = (h - (N - S) * k) / 2;
  const X = (lon) => dx + (lon - O) * 0.97 * k; const Y = (lat) => dy + (N - lat) * k;
  const lieux = useMemo(() => regions.map((r) => ({ ...r, place: placeDe(r.nom) })).filter((r) => r.place), [regions]); const max = Math.max(1, ...lieux.map((r) => r.ca));
  const points = useMemo(() => {
    const pas = 8 / k; const r = []; const couleurs = ["var(--lg-a4)", "var(--lg-a3)", "var(--lg-a1)"];
    for (let lat = S; lat <= N; lat += pas) for (let lon = O; lon <= E; lon += pas / 0.97) {
      if (!dedans(lon, lat)) continue;
      const force = Math.max(0, ...lieux.map((q) => { const p = 0.35 + 0.65 * Math.sqrt(q.ca / max); return p * Math.max(0, 1 - Math.hypot((q.place[0] - lon) * 0.97, q.place[1] - lat) / (0.32 + 0.62 * p)); }));
      r.push([lon, lat, force > 0.06 ? couleurs[force > 0.5 ? 0 : force > 0.27 ? 1 : 2] : null, force]);
    }
    return r;
  }, [lieux, max, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const choisie = lieux.find((r) => r.nom === vue);
  return (
    <div className="lg-graphe" style={{ width: l, height: h, ...delaiCss(delai) }} onPointerLeave={() => setVue(null)} role="img" aria-label={`Carte du Sénégal. ${lieux.map((r) => `${r.nom} ${fmt.f(r.ca)}`).join(", ") || "Aucune vente"}`}>
      <svg width={l} height={h} aria-hidden="true">
        <defs><radialGradient id="lg-halo"><stop offset="0" stopColor="var(--lg-a3)" stopOpacity="0.5" /><stop offset="1" stopColor="var(--lg-a3)" stopOpacity="0" /></radialGradient></defs>
        {lieux.map((r) => <circle key={r.nom} className="lg-halo" cx={X(r.place[0])} cy={Y(r.place[1])} r={18 + 34 * Math.sqrt(r.ca / max)} fill="url(#lg-halo)" />)}
        {points.map(([lon, lat, c, f], i) => <circle key={i} className={c ? "lg-grain" : undefined} style={c ? { fill: c, "--rang": Math.round((1 - f) * 12) } : { fill: "var(--lg-e3)", opacity: 0.45 }} cx={X(lon)} cy={Y(lat)} r="2.5" />)}
        {lieux.map((r) => <circle key={r.nom} cx={X(r.place[0])} cy={Y(r.place[1])} r="20" fill="transparent" onPointerEnter={() => setVue(r.nom)} onPointerDown={() => setVue(r.nom)} />)}
      </svg>
      {choisie && <Bulle l={l} x={X(choisie.place[0])} y={Y(choisie.place[1]) - 66} titre={choisie.nom} lignes={[["Ventes", fmt.f(choisie.ca), "var(--lg-a1)"], ["Commandes", fmt.n(choisie.nombre), "var(--lg-a3)"]]} />}
    </div>
  );
}

export function Cohortes({ lignes }) {
  return (
    <table className="lg-cohortes">
      <thead><tr><th scope="col"><span className="sr-only">Mois du premier achat</span></th>{lignes.map((_, k) => <th key={k} scope="col">{k ? `+${k} m` : "M0"}</th>)}</tr></thead>
      <tbody>{lignes.map((c) => (
        <tr key={c.nom}><th scope="row">{c.nom}</th>{lignes.map((_, k) => { const v = c.cases[k]; return <td key={k}>{v !== undefined && <span style={v === null ? undefined : { background: `color-mix(in srgb, var(--lg-a1) ${Math.round(14 + v * 0.86)}%, transparent)`, color: v > 60 ? "var(--lg-sur)" : undefined }} title={v === null ? "Aucun nouvel acheteur ce mois-là" : `${c.clients} client(s)`}>{v === null ? "–" : v}</span>}</td>; })}</tr>
      ))}</tbody>
    </table>
  );
}
