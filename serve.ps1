# Qimai local preview server - Windows built-in, no Python required.
# Serves this folder over http://localhost so ES modules, wasm and video work.
param([int]$Port = 8765)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$mime = @{
  '.html'='text/html; charset=utf-8'; '.htm'='text/html; charset=utf-8'
  '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8'
  '.css'='text/css; charset=utf-8'; '.json'='application/json; charset=utf-8'
  '.wasm'='application/wasm'; '.task'='application/octet-stream'
  '.mp4'='video/mp4'; '.webm'='video/webm'; '.mov'='video/quicktime'
  '.mp3'='audio/mpeg'; '.wav'='audio/wav'; '.m4a'='audio/mp4'; '.ogg'='audio/ogg'
  '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'
  '.gif'='image/gif'; '.webp'='image/webp'; '.svg'='image/svg+xml'; '.ico'='image/x-icon'
  '.woff'='font/woff'; '.woff2'='font/woff2'; '.ttf'='font/ttf'; '.otf'='font/otf'
  '.txt'='text/plain; charset=utf-8'; '.md'='text/markdown; charset=utf-8'
}

function Start-Server($port) {
  $listener = New-Object System.Net.HttpListener
  for ($i = 0; $i -lt 20; $i++) {
    $p = $port + $i
    try {
      $listener.Prefixes.Clear()
      $listener.Prefixes.Add("http://localhost:$p/")
      $listener.Prefixes.Add("http://127.0.0.1:$p/")
      $listener.Start()
      return @{ listener = $listener; port = $p }
    } catch {
      continue
    }
  }
  throw 'Could not start local server: no free port found.'
}

$srv = Start-Server $Port
$listener = $srv.listener
$p = $srv.port
$url = "http://localhost:$p/"

Write-Host ''
Write-Host '  Qimai local preview is running.'
Write-Host "  URL: $url"
Write-Host '  Keep this window open while practicing. Close it to stop.'
Write-Host ''

try { Start-Process $url } catch { Write-Host "Open this address in your browser: $url" }

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($req.Url.AbsolutePath.TrimStart('/'))
      if ([string]::IsNullOrEmpty($rel)) { $rel = 'index.html' }
      $full = [System.IO.Path]::GetFullPath((Join-Path $root $rel))
      if (-not $full.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
        $res.StatusCode = 403
      } elseif (-not (Test-Path $full -PathType Leaf)) {
        $res.StatusCode = 404
      } else {
        $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
        if ($mime.ContainsKey($ext)) { $res.ContentType = $mime[$ext] }
        else { $res.ContentType = 'application/octet-stream' }
        $bytes = [System.IO.File]::ReadAllBytes($full)
        $res.ContentLength64 = $bytes.Length
        if ($req.HttpMethod -ne 'HEAD') {
          $res.OutputStream.Write($bytes, 0, $bytes.Length)
        }
      }
    } catch {
      try { $res.StatusCode = 500 } catch {}
    } finally {
      try { $res.Close() } catch {}
    }
  }
} finally {
  try { $listener.Stop() } catch {}
  try { $listener.Close() } catch {}
}
