import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { Pedido, PedidoConfirmado, PedidoRepositorio } from './pedido.models';

/**
 * Repositorio por defecto (pedidos.guardarEnApi = false): no guarda nada.
 * El pedido viaja solo en el mensaje de WhatsApp, sin código.
 */
@Injectable({ providedIn: 'root' })
export class PedidoRepositorioLocal implements PedidoRepositorio {
  guardar(_pedido: Pedido): Observable<PedidoConfirmado> {
    return of({ codigo: null });
  }
}
