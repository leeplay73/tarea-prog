import { Injectable, NgZone } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { AlmacenService } from './almacen.service';
import {
  MIME_NFC, Paquete, TareaCompartida, ajustarANfc, aBytes, deBytes, desempaquetar,
} from './protocolo';

/**
 * NFC con etiquetas (tags) NDEF.
 * Plugin real (Android/iOS):  npm install @capgo/capacitor-nfc  &&  npx cap sync android
 * Se llama por nombre (registerPlugin) para que la app compile aunque no esté instalado;
 * en ese caso se usa una "etiqueta virtual" guardada en el teléfono para poder demostrar el flujo.
 */
interface RegistroNdef { tnf: number; type: number[]; id: number[]; payload: number[]; }
interface PluginNfc {
  isSupported?(): Promise<{ supported: boolean }>;
  startScanning(o?: any): Promise<void>;
  stopScanning(): Promise<void>;
  write(o: { records: RegistroNdef[]; allowFormat?: boolean }): Promise<void>;
  addListener(ev: string, cb: (e: any) => void): Promise<{ remove(): Promise<void> }>;
}

export interface ResultadoEscritura { incluidas: number; omitidas: number; bytes: number; }

/** Capacidad aproximada de las etiquetas más comunes */
export const ETIQUETAS = [
  { nombre: 'NTAG213 (144 bytes)', bytes: 144 },
  { nombre: 'NTAG215 (504 bytes)', bytes: 504 },
  { nombre: 'NTAG216 (888 bytes)', bytes: 888 },
];

@Injectable({ providedIn: 'root' })
export class NfcService {
  modo: 'sin-iniciar' | 'real' | 'simulado' = 'sin-iniciar';
  etiqueta = '';
  private plugin: PluginNfc | null = null;

  constructor(private zona: NgZone, private almacen: AlmacenService) {}

  async iniciar(): Promise<void> {
    if (this.modo !== 'sin-iniciar') { return; }
    if (Capacitor.isNativePlatform()) {
      try {
        const p = registerPlugin<PluginNfc>('CapacitorNfc');
        if (p.isSupported) {
          const r = await p.isSupported();
          if (!r.supported) { throw new Error('Este teléfono no tiene NFC'); }
        }
        this.plugin = p;
        this.modo = 'real';
        this.etiqueta = 'NFC real (etiquetas NDEF)';
        return;
      } catch { /* cae a simulación */ }
    }
    this.modo = 'simulado';
    this.etiqueta = 'Simulación (etiqueta virtual guardada en el teléfono)';
  }

  /** Escribe las tareas en una etiqueta NFC; acerca la etiqueta cuando la app lo pida */
  async escribir(tareas: TareaCompartida[], origen: string, capacidad: number): Promise<ResultadoEscritura> {
    await this.iniciar();
    if (tareas.length === 0) { throw new Error('Selecciona al menos una tarea'); }
    const r = ajustarANfc(tareas, origen, capacidad);

    if (this.modo === 'simulado') {
      this.almacen.guardar('nfc_virtual', r.texto);
      return { incluidas: r.incluidas, omitidas: r.omitidas, bytes: r.bytes };
    }

    const registro: RegistroNdef = { tnf: 0x02, type: aBytes(MIME_NFC), id: [], payload: aBytes(r.texto) };
    const p = this.plugin!;
    let oyentes: { remove(): Promise<void> }[] = [];
    try {
      const etiquetaDetectada = new Promise<void>((ok, fallo) => {
        const t = setTimeout(() => fallo(new Error('No se detectó ninguna etiqueta en 20 segundos')), 20000);
        const alDetectar = () => { clearTimeout(t); ok(); };
        void Promise.all([
          p.addListener('nfcEvent', alDetectar),
          p.addListener('tagDiscovered', alDetectar),
        ]).then(l => { oyentes = l; });
      });
      await p.startScanning({ invalidateAfterFirstRead: false, alertMessage: 'Acerca la etiqueta al teléfono' });
      await etiquetaDetectada;
      await p.write({ records: [registro], allowFormat: true });
    } finally {
      await Promise.all(oyentes.map(o => o.remove().catch(() => undefined)));
      await p.stopScanning().catch(() => undefined);
    }
    return { incluidas: r.incluidas, omitidas: r.omitidas, bytes: r.bytes };
  }

  /** Lee las tareas guardadas en una etiqueta NFC */
  async leer(): Promise<Paquete> {
    await this.iniciar();
    if (this.modo === 'simulado') {
      const texto = this.almacen.leer<string | null>('nfc_virtual', null);
      if (!texto) { throw new Error('La etiqueta virtual está vacía. Escribe una primero'); }
      return desempaquetar(texto);
    }

    const p = this.plugin!;
    let oyentes: { remove(): Promise<void> }[] = [];
    try {
      const texto = await new Promise<string>((ok, fallo) => {
        const t = setTimeout(() => fallo(new Error('No se detectó ninguna etiqueta en 20 segundos')), 20000);
        const alLeer = (e: any) => {
          const encontrado = this.textoDeEvento(e);
          if (encontrado) { clearTimeout(t); ok(encontrado); }
        };
        void Promise.all(['nfcEvent', 'ndefDiscovered', 'ndefMimeDiscovered']
          .map(ev => p.addListener(ev, e => this.zona.run(() => alLeer(e)))))
          .then(l => { oyentes = l; });
        p.startScanning({ invalidateAfterFirstRead: true, alertMessage: 'Acerca la etiqueta al teléfono' })
          .catch(err => { clearTimeout(t); fallo(err); });
      });
      return desempaquetar(texto);
    } finally {
      await Promise.all(oyentes.map(o => o.remove().catch(() => undefined)));
      await p.stopScanning().catch(() => undefined);
    }
  }

  /** Busca en los registros NDEF del evento el texto de un paquete de UniTareas */
  private textoDeEvento(e: any): string | null {
    const mensaje: RegistroNdef[] = e?.tag?.ndefMessage ?? e?.ndefMessage ?? [];
    for (const r of mensaje) {
      if (!Array.isArray(r?.payload)) { continue; }
      const texto = deBytes(r.payload);
      const i = texto.indexOf('UT1|');
      if (i >= 0) { return texto.slice(i); }
    }
    return null;
  }
}
