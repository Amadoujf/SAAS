import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "../lib/routeur";
import axios from "axios";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { carte, ecart, SECOURS } from "../data/cartesUnivers";
import { image, variables } from "../data/vague";
import Bord from "./hero/Bord";
import Eclat from "./hero/Eclat";
import { Apparition, Plan, Relief, useActif } from "../design/moteur";
import { useNiveau } from "../design/niveaux";
import { cn } from "../lib/utils";
import "./hero/vague.css";
import "./univers.css";

const API = process.env.REACT_APP_BACKEND_URL || "";
const DUREE_S = 4;
const REPRISE_MS = 4000;
const large = (q) => window.matchMedia(q).matches;
const visibles = () => (large("(min-width: 1100px)") ? [-1, 0, 1] : large("(min-width: 700px)") ? [0, 1] : [0]);

function useVisibles() {
  const [v, setV] = useState(visibles);
  useEffect(() => {
    const maj = () => setV((a) => { const b = visibles(); return a.length === b.length ? a : b; });
    window.addEventListener("resize", maj);
    return () => window.removeEventListener("resize", maj);
  }, []);
  return v;
}

function Carte({ u, d, vue, ouverte, centre, proche, onOuvrir }) {
  const ref = useRef(null);
  const Icone = u.icone;
  const eclairer = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    ref.current.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(2));
    ref.current.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(2));
  };
  return (
    <li ref={ref} className="y-anneau-place" style={{ "--d": d, "--a": Math.abs(d) }} data-vue={vue ? "oui" : "non"} data-centre={centre ? "" : undefined} data-droite={d === 1 ? "" : undefined} data-ouverte={ouverte ? "" : undefined} aria-hidden={vue ? undefined : true} onPointerMove={eclairer}>
      <Relief angle={6} className="h-full">
        {(pointeur) => (
          <Link to={u.lien} className="y-uni" data-vue={u.visuels.vue ? "" : undefined} style={variables(u.style)} tabIndex={vue ? undefined : -1} onClick={(e) => onOuvrir(e, u, ref.current)} draggable="false" data-testid={`category-${u.id}`}>
            <span className="y-uni-mot" aria-hidden="true">{u.mot}</span>
            <Plan hauteur={2} pointeur={pointeur} className="y-uni-photo">
              {u.visuels.vue ? <img className="y-uni-vue" src={image("ciel-m")} alt="" width="1093" height="820" loading={proche ? "eager" : "lazy"} decoding="async" draggable="false" /> : <Eclat visuels={u.visuels} eager={proche} />}
            </Plan>
            <span className="y-uni-reflet" aria-hidden="true" />
            <span className="y-uni-texte">
              <span className="y-uni-icone"><Icone strokeWidth={1.75} aria-hidden="true" /></span>
              <h3 className="titre-3">{u.nom}</h3>
              <span className="y-uni-suite"><span>{u.texte}</span><span className="y-uni-bouton">Découvrir<ArrowRight aria-hidden="true" /></span></span>
            </span>
          </Link>
        )}
      </Relief>
    </li>
  );
}

/** « Explorez nos univers » : les catégories du serveur, en anneau. Une nouvelle catégorie y entre seule. */
export default function CarrouselUnivers() {
  const [liste, setListe] = useState(SECOURS);
  const [{ n, tour }, setVue] = useState({ n: 0, tour: 0 });
  const [pause, setPause] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [geste, setGeste] = useState(false);
  const { niveau, mouvementReduit } = useNiveau();
  const montrees = useVisibles();
  const naviguer = useNavigate();
  const racine = useRef(null);
  const anneau = useRef(null);
  const prise = useRef(null);
  const glisse = useRef(false);
  const minuterie = useRef(0);
  const actif = useActif(racine);
  const [calme, setCalme] = useState(false); // les images attendent que le haut de page soit chargé
  useEffect(() => { const t = setTimeout(() => setCalme(true), 1500); return () => clearTimeout(t); }, []);
  const cartes = useMemo(() => liste.map(carte), [liste]);
  const total = cartes.length;
  const defile = total > montrees.length && !mouvementReduit;
  const tourne = defile && actif && !pause && !survol && !geste;

  useEffect(() => {
    const arret = new AbortController();
    axios.get(`${API}/api/univers`, { signal: arret.signal }).then(({ data }) => {
      if (Array.isArray(data) && data.length) setListe(data);
    }).catch(() => { /* les six univers connus restent affichés */ });
    return () => { arret.abort(); clearTimeout(minuterie.current); };
  }, []);

  const aller = useCallback((pas) => setVue((v) => ({ n: v.n + pas, tour: v.tour + 1 })), []);
  const centre = ((n % total) + total) % total;

  const prendre = (e) => {
    if (e.button) return;
    prise.current = { x: e.clientX, y: e.clientY };
    glisse.current = false;
  };
  useEffect(() => {
    const el = anneau.current;
    const bouger = (e) => {
      if (!prise.current) return;
      const dx = e.clientX - prise.current.x;
      if (Math.abs(dx) < 8) return;
      if (!glisse.current) { glisse.current = true; setGeste(true); el.dataset.saisi = ""; }
      el.style.setProperty("--glisse", `${dx * 0.55}px`);
    };
    const lacher = (e) => {
      if (!prise.current) return;
      const dx = e.clientX - prise.current.x;
      prise.current = null;
      delete el.dataset.saisi;
      el.style.removeProperty("--glisse");
      if (!glisse.current) return;
      if (e.type === "pointerup" && Math.abs(dx) > 45) aller(dx < 0 ? 1 : -1);
      clearTimeout(minuterie.current);
      minuterie.current = setTimeout(() => setGeste(false), REPRISE_MS);
    };
    window.addEventListener("pointermove", bouger, { passive: true });
    window.addEventListener("pointerup", lacher);
    window.addEventListener("pointercancel", lacher);
    return () => { window.removeEventListener("pointermove", bouger); window.removeEventListener("pointerup", lacher); window.removeEventListener("pointercancel", lacher); };
  }, [aller]);

  // La photo de la carte se transforme en photo d'en-tête. Navigateur ancien ou mode Léger : lien ordinaire.
  const ouvrir = (e, u, place) => {
    if (glisse.current) { e.preventDefault(); glisse.current = false; return; }
    if (e.metaKey || e.ctrlKey || e.shiftKey || niveau === "leger" || !document.startViewTransition) return;
    e.preventDefault();
    const photo = place.querySelector(".y-uni-photo");
    if (photo) photo.style.viewTransitionName = "photo-univers";
    document.startViewTransition(async () => {
      flushSync(() => naviguer(u.lien));
      const limite = Date.now() + 700; // la page peut encore se charger : on n'attend jamais davantage
      while (place.isConnected && Date.now() < limite) await new Promise((r) => setTimeout(r, 30));
    }).finished.catch(() => {}).finally(() => { if (photo) photo.style.viewTransitionName = ""; });
  };

  return (
    <div className="v-suite v-univers">
    <Bord couleur="#1f62b5" reflet="#a9dcff" />
    <section ref={racine} className="y-page relative !min-h-0 overflow-hidden pb-12 pt-12 lg:pb-10 lg:pt-14" aria-roledescription="carrousel" aria-labelledby="titre-univers" data-testid="univers" style={{ "--duree": `${DUREE_S}s` }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setSurvol(true)} onPointerLeave={() => setSurvol(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setSurvol(true)} onBlur={() => setSurvol(false)}>
      <div className="y-largeur">
        <Apparition className="mb-6 text-center lg:mb-8">
          <h2 id="titre-univers" className="v-grand">Explorez nos univers</h2>
          <p className="corps mt-2 text-texte-doux">Tout ce dont vous avez besoin, au même endroit.</p>
        </Apparition>
        <Apparition rang={1} className="y-releve">
          <div ref={anneau} className="y-anneau" onPointerDown={prendre} onDragStart={(e) => e.preventDefault()}>
            <ul className="y-anneau-piste" aria-live={tourne ? "off" : "polite"}>
              {cartes.map((u, i) => {
                const d = ecart(i, n, total);
                const vue = montrees.includes(d);
                return <Carte key={u.id} u={u} d={d} vue={vue} centre={d === 0 && montrees.length !== 2} proche={calme && actif && Math.abs(d) <= 2} ouverte={vue && (d === 0 || montrees.length === 2)} onOuvrir={ouvrir} />;
              })}
            </ul>
          </div>
        </Apparition>
        {total > montrees.length && (
          <div className="y-anneau-commandes">
            <button type="button" className="y-anneau-rond y-focus" onClick={() => aller(-1)} aria-label="Univers précédent" data-testid="univers-precedent"><ChevronLeft aria-hidden="true" /></button>
            <div className="y-anneau-points">
              {cartes.map((u, i) => (
                <button key={u.id} type="button" className="y-anneau-point y-focus" aria-label={u.nom} aria-current={i === centre ? "true" : undefined} onClick={() => aller(ecart(i, n, total))}>
                  <span>{i === centre && <i key={tour} className={cn(defile && "court")} style={{ animationPlayState: tourne ? "running" : "paused" }} onAnimationEnd={() => aller(1)} />}</span>
                </button>
              ))}
            </div>
            {defile && <button type="button" className="y-anneau-rond y-focus" onClick={() => setPause(!pause)} aria-label={pause ? "Reprendre le défilement des univers" : "Mettre en pause le défilement des univers"} data-testid="univers-pause">{pause ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}</button>}
            <button type="button" className="y-anneau-rond y-focus" onClick={() => aller(1)} aria-label="Univers suivant" data-testid="univers-suivant"><ChevronRight aria-hidden="true" /></button>
          </div>
        )}
      </div>
    </section>
    </div>
  );
}
