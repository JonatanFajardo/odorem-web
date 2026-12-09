export interface IProductos {
  idProducto: number;
  nombre: string;
  description: string;
  precio: number;
  linkDocumento: string;
  documento: string | null;
  medida: string | null;
  marc_Id: number;
  marca: string | null;
  categoria: string;
  //local
  cantidad:number;

  // Datos de perfumería (la API los manda en ObtenerProductosCards; pueden venir vacíos)
  idMarca?: number | null;
  /** 'M' | 'F' */
  sexo?: string | null;
  /** 'Masculino' | 'Femenino' */
  nombreGenero?: string | null;
  anioLanzamiento?: number | null;
  /** Concentración: 1 EDT, 2 EDP, 3 Parfum, 4 Desodorante, 5 Eau de Cologne, 6 Cologne, 7 Body Mist, 8 Body Lotion */
  idTipoFragancia?: number | null;
  /** Nombre de la concentración, ej. 'Eau de Parfum' */
  tipoFragancia?: string | null;
  /** Familia olfativa (el texto va en `categoria`, ej. 'Floral oriental') */
  idCategoria?: number | null;
  /** Notas separadas por coma, ej. 'Mandarina, Notas acuáticas, Notas verdes' */
  notasPrincipales?: string | null;
  /** Calificación entera de 1 a 5 */
  rating?: number | null;
  /** Tamaño del frasco en ml (la API lo saca del nombre de la foto: '...-100-ml_...') */
  mililitros?: number | null;
}

export class Productos implements IProductos {
  idProducto: number;
  nombre: string;
  description: string;
  precio: number;
  linkDocumento: string;
  documento: string | null;
  medida: string | null;
  marc_Id: number;
  marca: string | null;
  categoria: string;
  cantidad: number;

  constructor(data?: Productos) {
    if(data != null){
      this.idProducto = data.idProducto;
      this.nombre = data.nombre;
      this.description = data.description;
      this.precio = data.precio;
      this.linkDocumento = data.linkDocumento;
      this.documento = data.documento;
      this.medida = data.medida;
      this.marc_Id = data.marc_Id;
      this.marca = data.marca;
      this.categoria = data.categoria;
      this.cantidad = data.cantidad;
    }
    this.idProducto = 0;
    this.nombre = '';
    this.description = '';
    this.precio = 0;
    this.linkDocumento = '';
    this.documento = '';
    this.medida = '';
    this.marc_Id = 0;
    this.marca = '';
    this.categoria = '';
    this.cantidad = 0;
  }
}
