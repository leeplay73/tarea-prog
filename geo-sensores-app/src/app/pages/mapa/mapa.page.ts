import { Component, ElementRef, OnDestroy, ViewChild, effect, inject, signal } from '@angular/core';
import {
  IonButton, IonButtons, IonChip, IonContent, IonFab, IonFabButton, IonHeader, IonIcon, IonLabel,
  IonSegment, IonSegmentButton, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { locate, play, stop, trash } from 'ionicons/icons';
import * as L from 'leaflet';
import { LocationErrorComponent } from '../../components/location-error.component';
import { GeofenceService } from '../../services/geofence.service';
import { LocationService } from '../../services/location.service';
import { formatDistance } from '../../utils/haversine';

type TapMode = 'test' | 'center';

@Component({
  selector: 'app-mapa',
  imports: [
    LocationErrorComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonButton, IonIcon, IonFab, IonFabButton,
    IonSegment, IonSegmentButton, IonLabel, IonChip,
  ],
  templateUrl: './mapa.page.html',
  styleUrl: './mapa.page.scss',
})
export class MapaPage implements OnDestroy {
  loc = inject(LocationService);
  geo = inject(GeofenceService);
  fmt = formatDistance;

  @ViewChild('mapEl', { static: true }) mapEl!: ElementRef<HTMLDivElement>;

  tapMode = signal<TapMode>('test');
  follow = signal(true);

  private map?: L.Map;
  private userMarker?: L.Marker;
  private accuracyCircle?: L.Circle;
  private trackLine?: L.Polyline;
  private fenceCircle?: L.Circle;
  private fenceCenter?: L.Marker;
  private testMarker?: L.Marker;
  private testLine?: L.Polyline;

  constructor() {
    addIcons({ locate, play, stop, trash });

    // Iconos por defecto de Leaflet (copiados a /leaflet en angular.json).
    L.Icon.Default.mergeOptions({
      iconUrl: 'leaflet/marker-icon.png',
      iconRetinaUrl: 'leaflet/marker-icon-2x.png',
      shadowUrl: 'leaflet/marker-shadow.png',
    });
    delete (L.Icon.Default.prototype as any)._getIconUrl;

    // Reacciona a cada nueva posición (puntual o de watchPosition).
    effect(() => {
      const c = this.loc.coords();
      if (c && this.map) this.drawUser(c.latitude, c.longitude, c.accuracy);
    });
    effect(() => {
      const t = this.loc.track();
      this.trackLine?.setLatLngs(t.map((p) => [p.lat, p.lng] as L.LatLngTuple));
    });
    effect(() => {
      const center = this.geo.center();
      const r = this.geo.radius();
      const inside = this.geo.userInside();
      if (this.map) this.drawFence(center.lat, center.lng, r, inside);
    });
    effect(() => {
      const p = this.geo.testPoint();
      const inside = this.geo.testInside();
      const center = this.geo.center();
      if (this.map) this.drawTestPoint(p, inside, center);
    });
  }

  ionViewDidEnter(): void {
    if (!this.map) this.initMap();
    // Ionic monta la página con tamaño 0 al principio: forzar recálculo.
    setTimeout(() => this.map?.invalidateSize(), 50);
    if (!this.loc.position()) this.loc.getCurrentPosition();
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private initMap(): void {
    const c = this.loc.coords();
    const start: L.LatLngTuple = c ? [c.latitude, c.longitude] : [this.geo.center().lat, this.geo.center().lng];

    this.map = L.map(this.mapEl.nativeElement, { zoomControl: true }).setView(start, 16);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(this.map);

    this.trackLine = L.polyline([], { color: '#3880ff', weight: 4, opacity: 0.7 }).addTo(this.map);

    this.map.on('click', (e: L.LeafletMouseEvent) => {
      const p = { lat: e.latlng.lat, lng: e.latlng.lng };
      if (this.tapMode() === 'center') this.geo.setCenter(p);
      else this.geo.testPoint.set(p);
    });
    this.map.on('dragstart', () => this.follow.set(false));

    // Dibujar el estado actual.
    const cc = this.geo.center();
    this.drawFence(cc.lat, cc.lng, this.geo.radius(), this.geo.userInside());
    this.drawTestPoint(this.geo.testPoint(), this.geo.testInside(), cc);
    if (c) this.drawUser(c.latitude, c.longitude, c.accuracy);
    this.trackLine.setLatLngs(this.loc.track().map((p) => [p.lat, p.lng] as L.LatLngTuple));
  }

  private drawUser(lat: number, lng: number, acc: number): void {
    const ll: L.LatLngTuple = [lat, lng];
    if (!this.userMarker) {
      const icon = L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
      this.userMarker = L.marker(ll, { icon, zIndexOffset: 1000 }).addTo(this.map!).bindPopup('Estás aquí');
      this.accuracyCircle = L.circle(ll, { radius: acc, color: '#3880ff', weight: 1, fillOpacity: 0.12 }).addTo(this.map!);
    } else {
      this.userMarker.setLatLng(ll);
      this.accuracyCircle!.setLatLng(ll).setRadius(acc);
    }
    this.userMarker.setPopupContent(`<b>Estás aquí</b><br>${lat.toFixed(6)}, ${lng.toFixed(6)}<br>± ${acc.toFixed(0)} m`);
    if (this.follow()) this.map!.panTo(ll);
  }

  private drawFence(lat: number, lng: number, r: number, inside: boolean | null): void {
    const color = inside === null ? '#7044ff' : inside ? '#2dd36f' : '#eb445a';
    const ll: L.LatLngTuple = [lat, lng];
    if (!this.fenceCircle) {
      this.fenceCircle = L.circle(ll, { radius: r, color, weight: 2, dashArray: '6 6', fillOpacity: 0.1 }).addTo(this.map!);
      this.fenceCenter = L.marker(ll, { draggable: true }).addTo(this.map!).bindTooltip('Centro de la geocerca');
      this.fenceCenter.on('dragend', () => {
        const p = this.fenceCenter!.getLatLng();
        this.geo.setCenter({ lat: p.lat, lng: p.lng });
      });
    } else {
      this.fenceCircle.setLatLng(ll).setRadius(r).setStyle({ color });
      this.fenceCenter!.setLatLng(ll);
    }
  }

  private drawTestPoint(p: { lat: number; lng: number } | null, inside: boolean | null, center: { lat: number; lng: number }): void {
    if (!p) {
      this.testMarker?.remove(); this.testMarker = undefined;
      this.testLine?.remove(); this.testLine = undefined;
      return;
    }
    const color = inside ? '#2dd36f' : '#eb445a';
    const icon = L.divIcon({
      className: '',
      html: `<div style="width:16px;height:16px;border-radius:4px;background:${color};border:2px solid #fff;box-shadow:0 1px 4px #0006"></div>`,
      iconSize: [16, 16], iconAnchor: [8, 8],
    });
    const dist = this.geo.testDistance() ?? 0;
    const label = `${inside ? 'DENTRO' : 'FUERA'} · ${formatDistance(dist)} del centro`;
    if (!this.testMarker) {
      this.testMarker = L.marker([p.lat, p.lng], { icon }).addTo(this.map!);
      this.testLine = L.polyline([[p.lat, p.lng], [center.lat, center.lng]], { color, weight: 2, dashArray: '2 6' }).addTo(this.map!);
    } else {
      this.testMarker.setLatLng([p.lat, p.lng]).setIcon(icon);
      this.testLine!.setLatLngs([[p.lat, p.lng], [center.lat, center.lng]]).setStyle({ color });
    }
    this.testMarker.unbindTooltip().bindTooltip(label, { permanent: true, direction: 'top', offset: [0, -10] });
  }

  centerOnMe(): void {
    this.follow.set(true);
    const c = this.loc.coords();
    if (c) this.map?.setView([c.latitude, c.longitude], 17);
    else this.loc.getCurrentPosition();
  }

  toggleTracking(): void {
    this.loc.tracking() ? this.loc.stopTracking() : this.loc.startTracking();
  }

  clearTest(): void {
    this.geo.testPoint.set(null);
  }
}
