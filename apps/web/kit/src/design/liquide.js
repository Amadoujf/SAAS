/** Vague liquide brillante (shader de la maquette du propriétaire). mode 0 : rideau qui traverse l'écran ; mode 1 : bord de section qui coule. */
const FRAGMENT = `precision highp float;uniform vec2 res;uniform float dpr,front,t,k,mode;uniform vec3 col,rib;
float R(float n){return fract(sin(n*78.23)*4137.13);}
float lob(float q){q/=k;return (mode>.5?.62:1.)*k*(46.*sin(q*.0066+t*1.1)+27.*sin(q*.0151-t*1.4+2.)+10.*sin(q*.034+t*2.1));}
float sm(float a,float b,float s){float h=max(s-abs(a-b),0.)/s;return max(a,b)+h*h*s*.25;}
float fld(vec2 p){vec2 q=mode>.5?vec2(p.x,p.y-front):vec2(p.y,p.x-front+(p.y-res.y*.5)*.24);
float span=mode>.5?res.x:res.y,f=q.y+lob(q.x);
for(int i=0;i<9;i++){float n=float(i),x=(n+.2+R(n)*.6)/9.*span;vec2 c=vec2(x+sin(t+n)*9.*k,-(24.+R(n+5.)*(mode>.5?58.:150.))*k-lob(x));vec2 v=q-c;f=sm(f,(6.+R(n+3.)*(mode>.5?15.:30.))*k-length(v),44.*k);}return f;}
float hgt(float f){float x=clamp(f/(58.*k),0.,1.);return sqrt(1.-(1.-x)*(1.-x))*(1.-smoothstep(40.*k,200.*k,f));}
void main(){vec2 p=vec2(gl_FragCoord.x/dpr,res.y-gl_FragCoord.y/dpr);float f=fld(p);
if(f<-60.||f>240.*k){gl_FragColor=vec4(0.);return;}
float a=smoothstep(-.7,.7,f),h=hgt(f),e=1.5;
vec2 g=vec2(hgt(fld(p+vec2(e,0.)))-h,h-hgt(fld(p+vec2(0.,e))))/e;
float q=(mode>.5?p.x:p.y)/k,m=smoothstep(.3,.95,sin(q*.012+f/k*.036+2.2*sin(q*.014-t*.7)+1.3*sin(f/k*.02+t)))*smoothstep(8.*k,60.*k,f);
vec3 n=normalize(vec3(-g*42.*k,1.)),b=mix(col,rib,m*.8);
vec3 c=b*(.55+.62*max(dot(n,normalize(vec3(-.45,.62,.64))),0.));float s=max(dot(n,normalize(vec3(-.36,.5,.86))),0.);
c+=pow(s,80.)*.8+pow(s,14.)*.14+rib*.2*pow(1.-n.z,2.);
float o=a*(1.-smoothstep((mode>.5?135.:105.)*k,225.*k,f)),sh=.26*exp(-max(-f,0.)/16.)*(1.-a);
gl_FragColor=vec4(min(c,1.)*o,max(o,sh));}`;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const echelle = () => Math.max(0.55, Math.min(1, window.innerWidth / 1300));
/** Même ondulation que le shader, pour découper la scène qui arrive juste derrière la vague. */
export const onde = (q, t, k) => { const x = q / k; return k * (46 * Math.sin(x * 0.0066 + t * 1.1) + 27 * Math.sin(x * 0.0151 - t * 1.4 + 2) + 10 * Math.sin(x * 0.034 + t * 2.1)); };

function parGL(toile) {
  const g = toile.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!g) return null;
  const P = g.createProgram();
  [[g.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}"], [g.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
    const o = g.createShader(type); g.shaderSource(o, source); g.compileShader(o); g.attachShader(P, o);
  });
  g.linkProgram(P);
  if (!g.getProgramParameter(P, g.LINK_STATUS)) return null;
  g.useProgram(P);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const a = g.getAttribLocation(P, "p");
  g.enableVertexAttribArray(a);
  g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["res", "dpr", "front", "t", "k", "mode", "col", "rib"].map((n) => [n, g.getUniformLocation(P, n)]));
  return {
    dessiner(front, t, k, mode, couleur, reflet) {
      const [w, h] = [toile.clientWidth, toile.clientHeight];
      const d = Math.min(window.devicePixelRatio || 1, w > 900 ? 1.25 : 1.75);
      const [W, H] = [Math.round(w * d), Math.round(h * d)];
      if (toile.width !== W || toile.height !== H) { toile.width = W; toile.height = H; }
      g.viewport(0, 0, W, H);
      g.uniform2f(u.res, w, h); g.uniform1f(u.dpr, d); g.uniform1f(u.front, front); g.uniform1f(u.t, t); g.uniform1f(u.k, k); g.uniform1f(u.mode, mode);
      g.uniform3fv(u.col, rgb(couleur)); g.uniform3fv(u.rib, rgb(reflet));
      g.drawArrays(g.TRIANGLES, 0, 3);
    },
    effacer() { g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); },
    detruire() { g.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

/** Téléphone modeste, ou navigateur sans WebGL : la même vague, en dessin simple. */
function parDessin(toile) {
  const c = toile.getContext("2d");
  if (!c) return null;
  return {
    dessiner(front, t, k, mode, couleur, reflet) {
      const [w, h] = [toile.clientWidth, toile.clientHeight];
      if (toile.width !== w || toile.height !== h) { toile.width = w; toile.height = h; }
      c.clearRect(0, 0, w, h);
      const long = mode ? w : h;
      const bord = (q) => (mode ? front - 0.62 * onde(q, t, k) : front - (q - h / 2) * 0.24 - onde(q, t, k));
      const trait = (decalage, epaisseur, teinte, alpha) => {
        c.beginPath();
        for (let i = 0; i <= 72; i += 1) { const q = (long * i) / 72; const v = bord(q) + decalage * k; c[i ? "lineTo" : "moveTo"](mode ? q : v, mode ? v : q); }
        c.globalAlpha = alpha; c.lineWidth = epaisseur * k; c.strokeStyle = teinte; c.lineCap = "round"; c.stroke();
      };
      trait(50, 104, couleur, 1); trait(16, 9, reflet, 0.85); trait(62, 26, reflet, 0.35);
      c.globalAlpha = 1;
    },
    effacer() { c.clearRect(0, 0, toile.width, toile.height); },
    detruire() {},
  };
}
export function liquide(toile, simple) {
  try { return (simple ? null : parGL(toile)) || parDessin(toile); } catch { return null; }
}
