import { forwardRef, useId } from "react";
import { AlertCircle, Minus, Plus } from "lucide-react";
import { cn } from "../../lib/utils";

/** Champ avec libellé toujours visible, aide et erreur lues par les lecteurs d'écran. */
export const Champ = forwardRef(function Champ({ libelle, aide, erreur, facultatif, className, ...reste }, ref) {
  const id = useId();
  const notes = [aide && `${id}-aide`, erreur && `${id}-erreur`].filter(Boolean).join(" ");
  return (
    <div className={cn("y-champ", className)}>
      <label htmlFor={id}>{libelle}{facultatif && <span className="font-normal text-texte-doux"> (facultatif)</span>}</label>
      <input ref={ref} id={id} className="y-saisie y-focus" aria-invalid={Boolean(erreur)} aria-describedby={notes || undefined} {...reste} />
      {aide && <p id={`${id}-aide`} className="note text-texte-doux">{aide}</p>}
      {erreur && (
        <p id={`${id}-erreur`} className="note flex gap-1.5 text-erreur font-medium">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />{erreur}
        </p>
      )}
    </div>
  );
});

/** Une option parmi plusieurs : couleur, capacité, paiement, qualité… options : [{ valeur, libelle, indisponible }] */
export function Choix({ libelle, options, valeur, onChange, masquerLibelle, className }) {
  const nom = useId();
  return (
    <fieldset className={cn("y-choix", className)}>
      <legend className={masquerLibelle ? "sr-only" : undefined}>{libelle}</legend>
      {options.map((o) => (
        <label key={o.valeur} className="y-choix-option">
          <input type="radio" name={nom} value={o.valeur} checked={o.valeur === valeur} disabled={o.indisponible} onChange={() => onChange(o.valeur)} />
          <span>{o.libelle}{o.indisponible && <span className="sr-only"> (épuisé)</span>}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Quantite({ valeur, max, onChange }) {
  const bouton = "y-focus grid h-11 w-11 place-items-center rounded-commande disabled:opacity-40";
  return (
    <div role="group" aria-label="Quantité" className="inline-flex items-center rounded-commande border border-contour bg-surface">
      <button type="button" className={bouton} aria-label="Diminuer la quantité" disabled={valeur <= 1} onClick={() => onChange(valeur - 1)}><Minus className="h-5 w-5" aria-hidden="true" /></button>
      <output className="prix-2 min-w-8 text-center" aria-live="polite">{valeur}</output>
      <button type="button" className={bouton} aria-label="Augmenter la quantité" disabled={valeur >= max} onClick={() => onChange(valeur + 1)}><Plus className="h-5 w-5" aria-hidden="true" /></button>
    </div>
  );
}
