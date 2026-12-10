$ErrorActionPreference = 'Stop'
$port = 8765
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
$listener.Start()
$indexPath = Join-Path $PSScriptRoot 'index.html'
$url = "http://127.0.0.1:$port/"
Write-Host "Video Toolkit is running at $url" -ForegroundColor Green
Write-Host 'Keep this window open while testing. Press Ctrl+C to stop.'
Start-Process $url

try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $stream = $client.GetStream()
            $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
            $requestLine = $reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }
            $parts = $requestLine.Split(' ')
            $method = $parts[0]
            $target = $parts[1]
            while ($true) {
                $headerLine = $reader.ReadLine()
                if ($null -eq $headerLine -or $headerLine -eq '') { break }
            }

            $path = [System.Uri]::UnescapeDataString($target.Split('?')[0])
            if ($path -eq '/' -or $path -eq '/index.html') {
                $status = '200 OK'
                $contentType = 'text/html; charset=utf-8'
                $body = [System.IO.File]::ReadAllBytes($indexPath)
            } elseif ($path -eq '/favicon.ico') {
                $status = '204 No Content'
                $contentType = 'image/x-icon'
                $body = [byte[]]@()
            } else {
                $status = '404 Not Found'
                $contentType = 'text/plain; charset=utf-8'
                $body = [System.Text.Encoding]::UTF8.GetBytes('Not found')
            }

            $headers = "HTTP/1.1 $status`r`nContent-Type: $contentType`r`nReferrer-Policy: strict-origin-when-cross-origin`r`nCache-Control: no-store`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
            $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
            $stream.Write($headerBytes, 0, $headerBytes.Length)
            if ($method -ne 'HEAD' -and $body.Length -gt 0) {
                $stream.Write($body, 0, $body.Length)
            }
            $stream.Flush()
        } catch {
            Write-Host "Request error: $($_.Exception.Message)" -ForegroundColor Yellow
        } finally {
            $client.Close()
        }
    }
} finally {
    $listener.Stop()
}
