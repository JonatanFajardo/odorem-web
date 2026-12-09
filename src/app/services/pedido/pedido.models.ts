import { Observable } from 'rxjs';
import { CodigoEntrega, TIENDA_CONFIG } from 'src/app/config/tienda.config';
import { ItemCarrito } from 'src/app/models/item-carrito';

/** Datos que el cliente llena en el checkout de la bolsa. */
export interface DatosCliente {
  nombre: string;
  entrega: CodigoEntrega;
  /** Solo con envío a domicilio */
  ciudad: string;
  /** Solo con envío a domicilio */
  direccion: string;
  /** Código de TIENDA_CONFIG.formasPago */
  formaPago: string;
  notas: string;
}

/** gratis: supera TIENDA_CONFIG.envio.gratisDesde · por-confirmar: se acuerda por WhatsApp · no-aplica: retiro en tienda */
export type EstadoEnvio = 'gratis' | 'por-confirmar' | 'no-aplica';

export interface Pedido {
  cliente: DatosCliente;
  items: ItemCarrito[];
  subtotal: number;
  envio: EstadoEnvio;
  /** Hoy es igual al subtotal: el costo de envío, si lo hay, se confirma por WhatsApp. */
  total: number;
  /** ISO 8601 */
  fecha: string;
}

export interface PedidoConfirmado {
  /** Código del pedido guardado en la API; null mientras los pedidos no se guardan (pedidos.guardarEnApi = false). */
  codigo: string | null;
}

/** Dónde se guarda un pedido antes de mandarlo por WhatsApp (ver PEDIDO_REPOSITORIO). */
export interface PedidoRepositorio {
  guardar(pedido: Pedido): Observable<PedidoConfirmado>;
}

/** Cuerpo de POST {apiOdorem}Pedidos. La API debe responder { codigo: string }. */
export interface PedidoDto {
  cliente: {
    nombre: string;
    ciudad: string | null;
    direccion: string | null;
  };
  /** 'domicilio' | 'tienda' */
  entrega: CodigoEntrega;
  /** Código de la forma de pago: 'transferencia' | 'contra-entrega' | 'efectivo' */
  pago: string;
  notas: string | null;
  items: {
    idProducto: number;
    /** 'frasco' | 'decant-10' | 'decant-5' */
    variante: string;
    ml: number | null;
    cantidad: number;
    precioUnitario: number;
  }[];
  subtotal: number;
  total: number;
}

/** Lo que se guarda en sessionStorage para la página /pedido-enviado. */
export interface ResumenPedidoEnviado {
  pedido: Pedido;
  codigo: string | null;
  /** Texto exacto que se mandó por WhatsApp (también sirve para "Copiar pedido"). */
  mensaje: string;
  urlWhatsApp: string;
}

export function etiquetaEntrega(codigo: string): string {
  return TIENDA_CONFIG.entregas.find((e) => e.codigo === codigo)?.etiqueta ?? codigo;
}

export function etiquetaFormaPago(codigo: string): string {
  return TIENDA_CONFIG.formasPago.find((f) => f.codigo === codigo)?.etiqueta ?? codigo;
}

export function calcularEnvio(subtotal: number, entrega: CodigoEntrega): EstadoEnvio {
  if (entrega === 'tienda') {
    return 'no-aplica';
  }
  return subtotal >= TIENDA_CONFIG.envio.gratisDesde ? 'gratis' : 'por-confirmar';
}

export function etiquetaEnvio(envio: EstadoEnvio): string {
  switch (envio) {
    case 'gratis':
      return 'Gratis';
    case 'no-aplica':
      return 'Sin costo (retiro en tienda)';
    default:
      return 'Se confirma por WhatsApp';
  }
}
