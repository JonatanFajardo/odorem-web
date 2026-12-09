import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { NavigationEnd, Router, Scroll } from '@angular/router';
import { filter } from 'rxjs';
import { CartService } from './services/cart.service';
import { FavoritosService } from './services/favoritos.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  title = 'odorem-web';

  menuAbierto = false;
  busquedaAbierta = false;
  terminoBusqueda = '';
  cantidadCarrito = 0;
  cantidadFavoritos = 0;
  readonly anio = new Date().getFullYear();

  @ViewChild('menuButton') menuButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  constructor(private cartService: CartService, private favoritosService: FavoritosService, private router: Router) {
    // AppComponent vive toda la sesión, no hace falta desuscribirse
    this.cartService.cantidad$.subscribe((n) => (this.cantidadCarrito = n));
    this.favoritosService.cantidad$.subscribe((n) => (this.cantidadFavoritos = n));

    // Al navegar se cierran el menú móvil y el buscador
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => {
        this.menuAbierto = false;
        this.busquedaAbierta = false;
      });

    // El router hace scroll al ancla (#historia, #notas...) antes de que se dibujen los
    // *ngFor/*ngIf de la página nueva, así que mide mal. Se corrige tras el render.
    this.router.events
      .pipe(filter((e): e is Scroll => e instanceof Scroll && !!e.anchor))
      .subscribe((e) => {
        setTimeout(() => {
          document.getElementById(e.anchor as string)?.scrollIntoView({ block: 'start' });
        }, 50);
      });
  }

  toggleMenu() {
    this.menuAbierto = !this.menuAbierto;
  }

  toggleBusqueda() {
    this.busquedaAbierta = !this.busquedaAbierta;
    if (this.busquedaAbierta) {
      setTimeout(() => this.searchInput?.nativeElement.focus());
    } else {
      this.terminoBusqueda = '';
    }
  }

  buscar() {
    const q = this.terminoBusqueda.trim();
    this.router.navigate(['/productos'], { queryParams: q ? { q } : {} });
    this.terminoBusqueda = '';
  }

  @HostListener('document:keydown.escape')
  cerrarConEscape() {
    if (this.menuAbierto) {
      this.menuAbierto = false;
      this.menuButton?.nativeElement.focus();
    }
    if (this.busquedaAbierta) {
      this.busquedaAbierta = false;
      this.terminoBusqueda = '';
    }
  }
}
