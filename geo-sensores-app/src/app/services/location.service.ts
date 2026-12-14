import { Injectable, NgZone, computed, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Geolocation, Position, PositionOptions } from '@capacitor/geolocation';

export type LocationErrorKind =
  | 'PERMISSION_DENIED'
  | 'GPS_DISABLED'
  | 'POSITION_UNAVAILABLE'
  | 'TIMEOUT'
  | 'NOT_SUPPORTED'
  | 'UNKNOWN';

export interface LocationError {
  kind: LocationErrorKind;
  title: string;
  message: string;
  raw?: unknown;
}

export interface TrackPoint {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}

const HIGH_ACCURACY: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 0,
};

/**
 * Servicio central de geolocalización.
 * Envuelve @capacitor/geolocation y expone el estado con signals
 * para que todas las páginas (ubicación, mapa, geocerca) lo compartan.
 */
@Injectable({ providedIn: 'root' })
export class LocationService {
  private zone = inject(NgZone);
  private watchId: string | null = null;

  /** Última posición conocida. */
  readonly position = signal<Position | null>(null);
  /** Último error (null si la última lectura fue correcta). */
  readonly error = signal<LocationError | null>(null);
  /** Indica si hay una petición puntual en curso. */
  readonly loading = signal(false);
  /** Indica si watchPosition() está activo. */
  readonly tracking = signal(false);
  /** Recorrido acumulado durante el rastreo. */
  readonly track = signal<TrackPoint[]>([]);
  /** Número de actualizaciones recibidas por watchPosition(). */
  readonly updates = signal(0);

  readonly coords = computed(() => this.position()?.coords ?? null);

  // ---------------------------------------------------------------- permisos

  /** Verifica y, si hace falta, solicita permisos. Lanza LocationError si se niegan. */
  async ensurePermissions(): Promise<void> {
    // En web no existe requestPermissions(): el navegador pregunta solo.
    if (!Capacitor.isNativePlatform()) {
      if (!('geolocation' in navigator)) {
        throw this.buildError('NOT_SUPPORTED');
      }
      return;
    }

    let status;
    try {
      status = await Geolocation.checkPermissions();
    } catch (e) {
      // Android lanza este error cuando los servicios de ubicación están apagados.
      throw this.mapError(e);
    }

    if (status.location === 'granted' || status.coarseLocation === 'granted') return;

    if (status.location === 'denied') {
      throw this.buildError('PERMISSION_DENIED');
    }

    try {
      status = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] });
    } catch (e) {
      throw this.mapError(e);
    }
    if (status.location !== 'granted' && status.coarseLocation !== 'granted') {
      throw this.buildError('PERMISSION_DENIED');
    }
  }

  // ------------------------------------------------------ posición puntual

  /** Obtiene la ubicación actual (getCurrentPosition). */
  async getCurrentPosition(): Promise<Position | null> {
    this.loading.set(true);
    try {
      await this.ensurePermissions();
      const pos = await Geolocation.getCurrentPosition(HIGH_ACCURACY);
      this.position.set(pos);
      this.error.set(null);
      return pos;
    } catch (e) {
      this.error.set(this.isLocationError(e) ? e : this.mapError(e));
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  // ------------------------------------------------------ rastreo continuo

  /** Inicia el rastreo continuo con watchPosition(). */
  async startTracking(): Promise<void> {
    if (this.watchId) return;
    try {
      await this.ensurePermissions();
    } catch (e) {
      this.error.set(this.isLocationError(e) ? e : this.mapError(e));
      return;
    }

    this.track.set([]);
    this.updates.set(0);
    this.tracking.set(true);

    try {
      this.watchId = await Geolocation.watchPosition(HIGH_ACCURACY, (pos, err) => {
        // En plataformas nativas el callback puede llegar fuera de la zona de Angular.
        this.zone.run(() => {
          if (err || !pos) {
            this.error.set(this.mapError(err));
            return;
          }
          this.error.set(null);
          this.position.set(pos);
          this.updates.update((n) => n + 1);
          this.track.update((t) => [
            ...t,
            {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              timestamp: pos.timestamp,
            },
          ]);
        });
      });
    } catch (e) {
      this.tracking.set(false);
      this.watchId = null;
      this.error.set(this.mapError(e));
    }
  }

  /** Detiene el rastreo (clearWatch). */
  async stopTracking(): Promise<void> {
    if (this.watchId) {
      await Geolocation.clearWatch({ id: this.watchId });
      this.watchId = null;
    }
    this.tracking.set(false);
  }

  clearError(): void {
    this.error.set(null);
  }

  // --------------------------------------------------- manejo de errores

  private isLocationError(e: unknown): e is LocationError {
    return !!e && typeof e === 'object' && 'kind' in e && 'title' in e;
  }

  /**
   * Traduce errores del navegador (GeolocationPositionError) y de los
   * plugins nativos de Android/iOS a un tipo uniforme.
   */
  mapError(e: unknown): LocationError {
    if (this.isLocationError(e)) return e;

    const anyErr = e as { code?: number | string; message?: string } | null | undefined;
    const code = anyErr?.code;
    const msg = (anyErr?.message ?? String(e ?? '')).toLowerCase();

    // Códigos estándar del W3C: 1 = PERMISSION_DENIED, 2 = POSITION_UNAVAILABLE, 3 = TIMEOUT
    if (code === 1 || msg.includes('denied') || msg.includes('permission')) {
      return this.buildError('PERMISSION_DENIED', e);
    }
    if (
      msg.includes('location services are not enabled') ||
      msg.includes('location disabled') ||
      msg.includes('location services disabled') ||
      msg.includes('gps') ||
      msg.includes('not enabled')
    ) {
      return this.buildError('GPS_DISABLED', e);
    }
    if (code === 3 || msg.includes('timeout') || msg.includes('timed out')) {
      return this.buildError('TIMEOUT', e);
    }
    if (code === 2 || msg.includes('unavailable')) {
      return this.buildError('POSITION_UNAVAILABLE', e);
    }
    if (msg.includes('not implemented') || msg.includes('not supported')) {
      return this.buildError('NOT_SUPPORTED', e);
    }
    return this.buildError('UNKNOWN', e);
  }

  private buildError(kind: LocationErrorKind, raw?: unknown): LocationError {
    const texts: Record<LocationErrorKind, [string, string]> = {
      PERMISSION_DENIED: [
        'Permiso denegado',
        'La aplicación no tiene permiso para acceder a la ubicación. Habilítalo en Ajustes > Aplicaciones > GeoSensores > Permisos (o en la configuración del sitio del navegador).',
      ],
      GPS_DISABLED: [
        'GPS desactivado',
        'Los servicios de ubicación del dispositivo están apagados. Activa el GPS / Ubicación desde el panel de ajustes rápidos e inténtalo de nuevo.',
      ],
      POSITION_UNAVAILABLE: [
        'Sin señal GPS',
        'No se pudo determinar la posición. Puede que estés en interiores o sin cobertura. Muévete a un lugar abierto e inténtalo de nuevo.',
      ],
      TIMEOUT: [
        'Tiempo de espera agotado',
        'El GPS tardó demasiado en responder (más de 15 s). Revisa la señal y vuelve a intentarlo.',
      ],
      NOT_SUPPORTED: [
        'No soportado',
        'Este dispositivo o navegador no ofrece servicios de geolocalización.',
      ],
      UNKNOWN: ['Error desconocido', 'Ocurrió un error inesperado al obtener la ubicación.'],
    };
    const [title, message] = texts[kind];
    return { kind, title, message, raw };
  }
}
