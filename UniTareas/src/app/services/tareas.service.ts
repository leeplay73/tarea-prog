import { Injectable } from '@angular/core';
import { AlmacenService } from './almacen.service';
import { RedService } from './red.service';
import { ServidorService } from './servidor.service';
import { Operacion, SEMILLA, Tarea } from './modelos';
import { TareaCompartida, clave } from './protocolo';

export type ResultadoActualizar = 'ok' | 'sin-conexion';

/**
 * Estrategia offline-first:
 *  1. Todo cambio se aplica primero en el teléfono y se guarda al instante.
 *  2. Cada cambio entra a una cola de sincronización (también guardada).
 *  3. Si hay conexión, la cola se envía al servidor; si no, espera.
 *  4. Al reconectar, la cola se envía sola.
 */
@Injectable({ providedIn: 'root' })
export class TareasService {
  tareas: Tarea[];
  cola: Operacion[];
  sincronizando = false;
  ultimaSync: number | null;
  registro: string[];
  private contador: number;

  constructor(
    private almacen: AlmacenService,
    private red: RedService,
    private servidor: ServidorService,
  ) {
    this.tareas = this.almacen.leer<Tarea[]>('tareas', SEMILLA.map(t => ({ ...t })));
    this.cola = this.almacen.leer<Operacion[]>('cola', []);
    this.ultimaSync = this.almacen.leer<number | null>('ultimaSync', null);
    this.registro = this.almacen.leer<string[]>('registro', []);
    this.contador = Math.max(5, ...this.tareas.map(t => t.id).filter(id => id < 1000)) + 1;

    this.red.reconectado.subscribe(() => { void this.sincronizar(); });
    if (this.cola.length && this.red.conectado) { void this.sincronizar(); }
  }

  get pendientes(): number {
    return this.cola.length;
  }

  // ---------- cambios del usuario ----------
  agregar(titulo: string): void {
    const t: Tarea = {
      id: this.contador++,
      titulo,
      detalle: 'Nueva tarea · Sin fecha',
      completada: false,
      sincronizada: false,
    };
    this.tareas.unshift(t);
    this.encolar({ tipo: 'crear', tarea: { ...t }, fecha: Date.now() });
  }

  /** Agrega tareas recibidas de otro dispositivo (Bluetooth o NFC) sin duplicar las que ya existen */
  importar(recibidas: TareaCompartida[], origen: string): { nuevas: number; repetidas: number } {
    const existentes = new Set(this.tareas.map(t => clave(t.titulo)));
    let nuevas = 0;
    let repetidas = 0;
    for (const r of recibidas) {
      const k = clave(r.titulo);
      if (existentes.has(k)) { repetidas++; continue; }
      existentes.add(k);
      const t: Tarea = {
        id: this.contador++,
        titulo: r.titulo,
        detalle: r.detalle || 'Recibida de ' + origen,
        completada: r.completada,
        sincronizada: false,
      };
      this.tareas.unshift(t);
      this.encolar({ tipo: 'crear', tarea: { ...t }, fecha: Date.now() });
      nuevas++;
    }
    this.anotar(`Importadas ${nuevas} tarea(s) de ${origen}` + (repetidas ? ` (${repetidas} ya existían)` : ''));
    this.persistir();
    return { nuevas, repetidas };
  }

  alternar(id: number): void {
    const t = this.tareas.find(x => x.id === id);
    if (!t) { return; }
    t.completada = !t.completada;
    t.detalle = t.detalle.replace(' · Completada', '');
    if (t.completada) { t.detalle += ' · Completada'; }
    t.sincronizada = false;
    this.encolar({ tipo: 'actualizar', tarea: { ...t }, fecha: Date.now() });
  }

  eliminar(id: number): void {
    this.tareas = this.tareas.filter(t => t.id !== id);
    const nuncaSubida = this.cola.some(o => o.tipo === 'crear' && o.tarea?.id === id);
    this.cola = this.cola.filter(o => o.tarea?.id !== id && o.id !== id);
    if (nuncaSubida) {
      // La tarea nació sin conexión y se borró antes de subir: el servidor nunca la vio
      this.anotar('Tarea creada y eliminada sin conexión: no hay nada que enviar');
      this.persistir();
    } else {
      this.encolar({ tipo: 'eliminar', id, fecha: Date.now() });
    }
  }

  // ---------- actualizar (pull-to-refresh) ----------
  async actualizar(): Promise<ResultadoActualizar> {
    if (!this.red.conectado) {
      this.anotar('Sin conexión: no se pudo actualizar, se muestran los datos guardados');
      this.persistir();
      return 'sin-conexion';
    }
    try {
      await this.sincronizar();
      await this.servidor.nuevaRemota();
      const remotas = await this.servidor.descargar();
      const nuevas = remotas.filter(r =>
        !this.tareas.some(t => t.id === r.id) &&
        !this.cola.some(o => o.tipo === 'eliminar' && o.id === r.id));
      this.tareas.unshift(...nuevas.map(r => ({ ...r, sincronizada: true })));
      this.anotar(nuevas.length ? `Se descargaron ${nuevas.length} tarea(s) nueva(s)` : 'Todo está al día');
      this.persistir();
      return 'ok';
    } catch {
      this.anotar('Se perdió la conexión al actualizar');
      this.persistir();
      return 'sin-conexion';
    }
  }

  // ---------- sincronización ----------
  async sincronizar(): Promise<void> {
    if (this.sincronizando || !this.red.conectado || this.cola.length === 0) { return; }
    this.sincronizando = true;
    this.anotar(`Sincronizando ${this.cola.length} cambio(s)…`);
    try {
      while (this.cola.length > 0) {
        const op = this.cola[0];
        await this.servidor.aplicar(op);
        const i = this.cola.indexOf(op);
        if (i >= 0) { this.cola.splice(i, 1); }
        if (op.tarea) {
          const id = op.tarea.id;
          const local = this.tareas.find(t => t.id === id);
          if (local && !this.cola.some(o => o.tarea?.id === id)) { local.sincronizada = true; }
        }
        this.persistir();
      }
      this.ultimaSync = Date.now();
      this.anotar('Sincronización completa');
    } catch {
      this.anotar('Se perdió la conexión. Los cambios que faltan se enviarán al reconectar');
    } finally {
      this.sincronizando = false;
      this.persistir();
    }
  }

  // ---------- internos ----------
  private encolar(op: Operacion): void {
    const existente = op.tarea ? this.cola.findIndex(o => o.tarea?.id === op.tarea!.id) : -1;
    if (existente >= 0) {
      // Varios cambios sobre la misma tarea: se envía solo la última versión
      this.cola[existente] = { ...this.cola[existente], tarea: op.tarea, fecha: op.fecha };
    } else {
      this.cola.push(op);
    }
    this.anotar(this.red.conectado
      ? 'Cambio guardado, enviando al servidor…'
      : 'Sin conexión: cambio guardado en el teléfono');
    this.persistir();
    if (this.red.conectado) { void this.sincronizar(); }
  }

  private anotar(mensaje: string): void {
    const hora = new Date().toLocaleTimeString('es-DO');
    this.registro = [`${hora} · ${mensaje}`, ...this.registro].slice(0, 30);
  }

  private persistir(): void {
    this.almacen.guardar('tareas', this.tareas);
    this.almacen.guardar('cola', this.cola);
    this.almacen.guardar('ultimaSync', this.ultimaSync);
    this.almacen.guardar('registro', this.registro);
  }
}
