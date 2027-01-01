param(
  [ValidateSet('up','down','check','status','e2e')]
  [string]$Action = 'up'
)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
$buildContext = $null
$previousContext = $env:STAGING_BUILD_CONTEXT
try {
  if (-not (Test-Path -LiteralPath '.staging.env')) {
    if ($Action -ne 'up') { throw 'Start staging first with the up action.' }
    $password = [guid]::NewGuid().ToString('N')
    [System.IO.File]::WriteAllText(
      (Join-Path $PWD '.staging.env'),
      "STAGING_DB_PASSWORD=$password`nSTAGING_PORT=3300`n",
      [System.Text.UTF8Encoding]::new($false)
    )
  }
  function Invoke-StageCompose {
    param([string[]]$Arguments)
    & docker compose --env-file .staging.env -f compose.staging.yml -p govguide-staging @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed with exit code $LASTEXITCODE." }
  }
  switch ($Action) {
    'up' {
      $root = (Get-Location).Path
      $tempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
      $buildContext = Join-Path $tempRoot ('govguide-build-' + [guid]::NewGuid().ToString('N'))
      [System.IO.Directory]::CreateDirectory($buildContext) | Out-Null
      $files = @('Dockerfile.staging','.dockerignore','package.json','package-lock.json','server.js','data/knowledge.js')
      foreach ($directory in @('lib','public','scripts','evaluation','db')) {
        $files += Get-ChildItem -LiteralPath $directory -File -Recurse | ForEach-Object {
          $_.FullName.Substring($root.Length + 1)
        }
      }
      foreach ($relative in $files) {
        $source = Join-Path $root $relative
        $destination = Join-Path $buildContext $relative
        [System.IO.Directory]::CreateDirectory((Split-Path -Parent $destination)) | Out-Null
        [System.IO.File]::WriteAllBytes($destination, [System.IO.File]::ReadAllBytes($source))
      }
      $env:STAGING_BUILD_CONTEXT = $buildContext
      Invoke-StageCompose -Arguments @('up','--build','--detach','--wait','--wait-timeout','240')
      Invoke-StageCompose -Arguments @('exec','-T','web','node','scripts/acceptance.js','--production')
      Write-Output 'Staging is ready at http://localhost:3300 (or STAGING_PORT in .staging.env).'
    }
    'down' { Invoke-StageCompose -Arguments @('down') }
    'check' { Invoke-StageCompose -Arguments @('exec','-T','web','node','scripts/acceptance.js','--production') }
    'status' { Invoke-StageCompose -Arguments @('ps') }
    'e2e' { & node scripts/staging-e2e.js; if ($LASTEXITCODE -ne 0) { throw 'Staging end-to-end check failed.' } }
  }
} finally {
  $env:STAGING_BUILD_CONTEXT = $previousContext
  if ($buildContext -and (Test-Path -LiteralPath $buildContext)) {
    $resolved = [System.IO.Path]::GetFullPath($buildContext)
    $parent = [System.IO.Path]::GetDirectoryName($resolved)
    if ($parent -eq $tempRoot.TrimEnd([System.IO.Path]::DirectorySeparatorChar) -and
        [System.IO.Path]::GetFileName($resolved) -match '^govguide-build-[a-f0-9]{32}$') {
      Remove-Item -LiteralPath $resolved -Recurse -Force
    }
  }
  Pop-Location
}
