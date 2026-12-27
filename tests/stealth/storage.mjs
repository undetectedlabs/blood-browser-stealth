// What a page stores is not there for the same site inside somebody else's frame: Chrome's storage partitioning.
// The expectations are Chrome 151's own answers to this script.   node storage.mjs PATH_TO_BLOOD_BROWSER_OR_CHROME
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const exe = process.argv[2], chrome = /chrome/.test(path.basename(exe))
const look = `(async()=>{ const c=new BroadcastChannel('c'); let heard=false; c.onmessage=()=>heard=true; await new Promise(r=>setTimeout(r,700));
  const out={ local:localStorage.getItem('k'), session:sessionStorage.getItem('k'), caches:(await caches.keys()).join(), heard }; localStorage.setItem('from',NAME); return out })()`
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), port = server.address().port, name = u.pathname.slice(1)
  r.writeHead(200, { 'content-type': 'text/html' })
  // `localhost` and `127.0.0.1` are two sites. Every frame tells the top window what it sees.
  const frame = (host, to) => `<iframe src="http://${host}:${port}/${to}"></iframe>`
  const says = `<script>const NAME='${name}';${look}.then(o=>top.postMessage([NAME,o],'*'),e=>top.postMessage([NAME,String(e)],'*'))</script>`
  if (name === 'top') r.end(`<script>var seen={};onmessage=e=>seen[e.data[0]]=e.data[1];localStorage.setItem('k','mine');sessionStorage.setItem('k','mine');var c=new BroadcastChannel('c');
    onload=()=>caches.open('mine').then(()=>{document.body.innerHTML='${frame('localhost', 'same')}${frame('127.0.0.1', 'other')}';setInterval(()=>c.postMessage(1),100)})</script><body>`)
  else if (name === 'other') r.end(says + frame('localhost', 'inside'))
  else r.end(says)
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-'))
const child = spawn(exe, chrome ? ['--headless=new', '--remote-debugging-port=0', '--no-first-run', `--user-data-dir=${dir}`, 'about:blank'] : ['serve', '--cdp', '--port', '0'], { stdio: ['ignore', 'ignore', 'pipe'] })
const port = await new Promise((yes, no) => { let t = ''; child.on('exit', c => no(new Error(`exit ${c}: ${t}`))); child.stderr.on('data', d => { t += d; const m = t.match(/listening on\D*[\d.]+:(\d+)/); if (m) yes(m[1]) }) })
const ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl), wait = new Map()
await new Promise(r => { ws.onopen = r })
let id = 0
ws.onmessage = e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m.result ?? m.error) }
const send = (method, params, sessionId) => new Promise(yes => { wait.set(++id, yes); ws.send(JSON.stringify({ id, method, params, sessionId })) })
const { targetId } = await send('Target.createTarget', { url: `http://localhost:${server.address().port}/top` })
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
await new Promise(r => setTimeout(r, 3500))
const got = (await send('Runtime.evaluate', { expression: `({...seen, top:{from:localStorage.getItem('from')}})`, returnByValue: true }, sessionId)).result.value
child.removeAllListeners('exit'); child.kill(); server.close()
let bad = 0
const want = {
  same: { local: 'mine', session: 'mine', caches: 'mine', heard: true },
  other: { local: null, session: null, caches: '', heard: false },
  inside: { local: null, session: null, caches: '', heard: false },
  top: { from: 'same' }
}
for (const [name, fields] of Object.entries(want)) for (const [k, v] of Object.entries(fields)) {
  const ok = got[name]?.[k] === v
  if (!ok) bad++
  console.log(ok ? 'ok  ' : 'FAIL', name, k, ok ? '' : `${JSON.stringify(got[name]?.[k] ?? got[name])} is not ${JSON.stringify(v)}`)
}
process.exit(bad ? 1 : 0)
