"use strict";

const byId = id => document.getElementById(id);
const video = byId("video");
const canvas = byId("canvas");
const context = canvas.getContext("2d", { willReadFrequently: true });
const buffer = document.createElement("canvas");
const bufferContext = buffer.getContext("2d", { willReadFrequently: true });
const frames = {};
const regions = {};
const palette = [];
const names = { empty: "Prázdný stůl", before: "Před sázkou", after: "Po sázce" };
const colors = { stack: "#bcf584", bet: "#71dbff", sample: "#ffe271" };
let sourceUrl;
let activeFrame;
let sample;
let mode;
let start;
let inspection = {};
let tableContext;

function notifyTable(amount = null, crossChecked = false) {
  if (!tableContext) return;
  window.parent.postMessage({
    type: "poker-video-result", id: tableContext.id, amount, crossChecked
  }, location.origin);
}

window.addEventListener("message", event => {
  if (window.parent === window || event.source !== window.parent || event.origin !== location.origin) return;
  if (event.data?.type !== "poker-video-context") return;
  const next = event.data.context;
  if (!next || typeof next.id !== "string" || !Number.isSafeInteger(next.balance) || !Array.isArray(next.chips)) return;
  const previous = tableContext;
  tableContext = next;
  byId("known").value = next.balance;
  byId("known").readOnly = true;
  byId("chip-values").replaceChildren(...next.chips.map(value => {
    const option = document.createElement("option");
    option.value = value;
    return option;
  }));
  if (previous?.id !== next.id) {
    delete frames.before;
    delete frames.after;
    activeFrame = frames.empty ? "empty" : undefined;
    byId("expected").value = "";
    updateFrames();
  }
  if (previous && (previous.index !== next.index || previous.name !== next.name)) {
    delete regions.stack;
    delete regions.bet;
    sample = undefined;
    updateGeometry();
  }
  start = undefined;
  setMode(undefined);
  invalidate();
  redraw();
  status("Sledovaný hráč: " + next.name + ". Výsledek můžeš přenést do formuláře sázky.");
});

function status(message) {
  byId("status").textContent = message;
}

function showResult(message, details = []) {
  const heading = document.createElement("strong");
  heading.textContent = message;
  const result = byId("result");
  result.replaceChildren(heading);
  for (const detail of details) {
    const line = document.createElement("div");
    line.textContent = detail;
    result.append(line);
  }
}

function invalidate() {
  inspection = {};
  byId("result").replaceChildren();
  notifyTable();
}

function outline(rect, color, label) {
  context.strokeStyle = color;
  context.lineWidth = Math.max(2, canvas.width / 550);
  context.strokeRect(rect.x, rect.y, rect.w, rect.h);
  if (!label) return;
  context.font = `${Math.max(14, canvas.width / 75)}px system-ui`;
  const textWidth = context.measureText(label).width;
  const labelY = Math.max(22, rect.y);
  context.fillStyle = "#101914";
  context.fillRect(rect.x, labelY - 23, textWidth + 8, 24);
  context.fillStyle = color;
  context.fillText(label, rect.x + 4, labelY - 4);
}

function redraw(draft) {
  if (!activeFrame) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }
  context.putImageData(frames[activeFrame].image, 0, 0);
  for (const [region, rect] of Object.entries(regions)) outline(rect, colors[region]);
  if (sample?.time === frames[activeFrame].time) outline(sample.rect, colors.sample);
  for (const stack of inspection[activeFrame] ?? []) {
    const label = stack.counts.length ? `${stack.counts.join("/")} ks · ${shortList(stack.totals)}` : "?";
    outline(stack.box, stack.counts.length ? "#fff" : "#ff9d90", label);
  }
  if (draft) outline(draft, colors[mode]);
}

function updateFrames() {
  const buttons = Object.entries(frames).map(([key, frame]) => {
    const button = document.createElement("button");
    button.textContent = `${names[key]} · ${frame.time.toFixed(2)} s`;
    button.setAttribute("aria-pressed", String(key === activeFrame));
    button.addEventListener("click", () => {
      activeFrame = key;
      updateFrames();
      redraw();
    });
    return button;
  });
  byId("frames").replaceChildren(...buttons);
}

byId("file").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;
  if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  sourceUrl = URL.createObjectURL(file);
  video.src = sourceUrl;
  for (const key of Object.keys(frames)) delete frames[key];
  for (const key of Object.keys(regions)) delete regions[key];
  palette.length = 0;
  sample = activeFrame = start = undefined;
  setMode(undefined);
  invalidate();
  updateFrames();
  updatePalette();
  updateGeometry();
  redraw();
  status("Posuň video na požadovaný čas a ulož snímek.");
});
video.addEventListener("error", () => status("Video se nepodařilo otevřít. Zkus soubor MP4 s videem H.264."));

for (const button of document.querySelectorAll("[data-frame]")) {
  button.addEventListener("click", () => {
    if (video.readyState < 2 || video.seeking || !video.videoWidth) {
      status("Počkej, až bude vybraný snímek videa připravený.");
      return;
    }
    video.pause();
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = buffer.width = video.videoWidth;
      canvas.height = buffer.height = video.videoHeight;
    } else if (buffer.width !== canvas.width || buffer.height !== canvas.height) {
      buffer.width = canvas.width;
      buffer.height = canvas.height;
    }
    bufferContext.drawImage(video, 0, 0);
    activeFrame = button.dataset.frame;
    frames[activeFrame] = {
      image: bufferContext.getImageData(0, 0, buffer.width, buffer.height),
      time: video.currentTime
    };
    invalidate();
    updateFrames();
    redraw();
    status(`Uložen snímek „${names[activeFrame]}“.`);
  });
}

function setMode(next) {
  mode = next;
  for (const button of document.querySelectorAll("[data-mode]")) {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  }
}

for (const button of document.querySelectorAll("[data-mode]")) {
  button.addEventListener("click", () => {
    if (!activeFrame) return status("Nejdřív ulož snímek.");
    setMode(button.dataset.mode);
    status(mode === "color" ? "Klikni do středu viditelné boční vrstvy žetonu." : "Tažením na snímku vyznač obdélník.");
  });
}

function point(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(canvas.width - 1, Math.floor((event.clientX - bounds.left) * canvas.width / bounds.width))),
    y: Math.max(0, Math.min(canvas.height - 1, Math.floor((event.clientY - bounds.top) * canvas.height / bounds.height)))
  };
}

function rectangle(first, last) {
  return {
    x: Math.min(first.x, last.x), y: Math.min(first.y, last.y),
    w: Math.abs(first.x - last.x) + 1, h: Math.abs(first.y - last.y) + 1
  };
}

function addColor({ x, y }) {
  const value = byId("value").valueAsNumber;
  if (!Number.isSafeInteger(value) || value <= 0) return status("Zadej kladnou celočíselnou hodnotu žetonu.");
  const { data } = frames[activeFrame].image;
  const index = (y * canvas.width + x) * 4;
  palette.push({ value, rgb: Array.from(data.subarray(index, index + 3)) });
  invalidate();
  updatePalette();
  redraw();
  status(`Přidán vzorek barvy pro žeton hodnoty ${value}.`);
}

function updatePalette() {
  byId("palette").replaceChildren(...palette.map((entry, index) => {
    const button = document.createElement("button");
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.backgroundColor = `rgb(${entry.rgb.join(",")})`;
    button.append(swatch, ` ${entry.value} ×`);
    button.setAttribute("aria-label", `Odebrat vzorek hodnoty ${entry.value}`);
    button.addEventListener("click", () => {
      palette.splice(index, 1);
      invalidate();
      updatePalette();
      redraw();
    });
    return button;
  }));
}

canvas.addEventListener("pointerdown", event => {
  if (!mode || !activeFrame) return;
  if (mode === "color") return addColor(point(event));
  start = point(event);
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", event => {
  if (start) redraw(rectangle(start, point(event)));
});
canvas.addEventListener("pointercancel", () => {
  start = undefined;
  redraw();
});
canvas.addEventListener("pointerup", event => {
  if (!start) return;
  const rect = rectangle(start, point(event));
  start = undefined;
  if (rect.w < 5 || rect.h < 5) return redraw();
  if (mode === "sample") sample = { rect, time: frames[activeFrame].time };
  else regions[mode] = rect;
  setMode(undefined);
  invalidate();
  updateGeometry();
  redraw();
  status("Oblast byla uložena.");
});

byId("clear-bet").addEventListener("click", () => {
  delete regions.bet;
  invalidate();
  redraw();
});

function geometry() {
  const count = byId("sample-count").valueAsNumber;
  const cap = byId("cap").valueAsNumber;
  if (!sample || !Number.isInteger(count) || count < 1 || count > 200 || !Number.isFinite(cap) || cap < 0) return null;
  const pitch = (sample.rect.h - cap) / count;
  return { diameter: sample.rect.w, cap, pitch };
}

function updateGeometry() {
  const value = geometry();
  byId("geometry").textContent = value
    ? `Komínek široký ${value.diameter} px · výška vrstvy ${value.pitch.toFixed(1)} px`
    : "Komínek zatím není změřený.";
}

for (const id of ["sample-count", "cap", "threshold", "known", "expected"]) {
  byId(id).addEventListener("input", () => {
    invalidate();
    updateGeometry();
    redraw();
  });
}

function shortList(amounts) {
  if (!amounts.length) return "nečitelné";
  return amounts.slice(0, 8).join(", ") + (amounts.length > 8 ? ` a dalších ${amounts.length - 8}` : "");
}

function optionalAmount(id) {
  const input = byId(id);
  if (!input.value && !input.validity.badInput) return null;
  if (!Number.isSafeInteger(input.valueAsNumber) || input.valueAsNumber < 0) {
    throw new Error("Částky zadej jako nezáporná celá čísla.");
  }
  return input.valueAsNumber;
}

function overlap(first, second) {
  return first.x < second.x + second.w && second.x < first.x + first.w &&
    first.y < second.y + second.h && second.y < first.y + first.h;
}

function analyze() {
  invalidate();
  if (!frames.empty || !frames.before || !frames.after) throw new Error("Ulož všechny tři snímky.");
  if (frames.before.time >= frames.after.time) throw new Error("Snímek po sázce musí být později než snímek před sázkou.");
  const shape = geometry();
  if (!shape || shape.pitch < 2 || !regions.stack || !palette.length) {
    throw new Error("Vyznač stack a vzorový komínek, přidej barvy. Vrstva musí mít alespoň 2 px výšky.");
  }
  if (regions.bet && overlap(regions.stack, regions.bet)) throw new Error("Oblasti stacku a sázky se musí vejít vedle sebe.");
  const threshold = byId("threshold").valueAsNumber;
  if (!Number.isFinite(threshold) || threshold < 10 || threshold > 200) throw new Error("Hranice změny musí být 10 až 200.");
  const known = optionalAmount("known");
  const expected = optionalAmount("expected");
  const readings = { before: {}, after: {} };
  const details = [];
  let unreadable = false;
  for (const key of ["before", "after"]) {
    inspection[key] = [];
    for (const [region, rect] of Object.entries(regions)) {
      const read = PokerChips.readZone(frames[key].image.data, frames.empty.image.data, canvas.width, rect, shape, palette, threshold);
      inspection[key].push(...read.stacks);
      readings[key][region] = read.totals;
      details.push(`${names[key]} · ${region === "stack" ? "stack" : "sázková oblast"} · ${shortList(read.totals)}`);
      details.push(...read.issues);
      if (!read.totals.length) unreadable = true;
    }
  }
  activeFrame = "after";
  updateFrames();
  redraw();
  if (unreadable) return showResult("Sázku nelze z těchto snímků určit.", details);
  const result = PokerChips.reconcile(
    readings.before.stack, readings.after.stack, readings.before.bet ?? null, readings.after.bet ?? null, known, expected
  );
  const amount = result.amounts[0];
  const messages = {
    "known-mismatch": "Přečtený počáteční stack neodpovídá zadanému stacku.",
    conflict: "Změny v obraze si odporují nebo stack vzrostl.",
    ambiguous: `Možné sázky · ${shortList(result.amounts)}`,
    "expected-mismatch": `Obraz ukazuje ${amount}, zadaná sázka je ${expected}.`,
    unique: amount === 0 ? "Sázka v obraze nepřibyla." : regions.bet
      ? `Úbytek stacku a přírůstek v sázce se shodují · ${amount}`
      : `Sázka odhadnutá z úbytku stacku · ${amount}`
  };
  showResult(messages[result.state], details);
  if (result.state === "unique" && amount > 0) notifyTable(amount, !!regions.bet);
}

byId("analyze").addEventListener("click", () => {
  try {
    analyze();
  } catch (error) {
    redraw();
    showResult(error.message);
  }
});
