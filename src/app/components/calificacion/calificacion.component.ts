import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/**
 * Cinco estrellas (llenas o vacías) para una calificación de 0 a 5.
 * Uso: <app-calificacion [valor]="producto.rating"></app-calificacion>
 * Con null/undefined no dibuja nada. El tamaño se cambia con la variable CSS --estrella.
 */
@Component({
  selector: 'app-calificacion',
  templateUrl: './calificacion.component.html',
  styleUrls: ['./calificacion.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalificacionComponent {
  readonly posiciones = [1, 2, 3, 4, 5];

  /** Valor redondeado a entero entre 0 y 5, o null si no hay calificación. */
  estrellas: number | null = null;

  @Input() set valor(valor: number | null | undefined) {
    const n = Number(valor);
    this.estrellas = valor == null || !Number.isFinite(n) ? null : Math.min(5, Math.max(0, Math.round(n)));
  }
}
