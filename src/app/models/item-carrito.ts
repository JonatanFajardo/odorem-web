// Ítems de la bolsa de compras. Un mismo perfume puede estar varias veces
// con distinto tamaño (frasco completo, decant 10 ml, decant 5 ml).

export interface VarianteCarrito {
  /** 'frasco' | 'decant-10' | 'decant-5' (ver TIENDA_CONFIG.variantes) */
  codigo: string;
  etiqueta: string;
  /** Mililitros: los del decant, o los del frasco si se conocen. */
  ml?: number;
}

export interface ItemCarrito {
  /** `${idProducto}:${codigoVariante}` */
  clave: string;
  idProducto: number;
  nombre: string;
  marca: string | null;
  linkDocumento: string;
  variante: VarianteCarrito;
  precioUnitario: number;
  cantidad: number;
}

/** Lo mínimo que hace falta de un producto para venderlo (sirve con Productos y con el detalle de la API). */
export interface ProductoComprable {
  idProducto: number;
  nombre: string;
  precio: number | null;
  linkDocumento?: string | null;
  marca?: string | null;
  /** 1 EDT, 2 EDP, 3 Parfum, 4 Desodorante, 5 Eau de Cologne, 6 Cologne, 7 Body Mist, 8 Body Lotion */
  idTipoFragancia?: number | null;
  /** Tamaño del frasco en ml; sin este dato no se ofrecen decants. */
  mililitros?: number | null;
}

/** Un tamaño que se puede comprar, con su precio ya calculado. */
export interface OpcionTamano extends VarianteCarrito {
  precio: number;
  esDecant: boolean;
}

export const VARIANTE_FRASCO = 'frasco';

export function claveItem(idProducto: number, codigoVariante: string): string {
  return `${idProducto}:${codigoVariante}`;
}

/** Texto de la variante para mostrar: "Decant 10 ml" o "Frasco completo · 100 ml". */
export function etiquetaVariante(variante: VarianteCarrito): string {
  if (variante.codigo === VARIANTE_FRASCO && variante.ml) {
    return `${variante.etiqueta} · ${variante.ml} ml`;
  }
  return variante.etiqueta;
}
