"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {Tracker, match, validate, measure, calibrate, restoreMap} = require("./tracker.js");
const {readSet} = require("../video/chips.js");

const table = {players:["Eva","Jan"].map(name => ({
  name, balance:250, folded:false, bets:[0,0,0,0]
}))};
const base = {balances:[[250],[250]], pot:[0], cards:[500,500], muck:0};
function repeat(tracker, reading, count=4) {
  let result;
  for (let i=0; i<count; i++) result=tracker.observe(table,reading);
  return result;
}

test("requires a baseline and four consistent images after motion",()=>{
  const tracker = new Tracker();
  const after = {...base,balances:[[125],[250]],pot:[125]};
  assert.equal(repeat(tracker,after).kind,undefined);
  repeat(tracker,base);
  assert.equal(repeat(tracker,after,3).kind,undefined);
  tracker.observe(table,{...base,balances:[[],[250]]});
  assert.equal(repeat(tracker,after,3).kind,undefined);
  const bet = tracker.observe(table,after);
  assert.deepEqual([bet.kind,bet.index,bet.amount],["bet",0,125]);
  const updated=structuredClone(table);
  updated.players[0].balance=125;
  updated.players[0].bets[0]=125;
  for (let i=0;i<8;i++) assert.equal(tracker.observe(updated,after).kind,undefined);
});

test("rejects ambiguous chip movements and inconsistent pots",()=>{
  assert.equal(match(table,{balances:[[125,150],[250]],pot:[100,125]}),null);
  assert.equal(match(table,{balances:[[125],[250]],pot:[100]}),null);
  assert.deepEqual(match(table,{balances:[[125,150],[250]],pot:[125]}),[125,0]);
  const tracker=new Tracker();
  repeat(tracker,base);
  assert.equal(repeat(tracker,{...base,balances:[[200],[200]],pot:[100]}).kind,undefined);
});

test("a fold requires visible cards followed by a matching discard",()=>{
  const tracker=new Tracker();
  repeat(tracker,base);
  const lost={...base,cards:[0,500]};
  assert.equal(repeat(tracker,lost).kind,undefined);
  const result=repeat(tracker,{...lost,muck:400});
  assert.equal(result.kind,"fold");
  assert.equal(result.index,0);
});

test("tracks consecutive contributions by denomination, including offset chips and uncertain older bets",()=>{
  const game = {players:Array.from({length:4},()=>({balance:8000,bets:[0,0,0,0]}))};
  const shape = {diameter:30,pitch:3,cap:15,y:60};
  const boxes = [50,100,500,1000].map((value,i)=>{
    const height = 15 + [10,10,5,4][i]*3;
    return {value,x:i*33,y:100-height,w:30,h:height,area:height*30};
  });
  const seats = game.players.map(()=>structuredClone(boxes));
  const pot = [];
  const watcher = new Tracker();
  function observe() {
    const reads = seats.map(group=>readSet(group.map(box=>({...box})),[shape],false));
    const center = readSet(pot.map(box=>({...box})),[shape],true);
    const frame = {
      balances:reads.map(read=>read.totals),pot:center.totals,cards:[],muck:0,
      piles:{seats:reads.map(read=>read.stacks),pot:center.stacks}
    };
    let action;
    for (let i=0;i<5;i++) action=watcher.observe(game,frame);
    return action;
  }
  observe();
  assert.ok(watcher.ready);
  const moves = [
    {i:0,color:0,count:3,drop:9,potHeight:24,width:30},
    {i:1,color:0,count:3,drop:10.5,potHeight:18,width:53},
    {i:2,color:1,count:4,drop:10.4,potHeight:26,width:30},
    {i:3,color:3,count:3,drop:9,potHeight:24,width:30}
  ];
  for (const {i,color,count,drop,potHeight,width} of moves) {
    const stack = seats[i][color];
    stack.h -= drop;
    stack.area -= count*30*3;
    assert.equal(observe().kind,undefined,"stack change alone must not write");
    const added = {value:stack.value,x:i*60,y:30,w:width,h:potHeight,area:width*potHeight*0.8};
    pot.push(added);
    const action = observe();
    assert.equal(action.kind,"bet");
    assert.equal(action.index,i);
    assert.equal(action.amount,count*stack.value);
    assert.equal(action.piles.pot.at(-1).spread,width>40);
    assert.deepEqual(action.detail,[{value:stack.value,count}]);
    const previousCount = watcher.holdings[i].get(stack.value);
    game.players[i].balance -= action.amount;
    game.players[i].bets[0] += action.amount;
    watcher.accepted(action);
    assert.equal(watcher.holdings[i].get(stack.value),previousCount-count);
    pot[0].h += 0.1;
    assert.equal(observe().kind,undefined,"an accepted bet must not be replayed");
  }
  assert.deepEqual(game.players.map(player=>player.balance),[7850,7850,7600,5000]);
  assert.equal(game.players.reduce((sum,p)=>sum+p.bets[0],0),3700);
  seats[0][0].h -= 3;
  seats[0][0].area -= 90;
  pot.push({value:100,x:300,y:30,w:30,h:18,area:510});
  assert.equal(observe().kind,undefined,"wrong colour in pot");
  pot.pop();
  pot.push({value:50,x:300,y:30,w:54,h:18,area:880});
  assert.equal(observe().kind,undefined,"one missing chip cannot explain a two-chip spread");
  seats[0][0].h -= 6;
  seats[0][0].area -= 180;
  assert.equal(observe().amount,150,"second transfer from an already reduced stack");
  pot.at(-1).clipped=true;
  assert.equal(observe().kind,undefined,"clipped piles are unsafe");
});

test("calibrates touching coloured stacks at two scales and measures a new bet",()=>{
  const width = 300;
  const scene = new Uint8ClampedArray(width*240*4);
  const empty = scene.slice();
  const players = table.players.map(player => ({...player,balance:8000}));
  const game = {players};
  const counts = {50:10,100:10,500:5,1000:4};
  const palette = [[28,18,12],[185,30,30],[35,52,98],[42,115,66]].map((rgb,i) =>
    ({rgb,value:Number(Object.keys(counts)[i])}));
  for (let offset=0;offset<empty.length;offset+=4) empty.set([204,103,34,255],offset);
  const map = {palette,threshold:55,pot:{x:1,y:85,w:295,h:65},
    seats:[{stack:{x:1,y:1,w:295,h:78}},{stack:{x:1,y:152,w:295,h:85}}]};
  function stack(x,base,diameter,height,rgb) {
    for (let row=base-height;row<base;row++)
      for (let col=x;col<x+diameter;col++) scene.set([...rgb,255],(row*width+col)*4);
  }
  function draw(betCount) {
    scene.set(empty);
    palette.forEach(({value,rgb},i)=>{
      stack(25+i*32,68,32,14+3*counts[value],rgb);
      stack(25+i*42,230,42,24+4*(counts[value]-(value===100?betCount:0)),rgb);
    });
    if (betCount) stack(140,126,37,19+Math.round(3.5*betCount),palette[1].rgb);
  }
  draw(0);
  const saved = {...map, width, height:240, seats:map.seats.map((s,i)=>({...s,name:players[i].name}))};
  const gameWithChips = {...game,chips:palette.map(entry=>entry.value)};
  const restored = restoreMap(saved,width,240,gameWithChips);
  assert.deepEqual(restored.palette,palette);
  assert.throws(()=>restoreMap(saved,240,width,gameWithChips),/rozlišení/);
  assert.throws(()=>restoreMap(saved,width,240,{...gameWithChips,players:[...players].reverse()}),/jména/);
  assert.throws(()=>calibrate(scene,empty,width,map,game,{...counts,50:9}),/startovní/);
  map.setShapes = calibrate(scene,empty,width,map,game,counts);
  const initial = measure(scene,empty,width,map);
  assert.deepEqual(initial.balances,[[8000],[8000]]);
  const watcher = new Tracker();
  for(let i=0;i<4;i++) watcher.observe(game,initial);
  for(const n of [1,3,5]) {
    draw(n);
    const changed = measure(scene,empty,width,map);
    assert.deepEqual(changed.balances[1],[8000-100*n]);
    assert.deepEqual(match(game,changed),[0,n*100]);
    let result;
    for(let i=0;i<4;i++) result=watcher.observe(game,changed);
    assert.equal(result.kind,"bet");
    assert.equal(result.index,1);
    assert.equal(result.amount,n*100);
  }
});

test("measures a transfer from generated camera frames and rejects overlapping areas",()=>{
  const map={
    seats:[{stack:{x:1,y:1,w:29,h:58}},{stack:{x:70,y:1,w:29,h:58}}],
    pot:{x:31,y:1,w:38,h:58},shape:{diameter:14,pitch:4,cap:0},
    palette:[{value:25,rgb:[200,40,40]}],threshold:55
  };
  assert.equal(validate(map,table),"");
  const empty = new Uint8ClampedArray(100*60*4);
  const frame = empty.slice();
  for(const [x,count] of [[6,5],[42,5],[75,10]]) {
    for(let y=50-4*count;y<50;y++)
      for(let col=x;col<x+14;col++)frame.set([200,40,40,255],(y*100+col)*4);
  }
  assert.deepEqual(match(table,measure(frame,empty,100,map)),[125,0]);
  const wrongColor = { ...map, palette:[{value:25,rgb:[40,40,200]}] };
  const unreadable = measure(frame,empty,100,wrongColor);
  assert.deepEqual(unreadable.balances,[[],[]]);
  assert.match(unreadable.issues.seats[0][0],/Barva/);
  assert.match(unreadable.issues.pot[0],/Barva/);
  assert.equal(unreadable.stacks[0].problem,"Barva");
  assert.equal(match(table,unreadable),null);
  map.seats[0].stack.x=6;
  const clipped = measure(frame,empty,100,map);
  assert.match(clipped.issues.seats[0][0],/hranice/);
  assert.deepEqual(clipped.issues.seats[1],[]);
  assert.deepEqual(clipped.issues.pot,[]);
  map.pot.x=5;
  assert.ok(validate(map,table));
});
