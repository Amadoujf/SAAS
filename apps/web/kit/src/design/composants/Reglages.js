import { Moon, Sun } from "lucide-react";
import { choisir, useNiveau } from "../niveaux";
import { useTheme } from "../theme";
import { Choix } from "./Champs";

export const NOMS_NIVEAUX = { leger: "Léger", standard: "Standard", ultra: "Ultra" };

export function BoutonTheme() {
  const { sombre, basculer } = useTheme();
  const Icone = sombre ? Sun : Moon;
  return (
    <button type="button" onClick={basculer} aria-label={sombre ? "Passer en mode clair" : "Passer en mode sombre"} className="y-bouton y-bouton--discret y-focus !px-3">
      <Icone aria-hidden="true" />
    </button>
  );
}

/** Réglage laissé au client. */
export function ReglageNiveau({ masquerLibelle }) {
  const { choix, niveau, raison, mouvementReduit } = useNiveau();
  return (
    <div className="grid gap-3">
      <Choix
        libelle="Qualité d'affichage" masquerLibelle={masquerLibelle} valeur={choix} onChange={choisir}
        options={[{ valeur: "auto", libelle: "Automatique" }, ...Object.entries(NOMS_NIVEAUX).map(([valeur, libelle]) => ({ valeur, libelle, indisponible: mouvementReduit && valeur !== "leger" }))]}
      />
      <p className="note text-texte-doux" role="status">
        {choix === "auto" || mouvementReduit ? `Niveau ${NOMS_NIVEAUX[niveau]} : ${raison}.` : `Niveau ${NOMS_NIVEAUX[niveau]} : votre choix, gardé pour vos prochaines visites.`}
      </p>
    </div>
  );
}
