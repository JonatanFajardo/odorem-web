import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { TIENDA_CONFIG } from 'src/app/config/tienda.config';
import { ItemCarrito, OpcionTamano, ProductoComprable, VARIANTE_FRASCO } from 'src/app/models/item-carrito';
import { CartService } from 'src/app/services/cart.service';
import { formatearLempiras, urlWhatsApp } from 'src/app/services/pedido/mensaje-whatsapp';

let siguienteId = 0;

/**
 * Bloque de compra para la página de detalle: tamaño (frasco o decant), cantidad,
 * "Añadir a la bolsa" y "Consultar por WhatsApp".
 *
 * Uso: <app-comprar-producto [producto]="{ idProducto, nombre, precio, linkDocumento, marca, idTipoFragancia, mililitros }">
 * Si el producto no trae `mililitros` o no es perfume, solo se muestra el precio del frasco.
 */
@Component({
  selector: 'app-comprar-producto',
  templateUrl: './comprar-producto.component.html',
  styleUrls: ['./comprar-producto.component.scss'],
})
export class ComprarProductoComponent implements OnChanges, OnDestroy {
  @Input() producto: ProductoComprable | null = null;

  /** Se emite con la línea de la bolsa cada vez que se añade. */
  @Output() agregado = new EventEmitter<ItemCarrito>();

  /** Prefijo único para ids y el `name` de los radios (puede haber más de uno en la página). */
  readonly uid = `comprar-${++siguienteId}`;
  readonly cantidadMaxima = 10;

  opciones: OpcionTamano[] = [];
  seleccion: string = VARIANTE_FRASCO;
  cantidad = 1;

  /** "Añadido ✓" durante un momento */
  mostrarAgregado = false;
  /** Después del primer añadido aparece el link "Ver bolsa" */
  yaAgregado = false;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private cartService: CartService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['producto']) {
      this.opciones = this.producto ? this.cartService.opcionesDeTamano(this.producto) : [];
      if (!this.opciones.some((o) => o.codigo === this.seleccion)) {
        this.seleccion = VARIANTE_FRASCO;
      }
      if (changes['producto'].previousValue?.idProducto !== this.producto?.idProducto) {
        this.cantidad = 1;
        this.yaAgregado = false;
      }
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }

  get opcionSeleccionada(): OpcionTamano | undefined {
    return this.opciones.find((o) => o.codigo === this.seleccion) ?? this.opciones[0];
  }

  get hayDecants(): boolean {
    return this.opciones.some((o) => o.esDecant);
  }

  get precioSeleccionado(): number {
    return this.opcionSeleccionada?.precio ?? 0;
  }

  /** Sin precio no se puede añadir (queda la consulta por WhatsApp). */
  get tienePrecio(): boolean {
    return this.precioSeleccionado > 0;
  }

  /** Link de wa.me con un mensaje sobre este producto y el tamaño elegido. */
  get urlConsulta(): string {
    const p = this.producto;
    const opcion = this.opcionSeleccionada;
    if (!p) {
      return urlWhatsApp(TIENDA_CONFIG.whatsapp.numero, '¡Hola, Odórem!');
    }
    const marca = p.marca ? ` de ${p.marca}` : '';
    const tamano = opcion ? ` en ${opcion.esDecant ? opcion.etiqueta : 'frasco completo' + (opcion.ml ? ` de ${opcion.ml} ml` : '')}` : '';
    const precio = this.tienePrecio ? ` (${formatearLempiras(this.precioSeleccionado)})` : '';
    let texto = `¡Hola, Odórem! Quiero consultar por ${p.nombre}${marca}${tamano}${precio}. ¿Está disponible?`;
    try {
      texto += `\n${window.location.href}`;
    } catch {
      // sin URL, el mensaje igual sirve
    }
    return urlWhatsApp(TIENDA_CONFIG.whatsapp.numero, texto);
  }

  elegir(codigo: string): void {
    this.seleccion = codigo;
  }

  restar(): void {
    this.cantidad = Math.max(1, this.cantidad - 1);
  }

  sumar(): void {
    this.cantidad = Math.min(this.cantidadMaxima, this.cantidad + 1);
  }

  agregar(): void {
    if (!this.producto || !this.tienePrecio) {
      return;
    }
    const item = this.cartService.agregar(this.producto, this.seleccion, this.cantidad);
    if (!item) {
      return;
    }
    this.agregado.emit(item);
    this.mostrarAgregado = true;
    this.yaAgregado = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.mostrarAgregado = false), 1800);
  }
}
