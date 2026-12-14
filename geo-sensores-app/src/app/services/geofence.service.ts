import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { LatLng, haversineDistance } from '../utils/haversine';
import { LocationService } from './location.service';

export interface GeofenceEvent {
  type: 'ENTER' | 'EXIT';
  distance: number;
  timestamp: number;
}

/**
 * Simulación de geofencing: una geocerca circular (centro + radio).
 * Calcula con Haversine si la posición actual del usuario o un punto
 * arbitrario está dentro del radio, y registra eventos de entrada/salida.
 */
@Injectable({ providedIn: 'root' })
export class GeofenceService {
  private location = inject(LocationService);

  /** Centro de la geocerca (por defecto: Zócalo, CDMX). */
  readonly center = signal<LatLng>({ lat: 19.4326, lng: -99.1332 });
  /** Radio en metros. */
  readonly radius = signal(200);
  /** Punto de prueba manual (tocar el mapa o escribir coordenadas). */
  readonly testPoint = signal<LatLng | null>(null);
  /** Historial de entradas/salidas detectadas con la ubicación real. */
  readonly events = signal<GeofenceEvent[]>([]);

  private lastInside: boolean | null = null;

  constructor() {
    // Cada nueva posición (p. ej. de watchPosition) se evalúa contra la geocerca.
    effect(() => {
      this.location.position();
      untracked(() => this.evaluateTransition());
    });
  }

  /** Distancia del usuario al centro (Haversine). */
  readonly userDistance = computed(() => {
    const c = this.location.coords();
    if (!c) return null;
    return haversineDistance({ lat: c.latitude, lng: c.longitude }, this.center());
  });

  readonly userInside = computed(() => {
    const d = this.userDistance();
    return d === null ? null : d <= this.radius();
  });

  readonly testDistance = computed(() => {
    const p = this.testPoint();
    return p ? haversineDistance(p, this.center()) : null;
  });

  readonly testInside = computed(() => {
    const d = this.testDistance();
    return d === null ? null : d <= this.radius();
  });

  /** Debe llamarse cada vez que cambia la posición para detectar transiciones. */
  evaluateTransition(): GeofenceEvent | null {
    const inside = this.userInside();
    const dist = this.userDistance();
    if (inside === null || dist === null) return null;

    let ev: GeofenceEvent | null = null;
    if (this.lastInside !== null && inside !== this.lastInside) {
      ev = { type: inside ? 'ENTER' : 'EXIT', distance: dist, timestamp: Date.now() };
      this.events.update((list) => [ev!, ...list].slice(0, 20));
    }
    this.lastInside = inside;
    return ev;
  }

  /** Reinicia el estado de transición (al cambiar centro o radio). */
  resetTransitions(): void {
    this.lastInside = null;
  }

  setCenter(c: LatLng): void {
    this.center.set(c);
    this.resetTransitions();
  }

  setRadius(r: number): void {
    this.radius.set(Math.max(1, r));
    this.resetTransitions();
  }
}
