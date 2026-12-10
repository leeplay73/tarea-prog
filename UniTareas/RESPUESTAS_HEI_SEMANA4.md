# Preparación (HEI) · Semana 4

Escribe estas respuestas con tus palabras. Son una base para que no empieces de cero.

## 1. Diferencia entre getStatus() y addListener
- `Network.getStatus()` pregunta el estado **una sola vez, ahora mismo** (por ejemplo, al abrir la app).
- `Network.addListener('networkStatusChange', ...)` **avisa cada vez que cambia** la conexión, en tiempo real (por ejemplo, cuando se apaga el WiFi). Sin él, la app solo se enteraría si vuelve a preguntar.

## 2. Offline-first: 2 ventajas y 1 desventaja
- Ventaja 1: la app funciona siempre, aunque no haya internet, porque lee y escribe primero en el teléfono.
- Ventaja 2: se siente más rápida, porque no espera la respuesta de un servidor para mostrar datos.
- Desventaja: hay que sincronizar al reconectar y resolver conflictos (por ejemplo, si el mismo dato se cambió en dos dispositivos), lo que hace el código más complejo.

## 3. ¿En qué situación de UniTareas sería crítico funcionar sin internet?
Cuando el estudiante está en el transporte, en una zona con mala señal o en una universidad con WiFi saturado y necesita anotar una tarea o revisar una fecha de entrega. Perder esa anotación por falta de conexión haría la app inútil justo cuando se necesita.

## 4. ¿Por qué hay que declarar permisos en AndroidManifest.xml?
Android protege la información del teléfono y de la red. Una app solo puede usar esos datos si lo declara en el manifiesto, para que el sistema (y el usuario al instalar) sepan qué usa. Sin la declaración, el sistema bloquea el acceso.

Permisos que necesita UniTareas:
- `INTERNET`: para enviar y recibir datos del servidor.
- `ACCESS_NETWORK_STATE`: para saber si hay conexión.
- `ACCESS_WIFI_STATE`: para saber si la conexión es WiFi.
