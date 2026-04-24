$IMAGE_NAME = "portfolio-analyzer-ui"
$CONTAINER_NAME = "portfolio-analyzer-ui"
$PORT = 4173

# Ensure Docker Desktop is running
$dockerReady = $false
docker info 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Docker is not running. Starting Docker Desktop..."
    $dockerExe = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
    if (-not (Test-Path $dockerExe)) {
        Write-Error "Docker Desktop not found at '$dockerExe'. Please start Docker Desktop manually and retry."
        exit 1
    }
    Start-Process $dockerExe
    Write-Host "Waiting for Docker to become ready (up to 60 seconds)..."
    $timeout = 60
    $elapsed = 0
    while ($elapsed -lt $timeout) {
        Start-Sleep -Seconds 3
        $elapsed += 3
        docker info 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            $dockerReady = $true
            Write-Host "Docker is ready."
            break
        }
        Write-Host "  Still waiting... ($elapsed/$timeout s)"
    }
    if (-not $dockerReady) {
        Write-Error "Docker did not become ready in time. Please start Docker Desktop manually and retry."
        exit 1
    }
} else {
    Write-Host "Docker is already running."
}

# Stop and remove existing container if running
$existing = docker ps -aq --filter "name=$CONTAINER_NAME"
if ($existing) {
    Write-Host "Stopping existing container..."
    docker stop $CONTAINER_NAME | Out-Null
    docker rm $CONTAINER_NAME | Out-Null
}

# Build the image
Write-Host "Building Docker image..."
docker build -t $IMAGE_NAME .

if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker build failed."
    exit 1
}

# Run the container
Write-Host "Starting container on http://localhost:$PORT ..."
docker run -d --name $CONTAINER_NAME -p "${PORT}:${PORT}" $IMAGE_NAME

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to start container."
    exit 1
}

Write-Host "Container started. Open http://localhost:$PORT"
