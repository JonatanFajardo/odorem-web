import { InjectionToken, inject } from '@angular/core';
import { TIENDA_CONFIG } from 'src/app/config/tienda.config';
import { PedidoRepositorio } from './pedido.models';
import { PedidoRepositorioApi } from './pedido-repositorio-api';
import { PedidoRepositorioLocal } from './pedido-repositorio-local';

/**
 * Repositorio de pedidos que usa PedidoService.
 * Se elige con TIENDA_CONFIG.pedidos.guardarEnApi (hoy false → PedidoRepositorioLocal).
 * Para probar otro (ej. en tests): { provide: PEDIDO_REPOSITORIO, useClass: MiRepositorio }.
 */
export const PEDIDO_REPOSITORIO = new InjectionToken<PedidoRepositorio>('PEDIDO_REPOSITORIO', {
  providedIn: 'root',
  factory: () => (TIENDA_CONFIG.pedidos.guardarEnApi ? inject(PedidoRepositorioApi) : inject(PedidoRepositorioLocal)),
});
