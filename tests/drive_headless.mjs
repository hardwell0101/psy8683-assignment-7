// Drives one autopilot test run in headless Chrome over the DevTools protocol.
// Usage: node drive_test.mjs <autopilot.js path> <participant>
import { readFileSync } from 'node:fs';

const [, , autopilotPath, participant] = process.argv;
const sleep = ms => new Promise(r => setTimeout(r, ms));

let targets = [];
for (let i = 0; i < 40; i++) {
  try { targets = await (await fetch('http://127.0.0.1:9333/json/list')).json(); if (targets.length) break; } catch {}
  await sleep(500);
}
const page = targets.find(t => t.type === 'page');
if (!page) { console.log('no page target'); process.exit(2); }

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  return r.result && r.result.result ? r.result.result.value : r;
};

await send('Page.enable');
await send('Page.navigate', { url: 'http://localhost:8692/' });
for (let i = 0; i < 40; i++) { if (await evaluate('document.readyState') === 'complete') break; await sleep(250); }

const rate = await evaluate(`new Promise(res => { const t = []; const f = () => { t.push(performance.now()); if (t.length < 121) requestAnimationFrame(f); else { const d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b); res(d[60]); } }; requestAnimationFrame(f); })`);
console.log('median rAF interval before run (ms):', rate);

const src = readFileSync(autopilotPath, 'utf8').replace(/\}\)\(\);\s*$/, `})({ participant: ${Number(participant)}, label: 'other' });`);
await evaluate(src);

const start = Date.now();
while (Date.now() - start < 30 * 60 * 1000) {
  await sleep(15000);
  const st = await evaluate('JSON.stringify(window.__auto || null)');
  console.log(new Date().toISOString().slice(11, 19), st);
  if (st && (JSON.parse(st)?.done || JSON.parse(st)?.error)) break;
}
console.log('page says:', await evaluate("(document.querySelector('h1') || {}).textContent || ''"));
ws.close();
process.exit(0);
