import { Injectable, NgZone } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Subject } from 'rxjs';
import { Paquete, SesionBt, TareaCompartida, desempaquetar, empaquetar } from './protocolo';

export interface Dispositivo { nombre: string; direccion: string; }

/** Lo que necesita la app de un "canal Bluetooth", sea real o simulado */
interface TransporteBt {
  readonly simulado: boolean;
  readonly etiqueta: string;
  readonly miNombre: string;
  dispositivos(): Promise<Dispositivo[]>;
  escuchar(): Promise<void>;
  dejarDeEscuchar(): Promise<void>;
  conectar(direccion: string): Promise<void>;
  desconectar(): Promise<void>;
  enviar(texto: string): Promise<void>;
  alRecibir(cb: (datos: string) => void): void;
  cerrar(): void;
}

// ───────────────────────── Bluetooth real (solo Android) ─────────────────────────
/**
 * Plugin comunitario de Bluetooth clásico (RFCOMM) con modo servidor y cliente:
 *   npm install @yesprasoon/capacitor-bluetooth-communication && npx cap sync android
 * Se llama por nombre (registerPlugin) para que la app compile y funcione aunque el plugin
 * no esté instalado: en ese caso se usa el modo simulación.
 */
interface PluginBtReal {
  initialize(): Promise<void>;
  enableBluetooth(): Promise<void>;
  scanDevices(): Promise<any>;
  startServer(): Promise<void>;
  stopServer(): Promise<void>;
  connect(o: { address: string }): Promise<void>;
  disconnect(): Promise<void>;
  sendData(o: { data: string }): Promise<void>;
  addListener(ev: 'dataReceived', cb: (e: { data: string }) => void): Promise<{ remove(): Promise<void> }>;
}
const NOMBRES_PLUGIN = ['BluetoothCommunication', 'BluetoothCommunicationPlugin'];

class TransporteReal implements TransporteBt {
  readonly simulado = false;
  readonly etiqueta = 'Bluetooth clásico (real)';
  readonly miNombre = 'Este teléfono';
  private cb: (d: string) => void = () => undefined;

  private constructor(private p: PluginBtReal) {}

  static async crear(): Promise<TransporteReal | null> {
    if (!Capacitor.isNativePlatform()) { return null; }
    for (const nombre of NOMBRES_PLUGIN) {
      try {
        const p = registerPlugin<PluginBtReal>(nombre);
        await p.initialize();
        await p.enableBluetooth();
        const t = new TransporteReal(p);
        await p.addListener('dataReceived', e => t.cb(e.data));
        return t;
      } catch { /* se prueba el siguiente nombre */ }
    }
    return null;
  }

  async dispositivos(): Promise<Dispositivo[]> {
    const r = await this.p.scanDevices();
    const lista: any[] = r?.devices ?? r?.value ?? r?.paired ?? [];
    return lista.map(d => ({ nombre: d.name || 'Sin nombre', direccion: d.address }));
  }
  escuchar() { return this.p.startServer(); }
  dejarDeEscuchar() { return this.p.stopServer(); }
  conectar(direccion: string) { return this.p.connect({ address: direccion }); }
  desconectar() { return this.p.disconnect(); }
  enviar(texto: string) { return this.p.sendData({ data: texto }); }
  alRecibir(cb: (d: string) => void) { this.cb = cb; }
  cerrar() { void this.p.stopServer().catch(() => undefined); }
}

// ──────────── Simulación: dos pestañas/ventanas del navegador hacen de dos teléfonos ────────────
class TransporteSimulado implements TransporteBt {
  readonly simulado = true;
  readonly etiqueta = 'Simulación (entre ventanas del navegador)';
  readonly miNombre: string;
  private id = Math.random().toString(36).slice(2, 8);
  private canal: BroadcastChannel | null = null;
  private vistos = new Map<string, { nombre: string; t: number }>();
  private escuchando = false;
  private destino: string | null = null;
  private cb: (d: string) => void = () => undefined;
  private latido: any;

  constructor() {
    this.miNombre = 'UniTareas-' + this.id.slice(0, 4).toUpperCase();
    try {
      this.canal = new BroadcastChannel('unitareas-bt-sim');
      this.canal.onmessage = ev => this.alMensaje(ev.data);
      this.anunciar();
      this.latido = setInterval(() => this.anunciar(), 1500);
    } catch { this.canal = null; }
  }

  private anunciar() { this.canal?.postMessage({ k: 'hola', de: this.id, nombre: this.miNombre }); }

  private alMensaje(m: any) {
    if (!m || m.de === this.id) { return; }
    if (m.k === 'hola') {
      const nuevo = !this.vistos.has(m.de);
      this.vistos.set(m.de, { nombre: String(m.nombre), t: Date.now() });
      if (nuevo) { this.anunciar(); }
    } else if (m.k === 'datos' && m.para === this.id && (this.escuchando || this.destino === m.de)) {
      if (this.destino === null) { this.destino = m.de; }  // el servidor responde a quien le escribe
      this.cb(String(m.datos));
    }
  }

  async dispositivos(): Promise<Dispositivo[]> {
    await new Promise(r => setTimeout(r, 400));
    const ahora = Date.now();
    return [...this.vistos.entries()]
      .filter(([, v]) => ahora - v.t < 5000)
      .map(([id, v]) => ({ nombre: v.nombre + ' (simulado)', direccion: id }));
  }
  async escuchar() { this.escuchando = true; }
  async dejarDeEscuchar() { this.escuchando = false; this.destino = null; }
  async conectar(direccion: string) {
    if (!this.vistos.has(direccion)) { throw new Error('El dispositivo ya no está disponible'); }
    this.destino = direccion;
  }
  async desconectar() { if (!this.escuchando) { this.destino = null; } }
  async enviar(texto: string) {
    if (!this.canal) { throw new Error('Este navegador no permite la simulación'); }
    if (!this.destino) { throw new Error('No hay conexión con otro dispositivo'); }
    this.canal.postMessage({ k: 'datos', de: this.id, para: this.destino, datos: texto });
  }
  alRecibir(cb: (d: string) => void) { this.cb = cb; }
  cerrar() { clearInterval(this.latido); this.canal?.close(); }
}

// ───────────────────────────────────── Servicio ─────────────────────────────────────
@Injectable({ providedIn: 'root' })
export class BluetoothService {
  modo: 'sin-iniciar' | 'real' | 'simulado' = 'sin-iniciar';
  etiqueta = '';
  dispositivos: Dispositivo[] = [];
  escuchando = false;
  ocupado = false;
  readonly recibido = new Subject<Paquete>();
  readonly eventos = new Subject<string>();

  private t: TransporteBt | null = null;
  private sesion: SesionBt | null = null;

  constructor(private zona: NgZone) {}

  get nombre(): string { return this.t?.miNombre ?? 'Este teléfono'; }

  /** Intenta el Bluetooth real; si no se puede (navegador o plugin sin instalar) usa la simulación */
  async iniciar(): Promise<void> {
    if (this.t) { return; }
    const real = await TransporteReal.crear();
    this.t = real ?? new TransporteSimulado();
    this.modo = this.t.simulado ? 'simulado' : 'real';
    this.etiqueta = this.t.etiqueta;
    this.sesion = new SesionBt(
      texto => this.t!.enviar(texto),
      texto => {
        const paquete = desempaquetar(texto);          // lanza error si el paquete no sirve
        this.zona.run(() => this.recibido.next(paquete));
      },
    );
    this.t.alRecibir(datos => {
      this.zona.run(() => { void this.sesion!.alRecibirDatos(datos).catch(() => undefined); });
    });
    this.eventos.next(this.t.simulado
      ? 'Modo simulación: abre la app en otra ventana del navegador para hacer de segundo teléfono'
      : 'Bluetooth listo');
  }

  async buscar(): Promise<void> {
    await this.iniciar();
    this.ocupado = true;
    try {
      this.dispositivos = await this.t!.dispositivos();
      this.eventos.next(this.dispositivos.length
        ? `Se encontraron ${this.dispositivos.length} dispositivo(s)`
        : this.modo === 'real'
          ? 'No hay dispositivos emparejados. Empareja el otro teléfono en Ajustes de Bluetooth'
          : 'No hay otras ventanas abiertas');
    } finally { this.ocupado = false; }
  }

  async alternarEscucha(): Promise<void> {
    await this.iniciar();
    if (this.escuchando) {
      await this.t!.dejarDeEscuchar();
      this.escuchando = false;
      this.eventos.next('Dejaste de recibir');
    } else {
      await this.t!.escuchar();
      this.escuchando = true;
      this.eventos.next('Esperando que otro dispositivo envíe tareas…');
    }
  }

  async enviarTareas(direccion: string, tareas: TareaCompartida[]): Promise<void> {
    await this.iniciar();
    if (tareas.length === 0) { throw new Error('Selecciona al menos una tarea'); }
    this.ocupado = true;
    try {
      await this.t!.conectar(direccion);
      await this.sesion!.enviarPaquete(empaquetar(tareas, this.nombre));
      this.eventos.next(`Enviadas ${tareas.length} tarea(s) y confirmadas por el otro dispositivo`);
    } finally {
      await this.t!.desconectar().catch(() => undefined);
      this.ocupado = false;
    }
  }
}
