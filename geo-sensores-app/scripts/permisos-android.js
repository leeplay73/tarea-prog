/**
 * Agrega al AndroidManifest.xml los permisos de ubicación que necesita la app.
 * Uso: node scripts/permisos-android.js   (o npm run android:sync)
 */
const fs = require('fs');
const ruta = 'android/app/src/main/AndroidManifest.xml';

if (!fs.existsSync(ruta)) {
  console.log('No existe ' + ruta + '. Ejecuta primero: npx cap add android');
  process.exit(0);
}

const lineas = [
  '<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />',
  '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />',
  '<uses-feature android:name="android.hardware.location.gps" android:required="false" />',
  '<uses-feature android:name="android.hardware.sensor.accelerometer" android:required="false" />',
  '<uses-feature android:name="android.hardware.sensor.gyroscope" android:required="false" />',
];

let xml = fs.readFileSync(ruta, 'utf8');
const faltan = lineas.filter((l) => !xml.includes(l.match(/name="([^"]+)"/)[1] + '"'));
if (!faltan.length) {
  console.log('AndroidManifest.xml ya tiene todos los permisos.');
  process.exit(0);
}
xml = xml.replace('</manifest>', faltan.map((l) => '    ' + l).join('\n') + '\n</manifest>');
fs.writeFileSync(ruta, xml);
console.log('Permisos agregados:\n  ' + faltan.join('\n  '));
