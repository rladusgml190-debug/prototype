// 바다 해돋이 장면. Scene.sun(0~1)이 해의 높이예요.
const Scene=(()=>{
const FS=`precision highp float;
uniform vec2 R;uniform float T,S,HZ,TX;uniform vec3 V;uniform float RED;uniform sampler2D ART,TXT;
vec3 art(vec2 q){vec2 u=vec2((q.x+1.)*.5,(q.y+.6)/1.5);return u.x<0.||u.x>1.||u.y>1.||u.y<0.?vec3(0.):texture2D(ART,u).rgb;}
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
 // 먼 풍경: 역광 실루엣에 아침 안개를 살짝
 vec3 a=art(refl<.5?q:vec2(q.x,max(q.y,.002)));
 float m=refl<.5?a.r:max(a.r,a.g);
 vec3 haze=mix(hor,mid,.35)*mix(.30,.36,day)+vec3(1.,.4,.12)*exp(-d*5.)*.10*dawn;
 c=mix(c,mix(vec3(.010,.013,.030),haze,.24*exp(-h*4.)+.07),m);
 c+=vec3(1.,.62,.28)*a.b*mix(1.5,.10,day);
 return c;
}
vec3 near(vec3 c,vec2 q){
 float g=art(q).g;if(g<.01)return c;
 vec2 to=normalize(vec2(0.,sunY()+.05)-q);
 float rim=clamp(g-art(q+to*.0045).g,0.,1.),day=smoothstep(.1,1.,S);
 float tx=.75+.5*fbm(q*90.);
 vec3 b=mix(vec3(.007,.010,.024),vec3(.030,.030,.046),day)*tx;
 b=mix(b,mix(vec3(.030,.006,.010),vec3(.150,.013,.012),day)*(.8+.2*tx)*(1.25-.85*smoothstep(-.06,.07,q.x-.315)),RED*step(.045,q.y+.05)*step(.2,q.x));
 b*=mix(.35,1.,g);
 b+=vec3(1.,.42,.15)*rim*mix(.05,.85,smoothstep(.1,.7,S))*exp(-length(q-vec2(0.,sunY()))*2.2)*1.5;
 return mix(c,b,smoothstep(0.,.3,g));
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
 c=near(c,q);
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
const tex={},put=(k,src)=>{gl.activeTexture(gl.TEXTURE0+(k==='ART'?0:1));gl.bindTexture(gl.TEXTURE_2D,tex[k]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)};
let artCv=null,txtCv=null,red=0,mood=[0,0,.2];
let loc,scale=.75,ms=16,frames=0,last=0;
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
 loc={};for(const k of['R','T','S','HZ','TX','V','RED','ART','TXT'])loc[k]=gl.getUniformLocation(p,k);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 for(const[i,k]of['ART','TXT'].entries()){gl.activeTexture(gl.TEXTURE0+i);tex[k]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex[k]);
  for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));gl.uniform1i(loc[k],i)}
 if(artCv)put('ART',artCv);if(txtCv)put('TXT',txtCv);
}
function draw(w,h,time,sun,tx=0,H=hz(w,h)){
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 gl.viewport(0,0,w,h);gl.uniform2f(loc.R,w,h);gl.uniform1f(loc.T,time);gl.uniform1f(loc.S,sun);gl.uniform1f(loc.HZ,H);
 gl.uniform1f(loc.TX,tx);gl.uniform1f(loc.RED,red);gl.uniform3fv(loc.V,mood);
 gl.drawArrays(gl.TRIANGLES,0,3);
}
const size=()=>{const d=Math.min(devicePixelRatio||1,2)*scale;return[Math.round(innerWidth*d),Math.round(innerHeight*d)]};
// 느린 휴대폰에서는 해상도를 스스로 낮춰요
o.frame=now=>{
 if(!o.ok||gl.isContextLost())return;
 if(last){ms+=(Math.min(now-last,200)-ms)*.08;if(++frames>40&&ms>27&&scale>.34){scale*=.82;frames=0;ms=16}}
 last=now;
 const[w,h]=size();draw(w,h,still?12:now/1000%3600,o.sun);
};
o.pause=()=>{last=0};
o.sunXY=()=>{const m=Math.min(innerWidth,innerHeight),y=-.13+.43*o.sun;
 return[innerWidth/2,innerHeight/2-(hz(innerWidth,innerHeight)+y)*m]};
o.horizon=()=>innerHeight/2-hz(innerWidth,innerHeight)*Math.min(innerWidth,innerHeight);
o.place=id=>{o.at=id;artCv=PLACES.art(id);red=id==='ganjeolgot'?1:0;if(o.ok&&!gl.isContextLost())put('ART',artCv)};
// 소원마다 하늘이 달라요: 구름 자리, 구름 양, 노을빛
o.mood=text=>{if(!text){mood=[0,0,.2];return}let h=2166136261;for(const ch of text)h=Math.imul(h^ch.codePointAt(0),16777619)>>>0;mood=[h%997/19,((h>>>10)%100)/100*.13-.05,((h>>>17)%100)/100]};
o.text=k=>{txtCv=k;if(o.ok&&!gl.isContextLost())put('TXT',k)};
// 공유용 한 장면: 수평선을 올려 물 위에 글자 자리를 만들어요
o.CARD_HZ=.13;
o.paint=(ctx,w,h,time=21,sun=1,tx=1,k=1)=>{
 if(!o.ok||gl.isContextLost())return false;
 draw(Math.round(w*k),Math.round(h*k),time,sun,tx,o.CARD_HZ);ctx.drawImage(cv,0,0,w,h);return true;
};
o.quality=()=>Math.min(1,scale/.75);
if(gl){try{build()}catch(e){o.ok=false;console.error(e)}
 cv.addEventListener('webglcontextlost',e=>e.preventDefault());
 cv.addEventListener('webglcontextrestored',()=>{try{build()}catch(e){o.ok=false}});}
if(!o.ok)document.body.style.background='linear-gradient(#16294a,#f0a060 60%,#33425c 64%,#0b1a2c)';
return o;
})();
