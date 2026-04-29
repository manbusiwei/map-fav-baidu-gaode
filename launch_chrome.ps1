# 关闭所有 Chrome 进程
Write-Host "Closing Chrome..."
Get-Process chrome -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 3

# 用用户配置启动 Chrome，开启调试端口
$chromePath = "C:\Users\Administrator\AppData\Local\Google\Chrome\Application\chrome.exe"
Write-Host "Starting Chrome with debugging port..."
Start-Process $chromePath -ArgumentList '--remote-debugging-port=9222','--profile-directory=Default','--no-first-run','https://www.amap.com/#center=116.569561,29.359473&zoom=17'

# 等待 Chrome 启动
Start-Sleep -Seconds 5
Write-Host "Done - Chrome is running with debugging port 9222"
