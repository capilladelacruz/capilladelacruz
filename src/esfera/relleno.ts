/** Imágenes de relleno dibujadas por código. Solo se cargan si a un proyecto le faltan fotos. */
import * as THREE from 'three';
import type { Foto } from './fotos';

const GEN = `
precision highp float; varying vec2 vUv; uniform float seed,kind,asp;
float h(vec2 p){p=fract(p*vec2(123.34,456.21)+seed*.0137);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float r(float k){return fract(sin(seed*12.9898+k*78.233)*43758.5453);}
void main(){
  vec2 p=(vUv-.5)*vec2(asp,1.)*2.; vec3 c=vec3(0.);
  if(kind<.5){ // luz
    vec2 o=vec2(r(1.)-.5,r(2.)-.5)*1.1; vec2 q=p-o; float d=length(q),a=atan(q.y,q.x);
    float ray=pow(fb(vec2(a*3.+r(3.)*9.,d*.6)),2.)*2.2;
    vec3 t=mix(vec3(1.,.42,.16),vec3(.35,.5,1.),step(.5,r(4.))); t=mix(t,vec3(1.,.12,.2),step(.8,r(5.)));
    c=t*ray*exp(-d*1.3)*1.6+vec3(1.,.96,.9)*(.045/(d*d+.03))*(.4+r(6.));
    float body=smoothstep(.34,.1,abs(p.x-(r(7.)-.5)*.9+.16*sin(p.y*2.4+r(8.)*6.))+.12*fb(p*3.))*smoothstep(1.,.2,p.y+.2);
    c*=1.-body*.86*step(.3,r(9.));
  }else if(kind<1.5){ // tela
    float an=r(1.)*3.1; mat2 m=mat2(cos(an),-sin(an),sin(an),cos(an)); vec2 q=m*p*(.7+r(2.)*1.1);
    q+=.55*vec2(fb(q*1.1),fb(q*1.1+7.)); vec2 e=vec2(.012,0.);
    #define F(v) (fb(vec2((v).x*3.4,(v).y*.75))+.25*sin((v).x*7.+3.*fb(v)))
    float f=F(q),dx=(F(q+e)-f)/e.x; float l=clamp(.62+dx*.17,0.,1.35);
    vec3 cl=mix(vec3(.24,.03,0.),vec3(1.,.36,.03),l); cl+=vec3(1.,.7,.35)*pow(max(l-.8,0.),2.)*1.7;
    float ed=smoothstep(-.02,.02,p.y*(.5+r(6.))+p.x*(r(7.)-.5)+.5+.45*fb(p*1.3+3.)*(r(3.)*2.-.4)-.1);
    vec3 bg=mix(vec3(.62,.72,.8),vec3(.05),step(.5,r(4.)))*(.75+.3*vUv.y);
    c=mix(bg,cl,max(ed,step(.62,r(5.))));
  }else if(kind<2.5){ // baile, movimiento
    float hz=-.35+r(1.)*.3; vec3 sk=mix(vec3(.9,.42,.3),vec3(.1,.12,.28),smoothstep(hz,1.,p.y+.2*r(2.)));
    sk=mix(sk,vec3(dot(sk,vec3(.33)))*1.1,step(.55,r(3.))); vec3 gr=sk*.18; c=mix(gr,sk,smoothstep(hz-.02,hz+.02,p.y));
    for(int i=0;i<3;i++){float fi=float(i); float x=(r(4.+fi)-.5)*1.7*asp; float sw=.22*sin(p.y*3.+r(7.+fi)*6.);
      float w=.1+.1*smoothstep(.5,-.6,p.y); float b=smoothstep(w+.28*fb(vec2(p.x*1.2,p.y*9.+fi*4.)),w*.3,abs(p.x-x-sw));
      b*=smoothstep(.62+.2*r(9.+fi),.45,p.y)*smoothstep(-1.1,-.75,p.y); c=mix(c,vec3(.02,.015,.03)+vec3(.5,.13,.02)*step(.66,r(11.+fi)),b*.93);}
  }else{ // mar, faro, trazo
    float hz=-.2+r(1.)*.3,nt=step(.45,r(2.)); vec3 up=mix(vec3(.72,.78,.82),vec3(.02,.03,.07),nt);
    float cl=fb(p*vec2(1.2,2.6)+r(3.)*9.); c=up*(.75+.6*cl);
    if(p.y<hz){float w=fb(vec2(p.x*4.,(p.y-hz)*26.));c=up*.45+w*w*mix(.35,.12,nt);}
    vec2 o=vec2((r(4.)-.5)*1.2*asp,hz+.25+r(5.)*.45); float d=length(p-o); vec3 t=mix(vec3(1.,.95,.85),vec3(1.,.35,.1),step(.6,r(6.)));
    c+=t*(.006/(d*d+.004)); float an=(r(7.)-.5)*1.6+1.57; vec2 v=vec2(cos(an),sin(an)); float al=dot(p-o,v),pr=abs(dot(p-o,vec2(-v.y,v.x)));
    c+=t*smoothstep(.02+max(-al,0.)*.05,0.,pr)*smoothstep(0.,-.05,al)*exp(al*1.3)*step(.35,r(8.));
  }
  c*=1.-.28*dot(p,p)*.5; c+=(h(gl_FragCoord.xy+seed)-.5)*.075; gl_FragColor=vec4(pow(max(c,0.),vec3(.92)),1.);
}`;

let gen: { R: THREE.WebGLRenderer; S: THREE.Scene; M: THREE.ShaderMaterial; C: THREE.Camera } | undefined;

/** Dibuja una imagen de relleno de `lado` px de lado largo. */
export const dibujar = (im: Foto, lado: number) => {
  if (!gen) {
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true }), S = new THREE.Scene(); R.setPixelRatio(1);
    const M = new THREE.ShaderMaterial({ uniforms: { seed: { value: 0 }, kind: { value: 0 }, asp: { value: 1 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: GEN });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), M); q.frustumCulled = false; S.add(q); gen = { R, S, M, C: new THREE.Camera() };
  }
  const w = Math.round(im.asp > 1 ? lado : lado * im.asp), h = Math.round(im.asp > 1 ? lado / im.asp : lado), u = gen.M.uniforms;
  gen.R.setSize(w, h, false); u.seed.value = im.seed; u.kind.value = im.kind; u.asp.value = im.asp; gen.R.render(gen.S, gen.C);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(gen.R.domElement, 0, 0);
  return c;
};
