@echo off
chcp 65001 >nul
title UniTareas
echo ================================
echo   UniTareas - iniciando...
echo ================================
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo No se encontro Node.js. Instalalo desde https://nodejs.org ^(version LTS^), reinicia la computadora y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Instalando dependencias ^(solo la primera vez, puede tardar unos minutos^)...
  call npm install
  if errorlevel 1 (
    echo.
    echo Hubo un error en la instalacion. Revisa tu conexion a internet.
    pause
    exit /b 1
  )
)
echo Abriendo la app en http://localhost:4200 ...
call npm start
pause
