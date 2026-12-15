export class WorldRenderer {
  static render(ctx, world, assets, player, enemies, boss, fx, input, time) {
    const W = 1280;
    const H = 720;
    const cam = world.camera.getOffset();

    // Render onto native 1920x1080 Full-HD canvas using 1.5x logical transform
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, W, H);

    // 1. Parallax Backdrop (seamless proportional pan — zero wrap seams!)
    const bg1 = assets.getBackground(world.chapter.bg);
    const bg2 = world.chapter.altBg ? assets.getBackground(world.chapter.altBg) : null;
    const progress = Math.max(0, Math.min(1, cam.x / Math.max(1, world.width - W)));

    const drawSeamlessBg = (img, alpha, factor = 0.24) => {
      if (!img) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      // Scale slightly wider than 1280x720 keeping exact 16:9 ratio, panning smoothly across level progress without wrapping
      const drawW = W * (1 + factor);
      const drawH = H * (1 + factor);
      const px = -progress * (drawW - W);
      const py = -(drawH - H) * 0.55;
      ctx.drawImage(img, px, py, drawW, drawH);
      ctx.restore();
    };

    const drawTiledLayer = (img, alpha, factor) => {
      if (!img) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const shift = (cam.x * factor) % (W * 2);
      const base = -shift;
      // Mirror alternating tiles so edges always meet seamlessly with zero hard vertical seams
      for (let tile = -1; tile <= 2; tile++) {
        const x = base + tile * W;
        if (x + W < -20 || x > W + 20) continue;
        if (Math.abs(tile) % 2 === 1) {
          ctx.save();
          ctx.translate(x + W, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, 0, W, H);
          ctx.restore();
        } else {
          ctx.drawImage(img, x, 0, W, H);
        }
      }
      ctx.restore();
    };

    if (bg1) drawSeamlessBg(bg1, 1, 0.22);
    else {
      ctx.fillStyle = "#0b1117";
      ctx.fillRect(0, 0, W, H);
    }
    if (bg2 && progress > 0.35) {
      drawSeamlessBg(bg2, Math.min(1, (progress - 0.35) * 1.55), 0.22);
    }

    // Subtle atmospheric vignette / parallax layers (mirrored cleanly to prevent seams)
    for (let i = 0; i < (world.chapter.layers || []).length; i++) {
      const lyr = assets.getLayer(world.chapter.layers[i]);
      if (lyr) drawTiledLayer(lyr, 0.52, 0.25 + i * 0.1);
    }

    // Light ambient contrast veil so characters & platforms pop over vivid backgrounds
    const veil = ctx.createLinearGradient(0, 0, 0, H);
    veil.addColorStop(0, "rgba(6, 10, 15, 0.22)");
    veil.addColorStop(0.75, "rgba(6, 10, 15, 0.12)");
    veil.addColorStop(1, "rgba(6, 10, 15, 0.28)");
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, W, H);

    // Subtle floating atmospheric dust / cyan energy motes
    ctx.save();
    ctx.fillStyle = world.chapter.id >= 3 && world.chapter.id !== 5 ? "rgba(61, 232, 255, 0.35)" : "rgba(210, 225, 240, 0.22)";
    for (let m = 0; m < 18; m++) {
      const mx = ((m * 173 + time * (12 + (m % 5) * 4) - cam.x * 0.45) % W + W) % W;
      const my = ((m * 97 + Math.sin(time * 0.8 + m) * 18) % (H - 120) + (H - 120)) % (H - 120);
      ctx.fillRect(mx, my, 2, 2);
    }
    ctx.restore();

    // 2. World-space pass
    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    const isVaryn = [3, 4, 6, 8, 11, 12, 14, 15, 16].includes(world.chapter.id);
    const floorTile = assets.getTileset(isVaryn ? "tile_varyn_floor" : "tile_nova7_floor");
    const platTile = assets.getTileset(isVaryn ? "tile_varyn_plat" : "tile_nova7_plat");

    // Platforms (textured sci-fi deck tiles + collapsible platforms)
    for (const p of world.platforms) {
      if (p.x + p.w < cam.x - 40 || p.x > cam.x + W + 40) continue;
      if (p.collapsed) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.restore();
        continue;
      }
      const jitterX = p.collapsible && p.collapseTimer > 0 ? Math.sin(time * 48) * 3 : 0;
      const px = p.x + jitterX;
      if (p.oneWay) {
        if (platTile && !p.collapsible) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(px, p.y, p.w, p.h);
          ctx.clip();
          for (let tx = px; tx < px + p.w; tx += 64) {
            ctx.drawImage(platTile, tx, p.y, Math.min(64, px + p.w - tx), p.h);
          }
          ctx.restore();
        } else {
          ctx.fillStyle = p.collapsible ? "#3b2416" : (isVaryn ? "#1e2c36" : "#25303a");
          ctx.fillRect(px, p.y, p.w, p.h);
        }
        ctx.fillStyle = p.collapsible ? "#f59e0b" : (isVaryn ? "#3de8ff" : "#7dd3fc");
        ctx.fillRect(px, p.y, p.w, 3);
        ctx.strokeStyle = p.collapsible ? "rgba(245,158,11,0.6)" : "rgba(61, 232, 255, 0.38)";
        ctx.strokeRect(px, p.y, p.w, p.h);
      } else {
        // Textured metallic / Varyn deck surface
        const grad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        grad.addColorStop(0, isVaryn ? "#17232c" : "#1f2730");
        grad.addColorStop(1, "#070b0f");
        ctx.fillStyle = grad;
        ctx.fillRect(px, p.y, p.w, p.h);
        if (floorTile) {
          ctx.save();
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.rect(px, p.y, p.w, Math.min(p.h, 76));
          ctx.clip();
          const sw = Math.max(16, floorTile.width - 28);
          const sh = Math.max(16, floorTile.height - 30);
          for (let tx = px; tx < px + p.w; tx += 76) {
            ctx.drawImage(floorTile, 14, 18, sw, sh, tx, p.y, 76, 76);
          }
          ctx.restore();
          // Fade bottom into deep shadow
          const shade = ctx.createLinearGradient(0, p.y + 42, 0, p.y + p.h);
          shade.addColorStop(0, "rgba(7, 11, 15, 0.15)");
          shade.addColorStop(1, "rgba(7, 11, 15, 0.96)");
          ctx.fillStyle = shade;
          ctx.fillRect(px, p.y + 42, p.w, p.h - 42);
        }
        ctx.fillStyle = isVaryn ? "rgba(61, 232, 255, 0.78)" : "rgba(125, 211, 252, 0.68)";
        ctx.fillRect(px, p.y, p.w, 3);
      }
    }

    // Security Cameras (Ch 5)
    for (const sc of (world.cameras || [])) {
      if (sc.disabled) continue;
      const sweep = Math.sin(time * 1.4 + sc.x * 0.01) * 0.55;
      const dirAngle = Math.PI * 0.5 + sweep;
      ctx.save();
      ctx.fillStyle = "#374151";
      ctx.fillRect(sc.x - 10, sc.y - 8, 20, 14);
      ctx.fillStyle = sc.alerted ? "#ef4444" : "#f59e0b";
      ctx.beginPath();
      ctx.arc(sc.x, sc.y + 4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sc.alerted ? "rgba(239, 68, 68, 0.22)" : "rgba(245, 158, 11, 0.14)";
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y + 4);
      ctx.arc(sc.x, sc.y + 4, 240, dirAngle - 0.22, dirAngle + 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Non-blocking decorative environmental props behind gameplay entities (clear of doors/NPCs/consoles)
    const propId = (world.chapter.id === 5 || world.chapter.id === 7)
      ? "PRP_LAB_EQUIPMENT_001"
      : (isVaryn ? "PRP_VARYN_RUINS_001" : "PRP_COLONY_PROPS_001");
    const propAtlas = assets.getPropAtlas(propId);
    if (propAtlas && propAtlas.rects.length > 0) {
      const occupiedXs = [
        ...(world.doors || []).map((d) => d.x + d.w * 0.5),
        ...(world.npcs || []).map((n) => n.x),
        ...(world.interactables || []).map((it) => it.x)
      ];
      for (let i = 0; i < world.platforms.length; i++) {
        const p = world.platforms[i];
        if (p.oneWay || p.w < 420 || p.x + p.w < cam.x - 100 || p.x > cam.x + W + 100) continue;
        for (let px = p.x + 220; px < p.x + p.w - 180; px += 480) {
          if (occupiedXs.some((ox) => Math.abs(ox - px) < 135)) continue;
          const rIdx = (Math.floor(px / 100) + world.chapter.id) % Math.min(12, propAtlas.rects.length);
          assets.drawAtlasRect(ctx, propAtlas, rIdx, px, p.y, 56, 54, false, 0.65);
        }
      }
    }

    // Chapter 1 diegetic world tutorial signs (placed cleanly away from consoles & HUD)
    if (world.chapter.id === 1) {
      const isHi = (typeof document !== "undefined" && document.getElementById("btn-lang")?.textContent?.includes("हिन्दी (ENGLISH)"));
      const hints = isHi
        ? [
            { x: 220, y: 455, txt: "[A / D] चलें  ·  [SPACE] कूदें" },
            { x: 610, y: 375, txt: "[E] उपयोग  ·  [S] झुकें / नीचे" },
            { x: 800, y: 315, txt: "[MOUSE] निशाना  ·  [SHIFT] डैश" }
          ]
        : [
            { x: 220, y: 455, txt: "[A / D] MOVE  ·  [SPACE] JUMP" },
            { x: 610, y: 375, txt: "[E] INTERACT  ·  [S] DROP / CROUCH" },
            { x: 800, y: 315, txt: "[MOUSE] AIM & FIRE  ·  [SHIFT] DODGE" }
          ];
      ctx.save();
      ctx.font = "bold 11px Consolas, monospace";
      ctx.textAlign = "center";
      for (const h of hints) {
        ctx.fillStyle = "rgba(9, 14, 20, 0.78)";
        ctx.fillRect(h.x - 125, h.y - 16, 250, 22);
        ctx.strokeStyle = "rgba(61, 232, 255, 0.5)";
        ctx.strokeRect(h.x - 125, h.y - 16, 250, 22);
        ctx.fillStyle = "#3de8ff";
        ctx.fillText(h.txt, h.x, h.y - 1);
      }
      ctx.restore();
    }

    // Moving Platforms / Elevators
    for (const mp of world.movingPlatforms) {
      ctx.fillStyle = "#1d2c38";
      ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
      ctx.fillStyle = "#3de8ff";
      ctx.fillRect(mp.x, mp.y, mp.w, 3);
      ctx.fillRect(mp.x + 8, mp.y + 7, 16, 4);
      ctx.fillRect(mp.x + mp.w - 24, mp.y + 7, 16, 4);
    }

    // Hazards
    for (const h of world.hazards) {
      if (h.type === "electric") {
        ctx.fillStyle = "rgba(239, 68, 68, 0.25)";
        ctx.fillRect(h.x, h.y, h.w, h.h);
        ctx.strokeStyle = Math.floor(time * 14) % 2 === 0 ? "#3de8ff" : "#f59e0b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = h.x; x <= h.x + h.w; x += 14) {
          const yy = h.y + h.h * 0.5 + (Math.random() - 0.5) * 10;
          if (x === h.x) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      } else if (h.type === "laser") {
        const active = Math.sin(time * 2.2) > -0.35;
        ctx.fillStyle = "#374151";
        ctx.fillRect(h.x - 4, h.y - 8, h.w + 8, 10);
        if (active) {
          ctx.fillStyle = "rgba(239, 68, 68, 0.78)";
          ctx.fillRect(h.x + h.w * 0.35, h.y, h.w * 0.3, h.h);
          ctx.fillStyle = "#fecaca";
          ctx.fillRect(h.x + h.w * 0.45, h.y, h.w * 0.1, h.h);
        }
      } else if (h.type === "saw") {
        ctx.save();
        ctx.translate(h.x + h.w * 0.5, h.y + h.h * 0.5);
        ctx.rotate(time * 10);
        ctx.fillStyle = "#9ca3af";
        ctx.beginPath();
        for (let k = 0; k < 16; k++) {
          const r = k % 2 === 0 ? 26 : 16;
          const a = (k / 16) * Math.PI * 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Doors / Bulkheads
    const doorAtlas = assets.getPropAtlas("OBJ_DOORS_PLATFORMS_001");
    for (const d of world.doors) {
      if (d.open) {
        ctx.save();
        ctx.strokeStyle = "rgba(34, 197, 94, 0.7)";
        ctx.lineWidth = 2;
        ctx.strokeRect(d.x - 2, d.y, d.w + 4, d.h);
        ctx.fillStyle = "rgba(34, 197, 94, 0.08)";
        ctx.fillRect(d.x - 2, d.y, d.w + 4, d.h);
        ctx.restore();
        continue;
      }
      if (doorAtlas) {
        // Use a vertical bulkhead panel (rect 12) and preserve aspect ratio.
        const rectIdx = 12;
        const r = doorAtlas.rects?.[rectIdx];
        if (r) {
          const targetH = d.h + 10;
          const targetW = targetH * (r.w / r.h);
          assets.drawAtlasRect(ctx, doorAtlas, rectIdx, d.x + d.w * 0.5, d.y + d.h, targetW, targetH);
        } else {
          assets.drawAtlasRect(ctx, doorAtlas, 0, d.x + d.w * 0.5, d.y + d.h, d.w + 34, d.h);
        }
      } else {
        ctx.fillStyle = "#26323d";
        ctx.fillRect(d.x, d.y, d.w, d.h);
      }
      // Locked indicator strip (kept inside door bounds)
      ctx.save();
      ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
      ctx.fillRect(d.x + d.w * 0.5 - 3, d.y + 22, 6, Math.max(24, d.h - 44));
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 8;
      ctx.fillStyle = "#ff6b6b";
      ctx.fillRect(d.x + d.w * 0.5 - 2, d.y + d.h * 0.45, 4, 18);
      ctx.restore();
    }

    // Interactables (Consoles, Checkpoints, Workbenches, Exits)
    const consoleAtlas = assets.getPropAtlas("OBJ_TERMINALS_001");
    for (const it of world.interactables) {
      if (it.type === "exit") {
        ctx.save();
        ctx.fillStyle = "rgba(61, 232, 255, 0.16)";
        ctx.fillRect(it.x - 28, it.y - 128, 56, 128);
        ctx.strokeStyle = "#3de8ff";
        ctx.strokeRect(it.x - 28, it.y - 128, 56, 128);
        ctx.fillStyle = "#3de8ff";
        ctx.font = "bold 11px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("EXIT ▶", it.x, it.y - 136);
        ctx.restore();
        continue;
      }
      const rectIdx = it.type === "checkpoint" ? 11 : (it.type === "workbench" ? 4 : (it.type === "log" ? 2 : 0));
      if (consoleAtlas && consoleAtlas.rects.length > 0) {
        assets.drawAtlasRect(ctx, consoleAtlas, rectIdx % consoleAtlas.rects.length, it.x, it.y, 72, 76, false, it.used ? 0.55 : 1);
      }
      // Scanner highlight ring or pulsing beacon
      if (!it.used || player.scanTimer > 0) {
        ctx.save();
        ctx.strokeStyle = it.used ? "#22c55e" : (player.scanTimer > 0 ? "#fde047" : "#3de8ff");
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(it.x, it.y - 84, 7 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Pickups
    const pckAtlas = assets.getPropAtlas("PCK_ITEMS_SHEET_001");
    for (const pk of world.pickups) {
      if (pk.collected) continue;
      const bob = Math.sin(time * 4 + pk.x) * 4;
      const idxMap = { health: 1, energy: 3, ammo: 5, shard: 8 };
      if (pckAtlas) {
        assets.drawAtlasRect(ctx, pckAtlas, idxMap[pk.type] % pckAtlas.rects.length, pk.x, pk.y + bob, 38, 38);
      } else {
        ctx.fillStyle = pk.type === "health" ? "#22c55e" : "#3de8ff";
        ctx.fillRect(pk.x - 10, pk.y - 24 + bob, 20, 20);
      }
    }

    // Story NPCs
    for (const npc of world.npcs) {
      const info = assets.getSprite(npc.sprite);
      const frame = info ? Math.floor(time * 6) % info.frames : 0;
      assets.drawSpriteFrame(ctx, npc.sprite, frame, npc.x, npc.y, npc.facing || -1, 0.48, 1);
    }

    // Enemies, Boss, Player, Combat FX
    for (const e of enemies) e.render(ctx, assets);
    if (boss) boss.render(ctx, assets);
    player.render(ctx, assets);
    fx.render(ctx, assets);

    ctx.restore();

    // 3. Tactical Aim Reticle
    if (!input.isTouchDevice) {
      const mx = input.mouse.x;
      const my = input.mouse.y;
      ctx.save();
      ctx.strokeStyle = "rgba(61, 232, 255, 0.88)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(mx, my, 10, 0, Math.PI * 2);
      ctx.moveTo(mx - 15, my); ctx.lineTo(mx - 6, my);
      ctx.moveTo(mx + 6, my); ctx.lineTo(mx + 15, my);
      ctx.moveTo(mx, my - 15); ctx.lineTo(mx, my - 6);
      ctx.moveTo(mx, my + 6); ctx.lineTo(mx, my + 15);
      ctx.stroke();
      ctx.restore();
    }
  }
}
