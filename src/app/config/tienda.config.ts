// Configuración de la tienda: WhatsApp, envío, decants, formas de pago y pedidos.
// Todo lo que el dueño del negocio puede querer cambiar sin tocar la lógica está aquí.

export type CodigoEntrega = 'domicilio' | 'tienda';

export interface OpcionVarianteConfig {
  /** Código interno; forma parte de la clave del ítem en el carrito (`idProducto:codigo`). */
  codigo: string;
  etiqueta: string;
  /** Mililitros del decant. El frasco completo no lo lleva (usa los ml del producto). */
  ml?: number;
}

export interface FormaPagoConfig {
  codigo: string;
  etiqueta: string;
  /** Tipos de entrega en los que se ofrece esta forma de pago. */
  entregas: CodigoEntrega[];
}

export const TIENDA_CONFIG = {
  whatsapp: {
    // TODO: poner el número real de WhatsApp de Odórem antes de publicar.
    // Formato wa.me: código de país + número, SIN "+", espacios ni guiones. Ej. Honduras: '50499998888'.
    numero: '50400000000',
  },

  envio: {
    /** Desde este subtotal (HNL) el envío es gratis. Coincide con la barra "Envío gratis en compras superiores a HNL 2,000". */
    gratisDesde: 2000,
  },

  // ==========================================================================================
  // ⚠️  VALORES PROVISIONALES — EL DUEÑO DEBE AJUSTARLOS  ⚠️
  // El precio de un decant se calcula así:
  //   (precio del frasco / ml del frasco) × ml del decant × recargo
  //   redondeado HACIA ARRIBA a múltiplos de `redondeo` y nunca menos que `precioMinimo`.
  // `recargo` (1.35 = +35 %) cubre el atomizador, el trasvase y el margen.
  // `recargo` y `precioMinimo` son una primera propuesta, NO precios definitivos.
  // ==========================================================================================
  decants: {
    recargo: 1.35, // PROVISIONAL
    precioMinimo: 120, // PROVISIONAL (HNL)
    redondeo: 10, // HNL
    /** Solo perfumes: 1 EDT, 2 EDP, 3 Parfum, 5 Eau de Cologne, 6 Cologne. Nunca desodorante, body mist ni body lotion. */
    tiposFragancia: [1, 2, 3, 5, 6],
  },

  /** Tamaños que se ofrecen. Los decants solo aparecen si el producto trae `mililitros` y es perfume. */
  variantes: [
    { codigo: 'frasco', etiqueta: 'Frasco completo' },
    { codigo: 'decant-10', etiqueta: 'Decant 10 ml', ml: 10 },
    { codigo: 'decant-5', etiqueta: 'Decant 5 ml', ml: 5 },
  ] as OpcionVarianteConfig[],

  entregas: [
    { codigo: 'domicilio', etiqueta: 'Envío a domicilio' },
    { codigo: 'tienda', etiqueta: 'Retiro en tienda' },
  ] as { codigo: CodigoEntrega; etiqueta: string }[],

  formasPago: [
    { codigo: 'transferencia', etiqueta: 'Transferencia bancaria', entregas: ['domicilio', 'tienda'] },
    { codigo: 'contra-entrega', etiqueta: 'Pago contra entrega', entregas: ['domicilio'] },
    { codigo: 'efectivo', etiqueta: 'Efectivo al retirar', entregas: ['tienda'] },
  ] as FormaPagoConfig[],

  pedidos: {
    /**
     * false (hoy): el pedido solo se manda por WhatsApp, sin código.
     * true: antes de abrir WhatsApp se guarda en la API (POST Pedidos) y el mensaje lleva "Pedido #CODIGO".
     * Pasos para activarlo: ver el comentario al inicio de src/app/services/pedido/pedido.service.ts.
     */
    guardarEnApi: false,
    /** Página donde el cliente consulta su pedido; `{codigo}` se reemplaza. Ej. 'https://odorem.hn/pedidos/{codigo}'. Vacío = sin link. */
    urlPortal: '',
  },
};
