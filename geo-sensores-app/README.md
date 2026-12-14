# GeoSensores: Unidad VI, Servicios de Localización y Sensores

Aplicación **Ionic 8 + Angular 19 + Capacitor 7** que usa la geolocalización y los sensores de movimiento del dispositivo.

## Requisitos cubiertos

| Requisito | Dónde está |
|---|---|
| Pantalla con latitud, longitud y precisión | Pestaña **Ubicación** (`pages/ubicacion`) |
| Mapa interactivo Leaflet + OpenStreetMap con marcador del usuario | Pestaña **Mapa** (`pages/mapa`) |
| Rastreo continuo con `watchPosition()` | `services/location.service.ts` → `startTracking()` / `stopTracking()` (`clearWatch`) |
| Manejo de errores: sin señal GPS, permiso denegado, GPS desactivado, tiempo agotado | `LocationService.mapError()` + `components/location-error.component.ts` |
| Geofencing con la fórmula de Haversine | `utils/haversine.ts` + `services/geofence.service.ts` + pestaña **Geocerca** |
| Sensor del dispositivo con `@capacitor/motion` (acelerómetro **y** giroscopio) | `services/motion.service.ts` + pestaña **Sensores** |

## Funcionalidades

- **Ubicación**: `getCurrentPosition()` con alta precisión; muestra latitud, longitud, precisión (con indicador de calidad), altitud, velocidad, rumbo y hora. El botón *Iniciar rastreo continuo* activa `watchPosition()` y muestra las últimas lecturas.
- **Mapa**: marcador animado en tu posición, círculo de precisión, línea del recorrido durante el rastreo y círculo de la geocerca (verde si estás dentro, rojo si estás fuera). Al tocar el mapa colocas un punto de prueba o mueves la geocerca. El centro también se puede arrastrar.
- **Geocerca**: configuras el centro (coordenadas o tu ubicación) y el radio (10–2000 m). Calcula con Haversine si tú o un punto de prueba están dentro, cuánto falta para entrar o salir, y genera puntos aleatorios. Al entrar o salir durante el rastreo aparece un aviso y el teléfono vibra.
- **Sensores**: acelerómetro (X/Y/Z, magnitud y gráfica en tiempo real), detección de sacudidas con umbral ajustable, nivel de burbuja, giroscopio (`rotationRate` α/β/γ) y orientación del dispositivo.

### Fórmula de Haversine

```
a = sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2)
c = 2 · atan2(√a, √(1−a))
d = R · c          (R = 6 371 000 m)
dentro ⇔ d ≤ radio
```

### Errores de ubicación que se manejan

| Caso | Cómo se detecta |
|---|---|
| Permiso denegado | `checkPermissions()`/`requestPermissions()` o código W3C `1` |
| GPS desactivado | Error nativo *"Location services are not enabled"* |
| Sin señal GPS | Código W3C `2` (POSITION_UNAVAILABLE) |
| Tiempo agotado | Código W3C `3` (TIMEOUT, 15 s) |
| No soportado | Navegador sin `navigator.geolocation` |

Cada error muestra una tarjeta con la explicación y un botón **Reintentar**.

## Ejecutar

```bash
npm install
npm start            # abre http://localhost:4200
```

En el navegador de escritorio la ubicación funciona (el navegador pide permiso), pero un PC no tiene acelerómetro. Para probar los sensores usa un teléfono, o en Chrome DevTools abre **⋮ → More tools → Sensors** para simular ubicación y orientación.

### En el celular (navegador, misma red Wi-Fi)

```bash
npm run start:movil
```

Abre en el celular `https://<IP-de-tu-PC>:4200` (la IP sale con `ipconfig`) y acepta la advertencia del certificado. Se usa HTTPS porque los navegadores solo dan ubicación y sensores en páginas seguras.

### Android

```bash
npx cap add android         # solo la primera vez
npm run android:sync        # compila, sincroniza y agrega permisos de ubicación al AndroidManifest
npx cap open android        # abre Android Studio → Run
```

### iOS (opcional)

Después de `npx cap add ios`, agrega en `ios/App/App/Info.plist`:

```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>Se usa para mostrar tu ubicación en el mapa y la geocerca.</string>
<key>NSMotionUsageDescription</key>
<string>Se usa para leer el acelerómetro y el giroscopio.</string>
```

## Estructura

```
src/app/
├── utils/haversine.ts                 Fórmula de Haversine + isInsideGeofence()
├── services/
│   ├── location.service.ts            Permisos, getCurrentPosition, watchPosition, errores
│   ├── geofence.service.ts            Geocerca circular y eventos de entrada/salida
│   └── motion.service.ts              @capacitor/motion: acelerómetro, giroscopio y orientación
├── components/location-error.component.ts
├── tabs/tabs.page.ts                  Pestañas y avisos de la geocerca
└── pages/{ubicacion,mapa,geocerca,sensores}
```
