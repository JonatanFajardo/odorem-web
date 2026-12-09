import { Injectable } from '@angular/core';
import { BehaviorSubject, distinctUntilChanged, map, Observable } from 'rxjs';
import {
  aResumen,
  escucharOtrasPestanas,
  guardarResumenes,
  leerResumenes,
  ProductoResumible,
  ResumenProducto,
} from './favoritos.service';

/** Productos elegidos para comparar lado a lado en /comparar (máximo 3). */
@Injectable({
  providedIn: 'root',
})
export class ComparadorService {
  readonly maximo = 3;

  private readonly clave = 'odorem.comparador';
  private readonly itemsSubject = new BehaviorSubject<ResumenProducto[]>(
    leerResumenes(this.clave).slice(0, this.maximo),
  );
  private readonly avisoSubject = new BehaviorSubject<string | null>(null);
  private timerAviso?: ReturnType<typeof setTimeout>;

  /** Productos en comparación, en el orden en que se agregaron. */
  readonly items$: Observable<ResumenProducto[]> = this.itemsSubject.asObservable();
  readonly cantidad$: Observable<number> = this.items$.pipe(
    map((lista) => lista.length),
    distinctUntilChanged(),
  );
  /** Mensaje corto para el usuario (ej. cuando ya hay 3). Se borra solo a los pocos segundos. */
  readonly aviso$: Observable<string | null> = this.avisoSubject.asObservable();

  constructor() {
    escucharOtrasPestanas(this.clave, () =>
      this.itemsSubject.next(leerResumenes(this.clave).slice(0, this.maximo)),
    );
  }

  get items(): ResumenProducto[] {
    return this.itemsSubject.value;
  }

  estaEnComparacion(id: number | null | undefined): boolean {
    const n = Number(id);
    return this.itemsSubject.value.some((p) => p.idProducto === n);
  }

  /**
   * Agrega o quita el producto. Devuelve false si no se pudo agregar porque ya hay 3
   * (en ese caso publica el aviso "Puedes comparar hasta 3").
   */
  toggle(producto: ProductoResumible): boolean {
    const resumen = aResumen(producto);
    if (!resumen) {
      return false;
    }
    if (this.estaEnComparacion(resumen.idProducto)) {
      this.quitar(resumen.idProducto);
      return true;
    }
    if (this.itemsSubject.value.length >= this.maximo) {
      this.avisar(`Puedes comparar hasta ${this.maximo}`);
      return false;
    }
    this.actualizar([...this.itemsSubject.value, resumen]);
    return true;
  }

  quitar(id: number): void {
    this.actualizar(this.itemsSubject.value.filter((p) => p.idProducto !== id));
  }

  limpiar(): void {
    this.actualizar([]);
  }

  private actualizar(lista: ResumenProducto[]): void {
    guardarResumenes(this.clave, lista);
    this.itemsSubject.next(lista);
    if (lista.length < this.maximo) {
      this.cerrarAviso();
    }
  }

  private avisar(mensaje: string): void {
    clearTimeout(this.timerAviso);
    this.avisoSubject.next(mensaje);
    this.timerAviso = setTimeout(() => this.avisoSubject.next(null), 3500);
  }

  private cerrarAviso(): void {
    clearTimeout(this.timerAviso);
    if (this.avisoSubject.value) {
      this.avisoSubject.next(null);
    }
  }
}
