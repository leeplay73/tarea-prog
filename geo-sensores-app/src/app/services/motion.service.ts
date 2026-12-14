import { Injectable, NgZone, inject, signal } from '@angular/core';
import { PluginListenerHandle } from '@capacitor/core';
import { AccelListenerEvent, Motion, RotationRate } from '@capacitor/motion';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Acelerómetro y giroscopio mediante @capacitor/motion.
 *  - 'accel'       -> aceleración (m/s²) y rotationRate (giroscopio, °/s)
 *  - 'orientation' -> orientación absoluta alpha/beta/gamma (°)
 */
@Injectable({ providedIn: 'root' })
export class MotionService {
  private zone = inject(NgZone);
  private accelHandle?: PluginListenerHandle;
  private orientHandle?: PluginListenerHandle;
  private lastUiUpdate = 0;
  private lastShake = 0;

  readonly running = signal(false);
  readonly error = signal<string | null>(null);
  readonly acceleration = signal<Vec3>({ x: 0, y: 0, z: 0 });
  readonly accelWithGravity = signal<Vec3>({ x: 0, y: 0, z: 0 });
  readonly rotationRate = signal<RotationRate>({ alpha: 0, beta: 0, gamma: 0 });
  readonly orientation = signal<RotationRate>({ alpha: 0, beta: 0, gamma: 0 });
  readonly magnitude = signal(0);
  readonly shakes = signal(0);
  readonly samples = signal(0);
  /** Historial corto de magnitudes para la gráfica. */
  readonly history = signal<number[]>([]);

  /** Umbral (m/s²) a partir del cual se considera una "sacudida". */
  shakeThreshold = 15;

  async start(): Promise<void> {
    if (this.running()) return;
    this.error.set(null);

    // iOS 13+ en Safari requiere pedir permiso explícito desde un gesto del usuario.
    const DME = (globalThis as any).DeviceMotionEvent;
    if (DME && typeof DME.requestPermission === 'function') {
      try {
        // Algunos navegadores nunca resuelven la promesa si no pueden mostrar el diálogo:
        // se limita la espera a 4 s y se continúa (los datos simplemente no llegarán si no hay permiso).
        const res = await Promise.race([
          DME.requestPermission() as Promise<string>,
          new Promise<string>((r) => setTimeout(() => r('timeout'), 4000)),
        ]);
        if (res === 'denied') {
          this.error.set('Permiso para sensores de movimiento denegado.');
          return;
        }
      } catch {
        this.error.set('No se pudo solicitar permiso para los sensores de movimiento.');
        return;
      }
    }

    if (typeof window !== 'undefined' && !('DeviceMotionEvent' in window)) {
      this.error.set('Este dispositivo/navegador no expone acelerómetro ni giroscopio.');
      return;
    }

    try {
      this.accelHandle = await Motion.addListener('accel', (ev) => this.onAccel(ev));
      this.orientHandle = await Motion.addListener('orientation', (ev) =>
        this.zone.run(() => this.orientation.set(ev)),
      );
      this.running.set(true);

      // Si en 2 s no llegan muestras, probablemente no hay sensor (p. ej. un PC de escritorio).
      setTimeout(() => {
        if (this.running() && this.samples() === 0) {
          this.error.set(
            'No se reciben datos del sensor. Ejecuta la app en un dispositivo móvil real (los PC de escritorio no tienen acelerómetro).',
          );
        }
      }, 2000);
    } catch (e) {
      this.error.set('Error al iniciar los sensores: ' + ((e as Error)?.message ?? e));
    }
  }

  async stop(): Promise<void> {
    await this.accelHandle?.remove();
    await this.orientHandle?.remove();
    this.accelHandle = this.orientHandle = undefined;
    this.running.set(false);
  }

  resetShakes(): void {
    this.shakes.set(0);
  }

  private onAccel(ev: AccelListenerEvent): void {
    const a = ev.acceleration ?? { x: 0, y: 0, z: 0 };
    const g = ev.accelerationIncludingGravity ?? { x: 0, y: 0, z: 0 };
    const mag = Math.sqrt((g.x ?? 0) ** 2 + (g.y ?? 0) ** 2 + (g.z ?? 0) ** 2);
    const now = Date.now();

    // Detección de sacudida: magnitud por encima del umbral, con 800 ms de enfriamiento.
    const shake = mag > this.shakeThreshold && now - this.lastShake > 800;
    if (shake) this.lastShake = now;

    // Limitar actualizaciones de UI a ~20 fps para no saturar Angular.
    if (!shake && now - this.lastUiUpdate < 50) {
      this.samples.update((n) => n + 1);
      return;
    }
    this.lastUiUpdate = now;

    this.zone.run(() => {
      this.samples.update((n) => n + 1);
      this.acceleration.set({ x: a.x ?? 0, y: a.y ?? 0, z: a.z ?? 0 });
      this.accelWithGravity.set({ x: g.x ?? 0, y: g.y ?? 0, z: g.z ?? 0 });
      this.rotationRate.set(ev.rotationRate ?? { alpha: 0, beta: 0, gamma: 0 });
      this.magnitude.set(mag);
      this.history.update((h) => [...h.slice(-59), mag]);
      if (shake) {
        this.shakes.update((n) => n + 1);
        navigator.vibrate?.(150);
      }
    });
  }
}
