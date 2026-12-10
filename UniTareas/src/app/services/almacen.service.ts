import { Injectable } from '@angular/core';

/**
 * Persistencia local: guarda los datos en el teléfono (localStorage del WebView)
 * para que la app siga mostrando la información aunque no haya internet
 * y aunque se cierre y se vuelva a abrir.
 */
@Injectable({ providedIn: 'root' })
export class AlmacenService {
  private readonly prefijo = 'unitareas_';

  leer<T>(clave: string, valorPorDefecto: T): T {
    try {
      const texto = localStorage.getItem(this.prefijo + clave);
      return texto ? (JSON.parse(texto) as T) : valorPorDefecto;
    } catch {
      return valorPorDefecto;
    }
  }

  guardar<T>(clave: string, valor: T): void {
    try {
      localStorage.setItem(this.prefijo + clave, JSON.stringify(valor));
    } catch {
      /* almacenamiento lleno o bloqueado: la app sigue funcionando en memoria */
    }
  }
}
