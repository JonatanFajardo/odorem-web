import { SigninComponent } from './auth/signin/signin.component';
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { ProductosComponent } from './pages/productos/productos.component';
import { ShoppingCartComponent } from './pages/shopping-cart/shopping-cart.component';
import { PedidoEnviadoComponent } from './pages/pedido-enviado/pedido-enviado.component';
import { ProductosDetalleComponent } from './pages/productos/productos-detalle/productos-detalle.component';
import { FaqComponent } from './pages/faq/faq.component';
import { NoticiasComponent } from './pages/noticias/noticias.component';
import { FavoritosComponent } from './pages/favoritos/favoritos.component';
import { CompararComponent } from './pages/comparar/comparar.component';
import { TestOlfativoComponent } from './pages/test-olfativo/test-olfativo.component';

const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'login', component: SigninComponent },
  { path: 'productos', component: ProductosComponent },
  { path: 'cart', component: ShoppingCartComponent },
  { path: 'pedido-enviado', component: PedidoEnviadoComponent },
  { path: 'productos-detalle/:id', component: ProductosDetalleComponent },
  { path: "faq", component: FaqComponent },
  { path: "noticias", component: NoticiasComponent },
  { path: 'favoritos', component: FavoritosComponent },
  { path: 'comparar', component: CompararComponent },
  { path: 'test-olfativo', component: TestOlfativoComponent },

];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      // Permite enlaces como routerLink="/" fragment="historia" (secciones de la home)
      anchorScrolling: 'enabled',
      // Al cambiar de página se empieza arriba; al volver atrás se recupera la posición
      scrollPositionRestoration: 'enabled',
      // Repetir un clic al mismo ancla vuelve a hacer scroll
      onSameUrlNavigation: 'reload',
    }),
  ],
  exports: [RouterModule],
})
export class AppRoutingModule {}
