import { Component, OnDestroy } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { ComparadorService } from 'src/app/services/comparador.service';
import { ResumenProducto } from 'src/app/services/favoritos.service';

/**
 * Barra fija abajo con los productos elegidos para comparar.
 * Se oculta si está vacía o si ya estás en /comparar. Va después del footer (app.component.html):
 * cuando se muestra, deja un espacio del mismo alto al final de la página para no tapar el footer.
 */
@Component({
  selector: 'app-barra-comparador',
  templateUrl: './barra-comparador.component.html',
  styleUrls: ['./barra-comparador.component.scss'],
})
export class BarraComparadorComponent implements OnDestroy {
  items: ResumenProducto[] = [];
  aviso: string | null = null;
  enComparar = false;
  readonly maximo: number;

  private readonly subs = new Subscription();

  constructor(private comparadorService: ComparadorService, private router: Router) {
    this.maximo = this.comparadorService.maximo;
    this.enComparar = this.esRutaComparar(this.router.url);

    this.subs.add(this.comparadorService.items$.subscribe((lista) => (this.items = lista)));
    this.subs.add(this.comparadorService.aviso$.subscribe((texto) => (this.aviso = texto)));
    this.subs.add(
      this.router.events
        .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
        .subscribe((e) => (this.enComparar = this.esRutaComparar(e.urlAfterRedirects))),
    );
  }

  get visible(): boolean {
    return this.items.length > 0 && !this.enComparar;
  }

  /** Espacios libres que se dibujan como casillas punteadas. */
  get huecos(): number[] {
    return Array.from({ length: Math.max(0, this.maximo - this.items.length) }, (_, i) => i);
  }

  quitar(p: ResumenProducto): void {
    this.comparadorService.quitar(p.idProducto);
  }

  limpiar(): void {
    this.comparadorService.limpiar();
  }

  porId(_: number, p: ResumenProducto): number {
    return p.idProducto;
  }

  onImagenError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.onerror = null;
    img.classList.add('sin-imagen');
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  private esRutaComparar(url: string): boolean {
    return url.split(/[?#]/)[0] === '/comparar';
  }
}
