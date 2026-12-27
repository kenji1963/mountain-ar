from pathlib import Path
import re
s=Path('../index.html').read_text()
assert 'v6.4' in s
s=re.sub('<link rel="(?:manifest|apple-touch-icon|icon)"[^>]+>','',s).replace('v6.4','Android 1.5').replace('AR山ナビ','峰しるべ')
s=s.replace("standalone.matches || navigator.standalone===true","true").replace('アプリ情報・インストール','アプリ情報・センサー').replace('<span id="installGuide"','<p id="nativeInfo">Android センサー待機中</p><span id="installGuide"')
s=s.replace("if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});",'')
def sub(a,b,v):
 global s
 i=s.index(a);j=s.index(b,i);s=s[:i]+v+s[j:]
sub('  if(!navigator.serviceWorker?.controller','\n}', '')
sub("    if(!('serviceWorker' in navigator)",'    const cache=await caches.open(regionPrefix',"""    if(!window.caches)throw Error('この端末では圏外保存を利用できません');
""")
s=s.replace('im.src=`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`','nativeTile(im,`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`)').replace('img.src=topoURL((x+4096)%4096,y);','nativeTile(img,topoURL((x+4096)%4096,y));')
sub("  $('siteMap').toBlob(blob=>","\n};","  $('siteMap').toBlob(blob=>nativeSave(blob,true),'image/png');")
s=s.replace("    photoUrl=URL.createObjectURL(blob);","    $('photoDownload').onclick=e=>{e.preventDefault();nativeSave(blob,false)};photoUrl=URL.createObjectURL(blob);").replace("location.replace('about:blank');","Mountain.exit();")
s=s.replace("if(!switching && typeof DeviceMotionEvent", "if(!Mountain.gyroscope()&&!switching && typeof DeviceMotionEvent")
s=s.replace("      window.addEventListener('deviceorientationabsolute',orientation,true);window.addEventListener('deviceorientation',orientation,true);","      androidOn=true;if(!Mountain.rotation()){window.addEventListener('deviceorientationabsolute',orientation,true);window.addEventListener('deviceorientation',orientation,true);}")
s=s.replace("  if(!fieldSensor && typeof Magnetometer", "  if(!fieldSensor&&Mountain.compass())fieldSensor={native:true,stop(){}};\n  if(!fieldSensor && typeof Magnetometer")
i=s.rindex('</script>')
s=s[:i]+"""
let androidOn=false,infoAt=0;
window.arPermissionResult=ok=>{
 $('start').disabled=false;
 if(ok)start();else say('ARにはカメラの許可が必要です。山頂展望はそのまま使えます。');
};
async function nativeTile(img,url){
 try{
  const r=await caches.match(url,{ignoreVary:true});
  if(r&&r.ok){
   const u=URL.createObjectURL(await r.blob());
   for(const ev of ['load','error'])img.addEventListener(ev,()=>URL.revokeObjectURL(u),{once:true});
   img.src=u;return;
  }
 }catch{}
 img.src=url;
}
function nativeSave(blob,png){
 if(!blob||blob.size>18000000)return say('画像のサイズを確認してください');
 const reader=new FileReader();reader.onload=()=>Mountain.save(reader.result.split(',')[1],png);reader.readAsDataURL(blob);
}
function nativeAngles(r){
 const sign=r[8]<0?-1:1;
 let b=Math.asin(Math.max(-1,Math.min(1,r[7])));
 if(sign<0)b=(b>=0?Math.PI:-Math.PI)-b;
 const pole=Math.hypot(r[1],r[4])<.00001;
 const a=pole?Math.atan2(r[3],r[0]):Math.atan2(-sign*r[1],sign*r[4]);
 const g=pole?0:Math.atan2(-sign*r[6],sign*r[8]);
 return {alpha:norm(a/RAD),beta:b/RAD,gamma:g/RAD,absolute:true,type:'deviceorientationabsolute'};
}
window.arReading=(r,m,u,g)=>{
 const now=performance.now();
 if(now-infoAt>500){
  infoAt=now;
  $('nativeInfo').textContent='Android 1.5 ／ 姿勢 '+(r?'取得中':'Web方式')+' ／ ジャイロ '+(g?'取得中':'未取得')+' ／ 磁気 '+(m?Math.hypot(...m).toFixed(1)+' μT':'未取得')+' ／ 未校正磁気 XYZ '+(u?u.map(x=>x.toFixed(1)).join(', ')+' μT':'未取得');
 }
 if(r)window.summitReading?.(r);
 if(!androidOn)return;
 if(m&&fieldSensor?.native)fieldReading={p:m,time:now};
 if(g)observeRotation({rotationRate:{alpha:g[2]/RAD,beta:g[0]/RAD,gamma:g[1]/RAD}});
 if(r)orientation(nativeAngles(r));
};
"""+s[i:]
Path('out/assets/index.html').write_text(s)

s=s.replace('</style></head>',Path('summit.css').read_text()+'</style></head>',1)
s=s.replace('<button class="primary" id="start">','<button id="summitLaunch">山頂展望</button><button class="primary" id="start">',1)
s=s.replace('<label for="siteMode">','<button id="summitMenu">山頂展望を開く</button><label for="siteMode">',1)
s=s.replace('<dialog id="liftDialog"',Path('summit.html').read_text()+'<dialog id="liftDialog"',1)
s=s.replace('async function start(event) {',"""async function start(event) {
  if(event?.target?.id==='start'||event?.currentTarget?.id==='start'){
    if(!Mountain.arPermissions()){$('start').disabled=true;return;}
  }""")
i=s.rindex('</script>')
s=s[:i]+Path('summit.js').read_text()+s[i:]
Path('out/assets/index.html').write_text(s)
