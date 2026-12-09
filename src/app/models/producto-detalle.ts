// Respuesta de GET api/Productos/BuscarProducto/{id}.
// Ojo: la API manda `idProducto` (no `id`) y algunos textos llegan con "\r\n" al final
// (ej. nombreGenero: "Masculino\r\n"); el constructor los limpia.
export interface IProductoDetalleDto {
  idProducto: number;
  linkDocumento: string;
  nombreDocumento: string | null;
  nombre: string;
  description: string | null;
  precioBruto: number | null;
  precioNeto: number | null;
  precio: number | null;
  idMarca: number | null;
  marca: string | null;
  /** 0 o null cuando no se conoce */
  anioLanzamiento: number | null;
  idGenero: number | null;
  /** 'Masculino' | 'Femenino' (puede traer "\r\n") */
  nombreGenero: string | null;
  /** Familia olfativa, ej. 'Floral oriental' */
  idCategoria: number | null;
  categoria: string | null;
  /** Concentración, ej. 'Eau de Parfum' */
  idTipoFragancia: number | null;
  tipoFragancia: string | null;
  /** 2 a 4 notas separadas por coma, ej. 'Mandarina, Notas acuáticas, Notas verdes' */
  notasPrincipales: string | null;

  // Campos nuevos de la API: en versiones anteriores pueden no venir
  /** 'M' | 'F' */
  sexo?: string | null;
  /** Calificación entera de 1 a 5 */
  rating?: number | null;
  /** Tamaño del frasco en ml */
  mililitros?: number | null;
}

export class ProductoDetalleDto implements IProductoDetalleDto {
  idProducto: number;
  linkDocumento: string;
  nombreDocumento: string | null;
  nombre: string;
  description: string | null;
  precioBruto: number | null;
  precioNeto: number | null;
  precio: number | null;
  idMarca: number | null;
  marca: string | null;
  anioLanzamiento: number | null;
  idGenero: number | null;
  nombreGenero: string | null;
  idCategoria: number | null;
  categoria: string | null;
  idTipoFragancia: number | null;
  tipoFragancia: string | null;
  notasPrincipales: string | null;
  sexo?: string | null;
  rating?: number | null;
  mililitros?: number | null;

  constructor(data?: Partial<IProductoDetalleDto> | null) {
    this.idProducto = data?.idProducto ?? 0;
    this.linkDocumento = limpiar(data?.linkDocumento) ?? '';
    this.nombreDocumento = limpiar(data?.nombreDocumento);
    this.nombre = limpiar(data?.nombre) ?? '';
    this.description = limpiar(data?.description);
    this.precioBruto = data?.precioBruto ?? null;
    this.precioNeto = data?.precioNeto ?? null;
    this.precio = data?.precio ?? null;
    this.idMarca = data?.idMarca ?? null;
    this.marca = limpiar(data?.marca);
    this.anioLanzamiento = data?.anioLanzamiento ?? null;
    this.idGenero = data?.idGenero ?? null;
    this.nombreGenero = limpiar(data?.nombreGenero);
    this.idCategoria = data?.idCategoria ?? null;
    this.categoria = limpiar(data?.categoria);
    this.idTipoFragancia = data?.idTipoFragancia ?? null;
    this.tipoFragancia = limpiar(data?.tipoFragancia);
    this.notasPrincipales = limpiar(data?.notasPrincipales);
    this.sexo = limpiar(data?.sexo);
    this.rating = data?.rating ?? null;
    this.mililitros = data?.mililitros ?? null;
  }
}

/** Quita espacios y saltos de línea; un texto vacío se vuelve null. */
function limpiar(texto: string | null | undefined): string | null {
  const t = (texto ?? '').trim();
  return t ? t : null;
}
