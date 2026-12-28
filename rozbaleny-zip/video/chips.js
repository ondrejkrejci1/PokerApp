(function () {
  "use strict";

  const MAX_TOTALS = 3000;

  function distance(first, second) {
    return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
  }

  function sumChoices(totals, choices) {
    const sums = new Set();
    for (const total of totals) {
      for (const choice of choices) {
        sums.add(total + choice);
        if (sums.size > MAX_TOTALS) throw new Error("Příliš mnoho možných částek. Zkontroluj barvy a záběr.");
      }
    }
    return sums;
  }

  function components(frame, background, width, rect, threshold) {
    const { x, y, w, h } = rect;
    const mask = new Uint8Array(w * h);
    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w; col++) {
        const index = ((y + row) * width + x + col) * 4;
        const difference = Math.hypot(
          frame[index] - background[index],
          frame[index + 1] - background[index + 1],
          frame[index + 2] - background[index + 2]
        );
        if (difference >= threshold) mask[row * w + col] = 1;
      }
    }

    return connectedBoxes(mask, rect);
  }

  function connectedBoxes(mask, rect, trim = false) {
    const {x,y,w,h} = rect;
    const queue = new Int32Array(mask.length);
    const boxes = [];
    for (let start = 0; start < mask.length; start++) {
      if (!mask[start]) continue;
      const label = mask[start];
      let left = w, right = 0, top = h, bottom = 0, length = 1;
      queue[0] = start;
      mask[start] = 0;
      for (let head = 0; head < length; head++) {
        const index = queue[head];
        const col = index % w;
        const row = Math.floor(index / w);
        left = Math.min(left, col);
        right = Math.max(right, col);
        top = Math.min(top, row);
        bottom = Math.max(bottom, row);
        for (const neighbor of [
          col > 0 ? index - 1 : -1,
          col + 1 < w ? index + 1 : -1,
          row > 0 ? index - w : -1,
          row + 1 < h ? index + w : -1
        ]) {
          if (neighbor < 0 || mask[neighbor] !== label) continue;
          mask[neighbor] = 0;
          queue[length++] = neighbor;
        }
      }
      if (trim && length >= 20) {
        const rows = new Uint32Array(bottom-top+1);
        const cols = new Uint32Array(right-left+1);
        for (let i=0; i<length; i++) {
          rows[Math.floor(queue[i]/w)-top]++;
          cols[queue[i]%w-left]++;
        }
        // Trim thin extensions from shadows at the edge of a stack.
        const rowLimit = Math.max(...rows)*0.27;
        const colLimit = Math.max(...cols)*0.27;
        bottom = top + rows.findLastIndex(n => n>=rowLimit);
        right = left + cols.findLastIndex(n => n>=colLimit);
        top += rows.findIndex(n => n>=rowLimit);
        left += cols.findIndex(n => n>=colLimit);
      }
      boxes.push({
        x: x + left, y: y + top, w: right - left + 1, h: bottom - top + 1,
        label, area: length, clipped: left === 0 || top === 0 || right === w - 1 || bottom === h - 1
      });
    }
    return boxes;
  }

  // Classify individual pixels before finding neighbours. White edge marks
  // can interrupt a layer, so close short gaps by voting within each colour.
  function colorBoxes(frame, background, width, rect, palette, threshold) {
    const {x,y,w,h} = rect;
    const values = [...new Set(palette.map(sample => sample.value))];
    const samples = palette.map(sample => ({label: values.indexOf(sample.value)+1, rgb: sample.rgb}));
    const labels = new Uint16Array(w*h);
    const mask = new Uint16Array(w*h);
    for (let row=0; row<h; row++) {
      for (let col=0; col<w; col++) {
        const offset = ((y+row)*width+x+col)*4;
        const r = frame[offset], g = frame[offset+1], b = frame[offset+2];
        const diff = (r-background[offset])**2 + (g-background[offset+1])**2 + (b-background[offset+2])**2;
        if (diff < threshold*threshold) continue;
        let best = 70*70;
        for (const sample of samples) {
          const rgb = sample.rgb;
          const dr = r-rgb[0], dg = g-rgb[1], db = b-rgb[2];
          const error = dr*dr + dg*dg + db*db + 2*((dr-dg)**2 + (dg-db)**2 + (db-dr)**2);
          if (error < best) {
            labels[row*w+col] = sample.label;
            best = error;
          }
        }
      }
    }
    const votes = new Uint8Array(values.length+1);
    for (let row=0; row<h; row++) {
      for (let col=0; col<w; col++) {
        votes.fill(0);
        let majority = 5;
        for (let dy=Math.max(0,row-2); dy<=Math.min(h-1,row+2); dy++) {
          for (let dx=Math.max(0,col-2); dx<=Math.min(w-1,col+2); dx++) {
            const label = labels[dy*w+dx];
            if (label && ++votes[label] > majority) {
              majority = votes[label];
              mask[row*w+col] = label;
            }
          }
        }
      }
    }
    return connectedBoxes(mask,rect,true).map(box => ({...box,value:values[box.label-1]}));
  }

  function layerOptions(frame, width, box, y, pitch, palette) {
    const sample = [0, 0, 0];
    let pixels = 0;
    for (let row = Math.round(y - pitch * 0.18); row <= Math.round(y + pitch * 0.18); row++) {
      for (let col = box.x + Math.floor(box.w * 0.32); col < box.x + box.w * 0.68; col++) {
        const index = (row * width + col) * 4;
        for (let channel = 0; channel < 3; channel++) sample[channel] += frame[index + channel];
        pixels++;
      }
    }
    const rgb = sample.map(value => value / pixels);
    const ranks = palette.map(entry => ({ ...entry, error: distance(entry.rgb, rgb) }))
      .sort((first, second) => first.error - second.error);
    if (ranks[0].error > 72) return [];
    return [...new Set(ranks.filter(rank => rank.error <= ranks[0].error + 18).map(rank => rank.value))];
  }

  function readZone(frame, background, width, rect, geometry, palette, threshold) {
    const { diameter, cap, pitch } = geometry;
    let totals = new Set([0]);
    const stacks = [];
    const issues = [];
    const boxes = components(frame, background, width, rect, threshold);
    const minimumArea = Math.max(12, diameter * pitch * 0.2);
    let smallArea = 0;
    for (const box of boxes) {
      if (box.area >= minimumArea) continue;
      smallArea += box.area;
    }
    if (smallArea > diameter * pitch) issues.push("Mnoho drobných změn pozadí. Zkus mírně zvýšit práh.");
    for (const box of boxes.filter(candidate => candidate.area >= minimumArea)) {
      const stack = { box, counts: [], totals: [] };
      stacks.push(stack);
      if (box.clipped) {
        stack.problem = "Okraj";
        issues.push("Obrys se dotýká hranice. Zkontroluj okraj oblasti.");
      } else if (box.w < diameter * 0.68 || box.w > diameter * 1.28) {
        stack.problem = box.w + " px";
        issues.push(box.w > diameter * 1.28
          ? "Obrys je širší než vzor. Zkontroluj spojené komínky, stíny a šířku vzoru."
          : "Obrys je užší než vzor. Zkontroluj místní vzor a práh.");
      } else if (box.area < box.w * box.h * 0.45) {
        stack.problem = "Tvar";
        issues.push("Neúplný obrys. Zkontroluj zakrytí nebo sniž práh.");
      }
      if (stack.problem) {
        continue;
      }
      const estimate = (box.h - cap) / pitch;
      const guesses = [...new Set([Math.floor(estimate), Math.ceil(estimate)])]
        .filter(count => count >= 1 && count <= 200 && Math.abs(estimate - count) <= 0.62);
      const stackTotals = new Set();
      let sampled = false;
      for (const count of guesses) {
        const measuredPitch = (box.h - cap) / count;
        if (measuredPitch < 2) continue;
        sampled = true;
        let possibilities = new Set([0]);
        for (let layer = 0; layer < count; layer++) {
          const center = box.y + box.h - 1 - (layer + 0.5) * measuredPitch;
          possibilities = sumChoices(possibilities, layerOptions(frame, width, box, center, measuredPitch, palette));
          if (!possibilities.size) break;
        }
        if (possibilities.size) stack.counts.push(count);
        for (const amount of possibilities) stackTotals.add(amount);
        if (stackTotals.size > MAX_TOTALS) throw new Error("Příliš mnoho možných hodnot komínku.");
      }
      if (!stackTotals.size) {
        stack.problem = sampled ? "Barva" : "Výška";
        issues.push(sampled
          ? "Barva vrstvy nesedí. Ověř výšku vzoru a přidej vzorek barvy hrany."
          : "Výška nesedí. Zkontroluj počet ve vzoru a horní elipsu.");
      }
      stack.totals = [...stackTotals].sort((a, b) => a - b);
      totals = sumChoices(totals, stackTotals);
    }
    return { totals: issues.length ? [] : [...totals].sort((a, b) => a - b), stacks, issues: [...new Set(issues)] };
  }

  function differences(before, after, direction) {
    const amounts = new Set();
    for (const initial of before) {
      for (const final of after) {
        const amount = (final - initial) * direction;
        if (amount >= 0) amounts.add(amount);
        if (amounts.size > MAX_TOTALS) throw new Error("Příliš mnoho možných rozdílů stacku.");
      }
    }
    return amounts;
  }

  function reconcile(before, after, betBefore, betAfter, known, expected) {
    if (known !== null && !before.includes(known)) return { state: "known-mismatch", amounts: [] };
    const stackAmounts = differences(known === null ? before : [known], after, -1);
    const betAmounts = betBefore === null ? null : differences(betBefore, betAfter, 1);
    const amounts = [...stackAmounts].filter(amount => betAmounts === null || betAmounts.has(amount))
      .sort((a, b) => a - b);
    if (!amounts.length) return { state: "conflict", amounts, stackAmounts, betAmounts };
    if (amounts.length > 1) return { state: "ambiguous", amounts, stackAmounts, betAmounts };
    const state = expected !== null && amounts[0] !== expected ? "expected-mismatch" : "unique";
    return { state, amounts, stackAmounts, betAmounts };
  }

  // A starting set has one monochrome stack per denomination. Estimate the
  // visible thickness of a chip from the height difference of unequal stacks.
  function fitSet(boxes, counts) {
    const values = Object.keys(counts).map(Number);
    const samples = values.map(value => {
      const candidates = boxes.filter(box => box.value === value).sort((a,b) => b.area-a.area);
      if (!candidates.length) throw Error("Chybí komínek hodnoty " + value + ". Ověř barvu a oblast.");
      return candidates[0];
    });
    const widths = samples.map(box => box.w).sort((a,b) => a-b);
    const diameter = (widths[Math.floor((widths.length-1)/2)] + widths[Math.floor(widths.length/2)])/2;
    const visible = boxes.filter(box => isStack(box,diameter,false));
    if (visible.length !== samples.length || samples.some(box => !visible.includes(box) || box.clipped))
      throw Error("Ověř, že je v oblasti jeden celý komínek od každé barvy a nic dalšího.");
    const slopes = [];
    for (const a of samples) {
      for (const b of samples) {
        const difference = counts[a.value] - counts[b.value];
        if (difference >= 2) slopes.push((a.h-b.h)/difference);
      }
    }
    slopes.sort((a,b) => a-b);
    if (!slopes.length) throw Error("Dva vzorové komínky musí mít rozdíl aspoň dvou žetonů.");
    const pitch = (slopes[Math.floor((slopes.length-1)/2)] + slopes[Math.floor(slopes.length/2)])/2;
    const cap = samples.reduce((sum,box) => sum + box.h - counts[box.value]*pitch,0)/samples.length;
    if (pitch < 1.5 || pitch > diameter*0.23 || cap < -pitch || cap > diameter ||
        samples.some(box => Math.abs(box.h-cap-counts[box.value]*pitch) > pitch*1.7))
      throw Error("Výšky komínků nesedí. Ověř počty, barvy a výhled na žetony.");
    const references = {};
    for (const box of samples) references[box.value] = {height:box.h, count:counts[box.value]};
    const y = samples.reduce((sum,box) => sum+box.y+box.h,0)/samples.length;
    return {diameter, pitch, cap:Math.max(0,cap), references, y};
  }

  function isStack(box, diameter, isPot) {
    const minFraction = isPot ? 0.15 : 0.26;
    return box.area >= diameter*diameter*minFraction && box.w >= diameter*0.55;
  }

  function perspective(shapes, y) {
    const top = shapes.reduce((a,b) => a.y < b.y ? a : b);
    const bottom = shapes.reduce((a,b) => a.y > b.y ? a : b);
    const t = Math.max(0,Math.min(1,(y-top.y)/Math.max(1,bottom.y-top.y)));
    const interpolate = key => top[key]*(1-t)+bottom[key]*t;
    return {diameter:interpolate("diameter"),pitch:interpolate("pitch"),cap:interpolate("cap")};
  }

  // A sideways shift exposes part of the top of the next chip. Estimate
  // the vertical layers on the covered part, then bound the extra chips
  // by the horizontal extent. Width alone cannot distinguish every overlap.
  function spreadCounts(box,shape) {
    const span = box.w/shape.diameter;
    const visibleArea = box.area/(shape.diameter*shape.diameter);
    if (span > 5 || visibleArea < 0.13*span || box.h < shape.pitch) return [];
    const min = Math.max(2,Math.ceil(span-0.18));
    const layers = Math.max(1,(box.h-shape.cap)/shape.pitch);
    const max = Math.min(200, Math.ceil(layers*min + (span-1)*3));
    return Array.from({length:Math.max(0,max-min+1)},(_,i)=>min+i);
  }

  function readSet(boxes, shapes, isPot) {
    let totals = new Set([0]);
    const stacks = [], issues = new Set();
    for (const box of boxes) {
      const shape = isPot ? perspective(shapes,box.y+box.h) : shapes[0];
      if (!isStack(box,shape.diameter,isPot)) continue;
      const stack = {box, counts:[], totals:[]};
      stacks.push(stack);
      if (box.clipped || (!isPot && box.w > shape.diameter*1.7)) {
        stack.problem = box.clipped ? "Okraj" : "Šířka";
        issues.add("Ověř okraj oblasti a překryv komínků stejné barvy.");
        continue;
      }
      const ref = shape.references?.[box.value];
      const estimate = ref ? ref.count + (box.h-ref.height)/shape.pitch : (box.h-shape.cap)/shape.pitch;
      stack.estimate = Math.max(1,estimate);
      stack.pitch = shape.pitch;
      stack.diameter = shape.diameter;
      stack.spread = isPot && box.w > shape.diameter*1.32;
      const tolerance = isPot ? 1.25 : 0.65;
      if (stack.spread) {
        stack.counts = spreadCounts(box,shape);
      } else {
        for (let count=Math.max(1,Math.ceil(estimate-tolerance)); count<=Math.min(200,estimate+tolerance); count++) {
          stack.counts.push(count);
        }
      }
      stack.totals = stack.counts.map(count=>count*box.value);
      if (!stack.counts.length) {
        stack.problem = "Výška";
        issues.add("Výška barevného obrysu neodpovídá kalibraci.");
      }
      totals = sumChoices(totals,stack.totals);
    }
    return {totals:issues.size ? [] : [...totals].sort((a,b)=>a-b), stacks, issues:[...issues]};
  }

  const api = { readZone, reconcile, colorBoxes, fitSet, readSet };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.PokerChips = api;
})();
