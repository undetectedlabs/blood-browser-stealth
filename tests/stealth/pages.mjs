// Load public self-check pages over CDP and keep what each says, as text and as a picture of the same load.
//   node pages.mjs PATH_TO_BLOOD_BROWSER OUT_DIR [NAME_PART]
// CHECK_PROXY, CHECK_ZONE, CHECK_WINDOW and SCRIPTED_INPUT are described in README.md. CHECK_ZONE=exit asks ipinfo.io for
// the zone of the proxy's address.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const [exe, dir, only] = [path.resolve(process.argv[2]), process.argv[3], process.argv[4]]
const pages = {
  deviceandbrowserinfo: 'https://deviceandbrowserinfo.com/are_you_a_bot',
  apivoid: 'https://www.apivoid.com/tools/bot-detection-test/',
  pixelscan: 'https://pixelscan.net/bot-check',
  browserscan: 'https://www.browserscan.net/bot-detection',
  amiabot: 'https://amiabot.app/',
  sannysoft: 'https://bot.sannysoft.com/',
  creepjs: 'https://abrahamjuliot.github.io/creepjs/',
  incolumitas: 'https://bot.incolumitas.com/',
  tls: 'https://tls.peet.ws/api/all',
  'fingerprint-scan': 'https://fingerprint-scan.com/',
  areyouheadless: 'https://arh.antoinevastel.com/bots/areyouheadless',
  'browserleaks-webrtc': 'https://browserleaks.com/webrtc',
  'pixelscan-fingerprint': 'https://pixelscan.net/fingerprint-check',
  'browserscan-full': 'https://www.browserscan.net/',
  iphey: 'https://iphey.com/',
  ipleak: 'https://ipleak.net/',
  ipcheck: 'https://ipcheck.ing/',
  browserleaks: 'https://browserleaks.com/ip',
  'pixelscan-webrtc': 'https://pixelscan.net/webrtc-check',
  whoer: 'https://whoer.net/',
  'rebrowser-tests': 'https://bot-detector.rebrowser.net/'
}
// Checks that wait for a button.
const starts = { 'pixelscan-webrtc': 'Start Check' }
const sleep = ms => new Promise(r => setTimeout(r, ms))
fs.mkdirSync(dir, { recursive: true })
const child = spawn(exe, ['serve', '--cdp', '--port', '0', `--window-size=${process.env.CHECK_WINDOW ?? '1920,966'}`, ...(process.env.CHECK_PROXY ? [`--proxy-server=${process.env.CHECK_PROXY}`] : [])], { stdio: ['ignore', 'ignore', 'pipe'] })
const port = await new Promise(yes => { let t = ''; child.stderr.on('data', d => { t += d; const m = t.match(/listening on\D*[\d.]+:(\d+)/); if (m) yes(m[1]) }) })
const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
const ws = new WebSocket(webSocketDebuggerUrl), wait = new Map()
await new Promise(r => { ws.onopen = r })
let id = 0
ws.onmessage = e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); wait.delete(m.id) }
const send = (method, params = {}, sessionId) => Promise.race([sleep(40000).then(() => { throw new Error(`${method} timed out`) }),
  new Promise((yes, no) => { wait.set(++id, m => m.error ? no(new Error(m.error.message)) : yes(m.result)); ws.send(JSON.stringify({ id, method, params, sessionId })) })])

async function input(s, ms) {
  const mouse = (type, x, y, more = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...more }, s)
  const end = Date.now() + ms
  let [x, y] = [200, 300]
  for (let i = 0; Date.now() < end; i++) {
    const [tx, ty] = [150 + (i * 337) % 900, 120 + (i * 211) % 480], n = 12 + i % 9
    for (let k = 1; k <= n; k++) { const f = k / n, e = f * f * (3 - 2 * f); await mouse('mouseMoved', x + (tx - x) * e, y + (ty - y) * e); await sleep(12 + (k * 7) % 23) }
    ;[x, y] = [tx, ty]
    if (i % 3 === 1) await mouse('mouseWheel', x, y, { deltaX: 0, deltaY: i % 2 ? 160 : -80 })
    if (i % 5 === 2) for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }, s)
    await sleep(180 + (i * 53) % 260)
  }
}
async function zone() {
  if (process.env.CHECK_ZONE !== 'exit') return process.env.CHECK_ZONE
  const { targetId } = await send('Target.createTarget', { url: 'https://ipinfo.io/timezone' })
  const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true })
  let z
  for (let i = 0; i < 30 && !/^\w+\/[\w/+-]+$/.test(z); i++) { await sleep(500); z = (await send('Runtime.evaluate', { expression: 'document.body?.innerText.trim()', returnByValue: true }, s)).result.value }
  await send('Target.closeTarget', { targetId })
  return z
}
for (const [name, url] of Object.entries(pages)) {
  if (only && !name.includes(only)) continue
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true })
  try {
    const timezoneId = await zone()
    if (timezoneId) await send('Emulation.setTimezoneOverride', { timezoneId }, s)
    await send('Page.navigate', { url }, s)
    if (process.env.SCRIPTED_INPUT) await input(s, 20000); else await sleep(20000)
    const js = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, s)).result.value
    if (starts[name]) { await js(`[...document.querySelectorAll('button')].find(b => b.offsetWidth && b.innerText.includes(${JSON.stringify(starts[name])})).click()`); await sleep(12000); await js('scrollTo(0, 0)') }
    const more = process.env.PAGE_SCRIPT ? await js(process.env.PAGE_SCRIPT) : undefined
    const text = await js('document.body.innerText')
    fs.writeFileSync(path.join(dir, name + '.txt'), (text ?? '') + (more === undefined ? '' : '\n==== PAGE_SCRIPT\n' + JSON.stringify(more, null, 1)))
    const shot = await send('Page.captureScreenshot', { format: 'png' }, s)
    fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(shot.data, 'base64'))
    console.log(`== ${name} chars=${text?.length} title=${await js('document.title')}`)
  } catch (e) { console.log(`== ${name} FAILED ${e.message}`) }
  await send('Target.closeTarget', { targetId }).catch(() => 0)
}
child.kill()
process.exit()
