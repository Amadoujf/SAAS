import { useEffect, useState } from "react";
import axios from "axios";
import { OUVERTURE } from "../../data/vague";

const API = process.env.REACT_APP_BACKEND_URL || "";
const CLE = "kit-vague";
const valable = (d) => (Array.isArray(d?.scenes) && d.scenes.length && d.scenes.every((s) => s.mot) ? d : null);

/** Scènes de l'accueil. La dernière réponse est gardée : au retour du client, l'ouverture est immédiate. */
export function useHero() {
  const [donnees, setDonnees] = useState(() => {
    try { return valable(JSON.parse(localStorage.getItem(CLE))) || OUVERTURE; } catch { return OUVERTURE; }
  });
  useEffect(() => {
    const arret = new AbortController();
    // index.html a déjà lancé la demande sur l'accueil : on la reprend, une fois.
    const avance = window.__hero;
    window.__hero = null;
    const demander = () => axios.get(`${API}/api/hero`, { signal: arret.signal }).then((r) => r.data);
    let vivant = true;
    (avance ? avance.then((d) => valable(d) || demander()) : demander()).then((data) => {
      if (!vivant || !valable(data)) return;
      const texte = JSON.stringify(data);
      setDonnees((d) => (JSON.stringify(d) === texte ? d : data));
      try { localStorage.setItem(CLE, texte); } catch { /* stockage bloqué */ }
    }).catch(() => { if (vivant) setDonnees((d) => (d.selection === null ? { ...d, selection: [] } : d)); /* serveur muet : les scènes de départ restent */ });
    return () => { vivant = false; arret.abort(); };
  }, []);
  return donnees;
}
