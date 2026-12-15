export class AssetLoader {
  constructor() {
    this.atlas = null;
    this.images = new Map();
  }

  async init(onProgress) {
    const res = await fetch("assets/atlas.json");
    if (!res.ok) throw new Error(`Failed to load assets/atlas.json (${res.status})`);
    this.atlas = await res.json();

    const preloadPaths = new Set();
    // Preload Kael sprites, portraits, VFX strips, and UI weapon icons upfront
    for (const [id, info] of Object.entries(this.atlas.sprites)) {
      if (info.entity === "kael" || info.entity === "scout" || info.entity === "darius") {
        preloadPaths.add(info.src);
      }
    }
    for (const p of Object.values(this.atlas.portraits)) preloadPaths.add(p);
    for (const [k, v] of Object.entries(this.atlas.vfx)) {
      preloadPaths.add(typeof v === "string" ? v : v.src);
    }
    for (const [k, v] of Object.entries(this.atlas.ui)) {
      preloadPaths.add(typeof v === "string" ? v : v.src);
    }
    for (const v of Object.values(this.atlas.props)) preloadPaths.add(v.src);
    for (const v of Object.values(this.atlas.layers)) preloadPaths.add(v);
    for (const v of Object.values(this.atlas.tilesets || {})) preloadPaths.add(v);

    const list = [...preloadPaths];
    let loaded = 0;
    await Promise.all(
      list.map(async (src) => {
        try {
          await this.loadImage(src);
        } catch (err) {
          console.warn("Asset preload warning:", src, err);
        } finally {
          loaded++;
          if (onProgress) onProgress(loaded / list.length, src);
        }
      })
    );
  }

  loadImage(src) {
    if (this.images.has(src)) return Promise.resolve(this.images.get(src));
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(src, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error(`Image load failed: ${src}`));
      img.src = src;
    });
  }

  async ensureChapterAssets(chapterSpec) {
    const urls = new Set();
    if (chapterSpec.bg) urls.add(this.atlas.backgrounds[chapterSpec.bg]);
    if (chapterSpec.altBg) urls.add(this.atlas.backgrounds[chapterSpec.altBg]);
    for (const ent of chapterSpec.entities || []) {
      for (const info of Object.values(this.atlas.sprites)) {
        if (info.entity === ent) urls.add(info.src);
      }
    }
    for (const c of chapterSpec.cinematics || []) {
      if (this.atlas.cinematics[c]) urls.add(this.atlas.cinematics[c]);
    }
    await Promise.all([...urls].filter(Boolean).map((u) => this.loadImage(u).catch(() => null)));
  }

  getImage(src) {
    return this.images.get(src) || null;
  }

  getSprite(id) {
    return this.atlas?.sprites?.[id] || null;
  }

  getBackground(id) {
    const src = this.atlas?.backgrounds?.[id];
    return src ? this.getImage(src) : null;
  }

  getLayer(id) {
    const src = this.atlas?.layers?.[id];
    return src ? this.getImage(src) : null;
  }

  getTileset(id) {
    const src = this.atlas?.tilesets?.[id];
    return src ? this.getImage(src) : null;
  }

  getVfx(id) {
    return this.atlas?.vfx?.[id] || null;
  }

  getPropAtlas(id) {
    return this.atlas?.props?.[id] || null;
  }

  getPortrait(charId, expr = "neutral") {
    return this.atlas?.portraits?.[`${charId}_${expr}`] || this.atlas?.portraits?.[`${charId}_neutral`] || "";
  }

  drawSpriteFrame(ctx, spriteId, frameIdx, x, y, facing = 1, scale = 1, alpha = 1) {
    const info = this.getSprite(spriteId);
    if (!info) return false;
    const img = this.getImage(info.src);
    if (!img) {
      // Safe fallback silhouette so missing/loading sprites never vanish
      ctx.save();
      ctx.globalAlpha = 0.7 * alpha;
      ctx.fillStyle = "#3de8ff";
      ctx.fillRect(x - 20 * scale, y - 90 * scale, 40 * scale, 90 * scale);
      ctx.restore();
      return false;
    }
    const idx = ((frameIdx % info.frames) + info.frames) % info.frames;
    const sx = idx * info.frameWidth;
    const dw = info.frameWidth * scale;
    const dh = info.frameHeight * scale;

    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (facing < 0) ctx.scale(-1, 1);
    const drawY = info.anchorBottom ? -dh + 8 * scale : -dh * 0.5;
    ctx.drawImage(img, sx, 0, info.frameWidth, info.frameHeight, -dw * 0.5, drawY, dw, dh);
    ctx.restore();
    return true;
  }

  drawVfxFrame(ctx, vfxId, frameIdx, x, y, scale = 1, angle = 0, alpha = 1) {
    const info = this.getVfx(vfxId);
    if (!info) return false;
    const img = this.getImage(info.src);
    if (!img) return false;
    const idx = ((frameIdx % info.frames) + info.frames) % info.frames;
    const sx = idx * info.frameWidth;
    const dw = info.frameWidth * scale;
    const dh = info.frameHeight * scale;

    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.drawImage(img, sx, 0, info.frameWidth, info.frameHeight, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
    return true;
  }

  drawAtlasRect(ctx, atlasObj, rectIdx, x, y, targetW, targetH, flipX = false, alpha = 1) {
    if (!atlasObj || !atlasObj.rects?.[rectIdx]) return false;
    const img = this.getImage(atlasObj.src);
    if (!img) return false;
    const r = atlasObj.rects[rectIdx];
    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, r.x, r.y, r.w, r.h, -targetW * 0.5, -targetH, targetW, targetH);
    ctx.restore();
    return true;
  }
}
