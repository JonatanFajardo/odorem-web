import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import {
  aResumen,
  escucharOtrasPestanas,
  guardarResumenes,
  leerResumenes,
  ProductoResumible,
  ResumenProducto,
} from './favoritos.service';

/**
 * Historial de productos vistos (lo muestra app-vistos-recientemente).
 * Uso desde el detalle: `recientesService.registrar(producto)` con la respuesta de
 * buscarProductos(id), una tarjeta (Productos) o cualquier objeto con idProducto (o id),
 * nombre, precio, linkDocumento y marca.
 */
@Injectable({
  providedIn: 'root',
})
export class RecientesService {
  /** Cuántos productos se recuerdan. */
  readonly maximo = 8;

  private readonly clave = 'odorem.recientes';
  private readonly recientesSubject = new BehaviorSubject<ResumenProducto[]>(
    leerResumenes(this.clave).slice(0, this.maximo),
  );

  /** Últimos productos vistos, el más reciente primero y sin repetir. */
  readonly recientes$: Observable<ResumenProducto[]> = this.recientesSubject.asObservable();

  constructor() {
    escucharOtrasPestanas(this.clave, () =>
      this.recientesSubject.next(leerResumenes(this.clave).slice(0, this.maximo)),
    );
  }

  /** Guarda el producto como el más reciente (si ya estaba, lo sube al principio). */
  registrar(producto: ProductoResumible | null | undefined): void {
    const resumen = aResumen(producto);
    if (!resumen || !resumen.nombre) {
      return;
    }
    const lista = [
      resumen,
      ...this.recientesSubject.value.filter((p) => p.idProducto !== resumen.idProducto),
    ].slice(0, this.maximo);
    guardarResumenes(this.clave, lista);
    this.recientesSubject.next(lista);
  }

  limpiar(): void {
    guardarResumenes(this.clave, []);
    this.recientesSubject.next([]);
  }
}
