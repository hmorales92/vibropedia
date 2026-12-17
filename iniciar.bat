@echo off
title Vibropedia - Simuladores de Vibraciones
cd /d "%~dp0"

:: 1. Archivo unico (no necesita nada instalado ni internet)
if exist "Vibropedia.html" (
    start "" "Vibropedia.html"
    goto :eof
)
if exist "dist\Vibropedia.html" (
    start "" "dist\Vibropedia.html"
    goto :eof
)

:: 2. Version de desarrollo con Node.js (usa Plotly desde internet)
where node >nul 2>nul
if %errorlevel% equ 0 (
    echo   Ejecutando la version de desarrollo con Node.js...
    node server.js
) else (
    echo.
    echo   No se encontro Vibropedia.html en esta carpeta.
    echo   Descargalo desde la pestana Actions del repositorio en GitHub
    echo   o generalo con:  npm install  y luego  npm run build
    echo.
    pause
)
