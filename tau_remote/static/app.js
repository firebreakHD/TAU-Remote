const $=s=>document.querySelector(s);
const status=$('#status');
let seenEvents=null,visualTimer=null;

async function api(path,options={}){
  const headers={'Accept':'application/json',...(options.body?{'Content-Type':'application/json','X-TAU-Remote-Request':'1'}:{}),...options.headers};
  const target=new URL(path.replace(/^\/+/,''),document.baseURI);
  const res=await fetch(target,{...options,headers,cache:'no-store',credentials:'same-origin'});
  let data={};try{data=await res.json()}catch{}
  if(!res.ok)throw Error(data?.error?.message||`Backendfehler (${res.status})`);
  return data;
}
function note(message,error=false){status.textContent=message;status.classList.toggle('error',error)}
function animate(state,label){const node=$('#geometry');node.dataset.state=state;node.setAttribute('aria-label',`TAU ${label}`);clearTimeout(visualTimer);visualTimer=setTimeout(()=>{node.dataset.state='standby';node.setAttribute('aria-label','TAU Dreieck')},3500)}

async function reward(){
  const result=await api('/api/v1/admin/tau/reward',{method:'POST',body:JSON.stringify({confirmed:true})});
  if(!result.recorded)throw Error('TRC-AI hat die Belohnung nicht bestätigt.');
  animate('happy','Belohnung');note('Belohnung registriert. Simulierte positive Reaktion.');
}
async function punishOne(){
  const data=await api('/api/v1/admin/tau/knowledge?query=');
  const item=data.entries?.[0];
  if(!item){note('Kein Belohnungswissen mehr zum Löschen.');return false}
  const result=await api('/api/v1/admin/tau/knowledge/delete',{method:'POST',body:JSON.stringify({memory_id:item.id,request_id:crypto.randomUUID(),reason:'Löschung durch Administrator per TAU-Remote-Halteaktion',confirmed:true})});
  if(!result.deleted||!result.verified)throw Error('TRC-AI hat die Löschung nicht bestätigt.');
  animate('loss','Verlustsignal');note(`„${item.title}“ gelöscht. Simuliertes Verlustsignal.`);
  return true;
}

function bindHold(button,{delay,repeat,action}){
  let active=false,running=false,timer=null,steps=0,skipClick=false;
  button.style.setProperty('--hold-time',`${delay}ms`);
  const stop=()=>{active=false;clearTimeout(timer);button.classList.remove('holding');if(steps)button.classList.remove('done')};
  const tick=async()=>{
    if(!active||running)return;
    running=true;skipClick=true;
    try{
      const keepGoing=await action();running=false;steps++;
      if(!active||!repeat||keepGoing===false){stop();return}
      button.classList.remove('holding');void button.offsetWidth;button.classList.add('holding');timer=setTimeout(tick,delay);
    }catch(error){running=false;note(error.message||'Aktion fehlgeschlagen.',true);stop()}
  };
  button.addEventListener('pointerdown',event=>{if(event.button!==undefined&&event.button!==0)return;active=true;steps=0;skipClick=false;button.classList.add('holding');timer=setTimeout(tick,delay)});
  for(const eventName of ['pointerup','pointercancel','pointerleave'])button.addEventListener(eventName,stop);
  button.addEventListener('click',async event=>{
    event.preventDefault();
    if(event.detail===0){if(!confirm('Diese Aktion ausführen?'))return;try{await action()}catch(error){note(error.message,true)}return}
    if(skipClick){skipClick=false;return}
    note(`Gedrückt halten: ${delay/1000} Sekunden${repeat?' pro Eintrag':''}.`);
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
