import { Check, AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";
import { cn } from "../../lib/utils";

const GENRES = {
  info: [Info, "text-texte"],
  succes: [CheckCircle2, "text-succes"],
  attention: [AlertTriangle, "text-attention"],
  erreur: [AlertCircle, "text-erreur"],
};

/** Message : ce qui se passe, puis quoi faire. */
export function Message({ genre = "info", titre, children, action }) {
  const [Icone, couleur] = GENRES[genre];
  return (
    <div role={genre === "erreur" ? "alert" : undefined} className="flex gap-3 rounded-carte border border-trait bg-surface p-4">
      <Icone className={cn("mt-0.5 h-5 w-5 shrink-0", couleur)} aria-hidden="true" />
      <div className="grid gap-1">
        <p className={cn("font-semibold", couleur)}>{titre}</p>
        {children && <div className="note text-texte-doux">{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}

/** Avancement d'une commande. `actuelle` = position donnée par le serveur. */
export function Etapes({ etapes, actuelle, libelle = "Avancement" }) {
  return (
    <ol aria-label={libelle} className="grid gap-0">
      {etapes.map((nom, i) => {
        const faite = i < actuelle;
        const ici = i === actuelle;
        return (
          <li key={nom} aria-current={ici ? "step" : undefined} className="relative flex gap-4 pb-6 last:pb-0">
            {i < etapes.length - 1 && <span className={cn("absolute left-[.8125rem] top-7 bottom-0 w-0.5", faite ? "bg-structure" : "bg-trait")} aria-hidden="true" />}
            <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full border-2", faite ? "border-structure bg-structure text-sur-structure" : ici ? "border-structure bg-lumiere/30" : "border-contour bg-surface")} aria-hidden="true">
              {faite && <Check className="h-4 w-4" strokeWidth={3} />}
            </span>
            <span className={cn("pt-0.5", ici ? "font-semibold" : !faite && "text-texte-doux")}>{nom}<span className="sr-only">{faite ? " : fait" : ici ? " : en cours" : " : à venir"}</span></span>
          </li>
        );
      })}
    </ol>
  );
}

export const Squelette = ({ className }) => <div className={cn("y-squelette", className)} aria-hidden="true" />;
