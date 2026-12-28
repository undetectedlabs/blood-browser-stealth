# What works and what doesn't yet

The website's landing page is built from the two lists below, so keep each item to one short sentence with a bold name first. Move an item up only once a test proves it. Pass rates are in [CONFORMANCE.md](CONFORMANCE.md), every DevTools gap is in [CDP.md](CDP.md).

## Works

- **JavaScript.** Modern syntax with modules, promises, async functions and generators.
- **Pages.** HTML, CSS with flexbox, grid, tables, 3D transforms and vertical text, web fonts, images and SVG.
- **Output.** PNG and JPEG screenshots, Markdown, HTML, text, links, metadata, tables, PDF and structured extraction.
- **Actions.** Click, type, press, hover, select, scroll, wait and run scripts before reading a page.
- **Network.** HTTP and HTTPS, cookies, compression, and HTTP, HTTPS and SOCKS5 proxies.
- **Playwright and Puppeteer.** Common scripts run unmodified over the Chrome DevTools Protocol, with isolated script worlds, workers, popups and downloads.
- **Selenium.** Scripts run over WebDriver.
- **WebDriver BiDi.** Navigation, scripts, console messages, downloads, workers and network interception, from Selenium and Puppeteer.
- **Agent.** Use explicit commands or ask a local model to read a page through llama.cpp or Ollama.
- **Saved scripts.** Run JavaScript files with the page API without a model.
- **MCP server.** Connect Claude Code, Codex or Cursor over standard I/O, or use Streamable HTTP.
- **HTTP service.** Return several outputs from a single page load, with optional bearer authentication.

## Not yet

- **Looking exactly like Chrome.** Many pages still differ from Chrome in layout or detail, and scripts can tell the two apart.
- **All of WebDriver.** Some of the standard's own tests that Chrome passes still fail here.
- **Live service tests.** Hosted model providers and paid search APIs were tested with local responses only.
- **All of DevTools.** Traces contain fewer events than Chrome’s, and JavaScript coverage works by function, not by block.
- **Audio and video.** Media is neither fetched nor decoded; pages show their player and its cover.
- **Web Audio and WebRTC.** Offline audio graphs render, but nothing plays, and WebRTC never connects.
- **An audit.** Blood is pre-alpha and its TLS code hasn't been audited, so don't rely on it for secrets.
- **JPEG XL and ML-DSA certificates.** Both are offered as in Chrome, and asked for again in another form when a server sends one.
- **Import map scopes.** `imports` work, `scopes` are ignored.
- **Long WebGL draws.** The software renderer limits each draw to **1.2 seconds** while a context has used less than **2.4 seconds** drawing time, then to **350 ms**, plus an instruction budget, to prevent a page from monopolizing the process. A time-truncated draw reports `OUT_OF_MEMORY` and emits one console warning per context because its framebuffer may contain partial geometry; instruction-budget exhaustion also reports `OUT_OF_MEMORY` but does not claim that a time limit caused it.

## Details

- **Audio and video.** `canPlayType` answers as Chrome does, so that pages show their player and its cover instead of an "unsupported" message. The element then stays without data, and `play()` is rejected.
- **Popups.** Over CDP, a page's own scripts open a window only after a click or a key, as in Chrome. What a client evaluates may always open one, and `--disable-popup-blocking` lets every script.
- **Storage in frames.** A frame with another site above it has its own `localStorage`, `sessionStorage`, caches, `BroadcastChannel` and shared workers, as in Chrome.
- **Window size.** `serve --cdp` starts at 800×600. `--window-size=1920,966` is a maximized window on the default screen.
- **Proxies.** The time zone doesn't follow the proxy; set it with `Emulation.setTimezoneOverride`.
- **Web Audio.** `OfflineAudioContext` renders without AudioWorklet, IIR filters or HRTF. An `AudioContext` keeps time without a sound device.
- **WebRTC.** Offers and answers are made and set, but no socket is opened and no address is named, with a proxy or without.
- **Differences from Chrome that scripts can see.** Several hundred of its interfaces are missing (`tools/idl/MISSING.md`), scroll bars take room only under `overflow: scroll`, and the last bit of some `Math` results differs.
