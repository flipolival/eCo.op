# Roda as credenciais que estavam no .env.local depois de teres rodado a chave
# no painel do Supabase. O que faz:
#   1) guarda a NOVA service role key (e, se mudou, a anon key) no .env.local
#   2) gera palavras-passe novas e fortes para as 3 contas E2E, aplica-as no
#      Supabase (API de administracao) e guarda-as no .env.local
# As palavras-passe nunca sao mostradas no ecra. NAO altera a Vercel: ver o fim.
#
# Uso (na raiz do projeto):
#   powershell -ExecutionPolicy Bypass -File .\rodar-credenciais.ps1

param(
  [string]$FicheiroEnv = '.env.local',
  [System.Security.SecureString]$NovaChave,
  [System.Security.SecureString]$NovaAnon,
  [switch]$SemConfirmar
)

$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Ler-Env([string]$caminho, [string]$chave) {
  foreach ($l in [IO.File]::ReadAllLines($caminho)) {
    if ($l -match ('^' + [regex]::Escape($chave) + '=(.*)$')) { return $Matches[1].Trim() }
  }
  return $null
}

function Definir-Env([string]$caminho, [string]$chave, [string]$valor) {
  $linhas = [string[]][IO.File]::ReadAllLines($caminho)
  $achou = $false
  for ($i = 0; $i -lt $linhas.Length; $i++) {
    if ($linhas[$i] -match ('^' + [regex]::Escape($chave) + '=')) { $linhas[$i] = "$chave=$valor"; $achou = $true }
  }
  if (-not $achou) { $linhas = $linhas + "$chave=$valor" }
  [IO.File]::WriteAllLines($caminho, $linhas, $utf8)
}

function Texto-Seguro([System.Security.SecureString]$s) {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

function Nova-Palavrapasse {
  $alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  do {
    $bytes = New-Object byte[] 28
    $rng.GetBytes($bytes)
    $p = -join ($bytes | ForEach-Object { $alfabeto[$_ % $alfabeto.Length] })
  } until ($p -cmatch '[A-Z]' -and $p -cmatch '[a-z]' -and $p -match '[0-9]')
  return $p
}

if (-not (Test-Path $FicheiroEnv)) { throw "Nao encontro $FicheiroEnv. Corre este script na raiz do projeto." }
$url = Ler-Env $FicheiroEnv 'NEXT_PUBLIC_SUPABASE_URL'
if (-not $url) { throw "NEXT_PUBLIC_SUPABASE_URL em falta em $FicheiroEnv." }
$url = $url.TrimEnd('/')

# ---- 1) chaves novas
if (-not $NovaChave) { $NovaChave = Read-Host 'Cola a NOVA service role key (nao aparece no ecra)' -AsSecureString }
$chave = (Texto-Seguro $NovaChave).Trim()
if (-not $chave) { throw 'Chave vazia.' }

if (-not $NovaAnon -and -not $SemConfirmar) {
  $NovaAnon = Read-Host 'Cola a NOVA anon key, ou carrega so em Enter se nao mudou' -AsSecureString
}
$anon = if ($NovaAnon) { (Texto-Seguro $NovaAnon).Trim() } else { '' }

$ficheiros = @($FicheiroEnv)
if (Test-Path '.env.local.teste') { $ficheiros += '.env.local.teste' }

# ---- 2) contas E2E
$contas = @('CONSUMIDOR', 'PRODUTOR', 'ADMIN')
# O Supabase recusa chaves secretas em pedidos que parecem vir de um browser; o
# PowerShell 5.1 identifica-se por omissao como "Mozilla", por isso usamos um User-Agent proprio.
$ua = 'eco-op-rotacao/1.0'
$cab = @{ apikey = $chave }
if ($chave -notlike 'sb_secret_*') { $cab['Authorization'] = "Bearer $chave" }

if (-not $SemConfirmar) {
  Write-Host "`nVou: (1) guardar a chave nova em: $($ficheiros -join ', ')"
  Write-Host "      (2) mudar a palavra-passe das contas E2E_$($contas -join ', E2E_') em $url"
  $r = Read-Host 'Continuar? (s/n)'
  if ($r -ne 's') { Write-Host 'Cancelado, nada foi alterado.'; return }
}

# Confirma que a chave nova funciona antes de gravar o que quer que seja.
$todos = @()
for ($pagina = 1; $pagina -le 50; $pagina++) {
  $resp = Invoke-RestMethod -Method Get -Uri "$url/auth/v1/admin/users?page=$pagina&per_page=1000" -Headers $cab -UserAgent $ua
  $lote = @($resp.users)
  $todos += $lote
  if ($lote.Count -lt 1000) { break }
}
Write-Host "Chave nova aceite ($($todos.Count) utilizadores lidos)."

foreach ($f in $ficheiros) {
  Definir-Env $f 'SUPABASE_SERVICE_ROLE_KEY' $chave
  if ($anon) { Definir-Env $f 'NEXT_PUBLIC_SUPABASE_ANON_KEY' $anon }
}
Write-Host '[ok] chaves guardadas nos ficheiros .env'

foreach ($c in $contas) {
  $email = Ler-Env $FicheiroEnv "E2E_${c}_EMAIL"
  if (-not $email) { Write-Host "[salta] E2E_${c}_EMAIL nao existe"; continue }
  $u = $todos | Where-Object { $_.email -and $_.email.ToLower() -eq $email.ToLower() } | Select-Object -First 1
  if (-not $u) { Write-Host "[aviso] nao encontrei no Supabase a conta E2E_$c ($email); palavra-passe NAO alterada"; continue }

  $nova = Nova-Palavrapasse
  $corpo = @{ password = $nova } | ConvertTo-Json
  Invoke-RestMethod -Method Put -Uri "$url/auth/v1/admin/users/$($u.id)" -Headers $cab -UserAgent $ua -ContentType 'application/json' -Body $corpo | Out-Null
  foreach ($f in $ficheiros) { Definir-Env $f "E2E_${c}_PASSWORD" $nova }
  Write-Host "[ok] E2E_$c : palavra-passe nova aplicada e guardada"
}

Write-Host @"

Falta (nao consigo fazer por ti):
 1. Vercel > Settings > Environment Variables: atualiza SUPABASE_SERVICE_ROLE_KEY
    (e NEXT_PUBLIC_SUPABASE_ANON_KEY, se mudou) e faz Redeploy.
 2. Sessoes antigas: se quiseres terminar as sessoes ja abertas, usa o script
    fora-do-repo\revogar_sessoes_e_passwords.sql no SQL Editor (producao).
 3. Confirma: npx playwright test e2e/autenticado.spec.ts --workers=2
"@
