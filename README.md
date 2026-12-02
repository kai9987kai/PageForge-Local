# PageForge Local 0.1

A self-contained Chrome side panel for previewing and applying local HTML and CSS changes. No API key, account, installer script, server for normal use, analytics, remote code, or uploaded page content.

## Install on desktop Chrome (116+)

1. Extract the ZIP to a normal folder.
2. In Chrome, open `chrome://extensions`, enable **Developer mode**, and click **Load unpacked**.
3. Select the extracted **extension** folder (the one containing `manifest.json`).
4. Visit a page you want to inspect, click **PageForge Local** from the Chrome toolbar, to scan automatically. If the panel is already open after switching tabs, click the toolbar icon on the new tab and then **Scan this page**. Scanning clears the previous filter.

For the supplied practice page, run `python -m http.server 8786 --bind 127.0.0.1` from the extracted `demo` folder and visit `http://127.0.0.1:8786`. Alternatively, open `demo/index.html` directly and explicitly enable **Allow access to file URLs** for PageForge in Chrome if required. Desktop Chrome extensions cannot be installed in Chrome on iPhone.

## One-minute demo

1. Pick the headline from the element list. Use the filter to narrow the list if needed. Open **Computed styles** to see the current CSS values.
2. Try `rename heading to "Hello"` or `turn headline purple`. Click **Preview change**. It displays the selector, what will change, and the model's chosen route. It does not edit the page.
3. Click **Apply**, then **Undo** to restore the previous state, or **Export JSON** to save the last applied patch locally.
4. Try `insert a paragraph "Welcome"`, `hide this section`, or `move up`. **CSS declarations** mode accepts values such as `color: purple; font-size: 24px; padding: 12px`. Text edits require a text-only element; moving requires an eligible sibling.

## What's inside

- **Local model:** a small linear softmax classifier, fitted deterministically at startup from bundled example commands. It routes prompts to small inspect, text, style, hide, insertion and reorder functions. The score is a routing score, not calibrated confidence. Unsupported and incomplete actions normally produce no plan; always review the preview.
- **Design inspiration:** SUPERMIX-style routing to specialists and SONAPSE-style scoped context/traceability. PageForge carries the current target and an undo stack for the active document. This is not a recurrent connectome simulation, general chatbot, port of the full central-bank models, or proof of their performance.
- **Isolation:** Chrome grants temporary access to the active tab after a toolbar click. No persistent host permissions. The bridge runs in the isolated extension world, with a fixed action list and independent validation. It never executes generated JavaScript or raw HTML. Inserted text uses text nodes, not HTML parsing. There is no action for forms, credentials, checkout, clicking controls, sending network requests, external CSS assets or modifying other websites' servers.
- **Limits:** main-frame light DOM only; the scan stops at 180 elements and omits forms and interactive controls. Chrome internal pages and other restricted pages do not work. Edits are temporary and vanish when the page reloads. Refreshing also loses its undo history. Export is a description of the last patch, not a website deployment or a portable undo log. Do not send an export to another person if its values include private text.

## Development

No dependencies are needed to load the built extension. To rebuild the isolated bridge after changing the source, use Node 20+:

```sh
node build.mjs
node --test tests/*.test.mjs
```

The separate `tests/browser-smoke.mjs` is an optional Chromium harness requiring `playwright-core` and a Chromium executable. Use `CHROMIUM_PATH` to point at the browser and `PAGEFORGE_PLAYWRIGHT` if Playwright is installed outside this folder. The harness creates a temporary copy with localhost-only permission to drive a test fixture, not a permission in the end-user build.

### Verification for this package

Five dependency-free tests, a DOM smoke test of the generated isolated-page bridge and a panel workflow smoke test against a mocked Chrome API passed. The optional full Chromium run was not completed on the build computer: its installed launcher lacks the browser binary, and the test-browser download was unavailable. The ZIP is an unpacked developer build, not a Chrome Web Store release.

The DOM and panel smoke tests can be run with `jsdom` available: `node tests/dom-smoke.mjs` and `node tests/panel-smoke.mjs`. When installed elsewhere, set `PAGEFORGE_JSDOM` to the package path.

## Interactive preview without installing

Open `demo/interactive-preview.html`. It runs the same local prompt router, editing bridge and panel UI against an embedded practice page. It does not grant access to your Chrome tabs or prove that the real extension is installed. Rebuild it with `node build-preview.mjs` if you change the model or UI.
