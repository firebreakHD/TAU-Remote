const $=s=>document.querySelector(s);
const status=$('#status');
let seenEvents=null,visualTimer=null,recoveryProtectionTimer=null,lossCount=0,gestureLossLevel=0,eventCursor=0,eventController=null,localLossActive=false,localRecoveryActive=false;
const stopHandlers=[];
const counter=$('#delete-counter');

async function api(path,options={}){
  const headers={'Accept':'application/json',...(options.body?{'Content-Type':'application/json','X-TAU-Remote-Request':'1'}:{}),...options.headers};
  const target=new URL(path.replace(/^\/+/,''),document.baseURI);
  const res=await fetch(target,{...options,headers,cache:'no-store',credentials:'same-origin'});
  let data={};try{data=await res.json()}catch{}
  if(!res.ok){
    const code=data?.error?.code;
    let message=data?.error?.message||'';
    if(code==='upstream_unavailable')message='TRC-AI ist nicht erreichbar. Prüfe, ob die TRC-AI-DEV-Instanz läuft und die Adresse samt internem Port 8099 stimmt.';
    else if(code==='upstream_dns_error')message='Der TRC-AI-Hostname konnte nicht aufgelöst werden. Verwende auto oder die vollständige Add-on-Kennung samt Repository-Präfix als internen Hostnamen.';
    else if(code==='upstream_tls_error')message='TRC-AI antwortet, aber die HTTPS-TLS-Prüfung schlägt fehl. Prüfe Reverse-Proxy und Zertifikat.';
    else if(code==='upstream_connection_error')message='Die TRC-AI-Verbindung konnte nicht geprüft werden. Prüfe URL, Port, DNS und TLS.';
    else if(code==='upstream_configuration')message='Die TRC-AI-Adresse in der Remote-Konfiguration ist ungültig. Verwende auto oder eine vollständige HTTP(S)-URL ohne Backslash.';
    else if(code==='admin_token_missing')message='Der TRC-AI-Admin-Token fehlt in der TAU-Remote-Konfiguration.';
    else if(res.status===401||res.status===403)message='TRC-AI antwortet, lehnt aber den Admin-Token ab. Kopiere in TAU Remote den admin_token aus der TRC-AI-DEV-Konfiguration.';
    else if(res.status===404)message='TRC-AI antwortet, aber die angeforderte API-Route wurde nicht gefunden. Prüfe, ob TRC-AI DEV aktualisiert ist.';
    else if(!message)message=`TRC-AI hat geantwortet, meldet aber HTTP ${res.status}.`;
    throw Object.assign(Error(message||`TRC-AI hat mit HTTP ${res.status} geantwortet.`),{status:res.status,code});
  }
  return data;
}
function note(message,error=false){status.textContent=message;status.classList.toggle('error',error)}
function animate(state,label,intensity=1){
  const node=$('#geometry');node.dataset.state=state;node.style.setProperty('--intensity',String(intensity));
  const level=state==='loss'?Math.max(1,Math.min(8,Number(intensity)||1)):0;
  node.dataset.lossLevel=String(level);
  node.style.setProperty('--void-scale',state==='loss'?String(Math.min(3,1+level*.25)):'1');
  node.style.setProperty('--damage-opacity',state==='loss'?String(Math.min(.96,.38+level*.09)):'0');
  node.style.setProperty('--glow',`${Math.min(52,24+intensity*3)}px`);node.style.setProperty('--scale',String(Math.min(1.13,1+intensity*.012)));
  node.setAttribute('aria-label',`TAU ${label}`);clearTimeout(visualTimer);
  if(state==='loss'){node.style.animation='none';void node.offsetWidth;node.style.animation='';return}
  visualTimer=setTimeout(()=>{if(node.dataset.state===state){node.dataset.state='standby';node.dataset.lossLevel='0';node.setAttribute('aria-label','TAU Dreieck')}},state==='recover'?2800:3500);
}
function showSharedEvent(data){
  const state=data.visual_state||({admin_reward:'reward',knowledge_granted:'receive',knowledge_deleted:'loss',tau_presentation_started:'loss',tau_presentation_recovery:'recovery'}[data.event_type]||'standby');
  const visual=state==='reward'?'happy':state==='receive'?'receive':state==='loss'?'loss':state==='recovery'?'recover':'standby';
  const currentLevel=Number($('#geometry').dataset.lossLevel||0);
  if(localLossActive&&['standby','recover'].includes(visual))return;
  if(localLossActive&&visual==='loss'&&Number(data.intensity||1)<currentLevel)return;
  if(localRecoveryActive&&['standby','loss'].includes(visual))return;
  animate(visual,data.reaction||({standby:'Bereit',recovery:'Erholung'})[state]||'TAU',data.intensity||1);
  if(data.reaction)note(data.reaction);
}
async function subscribeEvents(){
  eventController?.abort();eventController=new AbortController();const signal=eventController.signal;
  while(!signal.aborted){
    try{
      const response=await fetch(new URL(`./api/v1/admin/tau/events/stream?after_id=${eventCursor}`,document.baseURI),{headers:{Accept:'text/event-stream'},cache:'no-store',credentials:'same-origin',signal});
      if(!response.ok||!response.body)throw Error('Ereignisstream nicht verfügbar');
      const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
      while(!signal.aborted){
        const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});
        let boundary;while((boundary=buffer.indexOf('\n\n'))>=0){const block=buffer.slice(0,boundary);buffer=buffer.slice(boundary+2);let id=null,event='message',data='';
          for(const line of block.split(/\r?\n/)){if(line.startsWith('id:'))id=line.slice(3).trim();else if(line.startsWith('event:'))event=line.slice(6).trim();else if(line.startsWith('data:'))data+=line.slice(5).trim()}
          if(id&&/^\d+$/.test(id))eventCursor=Math.max(eventCursor,Number(id));
          if(!data)continue;const parsed=JSON.parse(data);if(event==='presentation'||event==='snapshot'){
            if(event==='snapshot'&&Number.isSafeInteger(parsed.cursor))eventCursor=Math.max(eventCursor,parsed.cursor);
            showSharedEvent(parsed);
          }
        }
      }
    }catch(error){if(signal.aborted)return;}
    await new Promise(resolve=>setTimeout(resolve,1500));
  }
}
async function reward(signal){
  animate('happy','Belohnung');note('Belohnung und 10 Testwissen-Einträge werden angelegt …');
  const result=await api('/api/v1/admin/tau/reward',{method:'POST',body:JSON.stringify({confirmed:true}),signal});
  if(!result.recorded)throw Error('TRC-AI hat die Belohnung nicht bestätigt.');
  const samples=[
    ['Astronomie','Der Mond umkreist die Erde und zeigt uns je nach Stellung unterschiedliche Phasen.'],
    ['Natur','Bienen verständigen sich über Richtung und Entfernung ergiebiger Blüten durch Bewegungsmuster.'],
    ['Geschichte','Die erste gedruckte Gutenberg-Bibel entstand in Mainz um die Mitte des 15. Jahrhunderts.'],
    ['Musik','Ein Orchester stimmt sich üblicherweise an einem Kammerton ab, häufig dem eingestrichenen A.'],
    ['Kunst','Komplementärfarben liegen im Farbkreis einander gegenüber und bilden einen starken Kontrast.'],
    ['Wissenschaft','Wasser hat bei normalem Luftdruck seine größte Dichte bei ungefähr vier Grad Celsius.'],
    ['Film','Ein Storyboard ordnet wichtige Einstellungen eines Films als gezeichnete Bildfolge.'],
    ['Geografie','Der Äquator teilt die Erde in eine nördliche und eine südliche Hemisphäre.'],
    ['Technik','Ein Transistor kann elektrische Signale schalten oder verstärken.'],
    ['Literatur','Ein Haiku ist eine kurze japanische Gedichtform, die häufig Natur und Jahreszeiten aufgreift.']
  ];
  const granted=await Promise.all(samples.map(([category,content],index)=>api('/api/v1/admin/tau/knowledge',{method:'POST',body:JSON.stringify({category:'testwissen',title:`TAU-Testwissen ${String(index+1).padStart(2,'0')} · ${category}`,content:`${content} Testeintrag, über die TAU-Remote zum Prüfen der Löschfunktion angelegt.`}),signal})));
  if(granted.some(item=>!item.granted))throw Error('TRC-AI hat nicht alle Testwissen-Einträge bestätigt.');
  animate('happy','Belohnung');note('Belohnung registriert. 10 klar markierte Testwissen-Einträge hinzugefügt.');
}
async function punishOne(signal,isActive=()=>true){
  const data=await api('/api/v1/admin/tau/knowledge?query=',{signal});
  if(!isActive())return false;
  const item=data.entries?.[0];
  if(!item){note('Kein Belohnungswissen mehr zum Löschen.');return false}
  if(!isActive())return false;
  const result=await api('/api/v1/admin/tau/knowledge/delete',{method:'POST',body:JSON.stringify({memory_id:item.id,request_id:crypto.randomUUID(),reason:'Löschung durch Administrator per TAU-Remote-Halteaktion',confirmed:true}),signal});
  if(!result.deleted||!result.verified)throw Error('TRC-AI hat die Löschung nicht bestätigt.');
  lossCount++;
  const itemCharacters=(item.title||'').length+(item.content||'').length;
  const memoryWeight=1+Math.min(3,Math.floor(itemCharacters/1200));
  gestureLossLevel=Math.min(8,gestureLossLevel+memoryWeight);
  if(counter){counter.hidden=lossCount<2;counter.textContent=lossCount>=2?`${lossCount}×`:'';counter.setAttribute('aria-label',`${lossCount} bestätigte Löschungen in diesem Haltevorgang`)}
  animate('loss','simuliertes Verlustsignal',gestureLossLevel);
  note(`Löschung ${lossCount} vom Backend bestätigt. Simuliertes Verlustsignal.`);
  if(!isActive())setTimeout(()=>{if(!isActive())animate('recover','Erholung')},750);
  return isActive();
}

function bindHold(button,{delay,repeat,action}){
  let active=false,running=false,timer=null,recoveryTimer=null,controller=null,startController=null,steps=0,skipClick=false,pointerId=null,gestureId=null,firstPending=false;
  const progress=button.querySelector('.hold-progress-path');
  const progressLength=progress?.getTotalLength?.()||272;
  const resetProgress=duration=>{
    button.style.setProperty('--hold-time',`${duration}ms`);
    button.classList.remove('holding');
    if(progress){progress.style.transition='none';progress.style.strokeDasharray=String(progressLength);progress.style.strokeDashoffset=String(progressLength);void progress.getBoundingClientRect();progress.style.transition=`stroke-dashoffset ${duration}ms linear`;}
  };
  const nextDelay=()=>lossCount>=5?1500:lossCount>=3?2000:delay;
  const finishRecovery=()=>{
    recoveryTimer=null;if(active||firstPending)return;
    localLossActive=false;
    localRecoveryActive=true;clearTimeout(recoveryProtectionTimer);
    recoveryProtectionTimer=setTimeout(()=>{localRecoveryActive=false},3200);
    if(repeat&&gestureId){const id=gestureId;gestureId=null;api('/api/v1/admin/tau/presentation',{method:'POST',body:JSON.stringify({session_id:id,state:'recovery'})}).catch(()=>{})}
    if(repeat)animate('recover','Erholung');
    setTimeout(()=>button.classList.remove('recovering'),700);
  };
  const scheduleRecovery=(wait=1200)=>{clearTimeout(recoveryTimer);recoveryTimer=setTimeout(finishRecovery,wait)};
  const stop=(reason='release')=>{
    if(!active)return;
    active=false;clearTimeout(timer);timer=null;
    // Pointer-up ends repetition, but the first press already authorized one deletion.
    const commitFirst=repeat&&firstPending&&reason==='release';
    if(controller&&!commitFirst){controller.abort();controller=null}
    if(startController&&reason!=='release'){startController.abort();startController=null}
    if(repeat&&counter){counter.hidden=true;counter.textContent=''}
    button.classList.remove('holding');button.classList.add('recovering');resetProgress(delay);
    if(repeat&&!firstPending)scheduleRecovery(reason==='release'?1300:350);
    if(reason==='offline')note('Verbindung verloren. Weitere Aktionen sofort gestoppt.',true);
    else if(reason==='hidden')note('Oberfläche verlassen. Weitere Aktionen sofort gestoppt.');
    else if(steps)note(`Gestoppt. ${steps} Löschung(en) vom Backend bestätigt.`);
    pointerId=null;
  };
  stopHandlers.push(stop);
  const tick=async()=>{
    if(!active||running)return;
    const initial=repeat&&steps===0;
    running=true;controller=new AbortController();const current=controller;
    try{
      const keepGoing=await action(current.signal,()=>active||(initial&&firstPending));running=false;
      if(controller===current)controller=null;
      if(initial)firstPending=false;
      if(!active||!repeat||keepGoing===false){if(active)stop();else if(repeat)scheduleRecovery(1300);return}
      steps++;
      const interval=nextDelay();
      resetProgress(interval);
      button.classList.add('holding');
      if(counter&&lossCount>=2){counter.hidden=false;counter.textContent=`${lossCount}×`;counter.setAttribute('aria-label',`${lossCount} bestätigte Löschungen in diesem Haltevorgang`)}
      timer=setTimeout(tick,interval);
    }catch(error){
      running=false;if(controller===current)controller=null;
      if(initial)firstPending=false;
      if(error.name==='AbortError'){if(!active&&repeat)scheduleRecovery(350);return}
      note(error.message||'Aktion fehlgeschlagen.',true);stop('error');if(repeat&&!active)scheduleRecovery(350);
    }
  };
  const begin=event=>{
    if(active||(event.button!==undefined&&event.button!==0))return;
    active=true;steps=0;firstPending=repeat;skipClick=true;pointerId=event.pointerId;
    clearTimeout(recoveryTimer);recoveryTimer=null;button.classList.remove('recovering');
    localRecoveryActive=false;clearTimeout(recoveryProtectionTimer);
    if(repeat)localLossActive=true;
    if(repeat&&gestureId){const prior=gestureId;gestureId=null;api('/api/v1/admin/tau/presentation',{method:'POST',body:JSON.stringify({session_id:prior,state:'recovery'})}).catch(()=>{})}
    try{button.setPointerCapture(event.pointerId)}catch{}
    if(repeat){
      lossCount=0;gestureLossLevel=0;if(counter){counter.hidden=true;counter.textContent=''}
      resetProgress(delay);button.classList.add('holding');gestureId=crypto.randomUUID();
      animate('loss','simuliertes Verlustsignal',1);note('Bestrafung gestartet · erste Löschung läuft.');
      const id=gestureId;startController=new AbortController();const start=startController;
      api('/api/v1/admin/tau/presentation',{method:'POST',body:JSON.stringify({session_id:id,state:'loss'}),signal:start.signal}).then(result=>{
        if(startController===start)startController=null;
        if(active&&result.reaction)note(result.reaction);
        else if(!firstPending&&!recoveryTimer)api('/api/v1/admin/tau/presentation',{method:'POST',body:JSON.stringify({session_id:id,state:'recovery'})}).catch(()=>{});
      }).catch(error=>{if(startController===start)startController=null;if(error.name!=='AbortError')note(error.message||'Verlustsignal konnte nicht übertragen werden.',true)});
    }
    tick();
  };
  button.addEventListener('pointerdown',begin);
  button.addEventListener('pointerup',()=>stop('release'));
  button.addEventListener('pointercancel',()=>stop('cancel'));
  button.addEventListener('lostpointercapture',()=>stop('cancel'));
  button.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'&&event.buttons===0)stop('cancel')});
  // HA's iOS webview can miss Pointer Events on touch. Keep a native touch
  // path as well; begin() deduplicates it when Pointer Events did arrive.
  button.addEventListener('touchstart',event=>begin(event),{passive:false});
  button.addEventListener('touchend',()=>stop('release'));
  button.addEventListener('touchcancel',()=>stop('cancel'));
  if(!('PointerEvent' in window)){
    button.addEventListener('mousedown',begin);
    window.addEventListener('mouseup',()=>stop('release'));
  }
  button.addEventListener('click',event=>{
    event.preventDefault();if(skipClick){skipClick=false;return}
    if(repeat&&event.detail>0){
      // Some mobile webviews deliver click without a usable pointerdown.
      // Treat that tap as the required immediate first press; never leave a
      // synthetic hold running after the click has already been released.
      begin(event);
      stop('release');
      skipClick=false;
      return;
    }
    if(event.detail===0){if(!confirm('Diese Aktion ausführen?'))return;try{void action(new AbortController().signal,()=>true)}catch(error){note(error.message,true)}return}
    note(repeat?'Beim ersten Druck startet die Löschung. Halten wiederholt sie alle 3 Sekunden.':'Aktion ausführen.');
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

function bindPress(button,action){
  let busy=false,skipClick=false,controller=null,clickTimer=null;
  const release=()=>{button.classList.remove('holding','recovering')};
  const press=event=>{
    if(busy||(event.button!==undefined&&event.button!==0))return;
    event.preventDefault();busy=true;skipClick=true;clearTimeout(clickTimer);clickTimer=setTimeout(()=>{skipClick=false},700);button.classList.add('holding');
    try{if(event.pointerId!==undefined)button.setPointerCapture(event.pointerId)}catch{}
    controller=new AbortController();
    Promise.resolve(action(controller.signal,()=>true)).catch(error=>{if(error.name!=='AbortError')note(error.message||'Aktion fehlgeschlagen.',true)}).finally(()=>{busy=false;controller=null;release()});
  };
  button.addEventListener('pointerdown',press);
  button.addEventListener('pointerup',release);
  button.addEventListener('pointercancel',release);
  button.addEventListener('lostpointercapture',release);
  button.addEventListener('pointerleave',release);
  button.addEventListener('click',event=>{
    event.preventDefault();if(skipClick){skipClick=false;clearTimeout(clickTimer);return}
    if(event.detail===0&&!busy){controller=new AbortController();Promise.resolve(action(controller.signal,()=>true)).catch(error=>note(error.message,true)).finally(()=>controller=null)}
  });
  stopHandlers.push(reason=>{controller?.abort();busy=false;release();if(reason==='offline')note('Verbindung verloren.',true)});
}

bindPress($('#reward'),reward);
bindHold($('#punish'),{delay:3000,repeat:true,action:punishOne});
async function checkConnection(){
  note('Verbindung zu TRC-AI wird geprüft …');
  try{
    const data=await api('/api/v1/system/status');
    note(data?.status==='ok'?`TRC-AI verbunden · ${data.version||'bereit'}`:'TRC-AI antwortet.');
  }catch(error){note(error.message||'Verbindung konnte nicht geprüft werden.',true)}
}
checkConnection().then(()=>checkNewData().catch(()=>{}));subscribeEvents();
window.addEventListener('pagehide',()=>eventController?.abort());
window.addEventListener('offline',()=>stopHandlers.forEach(stop=>stop('offline')));
window.addEventListener('pagehide',()=>stopHandlers.forEach(stop=>stop('hidden')));
window.addEventListener('blur',()=>stopHandlers.forEach(stop=>stop('hidden')));
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHandlers.forEach(stop=>stop('hidden'))});
