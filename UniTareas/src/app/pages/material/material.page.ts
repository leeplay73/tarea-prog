import { Component } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
  IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent,
  IonList, IonItem, IonLabel, IonNote, IonFab, IonFabButton, IonFabList, IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { add, remove, refresh, options } from 'ionicons/icons';
import { PinchZoomDirective } from '../../directives/pinch-zoom.directive';
import { EstadoRedComponent } from '../../components/estado-red.component';

@Component({
  selector: 'app-material',
  templateUrl: 'material.page.html',
  styles: [`
    .visor { overflow: hidden; touch-action: none; }
    .visor img { width: 100%; display: block; transition: transform .05s linear; }
  `],
  standalone: true,
  imports: [
    DecimalPipe, PinchZoomDirective, EstadoRedComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
    IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent,
    IonList, IonItem, IonLabel, IonNote, IonFab, IonFabButton, IonFabList, IonIcon,
  ],
})
export class MaterialPage {
  constructor() {
    addIcons({ add, remove, refresh, options });
  }
}
