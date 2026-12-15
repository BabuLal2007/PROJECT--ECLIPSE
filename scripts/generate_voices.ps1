param(
    [string]$ProjectRoot = "D:\scifi game"
)

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
function Await($WinRtTask, $ResultType) {
    $netTask = $asTaskGeneric.MakeGenericMethod($ResultType).Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}

$csharp = @"
using System;
using System.IO;
using System.Collections.Generic;

public class VoiceDspProcessor {
    public class ClipStats {
        public double DurationSec;
        public double PeakDb;
        public double RmsDb;
        public int SampleRate;
        public int Bytes;
    }

    public static ClipStats ProcessWav(byte[] rawWav, string charId, string emotion, string outPath) {
        // Parse standard PCM RIFF WAV header from WinRT SpeechSynthesisStream
        if (rawWav.Length < 44) throw new Exception("WAV too short: " + rawWav.Length);
        int channels = BitConverter.ToInt16(rawWav, 22);
        int sampleRate = BitConverter.ToInt32(rawWav, 24);
        int bitsPerSample = BitConverter.ToInt16(rawWav, 34);
        int pos = 12;
        int dataStart = 44, dataLen = rawWav.Length - 44;
        while (pos + 8 <= rawWav.Length) {
            string chunkId = System.Text.Encoding.ASCII.GetString(rawWav, pos, 4);
            int chunkSize = BitConverter.ToInt32(rawWav, pos + 4);
            if (chunkId == "data") {
                dataStart = pos + 8;
                dataLen = Math.Min(chunkSize, rawWav.Length - dataStart);
                break;
            }
            pos += 8 + chunkSize + (chunkSize % 2);
        }

        int frameBytes = channels * (bitsPerSample / 8);
        int sampleCount = dataLen / frameBytes;
        double[] mono = new double[sampleCount];
        for (int i = 0; i < sampleCount; i++) {
            short s16 = BitConverter.ToInt16(rawWav, dataStart + i * frameBytes);
            mono[i] = s16 / 32768.0;
        }

        // Trim leading/trailing silence (keep 60ms cushion)
        int pad = (int)(sampleRate * 0.06);
        int first = 0, last = sampleCount - 1;
        while (first < sampleCount && Math.Abs(mono[first]) < 0.008) first++;
        while (last > first && Math.Abs(mono[last]) < 0.008) last--;
        first = Math.Max(0, first - pad);
        last = Math.Min(sampleCount - 1, last + pad);
        if (last <= first) { first = 0; last = sampleCount - 1; }

        int n = last - first + 1;
        double[] buf = new double[n];
        Array.Copy(mono, first, buf, 0, n);

        // Character-specific acoustic & age sculpting:
        if (charId == "darius") {
            // Senior military baritone: warm low-shelf chest resonance (+32% <240Hz)
            double lp = 0;
            double alpha = 2.0 * Math.PI * 240.0 / (sampleRate + 2.0 * Math.PI * 240.0);
            for (int i = 0; i < n; i++) {
                lp += alpha * (buf[i] - lp);
                buf[i] = buf[i] * 0.92 + lp * 0.38;
            }
        } else if (charId == "voss") {
            // Mature clinical director: clean highpass (tighter analytical timbre) + subtle crisp sheen
            double lp = 0;
            double alpha = 2.0 * Math.PI * 190.0 / (sampleRate + 2.0 * Math.PI * 190.0);
            for (int i = 0; i < n; i++) {
                lp += alpha * (buf[i] - lp);
                buf[i] = (buf[i] - lp) * 1.12;
            }
        } else if (charId == "architect") {
            // Ageless cybernetic AI: 48 Hz subtle harmonic ring modulation + 21 ms metallic chorus + 68 ms chamber tail
            int d1 = (int)(sampleRate * 0.021);
            int d2 = (int)(sampleRate * 0.068);
            double[] ai = new double[n];
            for (int i = 0; i < n; i++) {
                double t = (double)i / sampleRate;
                double ring = 0.86 + 0.14 * Math.Sin(2.0 * Math.PI * 48.0 * t);
                double dry = buf[i] * ring;
                double c1 = (i >= d1) ? buf[i - d1] * 0.34 : 0.0;
                double c2 = (i >= d2) ? buf[i - d2] * 0.22 : 0.0;
                ai[i] = dry * 0.85 + c1 + c2;
            }
            buf = ai;
        }

        // Normalize cleanly to -1.2 dBFS (target peak = 0.87) with soft limiter safety
        double peak = 0;
        double sumSq = 0;
        for (int i = 0; i < n; i++) {
            double a = Math.Abs(buf[i]);
            if (a > peak) peak = a;
        }
        double gain = (peak > 1e-4) ? (0.87 / peak) : 1.0;
        byte[] pcmOut = new byte[44 + n * 2];
        double outPeak = 0;
        for (int i = 0; i < n; i++) {
            double v = Math.Max(-0.98, Math.Min(0.98, buf[i] * gain));
            if (Math.Abs(v) > outPeak) outPeak = Math.Abs(v);
            sumSq += v * v;
            short s16 = (short)Math.Round(v * 32767.0);
            pcmOut[44 + i * 2] = (byte)(s16 & 0xff);
            pcmOut[44 + i * 2 + 1] = (byte)((s16 >> 8) & 0xff);
        }

        // Write clean 16-bit mono PCM WAV header
        int dataBytes = n * 2;
        using (var ms = new MemoryStream(pcmOut, 0, 44, true))
        using (var bw = new BinaryWriter(ms)) {
            bw.Write(System.Text.Encoding.ASCII.GetBytes("RIFF"));
            bw.Write(36 + dataBytes);
            bw.Write(System.Text.Encoding.ASCII.GetBytes("WAVE"));
            bw.Write(System.Text.Encoding.ASCII.GetBytes("fmt "));
            bw.Write(16);
            bw.Write((short)1);
            bw.Write((short)1);
            bw.Write(sampleRate);
            bw.Write(sampleRate * 2);
            bw.Write((short)2);
            bw.Write((short)16);
            bw.Write(System.Text.Encoding.ASCII.GetBytes("data"));
            bw.Write(dataBytes);
        }

        Directory.CreateDirectory(Path.GetDirectoryName(outPath));
        File.WriteAllBytes(outPath, pcmOut);

        double rms = Math.Sqrt(sumSq / Math.Max(1, n));
        return new ClipStats {
            DurationSec = Math.Round((double)n / sampleRate, 3),
            PeakDb = Math.Round(20.0 * Math.Log10(Math.Max(1e-6, outPeak)), 2),
            RmsDb = Math.Round(20.0 * Math.Log10(Math.Max(1e-6, rms)), 2),
            SampleRate = sampleRate,
            Bytes = pcmOut.Length
        };
    }
}
"@
Add-Type -TypeDefinition $csharp

$dbPath = Join-Path $ProjectRoot "CHARACTER_DIALOGUE_DATABASE.json"
$db = Get-Content $dbPath -Raw | ConvertFrom-Json

$allVoices = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices
$voiceMap = @{}
foreach ($v in $allVoices) {
    if ($v.DisplayName -match 'David') { $voiceMap['david'] = $v }
    elseif ($v.DisplayName -match 'Mark') { $voiceMap['mark'] = $v }
    elseif ($v.DisplayName -match 'Zira') { $voiceMap['zira'] = $v }
}

$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer

function Escape-Xml([string]$s) {
    return $s.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("'", "&apos;").Replace('"', "&quot;")
}

function Get-Prosody([string]$charId, [string]$emotion) {
    # WinRT Options.AudioPitch: [0.0..2.0, 1.0=normal], Options.SpeakingRate: [0.5..6.0, 1.0=normal]
    $pitch = 1.0; $rate = 1.0; $vKey = "david"
    switch ($charId) {
        "kael" {
            # Male Age 29 — energetic, crisp young adult recon specialist (David)
            $vKey = "david"; $pitch = 1.03; $rate = 1.03
            if ($emotion -eq "intense") { $pitch = 1.08; $rate = 1.09 }
            elseif ($emotion -eq "concerned") { $pitch = 0.99; $rate = 0.98 }
        }
        "lena" {
            # Female Adult Scientist (Zira)
            $vKey = "zira"; $pitch = 0.98; $rate = 1.00
            if ($emotion -eq "concerned") { $pitch = 1.06; $rate = 1.06 }
            elseif ($emotion -eq "intense") { $pitch = 1.10; $rate = 1.07 }
        }
        "darius" {
            # Senior Military Commander — deep chest baritone (Mark)
            $vKey = "mark"; $pitch = 0.88; $rate = 0.91
            if ($emotion -eq "intense") { $pitch = 0.92; $rate = 0.98 }
            elseif ($emotion -eq "concerned") { $pitch = 0.85; $rate = 0.85 }
        }
        "voss" {
            # Mature Calculating Colony Director — distinct crisp cadence (Mark higher/tight)
            $vKey = "mark"; $pitch = 1.07; $rate = 0.95
            if ($emotion -eq "intense") { $pitch = 1.11; $rate = 1.01 }
            elseif ($emotion -eq "concerned") { $pitch = 1.03; $rate = 0.92 }
        }
        "architect" {
            # Ageless Ancient Varyn AI — deep + C# vocoder ring & chamber chorus (Mark low)
            $vKey = "mark"; $pitch = 0.78; $rate = 0.88
            if ($emotion -eq "intense") { $pitch = 0.81; $rate = 0.92 }
            elseif ($emotion -eq "concerned") { $pitch = 0.75; $rate = 0.84 }
        }
    }
    return @{ vKey = $vKey; pitch = $pitch; rate = $rate }
}

$manifestClips = @()
$idx = 0
foreach ($line in $db.lines) {
    $idx++
    $p = Get-Prosody $line.char $line.emotion
    $synth.Voice = $voiceMap[$p.vKey]
    $synth.Options.AudioPitch = [double]$p.pitch
    $synth.Options.SpeakingRate = [double]$p.rate
    # Replace clean tactical brackets like [T], [2 / Q] so spoken audio reads naturally
    $spoken = ($line.textEn -replace '\[[^\]]+\]', '') -replace '//', ', '

    $stream = Await ($synth.SynthesizeTextToStreamAsync($spoken)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $size = [uint32]$stream.Size
    $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
    $null = Await ($reader.LoadAsync($size)) ([uint32])
    $rawBytes = New-Object byte[] $size
    $reader.ReadBytes($rawBytes)
    $reader.Dispose()
    $stream.Dispose()

    $outPath = Join-Path $ProjectRoot ($line.wavPath -replace '/', '\')
    $st = [VoiceDspProcessor]::ProcessWav($rawBytes, $line.char, $line.emotion, $outPath)

    $manifestClips += [ordered]@{
        id = $line.id
        char = $line.char
        characterName = $line.characterName
        gender = $line.gender
        ageSpec = $line.ageSpec
        voiceBase = $synth.Voice.DisplayName
        emotion = $line.emotion
        prosody = "pitch=$($p.pitch), rate=$($p.rate)x"
        src = $line.wavPath
        durationSec = $st.DurationSec
        sampleRate = $st.SampleRate
        bytes = $st.Bytes
        peakDb = $st.PeakDb
        rmsDb = $st.RmsDb
        verified = ($st.Bytes -gt 2000 -and $st.PeakDb -le 0.0 -and $st.RmsDb -gt -45.0)
    }
}

$manifest = [ordered]@{
    project = "PROJECT: ECLIPSE"
    generatedAt = (Get-Date).ToString("o")
    generator = "WinRT OneCore TTS (David/Mark/Zira) + C# DSP Character Sculptor"
    totalVoiceClips = $manifestClips.Count
    verifiedCount = ($manifestClips | Where-Object { $_.verified }).Count
    clips = $manifestClips
}
$manifestPath = Join-Path $ProjectRoot "AUDIO_ASSET_MANIFEST.json"
[System.IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 5), (New-Object System.Text.UTF8Encoding($false)))
Write-Output "Generated $($manifestClips.Count) WAV voice clips ($($manifest.verifiedCount)/$($manifestClips.Count) verified). Manifest: $manifestPath"
