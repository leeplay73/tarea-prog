import { Injectable } from '@angular/core';
import { AlmacenService } from './almacen.service';
import { RedService } from './red.service';
import { Operacion, SEMILLA, Tarea } from './modelos';

/**
 * Servidor simulado para la demostración: guarda sus datos aparte de los del
 * teléfono y solo responde si hay conexión. Así se ve de verdad qué se envía
 * al reconectar. Para usar un servidor real, cambia estos métodos por llamadas
 * HttpClient a tu API (la lógica de la cola no cambia).
 */
@Injectable({ providedIn: 'root' })
export class ServidorService {
  private readonly clave = 'servidor';

  constructor(private almacen: AlmacenService, private red: RedService) {
    if (this.almacen.leer<Tarea[] | null>(this.clave, null) === null) {
      this.almacen.guardar(this.clave, SEMILLA.map(t => ({ ...t })));
    }
  }

  get total(): number {
    return this.registros().length;
  }

  async aplicar(op: Operacion): Promise<void> {
    await this.respuesta();
    let datos = this.registros();
    if (op.tipo === 'eliminar') {
      datos = datos.filter(t => t.id !== op.id);
    } else if (op.tarea) {
      const nueva: Tarea = { ...op.tarea, sincronizada: true };
      const i = datos.findIndex(t => t.id === nueva.id);
      if (i >= 0) { datos[i] = nueva; } else { datos.unshift(nueva); }
    }
    this.almacen.guardar(this.clave, datos);
  }

  /** Simula que otro dispositivo creó una tarea en el servidor */
  async nuevaRemota(): Promise<void> {
    await this.respuesta();
    const datos = this.registros();
    const id = Math.max(1000, ...datos.map(t => t.id)) + 1;
    datos.unshift({
      id,
      titulo: 'Tarea nueva #' + id,
      detalle: 'Llegó desde el servidor al actualizar',
      completada: false,
      sincronizada: true,
    });
    this.almacen.guardar(this.clave, datos);
  }

  async descargar(): Promise<Tarea[]> {
    await this.respuesta();
    return this.registros();
  }

  private registros(): Tarea[] {
    return this.almacen.leer<Tarea[]>(this.clave, []);
  }

  private async respuesta(): Promise<void> {
    await new Promise<void>(resolve => setTimeout(resolve, 500));
    if (!this.red.conectado) { throw new Error('Sin conexión'); }
  }
}
