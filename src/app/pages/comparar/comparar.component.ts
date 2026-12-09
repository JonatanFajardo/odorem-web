import { Component, OnDestroy } from '@angular/core';
import { Subscription, take } from 'rxjs';
import { ProductoDetalleDto } from 'src/app/models/producto-detalle';
import { CartService } from 'src/app/services/cart.service';
import { ComparadorService } from 'src/app/services/comparador.service';
import { FavoritosService, ResumenProducto, resumenAProducto } from 'src/app/services/favoritos.service';
import { ProductosService } from 'src/app/services/productos/productos.service';
import { nombreConcentracion, normalizar, notasDe, sexoDe } from '../test-olfativo/test-olfativo.motor';

/** Datos del detalle (buscarProductos) que se comparan. */
interface DatosComparacion {
  nombre: string | null;
  marca: string | null;
  precio: number | null;
  linkDocumento: string | null;
  concentracion: string | null;
  familia: string | null;
  genero: string | null;
  anio: number | null;
  notas: string[];
  rating: number | null;
}

/** Una columna de la tabla: el resumen guardado + el detalle cuando llega de la API. */
interface Columna {
  id: number;
  nombre: string;
  marca: string | null;
  precio: number;
  linkDocumento: string;
  estado: 'cargando' | 'listo' | 'error';
  datos: DatosComparacion | null;
}

/** /comparar: hasta 3 productos lado a lado (ComparadorService). */
@Component({
  selector: 'app-comparar',
  templateUrl: './comparar.component.html',
  styleUrls: ['./comparar.component.scss'],
})
export class CompararComponent implements OnDestroy {
  readonly maximo: number;
  readonly estrellas = [1, 2, 3, 4, 5];

  columnas: Columna[] = [];
  /** Notas (normalizadas) que tienen 2 o más de los productos comparados. */
  notasComunes = new Set<string>();
  /** Id del más barato (solo si hay diferencia de precio). */
  masEconomico: number | null = null;
  hayRating = false;
  hayFavoritos = false;
  agregados = new Set<number>();

  private items: ResumenProducto[] = [];
  private readonly cache = new Map<number, DatosComparacion | 'error'>();
  private readonly pendientes = new Set<number>();
  private readonly subs = new Subscription();

  constructor(
    private comparadorService: ComparadorService,
    private productosService: ProductosService,
    private cartService: CartService,
    favoritosService: FavoritosService,
  ) {
    this.maximo = this.comparadorService.maximo;
    this.subs.add(
      this.comparadorService.items$.subscribe((items) => {
        this.items = items;
        items.forEach((r) => this.cargar(r.idProducto));
        this.armar();
      }),
    );
    this.subs.add(favoritosService.cantidad$.subscribe((n) => (this.hayFavoritos = n > 0)));
  }

  /** Columnas vacías para completar 3 (se muestran como "Agrega otra fragancia"). */
  get huecos(): number[] {
    return Array.from({ length: Math.max(0, this.maximo - this.columnas.length) }, (_, i) => i);
  }

  esComun(nota: string): boolean {
    return this.notasComunes.has(normalizar(nota));
  }

  quitar(c: Columna): void {
    this.comparadorService.quitar(c.id);
  }

  limpiar(): void {
    this.comparadorService.limpiar();
  }

  agregarALaBolsa(c: Columna): void {
    const producto = resumenAProducto(
      { idProducto: c.id, nombre: c.nombre, marca: c.marca, precio: c.precio, linkDocumento: c.linkDocumento },
      c.datos?.familia ?? '',
    );
    this.cartService.addToCart({ ...producto, cantidad: 1 });
    this.agregados.add(c.id);
    setTimeout(() => this.agregados.delete(c.id), 1800);
  }

  porId(_: number, c: Columna): number {
    return c.id;
  }

  onImagenError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.onerror = null;
    img.classList.add('sin-imagen');
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  private cargar(id: number): void {
    if (this.cache.has(id) || this.pendientes.has(id)) {
      return;
    }
    this.pendientes.add(id);
    this.subs.add(
      this.productosService
        .buscarProductos(id)
        .pipe(take(1))
        .subscribe({
          next: (d) => {
            this.cache.set(id, d ? this.aDatos(d) : 'error');
            this.pendientes.delete(id);
            this.armar();
          },
          error: () => {
            this.cache.set(id, 'error');
            this.pendientes.delete(id);
            this.armar();
          },
        }),
    );
  }

  private aDatos(d: ProductoDetalleDto): DatosComparacion {
    const sexo = sexoDe({ idProducto: d.idProducto, nombre: d.nombre, precio: Number(d.precio) || 0, sexo: d.sexo, nombreGenero: d.nombreGenero });
    const anio = Number(d.anioLanzamiento);
    const rating = Number(d.rating);
    return {
      nombre: d.nombre?.trim() || null,
      marca: d.marca?.trim() || null,
      precio: Number(d.precio) > 0 ? Number(d.precio) : null,
      linkDocumento: d.linkDocumento || null,
      concentracion: nombreConcentracion({
        idProducto: d.idProducto, nombre: d.nombre, precio: 0,
        idTipoFragancia: d.idTipoFragancia, tipoFragancia: d.tipoFragancia,
      }),
      familia: d.categoria?.trim() || null,
      genero: sexo === 'F' ? 'Femenino' : sexo === 'M' ? 'Masculino' : d.nombreGenero?.trim() || null,
      anio: anio > 0 ? anio : null,
      notas: notasDe(d.notasPrincipales),
      rating: rating >= 1 && rating <= 5 ? Math.round(rating) : null,
    };
  }

  private armar(): void {
    this.columnas = this.items.map((r): Columna => {
      const cache = this.cache.get(r.idProducto);
      const datos = cache && cache !== 'error' ? cache : null;
      return {
        id: r.idProducto,
        nombre: datos?.nombre || r.nombre,
        marca: datos?.marca || r.marca,
        precio: datos?.precio || r.precio,
        linkDocumento: datos?.linkDocumento || r.linkDocumento,
        estado: cache === 'error' ? 'error' : datos ? 'listo' : 'cargando',
        datos,
      };
    });

    // Notas que se repiten entre los productos (cada producto cuenta una vez por nota)
    const conteo = new Map<string, number>();
    this.columnas.forEach((c) =>
      new Set((c.datos?.notas ?? []).map((n) => normalizar(n))).forEach((n) => conteo.set(n, (conteo.get(n) ?? 0) + 1)),
    );
    this.notasComunes = new Set([...conteo].filter(([, veces]) => veces >= 2).map(([nota]) => nota));

    const precios = this.columnas.filter((c) => c.precio > 0);
    const minimo = Math.min(...precios.map((c) => c.precio));
    const hayDiferencia = precios.some((c) => c.precio !== minimo);
    this.masEconomico = precios.length >= 2 && hayDiferencia ? precios.find((c) => c.precio === minimo)?.id ?? null : null;

    this.hayRating = this.columnas.some((c) => !!c.datos?.rating);
  }
}
