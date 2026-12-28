# Servidor local simples para rodar o jogo: http://localhost:8080
param([int]$Porta = 8080)
$raiz = $PSScriptRoot
$tipos = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.png'='image/png'; '.svg'='image/svg+xml'; '.webp'='image/webp'; '.woff2'='font/woff2'; '.json'='application/json'; '.webmanifest'='application/manifest+json' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Porta/")
$listener.Start()
Write-Host "Jogo rodando em http://localhost:$Porta  (Ctrl+C para parar)"
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $caminho = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
  if ([string]::IsNullOrEmpty($caminho)) { $caminho = 'index.html' } elseif ($caminho.EndsWith('/')) { $caminho += 'index.html' }
  $arquivo = [IO.Path]::GetFullPath((Join-Path $raiz $caminho))
  if ($arquivo.StartsWith($raiz) -and (Test-Path $arquivo -PathType Leaf)) {
    $bytes = [IO.File]::ReadAllBytes($arquivo)
    $ext = [IO.Path]::GetExtension($arquivo).ToLower()
    $ctx.Response.ContentType = $(if ($tipos[$ext]) { $tipos[$ext] } else { 'application/octet-stream' })
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  } else { $ctx.Response.StatusCode = 404 }
  $ctx.Response.Close()
}
