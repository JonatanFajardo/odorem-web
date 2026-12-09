// Texto del pedido para WhatsApp. Funciones puras: mismo pedido → mismo texto.
import { etiquetaVariante } from 'src/app/models/item-carrito';
import { Pedido, etiquetaEntrega, etiquetaEnvio, etiquetaFormaPago } from './pedido.models';

const FORMATO_LEMPIRAS = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 1200 → "L 1,200.00" */
export function formatearLempiras(monto: number): string {
  return `L ${FORMATO_LEMPIRAS.format(monto)}`;
}

export interface OpcionesMensaje {
  /** Código del pedido guardado en la API (si lo hay). */
  codigo?: string | null;
  /** Link al portal donde el cliente consulta su pedido (solo se usa si hay código). */
  urlPortal?: string | null;
}

/**
 * Arma el mensaje, por ejemplo:
 *   ¡Hola, Odórem! Quiero hacer este pedido:
 *   • 2 x Sauvage (Decant 10 ml) — L 1,200.00
 *   Total: L 1,200.00
 *   Nombre: Ana · Entrega: … · Pago: …
 */
export function armarMensajeWhatsApp(pedido: Pedido, opciones: OpcionesMensaje = {}): string {
  const { cliente } = pedido;
  const codigo = opciones.codigo?.trim();
  const lineas: string[] = ['¡Hola, Odórem! Quiero hacer este pedido:'];

  if (codigo) {
    lineas.push(`Pedido #${codigo}`);
  }

  lineas.push('');
  for (const item of pedido.items) {
    lineas.push(
      `• ${item.cantidad} x ${item.nombre} (${etiquetaVariante(item.variante)}) — ${formatearLempiras(item.precioUnitario * item.cantidad)}`,
    );
  }

  lineas.push('');
  if (pedido.envio !== 'no-aplica') {
    lineas.push(`Subtotal: ${formatearLempiras(pedido.subtotal)}`);
    lineas.push(`Envío: ${etiquetaEnvio(pedido.envio)}`);
  }
  lineas.push(`Total: ${formatearLempiras(pedido.total)}${pedido.envio === 'por-confirmar' ? ' + envío' : ''}`);

  lineas.push('');
  lineas.push(`Nombre: ${cliente.nombre.trim()}`);
  if (cliente.entrega === 'domicilio') {
    const destino = [cliente.ciudad, cliente.direccion].map((t) => t.trim()).filter(Boolean).join(', ');
    lineas.push(`Entrega: ${etiquetaEntrega(cliente.entrega)}${destino ? ` — ${destino}` : ''}`);
  } else {
    lineas.push(`Entrega: ${etiquetaEntrega(cliente.entrega)}`);
  }
  lineas.push(`Pago: ${etiquetaFormaPago(cliente.formaPago)}`);
  if (cliente.notas.trim()) {
    lineas.push(`Notas: ${cliente.notas.trim()}`);
  }

  const portal = codigo ? urlPortalPedido(opciones.urlPortal, codigo) : null;
  if (portal) {
    lineas.push('');
    lineas.push(`Sigue tu pedido: ${portal}`);
  }

  return lineas.join('\n');
}

/** Link de wa.me con el texto ya codificado. `numero` va sin "+" ni espacios (ej. '50499998888'). */
export function urlWhatsApp(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

/** Reemplaza `{codigo}` en la plantilla del portal (o lo agrega al final). Sin plantilla → null. */
export function urlPortalPedido(plantilla: string | null | undefined, codigo: string): string | null {
  const base = (plantilla ?? '').trim();
  if (!base) {
    return null;
  }
  const valor = encodeURIComponent(codigo);
  return base.includes('{codigo}') ? base.replace('{codigo}', valor) : `${base.replace(/\/+$/, '')}/${valor}`;
}
