import { Injectable, NgZone } from '@angular/core';
import { Subject } from 'rxjs';
import { Network, ConnectionStatus } from '@capacitor/network';

/**
 * Detecta el estado de la conexión con @capacitor/network.
 *  - Network.getStatus()                          -> estado actual (una sola vez)
 *  - Network.addListener('networkStatusChange')   -> cambios en tiempo real
 * Además permite "simular sin conexión" para grabar el video sin apagar el WiFi.
 */
@Injectable({ providedIn: 'root' })
export class RedService {
  private real: ConnectionStatus = {
    connected: typeof navigator !== 'undefined' ? navigator.onLine : true,
    connectionType: 'unknown',
  };
  private forzadoSinConexion = false;

  /** Emite true/false cada vez que cambia el estado efectivo de la conexión */
  readonly cambios = new Subject<boolean>();
  /** Emite cuando se recupera la conexión (dispara la sincronización) */
  readonly reconectado = new Subject<void>();

  constructor(private zona: NgZone) {
    void this.iniciar();
  }

  get conectado(): boolean {
    return this.real.connected && !this.forzadoSinConexion;
  }

  get simulandoSinConexion(): boolean {
    return this.forzadoSinConexion;
  }

  get tipo(): string {
    if (!this.conectado) { return 'Sin conexión'; }
    switch (this.real.connectionType) {
      case 'wifi': return 'WiFi';
      case 'cellular': return 'Datos móviles';
      default: return 'Conectado';
    }
  }

  alternarSimulacion(sinConexion: boolean): void {
    const antes = this.conectado;
    this.forzadoSinConexion = sinConexion;
    this.notificar(antes);
  }

  private async iniciar(): Promise<void> {
    try {
      const estado = await Network.getStatus();
      this.zona.run(() => this.aplicar(estado));
      await Network.addListener('networkStatusChange', (nuevo: ConnectionStatus) => {
        this.zona.run(() => this.aplicar(nuevo));
      });
    } catch {
      // Plan B si el plugin no está disponible: eventos del navegador
      window.addEventListener('online', () => this.zona.run(() => this.aplicar({ connected: true, connectionType: 'unknown' })));
      window.addEventListener('offline', () => this.zona.run(() => this.aplicar({ connected: false, connectionType: 'none' })));
    }
  }

  private aplicar(estado: ConnectionStatus): void {
    const antes = this.conectado;
    this.real = estado;
    this.notificar(antes);
  }

  private notificar(antes: boolean): void {
    const ahora = this.conectado;
    if (antes !== ahora) {
      this.cambios.next(ahora);
      if (ahora) { this.reconectado.next(); }
    }
  }
}
