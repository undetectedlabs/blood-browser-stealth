// `navigator.webdriver` as in Chrome: false on a bare debugging port, true for --enable-automation and WebDriver.
// Also that a client's user agent metadata reaches the page.   node webdriver.mjs PATH_TO_BLOOD_BROWSER
import { spawn } from 'node:child_process'

const exe = process.argv[2]
let bad = 0
const eq = (name, a, b) => { const same = JSON.stringify(a) === JSON.stringify(b); if (!same) bad++; console.log(same ? 'ok  ' : 'FAIL', name, same ? '' : `${JSON.stringify(a)} is not ${JSON.stringify(b)}`) }
const start = args => new Promise((yes, no) => {
  const child = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'] })
  let text = ''
  child.stderr.on('data', d => { text += d; const m = text.match(/listening on\D*[\d.]+:(\d+)/); if (m) yes({ port: m[1], child }) })
  child.on('close', c => no(new Error(`exit ${c}: ${text}`)))
})
async function cdp(port) {
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
  const ws = new WebSocket(webSocketDebuggerUrl), wait = new Map()
  let id = 0
  await new Promise(r => { ws.onopen = r })
  ws.onmessage = e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); wait.delete(m.id) }
  const send = (method, params = {}, sessionId) => new Promise((yes, no) => { wait.set(++id, m => m.error ? no(new Error(m.error.message)) : yes(m.result)); ws.send(JSON.stringify({ id, method, params, sessionId })) })
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const js = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)).result.value
  return { send: (m, p) => send(m, p, sessionId), js }
}
for (const [flags, want] of [[[], false], [['--enable-automation'], true]]) {
  const s = await start(['serve', '--cdp', '--port', '0', ...flags]), c = await cdp(s.port)
  eq(`cdp ${flags}`, await c.js('navigator.webdriver'), want)
  // Pages that aren't isolated don't see it, and none is here.
  eq('no shared memory', await c.js('typeof SharedArrayBuffer + crossOriginIsolated'), 'undefinedfalse')
  if (!want) {
    await c.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 X/9', platform: 'Win32', acceptLanguage: 'de-DE,de;q=0.9', userAgentMetadata: { brands: [{ brand: 'X', version: '9' }], fullVersion: '9.1', platform: 'Windows', platformVersion: '10', architecture: 'x86', model: '', mobile: false } })
    eq('cdp metadata', await c.js(`navigator.userAgentData.getHighEntropyValues(['uaFullVersion']).then(h => [navigator.platform, h.platform, h.brands[0].brand, h.uaFullVersion, navigator.languages.join()])`), ['Win32', 'Windows', 'X', '9.1', 'de-DE,de'])
  }
  s.child.kill()
}
const s = await start(['serve', '--webdriver', '--port', '0'])
const post = async (path, body) => (await fetch(`http://127.0.0.1:${s.port}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json()
const { value: { sessionId } } = await post('/session', { capabilities: {} })
eq('webdriver session', (await post(`/session/${sessionId}/execute/sync`, { script: 'return navigator.webdriver', args: [] })).value, true)
s.child.kill()
process.exit(bad ? 1 : 0)
