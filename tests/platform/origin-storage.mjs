import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import { withPage } from './browser.mjs';

const servers = [];
async function fixture() {
  const server = http.createServer((req, res) => {
    res.writeHead(200, {'Content-Type':'text/html', 'Cache-Control':'no-store'});
    res.end('<!doctype html><title>Storage</title>');
  });
  servers.push(server);
  server.listen(0, 'localhost');
  await once(server, 'listening');
  return 'http://localhost:' + server.address().port;
}

try {
  const a = await fixture(), b = await fixture();
  await withPage(a, async ({send, page, event, log}) => {
    async function evaluate(expression) {
      const {result, exceptionDetails} = await page('Runtime.evaluate', {
        expression, returnByValue:true, awaitPromise:true
      });
      assert(!exceptionDetails, 'fixture evaluation failed');
      return result.value;
    }
    async function visit(origin) {
      log.length = 0;
      const {errorText} = await page('Page.navigate', {url:origin + '/'});
      assert(!errorText, 'fixture navigation failed');
      await event('Page.loadEventFired');
      assert.equal(await evaluate('location.origin'), origin);
    }
    const state = () => evaluate(`[localStorage.getItem('k'), sessionStorage.getItem('k'), document.cookie]`);
    const permission = () => evaluate(`navigator.permissions.query({name:'geolocation'}).then(p => p.state)`);
    assert.equal(await evaluate('location.origin'), a);
    assert.deepEqual(await state(), [null, null, '']);
    const initial = await permission();
    assert.equal(initial, 'prompt');
    await evaluate(`localStorage.k = 'one'; sessionStorage.k = 'one'; document.cookie = 'sample=one; Path=/'`);
    await send('Browser.setPermission', {origin:a, permission:{name:'geolocation'}, setting:'denied'});
    assert.deepEqual(await state(), ['one', 'one', 'sample=one']);
    assert.equal(await permission(), 'denied');

    // Ports separate storage and permissions, but cookies belong to the host.
    await visit(b);
    assert.deepEqual(await state(), [null, null, 'sample=one']);
    assert.equal(await permission(), initial);
    await evaluate(`localStorage.k = 'two'; sessionStorage.k = 'two'; document.cookie = 'sample=two; Path=/'`);
    assert.deepEqual(await state(), ['two', 'two', 'sample=two']);
    await visit(a);
    assert.deepEqual(await state(), ['one', 'one', 'sample=two']);
    assert.equal(await permission(), 'denied');
    await send('Browser.resetPermissions');
    assert.equal(await permission(), initial);
    await evaluate(`localStorage.clear(); sessionStorage.clear(); document.cookie = 'sample=; Path=/; Max-Age=0'`);
    assert.deepEqual(await state(), [null, null, '']);
    await visit(b);
    assert.deepEqual(await state(), ['two', 'two', '']);
    assert.equal(await permission(), initial);
    console.log('Origin storage, host cookies, clearing and permission reset OK');
  });
} finally {
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
}
