import { forwardRef } from "react";
import { Link } from "../../lib/routeur";
import { cn } from "../../lib/utils";

/**
 * genre : achat (Lemon : acheter, payer, commander ; un seul par écran), principal, contour, discret.
 * `enCours` : attente du serveur. Le bouton garde sa taille et ne peut pas être envoyé deux fois.
 */
export const Bouton = forwardRef(function Bouton(
  { genre = "principal", grand, large, enCours = false, vers, className, children, onClick, type = "button", ...reste }, ref
) {
  const classes = cn("y-bouton y-focus", `y-bouton--${genre}`, grand && "y-bouton--grand", large && "y-bouton--large", className);
  if (vers) return <Link ref={ref} to={vers} className={classes} onClick={onClick} {...reste}>{children}</Link>;
  return (
    <button
      ref={ref} type={type} className={classes} aria-busy={enCours || undefined} aria-disabled={enCours || undefined}
      onClick={(e) => (enCours ? e.preventDefault() : onClick?.(e))} {...reste}
    >
      <span className="y-bouton-libelle">{children}</span>
      {enCours && <><span className="y-attente" aria-hidden="true" /><span className="sr-only" role="status">En cours</span></>}
    </button>
  );
});
