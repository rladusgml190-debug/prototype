// 해돋이 명소의 풍경. 좌표는 수평선이 y=0, 화면 폭이 1(가운데 x=0)이에요.
// 색 채널: 빨강=먼 풍경, 초록=가까운 풍경, 파랑=불빛
const PLACES=(()=>{
let c,seed;
const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const n1=x=>{const h=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s)},i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return h(i)*(1-u)+h(i+1)*u};
const fr=(x,o=5)=>{let a=.5,s=0;for(let i=0;i<o;i++){s+=a*(n1(x)-.5);x=x*2.1+5.3;a*=.55}return s};
const FAR='#f00',NEAR='#0f0',LIT='#00f';
const col=k=>{c.fillStyle=c.strokeStyle=k};
const poly=p=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()};
const box=(x,y,w,h)=>c.fillRect(x,y,w,h);
const dot=(x,y,r,ry=r)=>{c.beginPath();c.ellipse(x,y,r,ry,0,0,7);c.fill()};
const line=(w,...p)=>{c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()};
// 굵기가 변하는 곡선 (손가락, 나무줄기)
const limb=(p0,p1,p2,r0,r1)=>{for(let i=0;i<=40;i++){const t=i/40,u=1-t;dot(u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0],u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1],r0+(r1-r0)*t)}};
const ridge=(x0,x1,f,base=-.004)=>{const p=[[x0,base]];for(let x=x0;x<=x1;x+=.0015)p.push([x,Math.max(base,f(x))]);p.push([x1,base]);poly(p)};
const hump=(x,a,b,k=1)=>{const t=(x-a)/(b-a);return t<=0||t>=1?0:Math.sin(Math.PI*t)**k};
// 바위 해안: 아래쪽 가장자리도 울퉁불퉁하게
const shore=(x0,x1,top,bot,s=0)=>{const a=[],b=[];for(let x=x0;x<=x1;x+=.002){a.push([x,top(x)+fr(x*42+s)*.014]);b.unshift([x,bot(x)+fr(x*60+s+9)*.012])}poly(a.concat(b))};
const rock=(x,y,w,h,s)=>{const p=[];for(let i=0;i<=40;i++){const t=i/40,a=Math.PI*(1-t);p.push([x+Math.cos(a)*w*(1+fr(t*9+s)*.35),y+Math.sin(a)**.7*h*(1+fr(t*14+s+3)*.8)])}poly(p)};
const pad=(x,y,rx,ry)=>{const n=Math.round(rx*ry*200000);for(let i=0;i<n;i++){const a=rnd()*6.28,r=Math.sqrt(rnd()),px=x+Math.cos(a)*r*rx,py=y+Math.sin(a)*r*ry*(Math.sin(a)<0?.55:1),d=1.57+(rnd()-.5)*2.3;line(.0013,[px,py],[px+Math.cos(d)*.009,py+Math.sin(d)*.009])}};
const pine=(x,y,h,lean)=>{const top=[x+lean*h,y+h];limb([x,y],[x+lean*h*1.1,y+h*.45],top,h*.024,h*.007);
  for(let i=0;i<9;i++){const t=.42+i*.068,s=i%2?1:-1,l=h*(.36-.27*(t-.42)/.58)*(.75+rnd()*.5),bx=x+lean*h*(2*(1-t)*t*1.1+t*t),by=y+h*(.9*(1-t)*t+t*t);
    limb([bx,by],[bx+s*l*.5,by+l*.02],[bx+s*l,by+l*.16],h*.009,h*.003);pad(bx+s*l*.82,by+l*.2,l*.58,h*.066);pad(bx+s*l*.4,by+l*.2,l*.45,h*.052)}
  pad(top[0],top[1],h*.17,h*.075)};
const gull=(x,y,s)=>{dot(x,y+s*.42,s*.55,s*.27);dot(x+s*.5,y+s*.72,s*.18);line(s*.09,[x+s*.6,y+s*.7],[x+s*.85,y+s*.66]);line(s*.07,[x,y+s*.3],[x,y])};
const flying=(x,y,s)=>{c.lineWidth=s*.13;c.lineCap='round';c.beginPath();c.moveTo(x-s,y+s*.25);c.quadraticCurveTo(x-s*.45,y+s*.55,x,y);c.quadraticCurveTo(x+s*.45,y+s*.6,x+s,y+s*.32);c.stroke()};
const boat=(x,s,lamp=1)=>{col(FAR);poly([[x-s,.35*s],[x-s*.8,-.02*s],[x+s*.75,-.02*s],[x+s*1.1,.5*s],[x+s*.7,.3*s]]);box(x-s*.55,.3*s,s*.6,s*.42);box(x-s*.62,.7*s,s*.74,s*.06);
  line(s*.05,[x-s*.2,.7*s],[x-s*.2,1.75*s]);line(s*.04,[x+s*.55,.3*s],[x+s*.55,1.2*s]);line(s*.02,[x-s*.2,1.7*s],[x+s*1.05,.5*s]);line(s*.02,[x-s*.2,1.7*s],[x-s*.95,.35*s]);
  if(lamp){col(LIT);dot(x-s*.2,1.75*s,s*.09);box(x-s*.42,.47*s,s*.13,s*.13);box(x-s*.18,.47*s,s*.13,s*.13)}};
// 창문에 불이 켜진 건물
const tower=(x,w,h,o={})=>{col(FAR);const t=o.taper||0;c.beginPath();c.moveTo(x-w/2,-.004);c.lineTo(x-w/2+t,h*.96);
  if(o.curve)c.quadraticCurveTo(x-w*.1,h*1.03,x+w/2-t,h*o.curve);else{c.lineTo(x-w/2+t,h);c.lineTo(x+w/2-t,h)}c.lineTo(x+w/2,-.004);c.fill();
  if(o.mast)line(.0016,[x,h],[x,h+o.mast]);
  col(LIT);const q=o.lit??.16;for(let yy=.012;yy<h*.93;yy+=.0062)for(let xx=x-w/2+.004+t;xx<x+w/2-.004-t;xx+=.0048)if(rnd()<q)box(xx,yy,.0019,.0022)};

const V={
jeongdongjin(){ // 절벽 위 크루즈 배와 바닷가 소나무, 기찻길
  col(FAR);ridge(.13,1.0,x=>(x<.21?Math.max(0,(x-.15)/.06)**.7:1)*(.088+.02*(x-.2))+fr(x*48)*.018);
  const X=.235,Y=.092,L=.235;poly([[X-.012,Y+.040],[X+.018,Y-.004],[X+L,Y-.004],[X+L+.012,Y+.030],[X+L*.94,Y+.028],[X+.02,Y+.029]]);
  [[.10,.90,.028,.012],[.14,.86,.040,.011],[.18,.80,.051,.010],[.22,.66,.061,.009]].forEach(([a,b,y,h])=>box(X+L*a,Y+y,L*(b-a),h));
  poly([[X+L*.62,Y+.06],[X+L*.65,Y+.094],[X+L*.74,Y+.094],[X+L*.75,Y+.06]]);line(.0014,[X+L*.3,Y+.07],[X+L*.3,Y+.112]);line(.0008,[X+L*.3,Y+.11],[X+.0,Y+.042]);line(.0008,[X+L*.3,Y+.11],[X+L*.66,Y+.092]);
  col(LIT);[[.13,.88,.034],[.17,.84,.046],[.21,.78,.056],[.06,.9,.018]].forEach(([a,b,y])=>{for(let x=a;x<b;x+=.026)if(rnd()<.75)box(X+L*x,Y+y,.0024,.0024)});
  col(NEAR);shore(-1,-.13,x=>-.022-(x+.5)*.055*(x>-.5)-(x>-.2?(x+.2)*.5:0),x=>-.088+Math.max(0,x+.3)*.13,4);
  for(let x=-1;x<-.24;x+=.052)box(x,-.03,.0042,.05);line(.0026,[-1,.018],[-.245,.014]);line(.002,[-1,.0],[-.245,-.003]);
  pine(-.40,-.03,.37,.16);
},
ganjeolgot(){ // 소망우체통과 등대
  col(FAR);ridge(-1,-.26,x=>.017*Math.min(1,(-.26-x)/.05)+fr(x*50)*.01);
  poly([[-.398,.012],[-.392,.128],[-.368,.128],[-.362,.012]]);box(-.396,.128,.032,.004);box(-.389,.132,.018,.017);dot(-.38,.149,.0105,.011);line(.0015,[-.38,.155],[-.38,.172]);box(-.46,.012,.05,.026);poly([[-.465,.036],[-.435,.05],[-.405,.036]]);
  col(LIT);dot(-.38,.141,.0055);
  col(NEAR);shore(.07,1,x=>-.045+Math.min(.032,(x-.07)*.25),x=>-.088+Math.max(0,.2-x)*.2,2);
  const x=.315,w=.066,y=-.02;
  box(x-w*1.32,y,w*2.64,.014);box(x-w*1.14,y+.013,w*2.28,.016);
  poly([[x-w,y+.028],[x-w*.96,y+.215],[x+w*.96,y+.215],[x+w,y+.028]]);
  c.beginPath();c.moveTo(x-w*1.2,y+.212);c.lineTo(x-w*1.2,y+.227);c.quadraticCurveTo(x-w*1.02,y+.238,x-w*.94,y+.25);c.bezierCurveTo(x-w*.7,y+.287,x+w*.7,y+.287,x+w*.94,y+.25);c.quadraticCurveTo(x+w*1.02,y+.238,x+w*1.2,y+.227);c.lineTo(x+w*1.2,y+.212);c.fill();dot(x,y+.283,.008);
  c.globalCompositeOperation='source-over';c.fillStyle='#050';box(x-w*.6,y+.168,w*1.2,.014);c.fillStyle='#070';box(x-w*.52,y+.055,w*1.04,.078);c.globalCompositeOperation='lighter';
  col(NEAR);[.13,.17,.44,.47,.53].forEach((a,i)=>pad(a,-.012,.022,.012));
},
homigot(){ // 바다에서 솟은 상생의 손
  col(FAR);
  c.beginPath();c.moveTo(-.043,-.006);c.bezierCurveTo(-.040,.030,-.062,.060,-.060,.100);c.quadraticCurveTo(0,.128,.057,.098);c.bezierCurveTo(.062,.070,.044,.030,.045,-.006);c.fill();
  limb([-.047,.092],[-.066,.132],[-.062,.166],.0135,.0088);
  limb([-.018,.100],[-.026,.155],[-.020,.200],.0150,.0096);
  limb([.013,.100],[.016,.160],[.013,.210],.0152,.0098);
  limb([.043,.092],[.055,.140],[.048,.188],.0145,.0094);
  limb([.036,.030],[.082,.052],[.093,.082],.0190,.0140);limb([.093,.082],[.100,.100],[.094,.122],.0140,.0092);
  gull(-.020,.208,.014);gull(.048,.196,.013);
  [[-.11,.018],[-.085,.012],[.10,.010]].forEach(([x,w],i)=>rock(x,-.004,w,.011,i));
  flying(-.21,.17,.017);flying(-.26,.20,.012);flying(.23,.24,.014);
  ridge(-1,-.33,x=>.012*Math.min(1,(-.33-x)/.05)+fr(x*40)*.008);
  poly([[-.436,.01],[-.430,.105],[-.418,.105],[-.412,.01]]);dot(-.424,.112,.007,.010);col(LIT);dot(-.424,.111,.0045);
},
haeundae(){ // 엘시티와 마린시티, 동백섬
  col(FAR);ridge(.2,1,x=>.022+.06*hump(x,.18,1.1)+fr(x*22)*.018);ridge(-.34,-.12,x=>.030*hump(x,-.36,-.12,.7)+fr(x*60)*.010);ridge(-1,-.3,x=>.014+fr(x*30)*.01);
  tower(.300,.040,.232,{taper:.002,lit:.2});tower(.352,.036,.188,{taper:.001,lit:.24});tower(.401,.036,.181,{taper:.001,lit:.24});tower(.452,.03,.075);tower(.235,.03,.05);tower(.52,.05,.1);
  tower(-.350,.030,.142,{curve:.86,lit:.22});tower(-.390,.034,.168,{curve:.88,lit:.22});tower(-.430,.030,.150,{curve:.90,lit:.22});tower(-.476,.036,.112,{lit:.2});tower(-.315,.024,.085);
  [-.53,-.58,-.63,-.7].forEach((x,i)=>tower(x,.04,.07+.03*(i%2)));
  for(let x=-.31;x<-.15;x+=.012){col(FAR);pad(x,.022+.012*hump(x,-.36,-.12),.010,.006)}
  boat(.075,.016);col(FAR);flying(-.12,.27,.013);flying(-.08,.30,.010);
},
seongsan(){ // 왕관 모양 성산일출봉과 현무암
  col(FAR);const crown=x=>{const t=(x-.08)/.42;if(t<0)return 0;const l=Math.min(1,(x-.08)/.052)**.62,r=t>.72?Math.max(0,1-(t-.72)/.62)**1.5:1;return l*r*(.158+.013*Math.sin(t*19)*Math.sin(t*7+1)-.012*hump(t,.15,.62))+fr(x*55)*.030*l*Math.min(1,r*1.6)};
  ridge(.07,1.0,x=>Math.max(crown(x),x>.4?.016+fr(x*30)*.01:0));
  rock(.055,-.004,.016,.022,4);rock(.025,-.004,.009,.010,7);
  ridge(-1,-.3,x=>.02*Math.min(1,(-.3-x)/.1)+fr(x*26)*.012);
  col(NEAR);shore(-1,-.17,x=>-.040-(x>-.32?(x+.32)*.28:0),x=>-.090+Math.max(0,x+.32)*.12,7);
  [[-.45,.075,.045],[-.36,.05,.034],[-.28,.045,.022],[-.215,.028,.014],[-.52,.08,.06]].forEach(([x,w,h],i)=>rock(x,-.05,w,h,i*3.1));
  for(let i=0;i<26;i++){const x=-.5+rnd()*.19,h=.045+rnd()*.05,l=.012+rnd()*.022;limb([x,-.02],[x,-.02+h*.6],[x+l,-.02+h],.0009,.0008);limb([x+l*.8,-.02+h*.9],[x+l*1.2,h],[x+l*2,-.02+h*1.08],.0024,.0010)}
},
hangang(){ // 남산타워와 한강 다리
  col(FAR);ridge(-1,1,x=>.026+.018*n1(x*5+2)+fr(x*16)*.012);
  ridge(-.44,-.02,x=>.088*hump(x,-.46,.02,1.25)+fr(x*70)*.007);
  const x=-.215,y=.088;poly([[x-.0052,y-.01],[x-.0034,y+.062],[x+.0034,y+.062],[x+.0052,y-.01]]);box(x-.0125,y+.050,.025,.006);box(x-.0142,y+.057,.0284,.009);box(x-.0105,y+.066,.021,.005);box(x-.0035,y+.07,.007,.016);line(.0026,[x,y+.085],[x,y+.112]);line(.0012,[x,y+.11],[x,y+.142]);
  col(LIT);box(x-.012,y+.0595,.024,.003);dot(x,y+.142,.0018);
  c.beginPath();col(FAR);c.moveTo(.352,0);c.bezierCurveTo(.354,.12,.366,.2,.3725,.232);c.lineTo(.3775,.232);c.bezierCurveTo(.384,.2,.396,.12,.398,0);c.fill();col(LIT);for(let yy=.02;yy<.22;yy+=.006)for(let xx=.362;xx<.389;xx+=.005)if(rnd()<.18)box(xx,yy,.0018,.002);
  for(let i=0;i<46;i++){const px=-.98+i*.0435+rnd()*.012;if(Math.abs(px+.215)<.09||Math.abs(px-.375)<.03)continue;tower(px,.018+rnd()*.018,(Math.abs(px)<.12?.028:.036)+rnd()*.038,{lit:.2})}
  col(FAR);box(-1,.0135,2,.0045);for(let a=-1;a<1;a+=.1){box(a-.003,-.006,.006,.022);c.lineWidth=.0026;c.beginPath();c.ellipse(a+.05,.017,.047,.021,0,0,Math.PI);c.stroke();for(let k=1;k<6;k++){const t=k/6,h=.021*Math.sqrt(1-(2*t-1)**2);line(.0009,[a+.003+t*.094,.017],[a+.003+t*.094,.017+h])}}
  col(LIT);for(let a=-.99;a<1;a+=.033)dot(a,.0215,.0014);
},
hyangiram(){ // 암자 처마 끝 풍경과 다도해
  col(FAR);ridge(-1,-.06,x=>.050*hump(x,-.62,-.10,1.1)+.03*hump(x,-1.1,-.45)+fr(x*30)*.010);ridge(.10,.34,x=>.028*hump(x,.10,.34,1.2)+fr(x*45)*.007);ridge(.27,1,x=>.055*hump(x,.27,.9)+fr(x*28)*.010);
  boat(-.05,.012);
  col(NEAR); // 처마
  const e=t=>[.115+t*.9,.520-.075*Math.sin(Math.min(1,t*1.15)*1.57)+.0*t];
  const up=[],lo=[];for(let i=0;i<=60;i++){const t=i/60,[a,b]=e(t);lo.push([a,b]);up.unshift([a+.006,b+.020+.33*t**1.35])}poly(lo.concat(up));
  for(let i=1;i<34;i++){const t=(i/60)**1.0,[a,b]=e(t);dot(a,b-.001,.0082);line(.0048,[a+.004,b+.012],[a+.03+t*.05,b+.02+.31*t**1.3])}
  for(let i=2;i<17;i++){const[a,b]=e(i/29);line(.0085,[a+.018,b-.017],[a+.07,b-.008])}
  poly([[.20,.462],[1,.43],[1,.40],[.235,.436]]);
  line(.0016,[.134,.505],[.134,.452]); // 풍경
  c.beginPath();c.moveTo(.127,.452);c.bezierCurveTo(.118,.446,.119,.425,.113,.412);c.lineTo(.155,.412);c.bezierCurveTo(.149,.425,.150,.446,.141,.452);c.fill();line(.0012,[.134,.412],[.134,.386]);
  c.beginPath();c.moveTo(.112,.376);c.quadraticCurveTo(.130,.396,.150,.378);c.lineTo(.164,.388);c.lineTo(.161,.376);c.lineTo(.164,.364);c.lineTo(.150,.374);c.quadraticCurveTo(.130,.358,.112,.376);c.fill();
},
waemok(){ // 왜가리 조형물과 고깃배, 노적봉
  col(FAR);ridge(-1,-.08,x=>.009*hump(x,-.9,-.08,.5)+fr(x*28)*.005);
  rock(.135,-.004,.022,.085,11);rock(.165,-.004,.016,.050,2);rock(.108,-.004,.012,.030,5);pad(.137,.086,.012,.007);
  boat(-.21,.040);boat(-.375,.028);boat(.03,.011);
  col(FAR);const x=.35; // 새빛왜목
  poly([[x-.030,-.004],[x-.012,.060],[x-.004,-.004]]);poly([[x+.006,-.004],[x+.004,.062],[x+.028,-.004]]);
  poly([[x-.030,.052],[x+.040,.096],[x+.074,.066],[x+.028,.048]]);poly([[x-.030,.052],[x-.034,.098],[x+.020,.090]]);poly([[x-.034,.092],[x-.040,.150],[x-.022,.152],[x-.012,.090]]);poly([[x-.040,.146],[x-.030,.190],[x-.016,.184],[x-.022,.148]]);
  poly([[x-.034,.180],[x-.020,.200],[x-.006,.186],[x-.022,.176]]);poly([[x-.030,.182],[x-.086,.176],[x-.030,.190]]);line(.002,[x-.012,.192],[x+.018,.200]);
},
sea(){boat(.22,.024);col(FAR);flying(-.2,.2,.016);flying(-.15,.23,.012)}
};
const list=[
 ['jeongdongjin','강릉 정동진',37.690,129.034],['ganjeolgot','울산 간절곶',35.359,129.361],['homigot','포항 호미곶',36.077,129.569],['haeundae','부산 해운대',35.158,129.160],
 ['seongsan','제주 성산일출봉',33.458,126.943],['hangang','서울 한강',37.517,126.960],['hyangiram','여수 향일암',34.592,127.803],['waemok','당진 왜목마을',37.047,126.528]
].map(([id,name,lat,lon])=>({id,name,lat,lon}));
const cache={};
list.art=id=>{
  if(!V[id])id='sea';if(cache[id])return cache[id];
  const k=document.createElement('canvas');k.width=2048;k.height=1536;c=k.getContext('2d');seed=4711;
  c.fillStyle='#000';c.fillRect(0,0,2048,1536);c.setTransform(1024,0,0,-1024,1024,.9*1024);c.globalCompositeOperation='lighter';
  V[id]();return cache[id]=k};
return list;
})();
