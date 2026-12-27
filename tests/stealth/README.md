# Identity checks

Whether the parts of the browser's identity agree with each other and with Chrome.

Local:

- `webdriver.mjs BIN`: `navigator.webdriver` over CDP and WebDriver, and client hint overrides.
- `storage.mjs BIN`: what a third-party frame sees of a page's storage. Runs in Chrome too.
- `probe.js`: the values a page can read, as JSON. `blood-browser eval URL --script "$(cat probe.js)"`.
- `audio.js`, `rtc.js`: audio graphs and session descriptions, to run here and in Chrome and compare.

Public pages:

- `run-pages.sh BIN OUT_DIR [NAME_PART]` loads the self-check pages listed in `pages.mjs` through the proxy in
  `UPSTREAM_PROXY` (`http://user:password@host:port`) and keeps their text and a screenshot. `relay.mjs` adds the
  credentials and counts the bytes; `RELAY_LIMIT` stops it after that many.
- `CHECK_ZONE` sets the time zone; `CHECK_ZONE=exit` takes that of the proxy's address. `CHECK_WINDOW=W,H` changes the
  window from 1920×966.
- `SCRIPTED_INPUT=1` moves the mouse, scrolls and presses keys while a page loads. A behaviour score then rates that
  script, not the browser.

The output names the proxy's address. Don't commit it.

## Reading the results

- Some pages keep every verdict in their markup, so check the screenshot as well as the text.
- Compare with Chrome before calling a verdict a defect. incolumitas reports `WEBDRIVER` for both. Pixelscan's WebRTC
  page reports a leak unless WebRTC names the address the page was asked from.
- Chrome's WebRTC can name the machine's own address in spite of a proxy.
- Use a proxy session that keeps its address. Otherwise the parts of one page come from different places.

## Recording Chrome

Start it with `--disable-field-trial-config` and without a language override. Chrome for Testing otherwise runs trials
that add a signature algorithm to the ClientHello, and an override moves `accept-language` among the headers.
