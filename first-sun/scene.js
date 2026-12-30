// 바다 해돋이 장면. Scene.sun(0~1)이 해의 높이예요.
const Scene=(()=>{
const FS=`precision highp float;
uniform vec2 R;uniform float T,S,HZ;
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
 vec3 mid=mix(vec3(.03,.045,.12),vec3(.115,.120,.215),day);
 vec3 hor=mix(vec3(.17,.075,.08),vec3(.68,.175,.055),max(day,dawn*.55));
 vec3 c=mix(mid,zen,smoothstep(.12,1.15,h));
 c=mix(hor,c,smoothstep(-.02,.42,h+.05*abs(q.x)));
 float side=exp(-q.x*q.x*1.3);
 c+=vec3(1.,.36,.10)*exp(-h*9.)*side*mix(.13,.30,dawn);
 c+=vec3(1.,.37,.10)*exp(-d*4.4)*mix(.05,.50,dawn);
 c+=vec3(1.,.55,.20)*exp(-d*15.)*1.15*dawn;
 // 구름: 원근이 있는 얇은 층
 vec2 cp=vec2(q.x/(h+.16),1./(h+.16));
 float n=fbm(cp*vec2(1.0,1.9)+vec2(T*.006,3.7));
 float n2=fbm(cp*vec2(2.6,4.6)+vec2(T*.010,9.1));
 float cl=smoothstep(.47,.76,n*.72+n2*.36)*smoothstep(.015,.12,h);
 float bank=fbm(vec2(q.x*1.7+T*.003,h*15.+2.));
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
  // 수평선 물안개
  float fog=1.-exp(-t*.0022);
  c=mix(c,sky(vec2(q.x,.004),1.),fog*.8);
 }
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
let loc,scale=.75,ms=16,frames=0,last=0,busy=false;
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
 loc={};for(const k of['R','T','S','HZ'])loc[k]=gl.getUniformLocation(p,k);
}
function draw(w,h,time,sun){
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 gl.viewport(0,0,w,h);gl.uniform2f(loc.R,w,h);gl.uniform1f(loc.T,time);gl.uniform1f(loc.S,sun);gl.uniform1f(loc.HZ,hz(w,h));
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
// 공유 사진용으로 한 장 그려서 ctx에 옮겨요
o.paint=(ctx,w,h)=>{
 if(!o.ok||gl.isContextLost()){const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#16294a');g.addColorStop(.6,'#f0a060');g.addColorStop(.64,'#33425c');g.addColorStop(1,'#0b1a2c');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);return}
 draw(w,h,21,1);ctx.drawImage(cv,0,0,w,h);
};
if(gl){try{build()}catch(e){o.ok=false;console.error(e)}
 cv.addEventListener('webglcontextlost',e=>e.preventDefault());
 cv.addEventListener('webglcontextrestored',()=>{try{build()}catch(e){o.ok=false}});}
if(!o.ok)document.body.style.background='linear-gradient(#16294a,#f0a060 60%,#33425c 64%,#0b1a2c)';
return o;
})();
