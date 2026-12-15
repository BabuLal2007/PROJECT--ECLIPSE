export class AssetCleanupUI {
  constructor(uiManager) {
    this.ui = uiManager;
    this.report = null;
    this.filter = "detected"; // detected | all | manual_review | cleaned_staged | deployed_clean | clean
    this.selectedPaths = new Set();
    this.activePath = null;
    this.busy = false;
    this.statusMsg = "";
  }

  async open(lang = "en") {
    this.lang = lang;
    this.busy = false;
    this.statusMsg = "Loading cached watermark index or scanning...";
    this._render();
    try {
      const res = await fetch("/api/cleanup/index", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.report = await res.json();
      if (!this.activePath && this.report?.items?.length) {
        const firstDet = this.report.items.find((i) => i.geminiDetected);
        this.activePath = (firstDet || this.report.items[0]).relPath;
      }
      this.statusMsg = `Loaded ${this.report.totalScanned} scanned assets (${this.report.detectedCount} Gemini branding detected).`;
    } catch (e) {
      this.statusMsg = `Cleanup service unavailable (${e.message}). Start server via scripts/serve.ps1.`;
    }
    this._render();
  }

  _filteredItems() {
    const items = this.report?.items || [];
    switch (this.filter) {
      case "detected": return items.filter((i) => i.geminiDetected);
      case "manual_review": return items.filter((i) => i.manualReviewRequired || i.qaStatus === "MANUAL_REVIEW_REQUIRED");
      case "cleaned_staged": return items.filter((i) => i.hasCleanedStaged);
      case "deployed_clean": return items.filter((i) => i.status === "deployed_clean");
      case "clean": return items.filter((i) => !i.geminiDetected);
      default: return items;
    }
  }

  _escape(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  async _runScan() {
    this.busy = true;
    this.statusMsg = "Scanning all image directories for Gemini 4-point star watermarks...";
    this._render();
    try {
      const res = await fetch("/api/cleanup/scan", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.report = await res.json();
      if (!this.activePath || !this.report.items.some((i) => i.relPath === this.activePath)) {
        const firstDet = this.report.items.find((i) => i.geminiDetected);
        this.activePath = firstDet ? firstDet.relPath : (this.report.items[0]?.relPath || null);
      }
      this.statusMsg = `Scan complete: ${this.report.totalScanned} scanned · ${this.report.detectedCount} detected · ${this.report.manualReviewCount} manual review.`;
    } catch (e) {
      this.statusMsg = `Scan failed: ${e.message}`;
    }
    this.busy = false;
    this._render();
  }

  async _runBatchAction(endpoint, verb) {
    const targets = Array.from(this.selectedPaths);
    if (targets.length === 0 && this.activePath) targets.push(this.activePath);
    if (targets.length === 0) {
      this.statusMsg = `Select at least one image first to ${verb}.`;
      this._render();
      return;
    }
    this.busy = true;
    this.statusMsg = `${verb} (${targets.length} image${targets.length > 1 ? "s" : ""})...`;
    this._render();
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths: targets })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      // Reload fresh index so counts & statuses reflect disk truth
      const idxRes = await fetch("/api/cleanup/index", { cache: "no-store" });
      if (idxRes.ok) this.report = await idxRes.json();
      const errNote = data.errors?.length ? ` (${data.errors.length} note(s): ${data.errors[0]})` : "";
      this.statusMsg = `${data.message || "Completed"}${errNote}`;
    } catch (e) {
      this.statusMsg = `${verb} failed: ${e.message}`;
    }
    this.busy = false;
    this._render();
  }

  _render() {
    const rep = this.report;
    const filtered = this._filteredItems();
    const activeItem = (rep?.items || []).find((i) => i.relPath === this.activePath) || filtered[0] || null;
    if (activeItem) this.activePath = activeItem.relPath;
    const ts = Date.now();

    const rowsHtml = filtered.slice(0, 220).map((it) => {
      const checked = this.selectedPaths.has(it.relPath) ? "checked" : "";
      const isActive = activeItem && it.relPath === activeItem.relPath ? "active" : "";
      const badgeCls = it.status === "deployed_clean"
        ? "badge-ok"
        : it.status === "cleaned_staged"
          ? "badge-cyan"
          : it.manualReviewRequired
            ? "badge-amber"
            : it.geminiDetected
              ? "badge-red"
              : "badge-dim";
      const badgeText = it.status === "deployed_clean"
        ? "SAVED CLEAN"
        : it.status === "cleaned_staged"
          ? "CLEANED STAGED"
          : it.manualReviewRequired
            ? "MANUAL REVIEW"
            : it.geminiDetected
              ? "GEMINI DETECTED"
              : "CLEAN";
      return `
        <div class="cleanup-row ${isActive}" data-path="${this._escape(it.relPath)}">
          <input type="checkbox" class="cleanup-chk" data-chk="${this._escape(it.relPath)}" ${checked} />
          <div class="cleanup-row-main">
            <div class="cleanup-row-title">${this._escape(it.fileName)}</div>
            <div class="mono-dim" style="font-size:10px">${this._escape(it.relPath)} · ${it.width}×${it.height}</div>
          </div>
          <span class="cleanup-badge ${badgeCls}">${badgeText}</span>
        </div>`;
    }).join("") || `<div class="mono-dim" style="padding:16px">No assets match current filter.</div>`;

    let previewHtml = `<div class="mono-dim" style="padding:20px">Select an asset from the list to inspect Before / After preview.</div>`;
    if (activeItem) {
      const encPath = encodeURIComponent(activeItem.relPath);
      const origUrl = `/api/cleanup/image?path=${encPath}&variant=orig&t=${ts}`;
      const cleanUrl = activeItem.hasCleanedStaged || activeItem.status === "deployed_clean"
        ? `/api/cleanup/image?path=${encPath}&variant=clean&t=${ts}`
        : null;
      const cropUrlOrig = `/api/cleanup/crop?path=${encPath}&variant=orig&t=${ts}`;
      const cropUrlClean = cleanUrl ? `/api/cleanup/crop?path=${encPath}&variant=clean&t=${ts}` : null;

      previewHtml = `
        <div class="cleanup-meta-card">
          <div class="row-between">
            <span class="cyan" style="font-weight:700">${this._escape(activeItem.relPath)}</span>
            <span class="mono-bright">${activeItem.width}×${activeItem.height} ${activeItem.format} ${activeItem.hasAlpha ? "RGBA" : "RGB"}</span>
          </div>
          <div class="mono-dim" style="margin-top:4px">
            Watermark: ${activeItem.geminiDetected ? `DETECTED box=(${activeItem.boxX},${activeItem.boxY} ${activeItem.boxW}×${activeItem.boxH}) conf=${activeItem.confidence}` : "None detected"}
            ${activeItem.lastProcessedMs > 0 ? ` · QA: ${activeItem.qaStatus} · Star Suppression ${(activeItem.starSuppressionRatio * 100).toFixed(0)}% · Seam Δ ${activeItem.borderSeamDelta}` : ""}
          </div>
          ${activeItem.manualReviewRequired ? `<div class="cleanup-warn">⚠ MANUAL REVIEW: ${this._escape(activeItem.reviewReason || "Watermark overlaps artwork edge — inspect zoomed After crop before saving.")}</div>` : ""}
        </div>
        <div class="cleanup-compare-grid">
          <div class="cleanup-pane">
            <div class="mono-dim">BEFORE (ORIGINAL PRESERVED)</div>
            <img src="${origUrl}" class="cleanup-img-full" alt="Before" />
            <div class="mono-dim" style="margin-top:6px">CORNER ZOOM (ORIG)</div>
            <img src="${cropUrlOrig}" class="cleanup-img-crop" alt="Corner Before" />
          </div>
          <div class="cleanup-pane">
            <div class="mono-dim">AFTER (CONTEXT-AWARE INPAINT)</div>
            ${cleanUrl
              ? `<img src="${cleanUrl}" class="cleanup-img-full" alt="After" />
                 <div class="mono-dim" style="margin-top:6px">CORNER ZOOM (CLEANED)</div>
                 <img src="${cropUrlClean}" class="cleanup-img-crop" alt="Corner After" />`
              : `<div class="cleanup-empty-after">Click <b>Remove Gemini Branding</b> to generate a context-aware cleaned preview without modifying the original file.</div>`}
          </div>
        </div>`;
    }

    this.ui.openModal(`
      <div class="modal-title-row">
        <div>
          <span class="cyan">ASSET CLEANUP STUDIO // GEMINI WATERMARK DETECTION &amp; INPAINTING</span>
          <div class="mono-dim" style="font-size:11px;margin-top:3px">${this._escape(this.statusMsg)}</div>
        </div>
        <button id="m-close" class="tac-btn">CLOSE</button>
      </div>

      <div class="cleanup-toolbar">
        <button id="cu-scan" class="tac-btn primary" ${this.busy ? "disabled" : ""}>SCAN IMAGES</button>
        <button id="cu-filter-det" class="tac-btn ${this.filter === "detected" ? "primary" : ""}">GEMINI DETECTED (${rep?.detectedCount ?? 0})</button>
        <button id="cu-filter-rev" class="tac-btn ${this.filter === "manual_review" ? "primary" : ""}">MANUAL REVIEW (${rep?.manualReviewCount ?? 0})</button>
        <button id="cu-filter-stg" class="tac-btn ${this.filter === "cleaned_staged" ? "primary" : ""}">STAGED (${rep?.stagedCleanedCount ?? 0})</button>
        <button id="cu-filter-all" class="tac-btn ${this.filter === "all" ? "primary" : ""}">ALL (${rep?.totalScanned ?? 0})</button>
      </div>

      <div class="cleanup-toolbar" style="margin-top:8px">
        <button id="cu-sel-safe" class="tac-btn sm">SELECT AUTO-CLEANABLE</button>
        <button id="cu-sel-all" class="tac-btn sm">SELECT VISIBLE</button>
        <button id="cu-sel-none" class="tac-btn sm">CLEAR (${this.selectedPaths.size})</button>
        <span style="flex:1"></span>
        <button id="cu-remove" class="tac-btn primary" ${this.busy ? "disabled" : ""}>REMOVE GEMINI BRANDING</button>
        <button id="cu-save" class="tac-btn" ${this.busy ? "disabled" : ""}>SAVE CLEANED IMAGE</button>
        <button id="cu-restore" class="tac-btn" ${this.busy ? "disabled" : ""}>RESTORE ORIGINAL</button>
      </div>

      <div class="cleanup-workspace">
        <div class="cleanup-list">${rowsHtml}</div>
        <div class="cleanup-preview">${previewHtml}</div>
      </div>
    `, (root) => {
      root.querySelector("#cu-scan").onclick = () => this._runScan();
      root.querySelector("#cu-filter-det").onclick = () => { this.filter = "detected"; this._render(); };
      root.querySelector("#cu-filter-rev").onclick = () => { this.filter = "manual_review"; this._render(); };
      root.querySelector("#cu-filter-stg").onclick = () => { this.filter = "cleaned_staged"; this._render(); };
      root.querySelector("#cu-filter-all").onclick = () => { this.filter = "all"; this._render(); };

      root.querySelector("#cu-sel-safe").onclick = () => {
        for (const it of filtered) {
          if (it.geminiDetected && !it.manualReviewRequired) this.selectedPaths.add(it.relPath);
        }
        this._render();
      };
      root.querySelector("#cu-sel-all").onclick = () => {
        for (const it of filtered) this.selectedPaths.add(it.relPath);
        this._render();
      };
      root.querySelector("#cu-sel-none").onclick = () => {
        this.selectedPaths.clear();
        this._render();
      };

      root.querySelector("#cu-remove").onclick = () => this._runBatchAction("/api/cleanup/remove", "Remove Gemini Branding");
      root.querySelector("#cu-save").onclick = () => this._runBatchAction("/api/cleanup/save", "Save Cleaned Image");
      root.querySelector("#cu-restore").onclick = () => this._runBatchAction("/api/cleanup/restore", "Restore Original");

      root.querySelectorAll(".cleanup-chk").forEach((chk) => {
        chk.onclick = (e) => {
          e.stopPropagation();
          const p = chk.dataset.chk;
          if (chk.checked) this.selectedPaths.add(p); else this.selectedPaths.delete(p);
          const clr = root.querySelector("#cu-sel-none");
          if (clr) clr.textContent = `CLEAR (${this.selectedPaths.size})`;
        };
      });

      root.querySelectorAll(".cleanup-row").forEach((row) => {
        row.onclick = (e) => {
          if (e.target.tagName === "INPUT") return;
          this.activePath = row.dataset.path;
          this._render();
        };
      });
    });
  }
}
