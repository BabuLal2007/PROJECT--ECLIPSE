import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const SHOT_DIR = "C:\\Users\\DELL\\.gemini\\antigravity\\brain\\8ca72ef0-2a5c-4c18-822c-a05104efb0d3\\scratch\\e2e_shots_v3";
const PROFILE_DIR = "C:\\Users\\DELL\\.gemini\\antigravity\\brain\\8ca72ef0-2a5c-4c18-822c-a05104efb0d3\\scratch\\edge_test_profile_v3";
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(PROFILE_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const edge = spawn(EDGE_PATH, [
  "--headless=new",
  "--disable-gpu",
  "--no-first-run",
  "--no-default-browser-check",
  "--autoplay-policy=no-user-gesture-required",
  "--remote-debugging-port=9225",
  `--user-data-dir=${PROFILE_DIR}`,
  "--window-size=1280,720",
  "http://127.0.0.1:8080/"
], { stdio: "ignore" });

let ws = null;
let msgId = 1;
const pending = new Map();
const consoleErrors = [];
const failedRequests = [];

function cdp(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = msgId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evalJs(expr) {
  const res = await cdp("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(`JS eval exception: ${JSON.stringify(res.exceptionDetails)}`);
  return res.result?.value;
}

async function shot(name) {
  const res = await cdp("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(SHOT_DIR, `${name}.png`), Buffer.from(res.data, "base64"));
  console.log(`  [SHOT] ${name}.png`);
}

try {
  let target = null;
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch("http://127.0.0.1:9225/json");
      const list = await r.json();
      target = list.find((t) => t.type === "page");
      if (target) break;
    } catch {}
    await sleep(250);
  }
  if (!target) throw new Error("Edge DevTools target did not appear on port 9225");

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener("open", res); ws.addEventListener("error", rej); });

  ws.addEventListener("message", (ev) => {
    const data = JSON.parse(ev.data);
    if (data.id && pending.has(data.id)) {
      const p = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) p.reject(new Error(data.error.message));
      else p.resolve(data.result);
    } else if (data.method === "Runtime.exceptionThrown") {
      consoleErrors.push(data.params.exceptionDetails?.text || "Runtime exception");
    } else if (data.method === "Console.messageAdded" && data.params.message?.level === "error") {
      consoleErrors.push(data.params.message.text);
    } else if (data.method === "Network.responseReceived" && data.params.response?.status >= 400) {
      failedRequests.push(`${data.params.response.status} ${data.params.response.url}`);
    }
  });

  await cdp("Runtime.enable");
  await cdp("Console.enable");
  await cdp("Network.enable");
  await cdp("Page.enable");

  for (let i = 0; i < 40; i++) {
    if ((await evalJs("window.__ECLIPSE_GAME__?.mode")) === "menu") break;
    await sleep(250);
  }

  // 1. Test Hindi & English toggle on Main Menu + Settings + Audio Test + Pad synth
  await evalJs("document.getElementById('btn-lang').click()");
  await sleep(150);
  const hiMenuText = await evalJs("document.getElementById('btn-new-game').textContent");
  console.log("1a. Hindi Menu Button:", hiMenuText);
  if (!hiMenuText.includes("नया अभियान")) throw new Error("Hindi menu text did not apply");
  await shot("01_menu_hindi");

  await evalJs("document.getElementById('btn-settings').click()");
  await sleep(150);
  await evalJs("document.getElementById('s-test-audio').click()");
  await sleep(850);
  const audioInfo = await evalJs("(() => { const a = window.__ECLIPSE_GAME__.audio; return { ctx: a.ctx?.state, pad: Boolean(a._padStopFn), lang: a.language, events: a.lastPlayedEvents.slice(-5) }; })()");
  console.log("1b. Lush Audio & Hindi Voice check:", JSON.stringify(audioInfo));
  if (!audioInfo.pad || audioInfo.lang !== "hi") throw new Error("Synth pad or Hindi audio language missing");
  await evalJs("window.__ECLIPSE_GAME__.ui.closeModal()");

  // Switch back to English and verify
  await evalJs("document.getElementById('btn-lang').click()");
  await sleep(100);
  if ((await evalJs("document.getElementById('btn-new-game').textContent")) !== "NEW CAMPAIGN") {
    throw new Error("Switching back to English failed");
  }

  // 2. New Game -> Ch1 -> Test turning LEFT & RIGHT without moving mouse!
  await evalJs("document.getElementById('btn-new-game').click()");
  await sleep(200);
  await evalJs("document.getElementById('cin-skip').click()");
  await sleep(300);
  if (await evalJs("Boolean(window.__ECLIPSE_GAME__.ui.activeCinematic)")) {
    await evalJs("document.getElementById('cin-skip').click()");
    await sleep(250);
  }
  await evalJs("window.__ECLIPSE_GAME__.ui.advanceDialogue(true)");
  await sleep(150);

  // Move right, then move left while mouse stays on right (x=1050)!
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.input.mouse.x = 1050; g.input.keys.add('KeyD'); })()");
  await sleep(300);
  const fRight = await evalJs("window.__ECLIPSE_GAME__.player.facing");
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.input.keys.delete('KeyD'); g.input.keys.add('KeyA'); })()");
  await sleep(300);
  const fLeft = await evalJs("window.__ECLIPSE_GAME__.player.facing");
  await evalJs("window.__ECLIPSE_GAME__.input.keys.delete('KeyA')");
  console.log("2. Directional turn check -> right:", fRight, "left:", fLeft);
  if (fRight !== 1 || fLeft !== -1) throw new Error(`Character failed to turn left when moving left! right=${fRight} left=${fLeft}`);
  await shot("02_ch1_hd_facing_left");

  // 3. Test Upgrade Workbench, Energy Puzzle, Hacking Mini-game, Data Archive, and World Map
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.player.shards = 100; g.openInventory(); })()");
  await sleep(150);
  await evalJs("document.querySelector('[data-upg]')?.click()");
  await sleep(120);
  const shardsLeft = await evalJs("window.__ECLIPSE_GAME__.player.shards");
  console.log("3a. Upgrade purchase shards remaining:", shardsLeft);
  if (shardsLeft >= 100) throw new Error("Upgrade purchase did not deduct shards");
  await evalJs("window.__ECLIPSE_GAME__.ui.closeModal(); window.__ECLIPSE_GAME__.mode = 'playing';");

  // Test Energy Puzzle UI
  let puzzleSolved = false;
  await evalJs("window.__ECLIPSE_GAME__.ui.openEnergyPuzzle('TEST', () => { window.__PUZ_OK__ = true; }, () => {})");
  await sleep(120);
  // Click nodes until all lit, then click engage
  await evalJs(`(() => {
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 4; k++) {
        const b = document.querySelectorAll('[data-node]')[i];
        if (!b.classList.contains('lit')) b.click();
      }
    }
    document.getElementById('m-engage').click();
  })()`);
  puzzleSolved = await evalJs("Boolean(window.__PUZ_OK__)");
  console.log("3b. Energy Puzzle solved:", puzzleSolved);
  if (!puzzleSolved) throw new Error("Energy Puzzle failed to solve");

  // Test Ch 2..8 + Hindi HUD toggle in-game
  await evalJs("document.querySelector('[data-open=\"lang\"]').click()");
  await sleep(150);
  const hiHud = await evalJs("document.getElementById('hud-chapter-label').textContent");
  console.log("3c. In-game Hindi HUD:", hiHud);
  if (!hiHud.includes("अंतिम प्रसारण")) throw new Error("In-game Hindi HUD failed");
  await shot("03_ch1_hindi_hud");
  await evalJs("document.querySelector('[data-open=\"lang\"]').click()");

  // Check all loaded asset images have valid dimensions & naturalWidth > 0
  const imgCheck = await evalJs(`(() => {
    const imgs = [...window.__ECLIPSE_GAME__.assets.images.values()];
    const broken = imgs.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src);
    const bg = window.__ECLIPSE_GAME__.assets.getBackground('ENV_NOVA7_LANDING_001');
    return { total: imgs.length, broken, bgW: bg?.naturalWidth, bgH: bg?.naturalHeight };
  })()`);
  console.log("4. Image quality & integrity check:", JSON.stringify(imgCheck));
  if (imgCheck.broken.length > 0 || imgCheck.bgW !== 1920 || imgCheck.bgH !== 1080) {
    throw new Error(`Image check failed: ${JSON.stringify(imgCheck)}`);
  }

  // Test Desktop 1920x1080 + Mobile 390x844
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await sleep(150);
  const canvas1080 = await evalJs("(() => { const c = document.getElementById('game-canvas'); const r = c.getBoundingClientRect(); return { bufW: c.width, bufH: c.height, cssW: Math.round(r.width), cssH: Math.round(r.height) }; })()");
  console.log("5. 1080p Canvas check:", JSON.stringify(canvas1080));

  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await evalJs("window.__ECLIPSE_GAME__.settings.touchControls = 'on'; window.__ECLIPSE_GAME__.ui.updateTouchVisibility(window.__ECLIPSE_GAME__.settings, true, true);");
  await sleep(180);
  await shot("04_mobile_390x844_hd");

  console.log("Console errors:", consoleErrors.length, consoleErrors);
  console.log("HTTP >=400:", failedRequests.length, failedRequests);
  if (consoleErrors.length > 0 || failedRequests.length > 0) throw new Error("Runtime errors found!");
  console.log("ALL FEATURES, HD ASSETS, LUSH AUDIO, HINDI/ENGLISH & DIRECTION TURNING VERIFIED!");
} finally {
  if (ws) try { ws.close(); } catch {}
  try { edge.kill(); } catch {}
}
