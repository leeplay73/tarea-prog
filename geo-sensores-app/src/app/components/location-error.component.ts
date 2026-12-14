import { Component, input, output } from '@angular/core';
import { IonButton, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { alertCircle, refresh, close } from 'ionicons/icons';
import { LocationError } from '../services/location.service';

/** Tarjeta que explica el error de ubicación y ofrece reintentar. */
@Component({
  selector: 'app-location-error',
  imports: [IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonButton, IonIcon],
  template: `
    @if (error(); as e) {
      <ion-card color="danger" class="err">
        <ion-card-header>
          <ion-card-title><ion-icon name="alert-circle"></ion-icon> {{ e.title }}</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          <p>{{ e.message }}</p>
          <p class="code">Código: {{ e.kind }}</p>
          <ion-button fill="outline" color="light" size="small" (click)="retry.emit()">
            <ion-icon slot="start" name="refresh"></ion-icon>Reintentar
          </ion-button>
          <ion-button fill="clear" color="light" size="small" (click)="dismiss.emit()">
            <ion-icon slot="start" name="close"></ion-icon>Cerrar
          </ion-button>
        </ion-card-content>
      </ion-card>
    }
  `,
  styles: `
    ion-card-title { display: flex; align-items: center; gap: 6px; font-size: 1.1rem; }
    .code { opacity: .75; font-size: .8rem; margin: 6px 0; font-family: monospace; }
  `,
})
export class LocationErrorComponent {
  error = input<LocationError | null>(null);
  retry = output<void>();
  dismiss = output<void>();

  constructor() {
    addIcons({ alertCircle, refresh, close });
  }
}
