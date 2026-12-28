"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readZone, reconcile } = require("./chips.js");

const width = 110;
const red = [210, 45, 54];
const blue = [42, 114, 220];
const palette = [{ rgb: red, value: 25 }, { rgb: blue, value: 100 }];
const backgroundColor = [26, 82, 49];
const geometry = { diameter: 14, pitch: 4, cap: 2 };
const whole = { x: 0, y: 0, w: 110, h: 60 };

function fill(frame, x, y, w, h, color) {
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) frame.set([...color, 255], (row * width + col) * 4);
  }
}

function empty() {
  const frame = new Uint8ClampedArray(width * whole.h * 4);
  fill(frame, 0, 0, whole.w, whole.h, backgroundColor);
  return frame;
}

function putStack(frame, x, base, layers) {
  for (const [index, color] of layers.entries()) {
    fill(frame, x, base - (index + 1) * geometry.pitch, geometry.diameter, geometry.pitch, color);
  }
  fill(frame, x + 2, base - layers.length * geometry.pitch - geometry.cap, geometry.diameter - 4, geometry.cap, layers.at(-1));
}

function read(frame, region = whole) {
  return readZone(frame, empty(), width, region, geometry, palette, 55);
}

test("counts isolated mixed-color stacks and verifies a chip transfer on both sides", () => {
  const before = empty();
  const after = empty();
  const player = { x: 2, y: 2, w: 56, h: 55 };
  const wager = { x: 61, y: 2, w: 45, h: 55 };
  putStack(before, 12, 45, [red, blue, red, red]);
  putStack(before, 38, 45, [blue, blue]);
  putStack(after, 12, 45, [red, blue]);
  putStack(after, 38, 45, [blue, blue]);
  putStack(after, 76, 43, [red, red]);
  const playerBefore = read(before, player);
  assert.deepEqual(playerBefore.stacks.map(stack => stack.counts).sort(), [[2], [4]]);
  assert.deepEqual(playerBefore.totals, [375]);
  const result = reconcile(playerBefore.totals, read(after, player).totals, read(before, wager).totals, read(after, wager).totals, 375, 50);
  assert.equal(result.state, "unique");
  assert.deepEqual(result.amounts, [50]);
});

test("preserves ambiguity and resolves it only with independent evidence", () => {
  assert.equal(reconcile([1000], [875, 900], null, null, 1000, 125).state, "ambiguous");
  const match = reconcile([975, 1000], [875, 900], [0], [125], 1000, null);
  assert.deepEqual(match.amounts, [125]);
  assert.equal(reconcile([1000], [875], [0], [100], 1000, null).state, "conflict");
  assert.equal(reconcile([975], [875], null, null, 1000, null).state, "known-mismatch");
  assert.equal(reconcile([1000], [875], null, null, 1000, 100).state, "expected-mismatch");
});

test("rejects merged or clipped silhouettes instead of reporting a balance", () => {
  const frame = empty();
  putStack(frame, 12, 45, [red, red]);
  putStack(frame, 26, 45, [blue, blue]);
  assert.deepEqual(read(frame).totals, []);
  const clipped = read(frame, { x: 14, y: 2, w: 50, h: 55 });
  assert.deepEqual(clipped.totals, []);
  assert.ok(clipped.issues.length);
});
