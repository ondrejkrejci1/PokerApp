"use strict";

const $ = id => document.getElementById(id);
const control = location.pathname === "/control";
const video = $("video");
const overlay = $("overlay");
const pen = overlay.getContext("2d");
const canvas = document.createElement("canvas");
const context = canvas.getContext("2d", {willReadFrequently:true});
const format = value => value.toLocaleString("cs-CZ");
const phases = ["Preflop","Flop","Turn","River"];
let state, peer, session, pairing, connected = false, syncing = false;
let running = false, writing = false, mode, start, background, boxes = [];
let lastFrame = -1, lastSeen = 0, lastSample = 0;
let map = {seats:[], palette:[], threshold:55};
let tracker = new LiveTracker.Tracker();

$("table").href = "/#" + pairingKey;
if (control) {
  $("heading").textContent = "PokerApp · Mobilní ovládání";
  $("purpose").textContent = "Připojení ke stolu";
  $("hint").textContent = "Naskenuj kód na mobilu ve stejné domácí Wi-Fi. Kdo má tento odkaz, může měnit hru.";
} else {
  $("monitor").hidden = $("settings").hidden = false;
  const panel = $("mountPanel"), toggle = $("mountToggle");
  toggle.hidden = false;
  toggle.onclick = () => {
    if (running || writing) return alert("Nejdřív pozastav automatický zápis.");
    if (!panel.src) panel.src = "/live/mount.html";
    panel.hidden = !panel.hidden;
    document.querySelector("main").hidden = !panel.hidden;
    toggle.textContent = panel.hidden ? "Test držáku" : "Zpět ke kameře";
  };
}

function qr(url) {
  $("address").textContent = url;
  const code = new QRCode(0, 0);
  code.addData(url);
  code.make();
  const surface = $("qr");
  surface.width = surface.height = (code.getModuleCount()+8)*8;
  const draw = surface.getContext("2d");
  draw.fillStyle = "white";
  draw.fillRect(0,0,surface.width,surface.height);
  draw.fillStyle = "black";
  code.modules.forEach((row,y) => row.forEach((dark,x) => {
    if (dark) draw.fillRect((x+4)*8,(y+4)*8,8,8);
  }));
}

function pause(reason) {
  running = false;
  $("ready").hidden = true;
  boxes = [];
  render();
  tracker = new LiveTracker.Tracker();
  $("settings").inert = false;
  $("run").textContent = "Spustit automatický zápis";
  $("status").textContent = reason;
}

function showReadiness() {
  $("ready").hidden = !running;
  $("ready").textContent = tracker.ready ? "● Automatický zápis je připraven" : "Počkej s první sázkou · ověřuji výchozí stav";
  $("ready").style.color = tracker.ready ? "#58ebbe" : "#ffd380";
}

function disconnect(message) {
  pause("Sledování pozastaveno.");
  connected = false;
  session = null;
  const old = peer;
  peer = null;
  old?.close();
  video.srcObject = null;
  $("pairing").hidden = !pairing;
  $("network").textContent = message;
}
async function connect() {
  disconnect("Čekám na mobil…");
  if (!pairing) return;
  const current = new RTCPeerConnection({iceServers:[]});
  peer = current;
  session = crypto.randomUUID();
  current.ontrack = event => {
    if (current !== peer) return;
    video.srcObject = new MediaStream([event.track]);
    video.play().catch(() => { $("network").textContent = "Obraz nelze přehrát. Obnov spojení."; });
  };
  current.onconnectionstatechange = () => {
    if (current !== peer) return;
    if (current.connectionState === "connected") {
      connected = true;
      $("network").textContent = "● Mobil připojen";
      $("pairing").hidden = true;
      lastSeen = performance.now();
      lastFrame = -1;
    } else if (["failed","disconnected"].includes(current.connectionState)) {
      disconnect("Přenos se přerušil. Obnov spojení.");
    }
  };
  current.addTransceiver("video", {direction:"recvonly"});
  try {
    await publishDescription(current, await current.createOffer(), session);
  } catch {
    if (current === peer) disconnect("Párování selhalo. Obnov spojení.");
  }
}
$("reconnect").onclick = connect;
$("stop").onclick = () => disconnect("Obraz odpojen. Pro další přenos obnov spojení.");
window.addEventListener("pagehide", () => disconnect("Odpojeno"));

async function synchronize() {
  if (syncing || writing) return;
  syncing = true;
  try {
    const urls = await request("/pair");
    const url = control ? urls.control : urls.camera;
    if (!url) {
      pairing = null;
      disconnect("Přístup je vypnutý. Zapni ho v okně PokerApp.");
      return;
    }
    if (pairing !== url) {
      pairing = url;
      $("pairing").hidden = false;
      qr(url);
      if (control) $("network").textContent = "Přístup je zapnutý.";
      else await connect();
    }
    if (control) return;
    const current = peer;
    if (current?.signalingState === "have-local-offer") {
      const answer = await request("/signal");
      if (current === peer && answer.id === session && answer.sdp)
        await current.setRemoteDescription({type:"answer",sdp:answer.sdp});
    }
    const snapshot = await request("/api");
    if (!snapshot.table) throw Error();
    receive(snapshot);
  } catch {
    disconnect("Spojení s PokerApp selhalo. Ověř, že aplikace běží, a obnov spojení.");
    pairing = null;
    $("pairing").hidden = true;
  } finally { syncing = false; }
}

function receive(snapshot, own = false) {
  const names = snapshot.table.players.map(p => p.name);
  const oldNames = state?.table.players.map(p => p.name);
  const changed = state?.rev !== snapshot.rev;
  const newChips = String(state?.table.chips) !== String(snapshot.table.chips);
  state = snapshot;
  if (JSON.stringify(names) !== JSON.stringify(oldNames)) {
    clearSet();
    map.seats = names.map(() => ({}));
    pause("Namapuj místa hráčů před začátkem hry.");
    $("scale").replaceChildren(new Option("Společný vzor","all"),
      ...names.map((name,i) => new Option(name,i)));
    choose(null);
  }
  if (newChips) {
    clearSet();
    setupCounts(state.table.chips);
    pause("Přiřaď barvy hodnotám žetonů.");
    map.palette = [];
    $("denom").replaceChildren(...state.table.chips.map(value => new Option(format(value),value)));
    showPalette();
  }
  if (changed && !own) {
    tracker = new LiveTracker.Tracker();
    showReadiness();
    if (running) $("status").textContent = "Stůl se změnil. Čekám na shodu obrazu s evidencí.";
  }
  if (changed) {
    showRegions();
    showLedger();
  }
  $("undo").disabled = writing || !state.canUndo;
}

function showLedger(reading) {
  const table = state.table;
  $("summary").textContent = "Handa " + table.hand + " · " + phases[table.phase] +
    " · Pot " + format(LiveTracker.potSize(table)) + (reading ? " · Obraz " + totals(reading.pot) : "");
  $("alert").textContent = reading?.issues.pot.length ? "Pot · " + reading.issues.pot.join(" ") : "";
  $("players").replaceChildren(...table.players.map((player,i) => {
    const item = document.createElement("div");
    const amount = document.createElement("strong");
    amount.textContent = format(player.balance);
    item.append(player.name,amount,player.folded ? "Fold" : reading ? "Obraz " + totals(reading.balances[i]) : "");
    if (reading?.issues.seats[i].length) {
      const problem = document.createElement("small");
      problem.textContent = reading.issues.seats[i].join(" ");
      item.append(problem);
    }
    return item;
  }));
}
function totals(values) {
  if (!values.length) return "?";
  if (values.length>3) return format(values[0])+" až "+format(values.at(-1))+" ("+values.length+" možností)";
  return values.map(format).join(" / ");
}

function choose(next) {
  mode = next;
  start = null;
  $("guide").textContent = !mode ? "" : ["color","back"].includes(mode.kind)
    ? "Klikni na barvu v obraze." : "Tažením v obraze označ oblast · " + mode.title;
  showRegions();
  render();
}
function zones() {
  const list = [{owner:map,kind:"pot",title:"Sázky a pot"}];
  map.seats.forEach((owner,i) => list.push({owner,kind:"stack",title:state.table.players[i].name}));
  if ($("folds").checked) {
    list.push({owner:map,kind:"muck",title:"Odhozené karty"});
    map.seats.forEach((owner,i) => list.push({owner,kind:"cards",title:"Karty · "+state.table.players[i].name}));
  }
  return list;
}
function showRegions() {
  const list = zones();
  if ($("folds").checked) list.push({owner:map,kind:"back",title:"Barva rubu"});
  $("regions").replaceChildren(...list.map(zone => {
    const button = document.createElement("button");
    button.textContent = (zone.owner[zone.kind] ? "✓ " : "") + zone.title;
    button.classList.toggle("marked",!!zone.owner[zone.kind]);
    button.classList.toggle("selected",mode?.owner === zone.owner && mode?.kind === zone.kind);
    button.onclick = () => choose(zone);
    return button;
  }));
}
$("folds").onchange = () => {
  $("foldHint").hidden = !$("folds").checked;
  if (!$("folds").checked) delete map.muck;
  choose(null);
};
function showPalette() {
  $("palette").replaceChildren(...map.palette.map((entry,i) => {
    const button = document.createElement("button");
    button.style.borderLeft = "18px solid rgb("+entry.rgb.join(",")+")";
    button.textContent = format(entry.value)+" ×";
    button.onclick = () => {clearSet();map.palette.splice(i,1);showPalette();};
    return button;
  }));
}
function clearSet() {
  delete map.setShapes;
  $("fitResult").textContent = "";
}
function setCounts() {
  const inputs = $("setCounts").querySelectorAll("input");
  return Object.fromEntries(Array.from(inputs,input => [input.dataset.value,input.valueAsNumber]));
}
function setupCounts(values) {
  const preset = {50:10,100:10,500:5,1000:4};
  const usePreset = String([...values].sort((a,b)=>a-b))==="50,100,500,1000";
  function update() {
    clearSet();
    const total = Object.entries(setCounts()).reduce((sum,[value,n]) => sum + Number(value)*n,0);
    $("setTotal").textContent = Number.isSafeInteger(total) ? "Na hráče · "+format(total) : "Doplň počty žetonů.";
  }
  $("setCounts").replaceChildren(...values.map(value => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "number";
    input.min = 1;
    input.max = 200;
    input.dataset.value = value;
    input.value = usePreset ? preset[value] : "";
    input.oninput = update;
    label.append(format(value),input);
    return label;
  }));
  update();
}
$("fit").onclick = () => {
  if (running || !state) return;
  try {
    if (!background) throw Error("Nejdřív ulož prázdný stůl.");
    if (!$("threshold").checkValidity() || !Number.isFinite($("threshold").valueAsNumber))
      throw Error("Zadej práh od 10 do 200.");
    const image = snapshot();
    if (background.width!==image.width || background.height!==image.height)
      throw Error("Rozlišení se změnilo. Ulož nové pozadí.");
    map.threshold = $("threshold").valueAsNumber;
    const shapes = LiveTracker.calibrate(image.data,background.data,image.width,map,state.table,setCounts());
    map.setShapes = shapes;
    delete map.shape;
    map.seats.forEach(seat => delete seat.shape);
    $("shape").textContent = "";
    $("fitResult").textContent = "Změřeno · "+shapes.map((shape,i) =>
      state.table.players[i].name+" ("+shape.pitch.toFixed(1)+" px/vrstva)").join(", ");
    $("status").textContent = "Sada změřena. Ověř v náhledu počty a hodnoty před první sázkou.";
    choose(null);
  } catch (error) {
    clearSet();
    $("fitResult").textContent = error.message;
  }
};
$("color").onclick = () => choose({kind:"color"});
$("sample").onclick = () => choose({kind:"shape",title:"vzorový komínek"});
function snapshot() {
  if (!connected || video.readyState < 2 || !video.videoWidth || performance.now()-lastSeen>2400)
    throw Error("Čekám na živý obraz z telefonu.");
  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = overlay.width = video.videoWidth;
    canvas.height = overlay.height = video.videoHeight;
  }
  context.drawImage(video,0,0);
  return context.getImageData(0,0,canvas.width,canvas.height);
}
$("empty").onclick = () => {
  try {
    background = snapshot();
    clearSet();
    map = {seats:map.seats.map(()=>({})),palette:[],threshold:55};
    showPalette();
    $("shape").textContent = "";
    $("emptyState").textContent = "Pozadí uloženo · "+background.width+" × "+background.height;
    $("mapStatus").textContent = "";
    $("status").textContent = "Rozlož žetony a označ oblasti na stole.";
    choose(zones()[0]);
  } catch (error) { $("status").textContent = error.message; }
};

$("loadMap").onclick = () => {
  if (!background || !state) {
    $("mapStatus").textContent = "Nejdřív připoj kameru a ulož prázdný stůl.";
    return;
  }
  $("mapFile").click();
};
$("mapFile").onchange = async () => {
  const file = $("mapFile").files[0];
  if (!file) return;
  $("mapFile").value = "";
  try {
    if (file.size > 100000) throw Error("Soubor mapy je příliš velký.");
    const data = JSON.parse(await file.text());
    if (running || !background) return;
    map = LiveTracker.restoreMap(data,background.width,background.height,state.table);
    $("threshold").value = map.threshold;
    $("folds").checked = !!map.muck;
    $("foldHint").hidden = !map.muck;
    $("shape").textContent = "";
    $("fitResult").textContent = "";
    boxes = [];
    showPalette();
    choose(null);
    showLedger();
    $("mapStatus").textContent = "Oblasti a barvy načteny. Ověř rámečky, rozlož žetony a změř startovní sadu.";
  } catch (error) { $("mapStatus").textContent = error.message; }
};
$("saveMap").onclick = () => {
  try {
    if (!background || !state) throw Error("Nejdřív ulož prázdný stůl.");
    const data = {
      width:background.width, height:background.height, threshold:$("threshold").valueAsNumber,
      seats:map.seats.map((seat,i)=>({name:state.table.players[i].name,stack:seat.stack,cards:seat.cards})),
      palette:map.palette, pot:map.pot, muck:map.muck, back:map.back
    };
    LiveTracker.restoreMap(data,background.width,background.height,state.table);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    link.download = "PokerApp-mapa.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
    $("mapStatus").textContent = "Mapa obsahuje oblasti a barvy. Po načtení znovu změř sadu.";
  } catch (error) { $("mapStatus").textContent = error.message; }
};

function render(draft) {
  pen.clearRect(0,0,overlay.width,overlay.height);
  const size = Math.max(15,Math.round(overlay.width/65));
  pen.font = "600 "+size+"px system-ui";
  function outline(rect,label,color) {
    if (!rect) return;
    pen.lineWidth = Math.max(2,size/9);
    pen.strokeStyle = color;
    pen.strokeRect(rect.x,rect.y,rect.w,rect.h);
    const y = Math.max(rect.y,size+6);
    pen.fillStyle = "#061321e6";
    pen.fillRect(rect.x,y-size-6,pen.measureText(label).width+10,size+6);
    pen.fillStyle = color;
    pen.fillText(label,rect.x+5,y-4);
  }
  for (const zone of zones()) outline(zone.owner[zone.kind],zone.title,
    zone.kind==="stack"?"#58ebbe":zone.kind==="pot"?"#75ceff":"#ffc473");
  for (const stack of boxes) {
    const label = stack.spread ? "Rozložené · "+stack.counts[0]+"–"+stack.counts.at(-1) : stack.counts.join("/");
    outline(stack.box,stack.problem || label,stack.counts.length?"white":"#ff9078");
  }
  if (draft) outline(draft,mode.title,"white");
}
function point(event) {
  const bounds = overlay.getBoundingClientRect();
  return {
    x: Math.max(0,Math.min(overlay.width-1,Math.floor((event.clientX-bounds.left)*overlay.width/bounds.width))),
    y: Math.max(0,Math.min(overlay.height-1,Math.floor((event.clientY-bounds.top)*overlay.height/bounds.height)))
  };
}
function rectangle(end) {
  return {x:Math.min(start.x,end.x),y:Math.min(start.y,end.y),
    w:Math.abs(start.x-end.x)+1,h:Math.abs(start.y-end.y)+1};
}
overlay.onpointerdown = event => {
  if (!mode || running || !connected || !background) return;
  const pos = point(event);
  if (["back","color"].includes(mode.kind)) {
    try {
      const frame = snapshot();
      const offset = (pos.y*frame.width+pos.x)*4;
      const rgb = Array.from(frame.data.subarray(offset,offset+3));
      if (mode.kind==="back") map.back = rgb;
      else {
        clearSet();
        map.palette.push({value:Number($("denom").value),rgb});
      }
      showPalette();
      choose(null);
    } catch (error) { $("status").textContent = error.message; }
    return;
  }
  start = pos;
  overlay.setPointerCapture(event.pointerId);
};
overlay.onpointermove = event => { if (start) render(rectangle(point(event))); };
overlay.onpointercancel = () => { start = null;render(); };
overlay.onpointerup = event => {
  if (!start) return;
  const rect = rectangle(point(event));
  start = null;
  if (rect.w<5 || rect.h<5) return render();
  if (mode.kind==="shape") {
    const count = $("count").valueAsNumber, cap = $("cap").valueAsNumber;
    const pitch = (rect.h-cap)/count;
    if (!Number.isInteger(count) || count<1 || count>200 || !Number.isFinite(pitch) || pitch<2 || cap<0) {
      $("guide").textContent = "Zkontroluj počet a výšku. Vrstva musí mít aspoň 2 px.";
      return render();
    }
    const scale = $("scale");
    clearSet();
    const owner = scale.value==="all" ? map : map.seats[Number(scale.value)];
    owner.shape = {diameter:rect.w,pitch,cap};
    $("shape").textContent = scale.selectedOptions[0].text+" · "+pitch.toFixed(1)+" px na vrstvu";
    choose(null);
  } else {
    if (mode.kind==="stack") clearSet();
    mode.owner[mode.kind] = rect;
    choose(zones().find(zone => !zone.owner[zone.kind]));
  }
};

async function write(action) {
  if (writing || syncing) return;
  const table = JSON.parse(JSON.stringify(state.table));
  let label = "Vrácena poslední změna";
  if (action) {
    const player = table.players[action.index];
    if (action.kind==="bet") {
      player.balance -= action.amount;
      player.bets[table.phase] += action.amount;
      label = player.name+" · příhoz "+format(action.amount);
      if (action.detail?.length) {
        const parts = action.detail.map(part=>part.count+" × "+format(part.value));
        label += " ("+parts.join(" + ")+") · "+format(player.balance+action.amount)+" → "+format(player.balance);
      }
    } else {
      player.folded = true;
      label = player.name+" · fold";
    }
  } else pause("Po vrácení změny je automatický zápis pozastaven.");
  writing = true;
  $("undo").disabled = true;
  try {
    const result = await request("/api",state.rev+"\n"+(action ? JSON.stringify(table) : "undo"));
    if (!result.table) throw Error();
    receive(result,true);
    if (result.error) {
      pause(result.error);
      return;
    }
    if (action && running) tracker.accepted(action);
    const event = document.createElement("li");
    event.textContent = new Date().toLocaleTimeString("cs-CZ")+" · "+label;
    $("events").prepend(event);
    if ($("events").children.length>20) $("events").lastChild.remove();
  } catch { pause("Výsledek zápisu není znám. Před pokračováním zkontroluj Stůl."); }
  finally { writing = false; $("undo").disabled = !state.canUndo; }
}
$("undo").onclick = () => {
  if (!writing && !syncing && confirm("Vrátit poslední změnu u stolu a pozastavit automatický zápis?")) write(null);
};
function calibrationProblem() {
  const threshold = $("threshold").valueAsNumber;
  return !connected || !background ? "Připoj kameru a ulož prázdný stůl."
    : !state || state.table.players.length<2 ? "Přidej ve Stole alespoň dva hráče."
    : !$("threshold").checkValidity() || !Number.isFinite(threshold) ? "Zadej práh od 10 do 200."
    : LiveTracker.validate(map,state.table);
}
$("run").onclick = () => {
  if (running) return pause("Automatický zápis pozastaven.");
  const problem = $("folds").checked && !map.muck ? "Vyznač místo pro odhozené karty." : calibrationProblem();
  if (problem) return pause(problem);
  map.threshold = $("threshold").valueAsNumber;
  choose(null);
  tracker = new LiveTracker.Tracker();
  running = true;
  showReadiness();
  $("settings").inert = true;
  $("run").textContent = "Pozastavit zápis";
  $("status").textContent = "Porovnávám obraz s počátečními stacky…";
};

function analyze(now) {
  if (!connected) return;
  const frameNumber = video.getVideoPlaybackQuality?.().totalVideoFrames || video.currentTime;
  if (video.readyState<2 || frameNumber===lastFrame) {
    if (now-lastSeen>2600) disconnect("Obraz se zastavil. Obnov spojení.");
    return;
  }
  lastSeen = now;
  lastFrame = frameNumber;
  if (background && (background.width!==video.videoWidth || background.height!==video.videoHeight)) {
    background = null;
    clearSet();
    boxes = [];
    pause("Rozlišení se změnilo. Ulož nové pozadí a znovu namapuj stůl.");
    map = {seats:map.seats.map(()=>({})),palette:[],threshold:55};
    $("emptyState").textContent = "Pozadí chybí.";
    $("shape").textContent = "";
    showPalette();
    choose(null);
  }
  if (writing || start || now-lastSample < (running ? 230 : 750)) return;
  lastSample = now;
  if (!running) {
    if (calibrationProblem()) {
      if (boxes.length) {
        boxes = [];
        render();
        if (state) showLedger();
      }
      return;
    }
    map.threshold = $("threshold").valueAsNumber;
  }
  try {
    const image = snapshot();
    const reading = LiveTracker.measure(image.data, background.data, image.width, map);
    boxes = reading.stacks;
    render();
    showLedger(reading);
    if (!running) return;
    const action = tracker.observe(state.table,reading);
    showReadiness();
    $("status").textContent = action.message;
    if (action.kind && !syncing) write(action);
  } catch (error) { pause(error.message); }
}
document.addEventListener("visibilitychange",()=>{
  if (document.hidden && running) pause("Okno bylo skryté. Ověř stav stolu a znovu spusť zápis.");
});
synchronize();
setInterval(synchronize,1500);
if (!control) setInterval(()=>analyze(performance.now()),110);
