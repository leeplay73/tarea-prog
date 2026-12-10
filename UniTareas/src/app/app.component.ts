import { Component } from '@angular/core';
import { NgFor } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  IonApp, IonSplitPane, IonMenu, IonHeader, IonToolbar, IonContent, IonList,
  IonItem, IonIcon, IonLabel, IonMenuToggle, IonRouterOutlet,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { homeOutline, listOutline, imagesOutline, wifiOutline, bluetoothOutline } from 'ionicons/icons';
import { ToastController } from '@ionic/angular/standalone';
import { RedService } from './services/red.service';
import { TareasService } from './services/tareas.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styles: [`
    .marca { display: flex; align-items: center; gap: 12px; padding: 16px; }
    .marca img { width: 56px; height: 56px; border-radius: 50%; background: #fff; }
    .marca h2 { margin: 0; font-size: 20px; font-weight: 600; }
    .marca p { margin: 2px 0 0; font-size: 13px; opacity: .85; }
    .activo { --background: #ffedd5; --color: #1f2937; font-weight: 600; }
  `],
  standalone: true,
  imports: [
    NgFor, RouterLink, RouterLinkActive,
    IonApp, IonSplitPane, IonMenu, IonHeader, IonToolbar, IonContent, IonList,
    IonItem, IonIcon, IonLabel, IonMenuToggle, IonRouterOutlet,
  ],
})
export class AppComponent {
  paginas = [
    { titulo: 'Inicio', url: '/inicio', icono: 'home-outline' },
    { titulo: 'Tareas', url: '/tareas', icono: 'list-outline' },
    { titulo: 'Material de estudio', url: '/material', icono: 'images-outline' },
    { titulo: 'Conectividad', url: '/conectividad', icono: 'wifi-outline' },
    { titulo: 'Compartir tareas', url: '/compartir', icono: 'bluetooth-outline' },
  ];

  // Se inyecta TareasService para que la cola de sincronización se active al abrir la app
  constructor(private red: RedService, private tareas: TareasService, private toast: ToastController) {
    addIcons({ homeOutline, listOutline, imagesOutline, wifiOutline, bluetoothOutline });
    this.red.cambios.subscribe(async (conectado: boolean) => {
      const aviso = await this.toast.create({
        message: conectado
          ? 'Conexión restablecida. Sincronizando cambios…'
          : 'Sin conexión. Puedes seguir usando la app y se sincronizará después.',
        duration: 2500,
        color: conectado ? 'success' : 'dark',
      });
      await aviso.present();
    });
  }
}
