$ErrorActionPreference = 'Stop'

$token = gh auth token
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($token)) {
  Write-Host "Push failed: unable to obtain GitHub CLI token. Run 'gh auth login' first."
  exit 1
}

try {
  $pair = "x-access-token:$token"
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($pair)
  $b64 = [System.Convert]::ToBase64String($bytes)

  git -c credential.helper= -c "http.extraheader=Authorization: Basic $b64" push -u origin main --quiet
  $code = $LASTEXITCODE
  if ($code -eq 0) {
    Write-Host "Push succeeded."
    exit 0
  } else {
    Write-Host "Push failed (exit $code)."
    exit $code
  }
} finally {
  $token = $null
  $pair = $null
  $b64 = $null
}
