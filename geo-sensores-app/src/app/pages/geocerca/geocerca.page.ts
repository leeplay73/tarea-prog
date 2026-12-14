import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBadge, IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonContent,
  IonHeader, IonIcon, IonInput, IonItem, IonLabel, IonList, IonNote, IonRange, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkCircle, closeCircle, locate, flask, shuffle } from 'ionicons/icons';
import { LocationErrorComponent } from '../../components/location-error.component';
import { GeofenceService } from '../../services/geofence.service';
import { LocationService } from '../../services/location.service';
import { formatDistance } from '../../utils/haversine';

@Component({
  selector: 'app-geocerca',
  imports: [
    FormsModule, DatePipe, LocationErrorComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle,
    IonCardContent, IonList, IonItem, IonLabel, IonInput, IonRange, IonButton, IonIcon, IonNote, IonBadge,
  ],
  templateUrl: './geocerca.page.html',
  styleUrl: './geocerca.page.scss',
})
export class GeocercaPage {
  geo = inject(GeofenceService);
  loc = inject(LocationService);
  fmt = formatDistance;

  centerLat = this.geo.center().lat;
  centerLng = this.geo.center().lng;
  testLat: number | null = null;
  testLng: number | null = null;

  constructor() {
    addIcons({ checkmarkCircle, closeCircle, locate, flask, shuffle });
  }

  ionViewWillEnter(): void {
    // Sincronizar formulario si el centro se movió desde el mapa.
    this.centerLat = this.geo.center().lat;
    this.centerLng = this.geo.center().lng;
    const t = this.geo.testPoint();
    this.testLat = t?.lat ?? null;
    this.testLng = t?.lng ?? null;
  }

  applyCenter(): void {
    if (this.valid(this.centerLat, this.centerLng)) {
      this.geo.setCenter({ lat: +this.centerLat, lng: +this.centerLng });
    }
  }

  async useMyLocationAsCenter(): Promise<void> {
    const pos = this.loc.position() ?? (await this.loc.getCurrentPosition());
    if (!pos) return;
    this.centerLat = +pos.coords.latitude.toFixed(6);
    this.centerLng = +pos.coords.longitude.toFixed(6);
    this.applyCenter();
  }

  checkTestPoint(): void {
    if (this.valid(this.testLat, this.testLng)) {
      this.geo.testPoint.set({ lat: +this.testLat!, lng: +this.testLng! });
    }
  }

  /** Genera un punto aleatorio a hasta 2×radio del centro para probar. */
  randomPoint(): void {
    const c = this.geo.center();
    const d = Math.random() * this.geo.radius() * 2;          // metros
    const ang = Math.random() * 2 * Math.PI;
    const dLat = (d * Math.cos(ang)) / 111_320;
    const dLng = (d * Math.sin(ang)) / (111_320 * Math.cos((c.lat * Math.PI) / 180));
    this.testLat = +(c.lat + dLat).toFixed(6);
    this.testLng = +(c.lng + dLng).toFixed(6);
    this.checkTestPoint();
  }

  onRadius(ev: CustomEvent): void {
    this.geo.setRadius(Number(ev.detail.value));
  }

  private valid(lat: unknown, lng: unknown): boolean {
    const a = Number(lat), b = Number(lng);
    return lat !== null && lng !== null && lat !== '' && lng !== '' &&
      !isNaN(a) && !isNaN(b) && a >= -90 && a <= 90 && b >= -180 && b <= 180;
  }
}
