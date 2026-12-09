import { Component, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { NgForm, NgModel } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { CodigoEntrega, FormaPagoConfig, TIENDA_CONFIG } from 'src/app/config/tienda.config';
import { ItemCarrito, etiquetaVariante } from 'src/app/models/item-carrito';
import { CartService } from 'src/app/services/cart.service';
import { DatosCliente, EstadoEnvio, calcularEnvio, etiquetaEnvio } from 'src/app/services/pedido/pedido.models';
import { PedidoService } from 'src/app/services/pedido/pedido.service';

@Component({
  selector: 'app-shopping-cart',
  templateUrl: './shopping-cart.component.html',
  styleUrls: ['./shopping-cart.component.scss'],
})
export class ShoppingCartComponent implements OnInit, OnDestroy {
  items: ItemCarrito[] = [];
  subtotal = 0;
  unidades = 0;

  readonly entregas = TIENDA_CONFIG.entregas;
  readonly gratisDesde = TIENDA_CONFIG.envio.gratisDesde;
  /** Formas de pago que aplican a la entrega elegida */
  formasPago: FormaPagoConfig[] = [];

  cliente: DatosCliente = { nombre: '', entrega: 'domicilio', ciudad: '', direccion: '', formaPago: '', notas: '' };

  /** Al menos un carácter que no sea espacio */
  readonly noVacio = /\S/;
  intentoEnvio = false;
  enviando = false;

  /** Texto para lectores de pantalla tras cambiar cantidades o quitar ítems */
  anuncio = '';
  /** Claves de los ítems cuya imagen no cargó */
  imagenesFallidas = new Set<string>();

  readonly etiquetaVariante = etiquetaVariante;
  readonly etiquetaEnvio = etiquetaEnvio;

  private sub?: Subscription;

  constructor(
    private cartService: CartService,
    private pedidoService: PedidoService,
    private router: Router,
    private host: ElementRef<HTMLElement>,
  ) {}

  ngOnInit(): void {
    this.cliente = { ...this.cliente, ...this.pedidoService.clienteRecordado() };
    this.actualizarFormasPago();

    this.sub = this.cartService.items$.subscribe((items) => {
      this.items = items;
      this.unidades = items.reduce((total, i) => total + i.cantidad, 0);
      this.subtotal = this.cartService.total;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get envio(): EstadoEnvio {
    return calcularEnvio(this.subtotal, this.cliente.entrega);
  }

  get faltaParaEnvioGratis(): number {
    return Math.max(0, this.gratisDesde - this.subtotal);
  }

  porClave(_: number, item: ItemCarrito): string {
    return item.clave;
  }

  inicial(nombre: string): string {
    return (nombre.trim()[0] ?? 'O').toUpperCase();
  }

  // ------------------------------ Bolsa ------------------------------

  restar(item: ItemCarrito): void {
    if (item.cantidad > 1) {
      this.cartService.cambiarCantidad(item.clave, item.cantidad - 1);
      this.anunciar(`${item.nombre}: ${item.cantidad - 1} ${item.cantidad - 1 === 1 ? 'unidad' : 'unidades'}`);
    }
  }

  sumar(item: ItemCarrito): void {
    this.cartService.cambiarCantidad(item.clave, item.cantidad + 1);
    const nueva = this.items.find((i) => i.clave === item.clave)?.cantidad ?? item.cantidad;
    this.anunciar(`${item.nombre}: ${nueva} ${nueva === 1 ? 'unidad' : 'unidades'}`);
  }

  quitar(item: ItemCarrito): void {
    this.cartService.quitar(item.clave);
    this.anunciar(`${item.nombre} se quitó de la bolsa`);
    // El botón desaparece: el foco pasa al título de la lista para no perderse
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('#titulo-bolsa')?.focus());
  }

  // ----------------------------- Checkout -----------------------------

  alCambiarEntrega(entrega: CodigoEntrega): void {
    this.cliente.entrega = entrega;
    this.actualizarFormasPago();
  }

  mostrarError(control: NgModel): boolean {
    return !!control.invalid && (!!control.touched || this.intentoEnvio);
  }

  enviarPedido(formulario: NgForm): void {
    this.intentoEnvio = true;
    if (this.enviando || !this.items.length) {
      return;
    }
    if (formulario.invalid) {
      formulario.control.markAllAsTouched();
      setTimeout(() =>
        this.host.nativeElement
          .querySelector<HTMLElement>('.checkout input.ng-invalid, .checkout textarea.ng-invalid')
          ?.focus(),
      );
      return;
    }

    const pedido = this.pedidoService.construirPedido(this.items, this.clienteLimpio());

    // confirmar() es asíncrono y los navegadores bloquean window.open fuera del clic:
    // la pestaña se abre YA (vacía) y después se le asigna la URL de WhatsApp.
    const ventana = this.abrirVentanaVacia();
    this.enviando = true;

    this.pedidoService.confirmar(pedido).subscribe((confirmado) => {
      const resumen = this.pedidoService.armarResumen(pedido, confirmado);
      this.pedidoService.guardarUltimoPedido(resumen);
      this.pedidoService.recordarCliente(pedido.cliente);

      const abierta = !!ventana && !ventana.closed;
      if (abierta) {
        ventana.location.href = resumen.urlWhatsApp;
      }

      // Se vacía la bolsa después de navegar para que no se vea el estado "vacío" un instante.
      // Si el navegador bloqueó la pestaña nueva, WhatsApp se abre en esta misma pestaña
      // (al volver atrás, el cliente encuentra /pedido-enviado con su resumen).
      const terminar = () => {
        this.cartService.vaciar();
        if (!abierta) {
          window.location.assign(resumen.urlWhatsApp);
        }
      };
      this.router.navigate(['/pedido-enviado']).then(terminar, terminar);
    });
  }

  private abrirVentanaVacia(): Window | null {
    let ventana: Window | null = null;
    try {
      ventana = window.open('', '_blank');
    } catch {
      return null;
    }
    if (ventana) {
      try {
        ventana.opener = null; // la página de WhatsApp no podrá tocar esta pestaña
        ventana.document.title = 'Abriendo WhatsApp…';
        ventana.document.body.innerHTML =
          '<p style="font-family:system-ui,sans-serif;padding:32px;color:#18251f">Abriendo WhatsApp…</p>';
      } catch {
        // solo es cosmético
      }
    }
    return ventana;
  }

  private clienteLimpio(): DatosCliente {
    const c = this.cliente;
    return {
      nombre: c.nombre.trim(),
      entrega: c.entrega,
      ciudad: c.ciudad.trim(),
      direccion: c.direccion.trim(),
      formaPago: c.formaPago,
      notas: c.notas.trim(),
    };
  }

  /** Deja solo las formas de pago de la entrega elegida y corrige la selección si ya no aplica. */
  private actualizarFormasPago(): void {
    this.formasPago = TIENDA_CONFIG.formasPago.filter((f) => f.entregas.includes(this.cliente.entrega));
    if (!this.formasPago.some((f) => f.codigo === this.cliente.formaPago)) {
      this.cliente.formaPago = this.formasPago[0]?.codigo ?? '';
    }
  }

  private anunciar(texto: string): void {
    // Vaciar y volver a poner hace que se repita el anuncio aunque el texto sea igual
    this.anuncio = '';
    setTimeout(() => (this.anuncio = texto));
  }
}
