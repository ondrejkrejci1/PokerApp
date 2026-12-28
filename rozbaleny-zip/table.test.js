"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { createContext, runInContext } = require("node:vm");

const source = readFileSync(join(__dirname, "table.html"), "utf8").split("<script>")[1].split("</script>")[0];

function harness(hostname = "127.0.0.1") {
  const elements = new Map();
  const messages = [];
  const writes = [];
  const handlers = {};
  const origin = "http://" + hostname + ":12345";
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      showModal() { this.open = true; },
      close() { this.open = false; },
      getAttribute(name) { return this[name]; },
      addEventListener() {},
      contentWindow: { postMessage: message => messages.push(message) }
    });
    return elements.get(id);
  }
  const snapshot = {
    table: {
      hand: 1, phase: 0, chips: [25, 100],
      players: ["Eva", "Jan"].map(name => ({ name, buys: 1, paid: 1000, balance: 1000, bets: [0, 0, 0, 0] }))
    },
    rev: "first", sb: 25, bb: 50, ante: 0, stack: 1000, canUndo: false
  };
  const context = createContext({
    document: { getElementById: element }, location: { hostname, origin, hash: "#key" },
    window: { addEventListener: (type, handler) => { handlers[type] = handler; } },
    setInterval() {}, AbortSignal, snapshot,
    fetch: async (_url, request) => {
      if (request.body) writes.push(request.body);
      return { json: async () => snapshot };
    }
  });
  const execute = script => runInContext(script, context);
  execute(source);
  execute("receive(snapshot)");
  function reply(id = messages.at(-1)?.context.id, sender = element("video-frame").contentWindow) {
    handlers.message({ origin, source: sender, data: { type: "poker-video-result", id, amount: 125, crossChecked: true } });
  }
  return { execute, element, reply, messages, writes };
}

test("video can prefill a proposal, and the normal confirmation performs the write", () => {
  const app = harness();
  app.execute("seat(0); openVideo(0); sendVideoContext()");
  assert.equal(app.messages[0].context.balance, 1000);
  app.reply(undefined, {});
  assert.equal(app.element("video-use").disabled, true);
  app.reply();
  assert.equal(app.element("video-use").disabled, false);
  app.element("video-use").onclick();
  assert.equal(app.element("amount").value, 125);
  assert.equal(app.writes.length, 0);
  app.execute("bet(0)");
  const [revision, body] = app.writes[0].split("\n");
  assert.equal(revision, "first");
  const changed = JSON.parse(body);
  assert.equal(changed.players[0].balance, 875);
  assert.deepEqual(changed.players[0].bets, [125, 0, 0, 0]);
});

test("a change from another client invalidates the video result", () => {
  const app = harness();
  app.execute("openVideo(0); sendVideoContext()");
  app.reply();
  app.execute("receive({...snapshot, rev:'second'})");
  app.reply();
  assert.equal(app.element("video-use").disabled, true);
  assert.equal(app.writes.length, 0);
});

test("the mobile seat keeps its manual bet entry", () => {
  const app = harness("192.168.0.2");
  app.execute("seat(0)");
  assert.match(app.element("body").innerHTML, /Potvrdit příhoz/);
  assert.doesNotMatch(app.element("body").innerHTML, /Ověřit z videa/);
});
