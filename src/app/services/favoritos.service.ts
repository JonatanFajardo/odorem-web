import { Injectable } from '@angular/core';
import { BehaviorSubject, distinctUntilChanged, map, Observable } from 'rxjs';
import { Productos } from '../models/Productos';

/** Datos mínimos de un producto que guardan favoritos, vistos recientemente y el comparador. */
export interface ResumenProducto {
  idProducto: number;
  nombre: string;
  marca: string | null;
  precio: number;
  linkDocumento: string;
}

/**
 * Cualquier objeto del que se pueda sacar un resumen: una tarjeta (Productos), el detalle
 * de la API (manda idProducto; el DTO viejo lo llama id) u otro resumen.
 */
export interface ProductoResumible {
  idProducto?: number | null;
  id?: number | null;
  nombre?: string | null;
  marca?: string | null;
  precio?: number | string | null;
  linkDocumento?: string | null;
}

/** Arma el resumen que se guarda. Devuelve null si el objeto no trae un id válido. */
export function aResumen(p: ProductoResumible | null | undefined): ResumenProducto | null {
  if (!p) {
    return null;
  }
  const id = Number(p.idProducto ?? p.id);
  if (!Number.isFinite(id) || id <= 0) {
    return null;
  }
  return {
    idProducto: id,
    nombre: (p.nombre ?? '').trim(),
    marca: (p.marca ?? '').trim() || null,
    precio: Number(p.precio) || 0,
    linkDocumento: p.linkDocumento ?? '',
  };
}

/** Convierte un resumen en el objeto que esperan app-product-card-v2 y el carrito. */
export function resumenAProducto(r: ResumenProducto, categoria = ''): Productos {
  return {
    idProducto: r.idProducto,
    nombre: r.nombre,
    description: '',
    precio: r.precio,
    linkDocumento: r.linkDocumento,
    documento: null,
    medida: null,
    marc_Id: 0,
    marca: r.marca,
    categoria,
    cantidad: 0,
  };
}

/** Lee una lista de resúmenes de localStorage. Si no hay acceso o está corrupta, devuelve []. */
export function leerResumenes(clave: string): ResumenProducto[] {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(clave) ?? '[]');
    if (!Array.isArray(datos)) {
      return [];
    }
    return datos
      .map((d) => aResumen(d as ProductoResumible))
      .filter((r): r is ResumenProducto => r !== null);
  } catch {
    return [];
  }
}

export function guardarResumenes(clave: string, lista: ResumenProducto[]): void {
  try {
    localStorage.setItem(clave, JSON.stringify(lista));
  } catch {
    // Sin almacenamiento (modo privado, cuota llena...): la lista vive solo en memoria
  }
}

/** Llama a `alCambiar` cuando otra pestaña modifica la clave, para mantenerlas sincronizadas. */
export function escucharOtrasPestanas(clave: string, alCambiar: () => void): void {
  try {
    window.addEventListener('storage', (e) => {
      if (e.key === clave || e.key === null) {
        alCambiar();
      }
    });
  } catch {
    // Sin window (pruebas, SSR): no hay nada que sincronizar
  }
}

@Injectable({
  providedIn: 'root',
})
export class FavoritosService {
  private readonly clave = 'odorem.favoritos';
  private readonly favoritosSubject = new BehaviorSubject<ResumenProducto[]>(leerResumenes(this.clave));

  /** Favoritos guardados, el último añadido primero. */
  readonly favoritos$: Observable<ResumenProducto[]> = this.favoritosSubject.asObservable();
  /** Cuántos favoritos hay (lo usa el contador del header). */
  readonly cantidad$: Observable<number> = this.favoritos$.pipe(
    map((lista) => lista.length),
    distinctUntilChanged(),
  );

  constructor() {
    escucharOtrasPestanas(this.clave, () => this.favoritosSubject.next(leerResumenes(this.clave)));
  }

  get favoritos(): ResumenProducto[] {
    return this.favoritosSubject.value;
  }

  esFavorito(id: number | null | undefined): boolean {
    const n = Number(id);
    return this.favoritosSubject.value.some((f) => f.idProducto === n);
  }

  /** Añade o quita el producto. Devuelve true si quedó guardado como favorito. */
  toggle(producto: ProductoResumible): boolean {
    const resumen = aResumen(producto);
    if (!resumen) {
      return false;
    }
    if (this.esFavorito(resumen.idProducto)) {
      this.quitar(resumen.idProducto);
      return false;
    }
    this.actualizar([resumen, ...this.favoritosSubject.value]);
    return true;
  }

  quitar(id: number): void {
    this.actualizar(this.favoritosSubject.value.filter((f) => f.idProducto !== id));
  }

  private actualizar(lista: ResumenProducto[]): void {
    guardarResumenes(this.clave, lista);
    this.favoritosSubject.next(lista);
  }
}
