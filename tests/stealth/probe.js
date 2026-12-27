(async () => {
  const out = {}
  const put = async (name, f) => { try { out[name] = await f() } catch (e) { out[name] = 'throws ' + e } }
  const native = f => typeof f === 'function' && Function.prototype.toString.call(f).includes('[native code]')
  await put('userAgent', () => navigator.userAgent)
  await put('appVersion', () => navigator.appVersion)
  await put('platform', () => navigator.platform)
  await put('vendor', () => navigator.vendor)
  await put('oscpu', () => 'oscpu' in navigator)
  await put('taintEnabled', () => 'taintEnabled' in navigator)
  await put('buildID', () => 'buildID' in navigator)
  await put('productSub', () => navigator.productSub)
  await put('webdriver', () => navigator.webdriver)
  await put('webdriverOwn', () => Object.getOwnPropertyNames(navigator))
  await put('languages', () => [navigator.language, ...navigator.languages])
  await put('cores', () => navigator.hardwareConcurrency)
  await put('memory', () => navigator.deviceMemory)
  await put('touch', () => [navigator.maxTouchPoints, 'ontouchstart' in window])
  await put('plugins', () => [...navigator.plugins].map(p => p.name))
  await put('mimeTypes', () => [...navigator.mimeTypes].map(p => p.type))
  await put('pluginTypes', () => [String(navigator.plugins), String(navigator.mimeTypes)])
  await put('pdfViewer', () => navigator.pdfViewerEnabled)
  await put('cookieEnabled', () => navigator.cookieEnabled)
  await put('uaData', () => navigator.userAgentData.toJSON())
  await put('uaHigh', () => navigator.userAgentData.getHighEntropyValues(['architecture', 'bitness', 'model', 'platformVersion', 'uaFullVersion', 'fullVersionList', 'wow64', 'formFactors']))
  await put('chrome', () => typeof chrome === 'undefined' ? 'absent' : Object.keys(chrome))
  await put('screen', () => [screen.width, screen.height, screen.availWidth, screen.availHeight, screen.colorDepth, screen.pixelDepth])
  await put('window', () => [innerWidth, innerHeight, outerWidth, outerHeight, screenX, screenY, devicePixelRatio])
  await put('timezone', () => [Intl.DateTimeFormat().resolvedOptions().timeZone, new Date(2026, 0, 1).getTimezoneOffset(), Intl.DateTimeFormat().resolvedOptions().locale])
  await put('notification', async () => [Notification.permission, (await navigator.permissions.query({ name: 'notifications' })).state])
  await put('connection', () => [navigator.connection.effectiveType, navigator.connection.rtt, navigator.connection.downlink, 'type' in navigator.connection])
  for (const kind of ['webgl', 'webgl2']) await put(kind, () => {
    const g = document.createElement('canvas').getContext(kind)
    const d = g.getExtension('WEBGL_debug_renderer_info')
    return [g.getParameter(g.VENDOR), g.getParameter(g.RENDERER), g.getParameter(g.VERSION), g.getParameter(g.SHADING_LANGUAGE_VERSION),
      d && g.getParameter(d.UNMASKED_VENDOR_WEBGL), d && g.getParameter(d.UNMASKED_RENDERER_WEBGL), g.getParameter(g.MAX_TEXTURE_SIZE), g.getSupportedExtensions().length]
  })
  await put('canvas', () => {
    const draw = () => {
      const c = document.createElement('canvas'); c.width = 220; c.height = 40
      const x = c.getContext('2d'); x.font = '16px Arial'; x.fillStyle = '#f60'; x.fillRect(90, 1, 60, 20); x.fillStyle = '#069'; x.fillText('Cwm fjord \u{1F603}', 2, 20)
      return c.toDataURL()
    }
    const a = draw(); return [a.length, a === draw()]
  })
  await put('audio', async () => {
    const c = new OfflineAudioContext(1, 5000, 44100), o = c.createOscillator(), k = c.createDynamicsCompressor()
    o.type = 'triangle'; o.frequency.value = 10000; o.connect(k); k.connect(c.destination); o.start(0)
    const d = (await c.startRendering()).getChannelData(0)
    return d.slice(4500).reduce((s, v) => s + Math.abs(v), 0)
  })
  await put('fonts', () => {
    const x = document.createElement('canvas').getContext('2d'), w = f => { x.font = '72px ' + f; return x.measureText('mmmmmmmmmmlli').width }
    const base = w('monospace')
    return ['Arial', 'Helvetica', 'Times New Roman', 'Courier New', 'DejaVu Sans', 'Liberation Sans', 'Noto Sans', 'Segoe UI', 'Ubuntu'].filter(f => w(`"${f}", monospace`) !== base)
  })
  await put('globals', () => Object.fromEntries(['RTCPeerConnection', 'webkitRTCPeerConnection', 'AudioContext', 'speechSynthesis', 'Worker', 'SharedWorker', 'WebAssembly', 'indexedDB', 'BroadcastChannel', 'InstallTrigger', 'mozInnerScreenX', 'opr', 'webkitRequestFileSystem', 'openDatabase', 'CSS', 'GPU', 'Bluetooth', 'USB', 'BarcodeDetector'].map(k => [k, k in window])))
  await put('navigatorApis', () => ['share', 'getBattery', 'mediaDevices', 'usb', 'bluetooth', 'gpu', 'keyboard', 'credentials', 'storage', 'serial', 'hid', 'xr', 'mediaSession', 'wakeLock'].filter(k => k in navigator))
  await put('devices', async () => (await navigator.mediaDevices.enumerateDevices()).map(d => d.kind))
  await put('codecs', () => ['video/mp4; codecs="avc1.42E01E"', 'video/webm; codecs="vp9"', 'audio/mpeg', 'audio/ogg; codecs="vorbis"'].map(t => document.createElement('video').canPlayType(t)))
  await put('natives', () => [Navigator.prototype.__lookupGetter__('webdriver'), HTMLCanvasElement.prototype.toDataURL, Function.prototype.toString, Permissions.prototype.query].map(native))
  await put('errorStack', () => { try { null.x } catch (e) { return e.message + ' | ' + e.stack.split('\n').length } })
  await put('evalLength', () => eval.toString().length)
  await put('iframe', () => { const f = document.createElement('iframe'); f.srcdoc = 'x'; document.body.append(f); const n = f.contentWindow.navigator; const r = [n.userAgent === navigator.userAgent, n.webdriver, n.platform === navigator.platform, typeof f.contentWindow.chrome]; f.remove(); return r })
  await put('worker', () => new Promise((ok, no) => {
    const src = `postMessage({ ua: navigator.userAgent, platform: navigator.platform, languages: navigator.languages, cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory, brands: navigator.userAgentData && navigator.userAgentData.toJSON(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone, webdriver: 'webdriver' in navigator })`
    const w = new Worker(URL.createObjectURL(new Blob([src]))); w.onmessage = e => ok(e.data); w.onerror = e => no(e.message); setTimeout(() => no('timeout'), 3000)
  }))
  await put('media', () => ['(prefers-color-scheme: light)', '(pointer: fine)', '(hover: hover)', '(any-pointer: fine)', '(color-gamut: srgb)'].filter(q => matchMedia(q).matches))
  return out
})()
