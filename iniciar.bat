@echo off
title Vibropedia - Simuladores de Vibraciones
echo.
echo   ========================================
echo        VIBROPEDIA - Iniciando...
echo   ========================================
echo.

cd /d "%~dp0"

:: Try the compiled exe first
if exist "Vibropedia.exe" (
    echo   Ejecutando Vibropedia.exe...
    start "" "Vibropedia.exe"
    goto :end
)

:: Fallback to Node.js
where node >nul 2>nul
if %errorlevel% equ 0 (
    echo   Ejecutando con Node.js...
    node server.js
) else (
    echo   ERROR: No se encontro Node.js ni Vibropedia.exe
    echo   Instala Node.js desde https://nodejs.org
    echo   O coloca Vibropedia.exe en esta carpeta.
    pause
)

:end
