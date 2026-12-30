// 바다 해돋이 장면. Scene.sun(0~1)이 해의 높이예요.
const Scene=(()=>{
const FS=`precision highp float;
uniform vec2 R;uniform float T,S,HZ,TX;uniform vec3 V;uniform vec4 AV;uniform sampler2D A0,A1,A2,TXT;
// 3D 풍경 그림 (해 높이에 따라 세 장을 이어 붙여요). AV: 높이, 왼쪽·오른쪽 반사 보정, 투명도
vec4 art(vec2 q){
 vec2 u=vec2((q.x+1.)*.5,(q.y+.10)/(AV.x+.10));
 if(u.x<0.||u.x>1.||u.y>1.||u.y<0.||AV.w<=0.)return vec4(0.);
 vec4 a=S<.5?mix(texture2D(A0,u),texture2D(A1,u),smoothstep(.10,.50,S)):mix(texture2D(A1,u),texture2D(A2,u),smoothstep(.50,1.,S));
 a.rgb=pow(a.rgb/max(a.a,.004),vec3(2.2))*a.a;
 return a*AV.w;
}
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
const float F=1.7;
float sunY(){return mix(-.13,.30,S);}
// q: 수평선 기준 화면 좌표
vec3 sky(vec2 q,float refl){
 float h=max(q.y,0.),day=smoothstep(.12,.95,S),dawn=smoothstep(0.,.45,S);
 vec2 sp=vec2(0.,sunY());float d=length((q-sp)*vec2(.8,1.));
 vec3 zen=mix(vec3(.007,.014,.045),vec3(.018,.062,.165),day);
 vec3 mid=mix(vec3(.03,.045,.12),mix(vec3(.115,.120,.215),vec3(.170,.095,.235),V.z),day);
 vec3 hor=mix(vec3(.17,.075,.08),mix(vec3(.68,.175,.055),vec3(.70,.135,.15),V.z),max(day,dawn*.55));
 vec3 c=mix(mid,zen,smoothstep(.12,1.15,h));
 c=mix(hor,c,smoothstep(-.02,.42,h+.05*abs(q.x)));
 float side=exp(-q.x*q.x*1.3);
 c+=vec3(1.,.36,.10)*exp(-h*9.)*side*mix(.13,.30,dawn);
 c+=vec3(1.,.37,.10)*exp(-d*4.4)*mix(.05,.50,dawn);
 c+=vec3(1.,.55,.20)*exp(-d*15.)*1.15*dawn;
 // 구름: 원근이 있는 얇은 층
 vec2 cp=vec2(q.x/(h+.16),1./(h+.16));
 float n=fbm(cp*vec2(1.0,1.9)+vec2(T*.006+V.x,3.7+V.x*.7));
 float n2=fbm(cp*vec2(2.6,4.6)+vec2(T*.010+V.x,9.1));
 float cl=smoothstep(.47-V.y,.76-V.y,n*.72+n2*.36)*smoothstep(.015,.12,h);
 float bank=fbm(vec2(q.x*1.7+T*.003,h*15.+2.+V.x));
 bank=smoothstep(.50,.72,bank)*exp(-pow((h-.075)/.05,2.));
 vec3 lit=mix(vec3(.10,.07,.12),mix(vec3(.26,.125,.15),vec3(1.05,.36,.12),exp(-d*2.4)),max(day,dawn*.5));
 vec3 shade=mix(vec3(.018,.025,.06),vec3(.060,.062,.115),day);
 vec3 cc=mix(lit,shade,smoothstep(.45,.85,n2*.6+n*.45));
 c=mix(c,cc,cl*.72);
 c=mix(c,mix(shade,lit,.35+.4*exp(-d*3.)),bank*.7);
 // 해
 if(refl<.5){
  float r=.062,e=smoothstep(r+.0025,r-.0025,length(q-sp));
  c=mix(c,mix(vec3(3.6,.85,.16),vec3(9.,6.2,3.2),smoothstep(.3,1.,S)),e*(1.-bank*.55));
  vec2 id=floor(q*46.),g=fract(q*46.)-.5;
  float st=hash(id+17.);
  g-=(vec2(hash(id+5.3),hash(id+9.1))-.5)*.8;
  c+=step(.86,st)*smoothstep(.055,.0,length(g))*(.15+.6*hash(id+3.7))*(1.-dawn)*smoothstep(.25,.8,h)*(1.-cl);
 }
 // 물에 비친 풍경
 if(refl>.5){vec4 a=art(vec2(q.x,max(q.y,0.)-mix(AV.y,AV.z,smoothstep(-.11,-.08,q.x))));c=c*(1.-a.a)+a.rgb*.8;}
 return c;
}
float wave(vec2 p,float o){
 float a=0.,f=.55,w=1.,s=0.,t=0.,v=.9;
 for(int i=0;i<18;i++){
  if(float(i)>=o)break;
  vec2 d=vec2(sin(a),cos(a));
  float x=dot(d,p)*f+T*v,e=exp(sin(x)-1.);
  p-=d*e*cos(x)*w*.32;
  s+=e*w;t+=w;w*=.79;f*=1.21;v*=1.09;a+=2.39996;
 }
 return s/t;
}
void main(){
 vec2 q=(gl_FragCoord.xy-.5*R)/min(R.x,R.y);q.y-=HZ;
 vec3 c;
 if(q.y>=0.){c=sky(q,0.);}
 else{
  vec3 rd=normalize(vec3(q,F));
  const float H=2.1,A=.62;
  float t=(H-A*.5)/-rd.y;
  if(t<90.)for(int i=0;i<4;i++){vec3 p=rd*t;float hh=wave(p.xz,7.)*A;t+=(H+p.y-hh)/(-rd.y+.12)*.7;}
  vec3 p=rd*t;
  float ep=max(.012,t*.0028),k=A;
  float o=t<30.?18.:t<90.?14.:9.;
  float h0=wave(p.xz,o),hx=wave(p.xz+vec2(ep,0),o),hz=wave(p.xz+vec2(0,ep),o);
  vec3 n=normalize(vec3((h0-hx)*k,ep,(h0-hz)*k));
  n=normalize(mix(n,vec3(0,1,0),.75*min(1.,sqrt(t*.006))));
  float fr=.02+.98*pow(1.-max(dot(n,-rd),0.),5.);
  vec3 r=reflect(rd,n);r.y=abs(r.y);
  vec2 rq=r.xy/max(r.z,.2)*F;
  vec3 re=sky(vec2(rq.x*.8,rq.y),1.);
  float day=smoothstep(.1,1.,S);
  vec3 deep=mix(vec3(.004,.010,.026),vec3(.012,.050,.080),day);
  vec3 sc=mix(vec3(.004,.010,.02),vec3(.025,.055,.065),day)*smoothstep(.3,.9,h0);
  c=mix(deep+sc,re,clamp(fr,0.,1.));
  // 해가 물에 비친 길
  vec3 sd=normalize(vec3(0.,max(sunY(),.012),F));
  float sp=max(dot(r,sd),0.),up=smoothstep(-.06,.05,sunY());
  c+=vec3(1.,.55,.22)*(pow(sp,420.)*5.+pow(sp,70.)*.22)*up;
  // 소원이 윤슬이 되어 물 위에 새겨져요
  if(TX>0.){
   vec2 tq=q+n.xz*vec2(.030,.040);float v=(-tq.y-.13)/.72,u=tq.x/(.90*mix(.88,1.,v))+.5;
   if(v>0.&&v<1.&&u>0.&&u<1.){
    vec4 m=texture2D(TXT,vec2(u,1.-v));
    float on=smoothstep(0.,.25,TX*1.25-v);
    float gl=noise(p.xz*vec2(5.,9.)+vec2(T*.8,-T*1.3))*noise(q*vec2(150.,230.)+T*1.7);
    // 물에 흩어진 햇빛이 글씨로 모여들어요
    float ed=smoothstep(0.,.10,v)*smoothstep(0.,.14,1.-v)*smoothstep(0.,.12,u)*smoothstep(0.,.12,1.-u);
    vec3 dk=min(c,vec3(.115,.085,.085));
    c=mix(c,dk,on*max(.62*ed*smoothstep(.0,.25,TX),.93*min(1.,m.g*1.25)));
    c+=vec3(1.,.66,.30)*m.r*on*(.85+4.5*gl*gl+.5*h0);
   }
  }
  // 수평선 물안개
  float fog=1.-exp(-t*.0022);
  c=mix(c,sky(vec2(q.x,.004),1.),fog*.8);
 }
 vec4 a=art(q);c=c*(1.-a.a)+a.rgb*.88;
 c+=vec3(1.,.42,.14)*exp(-length(q-vec2(0.,sunY()))*7.)*.09*a.a*smoothstep(.1,.6,S);
 c*=1.12;
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
 c=pow(clamp(c,0.,1.),vec3(1./2.2));
 vec2 u=gl_FragCoord.xy/R-.5;c*=1.-.38*dot(u,u);
 c+=(hash(gl_FragCoord.xy+fract(T)*61.)-.5)*.018;
 gl_FragColor=vec4(c,1.);
}`;
const cv=document.getElementById('sea'),gl=cv.getContext('webgl',{antialias:false,alpha:false,powerPreference:'high-performance'});
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const o={sun:0,ok:!!gl,still};
const UNITS=['A0','A1','A2','TXT'],tex={};
const put=(k,src)=>{gl.activeTexture(gl.TEXTURE0+UNITS.indexOf(k));gl.bindTexture(gl.TEXTURE_2D,tex[k]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)};
let shown=null,view=[.65,0,0],fade=0,next=null,txtCv=null,mood=[0,0,.2];
let clock=12,loc,scale=.75,ms=16,frames=0,last=0;
const hz=(w,h)=>-.13*h/Math.min(w,h);
function build(){
 const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);
  if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(x));return x};
 const p=gl.createProgram();
 gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'));
 gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);gl.useProgram(p);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 loc={};for(const k of['R','T','S','HZ','TX','V','AV','A0','A1','A2','TXT'])loc[k]=gl.getUniformLocation(p,k);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 UNITS.forEach((k,i)=>{gl.activeTexture(gl.TEXTURE0+i);tex[k]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex[k]);
  for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));gl.uniform1i(loc[k],i)});
 if(shown)shown.forEach((im,i)=>put('A'+i,im));if(txtCv)put('TXT',txtCv);
}
function draw(w,h,time,sun,tx=0,H=hz(w,h)){
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 gl.viewport(0,0,w,h);gl.uniform2f(loc.R,w,h);gl.uniform1f(loc.T,time);gl.uniform1f(loc.S,sun);gl.uniform1f(loc.HZ,H);
 gl.uniform1f(loc.TX,tx);gl.uniform4f(loc.AV,...view,fade);gl.uniform3fv(loc.V,mood);
 gl.drawArrays(gl.TRIANGLES,0,3);
}
const size=()=>{const d=Math.min(devicePixelRatio||1,2)*scale;return[Math.round(innerWidth*d),Math.round(innerHeight*d)]};
// 느린 휴대폰에서는 해상도를 스스로 낮춰요
o.frame=now=>{
 if(!o.ok||gl.isContextLost())return;
 const dt=last?Math.min(now-last,60):16;
 if(next){fade-=dt/220;if(fade<=0||!shown){fade=0;swap()}}else if(shown&&fade<1)fade=Math.min(1,fade+dt/450);
 if(last){ms+=(Math.min(now-last,200)-ms)*.08;if(++frames>40&&ms>27&&scale>.34){scale*=.82;frames=0;ms=16}}
 last=now;
 const[w,h]=size();draw(w,h,clock=still?12:now/1000%3600,o.sun);
};
o.pause=()=>{last=0};
o.sunXY=()=>{const m=Math.min(innerWidth,innerHeight),y=-.13+.43*o.sun;
 return[innerWidth/2,innerHeight/2-(hz(innerWidth,innerHeight)+y)*m]};
// 셰이더와 같은 물결. 등불이 실제 파도를 타게 해요
const wave=(x,z,T,o=6)=>{let a=0,f=.55,w=1,s=0,t=0,v=.9;for(let i=0;i<o;i++){const dx=Math.sin(a),dz=Math.cos(a),q=(dx*x+dz*z)*f+T*v,e=Math.exp(Math.sin(q)-1),k=e*Math.cos(q)*w*.32;x-=dx*k;z-=dz*k;s+=e*w;t+=w;w*=.79;f*=1.21;v*=1.09;a+=2.39996}return s/t*.62};
// 바다 위 한 점(가로 X, 거리 Z)이 화면 어디에, 얼마나 기울어 보이는지
o.float=(X,Z)=>{const T=clock,h=wave(X,Z,T),e=.35,m=Math.min(innerWidth,innerHeight),k=1.7/Z;
 return{x:innerWidth/2+X*k*m,y:o.horizon()-(h-2.1)*k*m,s:k*m,tilt:Math.atan((wave(X+e,Z,T)-wave(X-e,Z,T))/(2*e)),lift:h}};
o.horizon=()=>innerHeight/2-hz(innerWidth,innerHeight)*Math.min(innerWidth,innerHeight);
// 풍경 바꾸기: 그림 세 장이 준비되면 부드럽게 넘어가요
const cache={};
const load=id=>cache[id]||(cache[id]=Promise.all(['dawn','rise','day'].map(async t=>{const im=new Image();im.src=`art/${id}_${t}.webp`;await im.decode();return im})).catch(e=>{delete cache[id];throw e}));
o.place=id=>{if(!VIEW[id])id='sea';o.at=id;if(!o.ok)return;
 load(id).then(im=>{if(o.at===id)next={im,id}}).catch(()=>{})};
o.ready=()=>o.ok?load(o.at).catch(()=>{}):Promise.resolve();
const swap=()=>{const{im,id}=next;next=null;shown=im;im.forEach((x,i)=>put('A'+i,x));const v=VIEW[id];view=[v.top||.65,...v.refl]};
const settle=()=>{if(next)swap();fade=shown?1:0};
// 소원마다 하늘이 달라요: 구름 자리, 구름 양, 노을빛
o.mood=text=>{if(!text){mood=[0,0,.2];return}let h=2166136261;for(const ch of text)h=Math.imul(h^ch.codePointAt(0),16777619)>>>0;mood=[h%997/19,((h>>>10)%100)/100*.13-.05,((h>>>17)%100)/100]};
o.text=k=>{txtCv=k;if(o.ok&&!gl.isContextLost())put('TXT',k)};
// 공유용 한 장면: 수평선을 올려 물 위에 글자 자리를 만들어요
o.CARD_HZ=.13;
o.paint=(ctx,w,h,time=21,sun=1,tx=1,k=1)=>{
 if(!o.ok||gl.isContextLost())return false;
 settle();draw(Math.round(w*k),Math.round(h*k),time,sun,tx,o.CARD_HZ);ctx.drawImage(cv,0,0,w,h);return true;
};
o.quality=()=>Math.min(1,scale/.75);
if(gl){try{build()}catch(e){o.ok=false;console.error(e)}
 cv.addEventListener('webglcontextlost',e=>e.preventDefault());
 cv.addEventListener('webglcontextrestored',()=>{try{build()}catch(e){o.ok=false}});}
if(!o.ok)document.body.style.background='linear-gradient(#16294a,#f0a060 60%,#33425c 64%,#0b1a2c)';
return o;
})();
