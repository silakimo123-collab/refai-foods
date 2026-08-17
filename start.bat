@echo off
echo ==========================================
echo    Halawany Website - Starting...
echo ==========================================
echo.

cd /d "%~dp0\backend"

echo [1/2] Installing dependencies...
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo Error installing dependencies!
    pause
    exit /b 1
)

echo.
echo [2/2] Starting server on http://localhost:8000
echo.
echo    Customer Site:  http://localhost:8000
echo    Admin Dashboard: http://localhost:8000/admin.html
echo    API Docs:       http://localhost:8000/docs
echo.
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload

pause
