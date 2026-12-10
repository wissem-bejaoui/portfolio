[CmdletBinding()]
param(
    [ValidateSet('Validate','Login','Deploy','Secrets','Verify')]
    [string]$Action = 'Validate',
    [switch]$Browser,
    [string]$WorkerUrl,
    [ValidateSet('All','GITHUB_TOKEN','ACCESS_TEAM_DOMAIN','ACCESS_AUD','ADMIN_EMAIL')]
    [string]$Secret = 'All'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
function Invoke-Checked {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command failed (exit $LASTEXITCODE)." }
}
function Test-Checkout {
    $branch = & git branch --show-current
    if ($LASTEXITCODE -ne 0 -or ([string]$branch).Trim() -ne 'v2') { throw 'Switch to branch v2 first.' }
    $changes = & git status --porcelain --untracked-files=no
    if ($LASTEXITCODE -ne 0 -or $changes) { throw 'Tracked changes exist. Commit or resolve them before deployment.' }
}
function Test-Portfolio {
    $nodeVersion = & node --version
    if ($LASTEXITCODE -ne 0 -or -not $nodeVersion) { throw 'Unable to detect Node.js version.' }
    if ([string]$nodeVersion -notmatch '^v([0-9]+)\.[0-9]+\.[0-9]+(?:[-+].*)?
    $testFiles = @(Get-ChildItem -LiteralPath 'tests' -Filter '*.test.mjs' -File | Sort-Object Name | ForEach-Object { $_.FullName })
    if ($testFiles.Count -eq 0) { throw 'No regression tests found.' }
    Invoke-Checked -Command 'node' -Arguments (@('--test') + $testFiles)
    if ($Browser) { Invoke-Checked -Command 'python' -Arguments @('scripts/browser-smoke.py') }
    else { Write-Host 'Browser/PDF smoke test not run. Use -Browser to include it.' -ForegroundColor Yellow }
}
function Invoke-Wrangler {
    param([string[]]$Arguments)
    Invoke-Checked -Command 'npx.cmd' -Arguments (@('--yes','wrangler@4') + $Arguments)
}
function Confirm-Worker {
    Invoke-Wrangler -Arguments @('whoami')
    if ((Read-Host 'Check the Cloudflare account above. Type portfolio-admin to continue') -cne 'portfolio-admin') { throw 'Cancelled; no deployment or secret change requested.' }
}
try {
    switch ($Action) {
        'Validate' { Test-Portfolio }
        'Login' { Invoke-Wrangler -Arguments @('login'); Invoke-Wrangler -Arguments @('whoami') }
        'Deploy' {
            Test-Checkout
            Test-Portfolio
            if (-not $Browser) {
                if ((Read-Host 'Browser/PDF smoke test not run. Type DEPLOY to explicitly proceed') -cne 'DEPLOY') { throw 'Cancelled.' }
            }
            Confirm-Worker
            Invoke-Checked -Command 'python' -Arguments @('scripts/prepare-admin-assets.py')
            Invoke-Wrangler -Arguments @('deploy','--config','wrangler.jsonc')
            Write-Host 'Worker code deployed. Configure Access and secrets before use; do not assume it is ready.' -ForegroundColor Yellow
        }
        'Secrets' {
            Test-Checkout
            Confirm-Worker
            $names = if ($Secret -eq 'All') { @('GITHUB_TOKEN','ACCESS_TEAM_DOMAIN','ACCESS_AUD','ADMIN_EMAIL') } else { @($Secret) }
            foreach ($name in $names) {
                Write-Host "Enter $name only at the Wrangler prompt. Do not paste it into a chat or command."
                Invoke-Wrangler -Arguments @('secret','put',$name,'--config','wrangler.jsonc')
            }
            Write-Host 'Secret setup requested successfully. Run Verify and check an authenticated browser session.'
        }
        'Verify' {
            if (-not $WorkerUrl) { $WorkerUrl = Read-Host 'Enter the HTTPS portfolio-admin workers.dev URL' }
            $uri = [Uri]$WorkerUrl
            if (-not $uri.IsAbsoluteUri -or $uri.Scheme -ne 'https' -or $uri.Host -notmatch '^portfolio-admin\.[a-z0-9-]+\.workers\.dev$' -or $uri.Port -ne 443 -or $uri.UserInfo -or $uri.Query -or $uri.Fragment -or $uri.AbsolutePath -ne '/') { throw 'Use the root HTTPS URL of portfolio-admin on workers.dev.' }
            $origin = $uri.GetLeftPart([UriPartial]::Authority)
            foreach ($path in @('/admin/index.html','/api/session','/api/snapshot','/api/history','/data/portfolio.json','/admin/app.js')) {
                $status = & curl.exe --silent --show-error --max-time 20 --output NUL --write-out '%{http_code}' ($origin + $path)
                if ($LASTEXITCODE -ne 0 -or -not $status) { throw "Request failed: $path" }
                if ($status -notin @('301','302','303','307','308','401','403')) { throw "Unexpected anonymous response: $path HTTP $status. A 503 means configuration is incomplete; a 2xx may indicate exposure." }
                Write-Host "Anonymous request denied or redirected: $path HTTP $status" -ForegroundColor Green
            }
            Write-Host "Open $origin/admin/index.html in your browser and sign in. This check does not prove authenticated access or successful publication."
        }
    }
} finally { Pop-Location }
) { throw "Unrecognized Node.js version: $nodeVersion" }
    $major = [int]$Matches[1]
    if ($major -lt 22) { throw 'Node.js 22 or later is required.' }
    Write-Host "Node.js $nodeVersion detected." -ForegroundColor Green
    $testFiles = @(Get-ChildItem -LiteralPath 'tests' -Filter '*.test.mjs' -File | Sort-Object Name | ForEach-Object { $_.FullName })
    if ($testFiles.Count -eq 0) { throw 'No regression tests found.' }
    Invoke-Checked -Command 'node' -Arguments (@('--test') + $testFiles)
    if ($Browser) { Invoke-Checked -Command 'python' -Arguments @('scripts/browser-smoke.py') }
    else { Write-Host 'Browser/PDF smoke test not run. Use -Browser to include it.' -ForegroundColor Yellow }
}
function Invoke-Wrangler {
    param([string[]]$Arguments)
    Invoke-Checked -Command 'npx.cmd' -Arguments (@('--yes','wrangler@4') + $Arguments)
}
function Confirm-Worker {
    Invoke-Wrangler -Arguments @('whoami')
    if ((Read-Host 'Check the Cloudflare account above. Type portfolio-admin to continue') -cne 'portfolio-admin') { throw 'Cancelled; no deployment or secret change requested.' }
}
try {
    switch ($Action) {
        'Validate' { Test-Portfolio }
        'Login' { Invoke-Wrangler -Arguments @('login'); Invoke-Wrangler -Arguments @('whoami') }
        'Deploy' {
            Test-Checkout
            Test-Portfolio
            if (-not $Browser) {
                if ((Read-Host 'Browser/PDF smoke test not run. Type DEPLOY to explicitly proceed') -cne 'DEPLOY') { throw 'Cancelled.' }
            }
            Confirm-Worker
            Invoke-Checked -Command 'python' -Arguments @('scripts/prepare-admin-assets.py')
            Invoke-Wrangler -Arguments @('deploy','--config','wrangler.jsonc')
            Write-Host 'Worker code deployed. Configure Access and secrets before use; do not assume it is ready.' -ForegroundColor Yellow
        }
        'Secrets' {
            Test-Checkout
            Confirm-Worker
            $names = if ($Secret -eq 'All') { @('GITHUB_TOKEN','ACCESS_TEAM_DOMAIN','ACCESS_AUD','ADMIN_EMAIL') } else { @($Secret) }
            foreach ($name in $names) {
                Write-Host "Enter $name only at the Wrangler prompt. Do not paste it into a chat or command."
                Invoke-Wrangler -Arguments @('secret','put',$name,'--config','wrangler.jsonc')
            }
            Write-Host 'Secret setup requested successfully. Run Verify and check an authenticated browser session.'
        }
        'Verify' {
            if (-not $WorkerUrl) { $WorkerUrl = Read-Host 'Enter the HTTPS portfolio-admin workers.dev URL' }
            $uri = [Uri]$WorkerUrl
            if (-not $uri.IsAbsoluteUri -or $uri.Scheme -ne 'https' -or $uri.Host -notmatch '^portfolio-admin\.[a-z0-9-]+\.workers\.dev$' -or $uri.Port -ne 443 -or $uri.UserInfo -or $uri.Query -or $uri.Fragment -or $uri.AbsolutePath -ne '/') { throw 'Use the root HTTPS URL of portfolio-admin on workers.dev.' }
            $origin = $uri.GetLeftPart([UriPartial]::Authority)
            foreach ($path in @('/admin/index.html','/api/session','/api/snapshot','/api/history','/data/portfolio.json','/admin/app.js')) {
                $status = (& curl.exe --silent --show-error --max-time 20 --output NUL --write-out '%{http_code}' ($origin + $path)).Trim()
                if ($LASTEXITCODE -ne 0) { throw "Request failed: $path" }
                if ($status -notin @('301','302','303','307','308','401','403')) { throw "Unexpected anonymous response: $path HTTP $status. A 503 means configuration is incomplete; a 2xx may indicate exposure." }
                Write-Host "Anonymous request denied or redirected: $path HTTP $status" -ForegroundColor Green
            }
            Write-Host "Open $origin/admin/index.html in your browser and sign in. This check does not prove authenticated access or successful publication."
        }
    }
} finally { Pop-Location }
