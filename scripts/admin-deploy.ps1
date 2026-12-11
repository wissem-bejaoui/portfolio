[CmdletBinding()]
param(
    [ValidateSet('Validate','ReleaseCheck','Login','Deploy','Secrets','Verify')]
    [string]$Action = 'Validate',
    [switch]$Browser,
    [string]$WorkerUrl,
    [ValidateSet('All','GITHUB_TOKEN','ADMIN_ORIGIN','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','SESSION_SECRET')]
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
    if ([string]$nodeVersion -notmatch '^v([0-9]+)\.[0-9]+\.[0-9]+(?:[-+].*)?$') { throw "Unrecognized Node.js version: $nodeVersion" }
    $major = [int]$Matches[1]
    if ($major -lt 22) { throw 'Node.js 22 or later is required.' }
    Write-Host "Node.js $nodeVersion detected." -ForegroundColor Green
    $testFiles = @(Get-ChildItem -LiteralPath 'tests' -Filter '*.test.mjs' -File | Sort-Object Name | ForEach-Object { $_.FullName })
    if ($testFiles.Count -eq 0) { throw 'No regression tests found.' }
    Invoke-Checked -Command 'node' -Arguments (@('--test') + $testFiles)
    if ($Browser) {
        Invoke-Checked -Command 'python' -Arguments @('scripts/preview-dom-smoke.py')
        Invoke-Checked -Command 'python' -Arguments @('scripts/browser-smoke.py')
    }
    else { Write-Host 'Browser/PDF smoke test not run. Use -Browser to include it.' -ForegroundColor Yellow }
}
function Test-ReleaseCandidate {
    Test-Checkout
    Invoke-Checked -Command 'git' -Arguments @('fetch','--no-tags','origin','+refs/heads/v2:refs/remotes/origin/v2','+refs/heads/main:refs/remotes/origin/main')
    $candidate = (& git rev-parse HEAD)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot resolve candidate revision.' }
    $remote = (& git rev-parse refs/remotes/origin/v2)
    if ($LASTEXITCODE -ne 0 -or $candidate -ne $remote) { throw 'Local v2 is not the exact remote candidate. Pull --ff-only and retry.' }
    & git merge-base --is-ancestor refs/remotes/origin/main HEAD
    if ($LASTEXITCODE -ne 0) { throw 'main is not an ancestor of v2. Review divergence before release.' }
    Write-Host "Release candidate: $candidate"
    # This gate requires the browser suite even when -Browser is omitted.
    $Browser = $true
    Test-Portfolio
    Invoke-Checked -Command 'python' -Arguments @('scripts/prepare-admin-assets.py')
    Test-Checkout
    $after = (& git rev-parse HEAD)
    if ($LASTEXITCODE -ne 0 -or $after -ne $candidate) { throw 'Checkout changed during validation.' }
    Invoke-Checked -Command 'git' -Arguments @('fetch','--no-tags','origin','+refs/heads/v2:refs/remotes/origin/v2','+refs/heads/main:refs/remotes/origin/main')
    $remoteAfter = (& git rev-parse refs/remotes/origin/v2)
    if ($LASTEXITCODE -ne 0 -or $remoteAfter -ne $candidate) { throw 'Remote candidate changed during validation. Re-run the gate.' }
    & git merge-base --is-ancestor refs/remotes/origin/main HEAD
    if ($LASTEXITCODE -ne 0) { throw 'main diverged during validation. Review before release.' }
    Write-Host "LOCAL RELEASE GATE PASS: $candidate" -ForegroundColor Green
    Write-Host 'Node, Chromium/PDF and asset staging passed. Live Worker QA and publication target migration are still required.' -ForegroundColor Yellow
    Write-Host 'No merge, push, deploy or secret change was performed.'
}
function Invoke-Wrangler {
    param([string[]]$Arguments)
    Invoke-Checked -Command 'npx.cmd' -Arguments (@('--yes','wrangler@4') + $Arguments)
}
function Assert-PortfolioAccount {
    $config = Get-Content -LiteralPath 'wrangler.jsonc' -Raw | ConvertFrom-Json
    $expected = '0cbc0496addc0d0899e96ea36d8e1d25'
    if ($config.name -cne 'portfolio-admin' -or $config.account_id -cne $expected) { throw 'Unexpected Worker name or account in wrangler.jsonc.' }
    if ($env:CLOUDFLARE_API_TOKEN -or $env:CLOUDFLARE_API_KEY -or $env:CF_API_TOKEN -or $env:CF_API_KEY) { throw 'An environment API credential may override the portfolio OAuth profile. Remove it from this shell before continuing.' }
    foreach ($name in @('CLOUDFLARE_ACCOUNT_ID','CF_ACCOUNT_ID')) {
        $value = [Environment]::GetEnvironmentVariable($name)
        if ($value -and $value -cne $expected) { throw "$name targets a different Cloudflare account." }
    }
    if ($env:CLOUDFLARE_ENV) { throw 'Clear CLOUDFLARE_ENV before using this dedicated Worker.' }
    $identity = & npx.cmd --yes wrangler@4 whoami
    if ($LASTEXITCODE -ne 0) { throw 'Wrangler authentication check failed.' }
    $identity | Write-Host
    $identityText = ($identity -join [Environment]::NewLine)
    if ($identityText -notmatch 'Active profile:\s*portfolio\b' -or $identityText -notmatch 'associated with the email\s+wissem\.bijaui@gmail\.com\b' -or $identityText -notmatch [regex]::Escape($expected)) {
        throw 'Wrong or unverified Cloudflare profile/account. Activate portfolio and authenticate with the personal account.'
    }
    Write-Host 'Personal Cloudflare account verified (portfolio profile).' -ForegroundColor Green
}
function Confirm-Worker {
    Assert-PortfolioAccount
    if ((Read-Host 'Personal account verified. Type portfolio-admin to continue') -cne 'portfolio-admin') { throw 'Cancelled; no deployment or secret change requested.' }
}
try {
    switch ($Action) {
        'Validate' { Test-Portfolio }
        'ReleaseCheck' { Test-ReleaseCandidate }
        'Login' {
            Invoke-Wrangler -Arguments @('auth','create','portfolio')
            Invoke-Wrangler -Arguments @('auth','activate','portfolio',$root)
            Assert-PortfolioAccount
        }
        'Deploy' {
            Test-Checkout
            $deployCandidate = (& git rev-parse HEAD)
            if ($LASTEXITCODE -ne 0) { throw 'Cannot resolve deployment candidate.' }
            Test-ReleaseCandidate
            Confirm-Worker
            Test-Checkout
            Invoke-Checked -Command 'git' -Arguments @('fetch','--no-tags','origin','+refs/heads/v2:refs/remotes/origin/v2','+refs/heads/main:refs/remotes/origin/main')
            $deployHead = (& git rev-parse HEAD)
            if ($LASTEXITCODE -ne 0 -or $deployHead -ne $deployCandidate) { throw 'Checkout changed after validation. Re-run Deploy.' }
            $deployRemote = (& git rev-parse refs/remotes/origin/v2)
            if ($LASTEXITCODE -ne 0 -or $deployRemote -ne $deployCandidate) { throw 'Remote candidate changed after validation. Re-run Deploy.' }
            & git merge-base --is-ancestor refs/remotes/origin/main HEAD
            if ($LASTEXITCODE -ne 0) { throw 'main diverged after validation. Review before deploying.' }
            Invoke-Checked -Command 'python' -Arguments @('scripts/prepare-admin-assets.py')
            Test-Checkout
            Write-Host "Deploying validated revision: $deployCandidate"
            Invoke-Wrangler -Arguments @('deploy','--config','wrangler.jsonc','--profile','portfolio')
            Write-Host 'Worker code deployed. Configure Google OAuth and secrets before use; do not assume it is ready.' -ForegroundColor Yellow
        }
        'Secrets' {
            Test-Checkout
            Confirm-Worker
            $names = if ($Secret -eq 'All') { @('GITHUB_TOKEN','ADMIN_ORIGIN','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','SESSION_SECRET') } else { @($Secret) }
            foreach ($name in $names) {
                if ($name -eq 'SESSION_SECRET') {
                    Write-Host 'Generating a new random session signing key. Existing sessions will expire.'
                    $bytes = New-Object byte[] 32
                    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
                    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
                    $signingKey = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
                    try {
                        $signingKey | & npx.cmd --yes wrangler@4 secret put SESSION_SECRET --config wrangler.jsonc --profile portfolio
                        if ($LASTEXITCODE -ne 0) { throw 'Session signing key upload failed.' }
                    } finally { $signingKey = $null; [Array]::Clear($bytes,0,$bytes.Length) }
                } else {
                    Write-Host "Enter $name only at the Wrangler prompt. Do not paste it into a chat or command."
                    Invoke-Wrangler -Arguments @('secret','put',$name,'--config','wrangler.jsonc','--profile','portfolio')
                }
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
