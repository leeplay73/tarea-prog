import { Component, OnDestroy, OnInit } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton, IonSegment,
  IonSegmentButton, IonLabel, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonButton,
  IonList, IonItem, IonCheckbox, IonIcon, IonSpinner, IonNote, IonSelect, IonSelectOption,
  IonBadge, ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  bluetoothOutline, phonePortraitOutline, searchOutline, sendOutline, downloadOutline,
  radioOutline, createOutline, scanOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';
import { TareasService } from '../../services/tareas.service';
import { BluetoothService } from '../../services/bluetooth.service';
import { ETIQUETAS, NfcService } from '../../services/nfc.service';
import { Paquete } from '../../services/protocolo';
import { EstadoRedComponent } from '../../components/estado-red.component';

@Component({
  selector: 'app-compartir',
  standalone: true,
  imports: [
    NgIf, NgFor, DatePipe, EstadoRedComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton, IonSegment,
    IonSegmentButton, IonLabel, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonButton,
    IonList, IonItem, IonCheckbox, IonIcon, IonSpinner, IonNote, IonSelect, IonSelectOption,
    IonBadge,
  ],
  styles: [`
    ion-card { margin: 12px 16px; border-radius: 16px; }
    .modo { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; }
    .modo.real { background: #dcfce7; color: #166534; }
    .modo.sim { background: #ffedd5; color: #9a3412; }
    .fila { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
    .registro { font-size: 13px; color: var(--ion-color-medium); margin: 2px 0; }
    .aviso { font-size: 13px; line-height: 1.4; margin: 8px 0 0; }
  `],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-menu-button></ion-menu-button></ion-buttons>
        <ion-title>Compartir tareas</ion-title>
      </ion-toolbar>
      <app-estado-red></app-estado-red>
    </ion-header>

    <ion-content>
      <ion-segment [value]="metodo" (ionChange)="cambiarMetodo($any($event.detail.value))">
        <ion-segment-button value="bluetooth">
          <ion-icon name="bluetooth-outline"></ion-icon>
          <ion-label>Bluetooth</ion-label>
        </ion-segment-button>
        <ion-segment-button value="nfc">
          <ion-icon name="radio-outline"></ion-icon>
          <ion-label>NFC</ion-label>
        </ion-segment-button>
      </ion-segment>

      <!-- 1. Qué se envía -->
      <ion-card>
        <ion-card-header>
          <ion-card-title>1. Elige qué enviar</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          <ion-list lines="full">
            <ion-item *ngFor="let t of tareas.tareas">
              <ion-checkbox slot="start" [checked]="seleccion.has(t.id)" (ionChange)="marcar(t.id, $any($event.detail.checked))"></ion-checkbox>
              <ion-label>
                <h3>{{ t.titulo }}</h3>
                <p>{{ t.detalle }}</p>
              </ion-label>
            </ion-item>
          </ion-list>
          <div class="fila">
            <ion-button size="small" fill="outline" (click)="marcarTodas(true)">Todas</ion-button>
            <ion-button size="small" fill="outline" (click)="marcarTodas(false)">Ninguna</ion-button>
            <ion-badge color="medium">{{ seleccion.size }} seleccionada(s)</ion-badge>
          </div>
        </ion-card-content>
      </ion-card>

      <!-- 2a. Bluetooth -->
      <ion-card *ngIf="metodo === 'bluetooth'">
        <ion-card-header>
          <ion-card-title>2. Bluetooth</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          <span *ngIf="bt.modo !== 'sin-iniciar'" class="modo" [class.real]="bt.modo === 'real'" [class.sim]="bt.modo === 'simulado'">
            {{ bt.etiqueta }}
          </span>
          <p class="aviso">Funciona sin internet. El otro teléfono debe estar emparejado y con la app abierta en esta misma pantalla.</p>

          <div class="fila">
            <ion-button (click)="buscar()" [disabled]="bt.ocupado">
              <ion-icon slot="start" name="search-outline"></ion-icon>Buscar dispositivos
            </ion-button>
            <ion-button [color]="bt.escuchando ? 'danger' : 'secondary'" (click)="alternarEscucha()">
              <ion-icon slot="start" name="download-outline"></ion-icon>
              {{ bt.escuchando ? 'Dejar de recibir' : 'Recibir tareas' }}
            </ion-button>
            <ion-spinner *ngIf="bt.ocupado || bt.escuchando" name="dots"></ion-spinner>
          </div>

          <ion-list *ngIf="bt.dispositivos.length">
            <ion-item *ngFor="let d of bt.dispositivos" button detail="false" (click)="enviarBt(d.direccion, d.nombre)" [disabled]="bt.ocupado">
              <ion-icon slot="start" name="phone-portrait-outline"></ion-icon>
              <ion-label>
                <h3>{{ d.nombre }}</h3>
                <p>Toca para enviar las {{ seleccion.size }} tarea(s)</p>
              </ion-label>
              <ion-icon slot="end" name="send-outline"></ion-icon>
            </ion-item>
          </ion-list>
        </ion-card-content>
      </ion-card>

      <!-- 2b. NFC -->
      <ion-card *ngIf="metodo === 'nfc'">
        <ion-card-header>
          <ion-card-title>2. NFC</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          <span *ngIf="nfc.modo !== 'sin-iniciar'" class="modo" [class.real]="nfc.modo === 'real'" [class.sim]="nfc.modo === 'simulado'">
            {{ nfc.etiqueta }}
          </span>
          <p class="aviso">Acerca el teléfono a una etiqueta NFC (a 4 cm o menos). Una etiqueta guarda pocos bytes, por eso se envían solo las tareas que caben.</p>

          <ion-item>
            <ion-select label="Tipo de etiqueta" [value]="capacidad" (ionChange)="capacidad = $any($event.detail.value)">
              <ion-select-option *ngFor="let e of etiquetas" [value]="e.bytes">{{ e.nombre }}</ion-select-option>
            </ion-select>
          </ion-item>

          <div class="fila">
            <ion-button (click)="escribirNfc()" [disabled]="ocupadoNfc">
              <ion-icon slot="start" name="create-outline"></ion-icon>Escribir en etiqueta
            </ion-button>
            <ion-button color="secondary" (click)="leerNfc()" [disabled]="ocupadoNfc">
              <ion-icon slot="start" name="scan-outline"></ion-icon>Leer etiqueta
            </ion-button>
            <ion-spinner *ngIf="ocupadoNfc" name="dots"></ion-spinner>
          </div>
        </ion-card-content>
      </ion-card>

      <!-- 3. Lo recibido -->
      <ion-card *ngIf="recibido">
        <ion-card-header>
          <ion-card-title>3. Tareas recibidas</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          <ion-note>De {{ recibido.origen }} · {{ recibido.fecha | date:'short' }}</ion-note>
          <ion-list>
            <ion-item *ngFor="let t of recibido.tareas">
              <ion-label>
                <h3>{{ t.titulo }}</h3>
                <p>{{ t.detalle }}</p>
              </ion-label>
            </ion-item>
          </ion-list>
          <div class="fila">
            <ion-button (click)="importar()">Importar {{ recibido.tareas.length }} tarea(s)</ion-button>
            <ion-button fill="outline" color="medium" (click)="recibido = null">Descartar</ion-button>
          </div>
        </ion-card-content>
      </ion-card>

      <!-- Registro -->
      <ion-card *ngIf="registro.length">
        <ion-card-header><ion-card-title>Actividad</ion-card-title></ion-card-header>
        <ion-card-content>
          <p class="registro" *ngFor="let r of registro">{{ r }}</p>
        </ion-card-content>
      </ion-card>
    </ion-content>
  `,
})
export class CompartirPage implements OnInit, OnDestroy {
  metodo: 'bluetooth' | 'nfc' = 'bluetooth';
  seleccion = new Set<number>();
  recibido: Paquete | null = null;
  registro: string[] = [];
  etiquetas = ETIQUETAS;
  capacidad = 504;
  ocupadoNfc = false;
  private subs: Subscription[] = [];

  constructor(
    public tareas: TareasService,
    public bt: BluetoothService,
    public nfc: NfcService,
    private toast: ToastController,
  ) {
    addIcons({
      bluetoothOutline, phonePortraitOutline, searchOutline, sendOutline, downloadOutline,
      radioOutline, createOutline, scanOutline,
    });
  }

  ngOnInit(): void {
    this.marcarTodas(true, true);
    this.subs.push(
      this.bt.recibido.subscribe(p => {
        this.recibido = p;
        this.anotar(`Recibidas ${p.tareas.length} tarea(s) de ${p.origen}`);
        void this.avisar(`Llegaron ${p.tareas.length} tarea(s) de ${p.origen}`, 'success');
      }),
      this.bt.eventos.subscribe(m => this.anotar(m)),
    );
    void this.bt.iniciar();
    void this.nfc.iniciar();
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  cambiarMetodo(m: 'bluetooth' | 'nfc'): void { this.metodo = m; }

  marcar(id: number, activo: boolean): void {
    if (activo) { this.seleccion.add(id); } else { this.seleccion.delete(id); }
  }

  marcarTodas(todas: boolean, soloPendientes = false): void {
    this.seleccion.clear();
    if (!todas) { return; }
    for (const t of this.tareas.tareas) {
      if (!soloPendientes || !t.completada) { this.seleccion.add(t.id); }
    }
  }

  private elegidas() {
    return this.tareas.tareas
      .filter(t => this.seleccion.has(t.id))
      .map(t => ({ titulo: t.titulo, detalle: t.detalle, completada: t.completada }));
  }

  // ---------- Bluetooth ----------
  async buscar(): Promise<void> {
    try { await this.bt.buscar(); } catch (e: any) { await this.fallo('No se pudo buscar', e); }
  }

  async alternarEscucha(): Promise<void> {
    try { await this.bt.alternarEscucha(); } catch (e: any) { await this.fallo('No se pudo activar la recepción', e); }
  }

  async enviarBt(direccion: string, nombre: string): Promise<void> {
    try {
      await this.bt.enviarTareas(direccion, this.elegidas());
      await this.avisar(`Enviado a ${nombre}`, 'success');
    } catch (e: any) { await this.fallo('No se pudo enviar', e); }
  }

  // ---------- NFC ----------
  async escribirNfc(): Promise<void> {
    this.ocupadoNfc = true;
    this.anotar('NFC: acerca la etiqueta para escribir…');
    try {
      const r = await this.nfc.escribir(this.elegidas(), this.bt.nombre, this.capacidad);
      const msg = `Escritas ${r.incluidas} tarea(s) (${r.bytes} bytes)` + (r.omitidas ? `; ${r.omitidas} no cupieron` : '');
      this.anotar('NFC: ' + msg);
      await this.avisar(msg, r.omitidas ? 'warning' : 'success');
    } catch (e: any) { await this.fallo('No se pudo escribir la etiqueta', e); }
    finally { this.ocupadoNfc = false; }
  }

  async leerNfc(): Promise<void> {
    this.ocupadoNfc = true;
    this.anotar('NFC: acerca la etiqueta para leer…');
    try {
      this.recibido = await this.nfc.leer();
      this.anotar(`NFC: leídas ${this.recibido.tareas.length} tarea(s)`);
    } catch (e: any) { await this.fallo('No se pudo leer la etiqueta', e); }
    finally { this.ocupadoNfc = false; }
  }

  // ---------- importar ----------
  async importar(): Promise<void> {
    if (!this.recibido) { return; }
    const r = this.tareas.importar(this.recibido.tareas, this.recibido.origen);
    this.recibido = null;
    const msg = `Se importaron ${r.nuevas} tarea(s)` + (r.repetidas ? `; ${r.repetidas} ya existían` : '');
    this.anotar(msg);
    await this.avisar(msg, 'success');
  }

  // ---------- ayudas ----------
  private anotar(m: string): void {
    const hora = new Date().toLocaleTimeString('es-DO');
    this.registro = [`${hora} · ${m}`, ...this.registro].slice(0, 12);
  }

  private async fallo(titulo: string, e: any): Promise<void> {
    const detalle = e?.message ? `: ${e.message}` : '';
    this.anotar(titulo + detalle);
    await this.avisar(titulo + detalle, 'danger');
  }

  private async avisar(message: string, color: string): Promise<void> {
    const t = await this.toast.create({ message, duration: 3000, color });
    await t.present();
  }
}
