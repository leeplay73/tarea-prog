import { Component } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
  IonRefresher, IonRefresherContent, IonList, IonItem, IonItemSliding,
  IonItemOptions, IonItemOption, IonLabel, IonIcon, IonFab, IonFabButton,
  ActionSheetController, AlertController, ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  add, trash, close, checkmarkCircle, checkmarkCircleOutline, ellipseOutline, trashOutline, cloudUploadOutline,
} from 'ionicons/icons';
import { TareasService } from '../../services/tareas.service';
import { Tarea } from '../../services/modelos';
import { EstadoRedComponent } from '../../components/estado-red.component';
import { LongPressDirective } from '../../directives/long-press.directive';

@Component({
  selector: 'app-tareas',
  templateUrl: 'tareas.page.html',
  styles: [`
    .completada ion-label { text-decoration: line-through; opacity: .6; }
    .pistas { padding: 16px; color: var(--ion-color-medium); font-size: 13px; }
    .pistas p { margin: 4px 0; }
  `],
  standalone: true,
  imports: [
    NgFor, NgIf, LongPressDirective, EstadoRedComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
    IonRefresher, IonRefresherContent, IonList, IonItem, IonItemSliding,
    IonItemOptions, IonItemOption, IonLabel, IonIcon, IonFab, IonFabButton,
  ],
})
export class TareasPage {
  constructor(
    public servicio: TareasService,
    private hoja: ActionSheetController,
    private alerta: AlertController,
    private toast: ToastController,
  ) {
    addIcons({ add, trash, close, checkmarkCircle, checkmarkCircleOutline, ellipseOutline, trashOutline, cloudUploadOutline });
  }

  // Gesto 1: swipe para eliminar
  eliminar(t: Tarea, sliding: any) {
    sliding.close();
    this.servicio.eliminar(t.id);
  }

  // Gesto 2: pull-to-refresh
  async refrescar(ev: any) {
    const resultado = await this.servicio.actualizar();
    ev.target.complete();
    const aviso = await this.toast.create({
      message: resultado === 'ok' ? 'Lista actualizada' : 'Sin conexión: se muestran los datos guardados',
      duration: 2000,
    });
    await aviso.present();
  }

  // Gesto 4: long-press, abre el menú contextual
  async menuContextual(t: Tarea) {
    const menu = await this.hoja.create({
      header: t.titulo,
      buttons: [
        {
          text: t.completada ? 'Marcar como pendiente' : 'Marcar como completada',
          icon: 'checkmark-circle-outline',
          handler: () => this.servicio.alternar(t.id),
        },
        {
          text: 'Eliminar',
          role: 'destructive',
          icon: 'trash-outline',
          handler: () => this.servicio.eliminar(t.id),
        },
        { text: 'Cancelar', role: 'cancel', icon: 'close' },
      ],
    });
    await menu.present();
  }

  async nueva() {
    const a = await this.alerta.create({
      header: 'Nueva tarea',
      inputs: [{ name: 'titulo', type: 'text', placeholder: 'Título de la tarea' }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Agregar',
          handler: (datos: any) => {
            const titulo = (datos.titulo || '').trim();
            if (titulo) { this.servicio.agregar(titulo); }
          },
        },
      ],
    });
    await a.present();
  }
}
