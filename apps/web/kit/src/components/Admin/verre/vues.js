import { Fragment, useMemo, useState } from "react";
import { Link } from "../../../lib/routeur";
import { AlertTriangle, CalendarDays, Clock, Package, Repeat, ShoppingBag, ShoppingCart, Star, TrendingUp, UserPlus, Users, Wallet, XCircle } from "lucide-react";
import { getCategoryName, getImageUrl } from "../../../lib/utils";
import { Anneau, CarteSenegal, Cohortes, Colonnes, Croisement, Jauge, Tendance, placeDe } from "./graphiques";
import { Barre, Choix, Evolution, Nombre, Point, Tete, Trait, Vide, fmt, useTaille } from "./outils";

const A = ["var(--lg-a1)", "var(--lg-a2)", "var(--lg-a3)", "var(--lg-a4)", "var(--lg-bon)", "var(--lg-e3)"];
const PERIODES = { 7: "7 derniers jours", 30: "30 derniers jours", 90: "90 derniers jours", 365: "12 derniers mois" };
const PAIEMENT = { cash: "À la livraison", cash_on_delivery: "À la livraison", cod: "À la livraison", wave: "Wave", orange_money: "Orange Money", card: "Carte", paydunya: "PayDunya", free_money: "Free Money", whatsapp: "WhatsApp", autre: "Autre" };
const nomPaiement = (c) => PAIEMENT[c] || c.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase());
const RAYON = { coffrets: "Coffrets", autres: "Autres" };
const nomRayon = (c) => RAYON[c] || getCategoryName(c) || c;
const periode = (d) => PERIODES[d.jours];
const parPas = (d) => ({ 1: "par jour", 7: "par semaine", 30: "par mois" }[d.pas]);
/** Regroupe tout ce qui dépasse n parts dans « Autres ». */
const reduire = (liste, n) => (liste.length <= n ? liste : [...liste.slice(0, n - 1), liste.slice(n - 1).reduce((s, x) => ({ nom: "autres", ca: s.ca + x.ca, nombre: s.nombre + x.nombre }), { ca: 0, nombre: 0 })]);

function Photo({ src, taille = 34 }) {
  const [casse, setCasse] = useState(false);
  return src && !casse ? <img className="lg-photo" style={{ width: taille, height: taille }} src={getImageUrl(src)} alt="" loading="lazy" onError={() => setCasse(true)} /> : <span className="lg-photo" style={{ width: taille, height: taille }}><Package size={taille * 0.5} aria-hidden="true" /></span>;
}
const Etoiles = ({ note }) => <span className="lg-etoiles" aria-hidden="true">{[1, 2, 3, 4, 5].map((k) => <Star key={k} size={13} fill={note >= k - 0.25 ? "currentColor" : "none"} />)}</span>;

function Tuile({ Icone, nom, valeur, format = fmt.n, exact, evolution, note, serie, couleur, bon }) {
  const { l, h } = useTaille(); const haute = h > 130; const etroite = l < 200 && !haute;
  return (
    <div className={`lg-tuile ${haute ? "est-haute" : ""}`} style={{ "--c": couleur }}>
      <div className="lg-tuile-haut"><span className="lg-ico"><Icone size={16} aria-hidden="true" /></span>{!haute && <h2 className="lg-label">{nom}</h2>}{!etroite && <Evolution v={evolution} bon={bon} />}</div>
      {haute && <h2 className="lg-label">{nom}</h2>}
      {valeur === null || valeur === undefined ? <span className="lg-num" data-taille={haute ? "moyen" : "grand"}>–</span> : <Nombre v={valeur} format={format} taille={haute || l < 170 ? "moyen" : "grand"} exact={exact} />}
      <div className="lg-tuile-bas">{etroite && evolution !== null && evolution !== undefined ? <Evolution v={evolution} bon={bon} /> : <span className="lg-note">{note}</span>}{!haute && serie && l > 200 && <Trait valeurs={serie} l={Math.min(110, l * 0.42)} couleur={couleur} />}</div>
      {haute && serie && h > 135 && <Trait valeurs={serie} l={l} h={Math.max(26, Math.min(44, h - 116))} couleur={couleur} />}
    </div>
  );
}

function Lignes({ liste, total, nom = (x) => x, max = 6, vide, couleurs = false, compact }) {
  if (!liste.length) return <Vide>{vide}</Vide>;
  const gros = liste[0].ca || 1;
  return (
    <ul className={`lg-parts ${compact ? "est-compact" : ""}`}>
      {liste.slice(0, max).map((x, i) => (
        <li key={x.nom}><span className="truncate">{nom(x.nom)}</span><b title={`${fmt.n(x.nombre)} commande(s)`}>{fmt.court(x.ca)}</b><em>{total ? fmt.pc(Math.round((x.ca / total) * 100)) : ""}</em><Barre part={x.ca / gros} couleur={couleurs ? A[i % 4] : "var(--lg-a1)"} rang={i} /></li>
      ))}
    </ul>
  );
}
const Legende = ({ parts, total, montant = true }) => (
  <ul className="lg-legende">{parts.map((p) => <li key={p.nom}><Point c={p.couleur} /><span className="truncate">{p.nom}</span>{montant && <b>{p.texte || fmt.court(p.valeur)}</b>}<em>{total ? `${Math.round((p.valeur / total) * 100)} %` : ""}</em></li>)}</ul>
);
const ilya = (iso) => { const m = Math.max(0, (Date.now() - new Date(iso)) / 60000); return m < 60 ? `${Math.round(m)} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} j`; };
function etat(o) {
  if (o.statut === "delivered") return ["Livrée", "bon"];
  if (["cancelled", "canceled"].includes(o.statut)) return ["Annulée", "mal"];
  if (o.paiement === "paid") return [o.statut === "shipped" ? "Expédiée" : "Payée", o.statut === "shipped" ? "bleu" : "bon"];
  if (o.paiement === "cod_pending") return [o.statut === "shipped" ? "Expédiée" : "À la livraison", "bleu"];
  if (["pending", "awaiting_payment", "creating"].includes(o.paiement)) return ["En attente", "or"];
  return ["Non payée", "mal"];
}

/* ═════ Accueil ═════ */
function Evolutions({ d }) {
  const [mesure, setMesure] = useState("ca"); const { l, h } = useTaille();
  const series = useMemo(() => [
    { id: "ca", nom: "Chiffre d'affaires", valeurs: d.kpi.ca.serie, format: fmt.f, axe: fmt.axe, couleur: A[0] },
    { id: "commandes", nom: "Commandes", valeurs: d.kpi.commandes.serie, format: fmt.n, axe: fmt.axe, couleur: A[2] },
  ], [d]);
  return <><Tete titre={series.find((s) => s.id === mesure).nom} note={`${periode(d)} · ${parPas(d)}`} droite={<Choix nom="Mesure affichée" valeur={mesure} onChange={setMesure} options={[["ca", l < 420 ? "C.A." : "Chiffre d'affaires"], ["commandes", "Commandes"]]} />} />
    <div className="mt-auto"><Tendance series={series} actif={mesure} libelles={d.libelles} l={l} h={h - 56} /></div></>;
}
function Aujourdhui({ d }) {
  const { l, h } = useTaille(); const a = d.aujourdhui; const pc = a.moyenne ? Math.round((a.ca / a.moyenne) * 100) : null; const t = Math.max(108, Math.min(130, l * 0.4, h - 128));
  return (
    <><Tete titre="Aujourd'hui" note={new Date(`${d.date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} droite={<span className="lg-etat" data-ton="bon"><Point c="currentColor" /> En direct</span>} />
      <div className="lg-duo">
        <Jauge pc={pc || 0} taille={t} nom={pc === null ? "Pas encore de moyenne" : `${pc} % d'une journée moyenne`}>{pc === null ? <small>pas encore de moyenne</small> : <><Nombre v={pc} format={(v) => `${Math.round(v)} %`} taille="moyen" /><small>d’une journée moyenne</small></>}</Jauge>
        <dl className="lg-faits">{[["Ventes", fmt.court(a.ca), A[0]], ["Commandes", fmt.n(a.commandes), A[1]], ["Inscriptions", fmt.n(a.inscrits), A[2]], ["Paiements en attente", fmt.n(a.en_attente), A[3]]].map(([n, v, c]) => <div key={n}><dt><Point c={c} />{n}</dt><dd>{v}</dd></div>)}</dl>
      </div>
      <div className="mt-auto"><div className="lg-entre lg-note"><span>Ventes par heure</span><span>00 h – maintenant</span></div><Colonnes nu piles={a.heures.map((v) => [v])} noms={["Ventes"]} libelles={a.heures.map((_, k) => `${k} h`)} format={fmt.f} courant={a.heure} l={l} h={Math.max(38, Math.min(62, h - t - 82))} /></div></>
  );
}
function Recentes({ d }) {
  const { l, h } = useTaille(); const n = Math.max(3, Math.min(5, Math.floor((h - 40) / 37)));
  return (
    <><Tete titre="Commandes récentes" note={`${fmt.n(d.kpi.commandes.valeur)} vente(s) · ${periode(d)}`} droite={<Link className="lg-lien" to="/admin/orders">Voir tout</Link>} />
      {!d.recentes.length ? <Vide>Aucune commande pour le moment.</Vide> : <ul className="lg-commandes">{d.recentes.slice(0, n).map((o) => { const [t, ton] = etat(o); return (
        <li key={o.id}><Photo src={o.image} /><div><b className="truncate">{o.nom}</b><small className="truncate">{l < 400 ? o.client : `${o.id} · ${o.articles} article(s)`}</small></div>{l >= 400 && <span className="lg-client truncate">{o.client}</span>}<b>{fmt.f(o.total)}</b><span className="lg-etat" data-ton={ton}>{t}</span>{l >= 400 && <time dateTime={o.quand}>{ilya(o.quand)}</time>}</li>); })}</ul>}</>
  );
}
function Paiements({ d }) {
  const total = d.kpi.ca.valeur; const parts = reduire(d.paiements, 4).map((p, i) => ({ nom: nomPaiement(p.nom), valeur: p.ca, couleur: A[i] })); const f = d.finances;
  return (
    <><Tete titre="Paiements" note={periode(d)} droite={<span className="lg-ico" style={{ "--c": A[2] }}><Wallet size={16} aria-hidden="true" /></span>} />
      <div className="lg-ligne-num"><Nombre v={f.aboutis || 0} format={(v) => (f.aboutis === null ? "–" : `${Math.round(v)} %`)} taille="grand" /><span className="lg-note">des commandes abouties</span></div>
      <dl className="lg-trois"><div><dt>Payé en ligne</dt><dd>{fmt.court(f.encaisse.valeur)}</dd></div><div><dt>À la livraison</dt><dd>{fmt.court(f.a_encaisser.valeur)}</dd></div></dl>
      {parts.length ? <div className="mt-auto"><div className="lg-ruban" aria-hidden="true">{parts.map((p, i) => <span key={p.nom} style={{ flexGrow: p.valeur || 0.01, background: p.couleur, "--rang": i }} />)}</div><Legende parts={parts} total={total} montant={false} /></div> : <Vide>Aucune vente sur la période.</Vide>}</>
  );
}
const accueil = (d) => [
  <Tuile key="k101-3" Icone={Wallet} nom="Chiffre d'affaires" valeur={d.kpi.ca.valeur} format={fmt.court} exact={fmt.f(d.kpi.ca.valeur)} evolution={d.kpi.ca.evolution} note={d.kpi.ca.evolution === null ? periode(d) : "vs période précédente"} serie={d.kpi.ca.serie} couleur={A[0]} />,
  <Tuile key="k102-3" Icone={ShoppingCart} nom="Commandes" valeur={d.kpi.commandes.valeur} evolution={d.kpi.commandes.evolution} note={d.kpi.commandes.evolution === null ? periode(d) : "vs période précédente"} serie={d.kpi.commandes.serie} couleur={A[2]} />,
  <Tuile key="k103-3" Icone={Users} nom="Clients inscrits" valeur={d.clients.comptes} evolution={d.kpi.inscrits.evolution} note={`+${fmt.n(d.kpi.inscrits.valeur)} sur la période`} serie={d.kpi.inscrits.serie} couleur={A[1]} />,
  <Tuile key="k104-3" Icone={ShoppingBag} nom="Panier moyen" valeur={d.kpi.panier.valeur || null} format={fmt.f} evolution={d.kpi.panier.evolution} note="par commande" serie={d.kpi.panier.serie} couleur="var(--lg-bon)" />,
  <Evolutions key="k105-3" d={d} />, <Aujourdhui key="k105-25" d={d} />, <Recentes key="k105-47" d={d} />,
  <><Tete titre="Ventes par région" note={periode(d)} /><Lignes liste={reduire(d.regions, 5)} total={d.kpi.ca.valeur} max={5} nom={(n) => (n === "autres" ? "Autres régions" : n)} vide="Aucune vente sur la période." couleurs compact /></>,
  <Paiements key="k107-3" d={d} />,
];

/* ═════ Clientèle ═════ */
function OuSontIls({ d }) {
  const { l, h } = useTaille(); const hors = d.regions.filter((r) => !placeDe(r.nom)).reduce((s, r) => s + r.nombre, 0);
  return <><Tete titre="Où sont vos clients" note={`Ventes par région · ${periode(d)}${hors ? ` · ${hors} sans région reconnue` : ""}`} droite={l > 380 && <span className="lg-echelle">Moins <i /> Plus</span>} /><div className="mt-auto"><CarteSenegal regions={d.regions} l={l} h={h - 44} /></div></>;
}
function Inscriptions({ d }) {
  const { l, h } = useTaille(); const c = d.clients;
  return <><Tete titre="Nouvelles inscriptions" note="Par semaine, 12 dernières semaines" droite={<b className="lg-titre">+{fmt.n(c.semaines.reduce((s, v) => s + v, 0))}</b>} /><div className="mt-auto"><Colonnes piles={c.semaines.map((v) => [v])} noms={["Inscriptions"]} libelles={c.noms_semaines} couleurs={[A[1]]} l={l} h={h - 48} /></div></>;
}
function Fidelite({ d }) {
  const { l, h } = useTaille(); const c = d.clients; const parts = [{ nom: "Nouveaux", valeur: c.nouveaux, couleur: A[0], texte: fmt.n(c.nouveaux) }, { nom: "Déjà clients", valeur: c.anciens, couleur: A[2], texte: fmt.n(c.anciens) }];
  return <><Tete titre="Acheteurs" note={periode(d)} /><div className="lg-duo est-centre"><Anneau parts={parts} taille={Math.min(116, h - 50, l * 0.46)} epais={13} nom="Acheteurs"><Nombre v={c.acheteurs} taille="moyen" /><small>acheteurs</small></Anneau><Legende parts={parts} total={c.acheteurs} /></div></>;
}
const clients = (d) => [
  <Tuile key="k124-3" Icone={Users} nom="Comptes clients" valeur={d.clients.comptes} note="depuis l'ouverture" serie={d.kpi.inscrits.serie} couleur={A[0]} />,
  <Tuile key="k125-3" Icone={ShoppingBag} nom="Acheteurs" valeur={d.clients.acheteurs} note={periode(d)} serie={d.clients.acheteurs_serie} couleur={A[1]} />,
  <Tuile key="k126-3" Icone={UserPlus} nom="Inscriptions" valeur={d.kpi.inscrits.valeur} evolution={d.kpi.inscrits.evolution} note={periode(d)} serie={d.kpi.inscrits.serie} couleur={A[2]} />,
  <Tuile key="k127-3" Icone={Repeat} nom="Clients fidèles" valeur={d.clients.fidelite} format={fmt.pc} note="ont acheté plus d'une fois" couleur="var(--lg-bon)" />,
  <OuSontIls key="k128-3" d={d} />,
  <><Tete titre="Premières villes" note={`${fmt.n(d.kpi.commandes.valeur)} vente(s) · ${periode(d)}`} /><Lignes liste={d.villes} total={d.kpi.ca.valeur} vide="Aucune vente sur la période." /></>,
  <Inscriptions key="k130-3" d={d} />, <Fidelite key="k130-27" d={d} />,
  <><Tete titre="Clients qui reviennent" note="% qui rachètent, mois après mois" /><Cohortes lignes={d.clients.cohortes} /></>,
];

/* ═════ Finances ═════ */
function Comparaison({ d }) {
  const [mode, setMode] = useState("cumul"); const { l, h } = useTaille(); const ecart = d.kpi.ca.valeur - d.finances.ca_precedent;
  const cumul = (s) => { let t = 0; return s.map((v) => (t += v)); };
  const [a, b] = useMemo(() => (mode === "cumul" ? [cumul(d.kpi.ca.serie), cumul(d.ca_avant)] : [d.kpi.ca.serie, d.ca_avant]), [d, mode]);
  const large = l > 460;
  return (
    <><Tete titre="Cette période face à la précédente" droite={<Choix nom="Lecture" valeur={mode} onChange={setMode} options={[["cumul", "Cumul"], ["detail", d.pas === 1 ? "Par jour" : d.pas === 7 ? "Par semaine" : "Par mois"]]} />} />
      <div className="lg-ligne-num"><Nombre v={ecart} format={(v) => `${v > 0 ? "+" : ""}${fmt.court(v)}`} taille="moyen" exact={fmt.f(ecart)} />{large && <span className="lg-note">par rapport à la période précédente</span>}<Evolution v={d.kpi.ca.evolution} /></div>
      <div className="mt-auto"><p className="lg-cles"><span><i style={{ background: A[0] }} />Cette période</span><span><i style={{ background: A[3] }} />Précédente</span>{large && <><span><i className="est-carre" style={{ background: "var(--lg-bon)" }} />En avance</span><span><i className="est-carre" style={{ background: "var(--lg-mal)" }} />En retard</span></>}</p>
        <Croisement a={a} b={b} noms={["Cette période", "Précédente"]} libelles={d.libelles} l={l} h={h - 96} /></div></>
  );
}
function Rayons({ d }) {
  const { l, h } = useTaille(); const f = d.finances; const parts = reduire(d.rayons, 6).map((r, i) => ({ nom: nomRayon(r.nom), valeur: r.ca, couleur: A[i] }));
  return <><Tete titre="D'où viennent les ventes" note={`Articles vendus par rayon · ${periode(d)}`} />{parts.length ? <div className="lg-duo est-centre"><Anneau parts={parts} taille={Math.min(148, l * 0.42, h - 60)} nom="Ventes par rayon"><small>Articles</small><Nombre v={f.produits} format={fmt.court} taille="titre" exact={fmt.f(f.produits)} /></Anneau><Legende parts={parts} total={f.produits} montant={l > 330} /></div> : <Vide>Aucune vente sur la période.</Vide>}</>;
}
function Semaines({ d }) {
  const { l, h } = useTaille(); const f = d.finances; const moy = f.semaines.flat().reduce((s, v) => s + v, 0) / 8;
  return <><Tete titre="Ventes par semaine" note="8 dernières semaines" droite={<b className="lg-titre">{fmt.court(moy)} / sem.</b>} /><p className="lg-cles"><span><i style={{ background: A[0] }} />Payé en ligne</span><span><i style={{ background: A[1] }} />À la livraison</span></p><div className="mt-auto"><Colonnes piles={f.semaines} noms={["En ligne", "Livraison"]} libelles={f.noms_semaines} format={fmt.f} l={l} h={h - 76} /></div></>;
}
function Reperes({ d }) {
  const f = d.finances; const brut = f.produits + f.livraison; const n = (v, g) => (v === null || v === undefined ? "–" : g(v));
  return (
    <><Tete titre="Repères" note={`Par commande et par client · ${periode(d)}`} />
      <div className="lg-ruban mt-3" aria-hidden="true">{brut > 0 && [[f.produits, A[0]], [f.livraison, A[1]], [f.remises, A[2]]].filter(([v]) => v > 0).map(([v, c], i) => <span key={c} style={{ flexGrow: v, background: c, "--rang": i }} />)}</div>
      <p className="lg-cles"><span><Point c={A[0]} />Articles</span><span><Point c={A[1]} />Livraison</span><span><Point c={A[2]} />Remises</span></p>
      <dl className="lg-cases">{[["Articles vendus", fmt.court(f.produits)], ["Livraison facturée", fmt.court(f.livraison)], ["Remises accordées", fmt.court(f.remises)], ["Articles / commande", n(f.articles_par_commande, (v) => v.toLocaleString("fr-FR"))], ["Ventes / client", n(f.ca_par_client, fmt.court)], ["Commandes abouties", n(f.aboutis, (v) => `${v} %`)]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></>
  );
}
const finances = (d) => { const f = d.finances; return [
  <Tuile key="k165-3" Icone={Wallet} nom="Payé en ligne" valeur={f.encaisse.valeur} format={fmt.court} exact={fmt.f(f.encaisse.valeur)} evolution={f.encaisse.evolution} note="déjà encaissé" serie={f.encaisse.serie} couleur="var(--lg-bon)" />,
  <Tuile key="k166-3" Icone={ShoppingCart} nom="À la livraison" valeur={f.a_encaisser.valeur} format={fmt.court} exact={fmt.f(f.a_encaisser.valeur)} evolution={f.a_encaisser.evolution} note="payable à la livraison" serie={f.a_encaisser.serie} couleur={A[1]} />,
  <Tuile key="k167-3" Icone={Clock} nom="Paiement en attente" valeur={f.attente.valeur} format={fmt.court} exact={fmt.f(f.attente.valeur)} note={`${f.attente.nombre} commande(s)`} serie={f.attente.serie} couleur={A[3]} />,
  <Tuile key="k168-3" Icone={XCircle} nom="Non abouti" valeur={f.perdu.valeur} format={fmt.court} exact={fmt.f(f.perdu.valeur)} note={`${f.perdu.nombre} commande(s)`} serie={f.perdu.serie} couleur="var(--lg-mal)" />,
  <Comparaison key="k169-3" d={d} />, <Reperes key="k169-26" d={d} />, <Rayons key="k169-45" d={d} />, <Semaines key="k169-63" d={d} />, null,
]; };

/* ═════ Produits ═════ */
function Vedette({ p, rang, d }) {
  const { l, h } = useTaille();
  if (!p) return <Vide>Aucun autre produit vendu.</Vide>;
  const bas = p.stock !== null && p.stock <= 5;
  return (
    <div className="lg-vedette" style={{ "--c": A[rang] }}>
      <div className="lg-cadre" style={{ height: Math.max(90, h - 172) }}>{p.image ? <img src={getImageUrl(p.image)} alt="" loading="lazy" /> : <Package size={40} aria-hidden="true" />}{rang === 0 && <span>Meilleure vente</span>}</div>
      <div className="lg-vedette-corps">
        <div className="lg-entre"><small className="truncate">{p.rayon ? nomRayon(p.rayon) : "Retiré du catalogue"}</small>{p.prix && <b>{fmt.f(p.prix)}</b>}</div>
        <h2 className="truncate">{p.nom}</h2>
        <div className="lg-note-avis">{p.note ? <><Etoiles note={p.note} /><b>{p.note.toLocaleString("fr-FR")}</b><small>({p.avis})</small></> : <small>Pas encore d’avis</small>}</div>
        <div className="lg-entre lg-stock"><span>{p.stock === null ? "Sur commande" : `${fmt.n(p.stock)} en stock`}</span>{bas && <em>{p.stock ? "Stock bas" : "Rupture"}</em>}</div>
        <Barre part={p.stock === null ? 0 : p.stock / Math.max(20, p.stock)} couleur={bas ? "var(--lg-mal)" : A[rang]} h={5} />
        <div className="lg-vendus"><div><small>Vendus, {d.jours === 365 ? "12 mois" : `${d.jours} jours`}</small><Nombre v={p.vendus} taille="moyen" /></div><Trait valeurs={p.serie} l={Math.min(96, l * 0.4)} h={30} couleur={A[rang]} /></div>
      </div>
    </div>
  );
}
function Unites({ d }) {
  const { l, h } = useTaille(); const p = d.produits; const m = p.meilleurs; const mois = p.mois.map((_, k) => m.map((x) => x.serie[k])); const ce = mois[5]?.reduce((s, v) => s + v, 0) || 0;
  return <><Tete titre="Unités vendues par produit" note="Vos meilleures ventes, 6 derniers mois" droite={<b className="lg-titre">{fmt.n(ce)} ce mois-ci</b>} />{m.length ? <><p className="lg-cles">{m.map((x, i) => <span key={x.nom + i} className="truncate"><Point c={A[i]} />{x.nom}</span>)}</p><div className="mt-auto"><Colonnes piles={mois} noms={m.map((x) => x.nom)} libelles={p.mois} l={l} h={h - 76} /></div></> : <Vide>Aucune vente ces six derniers mois.</Vide>}</>;
}
function Stock({ d }) {
  const p = d.produits; const { h } = useTaille(); const n = Math.max(2, Math.floor((h - 118) / 44));
  return (
    <><Tete titre="Stock" note={`${fmt.n(p.total)} produit(s) au catalogue`} droite={<Link className="lg-lien" to="/admin/products">Gérer</Link>} />
      <dl className="lg-cases est-trois">{[["En stock", p.nb_ok, "bon"], ["Presque épuisés", p.nb_bas, "or"], ["En rupture", p.nb_rupture, "mal"]].map(([k, v, t]) => <div key={k} data-ton={t}><dt>{k}</dt><dd>{fmt.n(v)}</dd></div>)}</dl>
      {p.bas.length ? <ul className="lg-commandes">{p.bas.slice(0, n).map((x) => <li key={x.id}><Photo src={x.image} taille={32} /><div><b className="truncate">{x.nom}</b><small>{x.stock} restant(s)</small></div><span className="lg-etat" data-ton="or">À réassortir</span></li>)}</ul> : <Vide>Aucun produit presque épuisé.</Vide>}</>
  );
}
function Avis({ d }) {
  const a = d.produits.avis; const max = Math.max(1, ...a.etoiles);
  return (
    <><Tete titre="Avis clients" note="Tous les produits" droite={<Link className="lg-lien" to="/admin/reviews">Voir</Link>} />
      {a.nombre ? <><div className="lg-ligne-num"><Nombre v={a.moyenne} format={(v) => v.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} taille="grand" /><div><Etoiles note={a.moyenne} /><p className="lg-note">{fmt.n(a.nombre)} avis</p></div></div>
        <ul className="lg-parts est-compact mt-auto">{a.etoiles.map((v, i) => <li key={i}><span>{5 - i} étoile{i < 4 ? "s" : ""}</span><b>{fmt.n(v)}</b><Barre part={v / max} couleur={i > 2 ? "var(--lg-mal)" : A[i]} rang={i} /></li>)}</ul></> : <Vide>Pas encore d’avis client.</Vide>}</>
  );
}
const produits = (d) => [...[0, 1, 2, 3].map((i) => <Vedette key={i} p={d.produits.meilleurs[i]} rang={i} d={d} />), <Unites key="k211-118" d={d} />, <Stock key="k211-136" d={d} />, <Avis key="k211-153" d={d} />, null, null];

export const VUES = {
  accueil: { cartes: accueil }, clients: { cartes: clients }, finances: { cartes: finances }, produits: { cartes: produits },
};
export { PERIODES };
export const ICONES = { AlertTriangle, CalendarDays, TrendingUp };
