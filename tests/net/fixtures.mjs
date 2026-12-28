import { setDefaultResultOrder } from 'node:dns';
import { readFileSync } from 'node:fs';
import { createSecureServer } from 'node:http2';
import { createInterface } from 'node:readline';
import { brotliCompressSync, zstdCompressSync } from 'node:zlib';

const [mode, file] = process.argv.slice(2);
if (mode === 'h2') {
  const pem = readFileSync(file);
  const server = createSecureServer({ cert: pem, key: pem });
  let connections = 0;
  server.on('connection', () => connections++);
  server.on('stream', (stream, headers) => {
    if (headers[':path'] === '/large') {
      stream.respond({ ':status': 200 });
      stream.end(Buffer.alloc(17_000_000, 'x'));
    } else {
      stream.respond({ ':status': 200, 'content-length': '5' });
      stream.end('Hello');
    }
  });
  const control = createInterface({ input: process.stdin });
  control.on('line', line => {
    if (line === 'count') console.log(connections);
  });
  control.on('close', () => server.close());
  setDefaultResultOrder('ipv4first');
  server.listen(0, 'localhost', () => console.log(server.address().port));
} else {
  const encode = { br: brotliCompressSync, zstd: zstdCompressSync }[mode];
  process.stdout.write(encode(readFileSync(0)));
}
