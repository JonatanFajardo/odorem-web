import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { ComparadorService } from 'src/app/services/comparador.service';
import { FavoritosService, ProductoResumible } from 'src/app/services/favoritos.service';

/**
 * Botones "favorito" (corazón) y "comparar" de un producto.
 * - [producto]: cualquier objeto con idProducto (o id), nombre, precio, linkDocumento y marca opcional.
 * - [compacto]: true en las tarjetas (solo íconos redondos); false muestra el texto "Comparar".
 */
@Component({
  selector: 'app-acciones-producto',
  templateUrl: './acciones-producto.component.html',
  styleUrls: ['./acciones-producto.component.scss'],
})
export class AccionesProductoComponent implements OnChanges, OnDestroy {
  @Input() producto: ProductoResumible | null = null;
  @Input() compacto = false;

  favorito = false;
  enComparacion = false;

  private readonly subs = new Subscription();

  constructor(private favoritosService: FavoritosService, private comparadorService: ComparadorService) {
    // Se refresca si el producto cambia desde otro lugar (otra tarjeta, la barra, otra pestaña)
    this.subs.add(this.favoritosService.favoritos$.subscribe(() => this.refrescar()));
    this.subs.add(this.comparadorService.items$.subscribe(() => this.refrescar()));
  }

  get id(): number {
    return Number(this.producto?.idProducto ?? this.producto?.id) || 0;
  }

  get nombre(): string {
    return this.producto?.nombre?.trim() || 'este perfume';
  }

  ngOnChanges(): void {
    this.refrescar();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  toggleFavorito(): void {
    if (this.producto) {
      this.favoritosService.toggle(this.producto);
    }
  }

  toggleComparar(): void {
    // Si ya hay 3, el servicio no lo agrega y la barra del comparador muestra el aviso
    if (this.producto) {
      this.comparadorService.toggle(this.producto);
    }
  }

  private refrescar(): void {
    this.favorito = this.favoritosService.esFavorito(this.id);
    this.enComparacion = this.comparadorService.estaEnComparacion(this.id);
  }
}
