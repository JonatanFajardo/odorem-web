import { Component, OnDestroy, OnInit } from '@angular/core';
import { etiquetaVariante } from 'src/app/models/item-carrito';
import { PedidoService } from 'src/app/services/pedido/pedido.service';
import {
  ResumenPedidoEnviado,
  etiquetaEntrega,
  etiquetaEnvio,
  etiquetaFormaPago,
} from 'src/app/services/pedido/pedido.models';

/** Confirmación después de mandar el pedido por WhatsApp (lee el resumen de sessionStorage). */
@Component({
  selector: 'app-pedido-enviado',
  templateUrl: './pedido-enviado.component.html',
  styleUrls: ['./pedido-enviado.component.scss'],
})
export class PedidoEnviadoComponent implements OnInit, OnDestroy {
  resumen: ResumenPedidoEnviado | null = null;

  copiado = false;
  errorCopia = false;
  private timer?: ReturnType<typeof setTimeout>;

  readonly etiquetaVariante = etiquetaVariante;
  readonly etiquetaEntrega = etiquetaEntrega;
  readonly etiquetaEnvio = etiquetaEnvio;
  readonly etiquetaFormaPago = etiquetaFormaPago;

  constructor(private pedidoService: PedidoService) {}

  ngOnInit(): void {
    this.resumen = this.pedidoService.obtenerUltimoPedido();
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }

  get primerNombre(): string {
    return this.resumen?.pedido.cliente.nombre.trim().split(/\s+/)[0] ?? '';
  }

  async copiar(): Promise<void> {
    if (!this.resumen) {
      return;
    }
    const ok = await copiarTexto(this.resumen.mensaje);
    this.copiado = ok;
    this.errorCopia = !ok;
    clearTimeout(this.timer);
    if (ok) {
      this.timer = setTimeout(() => (this.copiado = false), 2500);
    }
  }
}

/** Portapapeles moderno y, si no está disponible (http, navegador viejo), el método clásico. */
async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // se intenta el método clásico
  }
  try {
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
