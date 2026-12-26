# Starts the EVO AI server on http://localhost:8787
# First run: creates the virtual environment and installs packages.
Set-Location $PSScriptRoot
if (-not (Test-Path .venv)) {
  Write-Host "Setting up Python environment (first run only)..."
  python -m venv .venv
}
# Install packages (quick when nothing changed)
.\.venv\Scripts\python -m pip install -q -r requirements.txt
if (-not (Test-Path .env)) {
  Copy-Item .env.example .env
  Write-Host "Created .env - open it and paste your free GEMINI_API_KEY (from https://aistudio.google.com/apikey), then run this script again." -ForegroundColor Yellow
  exit 1
}
.\.venv\Scripts\python -m uvicorn main:app --port 8787 --reload
