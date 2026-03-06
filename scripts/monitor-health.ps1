$ErrorActionPreference = "Stop"

$healthUrl = if ($env:HEALTHCHECK_URL) { $env:HEALTHCHECK_URL } else { "http://127.0.0.1:5000/health" }
$webhookUrl = $env:ALERT_WEBHOOK_URL

try {
    $response = Invoke-RestMethod -Uri $healthUrl -Method Get -TimeoutSec 10
    if (-not $response.ok) {
        throw "Health endpoint returned non-ok payload"
    }
    Write-Host "Health check OK"
}
catch {
    Write-Error "Health check failed: $($_.Exception.Message)"
    if ($webhookUrl) {
        $body = @{
            title = "ContractIQ health check failed"
            timestamp = (Get-Date).ToString("o")
            message = $_.Exception.Message
            url = $healthUrl
        } | ConvertTo-Json

        Invoke-RestMethod -Uri $webhookUrl -Method Post -ContentType "application/json" -Body $body | Out-Null
    }
    exit 1
}
