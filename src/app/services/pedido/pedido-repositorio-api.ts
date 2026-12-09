import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';
import { Pedido, PedidoConfirmado, PedidoDto, PedidoRepositorio } from './pedido.models';

/**
 * Guarda el pedido en la API: POST {apiOdorem}Pedidos con un PedidoDto.
 * Respuesta esperada: { codigo: "OD-000123" }.
 *
 * TODAVÍA NO SE USA: solo se inyecta si TIENDA_CONFIG.pedidos.guardarEnApi = true
 * (ver los pasos al inicio de pedido.service.ts).
 */
@Injectable({ providedIn: 'root' })
export class PedidoRepositorioApi implements PedidoRepositorio {
  private readonly url = `${environment.apiOdorem}Pedidos`;

  constructor(private http: HttpClient) {}

  guardar(pedido: Pedido): Observable<PedidoConfirmado> {
    return this.http
      .post<{ codigo?: string | number | null } | null>(this.url, aPedidoDto(pedido))
      .pipe(map((respuesta) => ({ codigo: respuesta?.codigo != null ? String(respuesta.codigo) : null })));
  }
}

export function aPedidoDto(pedido: Pedido): PedidoDto {
  const { cliente } = pedido;
  const conEnvio = cliente.entrega === 'domicilio';
  return {
    cliente: {
      nombre: cliente.nombre.trim(),
      ciudad: conEnvio ? cliente.ciudad.trim() : null,
      direccion: conEnvio ? cliente.direccion.trim() : null,
    },
    entrega: cliente.entrega,
    pago: cliente.formaPago,
    notas: cliente.notas.trim() || null,
    items: pedido.items.map((item) => ({
      idProducto: item.idProducto,
      variante: item.variante.codigo,
      ml: item.variante.ml ?? null,
      cantidad: item.cantidad,
      precioUnitario: item.precioUnitario,
    })),
    subtotal: pedido.subtotal,
    total: pedido.total,
  };
}
