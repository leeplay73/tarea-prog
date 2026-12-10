import { Component } from '@angular/core';
import { NgIf } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { wifi, cloudOfflineOutline } from 'ionicons/icons';
import { RedService } from '../services/red.service';
import { TareasService } from '../services/tareas.service';

/** Franja que muestra en todas las pantallas si hay conexión y cuántos cambios esperan */
@Component({
  selector: 'app-estado-red',
  standalone: true,
  imports: [NgIf, IonIcon],
  template: `
    <div class="estado" [class.sin]="!red.conectado" role="status" aria-live="polite">
      <ion-icon [name]="red.conectado ? 'wifi' : 'cloud-offline-outline'"></ion-icon>
      <span class="texto">
        {{ red.conectado ? 'En línea · ' + red.tipo : 'Sin conexión · tus cambios se guardan en el teléfono' }}
      </span>
      <span class="pend" *ngIf="tareas.pendientes > 0">{{ tareas.pendientes }} por sincronizar</span>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .estado {
      display: flex; align-items: center; gap: 8px;
      padding: 6px 16px; font-size: 13px; font-weight: 600;
      background: #166534; color: #fff;
    }
    .estado.sin { background: #7f1d1d; }
    .texto { flex: 1; min-width: 0; }
    .pend { background: rgba(255,255,255,.2); padding: 2px 8px; border-radius: 10px; white-space: nowrap; }
  `],
})
export class EstadoRedComponent {
  constructor(public red: RedService, public tareas: TareasService) {
    addIcons({ wifi, cloudOfflineOutline });
  }
}
