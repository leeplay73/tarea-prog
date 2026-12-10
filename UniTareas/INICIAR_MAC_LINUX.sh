#!/bin/bash
cd "$(dirname "$0")"
echo "================================"
echo "  UniTareas - iniciando..."
echo "================================"
if ! command -v node >/dev/null 2>&1; then
  echo "No se encontró Node.js. Instálalo desde https://nodejs.org (versión LTS) y vuelve a ejecutar este archivo."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "Instalando dependencias (solo la primera vez, puede tardar unos minutos)..."
  npm install || { echo "Error en la instalación. Revisa tu conexión a internet."; exit 1; }
fi
echo "Abriendo la app en http://localhost:4200 ..."
npm start
