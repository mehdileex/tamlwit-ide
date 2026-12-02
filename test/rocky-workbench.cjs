'use strict';

const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');

async function verify(target) {
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  let timeout;
  try {
    return await new Promise((resolve, reject) => {
      timeout = setTimeout(() => reject(new Error('Workbench inspection timed out')), 3000);
      socket.addEventListener('error', reject, { once: true });
      socket.addEventListener('open', () => socket.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression: `(() => {
            const strip = document.querySelector('.tamlwit-project-strip');
            const tools = document.querySelector('.tamlwit-project-tools');
            const titlebar = document.querySelector('.part.titlebar');
            const bounds = el => el && { width: el.clientWidth, height: el.clientHeight, display: getComputedStyle(el).display };
            return {
              debug: {
                titlebar: titlebar?.className,
                titlebarBounds: bounds(titlebar),
                center: bounds(strip?.parentElement),
                stripHidden: strip?.hidden,
                strip: bounds(strip),
                tools: bounds(tools)
              },
              visible: Boolean(strip?.getClientRects().length && tools?.getClientRects().length),
              project: strip?.querySelector('[aria-current="true"]')?.textContent,
              labels: [...(tools?.querySelectorAll('button:not([hidden])') ?? [])].map(button => button.textContent),
              theme: Boolean(document.querySelector('.tamlwit-tamlwit-themes-tamlwit-dark-json'))
            };
          })()`,
          returnByValue: true
        }
      })), { once: true });
      socket.addEventListener('message', event => resolve(JSON.parse(event.data).result?.result?.value), { once: true });
    });
  } finally {
    clearTimeout(timeout);
    socket.close();
  }
}

async function run() {
  const deadline = Date.now() + 55_000;
  let actual;
  while (Date.now() < deadline) {
    try {
      const response = await fetch('http://127.0.0.1:9222/json/list', { signal: AbortSignal.timeout(2000) });
      const target = (await response.json()).find(page => page.type === 'page' && page.url.endsWith('/workbench.html'));
      if (target) {
        actual = await verify(target);
        if (actual?.visible && actual.project === 'Rocky fixture' && actual.theme) break;
      }
    } catch {
      // The application and renderer can start after the inspection begins.
    }
    await delay(250);
  }
  console.log('Rocky workbench layout:', JSON.stringify(actual));
  assert.equal(actual?.visible, true, 'Project strip and tool bar are visible');
  assert.equal(actual.project, 'Rocky fixture');
  assert.equal(actual.theme, true, 'The Tamlwit Dark theme is active');
  for (const label of ['Code', 'Agents', 'Terminal', 'Dock', 'Browser']) {
    assert.ok(actual.labels.includes(label), 'Missing toolbar control: ' + label);
  }
  console.log('Rocky workbench displayed Tamlwit Dark, the project strip, and all five project tools.');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
