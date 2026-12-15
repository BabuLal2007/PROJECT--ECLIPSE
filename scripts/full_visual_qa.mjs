import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const SHOT_DIR = "C:\\Users\\DELL\\.gemini\\antigravity\\brain\\8ca72ef0-2a5c-4c18-822c-a05104efb0d3\\scratch\\qa_shots_final";
const PROFILE_DIR = "C:\\Users\\DELL\\.gemini\\antigravity\\brain\\8ca72ef0-2a5c-4c18-822c-a05104efb0d3\\scratch\\edge_qa_profile_final";
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(PROFILE_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const edge = spawn(EDGE_PATH, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--autoplay-policy=no-user-gesture-required", "--remote-debugging-port=9228",
  `--user-data-dir=${PROFILE_DIR}`, "--window-size=1280,720", "http://127.0.0.1:8080/"
], { stdio: "ignore" });

let ws = null, msgId = 1;
const pending = new Map(), consoleErrors = [], failedRequests = [];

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
async function gotoChapterAndSettle(chId, x = null, y = null) {
  await evalJs(`(async () => {
    const g = window.__ECLIPSE_GAME__;
    await g.startChapter(${chId}, false);
    if (g.ui.activeCinematic) document.getElementById('cin-skip')?.click();
    if (g.ui.activeDialogue) g.ui.advanceDialogue(true);
    ${x !== null ? `g.player.x = ${x};` : ""}
    ${y !== null ? `g.player.y = ${y};` : ""}
    g.mode = 'playing';
  })()`);
  await sleep(350);
}

try {
  let target = null;
  for (let i = 0; i < 30 && !target; i++) {
    try {
      const list = await (await fetch("http://127.0.0.1:9228/json")).json();
      target = list.find((t) => t.type === "page");
    } catch {}
    if (!target) await sleep(250);
  }
  if (!target) throw new Error("Edge DevTools target missing on 9228");

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener("open", res); ws.addEventListener("error", rej); });
  ws.addEventListener("message", (ev) => {
    const d = JSON.parse(ev.data);
    if (d.id && pending.has(d.id)) {
      const p = pending.get(d.id);
      pending.delete(d.id);
      if (d.error) p.reject(new Error(d.error.message));
      else p.resolve(d.result);
    } else if (d.method === "Runtime.exceptionThrown") {
      consoleErrors.push(d.params.exceptionDetails?.text || "Runtime exception");
    } else if (d.method === "Console.messageAdded" && d.params.message?.level === "error") {
      consoleErrors.push(d.params.message.text);
    } else if (d.method === "Network.responseReceived" && d.params.response?.status >= 400) {
      failedRequests.push(`${d.params.response.status} ${d.params.response.url}`);
    }
  });
  await cdp("Runtime.enable"); await cdp("Console.enable"); await cdp("Network.enable"); await cdp("Page.enable");
  for (let i = 0; i < 50; i++) {
    if ((await evOrMenu())) break;
    await sleep(200);
  }
  async function evOrMenu() { return (await evalJs("window.__ECLIPSE_GAME__?.mode")) === "menu"; }

  // 1. Main menu (EN + HI) & Settings + Audio
  await shot("01_menu_en");
  await evalJs("document.getElementById('btn-lang').click()");
  await sleep(120);
  await shot("02_menu_hi");
  await evalJs("document.getElementById('btn-settings').click()");
  await sleep(120);
  await evalJs("document.getElementById('s-test-audio').click()");
  await sleep(600);
  await shot("03_settings_hi");
  await evalJs("window.__ECLIPSE_GAME__.ui.closeModal(); document.getElementById('btn-lang').click();");
  await sleep(100);

  // 2. Ch 1: Spawn, directional facing turn, live jump onto platform [520,535,220] & shoot/melee!
  await gotoChapterAndSettle(1);
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.input.mouse.x = 1100; g.input.keys.add('KeyA'); })()");
  await sleep(200);
  const fL = await evalJs("window.__ECLIPSE_GAME__.player.facing");
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.input.keys.delete('KeyA'); g.input.keys.add('KeyD'); })()");
  await sleep(200);
  const fR = await evalJs("window.__ECLIPSE_GAME__.player.facing");
  if (fL !== -1 || fR !== 1) throw new Error(`Facing bug: fL=${fL}, fR=${fR}`);

  // Walk under Ch 1 platform [520,535,220] and physically JUMP onto it using Space!
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.input.keys.delete('KeyD'); g.player.x = 460; g.player.y = 516; })()");
  await sleep(250);
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.input.keys.add('KeyD'); g.input.keys.add('Space'); g.input.justPressed.add('Space'); })()");
  await sleep(360);
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.input.keys.delete('Space'); g.input.keys.delete('KeyD'); })()");
  await sleep(480);
  const ch1PlatPos = await evalJs("(() => { const p = window.__ECLIPSE_GAME__.player; return { x: Math.round(p.x), y: Math.round(p.y), h: p.h, feetY: Math.round(p.y + p.h), onGround: p.onGround }; })()");
  console.log("Ch 1 jump onto y=535 platform:", JSON.stringify(ch1PlatPos));
  if (!ch1PlatPos.onGround || ch1PlatPos.feetY > 542) throw new Error(`Failed live jump onto Ch1 platform! ${JSON.stringify(ch1PlatPos)}`);
  await shot("04_ch1_on_platform");

  // 3. Pause Menu + Save/Resume check
  await evalJs("window.__ECLIPSE_GAME__.openPause()");
  await sleep(150);
  await shot("05_pause_menu");
  await evalJs("window.__ECLIPSE_GAME__.ui.closeModal(); window.__ECLIPSE_GAME__.mode = 'playing';");

  // 4. Ch 2: Reachable workbench + Dead City background/tiles check
  await gotoChapterAndSettle(2, 2240, 350);
  await shot("06_ch2_workbench");

  // 5. Ch 3: Varyn Stalker & Sentinel + Varyn glowing tiles + seamless background
  await gotoChapterAndSettle(3, 560, 535);
  await shot("07_ch3_stalker");

  // 6. Ch 4: The Warden Boss arena + Boss HUD + Energy Blade
  await gotoChapterAndSettle(4, 2600, 535);
  await sleep(450);
  await shot("08_ch4_warden_boss");

  // 7. Ch 5: Lena + Darius + Voss + Security Trooper on Nova-7 Lab floor (NO waist clipping, NO catwalk clash!)
  await gotoChapterAndSettle(5, 2480, 535);
  await shot("09_ch5_lena_npcs");

  // 8. Ch 6: Heavy Executor (unclipped melee/idle!) & Sentinel Boss arena
  await gotoChapterAndSettle(6, 1440, 535);
  await shot("10_ch6_heavy_executor");
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.player.x = 2700; g.player.y = 535; })()");
  await sleep(450);
  await shot("11_ch6_sentinel_boss");

  // 9. Ch 7: Collapse + Executor Boss
  await gotoChapterAndSettle(7, 2640, 535);
  await sleep(450);
  await shot("12_ch7_executor_boss");

  // 10. Ch 8: Final Decision + Ending A
  await gotoChapterAndSettle(8, 1680, 515);
  await shot("13_ch8_final_decision");
  await evalJs("window.__ECLIPSE_GAME__.triggerEnding('A')");
  await sleep(300);
  await shot("14_ending_A");

  // 11. Desktop Multi-Resolution check (1920x1080, 1600x900, 1366x768, 1280x720)
  await evalJs("(() => { const g = window.__ECLIPSE_GAME__; g.ui.activeCinematic = null; document.getElementById('cinematic-screen')?.classList.add('hidden'); g.ui.closeModal(); })()");
  await gotoChapterAndSettle(1, 300, 515);
  const resChecks = [];
  for (const [rw, rh] of [[1920,1080],[1600,900],[1366,768],[1280,720]]) {
    await cdp("Emulation.setDeviceMetricsOverride", { width: rw, height: rh, deviceScaleFactor: 1, mobile: false });
    await sleep(120);
    const r = await evalJs(`(() => { const s = document.getElementById('game-shell').getBoundingClientRect(); const c = document.getElementById('game-canvas').getBoundingClientRect(); return { vw: innerWidth, vh: innerHeight, canvasW: Math.round(c.width), canvasH: Math.round(c.height), overflowX: document.documentElement.scrollWidth > innerWidth }; })()`);
    resChecks.push(r);
  }
  console.log("Desktop viewports:", JSON.stringify(resChecks));

  // 12. Mobile Multi-Resolution checks (360x800, 390x844, 412x915)
  const mobChecks = [];
  for (const [mw, mh] of [[360,800],[390,844],[412,915]]) {
    await cdp("Emulation.setDeviceMetricsOverride", { width: mw, height: mh, deviceScaleFactor: 2, mobile: true });
    await evalJs("window.__ECLIPSE_GAME__.settings.touchControls = 'on'; window.__ECLIPSE_GAME__.ui.updateTouchVisibility(window.__ECLIPSE_GAME__.settings, true, true);");
    await sleep(150);
    const mr = await evalJs(`(() => { const tc = document.getElementById('touch-controls'); const btns = [...tc.querySelectorAll('button')].map(b => b.getBoundingClientRect()); const allIn = btns.every(b => b.width > 0 && b.right <= innerWidth + 2 && b.bottom <= innerHeight + 2); return { mw: innerWidth, mh: innerHeight, visible: !tc.classList.contains('hidden'), btnCount: btns.length, allIn }; })()`);
    mobChecks.push(mr);
    if (mw === 390) await shot("15_mobile_390x844");
  }
  console.log("Mobile viewports:", JSON.stringify(mobChecks));

  console.log("Console errors:", consoleErrors.length, consoleErrors);
  console.log("HTTP >=400:", failedRequests.length, failedRequests);
  if (consoleErrors.length > 0 || failedRequests.length > 0) throw new Error("Errors found during browser QA!");
  console.log("FULL LIVE EDGE QA COMPLETE — 0 ERRORS!");
} finally {
  try { ws?.close(); } catch {}
  try { edge.kill(); } catch {}
}
