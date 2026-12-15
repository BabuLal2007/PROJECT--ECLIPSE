param(
    [Parameter(Mandatory=$true)][ValidateSet("scan","remove","save","restore")][string]$Action,
    [string[]]$Paths = @(),
    [string]$Root = "D:\scifi game"
)

$csPath = Join-Path $Root "scripts\GeminiCleanupEngine.cs"
$csCode = Get-Content -Path $csPath -Raw -Encoding UTF8
Add-Type -TypeDefinition $csCode -ReferencedAssemblies @("System.Drawing", "System.Web.Extensions")

switch ($Action) {
    "scan" {
        $json = [EclipseTools.GeminiCleanupEngine]::ScanAllJson($Root)
        $rep = $json | ConvertFrom-Json
        Write-Host ("Scanned={0} Detected={1} AutoClean={2} ManualReview={3} Staged={4} Deployed={5}" -f $rep.totalScanned, $rep.detectedCount, $rep.autoCleanableCount, $rep.manualReviewCount, $rep.stagedCleanedCount, $rep.deployedCleanCount)
        $rep.items | Where-Object { $_.geminiDetected } | ForEach-Object {
            Write-Host ("  [{0}] {1} ({2}x{3}) box=({4},{5},{6},{7}) conf={8} overlap={9}" -f $_.status, $_.relPath, $_.width, $_.height, $_.boxX, $_.boxY, $_.boxW, $_.boxH, $_.confidence, $_.overlapsArtwork)
        }
    }
    "remove" {
        Write-Output ([EclipseTools.GeminiCleanupEngine]::RemoveBrandingJson($Root, $Paths))
    }
    "save" {
        Write-Output ([EclipseTools.GeminiCleanupEngine]::SaveCleanedJson($Root, $Paths))
    }
    "restore" {
        Write-Output ([EclipseTools.GeminiCleanupEngine]::RestoreOriginalJson($Root, $Paths))
    }
}
