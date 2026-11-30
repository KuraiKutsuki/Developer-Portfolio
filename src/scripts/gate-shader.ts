// The gate intro's red gate: one WebGL fragment shader (approved in the spike review, seven rounds).
// Uniforms: r (canvas size, px), t (seconds), open (0-1), zoom (1-16), flash (0-1), sparks (count, max 48),
// calm (1 for the phone's Reduced gate, else 0).
export const GATE_FRAGMENT = `precision highp float;
uniform vec2 r; uniform float t, open, zoom, flash, sparks, calm;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float h1(float x){return fract(sin(x*91.7+.13)*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*r)/min(r.x,r.y)/zoom;
  float d=length(uv), a=atan(uv.y,uv.x);
  // A little bigger on wide (desktop) screens.
  float R=open*mix(.42,.48,smoothstep(1.1,1.6,r.x/r.y));
  // Soft ripples travel inward through the gate, like water.
  float rd=d+sin(d*38.-t*5.)*.006*open;
  // Swirl: the angle twists harder toward the core and turns with time.
  float s=a+1.6/(rd+.18)-t*.7;
  vec2 q=vec2(cos(s),sin(s))*rd*3.2;
  // Liquid flow: the noise warps itself, and the warp drifts, so the surface keeps flowing.
  vec2 wv=vec2(fbm(q*1.2+vec2(t*.35,0.)),fbm(q*1.2+vec2(5.2,-t*.3)));
  vec2 qw=q+(wv-.5)*1.6;
  float e=fbm(qw*1.4+vec2(t*.15,-t*.1));
  // Whole-number frequency on the angle, so the bands wrap without a seam; they flow outward.
  float st=.5+.5*sin(s*3.+fbm(qw*2.)*5.+rd*7.-t*1.2);
  float inside=smoothstep(R,R*.8,d+(e-.5)*.1);
  float core=smoothstep(R*.5,R*.05,d+(e-.5)*.14);
  vec3 bg=vec3(.043,.078,.141);
  vec3 crimson=vec3(.36,0.,.06), red=vec3(.95,.06,.24), hot=vec3(1.,.42,.4);
  vec3 deep=vec3(.05,.62,.9), aqua=vec3(.35,.86,1.), ice=vec3(.86,.96,1.);
  vec3 ring=mix(crimson,red,smoothstep(.25,.7,e));
  ring=mix(ring,hot,smoothstep(.62,.85,st)*.35);
  // Glossy sheen: thin bright ridges in the warped flow, like light on moving water.
  float sheen=1.-abs(fbm(qw*2.6-vec2(t*.4,t*.2))*2.-1.);
  ring+=vec3(1.,.55,.6)*pow(sheen,14.)*.55;
  vec3 col=mix(bg,ring,inside);
  // The core: one blue, no spiral. Only a faint, slow mottle and a few glossy glints.
  float m=fbm(uv*4.+vec2(t*.05,-t*.04));
  vec3 well=mix(deep,aqua,.55+(m-.5)*.35);
  vec2 gc=uv*16.;
  vec2 gi=floor(gc);
  float glint=step(.94,h(gi))*smoothstep(.22,.05,length(fract(gc)-.5-(vec2(h(gi+1.),h(gi+2.))-.5)*.4));
  well+=glint*.6*(.6+.4*sin(t*3.+h(gi)*20.));
  col=mix(col,well,core);
  // Wisps: thin translucent white arcs sweeping with the swirl, around the core, not over it.
  float wisp=smoothstep(.94,1.,.5+.5*sin(s*2.+d*4.+fbm(q*1.3+t*.1)*3.));
  col+=wisp*.3*inside*(1.-core);
  // The dark cracks are lightning: thick dark-cored bolts with a red glow, breaking out of the
  // vortex. Noise sampled round a circle (angle at high frequency, radius slow) draws jagged, mostly
  // radial lines; the circle turns with the swirl (with a little of its twist) and its radius
  // shrinks over time, so the bolts crawl outward past the rim. They flicker like real lightning:
  // the ring is cut into 9 arms, and every 60ms step each arm strikes or goes dark at random, at a
  // random brightness (two hits in a row read as a double strike). The phone's Reduced gate (calm 1)
  // flickers calmer.
  float ang=a+.5/(rd+.18)-t*.7;
  vec2 c=vec2(cos(ang),sin(ang))*(3.5+d*3.-t*.9);
  float cr=abs(fbm(c+vec2(7.,t*.3))-.5);
  float w=.022*max(1.,500./min(r.x,r.y));
  float arm=floor(fract(ang/6.2832)*9.);
  float step_=floor(t*mix(16.,7.,calm));
  float on=step(mix(.45,.6,calm),h1(arm*13.+step_));
  float amp=on*(.55+.9*h1(arm*5.+step_*1.7));
  float reach=smoothstep(R*1.5,R*.92,d)*(1.-core*.9)*open;
  // Round a circle (radius 26: as fine as the old a*26), so the crackle has no seam at the -x axis.
  float crackle=.45+.55*n(vec2(cos(a),sin(a))*26.+vec2(d*40.,t*9.));
  col+=vec3(1.,.22,.14)*smoothstep(w*2.4,w*.9,cr)*(.15+amp)*(.55+.45*crackle)*reach*1.2;
  col=mix(col,vec3(.03,0.,.01),smoothstep(w,w*.35,cr)*reach*(.35+.65*on));
  // Floating sparks: embers drift out from the gate, turning with it. Mostly red, a few white.
  for(int i=0;i<48;i++){
    float fi=float(i);
    if(fi>=sparks) break;
    float life=fract(h1(fi)+t*(.16+.2*h1(fi+3.)));
    float pr=mix(R*.4,R*1.45,life);
    float pa=h1(fi+7.)*6.2832+t*.55+life*1.4;
    vec2 pp=vec2(cos(pa),sin(pa))*pr;
    float sz=mix(.007,.0025,life)*(.7+.6*h1(fi+11.));
    float g=exp(-dot(uv-pp,uv-pp)/(sz*sz));
    vec3 sc=h1(fi+5.)<.75?vec3(1.,.4,.32):vec3(.92,.97,1.);
    col+=sc*g*(1.-life)*open*1.6;
  }
  // A tight red halo where the gate meets the dark.
  col+=red*.35*exp(-14.*max(d-R,0.))*open*(1.-inside);
  col=mix(col,ice,flash);
  gl_FragColor=vec4(col,1.);
}`;
