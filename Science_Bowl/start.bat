@echo off
echo Starting Science Bowl Quiz Application...
echo.
echo Step 1: Starting Python Backend Server...
start "Science Bowl Backend" python main.py
timeout /t 3 /nobreak > nul
echo.
echo Step 2: Opening Web Application...
start index.html
echo.
echo ========================================
echo Science Bowl Quiz is now running!
echo ========================================
echo.
echo Backend Server: http://localhost:5000
echo.
echo To stop the backend server, close the 
echo "Science Bowl Backend" window.
echo.
pause
