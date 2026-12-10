# UniTareas

Gestor de tareas universitarias hecho con Ionic 8 y Angular 18 (componentes standalone).

## Ejecutar (la forma más fácil)
- **Windows:** doble clic en `INICIAR_WINDOWS.bat`
- **Mac/Linux:** ejecuta `./INICIAR_MAC_LINUX.sh`

Necesitas Node.js (https://nodejs.org, versión LTS) e internet la primera vez. El script instala todo y abre la app en http://localhost:4200.

También puedes hacerlo a mano:
```bash
npm install
npm start          # abre http://localhost:4200
```
En Chrome: F12, luego Ctrl + Shift + M (modo celular).

## Probar en Android
```bash
npm run build
npx cap add android
npx cap sync
npx cap open android     # abre Android Studio y pulsa Run
```

## Gestos
| Gesto | Dónde | Cómo probarlo |
|---|---|---|
| Swipe para eliminar | Tareas | Arrastra una tarea hacia la izquierda |
| Pull-to-refresh | Inicio y Tareas | Arrastra hacia abajo desde arriba |
| Pinch/Zoom | Material de estudio | Dos dedos, o Ctrl + rueda, o los botones flotantes |
| Long-press | Tareas | Mantén presionada una tarea 0,6 s |

## Semana 4: conectividad y modo offline
- `@capacitor/network` detecta el estado de la red (`getStatus()` y `networkStatusChange`).
- Los datos se guardan en el teléfono y los cambios hechos sin conexión entran a una cola.
- Al reconectar, la cola se envía sola al servidor (simulado).
- La pantalla **Conectividad** muestra el estado, la cola, el registro y permite simular "sin conexión".

Después de copiar estos archivos: `npm install` y luego `npm run android:sync`.

## Semana 5 · Conectividad entre dispositivos (Bluetooth y NFC)

Nueva pantalla **Compartir tareas** (menú → "Compartir tareas", ruta `/compartir`).

- **Bluetooth clásico**: un teléfono pulsa *Recibir tareas*; el otro busca dispositivos emparejados, toca el nombre y envía las tareas elegidas. El receptor confirma (ACK) y el emisor avisa si no hubo respuesta.
- **NFC**: escribe las tareas en una etiqueta NDEF (NTAG213/215/216, se envían las que caben) y las lee con otro teléfono.
- Lo recibido se revisa e importa sin duplicar títulos; entra a la cola de sincronización de la Semana 4.
- **Modo simulación** (navegador o sin plugins): dos ventanas del navegador hacen de dos teléfonos y NFC usa una etiqueta virtual. La pantalla muestra una etiqueta verde (real) o naranja (simulación).

Archivos: `services/protocolo.ts` (formato, tramas, confirmación), `services/bluetooth.service.ts`, `services/nfc.service.ts`, `pages/compartir/compartir.page.ts`, `scripts/permisos-android.js` (permisos de Bluetooth y NFC).

Para usar el modo real en Android (opcional, la app compila sin ellos):

```
npm install @yesprasoon/capacitor-bluetooth-communication
npm install @capgo/capacitor-nfc@6
npm run android:sync
```

Wi-Fi Direct se investigó pero no se implementó (exige código nativo Android y no hay plugin de Capacitor mantenido).
