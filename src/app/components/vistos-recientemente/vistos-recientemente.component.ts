import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { ResumenProducto } from 'src/app/services/favoritos.service';
import { RecientesService } from 'src/app/services/recientes.service';

let contador = 0;

/**
 * Fila horizontal con los últimos productos vistos (RecientesService).
 * - [excluirId]: id que no se muestra (normalmente el producto de la página actual).
 * Si no hay nada que mostrar, no dibuja nada.
 * El espaciado exterior se puede cambiar con la variable CSS --vistos-padding.
 */
@Component({
  selector: 'app-vistos-recientemente',
  templateUrl: './vistos-recientemente.component.html',
  styleUrls: ['./vistos-recientemente.component.scss'],
})
export class VistosRecientementeComponent implements OnChanges, OnDestroy {
  @Input() excluirId: number | string | null | undefined = null;

  items: ResumenProducto[] = [];
  readonly tituloId = `vistos-titulo-${++contador}`;

  private todos: ResumenProducto[] = [];
  private readonly sub: Subscription;

  constructor(private recientesService: RecientesService) {
    this.sub = this.recientesService.recientes$.subscribe((lista) => {
      this.todos = lista;
      this.filtrar();
    });
  }

  ngOnChanges(): void {
    this.filtrar();
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  limpiar(): void {
    this.recientesService.limpiar();
  }

  porId(_: number, p: ResumenProducto): number {
    return p.idProducto;
  }

  onImagenError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.onerror = null;
    img.classList.add('sin-imagen');
  }

  private filtrar(): void {
    const excluir = Number(this.excluirId);
    this.items = this.todos.filter((p) => p.idProducto !== excluir);
  }
}
