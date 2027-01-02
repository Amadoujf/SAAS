import { useEffect, useRef } from "react";
import { useNiveau } from "../../design/niveaux";
import { echelle, liquide } from "../../design/liquide";

/** Bord liquide d'une section. Dessiné seulement quand il est à l'écran. */
export default function Bord({ couleur, reflet }) {
  const ref = useRef(null);
  const { niveau, mouvementReduit } = useNiveau();
  const fixe = mouvementReduit || niveau === "leger";
  useEffect(() => {
    let l; let visible = false; let trame = 0; let fini = false;
    const tracer = (t) => {
      trame = 0;
      if (!visible || fini) return;
      l ||= liquide(ref.current, niveau === "leger");
      l?.dessiner(200 - 65 * echelle(), fixe ? 1 : ((t / 1000) % 600) * 0.7, echelle(), 1, couleur, reflet);
      if (l && !fixe) trame = requestAnimationFrame(tracer);
    };
    const o = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !trame) trame = requestAnimationFrame(tracer); });
    o.observe(ref.current);
    return () => { fini = true; o.disconnect(); cancelAnimationFrame(trame); l?.detruire(); };
  }, [couleur, reflet, niveau, fixe]);
  return <canvas key={`${niveau === "leger"}${couleur}`} ref={ref} className="v-bord" aria-hidden="true" />;
}
