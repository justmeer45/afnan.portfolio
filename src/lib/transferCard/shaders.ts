/** The full-screen triangle */
export const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

/**
 * Monochrome Black & White adaptation of the Transfer Card aurora shader:
 * Liquid silver/white pools of light under the skill tiles, wobbling stream ribbon,
 * sparkles, and slider trail on a 1360 x 1520 buffer (the 680 x 760 card at 2x).
 */
export const FS = `#version 300 es
precision highp float;
uniform vec2 uA,uB;uniform float uH,uS,uT,uG,uK,uKa;
out vec4 o;
const float PI=3.14159265;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,1520.-gl_FragCoord.y)*.5;
 float ph=2.*PI*uT/10.;vec2 lp=vec2(cos(ph),sin(ph))*1.3;
 // two pools of light under the two skill tiles
 float ga=uA.y*exp(-pow((p.y-uA.x)/110.,2.)-pow((p.x-340.)/330.,2.));
 float gb=uB.y*exp(-pow((p.y-uB.x)/110.,2.)-pow((p.x-340.)/330.,2.));
 // the stream: a monochrome ribbon from sender down to moving head
 float y0=min(uA.x,uH),y1=max(uA.x,uH),inb=smoothstep(y0-40.,y0+20.,p.y)*(1.-smoothstep(y1-20.,y1+60.,p.y));
 float wob=sin(p.y*.018-uT*2.*PI*.6)*40.+(fbm(vec2(p.y*.006,uT*.3)+lp)-.5)*120.;
 float st=uS*inb*exp(-pow((p.x-340.-wob)/90.,2.));
 float hd=uS*exp(-pow((p.y-uH)/90.,2.)-pow((p.x-340.-wob)/200.,2.))*1.2;
 float g=ga+gb+st+hd;
 vec2 q=p*.004+lp;float n=fbm(q+vec2(0.,uT*.0)),n2=fbm(p*.007+n*2.2-lp*.7);
 // Monochrome black & white / liquid silver palette
 vec3 vio=vec3(.58,.60,.64),mag=vec3(.86,.88,.92),pnk=vec3(1.,1.,1.),blu=vec3(.36,.38,.42);
 vec3 c=mix(mix(blu,vio,smoothstep(.2,.6,n)),mag,smoothstep(.45,.85,n2));
 c+=pnk*pow(smoothstep(.55,.95,n2),2.)*.85;
 float l=g*(.42+.85*smoothstep(.3,.85,n2))*uG;
 vec3 col=vec3(.028,.028,.034)+c*l*.72;
 // crisp white sparkles riding on the light
 vec2 sp=p/9.,ci=floor(sp),fi=fract(sp)-.5;float h=hash(ci);
 if(h>.94){vec2 o2=vec2(hash(ci+3.1),hash(ci+7.7))-.5;float d=length(fi-o2*.6);float tw=.5+.5*sin(2.*PI*(uT/10.*(2.+floor(h*4.)))+h*50.);
  col+=vec3(1.,1.,1.)*smoothstep(.12,0.,d)*tw*clamp(g*1.4,0.,1.)*.85;}
 // slider trail: monochrome ribbon behind the knob
 vec2 sq=p-vec2(340.,672.);vec2 dd=abs(sq)-vec2(308.-40.,0.);float pill=length(max(dd,0.))-40.;
 float inP=1.-smoothstep(-1.,1.,pill),hug=p.x<=uK?1.:1.-smoothstep(37.,39.,length(p-vec2(uK,672.))),behind=hug*smoothstep(32.,uK*.6+20.,p.x);
 if(inP*behind*uKa>0.){float fx=clamp((uK-p.x)/max(uK-40.,1.),0.,1.);
  float rn=fbm(vec2(p.x*.012-uT*1.6,p.y*.05)+lp),rn2=fbm(vec2(p.x*.02+uT*.9,p.y*.08)-lp);
  float band=exp(-pow((p.y-672.-(rn-.5)*36.)/(14.+20.*rn2),2.));
  float k=pow(1.-fx,1.6)*(.25+1.*band)*(.6+.6*rn2)*(1.-.5*smoothstep(10.,36.,abs(p.y-672.))*smoothstep(.75,1.,1.-fx));
  vec3 tc=mix(vio,mag,smoothstep(.3,.8,rn))+pnk*pow(1.-fx,6.)*.8;
  col+=tc*k*uKa*inP*.95;
  vec2 s2=p/6.,c2=floor(s2),f2=fract(s2)-.5;float h2=hash(c2+19.);
  if(h2>.9)col+=vec3(1.,1.,1.)*smoothstep(.14,0.,length(f2))*inP*behind*uKa*(1.-fx)*(.5+.5*sin(uT*20.+h2*40.));}
 col=1.-exp(-col*1.3);
 o=vec4(col,1.);
}`;
