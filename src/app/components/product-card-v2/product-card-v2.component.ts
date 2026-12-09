import { Component, Input } from '@angular/core';
import { Productos } from 'src/app/models/Productos';
import { CartService } from 'src/app/services/cart.service';

@Component({
  selector: 'app-product-card-v2',
  templateUrl: './product-card-v2.component.html',
  styleUrls: ['./product-card-v2.component.scss'],
})
export class ProductCardV2Component {
  constructor(private cartService: CartService) {}

  @Input() producto: Productos = new Productos();

  /** Muestra "Añadido ✓" un momento después de añadir a la bolsa. */
  agregado = false;
  private timer?: ReturnType<typeof setTimeout>;

  addToCart(producto: Productos) {
    // Copia con cantidad 1: así el carrito suma de a una unidad y no se modifica el producto original
    this.cartService.addToCart({ ...producto, cantidad: 1 });
    this.agregado = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.agregado = false), 1800);
  }

  onImagenError(event: Event) {
    const img = event.target as HTMLImageElement;
    img.onerror = null;
    img.classList.add('sin-imagen');
  }
}
