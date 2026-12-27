@echo off
rem Abre o app no Chrome ou Edge. Feche esta janela para encerrar.
cd /d "%~dp0app"
start "" /b cmd /c "timeout /t 2 >nul & (start chrome --app=http://localhost:8711/ || start msedge --app=http://localhost:8711/)"
python -m http.server 8711 --bind 127.0.0.1
pause
