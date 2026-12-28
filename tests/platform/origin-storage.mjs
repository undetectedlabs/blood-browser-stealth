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

async function savedValues(key, value) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('records', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('items');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  let record;
  try {
    record = await new Promise((resolve, reject) => {
      const tx = db.transaction('items', value === null ? 'readonly' : 'readwrite');
      const store = tx.objectStore('items');
      if (value !== null) store.put(value, key);
      const request = store.get(key);
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => resolve(request.result ?? null);
    });
  } finally {
    db.close();
  }
  const cache = await caches.open('records');
  if (value !== null) await cache.put(key, new Response(value));
  const hit = await cache.match(key);
  return [record, hit ? await hit.text() : null];
}

async function deleteSavedValues() {
  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase('records');
    request.onerror = request.onblocked = reject;
    request.onsuccess = resolve;
  });
  const removed = await caches.delete('records');
  return [removed, await caches.delete('records')];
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
    // Keep the request URL identical so a different port in the cache key cannot cause a miss.
    const key = JSON.stringify(a + '/entry');
    const saved = (value = null) => evaluate(`(${savedValues})(${key}, ${JSON.stringify(value)})`);
    const state = () => evaluate(`[localStorage.getItem('k'), sessionStorage.getItem('k'), document.cookie]`);
    const permission = () => evaluate(`navigator.permissions.query({name:'geolocation'}).then(p => p.state)`);
    assert.equal(await evaluate('location.origin'), a);
    assert.deepEqual(await state(), [null, null, '']);
    assert.deepEqual(await saved(), [null, null]);
    assert.deepEqual(await saved('one'), ['one', 'one']);
    const initial = await permission();
    assert.equal(initial, 'prompt');
    await evaluate(`localStorage.k = 'one'; sessionStorage.k = 'one'; document.cookie = 'sample=one; Path=/'`);
    await send('Browser.setPermission', {origin:a, permission:{name:'geolocation'}, setting:'denied'});
    assert.deepEqual(await state(), ['one', 'one', 'sample=one']);
    assert.equal(await permission(), 'denied');

    // Ports separate storage and permissions, but cookies belong to the host.
    await visit(b);
    assert.deepEqual(await state(), [null, null, 'sample=one']);
    assert.deepEqual(await saved(), [null, null]);
    assert.deepEqual(await saved('two'), ['two', 'two']);
    assert.equal(await permission(), initial);
    await evaluate(`localStorage.k = 'two'; sessionStorage.k = 'two'; document.cookie = 'sample=two; Path=/'`);
    assert.deepEqual(await state(), ['two', 'two', 'sample=two']);
    await visit(a);
    assert.deepEqual(await state(), ['one', 'one', 'sample=two']);
    assert.deepEqual(await saved(), ['one', 'one']);
    assert.equal(await permission(), 'denied');
    await send('Browser.resetPermissions');
    assert.equal(await permission(), initial);
    await evaluate(`localStorage.clear(); sessionStorage.clear(); document.cookie = 'sample=; Path=/; Max-Age=0'`);
    assert.deepEqual(await state(), [null, null, '']);
    assert.deepEqual(await evaluate(`(${deleteSavedValues})()`), [true, false]);
    await visit(b);
    assert.deepEqual(await state(), ['two', 'two', '']);
    assert.deepEqual(await saved(), ['two', 'two']);
    assert.equal(await permission(), initial);
    await visit(a);
    assert.deepEqual(await state(), [null, null, '']);
    assert.deepEqual(await saved(), [null, null]);
    assert.deepEqual(await saved('three'), ['three', 'three']);
    await visit(b);
    assert.deepEqual(await saved(), ['two', 'two']);
    await visit(a);
    assert.deepEqual(await saved(), ['three', 'three']);
    console.log('Origin storage, host cookies, clearing and permission reset OK');
  });
} finally {
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
}
