// A local HTTP proxy that forwards to UPSTREAM_PROXY (http://user:password@host:port, from the environment)
// and counts the bytes of both directions into the file given by RELAY_BYTES.
// RELAY_LIMIT, in bytes, stops new connections once that many have passed.
//   UPSTREAM_PROXY=... RELAY_BYTES=bytes.txt node relay.mjs PORT
import http from 'node:http'
import net from 'node:net'
import fs from 'node:fs'

const up = new URL(process.env.UPSTREAM_PROXY)
const auth = 'Basic ' + Buffer.from(`${decodeURIComponent(up.username)}:${decodeURIComponent(up.password)}`).toString('base64')
const file = process.env.RELAY_BYTES
const limit = Number(process.env.RELAY_LIMIT || Infinity)
let total = Number(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 0)
setInterval(() => fs.writeFileSync(file, String(total)), 500).unref()
process.on('SIGTERM', () => { fs.writeFileSync(file, String(total)); process.exit(0) })

const server = http.createServer((req, res) => { res.writeHead(501); res.end() })
server.on('connect', (req, client, head) => {
  if (total > limit) { client.end('HTTP/1.1 503 Traffic limit\r\n\r\n'); return }
  const remote = net.connect(Number(up.port), up.hostname, () => {
    remote.write(`CONNECT ${req.url} HTTP/1.1\r\nHost: ${req.url}\r\nProxy-Authorization: ${auth}\r\n\r\n`)
    if (head.length) remote.write(head)
  })
  const count = d => { total += d.length }
  remote.on('data', count); client.on('data', count)
  remote.pipe(client); client.pipe(remote)
  const end = () => { remote.destroy(); client.destroy() }
  remote.on('error', end); client.on('error', end); remote.on('close', end); client.on('close', end)
})
server.listen(Number(process.argv[2]), '127.0.0.1', () => console.log('relay ready'))
