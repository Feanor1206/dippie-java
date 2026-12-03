[CmdletBinding()]
param(
    [switch]$Stop,
    [switch]$Reset,
    [switch]$NoDesktop,
    [switch]$NoBrowser,
    [int]$Port = 0,
    [string]$DataDir = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

try {
    [Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
} catch {
}

$root = Split-Path -Parent $PSScriptRoot

# Maven cần đường dẫn không chứa các ký tự đặc biệt của cmd.
function Get-MavenSafeRoot {
    param([string]$ProjectRoot)
    if ($ProjectRoot -notmatch '[()&!%^]') {
        return $ProjectRoot
    }
    $hashBytes = [System.Security.Cryptography.SHA1]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($ProjectRoot.ToLowerInvariant()))
    $shortHash = -join ($hashBytes[0..5] | ForEach-Object { $_.ToString("x2") })
    $linkParent = Join-Path $env:LOCALAPPDATA "Dippie\links"
    $linkPath = Join-Path $linkParent ("dippie-" + $shortHash)
    New-Item -ItemType Directory -Force -Path $linkParent | Out-Null
    $existing = Get-Item -LiteralPath $linkPath -Force -ErrorAction SilentlyContinue
    if ($existing) {
        $currentTarget = @($existing.Target)[0]
        if ($currentTarget -and ($currentTarget.TrimEnd('\') -ieq $ProjectRoot.TrimEnd('\'))) {
            return $linkPath
        }
        cmd.exe /c rmdir "$linkPath" | Out-Null
    }
    New-Item -ItemType Junction -Path $linkPath -Target $ProjectRoot | Out-Null
    return $linkPath
}

$mavenRoot = Get-MavenSafeRoot -ProjectRoot $root
$toolsDir = Join-Path $root ".tools"
$runDir = Join-Path $toolsDir "run"
$tmpDir = Join-Path $toolsDir "tmp"
$pidFile = Join-Path $runDir "pids.json"
$frontendLog = Join-Path $runDir "frontend.log"
$backendLog = Join-Path $runDir "backend.log"
$desktopLog = Join-Path $runDir "desktop.log"
$defaultDataDir = Join-Path $root "target\dippie-java"
$psExe = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
if (-not (Test-Path -LiteralPath $psExe -PathType Leaf)) {
    $psExe = "powershell.exe"
}

$catalogNames = @("jadoo", "larva", "ori", "doraemon", "trang_quynh", "peppa_pig")
$adoptiumJdk21Url = "https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse"
$nodeIndexUrl = "https://nodejs.org/dist/index.json"
$minimumNodeVersion = [version]"22.12.0"
$nodeFallbackVersion = "v22.15.0"

function Enable-TlsModern {
    try {
        $protocols = [Net.SecurityProtocolType]::Tls12
        if ([Enum]::GetNames([Net.SecurityProtocolType]) -contains "Tls13") {
            $protocols = $protocols -bor [Net.SecurityProtocolType]::Tls13
        }
        [Net.ServicePointManager]::SecurityProtocol = $protocols
    } catch {
    }
}

function ConvertTo-PsSingleQuoted {
    param([string]$Value)
    if ($null -eq $Value) { return "''" }
    return "'" + ($Value -replace "'", "''") + "'"
}

function Invoke-ProcessCapture {
    param(
        [string]$FilePath,
        [string]$Arguments,
        [int]$TimeoutMs = 15000
    )

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $FilePath
    $psi.Arguments = $Arguments
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    try {
        if (-not $proc.Start()) {
            return $null
        }
        $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
        $stderrTask = $proc.StandardError.ReadToEndAsync()
        if (-not $proc.WaitForExit($TimeoutMs)) {
            try { $proc.Kill() } catch { }
            return $null
        }
        $stdout = $stdoutTask.GetAwaiter().GetResult()
        $stderr = $stderrTask.GetAwaiter().GetResult()
        return [PSCustomObject]@{
            ExitCode = $proc.ExitCode
            StdOut   = $stdout
            StdErr   = $stderr
            Combined = "$stdout`n$stderr"
        }
    } catch {
        return $null
    } finally {
        $proc.Dispose()
    }
}

function Get-JavaCandidateInfo {
    param([string]$JavaExePath)

    if ([string]::IsNullOrWhiteSpace($JavaExePath) -or -not (Test-Path -LiteralPath $JavaExePath -PathType Leaf)) {
        return $null
    }

    $res = Invoke-ProcessCapture -FilePath $JavaExePath -Arguments "-XshowSettings:properties -version" -TimeoutMs 15000
    if ($null -eq $res -or $res.ExitCode -ne 0) {
        return $null
    }

    $major = 0
    $versionText = ""
    $javaHome = ""

    if ($res.Combined -match "(?m)^\s*java\.home\s*=\s*(.+?)\s*$") {
        $javaHome = $Matches[1].Trim()
    }
    if ($res.Combined -match "(?m)^\s*java\.version\s*=\s*(.+?)\s*$") {
        $versionText = $Matches[1].Trim()
    } elseif ($res.Combined -match 'version\s+"([^"]+)"') {
        $versionText = $Matches[1].Trim()
    }

    if ($versionText -match "^1\.(\d+)") {
        $major = [int]$Matches[1]
    } elseif ($versionText -match "^(\d+)") {
        $major = [int]$Matches[1]
    }

    if ($major -lt 21 -or [string]::IsNullOrWhiteSpace($javaHome)) {
        return $null
    }

    # Cần đủ JDK (có javac) để Maven biên dịch backend và app desktop.
    $javacExe = Join-Path $javaHome "bin\javac.exe"
    if (-not (Test-Path -LiteralPath $javacExe -PathType Leaf)) {
        return $null
    }

    return [PSCustomObject]@{
        JavaHome = $javaHome
        Version  = $versionText
        Major    = $major
    }
}

function Invoke-FileDownload {
    param(
        [string]$Url,
        [string]$Destination,
        [string]$Label
    )

    Enable-TlsModern
    $parent = Split-Path -Parent $Destination
    if (-not (Test-Path -LiteralPath $parent -PathType Container)) {
        New-Item -ItemType Directory -Path $parent -Force | Out-Null
    }
    if (Test-Path -LiteralPath $Destination -PathType Leaf) {
        Remove-Item -LiteralPath $Destination -Force -ErrorAction SilentlyContinue
    }

    $curlCmd = Get-Command "curl.exe" -ErrorAction SilentlyContinue
    if ($null -ne $curlCmd) {
        & $curlCmd.Source -fL --retry 3 --retry-delay 2 --connect-timeout 30 --progress-bar -o $Destination $Url
        if ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath $Destination -PathType Leaf) -and (Get-Item -LiteralPath $Destination).Length -gt 0) {
            return
        }
        Remove-Item -LiteralPath $Destination -Force -ErrorAction SilentlyContinue
    }

    $prevProgress = $ProgressPreference
    try {
        $ProgressPreference = "SilentlyContinue"
        Invoke-WebRequest -Uri $Url -OutFile $Destination -UseBasicParsing -TimeoutSec 600
    } catch {
        throw "Không thể tải $Label từ mạng ($Url). Kiểm tra kết nối Internet hoặc phần mềm diệt virus. Chi tiết: $($_.Exception.Message)"
    } finally {
        $ProgressPreference = $prevProgress
    }

    if (-not (Test-Path -LiteralPath $Destination -PathType Leaf) -or (Get-Item -LiteralPath $Destination).Length -eq 0) {
        throw "Tệp tải về cho $Label bị trống hoặc không hoàn chỉnh."
    }
}

function Expand-ZipClean {
    param(
        [string]$ZipPath,
        [string]$ExtractDir
    )

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    if (Test-Path -LiteralPath $ExtractDir) {
        Remove-Item -LiteralPath $ExtractDir -Recurse -Force
    }
    New-Item -ItemType Directory -Path $ExtractDir -Force | Out-Null
    [System.IO.Compression.ZipFile]::ExtractToDirectory($ZipPath, $ExtractDir)
}

function Ensure-Jdk21 {

    if (-not [string]::IsNullOrWhiteSpace($env:JAVA_HOME)) {
        $candidate = Get-JavaCandidateInfo -JavaExePath (Join-Path $env:JAVA_HOME "bin\java.exe")
        if ($null -ne $candidate) {
            return $candidate.JavaHome
        }
    }

    $pathJava = Get-Command "java.exe" -ErrorAction SilentlyContinue
    if ($null -ne $pathJava) {
        $candidate = Get-JavaCandidateInfo -JavaExePath $pathJava.Source
        if ($null -ne $candidate) {
            return $candidate.JavaHome
        }
    }

    $localJdkDir = Join-Path $toolsDir "jdk"
    if (Test-Path -LiteralPath $localJdkDir -PathType Container) {
        $candidate = Get-JavaCandidateInfo -JavaExePath (Join-Path $localJdkDir "bin\java.exe")
        if ($null -ne $candidate) {
            return $candidate.JavaHome
        }
        Remove-Item -LiteralPath $localJdkDir -Recurse -Force -ErrorAction SilentlyContinue
    }

    $zipPath = Join-Path $tmpDir "temurin-jdk21-win-x64.zip"
    $extractDir = Join-Path $tmpDir "jdk-extract"

    try {
        Invoke-FileDownload -Url $adoptiumJdk21Url -Destination $zipPath -Label "Eclipse Temurin JDK 21"
        Expand-ZipClean -ZipPath $zipPath -ExtractDir $extractDir

        $javacFile = Get-ChildItem -LiteralPath $extractDir -Recurse -Filter "javac.exe" -File | Select-Object -First 1
        if ($null -eq $javacFile) {
            throw "Gói JDK tải về không chứa tệp bin\javac.exe."
        }
        $extractedJdkRoot = Split-Path -Parent (Split-Path -Parent $javacFile.FullName)

        if (Test-Path -LiteralPath $localJdkDir) {
            Remove-Item -LiteralPath $localJdkDir -Recurse -Force
        }
        Move-Item -LiteralPath $extractedJdkRoot -Destination $localJdkDir

        $verified = Get-JavaCandidateInfo -JavaExePath (Join-Path $localJdkDir "bin\java.exe")
        if ($null -eq $verified) {
            throw "Đã giải nén JDK vào '$localJdkDir' nhưng không chạy kiểm tra được."
        }

        return $verified.JavaHome
    } finally {
        Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $extractDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Get-NodeCandidateDir {
    param([string]$NodeExePath)

    if ([string]::IsNullOrWhiteSpace($NodeExePath) -or -not (Test-Path -LiteralPath $NodeExePath -PathType Leaf)) {
        return $null
    }

    $res = Invoke-ProcessCapture -FilePath $NodeExePath -Arguments "-v" -TimeoutMs 10000
    if ($null -eq $res -or $res.ExitCode -ne 0) {
        return $null
    }

    if ($res.StdOut.Trim() -match "^v(\d+\.\d+\.\d+)$" -and [version]$Matches[1] -ge $minimumNodeVersion) {
        $nodeDir = Split-Path -Parent $NodeExePath
        if (Test-Path -LiteralPath (Join-Path $nodeDir "npm.cmd") -PathType Leaf) {
            return $nodeDir
        }
    }
    return $null
}

function Get-NodeLtsDownloadInfo {
    Enable-TlsModern
    try {
        $prevProgress = $ProgressPreference
        $ProgressPreference = "SilentlyContinue"
        try {
            $releases = Invoke-RestMethod -Uri $nodeIndexUrl -TimeoutSec 20
        } finally {
            $ProgressPreference = $prevProgress
        }
        foreach ($entry in $releases) {
            if ($entry.lts -and ($entry.files -contains "win-x64-zip")) {
                if ($entry.version -match "^v(\d+\.\d+\.\d+)$" -and [version]$Matches[1] -ge $minimumNodeVersion) {
                    $ver = [string]$entry.version
                    return [PSCustomObject]@{
                        Version = $ver
                        Url     = "https://nodejs.org/dist/$ver/node-$ver-win-x64.zip"
                    }
                }
            }
        }
    } catch {
    }

    return [PSCustomObject]@{
        Version = $nodeFallbackVersion
        Url     = "https://nodejs.org/dist/$nodeFallbackVersion/node-$nodeFallbackVersion-win-x64.zip"
    }
}

function Ensure-FrontendDist {
    $frontendDir = Join-Path $root "frontend"
    $indexHtml = Join-Path $frontendDir "dist\index.html"

    $build = Get-Item -LiteralPath $indexHtml -ErrorAction SilentlyContinue
    if ($build) {
        $inputs = @("app", "assets", "components", "features", "lib", "public", "types", "index.html",
                    "package.json", "package-lock.json", "postcss.config.mjs", "tailwind.config.ts", "vite.config.ts") |
            ForEach-Object { Join-Path $frontendDir $_ } |
            Where-Object { Test-Path -LiteralPath $_ }
        $changed = Get-ChildItem -LiteralPath $inputs -Recurse |
            Where-Object { $_.LastWriteTimeUtc -gt $build.LastWriteTimeUtc } |
            Select-Object -First 1
        if (-not $changed) {
            return
        }
    }

    $nodeDir = $null
    $pathNode = Get-Command "node.exe" -ErrorAction SilentlyContinue
    if ($null -ne $pathNode) {
        $nodeDir = Get-NodeCandidateDir -NodeExePath $pathNode.Source
    }

    $localNodeDir = Join-Path $toolsDir "node"
    if ($null -eq $nodeDir -and (Test-Path -LiteralPath $localNodeDir -PathType Container)) {
        $nodeDir = Get-NodeCandidateDir -NodeExePath (Join-Path $localNodeDir "node.exe")
    }

    if ($null -eq $nodeDir) {
        $dlInfo = Get-NodeLtsDownloadInfo
        $zipPath = Join-Path $tmpDir "node-lts-win-x64.zip"
        $extractDir = Join-Path $tmpDir "node-extract"
        try {
            Invoke-FileDownload -Url $dlInfo.Url -Destination $zipPath -Label "Node.js $($dlInfo.Version)"
            Expand-ZipClean -ZipPath $zipPath -ExtractDir $extractDir

            $nodeExe = Get-ChildItem -LiteralPath $extractDir -Recurse -Filter "node.exe" -File | Select-Object -First 1
            if ($null -eq $nodeExe) {
                throw "Gói Node.js tải về không chứa node.exe."
            }
            $extractedNodeRoot = Split-Path -Parent $nodeExe.FullName
            if (Test-Path -LiteralPath $localNodeDir) {
                Remove-Item -LiteralPath $localNodeDir -Recurse -Force
            }
            Move-Item -LiteralPath $extractedNodeRoot -Destination $localNodeDir
            $nodeDir = Get-NodeCandidateDir -NodeExePath (Join-Path $localNodeDir "node.exe")
            if ($null -eq $nodeDir) {
                throw "Không chạy được Node.js."
            }
        } finally {
            Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
            Remove-Item -LiteralPath $extractDir -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    $env:PATH = "$nodeDir;$env:PATH"
    $npmCmd = Join-Path $nodeDir "npm.cmd"

    Push-Location -LiteralPath $frontendDir
    try {
        & $npmCmd ci *> $frontendLog
        if ($LASTEXITCODE -ne 0) {
            throw "npm ci thất bại. Xem $frontendLog"
        }

        & $npmCmd run build *>> $frontendLog
        if ($LASTEXITCODE -ne 0) {
            throw "Build giao diện thất bại. Xem $frontendLog"
        }
    } finally {
        Pop-Location
    }

    if (-not (Test-Path -LiteralPath $indexHtml -PathType Leaf)) {
        throw "Thiếu frontend\dist\index.html"
    }
}

function Test-TcpPortFree {
    param([int]$PortNumber)

    try {
        $listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
        foreach ($ep in $listeners) {
            if ($ep.Port -eq $PortNumber) {
                return $false
            }
        }
    } catch {
    }

    $tcp = $null
    try {
        $tcp = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $PortNumber)
        $tcp.Start()
        $tcp.Stop()
        return $true
    } catch {
        return $false
    } finally {
        if ($null -ne $tcp) {
            try { $tcp.Stop() } catch { }
        }
    }
}

function Select-FreePort {
    param([int]$PreferredPort)

    $start = if ($PreferredPort -gt 0) { $PreferredPort } else { 3000 }
    for ($p = $start; $p -lt ($start + 100); $p++) {
        if (Test-TcpPortFree -PortNumber $p) {
            return $p
        }
    }
    throw "Không tìm được cổng trống trong khoảng $start..$($start + 99)."
}

function Read-PidState {
    if (-not (Test-Path -LiteralPath $pidFile -PathType Leaf)) {
        return $null
    }
    try {
        return Get-Content -LiteralPath $pidFile -Raw -Encoding UTF8 | ConvertFrom-Json
    } catch {
        return $null
    }
}

function Save-PidState {
    param($StateObject)

    if (-not (Test-Path -LiteralPath $runDir -PathType Container)) {
        New-Item -ItemType Directory -Path $runDir -Force | Out-Null
    }
    $json = $StateObject | ConvertTo-Json -Depth 4
    [System.IO.File]::WriteAllText($pidFile, $json, [System.Text.UTF8Encoding]::new($false))
}

function Stop-TrackedProcess {
    param(
        [int]$ProcessId,
        [string]$ExpectedStartUtc
    )

    if ($ProcessId -le 0) {
        return $false
    }

    $proc = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
    if ($null -eq $proc) {
        return $false
    }

    # Đối chiếu giờ khởi tạo để không dừng nhầm tiến trình khác dùng lại PID cũ.
    if (-not [string]::IsNullOrWhiteSpace($ExpectedStartUtc)) {
        try {
            $recorded = [DateTime]::Parse($ExpectedStartUtc).ToUniversalTime()
            $actual = $proc.StartTime.ToUniversalTime()
            if ([Math]::Abs(($actual - $recorded).TotalSeconds) -gt 5) {
                return $false
            }
        } catch {
        }
    }

    $killRes = Invoke-ProcessCapture -FilePath "taskkill.exe" -Arguments "/T /F /PID $ProcessId" -TimeoutMs 10000
    return $null -ne $killRes -and $killRes.ExitCode -eq 0
}

function Stop-Dippie {
    param([switch]$Quiet)

    $state = Read-PidState
    if ($null -eq $state) {
        if (-not $Quiet) { Write-Host "Dippie chưa chạy." }
        return
    }

    $stoppedAny = $false
    if ($state.PSObject.Properties["desktopPid"] -and $state.desktopPid) {
        $startStr = if ($state.PSObject.Properties["desktopStartUtc"]) { [string]$state.desktopStartUtc } else { "" }
        if (Stop-TrackedProcess -ProcessId ([int]$state.desktopPid) -ExpectedStartUtc $startStr) {
            $stoppedAny = $true
        }
    }
    if ($state.PSObject.Properties["backendPid"] -and $state.backendPid) {
        $startStr = if ($state.PSObject.Properties["backendStartUtc"]) { [string]$state.backendStartUtc } else { "" }
        if (Stop-TrackedProcess -ProcessId ([int]$state.backendPid) -ExpectedStartUtc $startStr) {
            $stoppedAny = $true
            Start-Sleep -Milliseconds 400
        }
    }
    if ($state.PSObject.Properties["backendJavaPid"] -and $state.backendJavaPid) {
        $startStr = if ($state.PSObject.Properties["backendJavaStartUtc"]) { [string]$state.backendJavaStartUtc } else { "" }
        if (Stop-TrackedProcess -ProcessId ([int]$state.backendJavaPid) -ExpectedStartUtc $startStr) {
            $stoppedAny = $true
        }
    }

    Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
    if (-not $Quiet) {
        if ($stoppedAny) { Write-Host "Dippie đã dừng." }
        else { Write-Host "Dippie chưa chạy." }
    }
}

function Reset-DippieData {
    $targetDataDir = if (-not [string]::IsNullOrWhiteSpace($DataDir)) { $DataDir } else { $defaultDataDir }
    if (-not (Test-Path -LiteralPath $targetDataDir)) {
        Write-Host "Chưa có dữ liệu demo."
        return
    }

    $answer = Read-Host "Xóa dữ liệu demo tại '$targetDataDir'? (Y/N)"
    if ($answer -notin @("y", "Y", "yes", "YES", "c", "C", "co", "CO", "có", "CÓ")) {
        Write-Host "Đã hủy."
        return
    }

    # Dừng máy chủ do trình khởi chạy mở trước khi xóa tệp H2 đang bị khóa.
    if (Test-Path -LiteralPath $pidFile -PathType Leaf) {
        Stop-Dippie -Quiet
        Start-Sleep -Seconds 1
    }

    Remove-Item -LiteralPath $targetDataDir -Recurse -Force
    Write-Host "Đã đặt lại dữ liệu demo."
}

function Find-ListeningPid {
    param([int]$PortNumber)

    try {
        $conn = Get-NetTCPConnection -LocalPort $PortNumber -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($null -ne $conn -and $conn.OwningProcess -gt 0) {
            return [int]$conn.OwningProcess
        }
    } catch {
    }
    return 0
}

function Get-ProcessStartUtcString {
    param([int]$ProcessId)

    if ($ProcessId -le 0) { return "" }
    try {
        $proc = Get-Process -Id $ProcessId -ErrorAction Stop
        return $proc.StartTime.ToUniversalTime().ToString("o")
    } catch {
        return ""
    }
}

function Write-BackendRunnerScript {
    param(
        [string]$ScriptOutPath,
        [string]$JavaHomePath,
        [int]$SelectedPort,
        [string]$LogFilePath,
        [string]$CustomDataDir
    )

    $startJavaPath = Join-Path $mavenRoot "start-java.ps1"
    $springbootDir = Join-Path $mavenRoot "backend\springboot"
    $mvnwPath = Join-Path $springbootDir "mvnw.cmd"

    $lines = @(
        '$ErrorActionPreference = "Continue"'
        'try {'
        '    [Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)'
        '    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)'
        '    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)'
        '    & "$env:SystemRoot\System32\chcp.com" 65001 | Out-Null'
        '} catch {'
        '}'
        ('$env:JAVA_HOME = {0}' -f (ConvertTo-PsSingleQuoted $JavaHomePath))
        '$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"'
        ('$env:PORT = {0}' -f (ConvertTo-PsSingleQuoted "$SelectedPort"))
        ('$logPath = {0}' -f (ConvertTo-PsSingleQuoted $LogFilePath))
        ('$psExe = {0}' -f (ConvertTo-PsSingleQuoted $psExe))
        ('$fs = [System.IO.FileStream]::new($logPath, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write, [System.IO.FileShare]::ReadWrite)')
        '$writer = New-Object System.IO.StreamWriter($fs, [System.Text.UTF8Encoding]::new($false))'
        '$writer.AutoFlush = $true'
        '$exitCode = 0'
        'try {'
    )

    if ([string]::IsNullOrWhiteSpace($CustomDataDir)) {
        $lines += @(
            ('    $startJava = {0}' -f (ConvertTo-PsSingleQuoted $startJavaPath))
            '    & $psExe -NoProfile -ExecutionPolicy Bypass -File $startJava -Profile demo 2>&1 | ForEach-Object {'
            '        $writer.WriteLine("$_")'
            '    }'
            '    $exitCode = $LASTEXITCODE'
        )
    } else {
        # start-java.ps1 dùng thư mục dữ liệu mặc định.
        $lines += @(
            '    $env:SPRING_PROFILES_ACTIVE = "demo"'
            ('    $env:DIPPIE_DATA_DIR = {0}' -f (ConvertTo-PsSingleQuoted $CustomDataDir))
            ('    $springbootDir = {0}' -f (ConvertTo-PsSingleQuoted $springbootDir))
            ('    $mvnw = {0}' -f (ConvertTo-PsSingleQuoted $mvnwPath))
            '    Push-Location -LiteralPath $springbootDir'
            '    try {'
            '        & $mvnw -q -Pdemo spring-boot:run "-Dspring-boot.run.profiles=demo" 2>&1 | ForEach-Object {'
            '            $writer.WriteLine("$_")'
            '        }'
            '        $exitCode = $LASTEXITCODE'
            '    } finally {'
            '        Pop-Location'
            '    }'
        )
    }

    $lines += @(
        '} finally {'
        '    $writer.Dispose()'
        '    $fs.Dispose()'
        '}'
        'exit $exitCode'
    )

    $content = ($lines -join "`r`n") + "`r`n"
    [System.IO.File]::WriteAllText($ScriptOutPath, $content, [System.Text.UTF8Encoding]::new($true))
}

function Write-DesktopRunnerScript {
    param(
        [string]$ScriptOutPath,
        [string]$JavaHomePath,
        [string]$LogFilePath
    )

    $startDesktopPath = Join-Path $mavenRoot "start-desktop.ps1"
    $lines = @(
        '$ErrorActionPreference = "Continue"'
        'try {'
        '    [Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)'
        '    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)'
        '    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)'
        '    & "$env:SystemRoot\System32\chcp.com" 65001 | Out-Null'
        '} catch {'
        '}'
        ('$env:JAVA_HOME = {0}' -f (ConvertTo-PsSingleQuoted $JavaHomePath))
        '$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"'
        ('$logPath = {0}' -f (ConvertTo-PsSingleQuoted $LogFilePath))
        ('$psExe = {0}' -f (ConvertTo-PsSingleQuoted $psExe))
        ('$startDesktop = {0}' -f (ConvertTo-PsSingleQuoted $startDesktopPath))
        '$fs = [System.IO.FileStream]::new($logPath, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write, [System.IO.FileShare]::ReadWrite)'
        '$writer = New-Object System.IO.StreamWriter($fs, [System.Text.UTF8Encoding]::new($false))'
        '$writer.AutoFlush = $true'
        '$exitCode = 0'
        'try {'
        '    & $psExe -NoProfile -ExecutionPolicy Bypass -File $startDesktop 2>&1 | ForEach-Object {'
        '        $writer.WriteLine("$_")'
        '    }'
        '    $exitCode = $LASTEXITCODE'
        '} finally {'
        '    $writer.Dispose()'
        '    $fs.Dispose()'
        '}'
        'exit $exitCode'
    )

    $content = ($lines -join "`r`n") + "`r`n"
    [System.IO.File]::WriteAllText($ScriptOutPath, $content, [System.Text.UTF8Encoding]::new($true))
}

function Import-DemoCatalogs {
    param([int]$SelectedPort)

    $apiBase = "http://127.0.0.1:$SelectedPort/api"

    $existingCount = 0
    try {
        $cards = Invoke-RestMethod -Uri "$apiBase/catalog/series/cards" -TimeoutSec 15 -ErrorAction Stop
        $existingCount = @($cards).Count
    } catch {
        $existingCount = 0
    }

    if ($existingCount -ge $catalogNames.Count) {
        return
    }

    $importScript = Join-Path $root "scripts\import_preview_catalog.ps1"
    if (-not (Test-Path -LiteralPath $importScript -PathType Leaf)) {
        throw "Không tìm thấy script nhập danh mục: $importScript"
    }

    $adminPassword = New-Object System.Security.SecureString
    foreach ($passwordChar in "password123".ToCharArray()) {
        $adminPassword.AppendChar($passwordChar)
    }
    foreach ($name in $catalogNames) {
        $catalogFile = Join-Path $root ("data\catalog-by-series\catalog.{0}.json" -f $name)
        if (-not (Test-Path -LiteralPath $catalogFile -PathType Leaf)) {
            throw "Thiếu tệp danh mục: $catalogFile"
        }
        try {
            $null = & $importScript `
                -CatalogPath $catalogFile `
                -ApiBaseUrl $apiBase `
                -Username "admin" `
                -Password $adminPassword 6>&1
        } catch {
            throw "Không nhập được danh mục '$name': $($_.Exception.Message)"
        }
    }

    $afterCards = Invoke-RestMethod -Uri "$apiBase/catalog/series/cards" -TimeoutSec 15 -ErrorAction Stop
    if (@($afterCards).Count -lt $catalogNames.Count) {
        throw "Danh mục demo chưa đủ."
    }
}

if ($Stop) {
    Stop-Dippie
    exit 0
}

if ($Reset) {
    Reset-DippieData
    exit 0
}

if (-not (Test-Path -LiteralPath $runDir -PathType Container)) {
    New-Item -ItemType Directory -Path $runDir -Force | Out-Null
}

$resolvedJavaHome = Ensure-Jdk21
$env:JAVA_HOME = $resolvedJavaHome
$env:PATH = "$resolvedJavaHome\bin;$env:PATH"

Ensure-FrontendDist
if (Test-Path -LiteralPath $pidFile -PathType Leaf) {
    Stop-Dippie -Quiet
}

$preferredPort = if ($Port -gt 0) { $Port } else { 3000 }
$selectedPort = Select-FreePort -PreferredPort $preferredPort
$env:PORT = "$selectedPort"

$resolvedDataDir = ""
if (-not [string]::IsNullOrWhiteSpace($DataDir)) {
    if ([System.IO.Path]::IsPathRooted($DataDir)) {
        $resolvedDataDir = $DataDir
    } else {
        $resolvedDataDir = Join-Path $root $DataDir
    }
    if (-not (Test-Path -LiteralPath $resolvedDataDir -PathType Container)) {
        New-Item -ItemType Directory -Path $resolvedDataDir -Force | Out-Null
    }
}

$backendRunner = Join-Path $runDir "launch-backend.ps1"
Write-BackendRunnerScript `
    -ScriptOutPath $backendRunner `
    -JavaHomePath $resolvedJavaHome `
    -SelectedPort $selectedPort `
    -LogFilePath $backendLog `
    -CustomDataDir $resolvedDataDir

$backendProc = Start-Process `
    -FilePath $psExe `
    -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ('"{0}"' -f $backendRunner)) `
    -WorkingDirectory $root `
    -WindowStyle Hidden `
    -PassThru

$pidState = [ordered]@{
    port                = $selectedPort
    dataDir             = if ([string]::IsNullOrWhiteSpace($resolvedDataDir)) { $defaultDataDir } else { $resolvedDataDir }
    backendPid          = $backendProc.Id
    backendStartUtc     = Get-ProcessStartUtcString -ProcessId $backendProc.Id
    backendJavaPid      = 0
    backendJavaStartUtc = ""
    desktopPid          = 0
    desktopStartUtc     = ""
    startedAtUtc        = (Get-Date).ToUniversalTime().ToString("o")
}
Save-PidState -StateObject $pidState

$healthUrl = "http://127.0.0.1:$selectedPort/api/health"
$stopwatch = [System.Diagnostics.Stopwatch]::StartNew()
$timeoutSeconds = 600
$isHealthy = $false

while ($stopwatch.Elapsed.TotalSeconds -lt $timeoutSeconds) {
    Start-Sleep -Seconds 2
    $backendProc.Refresh()

    if ($backendProc.HasExited) {
        Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
        throw "Backend dừng với mã $($backendProc.ExitCode). Xem $backendLog"
    }

    try {
        $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 3 -ErrorAction Stop
        if ($null -ne $health -and $health.success -eq $true) {
            $isHealthy = $true
            break
        }
    } catch {
    }
}

if (-not $isHealthy) {
    Stop-Dippie -Quiet
    throw "Backend chưa phản hồi sau 10 phút. Xem $backendLog"
}

$javaListenPid = Find-ListeningPid -PortNumber $selectedPort
if ($javaListenPid -gt 0) {
    $pidState.backendJavaPid = $javaListenPid
    $pidState.backendJavaStartUtc = Get-ProcessStartUtcString -ProcessId $javaListenPid
    Save-PidState -StateObject $pidState
}

try {
    Import-DemoCatalogs -SelectedPort $selectedPort
} catch {
    Stop-Dippie -Quiet
    throw
}

$webUrl = "http://localhost:$selectedPort/"
if (-not $NoBrowser) {
    try {
        Start-Process $webUrl
    } catch {
        Write-Verbose $_.Exception.Message
    }
}

if (-not $NoDesktop) {
    $desktopRunner = Join-Path $runDir "launch-desktop.ps1"
    Write-DesktopRunnerScript `
        -ScriptOutPath $desktopRunner `
        -JavaHomePath $resolvedJavaHome `
        -LogFilePath $desktopLog

    $desktopProc = Start-Process `
        -FilePath $psExe `
        -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ('"{0}"' -f $desktopRunner)) `
        -WorkingDirectory $root `
        -WindowStyle Hidden `
        -PassThru

    $pidState.desktopPid = $desktopProc.Id
    $pidState.desktopStartUtc = Get-ProcessStartUtcString -ProcessId $desktopProc.Id
    Save-PidState -StateObject $pidState
}

Write-Host "Dippie sẵn sàng $webUrl"
