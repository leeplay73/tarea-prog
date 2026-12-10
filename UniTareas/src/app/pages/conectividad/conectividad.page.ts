import { Component } from '@angular/core';
import { DatePipe, NgFor, NgIf, SlicePipe } from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
  IonCard, IonCardContent, IonList, IonListHeader, IonItem, IonLabel, IonNote,
  IonBadge, IonButton, IonToggle, IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { syncOutline, cloudUploadOutline } from 'ionicons/icons';
import { RedService } from '../../services/red.service';
import { TareasService } from '../../services/tareas.service';
import { ServidorService } from '../../services/servidor.service';
import { Operacion } from '../../services/modelos';
import { EstadoRedComponent } from '../../components/estado-red.component';

@Component({
  selector: 'app-conectividad',
  templateUrl: 'conectividad.page.html',
  styles: [`
    ion-card { margin: 16px; border-radius: 16px; overflow: hidden; }
    .banda { background: #166534; color: #fff; padding: 20px 18px; }
    .banda.sin { background: #7f1d1d; }
    .banda .etiqueta { margin: 0; font-size: 12px; font-weight: 600; letter-spacing: .08em; opacity: .85; }
    .banda h2 { margin: 6px 0 0; font-size: 28px; font-weight: 700; }
    .banda .tipo { margin: 4px 0 0; font-size: 14px; }
    .acciones { padding: 8px 16px; }
  `],
  standalone: true,
  imports: [
    DatePipe, NgFor, NgIf, SlicePipe, EstadoRedComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
    IonCard, IonCardContent, IonList, IonListHeader, IonItem, IonLabel, IonNote,
    IonBadge, IonButton, IonToggle, IonIcon,
  ],
})
export class ConectividadPage {
  constructor(
    public red: RedService,
    public tareas: TareasService,
    public servidor: ServidorService,
  ) {
    addIcons({ syncOutline, cloudUploadOutline });
  }

  simular(ev: any): void {
    this.red.alternarSimulacion(ev.detail.checked);
  }

  sincronizar(): void {
    void this.tareas.sincronizar();
  }

  etiqueta(op: Operacion): string {
    if (op.tipo === 'eliminar') { return 'Eliminar tarea #' + op.id; }
    const titulo = op.tarea ? op.tarea.titulo : '';
    return (op.tipo === 'crear' ? 'Crear: ' : 'Actualizar: ') + titulo;
  }
}
