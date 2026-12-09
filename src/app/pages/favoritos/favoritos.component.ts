import { Component, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { Productos } from 'src/app/models/Productos';
import { FavoritosService, resumenAProducto } from 'src/app/services/favoritos.service';

/** /favoritos: los productos guardados con el corazón (se guardan en este navegador). */
@Component({
  selector: 'app-favoritos',
  templateUrl: './favoritos.component.html',
  styleUrls: ['./favoritos.component.scss'],
})
export class FavoritosComponent implements OnDestroy {
  productos: Productos[] = [];

  private readonly sub: Subscription;

  constructor(private favoritosService: FavoritosService) {
    this.sub = this.favoritosService.favoritos$.subscribe((lista) => {
      this.productos = lista.map((r) => resumenAProducto(r));
    });
  }

  porId(_: number, p: Productos): number {
    return p.idProducto;
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }
}
