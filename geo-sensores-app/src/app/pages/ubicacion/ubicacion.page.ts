import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import {
  IonBadge, IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle,
  IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonNote, IonSpinner, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { locate, play, stop, navigate } from 'ionicons/icons';
import { LocationErrorComponent } from '../../components/location-error.component';
import { LocationService } from '../../services/location.service';

@Component({
  selector: 'app-ubicacion',
  imports: [
    DecimalPipe, DatePipe, LocationErrorComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle,
    IonCardContent, IonList, IonItem, IonLabel, IonNote, IonButton, IonIcon, IonSpinner, IonBadge,
  ],
  templateUrl: './ubicacion.page.html',
  styleUrl: './ubicacion.page.scss',
})
export class UbicacionPage {
  loc = inject(LocationService);

  constructor() {
    addIcons({ locate, play, stop, navigate });
  }

  ionViewDidEnter(): void {
    if (!this.loc.position() && !this.loc.tracking()) this.loc.getCurrentPosition();
  }

  toggleTracking(): void {
    this.loc.tracking() ? this.loc.stopTracking() : this.loc.startTracking();
  }

  /** Clasifica la precisión para dar retroalimentación visual. */
  accuracyLevel(acc: number): { color: string; text: string } {
    if (acc <= 10) return { color: 'success', text: 'Excelente' };
    if (acc <= 30) return { color: 'primary', text: 'Buena' };
    if (acc <= 100) return { color: 'warning', text: 'Regular' };
    return { color: 'danger', text: 'Baja' };
  }
}
