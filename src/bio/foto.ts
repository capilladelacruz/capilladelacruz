/** Un solo sombreador mezcla las dos fotos: sin capas, sin bordes. La foto se quema y su blanco llena la página. */
const VS = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
const FS = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D A,B; uniform vec2 S; uniform vec4 ra,rb,ca,cb; uniform float quema,halo,luz,crece,T;
float box(vec2 p,vec4 r){vec2 a=clamp(p-r.xy+.5,0.,1.)*clamp(r.xy+r.zw-p+.5,0.,1.);return a.x*a.y;}
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
float n(vec2 p){p=fract(p*vec2(.1031,.103)+T*.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,S.y-gl_FragCoord.y); float ka=box(p,ra),kb=box(p,rb),m=max(ka,kb);
  vec2 fa=(p-ra.xy)/ra.zw,fb=(p-rb.xy)/rb.zw, ua=ca.xy+fa*ca.zw, ub=cb.xy+fb*cb.zw;
  vec3 a=texture(A,ua).rgb,b=texture(B,ub).rgb,c=1.-(1.-a*ka)*(1.-b*kb);
  /* la foto se quema: suben las luces, luego los medios y al final las sombras */
  float l=L(c),w=smoothstep((1.-l)*.68,(1.-l)*.68+.32,quema); c=mix(clamp(c*(1.+quema*2.2),0.,1.),vec3(1.),w)*m;
  /* y el propio rectángulo empieza a brillar: la luz conserva su forma mientras crece */
  if(halo>0.){
    vec2 h=ra.zw*.5,q=abs(p-(ra.xy+rb.xy)*.5-h)-h,e=max(q,0.)/ra.w; float d=pow(pow(e.x,5.)+pow(e.y,5.)+1e-9,.2);
    vec2 k=max(vec2(S.x*.5-h.x,max(ra.y+h.y,S.y-ra.y-h.y)-h.y),1.)/ra.w; float far=pow(pow(k.x,5.)+pow(k.y,5.),.2);
    float br=.94+.06*sin(T*1.1), g=(exp(-d*26.)*.75+exp(-d*8.)*.5+exp(-d*2.8)*.28)*br*halo*halo*(1.+luz*2.);
    float x=luz*1.6-.55, W=max(smoothstep(x+.55,x,d/far)*step(.0001,luz),smoothstep(.94,1.,luz)), li=1.-exp(-g*1.5);
    c=mix(c,vec3(1.),clamp(li+W-li*W,0.,1.)*mix(1.,max(quema,1.-m),1.-W));
  }
  /* o bien, limpio: el rectángulo blanco crece hasta los cuatro bordes a la vez */
  if(crece>0.) c+=max(box(p,vec4(ra.xy*(1.-crece),mix(ra.zw,S,crece)))-m,0.);
  c+=(n(gl_FragCoord.xy)-.5)*.022*halo*(1.-luz); o=vec4(clamp(c,0.,1.),1.);
}`;
const NOMBRES = ['S', 'ra', 'rb', 'ca', 'cb', 'quema', 'halo', 'luz', 'crece', 'T'] as const;
export type Valores = Record<(typeof NOMBRES)[number], number[]>;

/** Prepara el lienzo con las dos fotos. Devuelve cómo pintarlo, o null si no hay WebGL2. */
export const revelar = (lienzo: HTMLCanvasElement, fotos: HTMLImageElement[]) => {
  const gl = lienzo.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) return null;
  const U = {} as Record<string, WebGLUniformLocation | null>, tope = Math.min(innerWidth, innerHeight) < 700 ? 1280 : 2048; // px de lado largo: de sobra para retina
  const montar = () => {
    const pieza = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const pr = gl.createProgram()!; gl.attachShader(pr, pieza(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, pieza(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr); for (const u of NOMBRES) U[u] = gl.getUniformLocation(pr, u);
    fotos.forEach((im, i) => {
      const w = im.naturalWidth, h = im.naturalHeight, f = Math.min(1, tope / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * f); c.height = Math.round(h * f); const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
      gl.uniform1i(gl.getUniformLocation(pr, 'AB'[i]), i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    });
    return true;
  };
  if (!montar()) return null;
  lienzo.addEventListener('webglcontextlost', (e) => e.preventDefault()); // el móvil puede quitarnos la memoria en segundo plano
  lienzo.addEventListener('webglcontextrestored', () => { montar(); });
  return (v: Valores) => {
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    for (const u of NOMBRES) { const x = v[u]; if (x.length === 4) gl.uniform4fv(U[u], x); else if (x.length === 2) gl.uniform2fv(U[u], x); else gl.uniform1f(U[u], x[0]); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
};
