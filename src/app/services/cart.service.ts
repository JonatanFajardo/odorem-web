import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, distinctUntilChanged, map } from 'rxjs';
import { Productos } from '../models/Productos';
import {
  ItemCarrito,
  OpcionTamano,
  ProductoComprable,
  VARIANTE_FRASCO,
  claveItem,
} from '../models/item-carrito';
import { TIENDA_CONFIG } from '../config/tienda.config';

/** Tope de unidades por línea, para que un error de tipeo no deje 1000 frascos en la bolsa. */
const MAX_POR_ITEM = 99;

const ETIQUETA_FRASCO =
  TIENDA_CONFIG.variantes.find((v) => v.codigo === VARIANTE_FRASCO)?.etiqueta ?? 'Frasco completo';

@Injectable({
  providedIn: 'root',
})
export class CartService implements OnDestroy {
  /** Clave de localStorage (la de siempre, así no se pierden las bolsas ya guardadas). */
  readonly propertyLocalStorage = 'productoCart';

  private readonly itemsSubject = new BehaviorSubject<ItemCarrito[]>(this.leer());

  /** Ítems de la bolsa (cada tamaño de un mismo perfume es una línea aparte). */
  readonly items$: Observable<ItemCarrito[]> = this.itemsSubject.asObservable();

  /** Total de unidades en la bolsa (lo usa el contador "Bolsa" del header). */
  readonly cantidad$: Observable<number> = this.items$.pipe(map(contarUnidades), distinctUntilChanged());

  /** Suma de precio unitario × cantidad de todas las líneas, en HNL. */
  readonly total$: Observable<number> = this.items$.pipe(map(calcularTotal), distinctUntilChanged());

  constructor() {
    // Si la bolsa cambia en otra pestaña, esta se actualiza sola
    window.addEventListener('storage', this.alCambiarStorage);
  }

  ngOnDestroy(): void {
    window.removeEventListener('storage', this.alCambiarStorage);
  }

  get items(): ItemCarrito[] {
    return this.itemsSubject.value;
  }

  get total(): number {
    return calcularTotal(this.items);
  }

  /**
   * API de siempre: agrega el FRASCO COMPLETO. La cantidad es la que trae el producto
   * (ej. 2 para el pack Dúo de la home) o 1 si no trae.
   */
  addToCart(producto: Productos): void {
    const cantidad = Number(producto.cantidad) > 0 ? Number(producto.cantidad) : 1;
    this.agregar(producto, VARIANTE_FRASCO, cantidad);
  }

  /** Tamaños que se pueden comprar de este producto, con su precio (el frasco siempre está). */
  opcionesDeTamano(producto: ProductoComprable): OpcionTamano[] {
    return calcularOpcionesTamano(producto);
  }

  /**
   * Agrega `cantidad` unidades del tamaño indicado. Si ya estaba, suma.
   * Devuelve la línea resultante, o null si ese tamaño no existe para el producto.
   */
  agregar(producto: ProductoComprable, codigoVariante: string = VARIANTE_FRASCO, cantidad = 1): ItemCarrito | null {
    const opcion = calcularOpcionesTamano(producto).find((o) => o.codigo === codigoVariante);
    const unidades = Math.floor(Number(cantidad));
    if (!opcion || !(unidades > 0)) {
      return null;
    }

    const clave = claveItem(producto.idProducto, opcion.codigo);
    const existente = this.items.find((i) => i.clave === clave);
    const item: ItemCarrito = {
      clave,
      idProducto: producto.idProducto,
      nombre: producto.nombre,
      marca: producto.marca ?? null,
      linkDocumento: producto.linkDocumento ?? '',
      variante: { codigo: opcion.codigo, etiqueta: opcion.etiqueta, ...(opcion.ml ? { ml: opcion.ml } : {}) },
      // Se toma el precio vigente aunque la línea ya existiera
      precioUnitario: opcion.precio,
      cantidad: Math.min(MAX_POR_ITEM, (existente?.cantidad ?? 0) + unidades),
    };

    this.guardar(existente ? this.items.map((i) => (i.clave === clave ? item : i)) : [...this.items, item]);
    return item;
  }

  /** Cambia la cantidad de una línea. 0 o menos la quita. */
  cambiarCantidad(clave: string, cantidad: number): void {
    const n = Math.floor(Number(cantidad));
    if (!(n > 0)) {
      this.quitar(clave);
      return;
    }
    this.guardar(this.items.map((i) => (i.clave === clave ? { ...i, cantidad: Math.min(MAX_POR_ITEM, n) } : i)));
  }

  quitar(clave: string): void {
    this.guardar(this.items.filter((i) => i.clave !== clave));
  }

  vaciar(): void {
    this.guardar([]);
  }

  // ---------------------------------------------------------------------------

  private guardar(items: ItemCarrito[]): void {
    this.itemsSubject.next(items);
    try {
      localStorage.setItem(this.propertyLocalStorage, JSON.stringify(items));
    } catch {
      // Modo privado / almacenamiento lleno: la bolsa sigue funcionando en memoria
    }
  }

  /** Lee la bolsa guardada. Si viene en el formato viejo (Productos[]), la migra y la reescribe. */
  private leer(): ItemCarrito[] {
    let datos: unknown;
    try {
      datos = JSON.parse(localStorage.getItem(this.propertyLocalStorage) ?? '[]');
    } catch {
      return [];
    }
    if (!Array.isArray(datos)) {
      return [];
    }

    let migrado = false;
    const porClave = new Map<string, ItemCarrito>();
    for (const dato of datos) {
      const item = normalizarItem(dato);
      if (!item) {
        migrado = true; // se descarta basura; conviene reescribir
        continue;
      }
      if (!esFormatoNuevo(dato)) {
        migrado = true;
      }
      const previo = porClave.get(item.clave);
      porClave.set(item.clave, previo ? { ...item, cantidad: Math.min(MAX_POR_ITEM, previo.cantidad + item.cantidad) } : item);
    }

    const items = [...porClave.values()];
    if (migrado) {
      try {
        localStorage.setItem(this.propertyLocalStorage, JSON.stringify(items));
      } catch {
        // sin acceso a localStorage: se usa lo leído
      }
    }
    return items;
  }

  private readonly alCambiarStorage = (e: StorageEvent) => {
    if (e.key === this.propertyLocalStorage || e.key === null) {
      this.itemsSubject.next(this.leer());
    }
  };
}

// ----------------------------- Precios y tamaños -----------------------------

/** Decants solo para perfumes (EDT, EDP, Parfum, Eau de Cologne, Cologne) con tamaño de frasco conocido. */
export function admiteDecants(producto: ProductoComprable): boolean {
  const ml = Number(producto.mililitros) || 0;
  const precio = Number(producto.precio) || 0;
  const tipo = Number(producto.idTipoFragancia);
  return ml > 0 && precio > 0 && TIENDA_CONFIG.decants.tiposFragancia.includes(tipo);
}

/**
 * Precio de un decant: (precio / ml del frasco) × ml × recargo, redondeado hacia arriba
 * a múltiplos de `redondeo` y con `precioMinimo` (ver TIENDA_CONFIG.decants).
 */
export function precioDeDecant(precioFrasco: number, mlFrasco: number, mlDecant: number): number {
  const { recargo, precioMinimo, redondeo } = TIENDA_CONFIG.decants;
  const bruto = (precioFrasco / mlFrasco) * mlDecant * recargo;
  // el -1e-9 evita que un 1200.0000001 de coma flotante suba a 1210
  const redondeado = Math.ceil(bruto / redondeo - 1e-9) * redondeo;
  return Math.max(precioMinimo, redondeado);
}

export function calcularOpcionesTamano(producto: ProductoComprable): OpcionTamano[] {
  const precio = Number(producto.precio) || 0;
  const mlFrasco = Number(producto.mililitros) || 0;
  const conDecants = admiteDecants(producto);
  const opciones: OpcionTamano[] = [];

  for (const variante of TIENDA_CONFIG.variantes) {
    if (variante.codigo === VARIANTE_FRASCO) {
      opciones.push({
        codigo: variante.codigo,
        etiqueta: variante.etiqueta,
        ...(mlFrasco > 0 ? { ml: mlFrasco } : {}),
        precio,
        esDecant: false,
      });
      continue;
    }
    // Un decant tiene que ser más chico y más barato que el frasco
    if (!conDecants || !variante.ml || variante.ml >= mlFrasco) {
      continue;
    }
    const precioDecant = precioDeDecant(precio, mlFrasco, variante.ml);
    // Si por el precio mínimo un decant más chico cuesta lo mismo que uno más grande, no se ofrece
    const hayMasGrandeIgualDeBarato = opciones.some(
      (o) => o.esDecant && (o.ml ?? 0) > (variante.ml ?? 0) && o.precio <= precioDecant,
    );
    if (precioDecant < precio && !hayMasGrandeIgualDeBarato) {
      opciones.push({ codigo: variante.codigo, etiqueta: variante.etiqueta, ml: variante.ml, precio: precioDecant, esDecant: true });
    }
  }
  return opciones;
}

// ------------------------------- Auxiliares ----------------------------------

function contarUnidades(items: ItemCarrito[]): number {
  return items.reduce((total, i) => total + i.cantidad, 0);
}

function calcularTotal(items: ItemCarrito[]): number {
  const total = items.reduce((suma, i) => suma + i.precioUnitario * i.cantidad, 0);
  return Math.round(total * 100) / 100;
}

function esFormatoNuevo(dato: any): boolean {
  return !!dato && typeof dato === 'object' && !!dato.variante && typeof dato.variante.codigo === 'string';
}

/** Convierte lo guardado (formato nuevo o el viejo Productos con cantidad) en un ItemCarrito válido. */
function normalizarItem(dato: any): ItemCarrito | null {
  if (!dato || typeof dato !== 'object') {
    return null;
  }
  const idProducto = Number(dato.idProducto);
  if (!Number.isFinite(idProducto)) {
    return null;
  }
  const nombre = String(dato.nombre ?? '');
  const marca = dato.marca ? String(dato.marca) : null;
  const linkDocumento = String(dato.linkDocumento ?? '');
  const cantidadGuardada = Math.floor(Number(dato.cantidad)) || 0;

  if (esFormatoNuevo(dato)) {
    if (cantidadGuardada <= 0) {
      return null;
    }
    const codigo: string = dato.variante.codigo;
    const ml = Number(dato.variante.ml) || 0;
    return {
      clave: claveItem(idProducto, codigo),
      idProducto,
      nombre,
      marca,
      linkDocumento,
      variante: { codigo, etiqueta: String(dato.variante.etiqueta ?? codigo), ...(ml > 0 ? { ml } : {}) },
      precioUnitario: Number(dato.precioUnitario) || 0,
      cantidad: Math.min(MAX_POR_ITEM, cantidadGuardada),
    };
  }

  // Formato viejo: un Productos con `cantidad` → frasco completo
  const ml = Number(dato.mililitros) || 0;
  return {
    clave: claveItem(idProducto, VARIANTE_FRASCO),
    idProducto,
    nombre,
    marca,
    linkDocumento,
    variante: { codigo: VARIANTE_FRASCO, etiqueta: ETIQUETA_FRASCO, ...(ml > 0 ? { ml } : {}) },
    precioUnitario: Number(dato.precio) || 0,
    cantidad: Math.min(MAX_POR_ITEM, Math.max(1, cantidadGuardada)),
  };
}
