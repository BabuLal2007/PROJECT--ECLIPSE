param(
    [string]$ProjectRoot = "D:\scifi game",
    [string]$ManifestPath = "D:\scifi game\PROJECT_ECLIPSE_ASSETS\asset_manifest.json",
    [string]$OutAssetsDir = "D:\scifi game\assets"
)

Add-Type -AssemblyName System.Drawing

$csharp = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public class EclipseAssetProcessor
{
    public class FrameRect {
        public int X, Y, W, H;
    }

    public static void RemoveCornerWatermark(Bitmap bmp) {
        int w = bmp.Width;
        int h = bmp.Height;
        BitmapData bd = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int stride = bd.Stride;
        byte[] buf = new byte[stride * h];
        Marshal.Copy(bd.Scan0, buf, 0, buf.Length);

        // Scan bottom-right corner region; clear isolated Gemini watermark star cleanly
        int rx0 = (int)(w * 0.94);
        int ry0 = (int)(h * 0.89);
        int nonZeroInRegion = 0;
        for (int y = ry0; y < h; y++) {
            for (int x = rx0; x < w; x++) {
                if (buf[y * stride + x * 4 + 3] > 12) nonZeroInRegion++;
            }
        }
        if (nonZeroInRegion > 0 && nonZeroInRegion < (w * h * 0.012)) {
            int borderHits = 0;
            for (int x = rx0; x < w; x++) if (buf[ry0 * stride + x * 4 + 3] > 20) borderHits++;
            for (int y = ry0; y < h; y++) if (buf[y * stride + rx0 * 4 + 3] > 20) borderHits++;
            if (borderHits < 6) {
                for (int y = ry0; y < h; y++) {
                    for (int x = rx0; x < w; x++) {
                        int idx = y * stride + x * 4;
                        buf[idx] = 0; buf[idx+1] = 0; buf[idx+2] = 0; buf[idx+3] = 0;
                    }
                }
            }
        }

        // Strip thin continuous horizontal baseline rules (e.g. ground line across stalker slash sheet)
        // Erase only pixels on horizontal line rows that have transparent pixels 4px above and below
        for (int y = 4; y < h - 4; y++) {
            int activeX = 0;
            int rowOff = y * stride;
            for (int x = 0; x < w; x += 2) {
                if (buf[rowOff + x * 4 + 3] > 28) activeX += 2;
            }
            if (activeX > w * 0.58) {
                int thinRun = 0, totalActive = 0;
                for (int x = 0; x < w; x += 4) {
                    if (buf[rowOff + x * 4 + 3] > 28) {
                        totalActive++;
                        bool emptyAbove = (buf[(y - 4) * stride + x * 4 + 3] <= 24) && (buf[(y - 3) * stride + x * 4 + 3] <= 24);
                        bool emptyBelow = (buf[(y + 4) * stride + x * 4 + 3] <= 24) && (buf[(y + 3) * stride + x * 4 + 3] <= 24);
                        if (emptyAbove && emptyBelow) thinRun++;
                    }
                }
                if (totalActive > 20 && thinRun > totalActive * 0.55) {
                    for (int x = 0; x < w; x++) {
                        for (int dy = -2; dy <= 2; dy++) {
                            int yy = y + dy;
                            if (yy < 4 || yy >= h - 4) continue;
                            bool clrAbove = buf[(yy - 3) * stride + x * 4 + 3] <= 28;
                            bool clrBelow = buf[(yy + 3) * stride + x * 4 + 3] <= 28;
                            if (clrAbove && clrBelow) {
                                int idx = yy * stride + x * 4;
                                buf[idx] = 0; buf[idx+1] = 0; buf[idx+2] = 0; buf[idx+3] = 0;
                            }
                        }
                    }
                }
            }
        }

        Marshal.Copy(buf, 0, bd.Scan0, buf.Length);
        bmp.UnlockBits(bd);
    }

    public class MaskedFrame {
        public Bitmap Bmp;
        public int X, Y, W, H;
        public int OrigBottom;
        public int RowGroundY;
    }

    public static List<MaskedFrame> ExtractSeamFrames(Bitmap src, int rows, int cols) {
        int w = src.Width;
        int h = src.Height;
        BitmapData bd = src.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int stride = bd.Stride;
        byte[] buf = new byte[stride * h];
        Marshal.Copy(bd.Scan0, buf, 0, buf.Length);
        src.UnlockBits(bd);

        // Compute row alpha sums for horizontal split lines
        long[] rowSum = new long[h];
        for (int y = 0; y < h; y++) {
            long s = 0;
            int rowOff = y * stride;
            for (int x = 0; x < w; x++) {
                byte a = buf[rowOff + x * 4 + 3];
                if (a > 24) s += a;
            }
            rowSum[y] = s;
        }

        int[] rowBounds = new int[rows + 1];
        rowBounds[0] = 0;
        rowBounds[rows] = h;
        for (int r = 1; r < rows; r++) {
            int target = (r * h) / rows;
            int searchRadius = (int)(h * 0.16 / rows);
            int bestY = target;
            long bestVal = long.MaxValue;
            for (int y = Math.Max(1, target - searchRadius); y <= Math.Min(h - 1, target + searchRadius); y++) {
                if (rowSum[y] < bestVal) { bestVal = rowSum[y]; bestY = y; }
            }
            rowBounds[r] = bestY;
        }

        var results = new List<MaskedFrame>();
        for (int r = 0; r < rows; r++) {
            int y0 = rowBounds[r];
            int y1 = rowBounds[r + 1];
            int rowH = Math.Max(1, y1 - y0);

            long[] colSum = new long[w];
            for (int x = 0; x < w; x++) {
                long s = 0;
                for (int y = y0; y < y1; y++) {
                    byte a = buf[y * stride + x * 4 + 3];
                    if (a > 24) s += a;
                }
                colSum[x] = s;
            }

            int gMinX = 0, gMaxX = w - 1;
            while (gMinX < w && colSum[gMinX] == 0) gMinX++;
            while (gMaxX > gMinX && colSum[gMaxX] == 0) gMaxX--;
            int padMinX = Math.Max(0, gMinX - 8);
            int padMaxX = Math.Min(w - 1, gMaxX + 8);
            int activeW = Math.Max(1, gMaxX - gMinX + 1);

            // Step 1: 1D DP for optimal cut anchors cx[0..cols]
            int[] cx = new int[cols + 1];
            cx[0] = padMinX;
            cx[cols] = padMaxX + 1;
            if (cols > 1) {
                double avgW = (double)activeW / cols;
                int minFW = Math.Max(20, (int)(avgW * 0.45));
                int maxFW = (int)(avgW * 1.65);
                // Anchor cost at each x weighted so zero-alpha columns cost ~0
                double[,] dp = new double[cols, w];
                int[,] prevX = new int[cols, w];
                for (int c = 0; c < cols; c++)
                    for (int x = 0; x < w; x++) dp[c, x] = 1e18;

                for (int c = 1; c < cols; c++) {
                    double expX = gMinX + c * avgW;
                    int xLo = Math.Max(gMinX + c * minFW, (int)(expX - avgW * 0.55));
                    int xHi = Math.Min(gMaxX - (cols - c) * minFW, (int)(expX + avgW * 0.55));
                    for (int x = xLo; x <= xHi; x++) {
                        double colPenalty = colSum[x] + Math.Abs(x - expX) * 0.08;
                        if (c == 1) {
                            int fw = x - gMinX;
                            if (fw >= minFW && fw <= maxFW) {
                                dp[c, x] = colPenalty;
                                prevX[c, x] = padMinX;
                            }
                        } else {
                            int pLo = Math.Max(gMinX + 1, x - maxFW);
                            int pHi = Math.Min(x - minFW, gMaxX - 1);
                            double best = 1e18; int bp = -1;
                            for (int px = pLo; px <= pHi; px++) {
                                if (dp[c - 1, px] < best) { best = dp[c - 1, px]; bp = px; }
                            }
                            if (bp >= 0) {
                                dp[c, x] = best + colPenalty;
                                prevX[c, x] = bp;
                            }
                        }
                    }
                }
                double bestEnd = 1e18; int curBest = -1;
                for (int x = gMinX + 1; x < gMaxX; x++) {
                    int lastW = gMaxX - x;
                    if (lastW >= minFW && lastW <= maxFW && dp[cols - 1, x] < bestEnd) {
                        bestEnd = dp[cols - 1, x];
                        curBest = x;
                    }
                }
                if (curBest < 0) curBest = gMinX + ((cols - 1) * activeW) / cols;
                for (int c = cols - 1; c >= 1; c--) {
                    cx[c] = curBest;
                    curBest = prevX[c, curBest];
                    if (curBest <= 0 && c > 1) curBest = gMinX + ((c - 1) * activeW) / cols;
                }
            }

            // Step 2: 2D Seam Carving around each anchor cx[c] (curves around extended arms, blades, tails!)
            int[][] seams = new int[cols + 1][];
            for (int c = 0; c <= cols; c++) {
                seams[c] = new int[rowH];
                if (c == 0) { for (int dy = 0; dy < rowH; dy++) seams[c][dy] = padMinX; continue; }
                if (c == cols) { for (int dy = 0; dy < rowH; dy++) seams[c][dy] = padMaxX + 1; continue; }

                int anchor = cx[c];
                // If pure vertical column at anchor already has zero alpha everywhere, keep clean straight cut!
                if (colSum[anchor] == 0) {
                    for (int dy = 0; dy < rowH; dy++) seams[c][dy] = anchor;
                    continue;
                }

                int corridor = Math.Max(30, (int)(activeW / (cols * 2.2)));
                int sx0 = Math.Max(cx[c - 1] + 20, anchor - corridor);
                int sx1 = Math.Min(cx[c + 1] - 20, anchor + corridor);
                int cw = Math.Max(1, sx1 - sx0 + 1);
                double[] sPrev = new double[cw];
                double[] sCur = new double[cw];
                short[] back = new short[rowH * cw];

                for (int ix = 0; ix < cw; ix++) {
                    int x = sx0 + ix;
                    byte a = buf[y0 * stride + x * 4 + 3];
                    sPrev[ix] = (a > 24 ? a * 120.0 : 0.0) + Math.Abs(x - anchor) * 0.03;
                }
                for (int dy = 1; dy < rowH; dy++) {
                    int yy = y0 + dy;
                    int rOff = yy * stride;
                    int bOff = dy * cw;
                    for (int ix = 0; ix < cw; ix++) {
                        int x = sx0 + ix;
                        byte a = buf[rOff + x * 4 + 3];
                        double pCost = (a > 24 ? a * 120.0 : 0.0) + Math.Abs(x - anchor) * 0.03;
                        double best = 1e18; short bStep = 0;
                        int lo = Math.Max(0, ix - 3), hi = Math.Min(cw - 1, ix + 3);
                        for (int px = lo; px <= hi; px++) {
                            double cand = sPrev[px] + Math.Abs(ix - px) * 0.25;
                            if (cand < best) { best = cand; bStep = (short)(px - ix); }
                        }
                        sCur[ix] = best + pCost;
                        back[bOff + ix] = bStep;
                    }
                    var tmp = sPrev; sPrev = sCur; sCur = tmp;
                }
                int bestLastIx = 0; double bestLastVal = 1e18;
                for (int ix = 0; ix < cw; ix++) {
                    if (sPrev[ix] < bestLastVal) { bestLastVal = sPrev[ix]; bestLastIx = ix; }
                }
                int curIx = bestLastIx;
                for (int dy = rowH - 1; dy >= 0; dy--) {
                    seams[c][dy] = sx0 + curIx;
                    curIx += back[dy * cw + curIx];
                    if (curIx < 0) curIx = 0;
                    if (curIx >= cw) curIx = cw - 1;
                }
            }

            // Step 3: Copy each seam-isolated frame into its own clean transparent bitmap
            var rowFrames = new List<MaskedFrame>();
            var bottoms = new List<int>();
            for (int c = 0; c < cols; c++) {
                int minX = w, maxX = -1, minY = y1, maxY = -1;
                for (int dy = 0; dy < rowH; dy++) {
                    int lx = Math.Max(0, seams[c][dy]);
                    int rx = Math.Min(w, seams[c + 1][dy]);
                    int rowOff = (y0 + dy) * stride;
                    for (int x = lx; x < rx; x++) {
                        if (buf[rowOff + x * 4 + 3] > 26) {
                            if (x < minX) minX = x;
                            if (x > maxX) maxX = x;
                            if (y0 + dy < minY) minY = y0 + dy;
                            if (y0 + dy > maxY) maxY = y0 + dy;
                        }
                    }
                }
                if (maxX < minX || maxY < minY) {
                    int fw = Math.Max(1, cx[c + 1] - cx[c]);
                    var emptyBmp = new Bitmap(fw, rowH, PixelFormat.Format32bppArgb);
                    rowFrames.Add(new MaskedFrame { Bmp = emptyBmp, X = cx[c], Y = y0, W = fw, H = rowH, OrigBottom = y1 });
                    bottoms.Add(y1);
                } else {
                    int fw = maxX - minX + 1;
                    int fh = maxY - minY + 1;
                    var fBmp = new Bitmap(fw, fh, PixelFormat.Format32bppArgb);
                    BitmapData fbd = fBmp.LockBits(new Rectangle(0, 0, fw, fh), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                    byte[] fbuf = new byte[fbd.Stride * fh];
                    for (int y = minY; y <= maxY; y++) {
                        int dy = y - y0;
                        int lx = Math.Max(minX, seams[c][dy]);
                        int rx = Math.Min(maxX + 1, seams[c + 1][dy]);
                        int srcOff = y * stride;
                        int dstOff = (y - minY) * fbd.Stride;
                        for (int x = lx; x < rx; x++) {
                            int sIdx = srcOff + x * 4;
                            int dIdx = dstOff + (x - minX) * 4;
                            fbuf[dIdx]     = buf[sIdx];
                            fbuf[dIdx + 1] = buf[sIdx + 1];
                            fbuf[dIdx + 2] = buf[sIdx + 2];
                            fbuf[dIdx + 3] = buf[sIdx + 3];
                        }
                    }
                    Marshal.Copy(fbuf, 0, fbd.Scan0, fbuf.Length);
                    fBmp.UnlockBits(fbd);
                    rowFrames.Add(new MaskedFrame { Bmp = fBmp, X = minX, Y = minY, W = fw, H = fh, OrigBottom = maxY });
                    bottoms.Add(maxY);
                }
            }
            bottoms.Sort();
            int groundY = bottoms[Math.Min(bottoms.Count - 1, (int)(bottoms.Count * 0.7))];
            foreach (var rf in rowFrames) rf.RowGroundY = groundY;
            results.AddRange(rowFrames);
        }
        return results;
    }

    public static void SaveSeamStrip(List<MaskedFrame> frames, float scale, int cellW, int cellH, bool bottomAnchor, bool preserveFlightLift, string outPath) {
        int totalW = cellW * frames.Count;
        Bitmap dst = new Bitmap(totalW, cellH, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(dst)) {
            g.CompositingMode = CompositingMode.SourceOver;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            for (int i = 0; i < frames.Count; i++) {
                MaskedFrame f = frames[i];
                float dw = f.W * scale;
                float dh = f.H * scale;
                float dx = i * cellW + (cellW - dw) * 0.5f;
                float liftPx = (bottomAnchor && preserveFlightLift) ? Math.Max(0f, (f.RowGroundY - f.OrigBottom) * scale) : 0f;
                float dy = bottomAnchor ? (cellH - 8 - dh - liftPx) : ((cellH - dh) * 0.5f);
                if (dy < 2f) dy = 2f;
                g.DrawImage(f.Bmp, new RectangleF(dx, dy, dw, dh), new RectangleF(0, 0, f.W, f.H), GraphicsUnit.Pixel);
            }
        }
        dst.Save(outPath, ImageFormat.Png);
        dst.Dispose();
    }

    public static List<FrameRect> DetectGridFrames(Bitmap bmp, int rows, int cols) {
        int w = bmp.Width;
        int h = bmp.Height;
        BitmapData bd = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int stride = bd.Stride;
        byte[] buf = new byte[stride * h];
        Marshal.Copy(bd.Scan0, buf, 0, buf.Length);
        bmp.UnlockBits(bd);

        // Compute row alpha sums
        long[] rowSum = new long[h];
        for (int y = 0; y < h; y++) {
            long s = 0;
            int rowOff = y * stride;
            for (int x = 0; x < w; x++) {
                byte a = buf[rowOff + x * 4 + 3];
                if (a > 16) s += a;
            }
            rowSum[y] = s;
        }

        // Find row split Ys
        int[] rowBounds = new int[rows + 1];
        rowBounds[0] = 0;
        rowBounds[rows] = h;
        for (int r = 1; r < rows; r++) {
            int target = (r * h) / rows;
            int searchRadius = (int)(h * 0.14 / rows);
            int bestY = target;
            long bestVal = long.MaxValue;
            for (int y = Math.Max(1, target - searchRadius); y <= Math.Min(h - 1, target + searchRadius); y++) {
                if (rowSum[y] < bestVal) {
                    bestVal = rowSum[y];
                    bestY = y;
                }
            }
            rowBounds[r] = bestY;
        }

        var frames = new List<FrameRect>();
        for (int r = 0; r < rows; r++) {
            int y0 = rowBounds[r];
            int y1 = rowBounds[r + 1];
            long[] colSum = new long[w];
            for (int x = 0; x < w; x++) {
                long s = 0;
                for (int y = y0; y < y1; y++) {
                    byte a = buf[y * stride + x * 4 + 3];
                    if (a > 16) s += a;
                }
                colSum[x] = s;
            }

            // Find global active X range for this row
            int gMinX = 0, gMaxX = w - 1;
            while (gMinX < w && colSum[gMinX] == 0) gMinX++;
            while (gMaxX > gMinX && colSum[gMaxX] == 0) gMaxX--;
            int activeW = Math.Max(1, gMaxX - gMinX + 1);

            // Find contiguous active X spans
            var spans = new List<int[]>();
            bool inSpan = false;
            int sx = 0;
            for (int x = gMinX; x <= gMaxX; x++) {
                bool active = colSum[x] > 0;
                if (active && !inSpan) { inSpan = true; sx = x; }
                else if (!active && inSpan) { inSpan = false; spans.Add(new int[]{ sx, x - 1 }); }
            }
            if (inSpan) spans.Add(new int[]{ sx, gMaxX });

            // Filter tiny 1-5px noise specks
            spans.RemoveAll(sp => (sp[1] - sp[0] + 1) < 6);

            // Merge spans if more than cols (smallest gap first)
            while (spans.Count > cols) {
                int bestIdx = 0;
                int bestGap = int.MaxValue;
                for (int i = 0; i < spans.Count - 1; i++) {
                    int gap = spans[i + 1][0] - spans[i][1];
                    if (gap < bestGap) { bestGap = gap; bestIdx = i; }
                }
                spans[bestIdx] = new int[]{ spans[bestIdx][0], spans[bestIdx + 1][1] };
                spans.RemoveAt(bestIdx + 1);
            }

            int[] colBounds = new int[cols + 1];
            if (spans.Count == cols) {
                colBounds[0] = Math.Max(0, spans[0][0] - 4);
                for (int c = 1; c < cols; c++) {
                    colBounds[c] = (spans[c - 1][1] + spans[c][0]) / 2;
                }
                colBounds[cols] = Math.Min(w, spans[cols - 1][1] + 5);
            } else {
                // Valley search within active [gMinX..gMaxX] range!
                colBounds[0] = Math.Max(0, gMinX - 4);
                colBounds[cols] = Math.Min(w, gMaxX + 5);
                for (int c = 1; c < cols; c++) {
                    int target = gMinX + (c * activeW) / cols;
                    int rad = (int)(activeW * 0.22 / cols);
                    int bestX = target;
                    long bestVal = long.MaxValue;
                    for (int x = Math.Max(gMinX + 1, target - rad); x <= Math.Min(gMaxX - 1, target + rad); x++) {
                        if (colSum[x] < bestVal) { bestVal = colSum[x]; bestX = x; }
                    }
                    colBounds[c] = bestX;
                }
            }

            // Compute tight bounding box inside each cell
            for (int c = 0; c < cols; c++) {
                int cx0 = colBounds[c];
                int cx1 = colBounds[c + 1];
                int minX = cx1, maxX = cx0, minY = y1, maxY = y0;
                bool any = false;
                for (int y = y0; y < y1; y++) {
                    int rowOff = y * stride;
                    for (int x = cx0; x < cx1; x++) {
                        if (buf[rowOff + x * 4 + 3] > 16) {
                            any = true;
                            if (x < minX) minX = x;
                            if (x > maxX) maxX = x;
                            if (y < minY) minY = y;
                            if (y > maxY) maxY = y;
                        }
                    }
                }
                if (!any) {
                    frames.Add(new FrameRect { X = cx0, Y = y0, W = Math.Max(1, cx1 - cx0), H = Math.Max(1, y1 - y0) });
                } else {
                    frames.Add(new FrameRect { X = minX, Y = minY, W = maxX - minX + 1, H = maxY - minY + 1 });
                }
            }
        }
        return frames;
    }

    public static void SaveNormalizedStrip(Bitmap src, List<FrameRect> frames, float scale, int cellW, int cellH, bool bottomAnchor, string outPath) {
        int totalW = cellW * frames.Count;
        Bitmap dst = new Bitmap(totalW, cellH, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(dst)) {
            g.CompositingMode = CompositingMode.SourceOver;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            for (int i = 0; i < frames.Count; i++) {
                FrameRect f = frames[i];
                float dw = f.W * scale;
                float dh = f.H * scale;
                float dx = i * cellW + (cellW - dw) * 0.5f;
                float dy = bottomAnchor ? (cellH - 8 - dh) : ((cellH - dh) * 0.5f);
                g.DrawImage(src, new RectangleF(dx, dy, dw, dh), new RectangleF(f.X, f.Y, f.W, f.H), GraphicsUnit.Pixel);
            }
        }
        dst.Save(outPath, ImageFormat.Png);
        dst.Dispose();
    }

    public static List<FrameRect> DetectIslands(Bitmap bmp, int minArea) {
        int w = bmp.Width;
        int h = bmp.Height;
        BitmapData bd = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int stride = bd.Stride;
        byte[] buf = new byte[stride * h];
        Marshal.Copy(bd.Scan0, buf, 0, buf.Length);
        bmp.UnlockBits(bd);

        // Downsample 4x for ultra-fast connected component bounding boxes
        int dw = (w + 3) / 4;
        int dh = (h + 3) / 4;
        bool[] mask = new bool[dw * dh];
        for (int dy = 0; dy < dh; dy++) {
            for (int dx = 0; dx < dw; dx++) {
                bool hit = false;
                for (int sy = dy * 4; sy < Math.Min(h, dy * 4 + 4) && !hit; sy++) {
                    for (int sx = dx * 4; sx < Math.Min(w, dx * 4 + 4); sx++) {
                        if (buf[sy * stride + sx * 4 + 3] > 24) { hit = true; break; }
                    }
                }
                mask[dy * dw + dx] = hit;
            }
        }

        // Dilate by 1 cell (4px) so close multi-part icons merge cleanly
        bool[] dil = new bool[dw * dh];
        for (int y = 0; y < dh; y++) {
            for (int x = 0; x < dw; x++) {
                if (!mask[y * dw + x]) continue;
                for (int oy = -1; oy <= 1; oy++) {
                    for (int ox = -1; ox <= 1; ox++) {
                        int nx = x + ox, ny = y + oy;
                        if (nx >= 0 && nx < dw && ny >= 0 && ny < dh) dil[ny * dw + nx] = true;
                    }
                }
            }
        }

        bool[] vis = new bool[dw * dh];
        var boxes = new List<FrameRect>();
        var q = new Queue<int>();
        for (int y = 0; y < dh; y++) {
            for (int x = 0; x < dw; x++) {
                int p = y * dw + x;
                if (!dil[p] || vis[p]) continue;
                vis[p] = true;
                q.Enqueue(p);
                int minX = x, maxX = x, minY = y, maxY = y, cnt = 0;
                while (q.Count > 0) {
                    int cur = q.Dequeue();
                    int cx = cur % dw, cy = cur / dw;
                    cnt++;
                    if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
                    if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
                    for (int oy = -1; oy <= 1; oy++) {
                        for (int ox = -1; ox <= 1; ox++) {
                            int nx = cx + ox, ny = cy + oy;
                            if (nx >= 0 && nx < dw && ny >= 0 && ny < dh) {
                                int np = ny * dw + nx;
                                if (dil[np] && !vis[np]) { vis[np] = true; q.Enqueue(np); }
                            }
                        }
                    }
                }
                if (cnt * 16 >= minArea) {
                    boxes.Add(new FrameRect {
                        X = Math.Max(0, minX * 4),
                        Y = Math.Max(0, minY * 4),
                        W = Math.Min(w, (maxX + 1) * 4) - Math.Max(0, minX * 4),
                        H = Math.Min(h, (maxY + 1) * 4) - Math.Max(0, minY * 4)
                    });
                }
            }
        }
        return boxes;
    }

    public static void SaveResized(string srcPath, string outPath, int targetW, int targetH, bool asJpeg, bool trimCornerWatermark = false) {
        using (var img = Image.FromFile(srcPath)) {
            var pf = asJpeg ? PixelFormat.Format24bppRgb : PixelFormat.Format32bppArgb;
            using (var dst = new Bitmap(targetW, targetH, pf)) {
                using (var g = Graphics.FromImage(dst)) {
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    if (trimCornerWatermark) {
                        // Crop inner 94% from top-left to cleanly exclude bottom-right corner Gemini star while keeping 16:9 aspect ratio
                        int cw = (int)(img.Width * 0.94);
                        int ch = (int)(img.Height * 0.94);
                        g.DrawImage(img, new Rectangle(0, 0, targetW, targetH), new Rectangle(0, 0, cw, ch), GraphicsUnit.Pixel);
                    } else {
                        g.DrawImage(img, 0, 0, targetW, targetH);
                    }
                }
                if (asJpeg) {
                    var enc = GetJpegEncoder();
                    var ep = new EncoderParameters(1);
                    ep.Param[0] = new EncoderParameter(Encoder.Quality, 95L);
                    dst.Save(outPath, enc, ep);
                } else {
                    dst.Save(outPath, ImageFormat.Png);
                }
            }
        }
    }

    public static void SaveCrop(string srcPath, Rectangle srcRect, int outW, int outH, string outPath, bool asJpeg) {
        using (var img = Image.FromFile(srcPath)) {
            var pf = asJpeg ? PixelFormat.Format24bppRgb : PixelFormat.Format32bppArgb;
            using (var dst = new Bitmap(outW, outH, pf)) {
                using (var g = Graphics.FromImage(dst)) {
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    g.DrawImage(img, new Rectangle(0, 0, outW, outH), srcRect, GraphicsUnit.Pixel);
                }
                if (asJpeg) {
                    var enc = GetJpegEncoder();
                    var ep = new EncoderParameters(1);
                    ep.Param[0] = new EncoderParameter(Encoder.Quality, 95L);
                    dst.Save(outPath, enc, ep);
                } else {
                    dst.Save(outPath, ImageFormat.Png);
                }
            }
        }
    }

    private static ImageCodecInfo GetJpegEncoder() {
        foreach (var c in ImageCodecInfo.GetImageEncoders()) {
            if (c.MimeType == "image/jpeg") return c;
        }
        return null;
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

$manifest = Get-Content $ManifestPath -Raw | ConvertFrom-Json

# Create output subdirectories
$dirs = @("backgrounds", "layers", "cinematics", "portraits", "sprites", "vfx", "props", "ui", "tilesets")
foreach ($d in $dirs) { New-Item -ItemType Directory -Force -Path (Join-Path $OutAssetsDir $d) | Out-Null }

$atlas = @{
    sprites = @{}
    backgrounds = @{}
    layers = @{}
    cinematics = @{}
    portraits = @{}
    vfx = @{}
    props = @{}
    ui = @{}
    tilesets = @{}
}

# 1. Process Backgrounds (1920x1080 Full HD JPEG Q95, trim corner watermark cleanly)
Write-Output "Processing Full-HD 1080p backgrounds..."
foreach ($m in ($manifest | Where-Object { $_.estimated_usability -eq "usable_background" })) {
    $rel = "backgrounds/$($m.assigned_asset_id).jpg"
    $outP = Join-Path $OutAssetsDir $rel
    [EclipseAssetProcessor]::SaveResized($m.original_path, $outP, 1920, 1080, $true, $true)
    $atlas.backgrounds[$m.assigned_asset_id] = "assets/$rel"
}

# 2. Process Parallax Layers (1920x1080 Full HD PNG w/ alpha, watermark-cleaned)
Write-Output "Processing Full-HD 1080p parallax layers..."
foreach ($m in ($manifest | Where-Object { $_.estimated_usability -eq "usable_parallax" })) {
    $rel = "layers/$($m.assigned_asset_id).png"
    $outP = Join-Path $OutAssetsDir $rel
    [EclipseAssetProcessor]::SaveResized($m.original_path, $outP, 1920, 1080, $false, $false)
    $tmpL = New-Object System.Drawing.Bitmap($outP)
    [EclipseAssetProcessor]::RemoveCornerWatermark($tmpL)
    $tmpL.Save($outP + ".tmp.png", [System.Drawing.Imaging.ImageFormat]::Png)
    $tmpL.Dispose()
    Move-Item -Force ($outP + ".tmp.png") $outP
    $atlas.layers[$m.assigned_asset_id] = "assets/$rel"
}

# 3. Process Cinematics (1920x1080 Full HD JPEG Q95) + 10-panel Prologue Storyboard (#53)
Write-Output "Processing Full-HD 1080p cinematics..."
foreach ($m in ($manifest | Where-Object { $_.estimated_usability -eq "usable_cinematic" })) {
    $rel = "cinematics/$($m.assigned_asset_id).jpg"
    $outP = Join-Path $OutAssetsDir $rel
    [EclipseAssetProcessor]::SaveResized($m.original_path, $outP, 1920, 1080, $true, $true)
    $atlas.cinematics[$m.assigned_asset_id] = "assets/$rel"
}
# Slice #53 (1344x756) 2x5 storyboard panels carefully
$sb = $manifest | Where-Object { $_.index -eq 53 }
# Panel coordinates in 1344x756: 5 columns across x=[26..1318], 2 rows y1=[222..356], y2=[394..528]
$sbCols = @(
    @{ x=27;  w=242 },
    @{ x=290; w=242 },
    @{ x=552; w=242 },
    @{ x=814; w=242 },
    @{ x=1076; w=242 }
)
$sbRows = @( @{ y=222; h=134 }, @{ y=394; h=134 } )
$pIdx = 0
foreach ($r in $sbRows) {
    foreach ($c in $sbCols) {
        $pIdx++
        $rel = ("cinematics/PROLOGUE_PANEL_{0:D2}.jpg" -f $pIdx)
        $rect = New-Object System.Drawing.Rectangle($c.x, $r.y, $c.w, $r.h)
        [EclipseAssetProcessor]::SaveCrop($sb.original_path, $rect, 484, 268, (Join-Path $OutAssetsDir $rel), $true)
        $atlas.cinematics[("PROLOGUE_PANEL_{0:D2}" -f $pIdx)] = "assets/$rel"
    }
}

# 4. Slice 20 Dialogue Portraits from #172 (PRT_CAST_MATRIX_001, 1344x756, 5 rows x 4 cols)
Write-Output "Slicing 20 dialogue portraits..."
$pm = $manifest | Where-Object { $_.index -eq 172 }
$chars = @("kael", "lena", "darius", "voss", "architect")
$exprs = @("neutral", "talk", "concerned", "intense")
# In 1344x756 image, the 4x5 square grid is centered: x0=333, cell=140+8gap? Let's measure cleanly:
# Looking at #172: total height 756, 5 rows + small gaps: top margin ~12, bottom ~12 => ~144px per row; centered 4 cols => ~590px wide => x0~335, stepX~170, cell~164? Let's detect exact dark gaps!
$pmBmp = New-Object System.Drawing.Bitmap($pm.original_path)
$colStarts = @(337, 511, 685, 859)
$rowStarts = @(15, 162, 309, 456, 603)
$cellS = 140
for ($ri = 0; $ri -lt 5; $ri++) {
    for ($ci = 0; $ci -lt 4; $ci++) {
        $key = "$($chars[$ri])_$($exprs[$ci])"
        $rel = "portraits/$key.png"
        $rect = New-Object System.Drawing.Rectangle($colStarts[$ci], $rowStarts[$ri], $cellS, $cellS)
        [EclipseAssetProcessor]::SaveCrop($pm.original_path, $rect, 256, 256, (Join-Path $OutAssetsDir $rel), $false)
        $atlas.portraits[$key] = "assets/$rel"
    }
}
$pmBmp.Dispose()

# 5. Tilesets (1280x720 + clean deck/platform tile textures for WorldRenderer)
Write-Output "Processing tilesets..."
foreach ($m in ($manifest | Where-Object { $_.estimated_usability -eq "usable_tileset" })) {
    $rel = "tilesets/$($m.assigned_asset_id).jpg"
    [EclipseAssetProcessor]::SaveResized($m.original_path, (Join-Path $OutAssetsDir $rel), 1280, 720, $true)
    $atlas.tilesets[$m.assigned_asset_id] = "assets/$rel"

    # Also extract crisp seamless floor & platform deck tiles from each tileset's actual grid
    $bmpT = New-Object System.Drawing.Bitmap($m.original_path)
    $tw = $bmpT.Width; $th = $bmpT.Height
    $bmpT.Dispose()
    if ($m.assigned_asset_id -eq "TIL_NOVA7_METAL_001") {
        # 14x7 grid: row 0 col 2 = full-bleed steel panel; row 0 col 5 = ribbed metal grate for platforms
        $cw = $tw / 14.0; $rh = $th / 7.0
        $padX = [int]($cw * 0.14); $padY = [int]($rh * 0.14)
        $rFloor = New-Object System.Drawing.Rectangle([int](2 * $cw + $padX), [int](0 * $rh + $padY), [int]($cw - 2 * $padX), [int]($rh - 2 * $padY))
        [EclipseAssetProcessor]::SaveCrop($m.original_path, $rFloor, 96, 96, (Join-Path $OutAssetsDir "tilesets/tile_nova7_floor.png"), $false)
        $rPlat = New-Object System.Drawing.Rectangle([int](5 * $cw + $padX), [int](0 * $rh + $padY), [int]($cw - 2 * $padX), [int]($rh * 0.35))
        [EclipseAssetProcessor]::SaveCrop($m.original_path, $rPlat, 96, 36, (Join-Path $OutAssetsDir "tilesets/tile_nova7_plat.png"), $false)
        $atlas.tilesets["tile_nova7_floor"] = "assets/tilesets/tile_nova7_floor.png"
        $atlas.tilesets["tile_nova7_plat"] = "assets/tilesets/tile_nova7_plat.png"
    } elseif ($m.assigned_asset_id -eq "TIL_VARYN_TECH_001") {
        # 14x8 grid: row 1 col 0 = cyan conduit floor panel; row 1 col 10 = Varyn platform panel
        $cw = $tw / 14.0; $rh = $th / 8.0
        $padX = [int]($cw * 0.14); $padY = [int]($rh * 0.14)
        $rFloor = New-Object System.Drawing.Rectangle([int](0 * $cw + $padX), [int](1 * $rh + $padY), [int]($cw - 2 * $padX), [int]($rh - 2 * $padY))
        [EclipseAssetProcessor]::SaveCrop($m.original_path, $rFloor, 96, 96, (Join-Path $OutAssetsDir "tilesets/tile_varyn_floor.png"), $false)
        $rPlat = New-Object System.Drawing.Rectangle([int](10 * $cw + $padX), [int](1 * $rh + $padY), [int]($cw - 2 * $padX), [int]($rh * 0.35))
        [EclipseAssetProcessor]::SaveCrop($m.original_path, $rPlat, 96, 36, (Join-Path $OutAssetsDir "tilesets/tile_varyn_plat.png"), $false)
        $atlas.tilesets["tile_varyn_floor"] = "assets/tilesets/tile_varyn_floor.png"
        $atlas.tilesets["tile_varyn_plat"] = "assets/tilesets/tile_varyn_plat.png"
    }
}

# 6. Sprite Sheets — Uniform Scale + 2D Seam-Carved Clean Extraction per Entity Group!
Write-Output "Slicing sprite sheets with 2D seam carving & baseline alignment..."

# Group definitions: entityPrefix -> @{ indices, refIndex, targetH, baseCellW, cellH, bottomAnchor }
$entityGroups = @(
    @{ name="kael";         refIdx=121; targetH=250; minCellW=250; cellH=300; anchor=$true;  indices=@(6,7,22,45,58,61,94,101,104,107,121,122,148,200,202) },
    @{ name="voss";         refIdx=156; targetH=250; minCellW=224; cellH=300; anchor=$true;  indices=@(24,149,150,151,152,153,154,155,156,157,158) },
    @{ name="lena";         refIdx=164; targetH=244; minCellW=224; cellH=300; anchor=$true;  indices=@(28,54,161,162,163,164,165,166,167,168,169,170) },
    @{ name="darius";       refIdx=74;  targetH=250; minCellW=248; cellH=300; anchor=$true;  indices=@(64,65,66,67,68,69,70,71,72,73,74) },
    @{ name="scout";        refIdx=44;  targetH=130; minCellW=220; cellH=210; anchor=$false; indices=@(39,40,41,42,43,44) },
    @{ name="hunter";       refIdx=93;  targetH=132; minCellW=270; cellH=228; anchor=$true;  indices=@(87,88,89,90,91,92,93) },
    @{ name="stalker";      refIdx=189; targetH=138; minCellW=270; cellH=228; anchor=$true;  indices=@(183,184,185,186,187,188,189) },
    @{ name="sentinel";     refIdx=20;  targetH=200; minCellW=264; cellH=264; anchor=$false; indices=@(12,13,14,15,16,17,18,19,20) },
    @{ name="armored_orb";  refIdx=181; targetH=180; minCellW=244; cellH=244; anchor=$false; indices=@(175,176,177,178,179,180,181) },
    @{ name="executor_std"; refIdx=133; targetH=276; minCellW=310; cellH=336; anchor=$true;  indices=@(126,127,128,129,130,131,132,133) },
    @{ name="warden";       refIdx=144; targetH=330; minCellW=370; cellH=390; anchor=$true;  indices=@(136,137,138,139,140,141,142,143,144) },
    @{ name="executor";     refIdx=199; targetH=350; minCellW=400; cellH=420; anchor=$true;  indices=@(190,191,192,193,194,195,196,197,198,199) }
)

$manifestByIdx = @{}
foreach ($m in $manifest) { $manifestByIdx[[int]$m.index] = $m }

function Parse-Grid([string]$g) {
    $parts = $g -split 'x'
    return @([int]$parts[0], [int]$parts[1])
}

foreach ($grp in $entityGroups) {
    $subDir = Join-Path $OutAssetsDir "sprites/$($grp.name)"
    New-Item -ItemType Directory -Force -Path $subDir | Out-Null

    # Compute baseline uniform scale from reference idle sheet
    $refM = $manifestByIdx[$grp.refIdx]
    $rc = Parse-Grid $refM.grid_hint
    $refBmp = New-Object System.Drawing.Bitmap($refM.original_path)
    [EclipseAssetProcessor]::RemoveCornerWatermark($refBmp)
    $refFrames = [EclipseAssetProcessor]::ExtractSeamFrames($refBmp, $rc[0], $rc[1])
    $refBmp.Dispose()

    $heights = ($refFrames | ForEach-Object { $_.H } | Sort-Object)
    $medH = $heights[[int][Math]::Floor($heights.Count / 2)]
    $scale = [float]($grp.targetH / [Math]::Max(1.0, $medH))
    foreach ($rf in $refFrames) { $rf.Bmp.Dispose() }

    foreach ($idx in $grp.indices) {
        $m = $manifestByIdx[$idx]
        $rc2 = Parse-Grid $m.grid_hint
        $bmp = New-Object System.Drawing.Bitmap($m.original_path)
        [EclipseAssetProcessor]::RemoveCornerWatermark($bmp)
        $frames = [EclipseAssetProcessor]::ExtractSeamFrames($bmp, $rc2[0], $rc2[1])
        $bmp.Dispose()
        # Source #200 (SPR_KAEL_RELOAD_001) 8th pose is clipped by source right border; keep 7 clean full poses
        if ($idx -eq 200 -and $frames.Count -eq 8) {
            $frames[7].Bmp.Dispose()
            $frames.RemoveAt(7)
        }

        # Compute per-sheet pose-consistent scale so every animation matches grp.targetH!
        $fHeights = @($frames | ForEach-Object { $_.H } | Sort-Object)
        $sheetMaxH = $fHeights[$fHeights.Count - 1]
        $sheetMedH = $fHeights[[int][Math]::Floor($fHeights.Count / 2)]
        $act = $m.intended_action_or_animation

        if ($act -eq "death") {
            $refRawH = [Math]::Max($frames[0].H, $sheetMaxH)
        } elseif ($act -in @("jet_slam", "slam", "shockwave", "jump")) {
            $refRawH = if ($act -eq "jump") { $frames[0].H * 1.12 } else { $frames[0].H }
        } elseif ($act -in @("dodge", "land", "crouch")) {
            $refRawH = $sheetMaxH * 1.12
        } else {
            $refRawH = $sheetMedH
        }
        $sheetScale = [float]($grp.targetH / [Math]::Max(1.0, $refRawH))
        $preserveLift = ($act -in @("run", "walk", "lunge", "jump"))

        $maxFW = 0; $maxFH = 0; $maxLift = 0
        foreach ($fr in $frames) {
            if ($fr.W -gt $maxFW) { $maxFW = $fr.W }
            if ($fr.H -gt $maxFH) { $maxFH = $fr.H }
            if ($preserveLift -and ($fr.RowGroundY - $fr.OrigBottom) -gt $maxLift) { $maxLift = ($fr.RowGroundY - $fr.OrigBottom) }
        }
        $cellW = [Math]::Max($grp.minCellW, [int][Math]::Ceiling($maxFW * $sheetScale) + 20)
        $cellH = [Math]::Max($grp.cellH, [int][Math]::Ceiling(($maxFH + $maxLift) * $sheetScale) + 20)

        $rel = "sprites/$($grp.name)/$($m.assigned_asset_id).png"
        $outP = Join-Path $OutAssetsDir $rel
        [EclipseAssetProcessor]::SaveSeamStrip($frames, $sheetScale, $cellW, $cellH, $grp.anchor, $preserveLift, $outP)
        foreach ($fr in $frames) { $fr.Bmp.Dispose() }

        $atlas.sprites[$m.assigned_asset_id] = @{
            src = "assets/$rel"
            entity = $grp.name
            action = $m.intended_action_or_animation
            frames = $frames.Count
            frameWidth = $cellW
            frameHeight = $cellH
            anchorBottom = $grp.anchor
        }
    }
    Write-Output "  Sliced $($grp.name) ($($grp.indices.Count) sheets, scale=$([Math]::Round($scale, 3)))"
}

# 7. Slice VFX Sprite Sheets (grid strips + atlases)
Write-Output "Processing VFX sheets..."
$vfxGrids = @(
    @{ idx=9;   cellW=144; cellH=160; scale=0.28 },
    @{ idx=27;  cellW=128; cellH=72;  scale=0.25 },
    @{ idx=37;  cellW=160; cellH=160; scale=0.24 },
    @{ idx=55;  cellW=160; cellH=160; scale=0.24 },
    @{ idx=103; cellW=144; cellH=144; scale=0.22 },
    @{ idx=174; cellW=144; cellH=96;  scale=0.25 }
)
foreach ($vg in $vfxGrids) {
    $m = $manifestByIdx[$vg.idx]
    $rc = Parse-Grid $m.grid_hint
    $bmp = New-Object System.Drawing.Bitmap($m.original_path)
    [EclipseAssetProcessor]::RemoveCornerWatermark($bmp)
    $frames = [EclipseAssetProcessor]::DetectGridFrames($bmp, $rc[0], $rc[1])
    $rel = "vfx/$($m.assigned_asset_id).png"
    [EclipseAssetProcessor]::SaveNormalizedStrip($bmp, $frames, [float]$vg.scale, $vg.cellW, $vg.cellH, $false, (Join-Path $OutAssetsDir $rel))
    $bmp.Dispose()
    $atlas.vfx[$m.assigned_asset_id] = @{
        src = "assets/$rel"
        frames = $frames.Count
        frameWidth = $vg.cellW
        frameHeight = $vg.cellH
        mode = "strip"
    }
}

# VFX non-uniform atlases (scale to 1360x765 and detect islands for #1, #30, #159, #173, #182)
foreach ($idx in @(1, 30, 159, 173, 182)) {
    $m = $manifestByIdx[$idx]
    $rel = "vfx/$($m.assigned_asset_id).png"
    $outP = Join-Path $OutAssetsDir $rel
    [EclipseAssetProcessor]::SaveResized($m.original_path, $outP, 1360, 765, $false)
    $tmp = New-Object System.Drawing.Bitmap($outP)
    [EclipseAssetProcessor]::RemoveCornerWatermark($tmp)
    $tmp.Save($outP + ".tmp.png", [System.Drawing.Imaging.ImageFormat]::Png)
    $islands = [EclipseAssetProcessor]::DetectIslands($tmp, 400)
    $tmp.Dispose()
    Move-Item -Force ($outP + ".tmp.png") $outP
    $rects = @($islands | ForEach-Object { @{ x=$_.X; y=$_.Y; w=$_.W; h=$_.H } })
    $atlas.vfx[$m.assigned_asset_id] = @{
        src = "assets/$rel"
        mode = "atlas"
        rects = $rects
    }
}

# 8. Props, Interactive Objects, Pickups, Hazards, UI Components (high-res 2040x1148 PNG + island rects)
Write-Output "Processing high-res props, pickups, hazards, UI..."
foreach ($idx in @(8, 23, 32, 52, 62, 81, 84, 85, 105)) {
    $m = $manifestByIdx[$idx]
    $folder = if ($idx -eq 52) { "ui" } else { "props" }
    $rel = "$folder/$($m.assigned_asset_id).png"
    $outP = Join-Path $OutAssetsDir $rel
    [EclipseAssetProcessor]::SaveResized($m.original_path, $outP, 2040, 1148, $false, $false)
    $tmp = New-Object System.Drawing.Bitmap($outP)
    [EclipseAssetProcessor]::RemoveCornerWatermark($tmp)
    $islands = [EclipseAssetProcessor]::DetectIslands($tmp, 550)
    $tmp.Dispose()
    $rects = @($islands | Sort-Object Y, X | ForEach-Object { @{ x=$_.X; y=$_.Y; w=$_.W; h=$_.H } })
    if ($idx -eq 52) {
        $atlas.ui[$m.assigned_asset_id] = @{ src = "assets/$rel"; rects = $rects }
    } else {
        $atlas.props[$m.assigned_asset_id] = @{ src = "assets/$rel"; rects = $rects }
    }
}

# 9. Weapon & Equipment Icons (high-res 640x360 PNG showcase crops)
Write-Output "Processing high-res weapon showcase icons..."
$wpnCrops = @(
    @{ idx=119; name="plasma_rifle"; rect=@(1380, 320, 1280, 720) },
    @{ idx=59;  name="pulse_pistol"; rect=@(1060, 360, 1180, 700) },
    @{ idx=106; name="energy_blade"; rect=@(160,  460, 2000, 900) },
    @{ idx=160; name="emp_grenade";  rect=@(1600, 120, 960,  580) },
    @{ idx=96;  name="scanner";      rect=@(1280, 80,  1340, 760) },
    @{ idx=11;  name="hacking_tool"; rect=@(1280, 160, 1380, 860) }
)
foreach ($wc in $wpnCrops) {
    $m = $manifestByIdx[$wc.idx]
    $rel = "ui/wpn_$($wc.name).png"
    $r = $wc.rect
    $rect = New-Object System.Drawing.Rectangle($r[0], $r[1], $r[2], $r[3])
    [EclipseAssetProcessor]::SaveCrop($m.original_path, $rect, 640, 360, (Join-Path $OutAssetsDir $rel), $false)
    $atlas.ui["wpn_$($wc.name)"] = "assets/$rel"
}

$atlasJsonPath = Join-Path $OutAssetsDir "atlas.json"
$atlasJson = $atlas | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText($atlasJsonPath, $atlasJson, (New-Object System.Text.UTF8Encoding($false)))
Write-Output "Asset processing complete! Atlas saved to $atlasJsonPath"
