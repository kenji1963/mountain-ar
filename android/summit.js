(()=>{
const dlg=$('summit'),sky=$('summitSky'),status=$('summitStatus'),query=$('summitQuery');
const peaks=[['飯盛山（長野）',HOME.lat,HOME.lon,HOME.h],...peakCatalog];
let seq=0,data=null,az=0,span=90,tilt=0,drag=null,last=-1;
let follow=true,seen=0,filtered=null,flat=false,lastPaint=0,watch=0;
let filteredPitch=null,bank=0,lastScreen=null,filteredBank=null;
function setFollow(on){
 bank=0;filteredPitch=null;filteredBank=null;lastScreen=null;
 follow=on;filtered=null;seen=0;flat=false;
 $('summitFollow').setAttribute('aria-pressed',String(on));
 $('summitFollow').textContent=on?'方位 ON':'方位 OFF';
 clearTimeout(watch);
 if(on)watch=setTimeout(stale,2500);
}
function stale(){
 if(!data||!follow||!dlg.open)return;
 const delay=performance.now()-seen;
 if(!seen||delay>2000){setFollow(false);paint();status.textContent='方位が取れません。指で操作できます';}
 else watch=setTimeout(stale,2200-delay);
}
$('summitFollow').onclick=()=>{if(data){setFollow(!follow);paint();}};
window.summitReading=r=>{
 if(!dlg.open||!data||!follow||drag)return;
 const now=performance.now();
 // Upright: rear optical axis. Flat: visual top edge of the display.
 const a=(window.screen.orientation?.angle||0)*RAD;
 const horizontal=Math.hypot(r[2],r[5]);
 const wasFlat=flat;
 flat=r[8]>0 && horizontal<(flat ? .22 : .12);
 // The back of the device points along -Z. Gravity is independent of display rotation.
 const targetPitch=flat?0:Math.atan2(-r[8],horizontal)/RAD;
 if(!Number.isFinite(targetPitch))return;
 const screenChanged=lastScreen!==a;
 lastScreen=a;
 // Device right/top vertical components, expressed in the displayed screen axes.
 const right=r[6]*Math.cos(a)-r[7]*Math.sin(a);
 const up=r[6]*Math.sin(a)+r[7]*Math.cos(a);
 const targetBank=flat ? 0 : Math.atan2(right,up)/RAD;
 const east=flat?r[0]*Math.sin(a)+r[1]*Math.cos(a):-r[2];
 const north=flat?r[3]*Math.sin(a)+r[4]*Math.cos(a):-r[5];
 if(!Number.isFinite(east+north))return;
 const raw=Math.hypot(east,north)<.035?(filtered??az):norm(Math.atan2(east,north)/RAD);
 const dt=Math.max(0,now-seen);
 const gain=1-Math.exp(-dt/95);
 filtered=filtered===null||dt>1000||wasFlat!==flat?raw:norm(filtered+delta(raw,filtered)*gain);
 filteredPitch=filteredPitch===null||dt>1000||wasFlat!==flat?targetPitch:filteredPitch+(targetPitch-filteredPitch)*gain;
 const first=!seen||screenChanged||wasFlat!==flat||dt>1000;
 filteredBank=first?targetBank:filteredBank+delta(targetBank,filteredBank)*gain;
 seen=now;
 if(first||(now-lastPaint>=45&&(Math.abs(filteredPitch-tilt)>.10||Math.abs(delta(filtered,az))>.18||Math.abs(delta(filteredBank,bank))>.25))){
  tilt=filteredPitch;bank=filteredBank;az=filtered;lastPaint=now;paint();
 }
};
function pickButton(i,short){
 const [name,lat,lon,h]=peaks[i],b=document.createElement('button');
 b.textContent=short||name+'　'+h+' m';
 if(!short){const sub=document.createElement('small');sub.textContent='北緯 '+lat.toFixed(4)+'°　東経 '+lon.toFixed(4)+'°';b.append(sub);}
 b.onclick=()=>show(i);return b;
}
function list(){
 const q=query.value.trim().normalize('NFKC');
 const ids=peaks.map((_,i)=>i).filter(i=>peaks[i][0].normalize('NFKC').includes(q));
 $('summitTotal').textContent=ids.length?ids.length+'件　山名をタップして展望図を表示':'該当する山がありません。山名の一部で検索してください。';
 $('summitList').replaceChildren(...ids.slice(0,80).map(i=>pickButton(i)));
 if(ids.length>80)$('summitTotal').textContent+='（先頭80件）';
}
function pick(){
 clearTimeout(watch);++seq;data=null;drag=null;$('summitName').textContent='山頂展望';$('summitPick').hidden=false;$('summitView').hidden=true;
 const fav=$('summitFav');fav.replaceChildren();
 if(last>=0)fav.append(pickButton(last,'前回・'+peaks[last][0]));
 for(const n of ['飯盛山','赤岳','筑波山','石鎚山','富士山']){
  const i=peaks.findIndex(p=>p[0]===n||p[0].startsWith(n+'（'));if(i>=0)fav.append(pickButton(i,n));
 }
 list();
}
function open(){settings(false);query.value='';pick();dlg.showModal();}
$('summitLaunch').onclick=$('summitMenu').onclick=open;
$('summitClose').onclick=()=>dlg.close();dlg.onclose=()=>{clearTimeout(watch);seq++;data=null;drag=null;};
$('summitBack').onclick=pick;query.oninput=list;
async function show(i){
 const job=++seq,[name,lat,lon,h]=peaks[i],site={name,lat,lon,h};
 $('summitPick').hidden=true;$('summitView').hidden=false;$('summitName').textContent=name+'　'+h+' m';
 data=null;az=0;span=90;tilt=0;bank=0;paint();
 status.textContent='標高データを読み込み中…';
 try{
  const rings=[],bands=[100,50,25,12,6,3,1.5].map(limit=>({limit,line:new Float32Array(720).fill(-90)}));
  for(let j=0;j<136;j++){
   if(seq!==job)return;
   const r=.25*Math.pow(400,j/135),alt=new Float32Array(720);
   const heights=await Promise.all(Array.from({length:720},(_,k)=>elevation(...forward(lat,lon,k/2,r))));
   for(let k=0;k<720;k++){
    const m=r*1000;alt[k]=Math.atan2(heights[k]-h-1.6-m*m/12742000,m)/RAD;
    for(const b of bands)if(r<=b.limit+.0001)b.line[k]=Math.max(b.line[k],alt[k]);
   }
   rings.push({r,alt});
   if(seq!==job)return;
   if(j%4===0){status.textContent='山並みを計算中　'+Math.round(j/136*100)+'%';await new Promise(ok=>setTimeout(ok,0));}
  }
  if(seq!==job)return;
  const names=visiblePeaks(site,rings);data={bands,names};last=i;
  setFollow(true);az=names.length?names[0].bearing:0;tilt=bands[0].line[Math.round(az*2)%720]-1;paint();
 }catch(e){if(seq===job)status.textContent='地形を取得できません。通信または保存山域を確認し「山を変更」から再選択してください。';}
}
function paint(){
 if(!dlg.open||$('summitView').hidden)return;
 const vw=sky.clientWidth,vh=sky.clientHeight;if(!vw||!vh)return;
 const angle=bank*RAD,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));
 const w=Math.ceil(vw*cos+vh*sin),h=Math.ceil(vh*cos+vw*sin);
 const d=Math.min(devicePixelRatio,2),c=sky.getContext('2d');
 if(sky.width!==Math.round(vw*d))sky.width=Math.round(vw*d);
 if(sky.height!==Math.round(vh*d))sky.height=Math.round(vh*d);
 c.setTransform(d,0,0,d,0,0);c.translate(vw/2,vh/2);c.rotate(angle);c.translate(-w/2,-h/2);
 const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#548eb9');g.addColorStop(.62,'#e4f0eb');g.addColorStop(1,'#9bbab9');c.fillStyle=g;c.fillRect(0,0,w,h);
 if(!data)return;
 const px=follow?Math.max(Math.hypot(vw,vh)/360,Math.min(vw,vh)*1.5/span):w/span;
 const py=follow?px:Math.min(px*2.4,h/21),Y=a=>h/2+(tilt-a)*py;
 status.textContent=['北','北東','東','南東','南','南西','西','北西'][Math.round(norm(az)/45)%8]+' '+Math.round(norm(az))%360+'°　展望図　'+(follow?(seen?(flat?'水平・画面上端':(tilt>=0?'仰角 ':'俯角 ')+Math.abs(tilt).toFixed(1)+'°'):'方位取得中…'):'指で見回す');
 function height(line,x){const a=2*norm(az+(x-w/2)/px),i=Math.floor(a);return line[i]+(line[(i+1)%720]-line[i])*(a-i);}
 data.bands.forEach(({line},i)=>{
  c.beginPath();c.moveTo(0,h);for(let x=0;x<=w;x++)c.lineTo(x,Y(height(line,x)));c.lineTo(w,h);c.closePath();
  c.fillStyle=['#91aebc','#789aaa','#60899e','#476f84','#355e70','#234957','#143744'][i];c.fill();
 });
 const boxes=[];c.font='bold 13px sans-serif';c.textAlign='center';
 for(const p of data.names){
  const x=w/2+delta(p.bearing,az)*px,y=Y(p.alt);if(x<0||x>w||y<40||y>h-52)continue;
  const text=p.name,len=c.measureText(text).width+14,X=Math.max(len/2+3,Math.min(w-len/2-3,x));
  for(let k=0;k<8;k++){
   const top=y-44-k*25;if(top<42)break;
   if(boxes.some(b=>Math.abs(top-b.top)<24&&Math.abs(X-b.X)<(len+b.len)/2+3))continue;
   boxes.push({X,top,len});c.strokeStyle='#244758';c.beginPath();c.moveTo(x,y);c.lineTo(X,top+21);c.stroke();
   c.fillStyle='#102936e8';c.fillRect(X-len/2,top,len,21);c.fillStyle='white';c.fillText(text,X,top+15);
   c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fillStyle='#ffca67';c.fill();break;
  }
 }
}
sky.onpointerdown=e=>{if(!data)return;sky.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,az,tilt};};
sky.onpointermove=e=>{if(!drag)return;if(follow){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;setFollow(false);}az=norm(drag.az+(drag.x-e.clientX)*span/sky.clientWidth);tilt=Math.max(-40,Math.min(25,drag.tilt+(e.clientY-drag.y)/Math.min(sky.clientWidth/span*2.4,sky.clientHeight/21)));paint();};
sky.onlostpointercapture=()=>drag=null;
$('summitNorth').onclick=()=>{setFollow(false);az=0;tilt=0;paint();};
$('summitPlus').onclick=()=>{span=Math.max(15,span/1.5);paint();};
$('summitMinus').onclick=()=>{span=Math.min(follow?540*Math.min(sky.clientWidth,sky.clientHeight)/Math.hypot(sky.clientWidth,sky.clientHeight):360,span*1.5);paint();};
new ResizeObserver(paint).observe(sky);
})();
