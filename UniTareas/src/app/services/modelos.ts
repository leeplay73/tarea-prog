export interface Tarea {
  id: number;
  titulo: string;
  detalle: string;
  completada: boolean;
  /** true cuando el servidor ya tiene la última versión de esta tarea */
  sincronizada: boolean;
}

/** Un cambio hecho sin conexión que está esperando ser enviado al servidor */
export interface Operacion {
  tipo: 'crear' | 'actualizar' | 'eliminar';
  tarea?: Tarea;   // para crear y actualizar
  id?: number;     // para eliminar
  fecha: number;
}

export const SEMILLA: Tarea[] = [
  { id: 1, titulo: 'Tarea 3 – Sistemas numéricos', detalle: 'Arquitectura de Hardware · Vie 28 nov', completada: false, sincronizada: true },
  { id: 2, titulo: 'Informe de marketing digital', detalle: 'Marketing Digital · Lun 1 dic', completada: false, sincronizada: true },
  { id: 3, titulo: 'AP3 – Interfaces y gestos', detalle: 'Desarrollo móvil · Mar 2 dic', completada: false, sincronizada: true },
  { id: 4, titulo: 'Video de compuertas lógicas', detalle: 'Arquitectura de Hardware · Jue 4 dic', completada: false, sincronizada: true },
  { id: 5, titulo: 'Probar ion-card en el emulador', detalle: 'Desarrollo móvil · Completada', completada: true, sincronizada: true },
];
