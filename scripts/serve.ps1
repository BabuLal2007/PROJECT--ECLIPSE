param(
    [int]$Port = 8080,
    [string]$Root = "D:\scifi game"
)

$cleanupCsPath = Join-Path $Root "scripts\GeminiCleanupEngine.cs"
$cleanupCs = Get-Content -Path $cleanupCsPath -Raw -Encoding UTF8

$serverCs = @"
namespace EclipseServerApp {
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using EclipseTools;

public class EclipseStaticServer {
    private static readonly object CleanupLock = new object();
    private static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024 };

    private static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        { ".html", "text/html; charset=utf-8" },
        { ".js",   "application/javascript; charset=utf-8" },
        { ".css",  "text/css; charset=utf-8" },
        { ".json", "application/json; charset=utf-8" },
        { ".png",  "image/png" },
        { ".jpg",  "image/jpeg" },
        { ".jpeg", "image/jpeg" },
        { ".wav",  "audio/wav" },
        { ".ogg",  "audio/ogg" },
        { ".mp3",  "audio/mpeg" },
        { ".svg",  "image/svg+xml" },
        { ".md",   "text/markdown; charset=utf-8" }
    };

    private class ReqPayload {
        public string[] paths { get; set; }
    }

    public static void Run(int port, string rootDir) {
        string rootFull = Path.GetFullPath(rootDir);
        var listener = new TcpListener(IPAddress.Loopback, port);
        listener.Start(128);
        Console.WriteLine("PROJECT: ECLIPSE server running at http://127.0.0.1:" + port + "/ (Cleanup API active)");
        Console.Out.Flush();

        while (true) {
            TcpClient client = listener.AcceptTcpClient();
            ThreadPool.QueueUserWorkItem(_ => Handle(client, rootFull));
        }
    }

    private static Dictionary<string, string> ParseQuery(string qs) {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrEmpty(qs)) return map;
        foreach (string part in qs.Split('&')) {
            if (string.IsNullOrEmpty(part)) continue;
            int eq = part.IndexOf('=');
            if (eq < 0) map[Uri.UnescapeDataString(part.Replace('+', ' '))] = "";
            else map[Uri.UnescapeDataString(part.Substring(0, eq).Replace('+', ' '))] = Uri.UnescapeDataString(part.Substring(eq + 1).Replace('+', ' '));
        }
        return map;
    }

    private static void SendResponse(NetworkStream stream, int code, string statusText, string contentType, byte[] body) {
        string hdr = "HTTP/1.1 " + code + " " + statusText +
            "\r\nContent-Type: " + contentType +
            "\r\nContent-Length: " + body.Length +
            "\r\nCache-Control: no-cache, no-store, must-revalidate" +
            "\r\nConnection: close\r\n\r\n";
        byte[] hdrBytes = Encoding.ASCII.GetBytes(hdr);
        stream.Write(hdrBytes, 0, hdrBytes.Length);
        if (body.Length > 0) stream.Write(body, 0, body.Length);
    }

    private static string ResolveImageVariant(string rootFull, string relPath, string variant) {
        if (string.IsNullOrWhiteSpace(relPath) || relPath.Contains("..") || Path.IsPathRooted(relPath)) return null;
        string cleanRel = relPath.Replace('\\', '/').TrimStart('/');
        string origBackup = Path.Combine(rootFull, "PROJECT_ECLIPSE_ASSETS", "originals_backup", cleanRel.Replace('/', Path.DirectorySeparatorChar));
        string stagedClean = Path.Combine(rootFull, "PROJECT_ECLIPSE_ASSETS", "cleaned", cleanRel.Replace('/', Path.DirectorySeparatorChar));
        string activeFile = Path.Combine(rootFull, cleanRel.Replace('/', Path.DirectorySeparatorChar));

        if (!Path.GetFullPath(activeFile).StartsWith(rootFull, StringComparison.OrdinalIgnoreCase)) return null;

        if (string.Equals(variant, "clean", StringComparison.OrdinalIgnoreCase)) {
            if (File.Exists(stagedClean)) return stagedClean;
            if (File.Exists(origBackup) && File.Exists(activeFile)) return activeFile;
            return null;
        }
        // orig variant always prefers untouched backup if active file was updated
        if (File.Exists(origBackup)) return origBackup;
        return File.Exists(activeFile) ? activeFile : null;
    }

    private static void Handle(TcpClient client, string rootFull) {
        try {
            client.ReceiveTimeout = 10000;
            client.SendTimeout = 15000;
            using (client)
            using (NetworkStream stream = client.GetStream()) {
                // Read raw header bytes cleanly up to \r\n\r\n so no POST body bytes are lost
                var headerMem = new MemoryStream();
                byte[] buf = new byte[4096];
                int hdrEnd = -1;
                while (headerMem.Length < 65536) {
                    int n = stream.Read(buf, 0, buf.Length);
                    if (n <= 0) break;
                    headerMem.Write(buf, 0, n);
                    byte[] arr = headerMem.GetBuffer();
                    int len = (int)headerMem.Length;
                    for (int i = Math.Max(0, len - n - 3); i <= len - 4; i++) {
                        if (arr[i] == 13 && arr[i+1] == 10 && arr[i+2] == 13 && arr[i+3] == 10) {
                            hdrEnd = i;
                            break;
                        }
                    }
                    if (hdrEnd >= 0) break;
                }
                if (hdrEnd < 0) return;

                byte[] allRead = headerMem.ToArray();
                string headerText = Encoding.ASCII.GetString(allRead, 0, hdrEnd);
                string[] lines = headerText.Split(new[] { "\r\n" }, StringSplitOptions.None);
                if (lines.Length == 0) return;
                string[] reqParts = lines[0].Split(' ');
                string method = reqParts.Length >= 1 ? reqParts[0].ToUpperInvariant() : "GET";
                string rawUrl = reqParts.Length >= 2 ? reqParts[1] : "/";

                int contentLen = 0;
                for (int i = 1; i < lines.Length; i++) {
                    if (lines[i].StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase)) {
                        int.TryParse(lines[i].Substring(15).Trim(), out contentLen);
                    }
                }

                byte[] bodyBytes = new byte[0];
                if (contentLen > 0 && contentLen <= 4 * 1024 * 1024) {
                    bodyBytes = new byte[contentLen];
                    int already = allRead.Length - (hdrEnd + 4);
                    int copyNow = Math.Min(already, contentLen);
                    if (copyNow > 0) Array.Copy(allRead, hdrEnd + 4, bodyBytes, 0, copyNow);
                    int pos = copyNow;
                    while (pos < contentLen) {
                        int n = stream.Read(bodyBytes, pos, contentLen - pos);
                        if (n <= 0) break;
                        pos += n;
                    }
                }

                string urlPath = rawUrl.Split('?')[0];
                string queryStr = rawUrl.Contains("?") ? rawUrl.Substring(rawUrl.IndexOf('?') + 1) : "";
                var qParams = ParseQuery(queryStr);

                // API Routes for Asset Cleanup Studio
                if (urlPath.StartsWith("/api/cleanup/", StringComparison.OrdinalIgnoreCase)) {
                    if (urlPath.Equals("/api/cleanup/index", StringComparison.OrdinalIgnoreCase)) {
                        string json;
                        lock (CleanupLock) { json = GeminiCleanupEngine.GetIndexJson(rootFull); }
                        SendResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json));
                    } else if (urlPath.Equals("/api/cleanup/scan", StringComparison.OrdinalIgnoreCase)) {
                        string json;
                        lock (CleanupLock) { json = GeminiCleanupEngine.ScanAllJson(rootFull); }
                        SendResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json));
                    } else if (method == "POST" && urlPath.Equals("/api/cleanup/remove", StringComparison.OrdinalIgnoreCase)) {
                        var payload = Json.Deserialize<ReqPayload>(Encoding.UTF8.GetString(bodyBytes)) ?? new ReqPayload();
                        string json;
                        lock (CleanupLock) { json = GeminiCleanupEngine.RemoveBrandingJson(rootFull, payload.paths); }
                        SendResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json));
                    } else if (method == "POST" && urlPath.Equals("/api/cleanup/save", StringComparison.OrdinalIgnoreCase)) {
                        var payload = Json.Deserialize<ReqPayload>(Encoding.UTF8.GetString(bodyBytes)) ?? new ReqPayload();
                        string json;
                        lock (CleanupLock) { json = GeminiCleanupEngine.SaveCleanedJson(rootFull, payload.paths); }
                        SendResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json));
                    } else if (method == "POST" && urlPath.Equals("/api/cleanup/restore", StringComparison.OrdinalIgnoreCase)) {
                        var payload = Json.Deserialize<ReqPayload>(Encoding.UTF8.GetString(bodyBytes)) ?? new ReqPayload();
                        string json;
                        lock (CleanupLock) { json = GeminiCleanupEngine.RestoreOriginalJson(rootFull, payload.paths); }
                        SendResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json));
                    } else if (urlPath.Equals("/api/cleanup/image", StringComparison.OrdinalIgnoreCase)) {
                        string p = qParams.ContainsKey("path") ? qParams["path"] : "";
                        string v = qParams.ContainsKey("variant") ? qParams["variant"] : "orig";
                        string imgFile = ResolveImageVariant(rootFull, p, v);
                        if (imgFile != null && File.Exists(imgFile)) {
                            string ext = Path.GetExtension(imgFile);
                            string ct = Mime.ContainsKey(ext) ? Mime[ext] : "application/octet-stream";
                            SendResponse(stream, 200, "OK", ct, File.ReadAllBytes(imgFile));
                        } else {
                            SendResponse(stream, 404, "Not Found", "text/plain", Encoding.ASCII.GetBytes("Image not found"));
                        }
                    } else if (urlPath.Equals("/api/cleanup/crop", StringComparison.OrdinalIgnoreCase)) {
                        string p = qParams.ContainsKey("path") ? qParams["path"] : "";
                        string v = qParams.ContainsKey("variant") ? qParams["variant"] : "orig";
                        string imgFile = ResolveImageVariant(rootFull, p, v);
                        if (imgFile != null && File.Exists(imgFile)) {
                            int boxX = -1, boxY = -1, boxW = 0, boxH = 0;
                            try {
                                string idxJson = GeminiCleanupEngine.GetIndexJson(rootFull);
                                var rep = Json.Deserialize<ScanReport>(idxJson);
                                string normP = p.Replace('\\', '/').TrimStart('/');
                                if (rep != null && rep.items != null) {
                                    foreach (var it in rep.items) {
                                        if (string.Equals(it.relPath, normP, StringComparison.OrdinalIgnoreCase)) {
                                            boxX = it.boxX; boxY = it.boxY; boxW = it.boxW; boxH = it.boxH;
                                            break;
                                        }
                                    }
                                }
                            } catch { }

                            using (var bmp = new Bitmap(imgFile)) {
                                int cropSize = Math.Min(Math.Min(bmp.Width, bmp.Height), 180);
                                int cx = boxX >= 0 ? (boxX + boxW / 2) : Math.Max(0, bmp.Width - cropSize / 2);
                                int cy = boxY >= 0 ? (boxY + boxH / 2) : Math.Max(0, bmp.Height - cropSize / 2);
                                int sx = Math.Max(0, Math.Min(bmp.Width - cropSize, cx - cropSize / 2));
                                int sy = Math.Max(0, Math.Min(bmp.Height - cropSize, cy - cropSize / 2));
                                using (var outBmp = new Bitmap(180, 180)) {
                                    using (var g = Graphics.FromImage(outBmp)) {
                                        g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor;
                                        g.Clear(Color.FromArgb(18, 24, 32));
                                        g.DrawImage(bmp, new Rectangle(0, 0, 180, 180), new Rectangle(sx, sy, cropSize, cropSize), GraphicsUnit.Pixel);
                                    }
                                    using (var ms = new MemoryStream()) {
                                        outBmp.Save(ms, ImageFormat.Png);
                                        SendResponse(stream, 200, "OK", "image/png", ms.ToArray());
                                    }
                                }
                            }
                        } else {
                            SendResponse(stream, 404, "Not Found", "text/plain", Encoding.ASCII.GetBytes("Image not found"));
                        }
                    } else {
                        SendResponse(stream, 404, "Not Found", "application/json", Encoding.UTF8.GetBytes("{\"error\":\"Unknown cleanup route\"}"));
                    }
                    stream.Flush();
                    return;
                }

                // Standard static file handler
                string pathOnly = Uri.UnescapeDataString(urlPath.TrimStart('/'));
                if (string.IsNullOrWhiteSpace(pathOnly)) pathOnly = "index.html";
                string fullPath = Path.GetFullPath(Path.Combine(rootFull, pathOnly.Replace('/', Path.DirectorySeparatorChar)));
                if (fullPath.StartsWith(rootFull, StringComparison.OrdinalIgnoreCase) && File.Exists(fullPath)) {
                    string ext = Path.GetExtension(fullPath);
                    string ct = Mime.ContainsKey(ext) ? Mime[ext] : "application/octet-stream";
                    SendResponse(stream, 200, "OK", ct, File.ReadAllBytes(fullPath));
                } else {
                    SendResponse(stream, 404, "Not Found", "text/plain", Encoding.ASCII.GetBytes("Not Found"));
                }
                stream.Flush();
            }
        } catch {
            // Ignore dropped/speculative client sockets cleanly
        }
    }
}
}
"@

Add-Type -TypeDefinition ($cleanupCs + "`r`n" + $serverCs) -ReferencedAssemblies @("System.Drawing", "System.Web.Extensions")
[EclipseServerApp.EclipseStaticServer]::Run($Port, $Root)
