import { Component, effect, inject } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs, ToastController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { locate, map, radioButtonOn, pulse } from 'ionicons/icons';
import { GeofenceService } from '../services/geofence.service';
import { formatDistance } from '../utils/haversine';

@Component({
  selector: 'app-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="ubicacion"><ion-icon name="locate"></ion-icon><ion-label>Ubicación</ion-label></ion-tab-button>
        <ion-tab-button tab="mapa"><ion-icon name="map"></ion-icon><ion-label>Mapa</ion-label></ion-tab-button>
        <ion-tab-button tab="geocerca"><ion-icon name="radio-button-on"></ion-icon><ion-label>Geocerca</ion-label></ion-tab-button>
        <ion-tab-button tab="sensores"><ion-icon name="pulse"></ion-icon><ion-label>Sensores</ion-label></ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage {
  private geo = inject(GeofenceService);
  private toast = inject(ToastController);
  private lastShown = 0;

  constructor() {
    addIcons({ locate, map, radioButtonOn, pulse });

    // Aviso global cuando el usuario entra o sale de la geocerca.
    effect(() => {
      const ev = this.geo.events()[0];
      if (!ev || ev.timestamp === this.lastShown) return;
      this.lastShown = ev.timestamp;
      this.toast
        .create({
          message: ev.type === 'ENTER'
            ? `✅ Entraste a la geocerca (${formatDistance(ev.distance)} del centro)`
            : `🚪 Saliste de la geocerca (${formatDistance(ev.distance)} del centro)`,
          color: ev.type === 'ENTER' ? 'success' : 'danger',
          duration: 3000,
          position: 'top',
        })
        .then((t) => t.present());
      navigator.vibrate?.([100, 60, 100]);
    });
  }
}
