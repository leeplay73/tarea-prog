/**
 * Protocolo de UniTareas para compartir tareas entre dos dispositivos.
 * Es lógica pura (sin Angular ni plugins), así que se puede probar sola.
 *
 * Capa 1 · Paquete: "UT1|<checksum>|<json compacto>"   (sirve para Bluetooth y NFC)
 * Capa 2 · Tramas Bluetooth: "UT|<id>|<i>|<n>|<base64>\n"  (el flujo Bluetooth no respeta
 *          los límites de los mensajes, por eso se parte en líneas y se rearma)
 * Capa 3 · Confirmación: "UT|ACK|<id>\n"  o  "UT|NAK|<id>|<motivo>\n"
 */

export interface TareaCompartida {
  titulo: string;
  detalle: string;
  completada: boolean;
}

export interface Paquete {
  origen: string;
  fecha: number;
  tareas: TareaCompartida[];
}

export const MIME_NFC = 'application/vnd.unitareas';
export const MAX_TAREAS = 50;
export const MAX_TITULO = 120;
export const MAX_DETALLE = 200;
export const TAM_TROZO = 300;
const PREFIJO = 'UT1|';

// ---------- utilidades ----------
export function hash(texto: string): string {
  // FNV-1a de 32 bits: detecta datos dañados (no es criptografía)
  let h = 0x811c9dc5;
  const bytes = aBytes(texto);
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function aBytes(texto: string): number[] {
  return Array.from(new TextEncoder().encode(texto));
}

export function deBytes(bytes: number[]): string {
  return new TextDecoder('utf-8').decode(Uint8Array.from(bytes));
}

export function aBase64(texto: string): string {
  let bin = '';
  for (const b of aBytes(texto)) { bin += String.fromCharCode(b); }
  return btoa(bin);
}

export function deBase64(b64: string): string {
  const bin = atob(b64);
  const bytes: number[] = [];
  for (let i = 0; i < bin.length; i++) { bytes.push(bin.charCodeAt(i)); }
  return deBytes(bytes);
}

export function tamanoBytes(texto: string): number {
  return aBytes(texto).length;
}

/** Clave para detectar tareas repetidas: el título sin mayúsculas ni espacios extra */
export function clave(titulo: string): string {
  return titulo.trim().replace(/\s+/g, ' ').toLowerCase();
}

// ---------- capa 1: paquete ----------
export function empaquetar(tareas: TareaCompartida[], origen: string, fecha = Date.now()): string {
  const json = JSON.stringify({
    v: 1,
    o: origen.slice(0, 40),
    f: fecha,
    t: tareas.map(t => [t.titulo, t.detalle, t.completada ? 1 : 0]),
  });
  return PREFIJO + hash(json) + '|' + json;
}

export function desempaquetar(texto: string): Paquete {
  const i = texto.indexOf(PREFIJO);
  if (i < 0) { throw new Error('No es un paquete de UniTareas'); }
  const cuerpo = texto.slice(i + PREFIJO.length);
  const corte = cuerpo.indexOf('|');
  if (corte !== 8) { throw new Error('Paquete incompleto'); }
  const suma = cuerpo.slice(0, 8);
  const json = cuerpo.slice(9);
  if (hash(json) !== suma) { throw new Error('Los datos llegaron dañados'); }

  let obj: any;
  try { obj = JSON.parse(json); } catch { throw new Error('Paquete ilegible'); }
  if (!obj || obj.v !== 1 || !Array.isArray(obj.t)) { throw new Error('Versión de paquete no compatible'); }
  if (obj.t.length > MAX_TAREAS) { throw new Error('Demasiadas tareas (máximo ' + MAX_TAREAS + ')'); }

  const tareas: TareaCompartida[] = [];
  for (const fila of obj.t) {
    if (!Array.isArray(fila) || typeof fila[0] !== 'string') { continue; }
    const titulo = fila[0].trim().slice(0, MAX_TITULO);
    if (!titulo) { continue; }
    tareas.push({
      titulo,
      detalle: typeof fila[1] === 'string' ? fila[1].trim().slice(0, MAX_DETALLE) : '',
      completada: fila[2] === 1,
    });
  }
  return {
    origen: typeof obj.o === 'string' ? obj.o.slice(0, 40) : 'Desconocido',
    fecha: typeof obj.f === 'number' ? obj.f : Date.now(),
    tareas,
  };
}

/**
 * NFC guarda muy pocos bytes (una etiqueta NTAG213 ≈ 144, NTAG215 ≈ 504, NTAG216 ≈ 888).
 * Esta función mete tantas tareas como quepan y avisa cuántas quedaron fuera.
 */
export function ajustarANfc(
  tareas: TareaCompartida[], origen: string, maxBytes: number,
): { texto: string; incluidas: number; omitidas: number; bytes: number } {
  const alcanza = (lista: TareaCompartida[]) => tamanoBytes(empaquetar(lista, origen, 0)) <= maxBytes;

  for (const conDetalle of [true, false]) {
    const base = tareas.slice(0, MAX_TAREAS).map(t => ({
      titulo: t.titulo.slice(0, MAX_TITULO),
      detalle: conDetalle ? t.detalle.slice(0, MAX_DETALLE) : '',
      completada: t.completada,
    }));
    const elegidas: TareaCompartida[] = [];
    for (const t of base) {
      if (alcanza([...elegidas, t])) { elegidas.push(t); } else { break; }
    }
    if (elegidas.length > 0) {
      const texto = empaquetar(elegidas, origen);
      return {
        texto,
        incluidas: elegidas.length,
        omitidas: tareas.length - elegidas.length,
        bytes: tamanoBytes(texto),
      };
    }
  }
  throw new Error('La etiqueta es demasiado pequeña para esta tarea');
}

// ---------- capa 2: tramas Bluetooth ----------
export function partir(texto: string, id: string, tam = TAM_TROZO): string[] {
  const b64 = aBase64(texto);
  const total = Math.max(1, Math.ceil(b64.length / tam));
  const lineas: string[] = [];
  for (let i = 0; i < total; i++) {
    lineas.push(`UT|${id}|${i}|${total}|${b64.slice(i * tam, (i + 1) * tam)}\n`);
  }
  return lineas;
}

export type EventoRecepcion =
  | { tipo: 'paquete'; id: string; texto: string }
  | { tipo: 'ack'; id: string }
  | { tipo: 'nak'; id: string; motivo: string };

/** Rearma las líneas aunque lleguen cortadas, pegadas, repetidas o desordenadas */
export class Receptor {
  private buffer = '';
  private partes = new Map<string, { total: number; trozos: Map<number, string> }>();
  descartadas = 0;

  alimentar(datos: string): EventoRecepcion[] {
    const eventos: EventoRecepcion[] = [];
    this.buffer += datos;
    if (this.buffer.length > 200_000) { this.buffer = ''; this.descartadas++; return eventos; }

    let corte: number;
    while ((corte = this.buffer.indexOf('\n')) >= 0) {
      const linea = this.buffer.slice(0, corte).replace(/\r$/, '');
      this.buffer = this.buffer.slice(corte + 1);
      const ev = this.procesarLinea(linea);
      if (ev) { eventos.push(ev); }
    }
    return eventos;
  }

  private procesarLinea(linea: string): EventoRecepcion | null {
    const p = linea.split('|');
    if (p[0] !== 'UT') { this.descartadas++; return null; }
    if (p[1] === 'ACK' && p[2]) { return { tipo: 'ack', id: p[2] }; }
    if (p[1] === 'NAK' && p[2]) { return { tipo: 'nak', id: p[2], motivo: p.slice(3).join('|') || 'Rechazado' }; }

    const [, id, iTxt, nTxt, datos] = p;
    const i = Number(iTxt);
    const n = Number(nTxt);
    if (!id || !Number.isInteger(i) || !Number.isInteger(n) || n < 1 || n > 2000 || i < 0 || i >= n || datos === undefined) {
      this.descartadas++;
      return null;
    }
    let entrada = this.partes.get(id);
    if (!entrada || entrada.total !== n) {
      entrada = { total: n, trozos: new Map() };
      this.partes.set(id, entrada);
    }
    entrada.trozos.set(i, datos);   // si llega repetida, se sobrescribe sin problema
    if (entrada.trozos.size < n) { return null; }

    this.partes.delete(id);
    let b64 = '';
    for (let k = 0; k < n; k++) { b64 += entrada.trozos.get(k) ?? ''; }
    try {
      return { tipo: 'paquete', id, texto: deBase64(b64) };
    } catch {
      this.descartadas++;
      return null;
    }
  }
}

// ---------- capa 3: sesión con confirmación ----------
/**
 * Envía un paquete por tramas y espera la confirmación (ACK) del otro dispositivo.
 * Del lado receptor valida el paquete y responde ACK o NAK.
 */
export class SesionBt {
  private receptor = new Receptor();
  private esperando = new Map<string, { ok: () => void; fallo: (e: Error) => void; temporizador: any }>();

  constructor(
    private enviar: (texto: string) => Promise<void>,
    /** Debe lanzar un error si el paquete no sirve; el mensaje viaja en el NAK */
    private alPaquete: (texto: string) => void,
  ) {}

  async alRecibirDatos(datos: string): Promise<void> {
    for (const ev of this.receptor.alimentar(datos)) {
      if (ev.tipo === 'paquete') {
        try {
          this.alPaquete(ev.texto);
          await this.enviar(`UT|ACK|${ev.id}\n`);
        } catch (e: any) {
          const motivo = String(e?.message ?? 'Error').replace(/[|\n\r]/g, ' ').slice(0, 80);
          await this.enviar(`UT|NAK|${ev.id}|${motivo}\n`);
        }
      } else {
        const w = this.esperando.get(ev.id);
        if (!w) { continue; }
        clearTimeout(w.temporizador);
        this.esperando.delete(ev.id);
        if (ev.tipo === 'ack') { w.ok(); } else { w.fallo(new Error('El otro dispositivo rechazó los datos: ' + ev.motivo)); }
      }
    }
  }

  async enviarPaquete(texto: string, esperaMs = 8000): Promise<void> {
    const id = Math.random().toString(36).slice(2, 8);
    // Se registra la espera ANTES de enviar: la confirmación puede llegar mientras aún se envía
    const confirmacion = new Promise<void>((ok, fallo) => {
      const temporizador = setTimeout(() => {
        this.esperando.delete(id);
        fallo(new Error('No hubo confirmación del otro dispositivo'));
      }, esperaMs);
      this.esperando.set(id, { ok, fallo, temporizador });
    });
    try {
      for (const linea of partir(texto, id)) { await this.enviar(linea); }
    } catch (e) {
      const w = this.esperando.get(id);
      if (w) { clearTimeout(w.temporizador); this.esperando.delete(id); }
      confirmacion.catch(() => undefined);
      throw e;
    }
    return confirmacion;
  }

  get lineasDescartadas(): number { return this.receptor.descartadas; }
}
