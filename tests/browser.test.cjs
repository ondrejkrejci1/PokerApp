const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../PokerApp/table.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({
  document: { getElementById: () => ({}) },
  location: { hash: '#synthetic-test' }
});
// Compile the actual embedded script after excluding network startup; no network calls.
vm.runInContext(script.replace(/poll\(\);setInterval\(poll,1800\)\s*$/, ''), sandbox);
assert.equal(vm.runInContext('sum([1, 2, 3])', sandbox), 6);
assert.equal(vm.runInContext('esc("<demo>&")', sandbox), '&lt;demo&gt;&amp;');
assert.equal(vm.runInContext('JSON.stringify(newBets())', sandbox), '[0,0,0,0]');
assert.equal(vm.runInContext('JSON.stringify(clone({name:"synthetic"}))', sandbox), '{"name":"synthetic"}');
console.log('PASS: embedded JavaScript parsed; four pure helper smoke checks passed.');
