import { DecimalPipe } from '@angular/common';
import { Component, OnDestroy, computed, inject } from '@angular/core';
import {
  IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonContent, IonHeader,
  IonIcon, IonItem, IonLabel, IonNote, IonRange, IonText, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { play, stop, refresh, warning } from 'ionicons/icons';
import { MotionService } from '../../services/motion.service';

@Component({
  selector: 'app-sensores',
  imports: [
    DecimalPipe, IonHeader, IonToolbar, IonTitle, IonContent, IonCard, IonCardHeader, IonCardTitle,
    IonCardSubtitle, IonCardContent, IonButton, IonIcon, IonItem, IonLabel, IonNote, IonRange, IonText,
  ],
  templateUrl: './sensores.page.html',
  styleUrl: './sensores.page.scss',
})
export class SensoresPage implements OnDestroy {
  m = inject(MotionService);
  readonly G = 9.81;

  /** Posición de la "burbuja" del nivel según la gravedad en X/Y. */
  bubble = computed(() => {
    const g = this.m.accelWithGravity();
    const clamp = (v: number) => Math.max(-1, Math.min(1, v / this.G));
    return { x: -clamp(g.x) * 45, y: clamp(g.y) * 45 };
  });

  /** Inclinación total respecto a la horizontal (°). */
  tilt = computed(() => {
    const g = this.m.accelWithGravity();
    const mag = Math.hypot(g.x, g.y, g.z) || 1;
    return (Math.acos(Math.min(1, Math.abs(g.z) / mag)) * 180) / Math.PI;
  });

  /** Puntos SVG de la gráfica de magnitud. */
  sparkline = computed(() => {
    const h = this.m.history();
    const max = 30;
    return h.map((v, i) => `${(i / 59) * 300},${60 - (Math.min(v, max) / max) * 60}`).join(' ');
  });

  constructor() {
    addIcons({ play, stop, refresh, warning });
  }

  toggle(): void {
    this.m.running() ? this.m.stop() : this.m.start();
  }

  bar(v: number, max = this.G * 2): number {
    return Math.min(50, (Math.abs(v) / max) * 50);
  }

  ngOnDestroy(): void {
    this.m.stop();
  }
}
