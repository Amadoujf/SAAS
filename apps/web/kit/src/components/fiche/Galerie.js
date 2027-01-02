import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useNiveau } from "../../design/niveaux";
import { useRetourFocus } from "../../design/composants/Fenetre";
import { image } from "../../data/vague";
import { cn, getImageUrl, PLACEHOLDER_IMAGE, vignette } from "../../lib/utils";

const secours = (e) => { if (!e.currentTarget.src.endsWith(PLACEHOLDER_IMAGE)) { e.currentTarget.srcset = ""; e.currentTarget.src = PLACEHOLDER_IMAGE; } };
const borne = (n, max) => Math.max(0, Math.min(max, n));

/** Rangée de photos que l'on fait glisser au doigt. Le navigateur fait le mouvement ; on lit seulement où il s'arrête. */
function useRail(depart = 0) {
  const rail = useRef(null);
  const [i, setI] = useState(depart);
  const { mouvementReduit } = useNiveau();
  const but = useRef(depart); // photo demandée, même pendant le mouvement
  const aller = useCallback((n, net) => {
    const r = rail.current;
    if (!r) return;
    but.current = borne(n, r.children.length - 1);
    r.scrollTo({ left: but.current * r.clientWidth, behavior: net || mouvementReduit ? "instant" : "smooth" });
  }, [mouvementReduit]);
  const lire = () => { const r = rail.current; if (r?.clientWidth) setI(borne(Math.round(r.scrollLeft / r.clientWidth), r.children.length - 1)); };
  const poser = () => { const r = rail.current; if (r?.clientWidth) but.current = Math.round(r.scrollLeft / r.clientWidth); };
  return { rail, i, aller, lire, poser, but };
}

function Fleche({ sens, ...props }) {
  const Icone = sens < 0 ? ChevronLeft : ChevronRight;
  return <button type="button" className="f-rond y-focus" aria-label={sens < 0 ? "Photo précédente" : "Photo suivante"} {...props}><Icone aria-hidden="true" /></button>;
}

function Zoom({ photos, nom, depart, onFermer }) {
  const { rail, i, aller, lire } = useRail(depart);
  const [loupe, setLoupe] = useState(false);
  const vise = useRef([0.5, 0.5]);
  const focus = useRetourFocus();
  const prete = useCallback((r) => { rail.current = r; if (r) r.scrollLeft = depart * r.clientWidth; }, [rail, depart]);
  const viser = (v, [x, y]) => v.scrollTo({ left: x * (v.scrollWidth - v.clientWidth), top: y * (v.scrollHeight - v.clientHeight), behavior: "instant" });
  useEffect(() => { const v = rail.current?.children[i]; if (loupe && v) viser(v, vise.current); }, [loupe, i, rail]);
  const place = (e) => { const r = e.currentTarget.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const touche = (e) => {
    const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (s && !loupe) { e.preventDefault(); aller(i + s); }
  };
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onFermer(i)}>
      <Dialog.Portal>
        <Dialog.Content className="f-zoom" aria-describedby={undefined} onKeyDown={touche} {...focus} data-testid="fiche-zoom">
          <Dialog.Title className="sr-only">Photos de {nom}</Dialog.Title>
          <div ref={prete} className="f-zoom-rail" onScroll={lire} data-loupe={loupe ? "" : undefined}>
            {photos.map((p, n) => (
              <div key={p.src} className="f-zoom-vue" tabIndex={loupe && n === i ? 0 : -1} aria-hidden={n !== i || undefined}
                onClick={(e) => { vise.current = place(e); setLoupe(!loupe); }} onPointerMove={(e) => { if (loupe && n === i && e.pointerType === "mouse") viser(e.currentTarget, place(e)); }}>
                <img src={getImageUrl(p.src)} alt={`${nom}, photo ${n + 1} en grand`} loading={Math.abs(n - i) < 2 ? "eager" : "lazy"} draggable="false" onError={secours} />
              </div>
            ))}
          </div>
          <div className="f-zoom-haut">
            <span className="f-compte" aria-live="polite">{i + 1} / {photos.length}</span>
            <button type="button" className="f-rond y-focus" aria-pressed={loupe} aria-label={loupe ? "Revenir à la photo entière" : "Voir de plus près"} onClick={() => { vise.current = [0.5, 0.5]; setLoupe(!loupe); }} data-testid="fiche-loupe">{loupe ? <ZoomOut aria-hidden="true" /> : <ZoomIn aria-hidden="true" />}</button>
            <Dialog.Close className="f-rond y-focus" aria-label="Fermer"><X aria-hidden="true" /></Dialog.Close>
          </div>
          {photos.length > 1 && !loupe && <><span className="f-zoom-cote f-zoom-cote--g"><Fleche sens={-1} disabled={i === 0} onClick={() => aller(i - 1)} /></span><span className="f-zoom-cote f-zoom-cote--d"><Fleche sens={1} disabled={i === photos.length - 1} onClick={() => aller(i + 1)} /></span></>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Photos du produit dans la couleur de son rayon. Détourée : le produit flotte dans l'anneau liquide. Sinon : la photo entière, jamais coupée. */
export default function Galerie({ photos, nom, anneau, voulue }) {
  const { rail, i, aller, lire, poser, but } = useRail();
  const [zoom, setZoom] = useState(null);
  const premiere = useRef(true);
  const [ouverture] = useState(() => Math.max(0, photos.findIndex((p) => p.src === voulue))); // celle-ci se charge en priorité
  useLayoutEffect(() => {
    const n = photos.findIndex((p) => p.src === voulue);
    if (n >= 0) aller(n, premiere.current);
    premiere.current = false;
  }, [voulue, photos, aller]);
  // Une nouvelle largeur (téléphone tourné) garde la même photo.
  useEffect(() => {
    const o = new ResizeObserver(() => aller(but.current, true));
    o.observe(rail.current);
    return () => o.disconnect();
  }, [aller, rail, but]);
  const demi = (n) => <img src={image(`r-${anneau}-${n}`)} alt="" width="900" height="480" className={`f-anneau f-anneau-${n}`} aria-hidden="true" draggable="false" />;
  return (
    <div className="f-galerie" role="group" aria-label={`Photos de ${nom}`} data-testid="fiche-galerie">
      <div className="f-plateau" data-detoure={photos[i]?.detoure ? "" : undefined}>
        {demi(0)}
        <div ref={rail} className="f-rail" onScroll={lire} onTouchEnd={() => setTimeout(poser, 600)}>
          {photos.map((p, n) => {
            const src = (l) => vignette(p.src, l) + (p.detoure ? "&detour=true" : "");
            const reduite = getImageUrl(p.src).includes("/api/uploads/");
            return (
              <button key={p.src} type="button" className={cn("f-vue", p.detoure ? "v-objet" : "f-vue--photo")} data-photo-principale={n === i ? "" : undefined} tabIndex={n === i ? 0 : -1}
                aria-label={`Agrandir la photo ${n + 1} sur ${photos.length}`} onClick={() => setZoom(n)}>
                <img src={src(800)} srcSet={reduite ? `${src(480)} 480w, ${src(800)} 800w` : undefined} sizes="(max-width: 1023px) 88vw, 42vw" alt={n ? `${nom}, photo ${n + 1}` : nom}
                  width="800" height="800" loading={n === ouverture ? "eager" : "lazy"} fetchpriority={n === ouverture ? "high" : undefined} draggable="false" onError={secours} />
              </button>
            );
          })}
        </div>
        {demi(1)}
        <span className="f-loupe" aria-hidden="true"><Maximize2 /></span>
        {photos.length > 1 && <div className="f-fleches"><Fleche sens={-1} disabled={i === 0} onClick={() => aller(i - 1)} /><Fleche sens={1} disabled={i === photos.length - 1} onClick={() => aller(i + 1)} /></div>}
      </div>
      {photos.length > 1 && (
        <div className="f-vignettes">
          {photos.map((p, n) => (
            <button key={p.src} type="button" className="f-vignette y-focus" aria-label={`Photo ${n + 1} sur ${photos.length}`} aria-current={n === i ? "true" : undefined} onClick={() => aller(n)}>
              <img src={vignette(p.src, 240)} alt="" width="64" height="64" loading="lazy" draggable="false" onError={secours} />
            </button>
          ))}
        </div>
      )}
      {zoom !== null && <Zoom photos={photos} nom={nom} depart={zoom} onFermer={(n) => { setZoom(null); aller(n, true); }} />}
    </div>
  );
}
