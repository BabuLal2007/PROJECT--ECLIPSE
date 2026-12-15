using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Web.Script.Serialization;

namespace EclipseTools {
    public class ScanItem {
        public string relPath;
        public string directoryGroup;
        public string fileName;
        public int width;
        public int height;
        public string format;
        public bool hasAlpha;
        public bool geminiDetected;
        public double confidence;
        public int boxX;
        public int boxY;
        public int boxW;
        public int boxH;
        public bool overlapsArtwork;
        public bool manualReviewRequired;
        public string reviewReason;
        public string status; // clean | detected | manual_review | cleaned_staged | deployed_clean | archive_cleaned
        public bool hasCleanedStaged;
        public bool hasOriginalBackup;
        public string cleanedRelPath;
        public string backupRelPath;
        public double starSuppressionRatio;
        public double borderSeamDelta;
        public string qaStatus;
        public bool dimensionsPreserved;
        public long lastProcessedMs;
    }

    public class ScanReport {
        public string generatedAt;
        public int totalScanned;
        public int detectedCount;
        public int autoCleanableCount;
        public int manualReviewCount;
        public int stagedCleanedCount;
        public int deployedCleanCount;
        public List<ScanItem> items;
    }

    public class ActionResult {
        public bool ok;
        public string message;
        public List<ScanItem> updated;
        public List<string> errors;
    }

    public static class GeminiCleanupEngine {
        private static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024 };

        private static string NormRel(string p) {
            return (p ?? "").Replace('\\', '/').TrimStart('/');
        }

        private static bool IsSafeRelPath(string rel) {
            if (string.IsNullOrWhiteSpace(rel)) return false;
            rel = NormRel(rel);
            if (rel.Contains("..") || Path.IsPathRooted(rel)) return false;
            return true;
        }

        private static string CleanedRelFor(string rel) {
            return "PROJECT_ECLIPSE_ASSETS/cleaned/" + NormRel(rel);
        }

        private static string BackupRelFor(string rel) {
            return "PROJECT_ECLIPSE_ASSETS/originals_backup/" + NormRel(rel);
        }

        private static string IndexFilePath(string rootDir) {
            return Path.Combine(rootDir, "PROJECT_ECLIPSE_ASSETS", "cleaned", "scan_index.json");
        }

        public static string ScanAllJson(string rootDir) {
            return Json.Serialize(ScanAll(rootDir));
        }

        public static string GetIndexJson(string rootDir) {
            string idxPath = IndexFilePath(rootDir);
            if (File.Exists(idxPath)) {
                return File.ReadAllText(idxPath, Encoding.UTF8);
            }
            return ScanAllJson(rootDir);
        }

        public static ScanReport ScanAll(string rootDir) {
            string rootFull = Path.GetFullPath(rootDir);
            var existingMap = new Dictionary<string, ScanItem>(StringComparer.OrdinalIgnoreCase);
            string idxPath = IndexFilePath(rootFull);
            if (File.Exists(idxPath)) {
                try {
                    var oldRep = Json.Deserialize<ScanReport>(File.ReadAllText(idxPath, Encoding.UTF8));
                    if (oldRep != null && oldRep.items != null) {
                        foreach (var it in oldRep.items) existingMap[NormRel(it.relPath)] = it;
                    }
                } catch { }
            }

            var targetDirs = new[] {
                new { Group = "scifi_raw", Dir = Path.Combine(rootFull, "scifi") },
                new { Group = "game_assets", Dir = Path.Combine(rootFull, "assets") },
                new { Group = "eclipse_inbox", Dir = Path.Combine(rootFull, "PROJECT_ECLIPSE_ASSETS") }
            };

            var files = new List<Tuple<string, string>>();
            foreach (var td in targetDirs) {
                if (!Directory.Exists(td.Dir)) continue;
                foreach (var f in Directory.GetFiles(td.Dir, "*.*", SearchOption.AllDirectories)) {
                    string rel = NormRel(f.Substring(rootFull.Length).TrimStart('\\', '/'));
                    // Exclude working backup/cleaned/contact_sheets/temp dirs
                    if (rel.StartsWith("PROJECT_ECLIPSE_ASSETS/cleaned/", StringComparison.OrdinalIgnoreCase) ||
                        rel.StartsWith("PROJECT_ECLIPSE_ASSETS/originals_backup/", StringComparison.OrdinalIgnoreCase) ||
                        rel.StartsWith("PROJECT_ECLIPSE_ASSETS/contact_sheets/", StringComparison.OrdinalIgnoreCase) ||
                        rel.StartsWith("assets/audio/", StringComparison.OrdinalIgnoreCase)) {
                        continue;
                    }
                    string ext = Path.GetExtension(f).ToLowerInvariant();
                    if (ext == ".png" || ext == ".jpg" || ext == ".jpeg") {
                        files.Add(Tuple.Create(td.Group, rel));
                    }
                }
            }

            var items = new List<ScanItem>(files.Count);
            int detected = 0, autoClean = 0, manualRev = 0, staged = 0, deployed = 0;

            foreach (var pair in files) {
                string group = pair.Item1;
                string rel = pair.Item2;
                string fullPath = Path.Combine(rootFull, rel.Replace('/', Path.DirectorySeparatorChar));
                string cleanedRel = CleanedRelFor(rel);
                string cleanedFull = Path.Combine(rootFull, cleanedRel.Replace('/', Path.DirectorySeparatorChar));
                string backupRel = BackupRelFor(rel);
                string backupFull = Path.Combine(rootFull, backupRel.Replace('/', Path.DirectorySeparatorChar));

                bool hasBackup = File.Exists(backupFull);
                bool hasCleaned = File.Exists(cleanedFull);
                // If original backup exists, scan the true original to remember detection even after deploying cleaned asset!
                string inspectPath = hasBackup ? backupFull : fullPath;

                ScanItem item = InspectSingleImage(inspectPath, group, rel, hasCleaned, hasBackup, cleanedRel, backupRel);
                if (existingMap.ContainsKey(rel)) {
                    var prev = existingMap[rel];
                    if (hasCleaned && prev.lastProcessedMs > 0) {
                        item.starSuppressionRatio = prev.starSuppressionRatio;
                        item.borderSeamDelta = prev.borderSeamDelta;
                        item.qaStatus = prev.qaStatus;
                        item.dimensionsPreserved = prev.dimensionsPreserved;
                        item.lastProcessedMs = prev.lastProcessedMs;
                    }
                }

                if (hasBackup && !FileEqualsClean(fullPath, backupFull)) {
                    item.status = "deployed_clean";
                    deployed++;
                } else if (hasCleaned && item.geminiDetected) {
                    item.status = "cleaned_staged";
                    staged++;
                } else if (item.geminiDetected && item.manualReviewRequired) {
                    item.status = "manual_review";
                } else if (item.geminiDetected) {
                    item.status = "detected";
                } else {
                    item.status = "clean";
                }

                if (item.geminiDetected) {
                    detected++;
                    if (item.manualReviewRequired) manualRev++;
                    else autoClean++;
                }
                items.Add(item);
            }

            // Sort detected items first, then manual review, then clean
            items.Sort((a, b) => {
                int ra = a.geminiDetected ? (a.manualReviewRequired ? 1 : 0) : 2;
                int rb = b.geminiDetected ? (b.manualReviewRequired ? 1 : 0) : 2;
                int cmp = ra.CompareTo(rb);
                if (cmp != 0) return cmp;
                return string.Compare(a.relPath, b.relPath, StringComparison.OrdinalIgnoreCase);
            });

            var report = new ScanReport {
                generatedAt = DateTime.UtcNow.ToString("o"),
                totalScanned = items.Count,
                detectedCount = detected,
                autoCleanableCount = autoClean,
                manualReviewCount = manualRev,
                stagedCleanedCount = staged,
                deployedCleanCount = deployed,
                items = items
            };

            Directory.CreateDirectory(Path.GetDirectoryName(idxPath));
            File.WriteAllText(idxPath, Json.Serialize(report), Encoding.UTF8);
            WriteMarkdownReport(rootFull, report);
            return report;
        }

        private static bool FileEqualsClean(string a, string b) {
            var fa = new FileInfo(a);
            var fb = new FileInfo(b);
            return fa.Length == fb.Length;
        }

        private static double Lum(byte r, byte g, byte b, byte a) {
            // Supports both opaque RGB watermarks and semi-transparent white watermarks over alpha=0 matte
            double aNorm = a / 255.0;
            double lum = 0.299 * r + 0.587 * g + 0.114 * b;
            return lum * aNorm + aNorm * 45.0;
        }

        private static ScanItem InspectSingleImage(string filePath, string group, string rel, bool hasCleaned, bool hasBackup, string cleanedRel, string backupRel) {
            var item = new ScanItem {
                relPath = rel,
                directoryGroup = group,
                fileName = Path.GetFileName(rel),
                format = Path.GetExtension(rel).TrimStart('.').ToUpperInvariant(),
                hasCleanedStaged = hasCleaned,
                hasOriginalBackup = hasBackup,
                cleanedRelPath = cleanedRel,
                backupRelPath = backupRel,
                qaStatus = "N/A",
                dimensionsPreserved = true
            };

            try {
                using (var rawBmp = new Bitmap(filePath))
                using (var bmp = new Bitmap(rawBmp.Width, rawBmp.Height, PixelFormat.Format32bppArgb)) {
                    using (var g = Graphics.FromImage(bmp)) {
                        g.DrawImage(rawBmp, 0, 0, rawBmp.Width, rawBmp.Height);
                    }
                    int W = bmp.Width;
                    int H = bmp.Height;
                    item.width = W;
                    item.height = H;
                    item.hasAlpha = Image.IsAlphaPixelFormat(rawBmp.PixelFormat);

                    if (W < 200 || H < 140) return item;
                    // Extracted horizontal animation strips (W/H >= 2.8) are sliced sprite frames, not raw cornered canvases
                    if (rel.IndexOf("/sprites/", StringComparison.OrdinalIgnoreCase) >= 0 && W >= H * 2.8) return item;

                    // Lock bits once for fast pixel scan in strict bottom-right watermark corner
                    var rect = new Rectangle(0, 0, W, H);
                    var bd = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
                    byte[] pixels = new byte[W * H * 4];
                    Marshal.Copy(bd.Scan0, pixels, 0, pixels.Length);
                    bmp.UnlockBits(bd);

                    // True Gemini watermark corner consistently appears in bottom-right margin (~0.94-0.97 W, ~0.89-0.94 H)
                    int roiX0 = Math.Max(16, (int)(W * 0.90));
                    int roiY0 = Math.Max(16, (int)(H * 0.86));
                    int roiX1 = W - 16;
                    int roiY1 = H - 16;

                    double bestNcc = 0;
                    double bestContrast = 0;
                    int bestCx = 0, bestCy = 0, bestR = 0;

                    Func<int, int, double> L = (px, py) => {
                        if (px < 0) px = 0; else if (px >= W) px = W - 1;
                        if (py < 0) py = 0; else if (py >= H) py = H - 1;
                        int idx = (py * W + px) * 4;
                        return Lum(pixels[idx + 2], pixels[idx + 1], pixels[idx], pixels[idx + 3]);
                    };

                    // Precompute 2D astroid (|dx/r|^0.56 + |dy/r|^0.56 <= 1) templates for expected Gemini corner scales
                    int rExp = Math.Max(10, Math.Min(26, (int)Math.Round(Math.Min(W, H) * 0.017)));
                    int[] radii = new[] { Math.Max(9, rExp - 4), rExp, Math.Min(26, rExp + 4) };
                    var tmplCache = new Dictionary<int, Tuple<int, double[], double, double, int[]>>();
                    foreach (int r in radii) {
                        if (tmplCache.ContainsKey(r)) continue;
                        int radPad = r + 5;
                        int sz = 2 * radPad + 1;
                        double[] t = new double[sz * sz];
                        int[] inFlags = new int[sz * sz];
                        double sumT = 0;
                        for (int dy = -radPad; dy <= radPad; dy++) {
                            for (int dx = -radPad; dx <= radPad; dx++) {
                                double dist = Math.Pow(Math.Abs(dx) / (double)r, 0.56) + Math.Pow(Math.Abs(dy) / (double)r, 0.56);
                                double v = dist <= 1.0 ? 1.0 : 0.0;
                                int ti = (dy + radPad) * sz + (dx + radPad);
                                t[ti] = v;
                                inFlags[ti] = dist <= 0.92 ? 1 : (dist >= 1.12 ? -1 : 0);
                                sumT += v;
                            }
                        }
                        double meanT = sumT / t.Length;
                        double normSq = 0;
                        for (int i = 0; i < t.Length; i++) normSq += (t[i] - meanT) * (t[i] - meanT);
                        tmplCache[r] = Tuple.Create(radPad, t, meanT, Math.Sqrt(normSq), inFlags);
                    }

                    // Coarse scan step=3 inside ROI, evaluating astroid NCC at local bright neutral peaks
                    for (int y = roiY0; y <= roiY1; y += 3) {
                        for (int x = roiX0; x <= roiX1; x += 3) {
                            int gi = (y * W + x) * 4;
                            byte a = pixels[gi + 3];
                            if (a < 22) continue;
                            byte b = pixels[gi], gch = pixels[gi + 1], rch = pixels[gi + 2];
                            if (Math.Abs(rch - b) > 36 || Math.Abs(gch - b) > 28) continue;

                            double cLum = Lum(rch, gch, b, a);
                            if (cLum < 55) continue;

                            foreach (var kv in tmplCache) {
                                int r = kv.Key;
                                int pad = kv.Value.Item1;
                                if (x - pad < 0 || x + pad >= W || y - pad < 0 || y + pad >= H) continue;

                                double[] t = kv.Value.Item2;
                                double meanT = kv.Value.Item3;
                                double normT = kv.Value.Item4;
                                int[] inFlags = kv.Value.Item5;
                                int sz = 2 * pad + 1;

                                // Subsample stride=2 on large radii during coarse search
                                int st = r >= 16 ? 2 : 1;
                                double sumI = 0, sumI2 = 0, sumIT = 0;
                                double inSum = 0, outSum = 0;
                                int cnt = 0, inCnt = 0, outCnt = 0;

                                for (int dy = -pad; dy <= pad; dy += st) {
                                    for (int dx = -pad; dx <= pad; dx += st) {
                                        double lv = L(x + dx, y + dy);
                                        int ti = (dy + pad) * sz + (dx + pad);
                                        double tv = t[ti];
                                        sumI += lv;
                                        sumI2 += lv * lv;
                                        sumIT += lv * tv;
                                        cnt++;
                                        if (inFlags[ti] > 0) { inSum += lv; inCnt++; }
                                        else if (inFlags[ti] < 0) { outSum += lv; outCnt++; }
                                    }
                                }
                                double contrast = (inCnt > 0 && outCnt > 0) ? (inSum / inCnt - outSum / outCnt) : 0;
                                if (contrast < 16.0) continue;

                                double meanI = sumI / cnt;
                                double varI = Math.Max(1e-6, sumI2 - sumI * meanI);
                                // Scale normT for stride
                                double ncc = (sumIT - sumI * meanT) / (Math.Sqrt(varI) * (normT / st));
                                if (ncc > bestNcc) {
                                    bestNcc = ncc;
                                    bestContrast = contrast;
                                    bestCx = x;
                                    bestCy = y;
                                    bestR = r;
                                }
                            }
                        }
                    }

                    // Precision 1px refinement around best coarse match
                    if (bestNcc >= 0.52) {
                        var kv = tmplCache[bestR];
                        int pad = kv.Item1;
                        double[] t = kv.Item2;
                        double meanT = kv.Item3;
                        double normT = kv.Item4;
                        int[] inFlags = kv.Item5;
                        int sz = 2 * pad + 1;
                        double fineBest = 0;
                        int fCx = bestCx, fCy = bestCy;
                        double fCon = bestContrast;
                        for (int yy = Math.Max(pad, bestCy - 4); yy <= Math.Min(H - 1 - pad, bestCy + 4); yy++) {
                            for (int xx = Math.Max(pad, bestCx - 4); xx <= Math.Min(W - 1 - pad, bestCx + 4); xx++) {
                                double sumI = 0, sumI2 = 0, sumIT = 0, inSum = 0, outSum = 0;
                                int inCnt = 0, outCnt = 0;
                                for (int dy = -pad; dy <= pad; dy++) {
                                    for (int dx = -pad; dx <= pad; dx++) {
                                        double lv = L(xx + dx, yy + dy);
                                        int ti = (dy + pad) * sz + (dx + pad);
                                        sumI += lv;
                                        sumI2 += lv * lv;
                                        sumIT += lv * t[ti];
                                        if (inFlags[ti] > 0) { inSum += lv; inCnt++; }
                                        else if (inFlags[ti] < 0) { outSum += lv; outCnt++; }
                                    }
                                }
                                double con = (inCnt > 0 && outCnt > 0) ? (inSum / inCnt - outSum / outCnt) : 0;
                                double varI = Math.Max(1e-6, sumI2 - (sumI * sumI) / t.Length);
                                double ncc = (sumIT - sumI * meanT) / (Math.Sqrt(varI) * normT);
                                if (ncc > fineBest) { fineBest = ncc; fCx = xx; fCy = yy; fCon = con; }
                            }
                        }
                        bestNcc = fineBest;
                        bestCx = fCx;
                        bestCy = fCy;
                        bestContrast = fCon;
                    }

                    // Require genuine astroid correlation AND positive 4-way peak over background diagonals
                    if (bestNcc >= 0.62 && bestContrast >= 13.0) {
                        int pad = bestR + 4;
                        int bx = Math.Max(0, bestCx - pad);
                        int by = Math.Max(0, bestCy - pad);
                        int bx1 = Math.Min(W - 1, bestCx + pad);
                        int by1 = Math.Min(H - 1, bestCy + pad);
                        int bw = bx1 - bx + 1;
                        int bh = by1 - by + 1;

                        item.geminiDetected = true;
                        item.confidence = Math.Round(Math.Min(0.999, bestNcc), 3);
                        item.boxX = bx;
                        item.boxY = by;
                        item.boxW = bw;
                        item.boxH = bh;

                        // Check artwork overlap around boundary ring
                        string reason;
                        bool overlap = DetectArtworkOverlap(pixels, W, H, bx, by, bw, bh, out reason);
                        item.overlapsArtwork = overlap;
                        item.manualReviewRequired = overlap;
                        item.reviewReason = reason;
                    }
                }
            } catch (Exception ex) {
                item.manualReviewRequired = true;
                item.reviewReason = "Inspect error: " + ex.Message;
            }
            return item;
        }

        private static bool DetectArtworkOverlap(byte[] pixels, int W, int H, int bx, int by, int bw, int bh, out string reason) {
            // Inspect an annulus outside the star box (3px to 11px out) for sharp high-contrast artwork edges or UI sprite boundaries
            int x0 = Math.Max(1, bx - 8);
            int y0 = Math.Max(1, by - 8);
            int x1 = Math.Min(W - 2, bx + bw + 8);
            int y1 = Math.Min(H - 2, by + bh + 8);

            double gradSum = 0;
            int count = 0;
            int alphaEdges = 0;

            for (int y = y0; y <= y1; y++) {
                for (int x = x0; x <= x1; x++) {
                    bool insideBox = (x >= bx + 2 && x <= bx + bw - 3 && y >= by + 2 && y <= by + bh - 3);
                    if (insideBox) continue;

                    int iC = (y * W + x) * 4;
                    int iR = (y * W + (x + 1)) * 4;
                    int iD = ((y + 1) * W + x) * 4;

                    double lC = Lum(pixels[iC + 2], pixels[iC + 1], pixels[iC], pixels[iC + 3]);
                    double lR = Lum(pixels[iR + 2], pixels[iR + 1], pixels[iR], pixels[iR + 3]);
                    double lD = Lum(pixels[iD + 2], pixels[iD + 1], pixels[iD], pixels[iD + 3]);
                    double g = Math.Abs(lC - lR) + Math.Abs(lC - lD);
                    gradSum += g;
                    count++;

                    if (Math.Abs(pixels[iC + 3] - pixels[iR + 3]) > 80 || Math.Abs(pixels[iC + 3] - pixels[iD + 3]) > 80) {
                        alphaEdges++;
                    }
                }
            }

            double avgGrad = count > 0 ? gradSum / count : 0;
            if (alphaEdges > 18) {
                reason = "Watermark borders non-uniform alpha silhouette (" + alphaEdges + " alpha edges) — manual review advised.";
                return true;
            }
            if (avgGrad > 21.0) {
                reason = "High-frequency detail adjacent to watermark (grad=" + Math.Round(avgGrad, 1) + ") — verify preservation.";
                return true;
            }
            reason = "";
            return false;
        }

        public static string RemoveBrandingJson(string rootDir, string[] relPaths) {
            var res = new ActionResult { ok = true, message = "", updated = new List<ScanItem>(), errors = new List<string>() };
            string rootFull = Path.GetFullPath(rootDir);
            var report = ScanAll(rootFull);
            var byPath = new Dictionary<string, ScanItem>(StringComparer.OrdinalIgnoreCase);
            foreach (var it in report.items) byPath[NormRel(it.relPath)] = it;

            int cleanedCount = 0;
            foreach (var raw in relPaths ?? new string[0]) {
                string rel = NormRel(raw);
                if (!IsSafeRelPath(rel) || !byPath.ContainsKey(rel)) {
                    res.errors.Add("Unknown or invalid path: " + rel);
                    continue;
                }
                var item = byPath[rel];
                if (!item.geminiDetected || item.boxW <= 0 || item.boxH <= 0) {
                    res.errors.Add("No Gemini watermark box detected on: " + rel);
                    continue;
                }

                string srcPath = Path.Combine(rootFull, (item.hasOriginalBackup ? item.backupRelPath : item.relPath).Replace('/', Path.DirectorySeparatorChar));
                string outRel = CleanedRelFor(rel);
                string outPath = Path.Combine(rootFull, outRel.Replace('/', Path.DirectorySeparatorChar));
                Directory.CreateDirectory(Path.GetDirectoryName(outPath));

                try {
                    double supRatio, seamDelta;
                    bool dimOk;
                    InpaintStarRegion(srcPath, outPath, item.boxX, item.boxY, item.boxW, item.boxH, out supRatio, out seamDelta, out dimOk);
                    item.hasCleanedStaged = true;
                    item.cleanedRelPath = outRel;
                    item.starSuppressionRatio = Math.Round(supRatio, 3);
                    item.borderSeamDelta = Math.Round(seamDelta, 2);
                    item.dimensionsPreserved = dimOk;
                    item.lastProcessedMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                    item.qaStatus = (!dimOk || supRatio < 0.55 || seamDelta > 26.0 || item.overlapsArtwork) ? "MANUAL_REVIEW_REQUIRED" : "PASS";
                    if (item.qaStatus == "MANUAL_REVIEW_REQUIRED" && string.IsNullOrEmpty(item.reviewReason)) {
                        item.reviewReason = "Seam delta (" + item.borderSeamDelta + ") or suppression (" + item.starSuppressionRatio + ") needs visual confirmation.";
                    }
                    item.status = "cleaned_staged";
                    cleanedCount++;
                    res.updated.Add(item);
                } catch (Exception ex) {
                    res.errors.Add(rel + ": " + ex.Message);
                }
            }

            SaveUpdatedIndex(rootFull, report);
            res.ok = res.errors.Count == 0 || cleanedCount > 0;
            res.message = "Processed " + cleanedCount + " image(s) into staging (originals preserved untouched).";
            return Json.Serialize(res);
        }

        private static void InpaintStarRegion(string srcPath, string outPath, int bx, int by, int bw, int bh, out double suppressionRatio, out double borderSeamDelta, out bool dimensionsPreserved) {
            using (var rawBmp = new Bitmap(srcPath))
            using (var bmp = new Bitmap(rawBmp.Width, rawBmp.Height, PixelFormat.Format32bppArgb)) {
                using (var g = Graphics.FromImage(bmp)) g.DrawImage(rawBmp, 0, 0, rawBmp.Width, rawBmp.Height);
                int W = bmp.Width;
                int H = bmp.Height;

                var bd = bmp.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
                byte[] buf = new byte[W * H * 4];
                Marshal.Copy(bd.Scan0, buf, 0, buf.Length);

                // Region of interest with 16px context collar
                int x0 = Math.Max(0, bx - 16);
                int y0 = Math.Max(0, by - 16);
                int x1 = Math.Min(W - 1, bx + bw + 15);
                int y1 = Math.Min(H - 1, by + bh + 15);
                int rw = x1 - x0 + 1;
                int rh = y1 - y0 + 1;

                // Estimate outer collar median/mean background color & luminance
                double bgR = 0, bgG = 0, bgB = 0, bgA = 0, bgLum = 0;
                int bgCnt = 0;
                for (int y = y0; y <= y1; y++) {
                    for (int x = x0; x <= x1; x++) {
                        if (x >= bx - 1 && x <= bx + bw && y >= by - 1 && y <= by + bh) continue;
                        int idx = (y * W + x) * 4;
                        bgB += buf[idx];
                        bgG += buf[idx + 1];
                        bgR += buf[idx + 2];
                        bgA += buf[idx + 3];
                        bgLum += Lum(buf[idx + 2], buf[idx + 1], buf[idx], buf[idx + 3]);
                        bgCnt++;
                    }
                }
                if (bgCnt > 0) {
                    bgR /= bgCnt; bgG /= bgCnt; bgB /= bgCnt; bgA /= bgCnt; bgLum /= bgCnt;
                }

                // Measure original star peak energy inside [bx..bx+bw, by..by+bh]
                double origPeakExcess = 1.0;
                for (int y = by; y < by + bh && y < H; y++) {
                    for (int x = bx; x < bx + bw && x < W; x++) {
                        int idx = (y * W + x) * 4;
                        double lum = Lum(buf[idx + 2], buf[idx + 1], buf[idx], buf[idx + 3]);
                        origPeakExcess = Math.Max(origPeakExcess, lum - bgLum);
                    }
                }

                // Build tight star mask inside [bx..bx+bw, by..by+bh]: exact pixels brighter than local ring OR near star center/arms, plus 2px halo
                int cx = bx + bw / 2;
                int cy = by + bh / 2;
                double radiusMax = Math.Max(bw, bh) * 0.56;
                bool[] mask = new bool[rw * rh];
                for (int y = by; y < by + bh && y < H; y++) {
                    for (int x = bx; x < bx + bw && x < W; x++) {
                        int idx = (y * W + x) * 4;
                        double lum = Lum(buf[idx + 2], buf[idx + 1], buf[idx], buf[idx + 3]);
                        double dx = Math.Abs(x - cx);
                        double dy = Math.Abs(y - cy);
                        bool onCross = (dx <= 4 && dy <= radiusMax) || (dy <= 4 && dx <= radiusMax);
                        bool inCore = (dx * dx + dy * dy) <= (radiusMax * radiusMax * 0.42);
                        // Bright pixel compared to outer context collar OR part of star core/arms
                        if ((lum - bgLum > 12.0 && (dx + dy <= radiusMax * 1.25)) || (onCross && lum > bgLum + 6.0) || (inCore && lum > bgLum + 8.0)) {
                            mask[(y - y0) * rw + (x - x0)] = true;
                        }
                    }
                }

                // Dilate mask by 2 pixels so anti-aliased Gemini sparkle halo is completely removed
                bool[] dilated = (bool[])mask.Clone();
                for (int pass = 0; pass < 2; pass++) {
                    bool[] next = (bool[])dilated.Clone();
                    for (int ly = 1; ly < rh - 1; ly++) {
                        for (int lx = 1; lx < rw - 1; lx++) {
                            if (!dilated[ly * rw + lx]) continue;
                            for (int oy = -1; oy <= 1; oy++) {
                                for (int ox = -1; ox <= 1; ox++) {
                                    int nx = lx + ox, ny = ly + oy;
                                    // Stay strictly inside bx..bx+bw+2
                                    int gx = x0 + nx, gy = y0 + ny;
                                    if (gx >= bx - 1 && gx <= bx + bw && gy >= by - 1 && gy <= by + bh) {
                                        next[ny * rw + nx] = true;
                                    }
                                }
                            }
                        }
                    }
                    dilated = next;
                }

                // Compute boundary distance order (peel onion layers from outer boundary inward -> no blur washout!)
                int[] dist = new int[rw * rh];
                var q = new Queue<int>();
                for (int i = 0; i < rw * rh; i++) {
                    if (!dilated[i]) {
                        dist[i] = 0;
                        q.Enqueue(i);
                    } else {
                        dist[i] = 99999;
                    }
                }
                int[] dxs = { -1, 1, 0, 0, -1, 1, -1, 1 };
                int[] dys = { 0, 0, -1, 1, -1, -1, 1, 1 };
                var fillOrder = new List<int>();
                while (q.Count > 0) {
                    int cur = q.Dequeue();
                    int lx = cur % rw, ly = cur / rw;
                    for (int d = 0; d < 4; d++) {
                        int nx = lx + dxs[d], ny = ly + dys[d];
                        if (nx < 0 || nx >= rw || ny < 0 || ny >= rh) continue;
                        int ni = ny * rw + nx;
                        if (dist[ni] > dist[cur] + 1) {
                            dist[ni] = dist[cur] + 1;
                            q.Enqueue(ni);
                            if (dilated[ni]) fillOrder.Add(ni);
                        }
                    }
                }

                // Context-aware inward fill using 3x3 known neighbors + subtle directional gradient extrapolation + local texture noise
                double[] work = new double[rw * rh * 4];
                bool[] known = new bool[rw * rh];
                for (int ly = 0; ly < rh; ly++) {
                    for (int lx = 0; lx < rw; lx++) {
                        int li = ly * rw + lx;
                        known[li] = !dilated[li];
                        int gi = ((y0 + ly) * W + (x0 + lx)) * 4;
                        work[li * 4 + 0] = buf[gi + 0];
                        work[li * 4 + 1] = buf[gi + 1];
                        work[li * 4 + 2] = buf[gi + 2];
                        work[li * 4 + 3] = buf[gi + 3];
                    }
                }

                // Estimate natural texture grain stddev on the context collar
                double noiseVar = 0;
                int noiseCnt = 0;
                for (int ly = 2; ly < rh - 2; ly++) {
                    for (int lx = 2; lx < rw - 2; lx++) {
                        if (!known[ly * rw + lx] || !known[ly * rw + lx - 1]) continue;
                        int li = (ly * rw + lx) * 4;
                        int lj = (ly * rw + lx - 1) * 4;
                        double dL = work[li + 1] - work[lj + 1];
                        noiseVar += dL * dL;
                        noiseCnt++;
                    }
                }
                double grainStd = noiseCnt > 0 ? Math.Min(6.5, Math.Sqrt(noiseVar / noiseCnt) * 0.45) : 0.0;
                var rng = new Random(bx * 31 + by * 17);

                // Onion-peel inward reconstruction (prefers horizontal/vertical continuity from nearby context)
                foreach (int li in fillOrder) {
                    int lx = li % rw, ly = li / rw;
                    double wSum = 0, sB = 0, sG = 0, sR = 0, sA = 0;
                    for (int oy = -3; oy <= 3; oy++) {
                        for (int ox = -3; ox <= 3; ox++) {
                            if (ox == 0 && oy == 0) continue;
                            int nx = lx + ox, ny = ly + oy;
                            if (nx < 0 || nx >= rw || ny < 0 || ny >= rh) continue;
                            int nli = ny * rw + nx;
                            if (!known[nli]) continue;
                            double d2 = ox * ox + oy * oy;
                            double w = 1.0 / (d2 * Math.Sqrt(d2));
                            wSum += w;
                            sB += work[nli * 4 + 0] * w;
                            sG += work[nli * 4 + 1] * w;
                            sR += work[nli * 4 + 2] * w;
                            sA += work[nli * 4 + 3] * w;
                        }
                    }
                    if (wSum > 0) {
                        double gNoise = (rng.NextDouble() * 2.0 - 1.0) * grainStd;
                        work[li * 4 + 0] = Math.Max(0, Math.Min(255, sB / wSum + gNoise));
                        work[li * 4 + 1] = Math.Max(0, Math.Min(255, sG / wSum + gNoise));
                        work[li * 4 + 2] = Math.Max(0, Math.Min(255, sR / wSum + gNoise));
                        work[li * 4 + 3] = Math.Max(0, Math.Min(255, sA / wSum));
                        known[li] = true;
                    }
                }

                // 6 Harmonic relaxation sweeps inside mask for seamless lighting gradients without sharp edges
                for (int sweep = 0; sweep < 6; sweep++) {
                    foreach (int li in fillOrder) {
                        int lx = li % rw, ly = li / rw;
                        if (lx <= 0 || lx >= rw - 1 || ly <= 0 || ly >= rh - 1) continue;
                        int iU = ((ly - 1) * rw + lx) * 4;
                        int iD = ((ly + 1) * rw + lx) * 4;
                        int iL = (ly * rw + (lx - 1)) * 4;
                        int iR = (ly * rw + (lx + 1)) * 4;
                        for (int c = 0; c < 4; c++) {
                            work[li * 4 + c] = 0.25 * (work[iU + c] + work[iD + c] + work[iL + c] + work[iR + c]);
                        }
                    }
                }

                // Re-inject subtle matched grain so flat lighting patch doesn't look overly plastic compared to surround
                if (grainStd > 0.6) {
                    foreach (int li in fillOrder) {
                        double n = (rng.NextDouble() * 2.0 - 1.0) * grainStd;
                        for (int c = 0; c < 3; c++) {
                            work[li * 4 + c] = Math.Max(0, Math.Min(255, work[li * 4 + c] + n));
                        }
                    }
                }

                // Write reconstructed pixels back and measure post-clean QA metrics
                double postPeakExcess = 0.0;
                double seamSum = 0.0;
                int seamCnt = 0;
                foreach (int li in fillOrder) {
                    int lx = li % rw, ly = li / rw;
                    int gi = ((y0 + ly) * W + (x0 + lx)) * 4;
                    buf[gi + 0] = (byte)Math.Round(work[li * 4 + 0]);
                    buf[gi + 1] = (byte)Math.Round(work[li * 4 + 1]);
                    buf[gi + 2] = (byte)Math.Round(work[li * 4 + 2]);
                    buf[gi + 3] = (byte)Math.Round(work[li * 4 + 3]);

                    double lumAfter = Lum(buf[gi + 2], buf[gi + 1], buf[gi + 0], buf[gi + 3]);
                    postPeakExcess = Math.Max(postPeakExcess, Math.Abs(lumAfter - bgLum));

                    if (dist[li] == 1) {
                        // Measure seam jump against non-mask immediate neighbor
                        for (int d = 0; d < 4; d++) {
                            int nx = lx + dxs[d], ny = ly + dys[d];
                            if (nx < 0 || nx >= rw || ny < 0 || ny >= rh) continue;
                            int nli = ny * rw + nx;
                            if (!dilated[nli]) {
                                double nLum = Lum((byte)work[nli*4+2], (byte)work[nli*4+1], (byte)work[nli*4+0], (byte)work[nli*4+3]);
                                seamSum += Math.Abs(lumAfter - nLum);
                                seamCnt++;
                            }
                        }
                    }
                }

                Marshal.Copy(buf, 0, bd.Scan0, buf.Length);
                bmp.UnlockBits(bd);

                string ext = Path.GetExtension(outPath).ToLowerInvariant();
                if (ext == ".jpg" || ext == ".jpeg") {
                    // Save high quality JPEG without alpha
                    using (var rgbBmp = new Bitmap(W, H, PixelFormat.Format24bppRgb)) {
                        using (var g = Graphics.FromImage(rgbBmp)) g.DrawImage(bmp, 0, 0, W, H);
                        ImageCodecInfo jpgEnc = null;
                        foreach (var codec in ImageCodecInfo.GetImageEncoders()) {
                            if (codec.FormatID == ImageFormat.Jpeg.Guid) { jpgEnc = codec; break; }
                        }
                        if (jpgEnc != null) {
                            var ep = new EncoderParameters(1);
                            ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 95L);
                            rgbBmp.Save(outPath, jpgEnc, ep);
                        } else {
                            rgbBmp.Save(outPath, ImageFormat.Jpeg);
                        }
                    }
                } else {
                    bmp.Save(outPath, ImageFormat.Png);
                }

                dimensionsPreserved = true;
                suppressionRatio = origPeakExcess > 1.0 ? Math.Max(0.0, 1.0 - (postPeakExcess / origPeakExcess)) : 1.0;
                borderSeamDelta = seamCnt > 0 ? seamSum / seamCnt : 0.0;
            }
        }

        public static string SaveCleanedJson(string rootDir, string[] relPaths) {
            var res = new ActionResult { ok = true, message = "", updated = new List<ScanItem>(), errors = new List<string>() };
            string rootFull = Path.GetFullPath(rootDir);
            var report = ScanAll(rootFull);
            var byPath = new Dictionary<string, ScanItem>(StringComparer.OrdinalIgnoreCase);
            foreach (var it in report.items) byPath[NormRel(it.relPath)] = it;

            int savedCount = 0;
            foreach (var raw in relPaths ?? new string[0]) {
                string rel = NormRel(raw);
                if (!IsSafeRelPath(rel) || !byPath.ContainsKey(rel)) {
                    res.errors.Add("Unknown path: " + rel);
                    continue;
                }
                var item = byPath[rel];
                string cleanedFull = Path.Combine(rootFull, CleanedRelFor(rel).Replace('/', Path.DirectorySeparatorChar));
                if (!File.Exists(cleanedFull)) {
                    res.errors.Add("No cleaned version staged for: " + rel + " (run Remove Gemini Branding first).");
                    continue;
                }
                string backupFull = Path.Combine(rootFull, BackupRelFor(rel).Replace('/', Path.DirectorySeparatorChar));
                string activeFull = Path.Combine(rootFull, rel.Replace('/', Path.DirectorySeparatorChar));

                Directory.CreateDirectory(Path.GetDirectoryName(backupFull));
                if (!File.Exists(backupFull)) {
                    File.Copy(activeFull, backupFull, false);
                }

                // Preserve scifi/ and PROJECT_ECLIPSE_ASSETS/INBOX/ untouched?
                // Wait: active assets/ files MUST update so live game renders cleaned images while originals_backup preserves original!
                // For scifi/ & INBOX/, write an approved archived copy in PROJECT_ECLIPSE_ASSETS/cleaned/approved/ while keeping raw scifi/ untouched!
                if (rel.StartsWith("assets/", StringComparison.OrdinalIgnoreCase)) {
                    File.Copy(cleanedFull, activeFull, true);
                    item.hasOriginalBackup = true;
                    item.status = "deployed_clean";
                    savedCount++;
                    res.updated.Add(item);
                } else {
                    string approvedPath = Path.Combine(rootFull, "PROJECT_ECLIPSE_ASSETS", "cleaned", "approved_" + Path.GetFileName(rel));
                    File.Copy(cleanedFull, approvedPath, true);
                    item.hasOriginalBackup = true;
                    item.status = "cleaned_staged";
                    savedCount++;
                    res.updated.Add(item);
                }
            }

            report = ScanAll(rootFull);
            res.ok = savedCount > 0 || res.errors.Count == 0;
            res.message = "Saved " + savedCount + " cleaned asset(s) with immutable original backup.";
            return Json.Serialize(res);
        }

        public static string RestoreOriginalJson(string rootDir, string[] relPaths) {
            var res = new ActionResult { ok = true, message = "", updated = new List<ScanItem>(), errors = new List<string>() };
            string rootFull = Path.GetFullPath(rootDir);
            int restored = 0;

            foreach (var raw in relPaths ?? new string[0]) {
                string rel = NormRel(raw);
                if (!IsSafeRelPath(rel)) {
                    res.errors.Add("Invalid path: " + rel);
                    continue;
                }
                string backupFull = Path.Combine(rootFull, BackupRelFor(rel).Replace('/', Path.DirectorySeparatorChar));
                string activeFull = Path.Combine(rootFull, rel.Replace('/', Path.DirectorySeparatorChar));
                string cleanedFull = Path.Combine(rootFull, CleanedRelFor(rel).Replace('/', Path.DirectorySeparatorChar));

                if (File.Exists(backupFull)) {
                    File.Copy(backupFull, activeFull, true);
                    restored++;
                } else if (File.Exists(cleanedFull)) {
                    restored++;
                } else {
                    res.errors.Add("No backup or staged edit to restore for: " + rel);
                    continue;
                }
                if (File.Exists(cleanedFull)) File.Delete(cleanedFull);
            }

            var report = ScanAll(rootFull);
            var byPath = new Dictionary<string, ScanItem>(StringComparer.OrdinalIgnoreCase);
            foreach (var it in report.items) byPath[NormRel(it.relPath)] = it;
            foreach (var raw in relPaths ?? new string[0]) {
                string rel = NormRel(raw);
                if (byPath.ContainsKey(rel)) res.updated.Add(byPath[rel]);
            }

            res.ok = restored > 0 || res.errors.Count == 0;
            res.message = "Restored " + restored + " original asset(s).";
            return Json.Serialize(res);
        }

        private static void SaveUpdatedIndex(string rootFull, ScanReport report) {
            int detected = 0, autoClean = 0, manualRev = 0, staged = 0, deployed = 0;
            foreach (var it in report.items) {
                if (it.geminiDetected) {
                    detected++;
                    if (it.manualReviewRequired) manualRev++; else autoClean++;
                }
                if (it.status == "cleaned_staged") staged++;
                if (it.status == "deployed_clean") deployed++;
            }
            report.detectedCount = detected;
            report.autoCleanableCount = autoClean;
            report.manualReviewCount = manualRev;
            report.stagedCleanedCount = staged;
            report.deployedCleanCount = deployed;
            string idxPath = IndexFilePath(rootFull);
            Directory.CreateDirectory(Path.GetDirectoryName(idxPath));
            File.WriteAllText(idxPath, Json.Serialize(report), Encoding.UTF8);
            WriteMarkdownReport(rootFull, report);
        }

        private static void WriteMarkdownReport(string rootFull, ScanReport rep) {
            var sb = new StringBuilder();
            sb.AppendLine("# GEMINI WATERMARK SCAN & CLEANUP REPORT");
            sb.AppendLine();
            sb.AppendLine("Generated: " + rep.generatedAt);
            sb.AppendLine("- **Total Visual Assets Scanned:** " + rep.totalScanned);
            sb.AppendLine("- **Gemini Branding Detected:** " + rep.detectedCount);
            sb.AppendLine("- **Clean / Safe Auto-Inpaint Candidates:** " + rep.autoCleanableCount);
            sb.AppendLine("- **Flagged for Manual Review (Artwork Overlap / Detail Edge):** " + rep.manualReviewCount);
            sb.AppendLine("- **Cleaned Versions Staged:** " + rep.stagedCleanedCount);
            sb.AppendLine("- **Active Game Assets Deployed Clean (with Backup):** " + rep.deployedCleanCount);
            sb.AppendLine();
            sb.AppendLine("## Affected Assets Inventory");
            sb.AppendLine();
            sb.AppendLine("| Status | Path | Group | Dimensions | Star Box | Confidence | Manual Review |");
            sb.AppendLine("|---|---|---|---|---|---|---|");
            foreach (var it in rep.items) {
                if (!it.geminiDetected) continue;
                sb.AppendLine(string.Format("| `{0}` | `{1}` | {2} | {3}x{4} | ({5},{6}) {7}x{8} | {9:0.000} | {10} |",
                    it.status, it.relPath, it.directoryGroup, it.width, it.height,
                    it.boxX, it.boxY, it.boxW, it.boxH, it.confidence,
                    it.manualReviewRequired ? ("YES: " + it.reviewReason) : "No"));
            }
            File.WriteAllText(Path.Combine(rootFull, "GEMINI_WATERMARK_SCAN_REPORT.md"), sb.ToString(), Encoding.UTF8);
        }
    }
}
