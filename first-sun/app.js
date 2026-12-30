{
const $=id=>document.getElementById(id);
const PUBLIC='https://rladusgml190-debug.github.io/prototype/first-sun/';
const SUNRISE_MS=7000;            // 꾹 누르고 있어야 하는 시간
const IDEAS=['우리 가족 모두 건강하기','꿈꾸던 일이 이루어지기','나를 더 아껴 주기','좋은 사람들과 자주 웃기'];
const DAY=864e5,KST=324e5;
let place=PLACES[0],here=null,wish='',name='',got=false,view='',prog=0,holding=false,finished=false,parts=[],photo=null,blob=null,shot=0,floated=null;

/* ---------- 해 뜨는 시각 (NOAA 계산식) ---------- */
function sunrise(dayUTC,lat,lon){          // dayUTC: 한국 날짜 0시를 UTC 숫자로 나타낸 값
  const r=Math.PI/180;let t=dayUTC-2*36e5;  // 첫 추정: 그날 07시(KST)
  for(let i=0;i<3;i++){
    const jc=(t/DAY+2440587.5-2451545)/36525;
    const L=(280.46646+jc*(36000.76983+jc*.0003032))%360,M=357.52911+jc*(35999.05029-.0001537*jc);
    const e=.016708634-jc*(.000042037+.0000001267*jc);
    const C=Math.sin(M*r)*(1.914602-jc*(.004817+.000014*jc))+Math.sin(2*M*r)*(.019993-.000101*jc)+Math.sin(3*M*r)*.000289;
    const om=(125.04-1934.136*jc)*r,lam=(L+C-.00569-.00478*Math.sin(om))*r;
    const ob=(23.439291-jc*.0130042+.00256*Math.cos(om))*r,dec=Math.asin(Math.sin(ob)*Math.sin(lam));
    const y=Math.tan(ob/2)**2;
    const eq=4/r*(y*Math.sin(2*L*r)-2*e*Math.sin(M*r)+4*e*y*Math.sin(M*r)*Math.cos(2*L*r)-.5*y*y*Math.sin(4*L*r)-1.25*e*e*Math.sin(2*M*r));
    const c=Math.cos(90.833*r)/(Math.cos(lat*r)*Math.cos(dec))-Math.tan(lat*r)*Math.tan(dec);
    if(Math.abs(c)>1)return NaN;
    t=dayUTC+(720-4*(lon+Math.acos(c)/r)-eq)*6e4;
  }
  return t;
}
const kstDay=ms=>Math.floor((ms+KST)/DAY)*DAY;
const hhmm=ms=>{const d=new Date(Math.floor((ms+KST)/6e4+.5)*6e4);return String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')};
const FIRST=Date.UTC(2027,0,1);
function tick(){
  const now=Date.now(),{lat,lon}=place,first=sunrise(FIRST,lat,lon),today=kstDay(now);
  let at=first,label='2027년 1월 1일 해 뜨는 시각',text;
  if(now>=first&&today===FIRST)text='2027년 첫 해가 떠올랐어요';
  else{
    if(now>=first){at=sunrise(today,lat,lon);label='오늘 해 뜨는 시각';if(now>=at){at=sunrise(today+DAY,lat,lon);label='내일 해 뜨는 시각'}}
    const m=Math.ceil((at-now)/6e4),d=Math.floor(m/1440),h=Math.floor(m/60)%24;
    text='해가 뜨기까지 '+[d&&d+'일',h&&h+'시간',m%60&&m%60+'분'].filter(Boolean).join(' ');
  }
  $('whenLabel').textContent=label;
  $('when').textContent=isNaN(at)?'--:--':hhmm(at);
  $('count').textContent=isNaN(at)?'이 위치의 시각은 계산할 수 없어요':text;
}
function setPlace(p){place=p;Scene.place(p.id)}
function drawPlaces(){
  $('places').replaceChildren(...(here?[here]:[]).concat(PLACES).map(p=>{
    const b=document.createElement('button');b.textContent=p.name;b.setAttribute('aria-pressed',p===place);
    b.onclick=()=>{setPlace(p);drawPlaces();tick()};return b}));
  if(!navigator.geolocation||self!==top)return;
  const b=document.createElement('button');b.textContent='지금 있는 곳';
  b.onclick=()=>{b.textContent='찾는 중…';navigator.geolocation.getCurrentPosition(g=>{
      const lat=g.coords.latitude,lon=g.coords.longitude;
      if(lat<32||lat>40||lon<123||lon>133){toast('지금은 한국 안에서만 알려 드릴 수 있어요');drawPlaces();return}
      // 명소 5km 안이면 그곳의 풍경을 보여 줘요
      const near=PLACES.find(p=>Math.hypot((p.lat-lat)*111,(p.lon-lon)*89)<5);
      here={id:near?near.id:'sea',name:near?near.name+' (지금 여기)':'지금 있는 곳',lat,lon};
      setPlace(here);drawPlaces();$('places').scrollLeft=0;tick()},
    ()=>{toast('위치를 확인하지 못했어요');drawPlaces()},{timeout:9000,maximumAge:6e5})};
  $('places').append(b);
}
const placeName=id=>PLACES.find(p=>p.id===id)?.name||'어느 바다';
const placeOf=id=>PLACES.find(p=>p.id===id)||{...PLACES[0],id:'sea',name:'어느 바다'};

/* ---------- 소원 링크: 내용은 주소의 # 뒤에만 있어 서버로 가지 않아요 ---------- */
const pack=o=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function unpack(s){try{
  const o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
  return typeof o.w==='string'&&o.w.trim()?{w:o.w.trim().slice(0,60),n:typeof o.n==='string'?o.n.trim().slice(0,12):'',p:typeof o.p==='string'?o.p:'sea'}:null}catch{return null}}
const link=()=>PUBLIC+'#w='+pack({w:wish,n:name,p:place.id});

/* ---------- 화면 ---------- */
let toastT;
function toast(t){$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('on'),2600)}
function show(v){
  view=v;document.body.dataset.view=v;
  for(const s of document.querySelectorAll('section'))s.hidden=s.id!==v;
}
function toPray(){
  prog=0;finished=false;holding=false;parts=[];blob=null;clip=null;photo=null;shot++;
  floated=null;$('float').textContent='이 바다에 등불로 띄우기';$('float').disabled=false;Scene.mood(wish);
  $('wishText').textContent=got?'':wish;$('wishText').style.opacity=1;
  $('prayTitle').textContent=got?(place.id==='sea'?'':place.name+'에서 ')+(name?name+'님의':'누군가의')+' 소원이 도착했어요':'마음속으로 한 번 더 읽어 보세요';
  $('holdHint').textContent=got?'꾹 누르고 있으면 해가 뜨고 소원이 보여요':'꾹 누르고 있으면 해가 떠올라요';
  $('ring').style.strokeDasharray='0 200';
  show('pray');
}
function finish(){
  finished=true;holding=false;$('hold').classList.remove('on');navigator.vibrate?.(60);
  $('doneTitle').textContent=got?'함께 빌어 주세요':'소원이 첫 해에 닿았어요';
  $('doneWish').textContent=wish;$('doneName').textContent=name?name+'의 소원':'';
  $('mine').hidden=got;$('reply').hidden=!got;
  setTimeout(()=>{show('done');if(!got)setTimeout(makeCard,900)},900);
}
function toWrite(){got=false;Scene.mood('');if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  $('wish').value=wish;$('name').value=name;count();show('write')}

const count=()=>{$('left').textContent=60-$('wish').value.length;$('ready').disabled=false};
$('wish').oninput=()=>{const t=$('wish');t.style.height='auto';t.style.height=t.scrollHeight+'px';count()};
$('ideas').append(...IDEAS.map(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>{$('wish').value=t;$('wish').oninput()};return b}));
$('start').onclick=()=>{toWrite();$('wish').focus()};
$('back').onclick=()=>{Scene.mood('');show('home')};
$('form').onsubmit=e=>{e.preventDefault();
  const w=$('wish').value.trim().replace(/\n{2,}/g,'\n');
  if(!w){toast('소원을 한 줄만 적어 주세요');$('wish').focus();return}
  wish=w;name=$('name').value.trim();document.activeElement?.blur();toPray()};
$('again').onclick=()=>{wish='';prog=0;toWrite();$('wish').oninput()};
$('reply').onclick=()=>{wish=name='';prog=0;if(place.id==='sea')setPlace(PLACES[0]);drawPlaces();tick();toWrite();$('wish').oninput()};

/* ---------- 꾹 누르기 ---------- */
const hold=$('hold');
const press=()=>{if(view!=='pray'||finished)return;holding=true;hold.classList.add('on');if(!got&&!parts.length)scatter();
  $('holdHint').textContent='그대로, 해가 떠오르고 있어요'};
const release=()=>{if(!holding)return;holding=false;hold.classList.remove('on');$('holdHint').textContent='조금만 더 꾹 눌러 주세요'};
hold.onpointerdown=e=>{e.preventDefault();try{hold.setPointerCapture(e.pointerId)}catch{}press()};
hold.onpointerup=hold.onpointercancel=hold.onblur=release;
hold.oncontextmenu=e=>e.preventDefault();
hold.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
hold.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();press()}};
hold.onkeyup=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();release()}};
// 화면 읽기 도구처럼 꾹 누를 수 없는 경우엔 한 번 눌러도 돼요
hold.onclick=e=>{if(e.detail===0&&!holding)press()};

/* ---------- 글씨가 빛이 되어 해로 날아가기 ---------- */
const lc=$('light'),lx=lc.getContext('2d');
function fit(){const d=Math.min(devicePixelRatio||1,2);lc.width=innerWidth*d;lc.height=innerHeight*d;lx.setTransform(d,0,0,d,0,0)}
addEventListener('resize',fit);fit();
function lines(ctx,text,max){
  const out=[];
  for(const para of text.split('\n')){let cur='';
    for(const word of para.split(/(?<= )/)){
      if(ctx.measureText((cur+word).trimEnd()).width<=max){cur+=word;continue}
      if(cur.trim())out.push(cur.trim());cur='';
      for(const ch of word){if(ctx.measureText(cur+ch).width>max){out.push(cur);cur=''}cur+=ch}
    }
    out.push(cur.trim())}
  return out;
}
function scatter(){
  const el=$('wishText'),b=el.getBoundingClientRect(),cs=getComputedStyle(el),lh=parseFloat(cs.lineHeight);
  const c=document.createElement('canvas');c.width=Math.ceil(b.width);c.height=Math.ceil(b.height)+8;
  const x=c.getContext('2d',{willReadFrequently:true});x.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;x.textBaseline='middle';x.fillStyle='#fff';
  if('letterSpacing' in x)x.letterSpacing=cs.letterSpacing;
  lines(x,wish,b.width).forEach((l,i)=>x.fillText(l,0,lh*(i+.5)));
  const px=x.getImageData(0,0,c.width,c.height).data,all=[];
  for(let j=0;j<c.height;j+=2)for(let i=0;i<c.width;i+=2)if(px[(j*c.width+i)*4+3]>120)all.push([i,j]);
  const keep=Math.min(1,1500/all.length);
  parts=all.filter(()=>Math.random()<keep).map(([i,j])=>({x:b.left+i,y:b.top+j,
    s:.06+.5*(i/c.width*.6+Math.random()*.4),l:.26+Math.random()*.14,a:Math.random()*6.3,w:12+Math.random()*46,r:.7+Math.random()*1.1}));
}
function light(){
  lx.clearRect(0,0,innerWidth,innerHeight);lanterns();
  if(view!=='pray'||!parts.length)return;
  const[sx,sy]=Scene.sunXY();
  $('wishText').style.opacity=Math.max(0,1-prog/.42);
  lx.globalCompositeOperation='lighter';
  for(const p of parts){
    const k=(prog-p.s)/p.l;if(k<=0||k>=1)continue;
    const e=k*k*(3-2*k),sw=Math.sin(k*3.1416)*p.w;
    const x=p.x+(sx-p.x)*e+Math.cos(p.a+k*4)*sw,y=p.y+(sy-p.y)*e+Math.sin(p.a+k*3)*sw*.7-Math.sin(k*3.1416)*24;
    const a=Math.min(1,k*8)*(1-k**6);
    lx.fillStyle=`rgba(255,${225-60*k|0},${185-110*k|0},${a*.9})`;lx.beginPath();lx.arc(x,y,p.r*(1-.4*k),0,7);lx.fill();
    lx.fillStyle=`rgba(255,170,80,${a*.13})`;lx.beginPath();lx.arc(x,y,p.r*4,0,7);lx.fill();
  }
  lx.globalCompositeOperation='source-over';
}

/* ---------- 바다에 뜬 소원 등불 ---------- */
const DB='https://neoisnzhuilcfqrgnewy.supabase.co/rest/v1/rpc/',KEY='sb_publishable_4m1qpPaiR2k_yotXySvWiw_8jH5xh4V';
let dev='';try{dev=localStorage.fsDev||''}catch{}
if(dev.length<20){dev=crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');try{localStorage.fsDev=dev}catch{}}
async function rpc(fn,args={}){
  const r=await fetch(DB+fn,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_dev:dev,...args})});
  const j=await r.json().catch(()=>null);if(!r.ok)throw Error(j?.message||'net');return j}
let wishes=[],total=0,at=0;
const spot=id=>{let h=7;for(const ch of id)h=(h*31+ch.charCodeAt(0))>>>0;return{u:(h%1009)/1009-.5,z:((h>>>9)%997)/997,a:(h>>>5)%628/100}};
const LAMP=new Image();LAMP.src='art/lantern.webp';
async function load(){try{const j=await rpc('fs_feed');wishes=j.wishes.map(w=>({...w,...spot(w.id),born:0}));total=j.total}catch{wishes=[];total=0}label()}
function label(){$('others').hidden=!wishes.length;$('others').textContent=`바다에 뜬 소원 ${total.toLocaleString()}개 보기`}
// 등불 하나하나가 바다 위 실제 자리(가로 X, 거리 Z)에 있어서 물결 높이와 기울기를 그대로 타요
const canSee=()=>view==='home'||view==='done'||view==='sea2';
function place3d(w,t){
  const born=w.born?Math.min(1,(performance.now()-w.born)/7000):1,e=born*(2-born);
  const far=14+42*(w.mine?.09+w.z*.10:w.z**1.5),Z=w.born?6.2+(far-6.2)*e:far+Math.sin(t*.05+w.a)*.5;
  const half=Z/1.7*Math.min(.5*innerWidth/Math.min(innerWidth,innerHeight),.9)*.90;
  const X=(w.born?w.u*e:w.u)*2*half+Math.sin(t*.11+w.a)*.28+Math.sin(t*.043+w.a*2)*.35;
  return[X,Z]}
function lanterns(){
  for(const w of wishes)w.at=null;
  if(!wishes.length||!canSee())return;
  const t=Scene.still?0:performance.now()/1000,cur=view==='sea2'?wishes[at]:null,day=Math.min(1,Scene.sun*1.2);
  const L=wishes.map(w=>{const[X,Z]=place3d(w,t);return{w,Z,p:Scene.float(X,Z)}}).sort((a,b)=>b.Z-a.Z);
  for(const{w,p}of L){
    const on=w===cur,S=Math.max(9,p.s*.62)*(on?1.25:1),flick=.9+.07*Math.sin(t*7+w.a*9)+.05*Math.sin(t*11.3+w.a*4),x=p.x,y=p.y;
    w.at=[x,y-S*.5,S];
    const tilt=Math.max(-.32,Math.min(.32,p.tilt*1.5))+Math.sin(t*1.3+w.a)*.025;
    lx.globalCompositeOperation='lighter';
    const G=(gx,gy,r,a)=>{const g=lx.createRadialGradient(gx,gy,0,gx,gy,r);g.addColorStop(0,`rgba(255,160,70,${a})`);g.addColorStop(.35,`rgba(255,112,36,${a*.32})`);g.addColorStop(1,'rgba(255,90,20,0)');lx.fillStyle=g;lx.beginPath();lx.arc(gx,gy,r,0,7);lx.fill()};
    G(x,y-S*.45,S*(on?3.4:2.3),(on?.62:.40)*flick*(1-.55*day));
    // 물에 비친 불빛: 물결에 따라 끊어지고 흔들려요
    for(let i=0;i<9;i++){const k=i/9,wob=Math.sin(t*2.1+i*1.9+w.a)*S*.16*(.4+k)+tilt*S*k*.8;
      lx.fillStyle=`rgba(255,${158-46*k|0},${74-34*k|0},${(.42*(1-k)*(.65+.35*Math.sin(t*3.1+i*2.3+w.a)))*flick*(1-.4*day)})`;lx.beginPath();lx.ellipse(x+wob,y+S*(.10+i*.15),S*(.36-.20*k),S*.045,0,0,7);lx.fill()}
    lx.globalCompositeOperation='source-over';
    if(LAMP.complete&&LAMP.naturalWidth){lx.save();lx.translate(x,y);lx.rotate(tilt);lx.globalAlpha=Math.min(1,.90+.1*flick);const h=S*1.62;lx.drawImage(LAMP,-h/2,-h*.86,h,h);lx.restore();
      // 앞쪽 물결이 바닥을 살짝 적셔요
      lx.fillStyle=`rgba(${20+60*day|0},${22+46*day|0},${44+30*day|0},.55)`;lx.beginPath();lx.ellipse(x,y+S*.17,S*.52,S*.075,tilt*.5,0,7);lx.fill()}
  }
}
// 등불을 누르면 그 소원이 열려요
function lampAt(x,y){let best=null,bd=1e9;for(const w of wishes)if(w.at){const d=Math.hypot(w.at[0]-x,(w.at[1]-y)*.9)-w.at[2]*.4;if(d<bd){bd=d;best=w}}return bd<26?best:null}
addEventListener('click',e=>{
  if(!canSee()||$('card').open||e.target.closest('button,input,textarea,label,a,dialog'))return;
  const w=lampAt(e.clientX,e.clientY);if(!w)return;
  at=wishes.indexOf(w);if(view!=='sea2'){from=view;show('sea2')}drawWish()});
addEventListener('pointermove',e=>{if(e.pointerType==='mouse')document.body.style.cursor=canSee()&&!$('card').open&&lampAt(e.clientX,e.clientY)?'pointer':''});
function drawWish(){
  const w=wishes[at];if(!w){$('close2').onclick();return}
  $('oPlace').textContent=placeName(w.place)+(w.mine?'에서 띄운 내 소원':'에서 띄운 소원');$('oWish').textContent=w.body;
  $('oCount').textContent=w.prayers?`${w.prayers}명이 함께 빌었어요`:'아직 함께 빈 사람이 없어요';
  $('pray2').textContent=w.prayed?'함께 빌었어요':'함께 빌어 주기';$('pray2').disabled=w.prayed;
  $('flag').textContent=w.mine?'내 소원 거두기':'불편한 글이에요 (신고)';$('next').disabled=wishes.length<2;
  if(w.place!==Scene.at)Scene.place(w.place)}
$('others').onclick=()=>{from='home';at=0;show('sea2');drawWish()};
const step=n=>{if(wishes.length>1){at=(at+n+wishes.length)%wishes.length;drawWish()}};
$('next').onclick=()=>step(1);
let sx=0,sy=0;$('sea2').addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
$('sea2').addEventListener('touchend',e=>{const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx<0?1:-1)});
let from='home';
$('close2').onclick=()=>{if(from==='done'){from='home';if(!floated)$('float').textContent='이 바다에 등불로 띄우기';Scene.place(place.id);show('done');return}
  if(got||place.id==='sea'&&place!==here)place=PLACES[0];Scene.place(place.id);prog=0;Scene.mood('');show('home');label()};
$('pray2').onclick=async()=>{const w=wishes[at];$('pray2').disabled=true;
  try{w.prayers=await rpc('fs_pray',{p_id:w.id});w.prayed=true}catch{toast('지금은 전하지 못했어요. 잠시 뒤에 다시 눌러 주세요')}if(wishes[at]===w)drawWish()};
$('flag').onclick=async()=>{const w=wishes[at];$('flag').disabled=true;
  try{await rpc(w.mine?'fs_delete':'fs_report',{p_id:w.id});wishes=wishes.filter(x=>x!==w);total=Math.max(0,total-1);at=wishes.length?at%wishes.length:0;
    if(floated===w.id)floated=null;toast(w.mine?'소원을 거두었어요':'신고했어요. 이 소원은 이제 보이지 않아요');drawWish()}
  catch{toast('지금은 처리하지 못했어요. 잠시 뒤에 다시 눌러 주세요')}$('flag').disabled=false};
const WHY={personal_info:'전화번호나 링크가 있는 소원은 띄울 수 없어요',bad_words:'누군가 불편할 수 있는 말이 있어서 띄우지 않았어요',too_fast:'조금 쉬었다가 다시 띄워 주세요'};
$('float').onclick=async()=>{const b=$('float');
  if(floated){from='done';at=Math.max(0,wishes.findIndex(w=>w.id===floated));show('sea2');drawWish();return}
  b.disabled=true;const w=wish,p=place.id;
  try{const id=await rpc('fs_post',{p_body:w,p_place:p});floated=id;wishes.unshift({id,body:w.replace(/\s+/g,' '),place:p,mine:true,prayers:0,prayed:false,...spot(id),born:performance.now()});total++;
    b.textContent='내 등불 보러 가기';if(view==='done'){from='done';at=0;show('sea2');drawWish()}toast('등불이 되어 바다로 나아가요. 등불을 누르면 소원이 보여요')}
  catch(e){toast(WHY[e.message]||'지금은 띄우지 못했어요. 잠시 뒤에 다시 눌러 주세요')}b.disabled=false};

/* ---------- 매 프레임 ---------- */
let prev=0;
function loop(now){
  const dt=Math.min(now-(prev||now),60);prev=now;
  if(view==='pray'&&!finished){
    prog=holding?Math.min(1,prog+dt/SUNRISE_MS):Math.max(0,prog-dt/SUNRISE_MS*.35);
    $('ring').style.strokeDasharray=prog*100+' 200';
    if(prog===0&&!holding&&parts.length){parts=[];$('wishText').style.opacity=1}
    if(prog>=1)finish();
  }
  const goal=view==='sea2'?.13:view==='pray'||view==='done'?prog*prog*(3-2*prog):0;
  Scene.sun+=(goal-Scene.sun)*Math.min(1,dt/(view==='pray'?160:700));
  if(!$('card').open)Scene.frame(now);
  light();requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){release();prev=0;Scene.pause()}});

/* ---------- 사진 한 장 ---------- */
const FONT='Pretendard,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const W=1080,H=1920;
// 물 위에 새길 글씨. 초록 채널은 글씨 둘레를 살짝 어둡게 해서 잘 읽히게 해요
function waterText(){
  const k=document.createElement('canvas');k.width=k.height=1024;const x=k.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,1024,1024);
  let s=236,ls;do{s-=6;x.font=`700 ${s}px ${FONT}`;ls=lines(x,wish,1000)}while((ls.length*s*1.22>1000||ls.length>6)&&s>60);
  const lh=Math.min(s*1.32,1010/ls.length),y0=Math.max(0,(1010-lh*ls.length)*.32);
  x.textAlign='center';x.textBaseline='middle';x.globalCompositeOperation='lighter';
  const put=()=>ls.forEach((l,i)=>x.fillText(l,512,y0+lh*(i+.5)));
  x.fillStyle='#0f0';x.shadowColor='#0f0';x.shadowBlur=46;put();put();x.shadowBlur=0;x.shadowColor='transparent';x.fillStyle='#f00';put();
  Scene.text(k)}
function caption(x){
  x.save();x.fillStyle='#fff';x.shadowColor='#0a102280';x.shadowBlur=24;x.textBaseline='top';x.textAlign='left';
  const pl=place.id==='sea'?'':place.name.replace(' (지금 여기)','');
  x.font=`600 64px ${FONT}`;x.fillText('2027년 첫해 소원',84,150);
  x.font=`500 40px ${FONT}`;x.fillText([pl,hhmm(sunrise(FIRST,place.lat,place.lon))+' 해돋이',name&&name+'의 소원'].filter(Boolean).join('  ·  '),86,238);x.restore()}
async function makeCard(){
  const id=++shot,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');blob=null;
  try{await Promise.all([600,700,500].map(w=>document.fonts.load(w+' 40px Pretendard',wish+name+place.name+'첫해 소원2027년의:해돋이·')))}catch{}
  if(id!==shot)return;
  let sea=!photo;if(sea){waterText();await Scene.ready();if(id!==shot)return;sea=Scene.paint(x,W,H)}
  if(!sea){
    if(photo){const k=Math.max(W/photo.width,H/photo.height),w=photo.width*k,h=photo.height*k;x.drawImage(photo,(W-w)/2,(H-h)/2,w,h)}
    else{const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#16294a');g.addColorStop(.42,'#f0a060');g.addColorStop(.44,'#33425c');g.addColorStop(1,'#0b1a2c');x.fillStyle=g;x.fillRect(0,0,W,H)}
    const g=x.createLinearGradient(0,H*.45,0,H);g.addColorStop(0,'#0a102200');g.addColorStop(1,'#0a1022c0');x.fillStyle=g;x.fillRect(0,0,W,H);
    // 직접 찍은 사진 위에는 햇빛색 글씨로
    let s=118,ls;do{s-=6;x.font=`700 ${s}px ${FONT}`;ls=lines(x,wish,W-168)}while(ls.length>5&&s>56);
    x.textBaseline='alphabetic';x.fillStyle='#fff';x.shadowColor='#ff9a3cb0';x.shadowBlur=40;ls.forEach((l,i)=>x.fillText(l,84,H-150-(ls.length-1-i)*s*1.34));
  }
  caption(x);
  const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));
  if(id!==shot||!b)return;
  blob=b;URL.revokeObjectURL($('cardImg').src);$('cardImg').src=URL.createObjectURL(b);still();
}
let clip=null,filming=false;
function still(){clip=null;const v=$('cardVid');v.pause();v.hidden=true;if(v.src){URL.revokeObjectURL(v.src);v.removeAttribute('src')}$('cardImg').hidden=false;$('film').hidden=!!photo||!canFilm();face()}
const file=()=>clip?new File([clip],'2027-첫해소원.'+(clip.type.includes('mp4')?'mp4':'webm'),{type:clip.type.split(';')[0]}):new File([blob],'2027-첫해소원.jpg',{type:'image/jpeg'});
const canFile=()=>{try{return self===top&&!!(clip||blob)&&!!navigator.canShare?.({files:[file()]})}catch{return false}};
function face(){const y=canFile(),k=clip?'영상':'사진';$('cardShare').textContent=k+(y?' 공유하기':' 내려받기');$('cardShare').hidden=!y&&self!==top;
  $('cardHint').textContent=photo?'넣은 사진은 휴대폰 밖으로 나가지 않아요':`${k}을 길게 눌러도 저장할 수 있어요`}
$('image').onclick=async()=>{$('card').showModal();if(blob)still();else await makeCard()};
$('cardClose').onclick=()=>$('card').close();
$('card').onclose=()=>{filming=false;$('cardVid').pause();Scene.pause()};
$('photo').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||filming)return;
  const u=URL.createObjectURL(f),im=new Image();im.src=u;
  try{await im.decode();photo=im;await makeCard()}catch{toast('이 사진은 열 수 없어요. 다른 사진을 골라 주세요')}finally{URL.revokeObjectURL(u)}};
$('cardShare').onclick=async()=>{
  if(canFile()){try{await navigator.share({files:[file()]})}catch(e){if(e.name!=='AbortError')toast('길게 눌러 저장해 주세요')}return}
  const f=file(),a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9999)};

/* ---------- 해 뜨는 영상: 해가 뜨면서 소원이 물결에 한 줄씩 새겨져요 ---------- */
const MIME=['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp9','video/webm'];
const mime=()=>typeof MediaRecorder!=='undefined'&&MIME.find(t=>MediaRecorder.isTypeSupported(t));
const canFilm=()=>Scene.ok&&!!HTMLCanvasElement.prototype.captureStream&&!!mime();
$('film').onclick=async()=>{
  if(filming)return;filming=true;const b=$('film'),VW=720,VH=1280,LEN=8500;
  for(const i of['cardShare','photo'])$(i).disabled=true;b.disabled=true;
  const c=document.createElement('canvas');c.width=VW;c.height=VH;const x=c.getContext('2d');
  // 만드는 동안에도 그 장면이 보여요
  c.id='live';c.style.cssText='display:block;margin:0 auto 12px;max-width:100%;border-radius:16px;aspect-ratio:9/16;height:'+$('cardImg').clientHeight+'px';$('cardImg').hidden=true;$('cardImg').after(c);
  let ok=false;
  try{
    waterText();await Scene.ready();const q=Scene.quality();
    const shotAt=ms=>{const e=Math.min(1,Math.max(0,(ms-300)/4900)),sun=e*e*(3-2*e),tx=Math.min(1,Math.max(0,(ms-2600)/2900));
      Scene.paint(x,VW,VH,21+ms/1000,sun,tx,q);x.save();x.scale(VW/W,VW/W);caption(x);x.restore()};
    shotAt(0);
    const rec=new MediaRecorder(c.captureStream(30),{mimeType:mime(),videoBitsPerSecond:8e6}),got=[];
    rec.ondataavailable=e=>e.data.size&&got.push(e.data);
    const end=new Promise((r,j)=>{rec.onstop=r;rec.onerror=j});rec.start(500);const t0=performance.now();
    await new Promise(r=>{const f=()=>{const ms=performance.now()-t0;if(!filming||ms>=LEN)return r();shotAt(ms);b.textContent=`해를 띄우는 중… ${Math.ceil((LEN-ms)/1000)}초`;requestAnimationFrame(f)};f()});
    rec.stop();await end;
    if(filming&&got.length){clip=new Blob(got,{type:rec.mimeType||mime()});const v=$('cardVid');v.src=URL.createObjectURL(clip);v.hidden=false;v.play().catch(()=>{});ok=true}
  }catch(e){console.error(e);toast('이 휴대폰에서는 영상을 만들지 못했어요. 사진으로 나눠 주세요')}
  c.remove();filming=false;for(const i of['cardShare','photo'])$(i).disabled=false;b.disabled=false;b.textContent='해 뜨는 영상으로 만들기';
  if(ok){b.hidden=true;face()}else still()};

/* ---------- 링크 보내기 ---------- */
async function copy(t){
  try{await navigator.clipboard.writeText(t);return true}catch{}
  const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.append(a);a.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();return ok}
$('send').onclick=async()=>{
  const url=link(),text=(name?name+'의':'나의')+' 새해 소원이에요. 꾹 눌러서 해를 띄워 주세요.';
  if(self===top&&navigator.share){try{await navigator.share({title:'첫해 소원',text,url});return}catch(e){if(e.name==='AbortError')return}}
  toast(await copy(text+'\n'+url)?'링크를 복사했어요. 대화창에 붙여 넣어 주세요':'이 화면에서는 복사할 수 없어요')};

/* ---------- 시작 ---------- */
function boot(){
  const m=location.hash.match(/^#w=([\w-]{1,1200})$/),o=m&&unpack(m[1]);
  if(o){got=true;wish=o.w;name=o.n;setPlace(placeOf(o.p));toPray()}else{setPlace(place);show('home')}
}
addEventListener('hashchange',()=>{if(location.hash.startsWith('#w='))boot()});
boot();drawPlaces();tick();setInterval(tick,1000);load();requestAnimationFrame(loop);
}
