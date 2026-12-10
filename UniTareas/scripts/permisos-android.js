/**
 * Agrega al AndroidManifest.xml los permisos que necesitan la conectividad (Semana 4)
 * y el uso de Bluetooth y NFC (Semana 5). Solo agrega lo que falta.
 * Uso: node scripts/permisos-android.js   (o npm run android:sync)
 */
const fs = require('fs');
const ruta = 'android/app/src/main/AndroidManifest.xml';

if (!fs.existsSync(ruta)) {
  console.log('No existe ' + ruta + '. Ejecuta primero: npx cap add android');
  process.exit(0);
}

// [nombre, atributos extra, motivo]
const permisos = [
  ['android.permission.INTERNET', '', 'permite usar internet'],
  ['android.permission.ACCESS_NETWORK_STATE', '', 'permite saber si hay conexión'],
  ['android.permission.ACCESS_WIFI_STATE', '', 'permite saber si la conexión es WiFi'],
  // Bluetooth en Android 11 o menor
  ['android.permission.BLUETOOTH', ' android:maxSdkVersion="30"', 'Bluetooth (Android 11 o menor)'],
  ['android.permission.BLUETOOTH_ADMIN', ' android:maxSdkVersion="30"', 'Bluetooth: buscar y conectar (Android 11 o menor)'],
  ['android.permission.ACCESS_FINE_LOCATION', ' android:maxSdkVersion="30"', 'Android 11 o menor exige ubicación para buscar Bluetooth'],
  // Bluetooth en Android 12 o mayor
  ['android.permission.BLUETOOTH_CONNECT', '', 'Bluetooth: conectar y enviar (Android 12 o mayor)'],
  ['android.permission.BLUETOOTH_SCAN', ' android:usesPermissionFlags="neverForLocation"', 'Bluetooth: buscar dispositivos (Android 12 o mayor)'],
  // NFC
  ['android.permission.NFC', '', 'leer y escribir etiquetas NFC'],
];
// Se declara que NFC y Bluetooth son opcionales, para que la app se pueda instalar en teléfonos sin ellos
const funciones = [
  ['android.hardware.nfc', 'el teléfono puede no tener NFC'],
  ['android.hardware.bluetooth', 'el teléfono puede no tener Bluetooth'],
];

let xml = fs.readFileSync(ruta, 'utf8');
const nuevos = [];
for (const [nombre, extra, motivo] of permisos) {
  if (!xml.includes('"' + nombre + '"')) {
    nuevos.push('    <uses-permission android:name="' + nombre + '"' + extra + ' />');
    console.log('+ ' + nombre + ' (' + motivo + ')');
  } else {
    console.log('= ' + nombre + ' ya estaba');
  }
}
for (const [nombre, motivo] of funciones) {
  if (!xml.includes('"' + nombre + '"')) {
    nuevos.push('    <uses-feature android:name="' + nombre + '" android:required="false" />');
    console.log('+ ' + nombre + ' opcional (' + motivo + ')');
  } else {
    console.log('= ' + nombre + ' ya estaba');
  }
}
if (nuevos.length) {
  xml = xml.replace('</manifest>', nuevos.join('\n') + '\n</manifest>');
  fs.writeFileSync(ruta, xml);
  console.log('AndroidManifest.xml actualizado.');
}
