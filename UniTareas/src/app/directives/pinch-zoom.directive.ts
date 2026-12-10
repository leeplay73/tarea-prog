import { Directive, ElementRef, OnDestroy, OnInit } from '@angular/core';

/**
 * Gesto: PINCH / ZOOM sobre una imagen.
 * Uso:  <div appPinchZoom #zoom="appPinchZoom"><img src="..."></div>
 * - Con dos dedos: pellizcar para acercar o alejar.
 * - En el navegador: Ctrl + rueda del ratón (o pellizco del trackpad).
 * - Métodos para botones: zoom.acercar(), zoom.alejar(), zoom.restablecer()
 */
@Directive({ selector: '[appPinchZoom]', standalone: true, exportAs: 'appPinchZoom' })
export class PinchZoomDirective implements OnInit, OnDestroy {
  escala = 1;
  private readonly min = 1;
  private readonly max = 4;
  private escalaInicial = 1;
  private distanciaInicial = 0;

  constructor(private el: ElementRef<HTMLElement>) {}

  ngOnInit() {
    const h = this.el.nativeElement;
    h.style.touchAction = 'none';
    h.style.overflow = 'hidden';
    h.addEventListener('touchstart', this.alIniciar, { passive: false });
    h.addEventListener('touchmove', this.alMover, { passive: false });
    h.addEventListener('touchend', this.alTerminar);
    h.addEventListener('wheel', this.alRueda, { passive: false });
  }

  ngOnDestroy() {
    const h = this.el.nativeElement;
    h.removeEventListener('touchstart', this.alIniciar);
    h.removeEventListener('touchmove', this.alMover);
    h.removeEventListener('touchend', this.alTerminar);
    h.removeEventListener('wheel', this.alRueda);
  }

  acercar() { this.fijar(this.escala + 0.5); }
  alejar() { this.fijar(this.escala - 0.5); }
  restablecer() { this.fijar(1); }

  private fijar(valor: number) {
    this.escala = Math.min(this.max, Math.max(this.min, valor));
    const img = this.el.nativeElement.querySelector('img');
    if (img) {
      img.style.transformOrigin = 'center center';
      img.style.transform = `scale(${this.escala})`;
    }
  }

  private distancia(t: TouchList) {
    return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  }

  private alIniciar = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      this.distanciaInicial = this.distancia(e.touches);
      this.escalaInicial = this.escala;
    }
  };

  private alMover = (e: TouchEvent) => {
    if (e.touches.length === 2 && this.distanciaInicial > 0) {
      e.preventDefault();
      this.fijar(this.escalaInicial * (this.distancia(e.touches) / this.distanciaInicial));
    }
  };

  private alTerminar = (e: TouchEvent) => {
    if (e.touches.length < 2) { this.distanciaInicial = 0; }
  };

  private alRueda = (e: WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
      this.fijar(this.escala - e.deltaY * 0.01);
    }
  };
}
