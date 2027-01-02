import { image } from "../../data/vague";
import { cn, PLACEHOLDER_IMAGE } from "../../lib/utils";

/** Un produit réaliste dans son anneau liquide : une moitié passe derrière, l'autre devant. Sert à l'accueil, aux cartes et aux en-têtes de rayon. */
export default function Eclat({ visuels, className, eager, style }) {
  const { objet, anneau, ry, rs } = visuels;
  const demi = (n) => <span className={`v-demi v-demi-${n}`}><img src={image(`r-${anneau}-${n}`)} alt="" width="900" height="480" className="v-anneau" loading={eager ? "eager" : "lazy"} draggable="false" /></span>;
  return (
    <span className={cn("v-eclat", className)} style={{ "--haut": objet?.haut, "--ry": ry, "--rs": rs, ...style }} aria-hidden="true">
      {demi(0)}
      {objet && <span className="v-objet"><img src={objet.src} alt="" width={objet.largeur} height={objet.hauteur} className={objet.photo ? "v-photo" : undefined} loading={eager ? "eager" : "lazy"} draggable="false" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = PLACEHOLDER_IMAGE; }} /></span>}
      {demi(1)}
    </span>
  );
}
