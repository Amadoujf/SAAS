"use client";

import { useEffect, useRef, useState } from "react";
import { useAnimationLevel } from "@/lib/motion/animation-level-context";
import { useLowPower, usePageVisible } from "@/lib/motion/immersive";
import { ORB_FRAGMENT, ORB_VERTEX, readColor } from "./orb-shader";

/**
 * Objet 3D du hero : une forme liquide irisée calculée en temps réel (WebGL, lancer de
 * rayons dans le fragment shader — aucune bibliothèque 3D à télécharger), aux couleurs
 * de l'entreprise (`--color-accent-primary`, `--color-accent-secondary`,
 * `--color-primary`), qui se tourne vers le pointeur et se déforme au défilement.
 *
 * Règles : décoratif (`aria-hidden`, aucun clic capté) ; rien ne tourne hors écran ni
 * dans un onglet inactif ; `prefers-reduced-motion`, niveau « discret » ou « aucun » =
 * une seule image fixe ; appareil modeste = résolution réduite ; sans WebGL = halo CSS.
 */
export function HeroOrb({ className = "" }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const level = useAnimationLevel();
  const low = useLowPower();
  const pageVisible = usePageVisible();
  const [inView, setInView] = useState(true);
  const [fallback, setFallback] = useState(false);
  const animate = level === "dynamic" || level === "immersive";

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) {
      setFallback(true);
      return;
    }
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, ORB_VERTEX);
    const fs = compile(gl.FRAGMENT_SHADER, ORB_FRAGMENT);
    const prog = gl.createProgram()!;
    if (!vs || !fs) {
      setFallback(true);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const u = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = u("uRes"), uTime = u("uTime"), uPointer = u("uPointer"), uScroll = u("uScroll");
    const style = getComputedStyle(canvas);
    gl.uniform3fv(u("uA"), readColor(style.getPropertyValue("--color-accent-primary"), [0.95, 0.55, 0.2]));
    gl.uniform3fv(u("uB"), readColor(style.getPropertyValue("--color-accent-secondary"), [0.3, 0.55, 1]));
    gl.uniform3fv(u("uC"), readColor(style.getPropertyValue("--color-primary"), [0.08, 0.1, 0.2]));

    // Résolution plafonnée : l'effet reste fluide même sur les écrans très denses.
    const scale = low ? 0.5 : Math.min(window.devicePixelRatio || 1, 1.5) * 0.75;
    const resize = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth * scale));
      const h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uRes, w, h);
    };
    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointer = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      pointer.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const draw = (t: number) => {
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
      gl.uniform1f(uTime, t);
      gl.uniform2f(uPointer, pointer.x, pointer.y);
      gl.uniform1f(uScroll, Math.min(1, window.scrollY / Math.max(1, window.innerHeight)));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    let raf = 0;
    const running = animate && inView && pageVisible;
    if (running) {
      const start = performance.now() - 8000;
      let last = 0;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        // Appareil modeste : 30 images/s au lieu de 60.
        if (low && now - last < 33) return;
        last = now;
        draw((now - start) / 1000);
      };
      raf = requestAnimationFrame(loop);
    } else {
      draw(12);
    }

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      setFallback(true);
    };
    canvas.addEventListener("webglcontextlost", onLost);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [animate, inView, pageVisible, low]);

  return (
    // Cadre aux dimensions du hero, débordement coupé : l'objet ne crée jamais de barre
    // de défilement horizontale, quelle que soit sa position.
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <div ref={wrapRef} className={`fx-orb ${className}`}>
        {fallback ? <span className="fx-orb-fallback" /> : <canvas ref={canvasRef} className="h-full w-full" />}
      </div>
    </div>
  );
}
