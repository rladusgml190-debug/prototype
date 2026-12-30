{
const $=id=>document.getElementById(id);
const PUBLIC='https://rladusgml190-debug.github.io/prototype/first-sun/';
const SUNRISE_MS=7000;            // 꾹 누르고 있어야 하는 시간
const PLACES=[['강릉 정동진',37.690,129.034],['울산 간절곶',35.359,129.361],['포항 호미곶',36.077,129.569],['부산 해운대',35.158,129.160],['제주 성산일출봉',33.458,126.943],['서울 남산',37.551,126.988],['여수 향일암',34.592,127.803],['당진 왜목마을',37.047,126.528]];
const IDEAS=['우리 가족 모두 건강하기','꿈꾸던 일이 이루어지기','나를 더 아껴 주기','좋은 사람들과 자주 웃기'];
const DAY=864e5,KST=324e5;
let place=PLACES[0],wish='',name='',got=false,view='',prog=0,holding=false,finished=false,parts=[],photo=null,blob=null,shot=0;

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
  const now=Date.now(),[,lat,lon]=place,first=sunrise(FIRST,lat,lon),today=kstDay(now);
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
function drawPlaces(){
  $('places').replaceChildren(...PLACES.map(p=>{
    const b=document.createElement('button');b.textContent=p[0];b.setAttribute('aria-pressed',p===place);
    b.onclick=()=>{place=p;drawPlaces();tick()};return b}));
  if(!navigator.geolocation||self!==top)return;
  const b=document.createElement('button');b.textContent='지금 있는 곳';
  b.onclick=()=>{b.textContent='찾는 중…';navigator.geolocation.getCurrentPosition(g=>{
      const la=g.coords.latitude,lo=g.coords.longitude;
      if(la<32||la>40||lo<123||lo>133){toast('지금은 한국 안에서만 알려 드릴 수 있어요');drawPlaces();return}
      const old=PLACES.findIndex(p=>p[3]);if(old>=0)PLACES.splice(old,1);
      place=['내 위치',la,lo,1];PLACES.unshift(place);drawPlaces();$('places').scrollLeft=0;tick()},
    ()=>{toast('위치를 확인하지 못했어요');drawPlaces()},{timeout:9000,maximumAge:6e5})};
  $('places').append(b);
}

/* ---------- 소원 링크: 내용은 주소의 # 뒤에만 있어 서버로 가지 않아요 ---------- */
const pack=o=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function unpack(s){try{
  const o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
  return typeof o.w==='string'&&o.w.trim()?{w:o.w.trim().slice(0,60),n:typeof o.n==='string'?o.n.trim().slice(0,12):''}:null}catch{return null}}
const link=()=>PUBLIC+'#w='+pack({w:wish,n:name});

/* ---------- 화면 ---------- */
let toastT;
function toast(t){$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('on'),2600)}
function show(v){
  view=v;document.body.dataset.view=v;
  for(const s of document.querySelectorAll('section'))s.hidden=s.id!==v;
}
function toPray(){
  prog=0;finished=false;holding=false;parts=[];blob=null;photo=null;shot++;
  $('wishText').textContent=got?'':wish;$('wishText').style.opacity=1;
  $('prayTitle').textContent=got?(name?name+'님의':'누군가의')+' 새해 소원이 도착했어요':'마음속으로 한 번 더 읽어 보세요';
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
function toWrite(){got=false;if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  $('wish').value=wish;$('name').value=name;count();show('write')}

const count=()=>{$('left').textContent=60-$('wish').value.length;$('ready').disabled=false};
$('wish').oninput=()=>{const t=$('wish');t.style.height='auto';t.style.height=t.scrollHeight+'px';count()};
$('ideas').append(...IDEAS.map(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>{$('wish').value=t;$('wish').oninput()};return b}));
$('start').onclick=()=>{toWrite();$('wish').focus()};
$('back').onclick=()=>show('home');
$('form').onsubmit=e=>{e.preventDefault();
  const w=$('wish').value.trim().replace(/\n{2,}/g,'\n');
  if(!w){toast('소원을 한 줄만 적어 주세요');$('wish').focus();return}
  wish=w;name=$('name').value.trim();document.activeElement?.blur();toPray()};
$('again').onclick=()=>{wish='';prog=0;toWrite();$('wish').oninput()};
$('reply').onclick=()=>{wish=name='';prog=0;toWrite();$('wish').oninput()};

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
  lx.clearRect(0,0,innerWidth,innerHeight);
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
  const goal=view==='pray'||view==='done'?prog*prog*(3-2*prog):0;
  Scene.sun+=(goal-Scene.sun)*Math.min(1,dt/(view==='pray'?160:700));
  if(!$('card').open)Scene.frame(now);
  light();requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){release();prev=0;Scene.pause()}});

/* ---------- 사진 한 장 ---------- */
const FONT='Pretendard,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
async function makeCard(){
  const id=++shot,W=1080,H=1920,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  try{await document.fonts.load('600 40px Pretendard',wish+name+'첫해 소원2027의')}catch{}
  if(id!==shot)return;
  if(photo){const k=Math.max(W/photo.width,H/photo.height),w=photo.width*k,h=photo.height*k;x.drawImage(photo,(W-w)/2,(H-h)/2,w,h);
    const g=x.createLinearGradient(0,0,0,H*.6);g.addColorStop(0,'#0a1022b0');g.addColorStop(1,'#0a102200');x.fillStyle=g;x.fillRect(0,0,W,H*.6)}
  else Scene.paint(x,W,H);
  x.fillStyle='#fff';x.shadowColor='#0a102280';x.shadowBlur=28;x.textBaseline='top';
  let s=92,ls;do{x.font=`600 ${s}px ${FONT}`;ls=lines(x,wish,W-192);s-=6}while(ls.length>5&&s>56);s+=6;
  let y=250;x.font=`500 40px ${FONT}`;x.fillText('2027년 첫해 소원',96,y);y+=92;
  x.font=`600 ${s}px ${FONT}`;for(const l of ls){x.fillText(l,96,y);y+=s*1.36}
  if(name){x.font=`500 42px ${FONT}`;x.fillText(name+'의 소원',96,y+26)}
  const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));
  if(id!==shot||!b)return;
  blob=b;URL.revokeObjectURL($('cardImg').src);$('cardImg').src=URL.createObjectURL(b);
}
const file=()=>new File([blob],'2027-첫해소원.jpg',{type:'image/jpeg'});
const canFile=()=>{try{return self===top&&!!blob&&!!navigator.canShare?.({files:[file()]})}catch{return false}};
$('image').onclick=async()=>{
  $('card').showModal();if(!blob)await makeCard();
  const y=canFile();$('cardShare').hidden=!y;
  $('cardHint').textContent=y?'넣은 사진은 휴대폰 밖으로 나가지 않아요':'사진을 길게 누르면 저장할 수 있어요'};
$('cardClose').onclick=()=>$('card').close();
$('card').onclose=()=>Scene.pause();
$('photo').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  const u=URL.createObjectURL(f),im=new Image();im.src=u;
  try{await im.decode();photo=im;await makeCard()}catch{toast('이 사진은 열 수 없어요. 다른 사진을 골라 주세요')}finally{URL.revokeObjectURL(u)}};
$('cardShare').onclick=async()=>{try{await navigator.share({files:[file()]})}catch(e){if(e.name!=='AbortError')toast('사진을 길게 눌러 저장해 주세요')}};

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
  if(o){got=true;wish=o.w;name=o.n;toPray()}else show('home');
}
addEventListener('hashchange',()=>{if(location.hash.startsWith('#w='))boot()});
drawPlaces();tick();setInterval(tick,1000);boot();requestAnimationFrame(loop);
}
