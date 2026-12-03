# Correcoes ao repositorio eCo.op antes da proxima versao.
# Correr na RAIZ do repositorio:  powershell -ExecutionPolicy Bypass -File .\corrigir-repo.ps1
$ErrorActionPreference = 'Stop'
if (-not (Test-Path .git)) { throw 'Corre isto na raiz do repositorio (onde esta a pasta .git).' }
$utf8 = New-Object System.Text.UTF8Encoding($false)

# 1. Apagar o ficheiro lixo da raiz (nome comeca por "e -File")
Get-ChildItem -LiteralPath . -Force -File |
  Where-Object { $_.Name -like 'e -File*' } |
  ForEach-Object { Write-Host "A apagar: $($_.Name)"; Remove-Item -LiteralPath $_.FullName -Force }

# 1b. local.properties nao deve estar versionado (caminho do SDK da tua maquina)
if (git ls-files eCo.op-twa/local.properties) { git rm --cached eCo.op-twa/local.properties | Out-Null }
$gi = Get-Content .gitignore -Raw
if ($gi -notmatch '(?m)^local\.properties\s*$') { Add-Content .gitignore "`n# Caminho do SDK Android (local)`nlocal.properties" }

# 2. Changelog da versionCode 8 (7.txt fica, e o changelog da versao 7)
$cl = 'fastlane/metadata/android/en-US/changelogs'
[IO.File]::WriteAllText("$cl/8.txt", "Maintenance update.`n", $utf8)

# 3. Alinhar twa-manifest.json com o build.gradle (versao 8)
$tm = 'eCo.op-twa/twa-manifest.json'
$txt = [IO.File]::ReadAllText($tm)
$txt = $txt -replace '"appVersionName":\s*"6"', '"appVersionName": "8"'
$txt = $txt -replace '"appVersionCode":\s*6', '"appVersionCode": 8'
[IO.File]::WriteAllText($tm, $txt, $utf8)

# 4. Ficha em portugues (pt-PT) + URL com www na descricao em ingles
$en = 'fastlane/metadata/android/en-US'
$pt = 'fastlane/metadata/android/pt-PT'
New-Item -ItemType Directory -Force -Path "$pt/changelogs", "$pt/images" | Out-Null
Copy-Item "$en/images/icon.png" "$pt/images/icon.png" -Force

$full = [IO.File]::ReadAllText("$en/full_description.txt") -replace 'https://ecoop-app\.com', 'https://www.ecoop-app.com'
[IO.File]::WriteAllText("$en/full_description.txt", $full, $utf8)

[IO.File]::WriteAllText("$pt/title.txt", "eCo.op`n", $utf8)
[IO.File]::WriteAllText("$pt/short_description.txt", "Mercado local, partilha e entreajuda para comunidades cooperativas.`n", $utf8)
[IO.File]::WriteAllText("$pt/changelogs/8.txt", "Atualização de manutenção.`n", $utf8)
$desc = @'
eCo.op (Economia Cooperativa) é uma plataforma para comunidades que querem organizar-se de forma mais justa, dependendo menos dos mercados capitalistas e reforçando os laços de proximidade, solidariedade e entreajuda.

Com a eCo.op podes:
- Comprar e vender sem intermediários num Mercado local de produtores e prestadores de serviços
- Trocar tempo e competências no Banco de Serviços
- Emprestar e pedir emprestados objetos na Biblioteca de Coisas
- Dar um destino útil a materiais que seriam desperdiçados, com o Roteiro de Materiais
- Pedir e oferecer ajuda na rede de entreajuda
- Conversar com a tua comunidade no Fórum

A app está disponível em português, inglês e espanhol.

Esta app Android é uma Trusted Web Activity que dá acesso em ecrã inteiro à aplicação web eCo.op em https://www.ecoop-app.com. Precisa de um navegador compatível e de ligação à Internet. É necessária uma conta para participar.

Sem anúncios e sem rastreadores. O código-fonte desta app é publicado sob a licença MIT.
'@
[IO.File]::WriteAllText("$pt/full_description.txt", ($desc -replace "`r`n", "`n"), $utf8)

git add -A fastlane eCo.op-twa/twa-manifest.json .gitignore
Write-Host "`nFeito. Revê com:  git status  e  git diff --staged"
Write-Host "Depois:  git commit -m 'Fix metadata: changelog 8, pt-PT listing, align TWA version; untrack local.properties'"
