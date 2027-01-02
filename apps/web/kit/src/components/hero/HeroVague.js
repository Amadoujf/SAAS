import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "../../lib/routeur";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { image, lienWhatsApp, style, variables, visuels } from "../../data/vague";
import { echelle, liquide, onde } from "../../design/liquide";
import { useNiveau } from "../../design/niveaux";
import { useActif } from "../../design/moteur";
import { cn } from "../../lib/utils";
import Eclat from "./Eclat";
import "./vague.css";

const REPRISE_MS = 6000; // après un geste du client
const DUREES = { douce: 1700, normale: 1250, rapide: 900 };
const VUE = "(max-width: 820px) 360px, 1448px"; // téléphone : toujours la petite photo. Mêmes valeurs dans index.html

function Vue({ nom, ...props }) { // photo plein écran : le mot passe entre le ciel et la villa
  return <img src={image(nom)} srcSet={`${image(`${nom}-m`)} 1093w, ${image(nom)} 1448w`} sizes={VUE} alt="" draggable="false" {...props} />;
}

function Appel({ scene, apercu }) {
  const props = { className: "v-bouton v-focus", "data-testid": `hero-cta-${scene.id}` };
  if (scene.cible === "whatsapp") return <a {...props} href={lienWhatsApp(scene.message)} target="_blank" rel="noopener noreferrer">{scene.bouton}<span className="sr-only"> (WhatsApp)</span></a>;
  return <Link {...props} to={scene.lien} onClick={apercu ? (e) => e.preventDefault() : undefined}>{scene.bouton}</Link>;
}

function Scene({ scene, chargee, premiere, apercu }) {
  const v = useMemo(() => visuels(scene), [scene]);
  return (
    <div className={cn("v-scene", v.vue && "v-scene--vue")} style={variables(scene.style)} role="group" aria-label={scene.titre} data-id={scene.id}>
      {v.vue && chargee && <Vue nom="ciel" className="v-ciel" fetchpriority={premiere ? "high" : undefined} />}
      <p className="v-mot" aria-hidden="true"><span>{scene.mot}</span></p>
      {chargee && (v.vue ? <Vue nom="villa" className="v-villa" /> : <Eclat visuels={v} className="v-plateau" eager />)}
      {chargee && !v.vue && v.bits.map((b, i) => (
        <span key={i} className="v-bit" data-z={b.flou ? 34 : 16} style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.l}vmin`, "--delai": `${i * -1.3}s` }} aria-hidden="true">
          <img src={b.src} alt="" draggable="false" decoding="async" className={b.photo ? "v-photo" : undefined} style={{ transform: `rotate(${b.photo ? b.tour / 3 : b.tour}deg)`, filter: b.flou ? `blur(${b.flou}px)` : undefined }} />
        </span>
      ))}
      <div className="v-dire v-gauche"><h2><Link to={scene.lien} className="v-focus" onClick={apercu ? (e) => e.preventDefault() : undefined}>{scene.titre}</Link></h2><p>{scene.description}</p></div>
      <div className="v-dire v-droite">{scene.note && <p>{scene.note}</p>}<Appel scene={scene} apercu={apercu} /></div>
    </div>
  );
}

/** Ouverture de l'accueil : une vague de liquide fait passer d'un univers à l'autre. `donnees` vient de /api/hero (ou de l'aperçu de l'admin). */
export default function HeroVague({ donnees, apercu = false, voir }) {
  const { scenes, duree, automatique, animations } = donnees;
  const [n, setN] = useState(0);
  const [posee, setPosee] = useState(0); // scène arrêtée : les voisines ne se chargent jamais pendant une vague
  const [tour, setTour] = useState(0);
  const [pret, setPret] = useState(false);
  const [visitees, setVisitees] = useState([]);
  const [pause, setPause] = useState(false);
  const [geste, setGeste] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [couvert, setCouvert] = useState(false);
  const { niveau, mouvementReduit } = useNiveau();
  const racine = useRef(null);
  const toile = useRef(null);
  const actif = useActif(racine);
  const montrees = useRef({ i: 0, occupe: false, suite: null, vague: undefined, vivant: true });
  const minuterie = useRef(0);
  const plusieurs = scenes.length > 1;
  const defile = plusieurs && automatique && !mouvementReduit;
  const tourne = defile && pret && actif && !pause && !geste && !survol && !couvert;
  const cle = scenes.map((x) => x.id).join();

  const scene = (i) => racine.current?.querySelectorAll(":scope > .v-scenes > .v-scene")[i];
  const poser = useCallback((i) => {
    racine.current.querySelectorAll(":scope > .v-scenes > .v-scene").forEach((s, j) => { s.toggleAttribute("data-montree", j === i); s.removeAttribute("data-entre"); s.inert = j !== i; s.style.clipPath = ""; });
    montrees.current.i = i;
    setN(i);
    setPosee(i);
  }, []);
  // Nouvelle liste de scènes : on garde celle qui est à l'écran si elle existe encore.
  const affichee = useRef(null);
  useLayoutEffect(() => {
    const i = scenes.findIndex((x) => x.id === affichee.current);
    poser(i < 0 ? 0 : i);
  }, [cle, poser]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { affichee.current = scenes[n]?.id; }, [n, scenes]);

  // Le grand mot occupe toute la largeur, sans dépasser la moitié de la hauteur.
  useLayoutEffect(() => {
    const el = racine.current;
    let taille = [];
    const ajuster = (force) => {
      const [L, H] = [el.clientWidth, el.clientHeight];
      if (L === taille[0] && H === taille[1] && !force) return;
      taille = [L, H];
      // Tout écrire, tout lire, tout écrire : une seule mise en page pour toutes les scènes.
      const mots = [...el.querySelectorAll(".v-mot span")];
      mots.forEach((m) => { m.style.fontSize = "100px"; });
      const mesures = mots.map((m) => [m.offsetWidth, m.parentElement.clientWidth]);
      mots.forEach((m, i) => { const [l, place] = mesures[i]; if (l) m.style.fontSize = `${Math.min((90 * place) / l, H * (L < 820 ? 0.3 : 0.5))}px`; });
    };
    ajuster(true);
    document.fonts?.load?.('900 100px "Archivo"', "ÉA").then(() => ajuster(true)).catch(() => {});
    if (typeof ResizeObserver === "undefined") return undefined;
    const o = new ResizeObserver(() => ajuster());
    o.observe(el);
    return () => o.disconnect();
  }, [scenes]);

  useEffect(() => {
    let t;
    const attendre = () => { t = setTimeout(() => setPret(true), apercu ? 0 : 900); };
    if (document.readyState === "complete") attendre(); else window.addEventListener("load", attendre, { once: true });
    return () => { clearTimeout(t); window.removeEventListener("load", attendre); };
  }, [apercu]);
  useEffect(() => {
    const m = montrees.current;
    m.vivant = true;
    return () => { m.vivant = false; m.vague?.detruire(); m.vague = undefined; m.occupe = false; clearTimeout(minuterie.current); };
  }, []);

  const aller = useCallback(async (cible, sens) => {
    const m = montrees.current;
    const i = ((cible % scenes.length) + scenes.length) % scenes.length;
    if (i === m.i && !m.occupe) return;
    if (m.occupe) { m.suite = [i, sens]; return; }
    m.occupe = true;
    setVisitees((v) => (v.includes(scenes[i].id) ? v : [...v, scenes[i].id]));
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    const [avant, apres] = [scene(m.i), scene(i)];
    if (apres) await Promise.race([Promise.all([...apres.querySelectorAll("img")].map((x) => x.decode?.().catch(() => {}))), new Promise((r) => setTimeout(r, 900))]);
    if (!m.vivant || !apres || !apres.isConnected) { m.occupe = false; return; }
    const finir = () => {
      if (!m.vivant) return;
      m.vague?.effacer();
      m.occupe = false;
      poser(i);
      setTour((x) => x + 1);
      if (m.suite) { const s = m.suite; m.suite = null; aller(...s); }
    };
    if (m.vague === undefined && !mouvementReduit) m.vague = liquide(toile.current, niveau === "leger");
    if (mouvementReduit || !m.vague) { finir(); return; }

    const [w, h, k] = [racine.current.clientWidth, racine.current.clientHeight, echelle()];
    const T = DUREES[animations.vague] || DUREES.normale;
    const [de, a] = [w + h * 0.12 + 260 * k, -(h * 0.12 + 330 * k)];
    const c = style(scenes[i].style);
    toile.current.style.transform = sens < 0 ? "scaleX(-1)" : "";
    // Premier dessin de la scène, presque entièrement cachée, avant que quoi que ce soit ne bouge.
    apres.style.clipPath = "inset(0 0 0 calc(100% - 1px))";
    apres.setAttribute("data-entre", "");
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))));
    if (!m.vivant || !apres.isConnected) { m.occupe = false; return; }
    const debut = performance.now();
    avant?.querySelector(".v-plateau")?.animate([{}, { transform: `translate(-50%, -50%) translateX(${-sens * 22}vw) rotate(${-sens * 9}deg)` }], { duration: T, easing: "ease-in" });
    apres.querySelector(".v-plateau")?.animate([{ transform: `translate(-50%, -50%) translateX(${sens * 38}vw) rotate(${sens * 13}deg) scale(.86)` }, { transform: "translate(-50%, -50%)" }], { duration: T + 450, easing: "cubic-bezier(.16, 1.15, .35, 1)" });
    apres.querySelector(".v-mot").animate([{ transform: `translateX(${sens * 16}vw)` }, { transform: "none" }], { duration: T + 250, easing: "cubic-bezier(.2, .9, .3, 1)" });
    let moitie = false;
    const image_ = (maintenant) => {
      if (!m.vivant) return;
      const x = Math.min(1, Math.max(0, (maintenant - debut) / T));
      const e = x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
      const front = de + (a - de) * e;
      const t = (maintenant / 1000) % 600;
      if (!moitie && x > 0.5) { moitie = true; setN(i); }
      const points = [];
      for (let j = 0; j <= 28; j += 1) { const y = (h * j) / 28; let X = front - (y - h * 0.5) * 0.24 - onde(y, t, k) + 62 * k; if (sens < 0) X = w - X; points.push(`${X.toFixed(1)}px ${y.toFixed(1)}px`); }
      const s = sens < 0 ? -9 : w + 9;
      apres.style.clipPath = `polygon(${points.join(",")},${s}px ${h}px,${s}px 0px)`;
      m.vague.dessiner(front, t, k, 0, c.liquide, c.reflet);
      if (x < 1) requestAnimationFrame(image_); else finir();
    };
    image_(debut);
  }, [scenes, niveau, mouvementReduit, animations.vague, poser]);

  // La vague est préparée dès que la page est calme : la première transition ne saccade pas.
  useEffect(() => {
    const m = montrees.current;
    if (!pret || mouvementReduit || !plusieurs || m.vague !== undefined) return;
    m.vague = liquide(toile.current, niveau === "leger");
    m.vague?.dessiner(-1e4, 0, 1, 0, "#000000", "#000000");
    m.vague?.effacer();
  }, [pret, mouvementReduit, plusieurs, niveau]);

  // Ombres et flous de la scène suivante : la carte graphique les prépare pendant que l'écran est immobile.
  useEffect(() => {
    if (!pret || !plusieurs || mouvementReduit || niveau === "leger") return undefined;
    const suivante = scene((posee + 1) % scenes.length);
    let fin;
    const t = setTimeout(async () => {
      await Promise.all([...suivante.querySelectorAll("img")].map((x) => x.decode?.().catch(() => {})));
      if (montrees.current.occupe || !suivante.isConnected) return;
      suivante.setAttribute("data-chauffe", "");
      fin = setTimeout(() => suivante.removeAttribute("data-chauffe"), 250);
    }, 300);
    return () => { clearTimeout(t); clearTimeout(fin); suivante?.removeAttribute("data-chauffe"); };
  }, [pret, posee, plusieurs, mouvementReduit, niveau, scenes]);

  const interagir = useCallback(() => {
    setGeste(true);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => setGeste(false), REPRISE_MS);
  }, []);
  const demander = useCallback((cible, sens) => { interagir(); aller(cible, sens); }, [aller, interagir]);

  useEffect(() => { // admin : l'aperçu suit la scène en cours de réglage
    const i = voir ? scenes.findIndex((x) => x.id === voir) : -1;
    if (i >= 0) aller(i, i > montrees.current.i ? 1 : -1);
  }, [voir, cle]); // eslint-disable-line react-hooks/exhaustive-deps

  // En-tête transparent sur les scènes, plein dès que la section suivante arrive dessous.
  const encre = style(scenes[n]?.style).encre;
  useLayoutEffect(() => {
    if (apercu) return undefined;
    const html = document.documentElement;
    let trame = 0;
    html.setAttribute("data-accueil", "");
    const suite = racine.current.nextElementSibling;
    const voir_ = () => {
      trame = 0;
      const haut = suite ? suite.getBoundingClientRect().top : racine.current.getBoundingClientRect().bottom;
      html.toggleAttribute("data-entete-vague", haut > 150); // avant que la vague n'atteigne le menu
      document.body.toggleAttribute("data-hero", haut > window.innerHeight * 0.7);
      setCouvert(haut < window.innerHeight * 0.55);
    };
    const defiler = () => { trame ||= requestAnimationFrame(voir_); };
    voir_();
    window.addEventListener("scroll", defiler, { passive: true });
    window.addEventListener("resize", defiler);
    return () => { cancelAnimationFrame(trame); window.removeEventListener("scroll", defiler); window.removeEventListener("resize", defiler); html.removeAttribute("data-entete-vague"); html.removeAttribute("data-accueil"); document.body.removeAttribute("data-hero"); html.style.removeProperty("--v-nav"); };
  }, [apercu]);
  useLayoutEffect(() => { if (!apercu) document.documentElement.style.setProperty("--v-nav", encre); }, [encre, apercu]);

  // Glisser au doigt ou à la souris, défilement horizontal du pavé tactile, flèches du clavier.
  const prise = useRef(null);
  const prendre = (e) => { if (!e.button && !e.target.closest("a, button")) prise.current = [e.clientX, e.clientY]; };
  useEffect(() => {
    const el = racine.current;
    if (!plusieurs) return undefined;
    const lacher = (e) => {
      const p = prise.current;
      prise.current = null;
      if (!p || e.type !== "pointerup") return;
      const [dx, dy] = [e.clientX - p[0], e.clientY - p[1]];
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) demander(montrees.current.i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    };
    let dernier = 0;
    const roue = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return;
      e.preventDefault();
      if (e.timeStamp - dernier > 900) { dernier = e.timeStamp; const s = Math.sign(e.deltaX); demander(montrees.current.i + s, s); }
    };
    const touche = (e) => {
      const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (s && el.contains(document.activeElement)) { e.preventDefault(); demander(montrees.current.i + s, s); }
    };
    window.addEventListener("pointerup", lacher); window.addEventListener("pointercancel", lacher); window.addEventListener("keydown", touche);
    el.addEventListener("wheel", roue, { passive: false });
    return () => { window.removeEventListener("pointerup", lacher); window.removeEventListener("pointercancel", lacher); window.removeEventListener("keydown", touche); el.removeEventListener("wheel", roue); };
  }, [demander, plusieurs]);

  // Parallaxe à la souris : le mot, le produit et les objets proches ne bougent pas à la même vitesse.
  const bouger = (e) => {
    if (e.pointerType !== "mouse" || mouvementReduit || montrees.current.occupe || !animations.flottement) return;
    const r = racine.current.getBoundingClientRect();
    const [x, y] = [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5];
    const s = scene(montrees.current.i);
    const plateau = s.querySelector(".v-plateau");
    if (plateau) plateau.style.transform = `translate(calc(-50% + ${x * -18}px), calc(-50% + ${y * -12}px))`;
    s.querySelector(".v-mot").style.transform = `translate(${x * 14}px, ${y * 8}px)`;
    s.querySelectorAll(".v-bit").forEach((b) => { b.style.transform = `translate(${x * -b.dataset.z * 2}px, ${y * -b.dataset.z}px)`; });
  };

  const voisines = pret ? [scenes[(posee + 1) % scenes.length]?.id, scenes[(posee - 1 + scenes.length) % scenes.length]?.id] : [];
  return (
    <section ref={racine} className="v-hero" data-apercu={apercu ? "" : undefined} data-flotte={animations.flottement && pret ? "" : undefined} data-scene={scenes[n]?.id} data-testid="hero"
      aria-roledescription="carrousel" aria-label="Nos univers" onPointerDown={prendre} onPointerMove={bouger} onDragStart={(e) => e.preventDefault()} style={{ "--duree": `${duree}s`, "--encre-nav": encre }}>
      <div className="v-scenes" aria-live={tourne ? "off" : "polite"}>
        {scenes.map((x, i) => <Scene key={x.id} scene={x} premiere={i === 0} apercu={apercu} chargee={i === n || i === posee || visitees.includes(x.id) || voisines.includes(x.id)} />)}
      </div>
      <canvas ref={toile} className="v-toile" aria-hidden="true" />
      {plusieurs && (
        <div className="v-points" onPointerEnter={(e) => e.pointerType === "mouse" && setSurvol(true)} onPointerLeave={() => setSurvol(false)} onFocus={(e) => e.target.matches(":focus-visible") && setSurvol(true)} onBlur={() => setSurvol(false)}>
          <button type="button" className="v-focus" onClick={() => demander(montrees.current.i - 1, -1)} aria-label="Univers précédent" data-testid="hero-precedent"><ChevronLeft aria-hidden="true" /></button>
          {scenes.map((x, i) => (
            <button key={x.id} type="button" className="v-focus v-point" aria-label={x.titre} aria-current={i === n ? "true" : undefined} onClick={() => demander(i, i > montrees.current.i ? 1 : -1)} data-testid={`hero-univers-${x.id}`}>
              <i>{i === n && defile && <b key={`${n}-${tour}`} style={{ animationPlayState: tourne ? "running" : "paused" }} onAnimationEnd={() => aller(montrees.current.i + 1, 1)} data-testid="hero-jauge" />}</i>
            </button>
          ))}
          <button type="button" className="v-focus" onClick={() => demander(montrees.current.i + 1, 1)} aria-label="Univers suivant" data-testid="hero-suivant"><ChevronRight aria-hidden="true" /></button>
          {defile && <button type="button" className="v-focus v-pause" onClick={() => setPause(!pause)} aria-label={pause ? "Reprendre le défilement" : "Mettre le défilement en pause"} data-testid="hero-pause">{pause ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}</button>}
        </div>
      )}
    </section>
  );
}
