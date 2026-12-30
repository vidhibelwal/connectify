@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 22 or newer is required: https://nodejs.org & pause & exit /b 1)
if not exist node_modules (
  call npm install || (pause & exit /b 1)
)
call npm run seed -- --if-empty || (pause & exit /b 1)
echo Open http://localhost:5173 once both servers report ready.
call npm run dev
pause
