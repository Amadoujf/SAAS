import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "../../../lib/routeur";
import { animate } from "framer-motion";
import axios from "axios";
import { AlertCircle, Bell, CalendarDays, ChevronDown, Clock, FileText, Image as Photo, LayoutDashboard, LogOut, Menu, MessageSquare, Moon, Package, Plus, Search, ShoppingCart, SlidersHorizontal, Sun, Trash2, Users, Wallet, Wrench, X, Zap } from "lucide-react";
import { useTheme } from "../../../design/theme";
import { useNiveau } from "../../../design/niveaux";
import { FONDS, degrade, garderFond, lireFond } from "./fonds";
import { Arrivee, Taille, calme } from "./outils";
import { plan } from "./plans";
import { VUES } from "./vues";
import "./verre.css";

const API = process.env.REACT_APP_BACKEND_URL;
/** false : simple effet CSS, sans les shaders repris d'un dépôt sans licence (voir LISEZMOI.md). */
const VERRE_LIQUIDE = true;
const NB = 9;
const APERCUS = [
  { id: "accueil", label: "Accueil", icon: LayoutDashboard, href: "/admin", titre: "", sous: "" },
  { id: "clients", label: "Clientèle", icon: Users, href: "/admin/apercu-clients", titre: "Clientèle", sous: "Qui achète chez vous, et où" },
  { id: "finances", label: "Finances", icon: Wallet, href: "/admin/apercu-finances", titre: "Finances", sous: "Ventes, paiements et rayons" },
  { id: "produits", label: "Ventes produits", icon: Package, href: "/admin/apercu-produits", titre: "Ventes produits", sous: "Meilleures ventes, stock et avis" },
];
const vueDe = (page) => ({ admin: "accueil", dashboard: "accueil", "": "accueil", "apercu-clients": "clients", "apercu-finances": "finances", "apercu-produits": "produits" }[page] || null);
/** Où se tient la lumière selon la page : elle tourne quand on change de page. */
const LUMIERE = { accueil: 1, clients: 0.86, finances: 0.7, produits: 0.56, feuille: 0.92 };
const MOVE = { sortie: 0.16, voyage: 0.72, decalage: 0.016 };
const arrivee = (i) => 0.05 + MOVE.voyage * 0.5 + i * MOVE.decalage;
const EXPO = [0.16, 1, 0.3, 1];
const JOURS = [[7, "7 jours"], [30, "30 jours"], [90, "90 jours"], [365, "12 mois"]];
const ICONE_ALERTE = { commandes: ShoppingCart, rdv: Clock, messages: MessageSquare, rupture: AlertCircle, stock: Package };

/** Menu qui s'ouvre sous un bouton ; se ferme au clic dehors et avec Échap. */
function Volet({ bouton, classe = "lg-rond", nom, children, large }) {
  const [ouvert, setOuvert] = useState(false); const cadre = useRef(null);
  useEffect(() => {
    if (!ouvert) return undefined;
    const dehors = (e) => !cadre.current?.contains(e.target) && setOuvert(false);
    const touche = (e) => { if (e.key === "Escape") { setOuvert(false); cadre.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", dehors); document.addEventListener("keydown", touche);
    return () => { document.removeEventListener("pointerdown", dehors); document.removeEventListener("keydown", touche); };
  }, [ouvert]);
  return (
    <div ref={cadre} className="lg-volet">
      <button type="button" className={classe} aria-label={nom} title={nom} aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>{bouton}</button>
      {ouvert && <div className={`lg-flottant ${large ? "est-large" : ""}`} onClick={(e) => e.target.closest("[data-ferme]") && setOuvert(false)}>{children}</div>}
    </div>
  );
}

function Cote({ page, groupes, badges, user, sortir, ouvert, fermer, depoli, refCote, reveiller }) {
  const [texte, setTexte] = useState(""); const menu = useRef(null); const blob = useRef(null); const champ = useRef(null); const etat = useRef({ y: null, h: 38, anims: [] }); const navigate = useNavigate();
  const cherche = texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const vus = groupes.map((g) => ({ ...g, liens: g.liens.filter((l) => !cherche || l.label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(cherche)) })).filter((g) => g.liens.length);
  useEffect(() => {
    const f = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); champ.current?.focus(); champ.current?.select(); } };
    window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f);
  }, []);
  // la goutte s'étire jusqu'au nouveau choix, puis lâche l'ancien
  useLayoutEffect(() => {
    const m = menu.current; const el = m?.querySelector('[aria-current="page"]'); const s = etat.current; const poser = (y, h) => { s.y = y; s.h = h; if (blob.current) { blob.current.style.top = `${y}px`; blob.current.style.height = `${h}px`; } reveiller(120); };
    s.anims.forEach((a) => a.stop()); s.anims = [];
    if (blob.current) blob.current.style.display = el ? "" : "none";
    if (!el) return;
    const [y, h] = [el.offsetTop, el.offsetHeight]; const [y0, h0] = [s.y, s.h];
    if (y < m.scrollTop || y + h > m.scrollTop + m.clientHeight) m.scrollTop = y - m.clientHeight / 2;
    if (y0 === null || y0 === y || calme()) { poser(y, h); return; }
    const haut = Math.min(y0, y); const bas = Math.max(y0 + h0, y + h);
    s.anims.push(animate(0, 1, { duration: 0.17, ease: "easeIn", onUpdate: (t) => poser(y0 + (haut - y0) * t, h0 + (bas - haut - h0) * t), onComplete: () => s.anims.push(animate(0, 1, { type: "spring", stiffness: 260, damping: 19, onUpdate: (t) => poser(haut + (y - haut) * t, bas - haut + (h - bas + haut) * t) })) }));
  }, [page, cherche, reveiller]);
  return (
    <aside ref={refCote} id="lg-menu" className={`lg-cote ${depoli ? "est-depoli" : ""} ${ouvert ? "est-ouvert" : ""}`} aria-label="Menu d'administration">
      <div className="lg-marque"><Link to="/" title="Voir le site"><img src="/assets/logo.svg" alt="Ma Marque, voir le site" height="34" /></Link><span className="lg-badge">Admin</span><button type="button" className="lg-fermer" aria-label="Fermer le menu" onClick={fermer}><X size={20} /></button></div>
      <label className="lg-recherche"><Search size={15} aria-hidden="true" /><input ref={champ} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Rechercher" aria-label="Rechercher une page de l'administration" onKeyDown={(e) => { if (e.key === "Enter" && vus[0]) { navigate(vus[0].liens[0].href); setTexte(""); fermer(); } if (e.key === "Escape") setTexte(""); }} /><kbd>Ctrl K</kbd></label>
      <nav ref={menu} className="lg-menu" onScroll={() => reveiller(200)}>
        <span ref={blob} className="lg-blob" />
        {vus.map((g) => (
          <div key={g.nom}><p className="lg-groupe">{g.nom}</p>
            {g.liens.map((l) => <Link key={l.id} to={l.href} className="lg-lien-menu" aria-current={l.actif ? "page" : undefined} onClick={() => { setTexte(""); fermer(); }}><l.icon size={18} aria-hidden="true" /><span>{l.label}</span>{badges[l.id] > 0 && <i>{badges[l.id] > 99 ? "99+" : badges[l.id]}</i>}</Link>)}
          </div>
        ))}
        {!vus.length && <p className="lg-vide">Aucune page à ce nom.</p>}
      </nav>
      <div className="lg-moi"><span aria-hidden="true">{(user?.name || "A")[0].toUpperCase()}</span><div><b className="truncate">{user?.name || "Admin"}</b><small className="truncate">{user?.email}</small></div><button type="button" onClick={sortir} aria-label="Déconnexion" title="Déconnexion"><LogOut size={18} /></button></div>
    </aside>
  );
}

function useMesure(ref) {
  const [t, setT] = useState(() => ({ L: window.innerWidth, H: window.innerHeight }));
  useLayoutEffect(() => {
    const lire = () => ref.current && setT((v) => { const n = { L: ref.current.clientWidth, H: ref.current.clientHeight }; return n.L === v.L && n.H === v.H ? v : n; });
    lire(); const o = new ResizeObserver(lire); o.observe(ref.current); return () => o.disconnect();
  }, [ref]);
  return t;
}

/** L'administration en verre liquide : menu, entête, quatre vues chiffrées, et toutes les pages existantes posées sur la même vitre. */
export default function CoqueVerre({ page, menu, user, token, sortir, actions, children }) {
  const vue = vueDe(page); const forme = vue || "feuille";
  const racine = useRef(null); const feuille = useRef(null); const mur = useRef(null); const cote = useRef(null); const haut = useRef(null); const titre = useRef(null); const vitres = useRef([]); const section = useRef(null);
  const verre = useRef(null); const lum = useRef(LUMIERE[forme]); const [simple, setSimple] = useState(false);
  const { sombre, basculer } = useTheme(); const niveau = useNiveau();
  const [fond, setFond] = useState(lireFond); const [jours, setJours] = useState(30); const [menuOuvert, setMenuOuvert] = useState(false);
  const [data, setData] = useState(null); const [erreur, setErreur] = useState(false); const [essai, setEssai] = useState(0);
  const { L: LR, H: HR } = useMesure(racine);

  // ---- les chiffres
  useEffect(() => {
    if (!token) return undefined;
    const c = new AbortController();
    const lire = () => axios.get(`${API}/api/admin/tableau?jours=${jours}`, { headers: { Authorization: `Bearer ${token}` }, signal: c.signal }).then((r) => { setData(r.data); setErreur(false); }).catch((e) => { if (!axios.isCancel(e)) setErreur(true); });
    lire();
    const t = setInterval(() => document.visibilityState === "visible" && lire(), 60000); // les ventes arrivent sans recharger la page
    return () => { c.abort(); clearInterval(t); };
  }, [token, jours, essai, vue]);

  // ---- où va chaque vitre
  const large = LR >= 1024; const depoli = !large || HR < 720;
  const marge = large ? Math.max(16, (LR - 1760) / 2) : LR < 640 ? 10 : 16; const gauche = large ? marge + 248 : marge;
  const entete = large ? 96 : vue ? (LR < 640 ? 168 : 146) : 68; const L = Math.max(280, LR - gauche - marge);
  const p = useMemo(() => plan(forme, L, HR - entete - (large ? 16 : 10)), [forme, L, HR, entete, large]);
  const cartes = useMemo(() => (vue && data ? VUES[vue].cartes(data) : []), [vue, data]);
  // `montree` : la page dont les cartes sont à l'écran ; elle change après la sortie des anciennes
  const [montree, setMontree] = useState({ forme, visite: 0, depuis: performance.now() + 300 });

  const reveiller = useCallback((ms) => verre.current?.reveiller(ms), []);

  // ---- le verre
  const aspect = useMemo(() => ({ sombre, fond, plein: window.matchMedia("(prefers-reduced-transparency: reduce)").matches }), [sombre, fond]);
  const aspectVu = useRef(aspect); const aspectPose = useRef(null); aspectVu.current = aspect;
  useEffect(() => {
    if (!VERRE_LIQUIDE || niveau === "leger") { setSimple(true); return undefined; }
    let fini = false; const el = mur.current;
    creer();
    async function creer() {
      try {
        const { creerVerre } = await import("./verre");
        if (fini) return;
        aspectPose.current = aspectVu.current;
        const v = await creerVerre(feuille.current, el, aspectVu.current, { fini: () => fini, abandon: () => { verre.current?.detruire(); verre.current = null; setSimple(true); } });
        if (fini) { v?.detruire(); return; }
        verre.current = v; setSimple(!v);
        if (v && aspectPose.current !== aspectVu.current) { aspectPose.current = aspectVu.current; v.aspect(aspectVu.current); }
        if (v) feuille.current.dataset.pret = "";
      } catch { if (!fini) { el.replaceChildren(); setSimple(true); } }
    }
    return () => { fini = true; verre.current?.detruire(); verre.current = null; el.replaceChildren(); };
  }, [niveau]);
  useEffect(() => { if (verre.current && aspectPose.current !== aspect) { aspectPose.current = aspect; verre.current.aspect(aspect); } }, [aspect]);
  useEffect(() => { verre.current?.relever(); });

  // ---- les vitres voyagent d'une page à l'autre ; la première fois, une seule plaque se fend
  const etats = useRef(null); const courses = useRef([]); const formeVue = useRef(null);
  const poser = (i, e) => { etats.current[i] = e; const el = vitres.current[i]; if (el) Object.assign(el.style, { left: `${e.x}px`, top: `${e.y}px`, width: `${e.w}px`, height: `${e.h}px`, opacity: e.o, visibility: e.o < 0.004 ? "hidden" : "visible" }); };
  useLayoutEffect(() => {
    const change = formeVue.current !== forme; const premier = !etats.current; formeVue.current = forme;
    const plaque = { x: 0, y: 0, w: L, h: Math.min(p.hauteur, HR) }; const nu = calme();
    if (premier) etats.current = Array.from({ length: NB }, (_, i) => ({ ...plaque, o: i ? 0 : 1 }));
    courses.current.forEach((a) => a.stop()); courses.current = [];
    const cible = (i) => (p.vitres[i] ? { ...p.vitres[i], o: 1 } : forme === "feuille" ? { ...p.vitres[0], o: 1 } : { ...etats.current[i], o: 0 });
    if (nu || (!change && !premier)) { for (let i = 0; i < NB; i++) poser(i, { ...cible(i), ...(forme === "feuille" && i ? { o: 0 } : {}) }); if (nu) { verre.current?.lumiere(LUMIERE[forme]); lum.current = LUMIERE[forme]; } reveiller(300); }
    else {
      for (let i = 0; i < NB; i++) {
        const a = cible(i); const de = { ...etats.current[i] };
        if (forme !== "feuille" && de.o < 0.5 && a.o) { Object.assign(de, i && !premier && etats.current.slice(1).some((e) => e.o > 0.5) ? { ...a, x: a.x + a.w * 0.05, w: a.w * 0.9 } : { ...etats.current[0], o: 1 }); if (de.o < 0.5) de.o = 0; }
        const melange = (t) => ({ x: de.x + (a.x - de.x) * t, y: de.y + (a.y - de.y) * t, w: de.w + (a.w - de.w) * t, h: de.h + (a.h - de.h) * t, o: Math.max(0, Math.min(1, de.o + (a.o - de.o) * t)) });
        courses.current.push(animate(0, 1, { duration: MOVE.voyage, delay: 0.05 + i * MOVE.decalage, ease: EXPO, onUpdate: (t) => { poser(i, melange(t)); reveiller(120); }, onComplete: () => poser(i, { ...a, o: forme === "feuille" && i ? 0 : a.o }) }));
      }
      courses.current.push(animate(0, 40, { duration: 0.14, ease: "easeOut", onUpdate: (v) => verre.current?.fonte(v), onComplete: () => courses.current.push(animate(40, 0, { duration: 0.62, ease: "easeInOut", onUpdate: (v) => verre.current?.fonte(v) })) }));
      const l0 = lum.current; courses.current.push(animate(0, 1, { duration: 1.1, ease: "easeInOut", onUpdate: (t) => { lum.current = l0 + (LUMIERE[forme] - l0) * t; verre.current?.lumiere(lum.current); } }));
    }
    if (change) racine.current.scrollTop = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forme, p]);
  useEffect(() => () => courses.current.forEach((a) => a.stop()), []);

  // ---- les cartes sortent, puis celles de la nouvelle page arrivent chacune quand sa vitre se pose
  useEffect(() => {
    if (montree.forme === forme) return undefined;
    const t = setTimeout(() => setMontree((m) => ({ forme, visite: m.visite + 1, depuis: performance.now() - MOVE.sortie * 1000 })), calme() ? 0 : MOVE.sortie * 1000);
    return () => clearTimeout(t);
  }, [forme, montree.forme]);
  const pret = Boolean(vue && data && montree.forme === forme);
  // le délai se fige quand la carte apparaît
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const delais = useMemo(() => Array.from({ length: NB }, (_, i) => (calme() ? 0 : Math.max(0, arrivee(i) - (performance.now() - montree.depuis) / 1000))), [montree.visite, pret]);
  useLayoutEffect(() => {
    if (calme()) return;
    titre.current?.animate({ transform: ["translateY(16px)", "none"], opacity: [0, 1] }, { duration: 400, easing: "cubic-bezier(.16,1,.3,1)" });
  }, [page]);
  useLayoutEffect(() => { if (!vue && section.current) section.current.scrollTop = 0; }, [page, vue]);
  useLayoutEffect(() => {
    if (calme()) return undefined;
    const as = [cote.current, haut.current].map((el, i) => animate(0, 1, { duration: 0.5, delay: i * 0.1, ease: EXPO, onUpdate: (t) => { el.style.opacity = t; el.style.transform = t < 1 && large ? (i ? `translateY(${(t - 1) * 10}px)` : `translateX(${(t - 1) * 24}px)`) : ""; } }));
    return () => as.forEach((a) => a.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { // Échap ferme le tiroir du téléphone
    if (!menuOuvert) return undefined;
    const f = (e) => e.key === "Escape" && setMenuOuvert(false); document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f);
  }, [menuOuvert]);

  const alertes = data?.a_traiter || []; const total = alertes.reduce((s, a) => s + a.nombre, 0);
  const nb = (id) => alertes.find((a) => a.id === id)?.nombre || 0;
  const badges = { orders: nb("commandes"), appointments: nb("rdv"), "custom-requests": nb("demandes") };
  const groupes = [{ nom: "Vue d'ensemble", liens: APERCUS.map((a) => ({ ...a, actif: vue === a.id })) }, ...menu.map((g) => ({ ...g, liens: g.liens.map((l) => ({ ...l, actif: l.id === page })) }))];
  const infos = vue ? APERCUS.find((a) => a.id === vue) : { titre: menu.find((g) => g.liens.some((l) => l.id === page))?.nom || "Administration", sous: menu.flatMap((g) => g.liens).find((l) => l.id === page)?.label };
  const heure = new Date().getHours(); const jour = heure >= 5 && heure < 18;
  const appuyer = (e) => { if (calme()) return; const r = e.target.getBoundingClientRect(); verre.current?.appuyer(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2); };

  const reglages = (
    <>
      <Volet nom="Fond d'écran" bouton={<Photo size={17} />}><div className="lg-fonds">{FONDS.map((f) => <button key={f.id} type="button" aria-pressed={f.id === fond.id} onClick={() => { setFond(f); garderFond(f.id); }}><span style={{ background: degrade(f, sombre) }} />{f.nom}</button>)}</div></Volet>
      <button type="button" className="lg-rond" aria-label={sombre ? "Mode clair" : "Mode sombre"} title={sombre ? "Mode clair" : "Mode sombre"} onClick={basculer}>{sombre ? <Sun size={17} /> : <Moon size={17} />}</button>
      <Volet large nom={total ? `À traiter : ${total}` : "Rien à traiter"} bouton={<><Bell size={17} />{total > 0 && <i />}</>}>
        <p className="lg-titre">À traiter</p>
        {alertes.length ? alertes.map((a) => { const I = ICONE_ALERTE[a.id] || FileText; const c = <><I size={16} aria-hidden="true" /><b>{a.nombre}</b><span>{a.texte}</span></>; return a.lien ? <Link key={a.id} to={a.lien} data-ferme className="lg-choix">{c}</Link> : <p key={a.id} className="lg-choix">{c}</p>; }) : <p className="lg-vide">{data ? "Tout est à jour." : "Chargement…"}</p>}
      </Volet>
    </>
  );
  const outils = (
    <>
      {vue && <Volet nom="Période" classe="lg-puce" bouton={<><CalendarDays size={15} /><span>{JOURS.find(([j]) => j === jours)[1]}</span><ChevronDown size={14} /></>}>{JOURS.map(([j, t]) => <button key={j} type="button" data-ferme className="lg-choix" aria-pressed={j === jours} onClick={() => setJours(j)}>{t}</button>)}</Volet>}
      {large && reglages}
      <Volet large nom="Actions rapides" classe="lg-puce" bouton={<><SlidersHorizontal size={15} /><span>Actions</span></>}>
        <Link to="/admin/orders" data-ferme className="lg-choix"><ShoppingCart size={16} />Gérer les commandes</Link>
        <Link to="/admin/appointments" data-ferme className="lg-choix"><Clock size={16} />Rendez-vous</Link>
        <Link to="/admin/flash-sales" data-ferme className="lg-choix"><Zap size={16} />Ventes Flash</Link>
        <button type="button" data-ferme className="lg-choix" onClick={actions.rapport}><FileText size={16} />Rapport mensuel PDF</button>
        <button type="button" data-ferme className="lg-choix" disabled={actions.reparation} onClick={actions.reparer}><Wrench size={16} />{actions.reparation ? "Correction en cours…" : "Réparer les images"}</button>
        <button type="button" data-ferme className="lg-choix est-danger" onClick={actions.remettreAZero}><Trash2 size={16} />Remettre à zéro</button>
      </Volet>
      <button type="button" className="lg-puce est-principal" onClick={actions.nouveauProduit}><Plus size={16} />{LR < 380 ? "Produit" : "Ajouter un produit"}</button>
    </>
  );

  return (
    <div ref={racine} className="lg" data-verre={simple ? "simple" : "liquide"} data-forme={forme} onClickCapture={appuyer} style={{ "--lg-fond": degrade(fond, sombre), "--marge": `${marge}px`, "--gauche": `${gauche}px`, "--haut": `${entete}px` }}>
      {!large && <div className="lg-barre-mobile est-depoli"><button type="button" className="lg-rond" aria-label="Ouvrir le menu" aria-expanded={menuOuvert} aria-controls="lg-menu" onClick={() => setMenuOuvert(true)}><Menu size={20} /></button><Link to="/admin"><img src="/assets/logo.svg" alt="Ma Marque, tableau de bord" height="30" /></Link><div className="lg-outils">{reglages}</div></div>}
      {!large && menuOuvert && <div className="lg-ombre" onClick={() => setMenuOuvert(false)} />}
      <div ref={feuille} className="lg-page" style={vue ? { height: Math.max(HR, entete + p.hauteur + 16) } : undefined}>
        <div ref={mur} className="lg-mur" aria-hidden="true" />
        <Cote page={page} groupes={groupes} badges={badges} user={user} sortir={sortir} ouvert={menuOuvert} fermer={() => setMenuOuvert(false)} depoli={depoli} refCote={cote} reveiller={reveiller} />
        <header ref={haut} className="lg-haut">
          {(large || vue) && <div ref={titre} className="lg-salut min-w-0">
            {vue === "accueil" ? <><h1 className="truncate">{jour ? <Sun size={25} aria-hidden="true" /> : <Moon size={24} aria-hidden="true" />}{heure >= 5 && heure < 18 ? "Bonjour" : "Bonsoir"}, {(user?.name || "Admin").split(" ")[0]}</h1><p className="truncate">{new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} · {data ? (total ? `${total} chose${total > 1 ? "s" : ""} à traiter` : "tout est à jour") : "chargement…"}</p></>
              : <>{vue ? <h1 className="truncate">{infos.titre}</h1> : <p className="lg-h1 truncate">{infos.titre}</p>}<p className="truncate">{infos.sous}</p></>}
          </div>}
          {(large || vue) && <div className="lg-outils">{outils}</div>}
        </header>
        <div className="lg-scene" style={{ height: vue ? p.hauteur : undefined }}>
          {Array.from({ length: NB }, (_, i) => (
            <div key={i} ref={(el) => { vitres.current[i] = el; }} className="lg-panneau" style={{ opacity: 0 }}>
              {vue && p.vitres[i] && (montree.forme === forme
                ? <Taille.Provider value={{ l: Math.floor(p.vitres[i].w - (LR < 640 ? 28 : 36)), h: Math.floor(p.vitres[i].h - 32) }}><Arrivee.Provider value={delais[i]}>
                  <section key={`${montree.visite}-${pret}`} className="lg-carte" style={{ width: p.vitres[i].w, height: p.vitres[i].h, "--delai": `${delais[i]}s` }}>{pret ? cartes[i] : erreur ? i === 4 && <div className="lg-vide" role="alert">Les chiffres n’ont pas pu être chargés. <button type="button" className="lg-lien" onClick={() => setEssai((n) => n + 1)}>Réessayer</button></div> : <span className="lg-attente" />}</section>
                </Arrivee.Provider></Taille.Provider> : null)}
            </div>
          ))}
          {!vue && montree.forme === forme && <div ref={section} key={page} className="lg-section">{children}</div>}
        </div>
      </div>
    </div>
  );
}
