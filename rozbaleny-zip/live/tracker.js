"use strict";

(function () {
  const chips = typeof module === "object" ? require("../video/chips.js") : window.PokerChips;

  function overlap(a, b) {
    return a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h;
  }

  function validate(map, table, fitting = false) {
    const zones = [map.pot, ...table.players.map((_, i) => map.seats[i]?.stack)];
    if (map.muck) zones.push(map.muck, ...table.players.map((_, i) => map.seats[i]?.cards));
    if (zones.some(zone => !zone)) return "Dokonči mapu stolu pro všechny hráče.";
    if (zones.some((zone, i) => zones.slice(i+1).some(other => overlap(zone, other))))
      return "Oblasti se překrývají. Uprav je, aby se stejný pohyb nepočítal dvakrát.";
    if (!fitting && !map.setShapes && (!map.shape || map.shape.pitch < 2 || !Number.isFinite(map.shape.pitch)))
      return "Označ vzorový komínek. Jedna vrstva potřebuje alespoň 2 pixely.";
    if (!map.palette.length) return "Kliknutím odeber barvy žetonů.";
    if (map.muck && !map.back) return "Odeber barvu rubu karet.";
    return "";
  }

  function restoreMap(data, width, height, table) {
    if (data.width !== width || data.height !== height)
      throw Error("Mapa vyžaduje stejnou orientaci a rozlišení kamery jako při uložení.");
    if (!Array.isArray(data.seats) || data.seats.length !== table.players.length ||
        data.seats.some((seat,i) => seat.name !== table.players[i].name))
      throw Error("Nejdřív nastav stejná jména a pořadí hráčů jako v mapě.");
    function rect(box) {
      const {x,y,w,h} = box;
      if (![x,y,w,h].every(Number.isInteger) || x<0 || y<0 || w<5 || h<5 || x+w>width || y+h>height)
        throw Error("Oblast v mapě leží mimo obraz.");
      return {x,y,w,h};
    }
    function rgb(color) {
      if (!Array.isArray(color) || color.length!==3 || color.some(c=>!Number.isInteger(c)||c<0||c>255))
        throw Error("Neplatný vzorek barvy.");
      return color;
    }
    if (!Array.isArray(data.palette) || data.palette.length>100 ||
        data.palette.some(sample => !table.chips.includes(sample.value)))
      throw Error("Hodnoty žetonů v mapě neodpovídají stolu.");
    if (!Number.isInteger(data.threshold) || data.threshold<10 || data.threshold>200)
      throw Error("Neplatný práh odlišení pozadí.");
    const restored = {
      seats:data.seats.map(seat => ({stack:rect(seat.stack), cards:data.muck ? rect(seat.cards) : undefined})),
      pot:rect(data.pot), threshold:data.threshold,
      palette:data.palette.map(sample=>({value:sample.value,rgb:rgb(sample.rgb)}))
    };
    if (data.muck) {
      restored.muck = rect(data.muck);
      restored.back = rgb(data.back);
    }
    const issue = validate(restored,table,true);
    if (issue) throw Error(issue);
    return restored;
  }

  function calibrate(frame, background, width, map, table, counts) {
    const problem = validate(map,table,true);
    if (problem) throw Error(problem);
    const entries = Object.entries(counts);
    if (entries.length < 2 || entries.some(([value,n]) => !Number.isInteger(n) || n<1 || n>200 ||
        !map.palette.some(sample => sample.value===Number(value))))
      throw Error("Pro každou barvu přidej vzorek a zadej počet od 1 do 200.");
    const total = entries.reduce((sum,[value,n]) => sum + Number(value)*n,0);
    if (table.players.some(player => player.balance!==total) || potSize(table))
      throw Error("Sada má hodnotu " + total + ". Před kalibrací ověř startovní stacky a prázdný pot.");
    return map.seats.map((seat,i) => {
      try {
        const boxes = chips.colorBoxes(frame,background,width,seat.stack,map.palette,map.threshold);
        return chips.fitSet(boxes,counts);
      } catch (error) {
        throw Error("Hráč " + table.players[i].name + " · " + error.message);
      }
    });
  }

  function cardPixels(frame, background, width, rect, rgb) {
    let count = 0;
    for (let y = rect.y; y < rect.y + rect.h; y++) {
      for (let x = rect.x; x < rect.x + rect.w; x++) {
        const pos = (y*width + x)*4;
        let color = 0, change = 0;
        for (let c = 0; c < 3; c++) {
          color += (frame[pos+c] - rgb[c]) ** 2;
          change += (frame[pos+c] - background[pos+c]) ** 2;
        }
        if (change > 55*55 && color < 58*58) count++;
      }
    }
    return count;
  }

  function measure(frame, background, width, map) {
    const stacks = [];
    function read(zone, shape = map.shape, index = null) {
      let reading;
      if (map.setShapes) {
        const boxes = chips.colorBoxes(frame,background,width,zone,map.palette,map.threshold);
        const isPot = index === null;
        reading = chips.readSet(boxes, isPot ? map.setShapes : [map.setShapes[index]], isPot);
      } else {
        reading = chips.readZone(frame, background, width, zone, shape, map.palette, map.threshold);
      }
      stacks.push(...reading.stacks);
      return reading;
    }
    const cards = rect => cardPixels(frame, background, width, rect, map.back);
    const seats = map.seats.map((seat,i) => read(seat.stack, seat.shape || map.shape,i));
    const pot = read(map.pot);
    return {
      balances: seats.map(reading => reading.totals),
      pot: pot.totals,
      piles: map.setShapes ? {seats:seats.map(seat=>seat.stacks), pot:pot.stacks} : null,
      issues: {seats: seats.map(reading => reading.issues), pot: pot.issues},
      cards: map.muck ? map.seats.map(seat => cards(seat.cards)) : [],
      muck: map.muck ? cards(map.muck) : 0,
      stacks
    };
  }

  const potSize = table => table.players.reduce((total, player) =>
    total + player.bets.reduce((a,b) => a+b, 0), 0);
  const active = player => !player.folded && (player.balance > 0 || player.bets.some(value => value > 0));

  function byValue(stacks) {
    const groups = new Map();
    for (const stack of stacks) {
      const value = stack.box.value;
      if (!groups.has(value)) groups.set(value,[]);
      groups.get(value).push(stack);
    }
    return groups;
  }

  const sumEstimate = group => group.reduce((total,s) => total+s.estimate,0);
  const sumMin = group => group.reduce((total,s) => total+s.counts[0],0);
  const sumMax = group => group.reduce((total,s) => total+s.counts.at(-1),0);

  // Match old wagers in place. A noisy rereading of an untouched pile
  // must not increase the range of values of the next wager.
  function potMovement(previous, current) {
    const added = [...current], removed = [];
    for (const old of previous) {
      const index = added.findIndex(next => {
        const a = old.box, b = next.box;
        const offset = Math.hypot(a.x+a.w/2-b.x-b.w/2, a.y+a.h-b.y-b.h);
        return offset < old.diameter*0.25 && Math.abs(a.w-b.w)<old.diameter*0.18 &&
          Math.abs(a.h-b.h)<old.pitch*0.65 && Math.abs(a.area-b.area)<a.area*0.18;
      });
      if (index<0) removed.push(old);
      else added.splice(index,1);
    }
    if (!added.length && !removed.length) return {min:0,max:0,estimate:0,spread:false};
    return {
      min:Math.max(0,sumMin(added)-sumMax(removed)),
      max:sumMax(added)-sumMin(removed),
      estimate:sumEstimate(added)-sumEstimate(removed),
      spread:[...added,...removed].some(stack=>stack.spread)
    };
  }

  function seatMovement(previous,current) {
    const height = sumEstimate(previous)-sumEstimate(current);
    if (previous.length!==1 || current.length!==1) return {height,area:null,available:Infinity};
    const old = previous[0], next = current[0];
    // The top face has approximately constant area. The change in the
    // coloured silhouette is mostly the visible side of the removed layers.
    const layerArea = old.pitch*(old.box.w+next.box.w)/2;
    const area = (old.box.area-next.box.area)/layerArea;
    return {height,area,available:Infinity};
  }

  function resolveCount(move,pot) {
    if (move.height<0.5 || pot.max<1) return null;
    // Two well-defined but contradictory estimates need another observation.
    if (move.area!==null && pot.max>pot.min && Math.abs(move.height-move.area)>=0.9 &&
        Math.abs(move.height-Math.round(move.height))<0.2 &&
        Math.abs(move.area-Math.round(move.area))<0.2) return null;
    const candidates = [];
    for (let n=Math.max(1,pot.min,Math.ceil(move.height-1.15)); n<=Math.min(pot.max,move.height+1.15); n++) {
      if (pot.spread && Math.abs(move.height-n)>0.75) continue;
      if (Math.abs(move.height-n)>0.85 && (move.area===null || Math.abs(move.area-n)>0.5)) continue;
      let cost = (move.height-n)**2;
      if (move.area!==null) cost += 0.6*Math.min(2,(move.area-n)**2);
      if (!pot.spread) cost += 0.25*Math.min(2,(pot.estimate-n)**2);
      candidates.push({n,cost});
    }
    candidates.sort((a,b)=>a.cost-b.cost);
    if (!candidates.length || candidates[0].cost>1.8 ||
        (candidates.length>1 && candidates[1].cost-candidates[0].cost<0.32)) return null;
    return candidates[0].n;
  }

  function inventory(piles, table) {
    return piles.seats.map((seat,i) => {
      const amounts = new Map();
      let total = 0;
      for (const [value,group] of byValue(seat)) {
        const count = Math.round(sumEstimate(group));
        amounts.set(value,count);
        total += value*count;
      }
      // On reconnect the balance can be known while the breakdown is ambiguous.
      return total===table.players[i].balance ? amounts : null;
    });
  }

  function comparePiles(table, previous, current, holdings) {
    const oldPot = byValue(previous.pot), newPot = byValue(current.pot);
    const values = new Set([...oldPot.keys(),...newPot.keys()]);
    const changes = new Map();
    for (const [i,seat] of current.seats.entries()) {
      const before = byValue(previous.seats[i]), after = byValue(seat);
      for (const value of new Set([...before.keys(),...after.keys()])) {
        const old = before.get(value)||[], now = after.get(value)||[];
        const movement = seatMovement(old,now);
        if (holdings[i]) {
          const known = holdings[i].get(value)||0;
          movement.available = known;
          if (!now.length) movement.height = known;
        }
        if (Math.abs(movement.height)<0.5) continue;
        if (movement.height<0 || changes.has(value)) return null;
        values.add(value);
        changes.set(value,{i,movement});
      }
    }
    const deltas = table.players.map(()=>0);
    const detail = [];
    for (const value of values) {
      const pot = potMovement(oldPot.get(value)||[],newPot.get(value)||[]);
      const change = changes.get(value);
      if (!change) {
        if (pot.min>0 || pot.max<0) return null;
        continue;
      }
      const {i,movement} = change;
      const count = resolveCount(movement,pot);
      if (!count || count>movement.available || !active(table.players[i])) return null;
      deltas[i] += count*value;
      if (deltas[i]>table.players[i].balance) return null;
      detail.push({value,count});
    }
    detail.sort((a,b)=>a.value-b.value);
    return {deltas,detail};
  }

  // Find a single distribution consistent with all visible stacks and the pot.
  function match(table, reading) {
    const previousPot = potSize(table);
    const targets = reading.pot.filter(total => total >= previousPot).map(total => total - previousPot);
    if (!targets.length || reading.balances.some(values => !values.length)) return null;
    const max = Math.max(...targets);
    let paths = new Map([[0, []]]);
    let work = 0;
    for (const [i, player] of table.players.entries()) {
      const next = new Map();
      for (const value of reading.balances[i]) {
        const delta = player.balance - value;
        if (delta < 0 || delta > max || (delta && !active(player))) continue;
        for (const [sum, path] of paths) {
          if (++work > 25000) return null;
          if (sum + delta > max) continue;
          next.set(sum + delta, next.has(sum + delta) || !path ? null : [...path, delta]);
        }
      }
      paths = next;
    }
    const valid = targets.filter(total => paths.has(total));
    return valid.length === 1 ? paths.get(valid[0]) : null;
  }

  class Tracker {
    constructor() {
      this.ready = false;
      this.held = [];
      this.muck = 0;
      this.previous = null;
      this.resetCandidate();
    }

    resetCandidate() {
      this.candidate = "";
      this.count = 0;
    }

    observe(table, reading) {
      const waiting = message => {
        this.resetCandidate();
        return {message};
      };
      if (!reading.pot.length || reading.balances.some(values=>!values.length))
        return waiting("Čekám na čitelné stacky a pot.");
      const usePiles = this.ready && this.previous && reading.piles;
      const comparison = usePiles ? comparePiles(table,this.previous,reading.piles,this.holdings) : null;
      if (usePiles && !comparison)
        return waiting("Změna žetonů u hráče a v potu není jednoznačná. Čekám na další záběr.");
      const deltas = comparison ? comparison.deltas : match(table,reading);
      if (!deltas) return waiting("Čekám na čitelné stacky a shodu s potem.");
      const changed = deltas.flatMap((amount,i) => amount ? [i] : []);
      if (changed.length > 1) return waiting("Změnilo se více stacků najednou. Zkontroluj stůl.");
      if (!this.ready && changed.length) return waiting("Nejprve musí obraz odpovídat evidenci stolu.");
      const live = table.players.filter(active).length;
      const lost = [];
      if (this.ready) {
        reading.cards.forEach((value,i) => {
          const player = table.players[i];
          if (active(player) && player.balance && this.held[i] >= 100 && value < this.held[i]*0.15)
            lost.push(i);
        });
      }
      if (lost.length && (changed.length || lost.length !== 1))
        return waiting("Současný pohyb karet a žetonů. Čekám na jednoznačnou akci.");
      if (lost.length && reading.muck - this.muck < this.held[lost[0]]*0.35)
        return waiting("Karty zmizely, odhoz zatím není vidět.");
      const index = changed[0] ?? lost[0];
      if (index !== undefined && live < 2) return waiting("Zbývá jeden hráč. Rozděl pot ve Stole.");
      const kind = changed.length ? "bet" : lost.length ? "fold" : "stable";
      const signature = JSON.stringify([kind, index, deltas, comparison?.detail, reading.cards.map(v => v >= 100)]);
      if (signature !== this.candidate) {
        this.candidate = signature;
        this.count = 0;
      }
      if (++this.count < 4) return {message:"Ověřuji stabilitu obrazu…"};
      if (kind === "stable") {
        if (!this.ready && reading.piles) {
          this.previous = reading.piles;
          this.holdings = inventory(reading.piles,table);
        }
        this.ready = true;
        this.held = reading.cards.map((value,i) => value >= 100 ? value : this.held[i] || 0);
        this.muck = reading.muck;
        return {message:"Stacky a pot souhlasí. Sleduji hru."};
      }
      return { kind, index, amount: deltas[index], detail:comparison?.detail,
        piles:reading.piles, message:"Zapisuji akci…" };
    }

    accepted(action) {
      if (action.kind==="bet" && action.piles) {
        this.previous = action.piles;
        const amounts = this.holdings[action.index];
        if (amounts) {
          for (const {value,count} of action.detail) amounts.set(value,amounts.get(value)-count);
        }
      }
      if (action.kind==="fold") this.held[action.index] = 0;
      this.resetCandidate();
    }
  }

  const api = {validate, restoreMap, calibrate, measure, match, Tracker, potSize};
  if (typeof module === "object") module.exports = api;
  else window.LiveTracker = api;
})();
