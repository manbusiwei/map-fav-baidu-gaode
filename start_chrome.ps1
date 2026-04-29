$chromePath = "C:\Users\Administrator\AppData\Local\Google\Chrome\Application\chrome.exe"

# Close existing Chrome
Get-Process chrome -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

# Start Chrome with debugging port
Write-Host "Starting Chrome with debugging port..."
Start-Process $chromePath -ArgumentList '--remote-debugging-port=9222','--profile-directory=Default','--no-first-run','https://www.amap.com/#center=116.569561,29.359473&zoom=16'

# Wait for Chrome to start
Start-Sleep -Seconds 8
Write-Host "Done"
