import { Component } from '@angular/core';
import { NgFor } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
  IonRefresher, IonRefresherContent, IonCard, IonCardContent,
  IonList, IonListHeader, IonItem, IonLabel, IonFab, IonFabButton, IonIcon, ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { add } from 'ionicons/icons';
import { TareasService } from '../../services/tareas.service';
import { Tarea } from '../../services/modelos';
import { EstadoRedComponent } from '../../components/estado-red.component';

@Component({
  selector: 'app-inicio',
  templateUrl: 'inicio.page.html',
  styles: [`
    ion-card { margin: 16px; border-radius: 16px; overflow: hidden; }
    .banda { background: #1f2937; color: #fff; padding: 20px 18px; }
    .banda .etiqueta { margin: 0; font-size: 12px; font-weight: 600; letter-spacing: .08em; color: #FF8300; }
    .banda h2 { margin: 6px 0 0; font-size: 26px; font-weight: 700; }
  `],
  standalone: true,
  imports: [
    NgFor, RouterLink, EstadoRedComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
    IonRefresher, IonRefresherContent, IonCard, IonCardContent,
    IonList, IonListHeader, IonItem, IonLabel, IonFab, IonFabButton, IonIcon,
  ],
})
export class InicioPage {
  constructor(private servicio: TareasService, private toast: ToastController) {
    addIcons({ add });
  }

  get pendientes(): number {
    return this.servicio.tareas.filter(t => !t.completada).length;
  }

  get proxima(): string {
    const t = this.servicio.tareas.find(x => !x.completada);
    return t ? t.titulo : 'ninguna';
  }

  get ultimas(): Tarea[] {
    return this.servicio.tareas.slice(0, 4);
  }

  async refrescar(ev: any) {
    const resultado = await this.servicio.actualizar();
    ev.target.complete();
    const aviso = await this.toast.create({
      message: resultado === 'ok' ? 'Lista actualizada' : 'Sin conexión: se muestran los datos guardados',
      duration: 2000,
    });
    await aviso.present();
  }
}
