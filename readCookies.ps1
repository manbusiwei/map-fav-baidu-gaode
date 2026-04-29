$cookiePath = "C:\Users\Administrator\AppData\Local\Google\Chrome\User Data\Default\Network\Cookies"

if (Test-Path $cookiePath) {
    Write-Host "Cookie 文件存在"
} else {
    $altPath = "C:\Users\Administrator\AppData\Local\Google\Chrome\User Data\Default\Cookies"
    if (Test-Path $altPath) {
        Write-Host "旧版 Cookie 文件存在"
    } else {
        Write-Host "Cookie 文件不存在"
        return
    }
}

# 使用 sqlite3 读取 Cookie
Add-Type -AssemblyName System.Data
$conn = New-Object System.Data.SQLite.SQLiteConnection
$conn.Open()
$cmd = $conn.CreateCommand()
$cmd.CommandText = "SELECT name, value, encrypted_value FROM cookies WHERE host LIKE '%amap.com%'"
$reader = $cmd.ExecuteReader()

while ($reader.Read()) {
    $name = $reader["name"]
    $encrypted = $reader["encrypted_value"]

    if ($name -like "*csrf*" -or $name -like "*passport*" -or $name -like "*x-csrf*") {
        Write-Host "  $name = $($encrypted.Substring(0, [Math]::Min(50, $encrypted.Length)))..."
    }
}
$conn.Close()
