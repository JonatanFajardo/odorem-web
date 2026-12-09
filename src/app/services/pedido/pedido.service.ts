/*
 * =============================================================================================
 * PEDIDOS — hoy NO se guardan en ninguna parte: el pedido viaja solo en el mensaje de WhatsApp.
 *
 * Para activar el guardado en la API (pedido con código "Pedido #OD-000123" y link al portal):
 *   1. En Odorem.Api crear las tablas (ej. Pedidos y PedidoDetalle) y el endpoint
 *      POST api/Pedidos que reciba un PedidoDto (ver pedido.models.ts) y responda { "codigo": "..." }.
 *      Revisar que CORS permita el dominio del sitio.
 *   2. En src/app/config/tienda.config.ts poner  pedidos.guardarEnApi = true.
 *      PEDIDO_REPOSITORIO pasa a usar PedidoRepositorioApi (no hay que tocar nada más).
 *   3. En la misma config poner pedidos.urlPortal con la página de consulta del pedido,
 *      ej. 'https://odorem.hn/pedidos/{codigo}'. Si queda vacío, el mensaje no lleva link.
 *
 * Si la API falla o tarda, confirmar() devuelve { codigo: null } y el pedido sale igual por WhatsApp.
 * =============================================================================================
 */
import { Inject, Injectable } from '@angular/core';
import { Observable, catchError, of, timeout } from 'rxjs';
import { CodigoEntrega, TIENDA_CONFIG } from 'src/app/config/tienda.config';
import { ItemCarrito } from 'src/app/models/item-carrito';
import { armarMensajeWhatsApp, urlWhatsApp } from './mensaje-whatsapp';
import { PEDIDO_REPOSITORIO } from './pedido-repositorio';
import {
  DatosCliente,
  Pedido,
  PedidoConfirmado,
  PedidoRepositorio,
  ResumenPedidoEnviado,
  calcularEnvio,
} from './pedido.models';

/** localStorage: datos del cliente para no pedirlos de nuevo la próxima vez. */
const CLAVE_CLIENTE = 'odoremCliente';
/** sessionStorage: último pedido enviado (lo lee /pedido-enviado). */
const CLAVE_ULTIMO_PEDIDO = 'odoremUltimoPedido';

const ESPERA_MAXIMA_API_MS = 8000;

@Injectable({ providedIn: 'root' })
export class PedidoService {
  constructor(@Inject(PEDIDO_REPOSITORIO) private repositorio: PedidoRepositorio) {}

  /** Guarda el pedido (si está activado) y devuelve su código. Nunca falla: ante error, { codigo: null }. */
  confirmar(pedido: Pedido): Observable<PedidoConfirmado> {
    return this.repositorio.guardar(pedido).pipe(
      timeout(ESPERA_MAXIMA_API_MS),
      catchError(() => of<PedidoConfirmado>({ codigo: null })),
    );
  }

  construirPedido(items: ItemCarrito[], cliente: DatosCliente): Pedido {
    const subtotal = Math.round(items.reduce((s, i) => s + i.precioUnitario * i.cantidad, 0) * 100) / 100;
    return {
      cliente: { ...cliente },
      items: items.map((i) => ({ ...i, variante: { ...i.variante } })),
      subtotal,
      envio: calcularEnvio(subtotal, cliente.entrega),
      total: subtotal,
      fecha: new Date().toISOString(),
    };
  }

  /** Texto y link de WhatsApp del pedido ya confirmado. */
  armarResumen(pedido: Pedido, confirmado: PedidoConfirmado): ResumenPedidoEnviado {
    const mensaje = armarMensajeWhatsApp(pedido, {
      codigo: confirmado.codigo,
      urlPortal: TIENDA_CONFIG.pedidos.urlPortal,
    });
    return {
      pedido,
      codigo: confirmado.codigo,
      mensaje,
      urlWhatsApp: urlWhatsApp(TIENDA_CONFIG.whatsapp.numero, mensaje),
    };
  }

  // --------------------------- Último pedido enviado ---------------------------

  guardarUltimoPedido(resumen: ResumenPedidoEnviado): void {
    try {
      sessionStorage.setItem(CLAVE_ULTIMO_PEDIDO, JSON.stringify(resumen));
    } catch {
      // sin sessionStorage la página de confirmación mostrará su estado vacío
    }
  }

  obtenerUltimoPedido(): ResumenPedidoEnviado | null {
    try {
      const dato = JSON.parse(sessionStorage.getItem(CLAVE_ULTIMO_PEDIDO) ?? 'null');
      return dato && Array.isArray(dato.pedido?.items) && typeof dato.urlWhatsApp === 'string' ? dato : null;
    } catch {
      return null;
    }
  }

  // ----------------------------- Datos del cliente -----------------------------

  /** Recuerda nombre, entrega, dirección y forma de pago (las notas no: son de cada pedido). */
  recordarCliente(cliente: DatosCliente): void {
    const { notas, ...recordar } = cliente;
    try {
      localStorage.setItem(CLAVE_CLIENTE, JSON.stringify(recordar));
    } catch {
      // no pasa nada si no se puede recordar
    }
  }

  clienteRecordado(): Partial<DatosCliente> {
    try {
      const dato = JSON.parse(localStorage.getItem(CLAVE_CLIENTE) ?? 'null');
      if (!dato || typeof dato !== 'object') {
        return {};
      }
      const texto = (v: unknown) => (typeof v === 'string' ? v : '');
      const entregas: string[] = TIENDA_CONFIG.entregas.map((e) => e.codigo);
      return {
        nombre: texto(dato.nombre),
        ciudad: texto(dato.ciudad),
        direccion: texto(dato.direccion),
        formaPago: texto(dato.formaPago),
        ...(entregas.includes(dato.entrega) ? { entrega: dato.entrega as CodigoEntrega } : {}),
      };
    } catch {
      return {};
    }
  }
}
