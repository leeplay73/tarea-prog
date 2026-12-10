import { Directive, ElementRef, EventEmitter, Input, NgZone, OnDestroy, OnInit, Output } from '@angular/core';

/**
 * Gesto: LONG-PRESS (mantener presionado).
 * Uso:  <ion-item appLongPress (appLongPress)="abrirMenu()">
 * Se mide con Pointer Events para no competir con el gesto de ion-item-sliding.
 */
@Directive({ selector: '[appLongPress]', standalone: true })
export class LongPressDirective implements OnInit, OnDestroy {
  @Input() duracion = 600;                       // milisegundos que hay que mantener
  @Output() appLongPress = new EventEmitter<void>();

  private temporizador: any;
  private x = 0;
  private y = 0;

  constructor(private el: ElementRef<HTMLElement>, private zona: NgZone) {}

  ngOnInit() {
    const h = this.el.nativeElement;
    h.addEventListener('pointerdown', this.inicio);
    h.addEventListener('pointermove', this.mover);
    h.addEventListener('pointerup', this.cancelar);
    h.addEventListener('pointercancel', this.cancelar);
    h.addEventListener('contextmenu', this.bloquearMenuNativo);
  }

  ngOnDestroy() {
    const h = this.el.nativeElement;
    h.removeEventListener('pointerdown', this.inicio);
    h.removeEventListener('pointermove', this.mover);
    h.removeEventListener('pointerup', this.cancelar);
    h.removeEventListener('pointercancel', this.cancelar);
    h.removeEventListener('contextmenu', this.bloquearMenuNativo);
    this.cancelar();
  }

  private inicio = (e: PointerEvent) => {
    this.x = e.clientX;
    this.y = e.clientY;
    this.cancelar();
    this.temporizador = setTimeout(() => {
      this.zona.run(() => this.appLongPress.emit());
    }, this.duracion);
  };

  // Si el dedo se mueve más de 10 px es un swipe o un scroll, no un long-press
  private mover = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - this.x, e.clientY - this.y) > 10) { this.cancelar(); }
  };

  private cancelar = () => { clearTimeout(this.temporizador); };

  private bloquearMenuNativo = (e: Event) => e.preventDefault();
}
