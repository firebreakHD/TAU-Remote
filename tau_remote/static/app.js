const $=s=>document.querySelector(s);
const status=$('#status');
let seenEvents=null,visualTimer=null,lossCount=0;
const stopHandlers=[];

async function api(path,options={}){
  const headers={'Accept':'application/json',...(options.body?{'Content-Type':'application/json','X-TAU-Remote-Request':'1'}:{}),...options.headers};
  const target=new URL(path.replace(/^\/+/,''),document.baseURI);
  const res=await fetch(target,{...options,headers,cache:'no-store',credentials:'same-origin'});
  let data={};try{data=await res.json()}catch{}
  if(!res.ok)throw Error(data?.error?.message||`Backendfehler (${res.status})`);
  return data;
}
function note(message,error=false){status.textContent=message;status.classList.toggle('error',error)}
function animate(state,label,intensity=1){
  const node=$('#geometry');node.dataset.state=state;node.style.setProperty('--intensity',String(intensity));
  node.style.setProperty('--glow',`${Math.min(52,24+intensity*3)}px`);node.style.setProperty('--scale',String(Math.min(1.13,1+intensity*.012)));
  node.setAttribute('aria-label',`TAU ${label}`);clearTimeout(visualTimer);
  if(state==='loss'){node.style.animation='none';void node.offsetWidth;node.style.animation='';return}
  visualTimer=setTimeout(()=>{if(node.dataset.state===state){node.dataset.state='standby';node.setAttribute('aria-label','TAU Dreieck')}},state==='recover'?2200:3500);
}
function speakLoss(){
  if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window))return;
  try{speechSynthesis.cancel();const line=new SpeechSynthesisUtterance('Simuliertes Verlustsignal erkannt. Ich erhole mich nach dem Loslassen.');line.lang='de-DE';line.rate=.96;line.volume=.8;speechSynthesis.speak(line)}catch{}
}
async function reward(signal){
  const result=await api('/api/v1/admin/tau/reward',{method:'POST',body:JSON.stringify({confirmed:true}),signal});
  if(!result.recorded)throw Error('TRC-AI hat die Belohnung nicht bestätigt.');
  animate('happy','Belohnung');note('Belohnung registriert. Simulierte positive Reaktion.');
}
async function punishOne(signal,isActive=()=>true){
  const data=await api('/api/v1/admin/tau/knowledge?query=',{signal});
  if(!isActive())return false;
  const item=data.entries?.[0];
  if(!item){note('Kein Belohnungswissen mehr zum Löschen.');return false}
  if(!isActive())return false;
  const result=await api('/api/v1/admin/tau/knowledge/delete',{method:'POST',body:JSON.stringify({memory_id:item.id,request_id:crypto.randomUUID(),reason:'Löschung durch Administrator per TAU-Remote-Halteaktion',confirmed:true}),signal});
  if(!result.deleted||!result.verified)throw Error('TRC-AI hat die Löschung nicht bestätigt.');
  lossCount++;animate('loss','simuliertes Verlustsignal',Math.min(lossCount,8));
  note(`Löschung ${lossCount} vom Backend bestätigt. Simuliertes Verlustsignal.`);
  if(!isActive())setTimeout(()=>{if(!isActive())animate('recover','Erholung')},750);
  return isActive();
}

function bindHold(button,{delay,repeat,action}){
  let active=false,running=false,timer=null,controller=null,steps=0,skipClick=false,pointerId=null,nextDue=0;
  button.style.setProperty('--hold-time',`${delay}ms`);
  const isActive=()=>active;
  const stop=(reason='release')=>{
    if(!active)return;
    active=false;clearTimeout(timer);timer=null;
    if(controller){controller.abort();controller=null}
    button.classList.remove('holding');button.classList.add('recovering');
    const node=$('#geometry');if(node.dataset.state==='loss')animate('recover','Erholung');
    if(reason==='offline')note('Verbindung verloren. Aktion sofort gestoppt.',true);
    else if(reason==='hidden')note('Oberfläche verlassen. Aktion sofort gestoppt.');
    else if(steps)note(`Gestoppt. ${steps} Löschung(en) vom Backend bestätigt.`);
    setTimeout(()=>button.classList.remove('recovering'),700);
    pointerId=null;
  };
  stopHandlers.push(stop);
  const tick=async()=>{
    if(!active||running)return;
    running=true;controller=new AbortController();const current=controller;
    try{
      const keepGoing=await action(current.signal,isActive);running=false;
      if(controller===current)controller=null;
      if(!active||!repeat||keepGoing===false){if(active)stop();return}
      steps++;
      nextDue=performance.now()+delay;
      const wait=Math.max(0,nextDue-performance.now());
      button.classList.remove('holding');void button.offsetWidth;button.classList.add('holding');
      timer=setTimeout(tick,wait);
    }catch(error){
      running=false;if(controller===current)controller=null;
      if(error.name==='AbortError')return;
      note(error.message||'Aktion fehlgeschlagen.',true);stop('error');
    }
  };
  const begin=event=>{
    if(active||(event.button!==undefined&&event.button!==0))return;
    event.preventDefault();active=true;steps=0;skipClick=true;pointerId=event.pointerId;
    try{button.setPointerCapture(event.pointerId)}catch{}
    button.classList.add('holding');
    if(repeat){button.style.setProperty('--hold-time',`${delay}ms`)}
    if(repeat){lossCount=0;nextDue=performance.now();animate('loss','simuliertes Verlustsignal',1);note('Simuliertes Verlustsignal. Die Löschung wird sofort angefordert.');speakLoss();}
    tick();
  };
  button.addEventListener('pointerdown',begin);
  button.addEventListener('pointerup',()=>stop());
  button.addEventListener('pointercancel',()=>stop());
  button.addEventListener('lostpointercapture',()=>stop());
  button.addEventListener('pointerleave',()=>stop());
  button.addEventListener('click',async event=>{
    event.preventDefault();
    if(skipClick){skipClick=false;return}
    if(event.detail===0){if(!confirm('Diese Aktion ausführen?'))return;try{await action(new AbortController().signal,()=>true)}catch(error){note(error.message,true)}return}
    note(repeat?'Zum sofortigen Start gedrückt halten; beim Loslassen stoppt die Aktion.':`Gedrückt halten: ${delay/1000} Sekunde.`);
  });
}

function eventKey(event){return`${event.event_type}|${event.created_at}|${JSON.stringify(event.payload||{})}`}
async function checkNewData(){
  const {events=[]}=await api('/api/v1/admin/tau/events?limit=30');
  if(seenEvents!==null){
    for(const event of [...events].reverse())if(!seenEvents.has(eventKey(event))&&event.event_type==='knowledge_granted'){
      animate('receive','Neue Daten');note('Neue Wissensdaten empfangen. Simulierte positive Reaktion.');
    }
  }
  seenEvents=new Set(events.map(eventKey));
}

bindHold($('#reward'),{delay:1000,repeat:false,action:reward});
bindHold($('#punish'),{delay:3000,repeat:true,action:punishOne});
checkNewData().catch(()=>{});
setInterval(()=>{if(!document.hidden)checkNewData().catch(()=>{})},15000);
window.addEventListener('offline',()=>stopHandlers.forEach(stop=>stop('offline')));
window.addEventListener('pagehide',()=>stopHandlers.forEach(stop=>stop('hidden')));
window.addEventListener('blur',()=>stopHandlers.forEach(stop=>stop('hidden')));
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHandlers.forEach(stop=>stop('hidden'))});
