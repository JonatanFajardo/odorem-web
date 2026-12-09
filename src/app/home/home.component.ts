import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { FAQDto } from '../models/faq-model';
import { Productos } from '../models/Productos';
import { CartService } from '../services/cart.service';
import { FaqService } from '../services/faq.service';
import { ProductosService } from '../services/productos/productos.service';

interface Resena {
  iniciales: string;
  nombre: string;
  texto: string;
  foto: 'photo-one' | 'photo-two' | 'photo-three';
}

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss']
})
export class HomeComponent implements OnInit {

  /**
   * Id en la API del perfume destacado del hero ("Santal Obscur" en el mockup).
   * Mientras sea null, los botones "Comprar" llevan a la colección completa.
   */
  readonly idProductoDestacado: number | null = null;

  /** Cuántos productos de la API se muestran en "Selección de la casa". */
  readonly cantidadColeccion = 8;

  /**
   * Productos reales de la sección "Elige tu ritual" (packs). Cambiar los ids para elegir otros.
   * - destacado: se usa en "Un frasco" (1 unidad) y "Dúo" (2 unidades).
   * - regalo: tarjeta "Para regalar".
   */
  readonly idsPacks = { destacado: 105, regalo: 109 };
  packsCargando = true;
  packDestacado: Productos | null = null;
  packRegalo: Productos | null = null;

  ProductosSimilares: Productos[] = [];
  obtenerProductosNovedades: Productos[] = [];
  cargandoProductos = true;
  errorProductos = false;
  readonly skeletons = Array.from({ length: this.cantidadColeccion });

  // TODO: contenido de ejemplo del mockup. Reemplazar por reseñas reales antes de publicar.
  readonly resenas: Resena[] = [
    { iniciales: 'MG', nombre: 'María G.', foto: 'photo-one',
      texto: '“Elegante sin ser pesado. Me preguntaron tres veces qué perfume llevaba.”' },
    { iniciales: 'CR', nombre: 'Carlos R.', foto: 'photo-two',
      texto: '“Lo usé por la mañana y todavía se sentía al volver a casa. El empaque también es precioso.”' },
    { iniciales: 'AM', nombre: 'Ana M.', foto: 'photo-three',
      texto: '“Tiene personalidad y no huele como todo lo demás. Ya pedí el segundo frasco.”' },
  ];

  /** Preguntas del mockup: se muestran si la API de FAQ no responde o viene vacía. */
  private readonly faqsRespaldo: FAQDto[] = [
    { pregunta: '¿Los perfumes son originales?',
      respuesta: 'Sí. Trabajamos únicamente con distribuidores autorizados y cada producto cuenta con garantía de autenticidad.' },
    { pregunta: '¿Cuánto dura Santal Obscur?',
      respuesta: 'Su concentración Eau de Parfum ofrece entre 8 y 10 horas de duración, según el tipo de piel y el clima.' },
    { pregunta: '¿Cuándo llegará mi pedido?',
      respuesta: 'Las entregas nacionales toman entre 24 y 48 horas hábiles después de confirmar tu compra.' },
    { pregunta: '¿Cómo solicito una devolución?',
      respuesta: 'Escríbenos durante los primeros 30 días. Te enviaremos una guía y coordinaremos la recolección sin costo.' },
  ];
  faqs: FAQDto[] = this.faqsRespaldo;

  readonly marquee = Array.from({ length: 4 });

  emailNewsletter = '';
  newsletterEnviado = false;

  /** Claves recién añadidas (id de producto o 'pack-...'), para mostrar "Añadido ✓" un momento. */
  agregados = new Set<number | string>();

  constructor(
    private productosServices: ProductosService,
    private faqService: FaqService,
    private cartService: CartService,
    private router: Router,
  ) {
    this.ObtenerProductosSimilares();
    this.ObtenerFaqs();
    this.ObtenerPacks();
  }

  ngOnInit(): void {
  }

  get productosColeccion(): Productos[] {
    return this.ProductosSimilares.slice(0, this.cantidadColeccion);
  }

  ObtenerProductosSimilares() {
    let cantidad = 15;
    this.cargandoProductos = true;
    this.errorProductos = false;
    this.productosServices.ObtenerProductosSimilares(cantidad).subscribe({
      next: (datos) => {
        this.ProductosSimilares = datos ?? [];
        this.cargandoProductos = false;
      },
      error: () => {
        this.cargandoProductos = false;
        this.errorProductos = true;
      },
    });
  }

  ObtenerProductosNovedades(){
    let cantidad = 15;
    this.productosServices.ObtenerProductosNovedades(cantidad).subscribe((datos) => {
      this.obtenerProductosNovedades = datos;
    });
  }

  ObtenerFaqs() {
    this.faqService.ObtenerFaq().subscribe({
      next: (datos) => {
        if (datos?.length) {
          this.faqs = datos.slice(0, 4);
        }
      },
      error: () => {
        // Se mantienen las preguntas de respaldo
      },
    });
  }

  ObtenerPacks() {
    this.packsCargando = true;
    forkJoin({
      destacado: this.productoParaPack(this.idsPacks.destacado),
      regalo: this.productoParaPack(this.idsPacks.regalo),
    }).subscribe(({ destacado, regalo }) => {
      this.packDestacado = destacado;
      this.packRegalo = regalo;
      this.packsCargando = false;
    });
  }

  /** Trae un producto por id y lo deja con la forma que usa el carrito. null si no existe o falla. */
  private productoParaPack(id: number): Observable<Productos | null> {
    return this.productosServices.buscarProductos(id).pipe(
      map((d: any) => {
        if (!d?.nombre || !(Number(d.precio) > 0)) {
          return null;
        }
        const producto: Productos = {
          idProducto: d.idProducto ?? id,
          nombre: d.nombre,
          description: '',
          precio: Number(d.precio),
          linkDocumento: d.linkDocumento ?? '',
          documento: null,
          medida: null,
          marc_Id: d.idMarca ?? 0,
          marca: d.marca ?? null,
          categoria: d.categoria ?? '',
          cantidad: 0,
        };
        return producto;
      }),
      catchError(() => of(null)),
    );
  }

  agregarPack(producto: Productos, cantidad: number, clave: string) {
    this.cartService.addToCart({ ...producto, cantidad });
    this.agregados.add(clave);
    setTimeout(() => this.agregados.delete(clave), 1800);
  }

  comprarDestacado() {
    if (this.idProductoDestacado != null) {
      this.router.navigate(['/productos-detalle', this.idProductoDestacado]);
    } else {
      this.router.navigate(['/productos']);
    }
  }

  agregarAlCarrito(producto: Productos) {
    // Se envía una copia con cantidad 1 para que el carrito sume de a una unidad
    this.cartService.addToCart({ ...producto, cantidad: 1 });
    this.agregados.add(producto.idProducto);
    setTimeout(() => this.agregados.delete(producto.idProducto), 1800);
  }

  onImagenError(event: Event) {
    const img = event.target as HTMLImageElement;
    img.onerror = null;
    img.classList.add('sin-imagen');
  }

  suscribirNewsletter(form: { valid: boolean | null }) {
    if (!form.valid) {
      return;
    }
    // TODO: conectar con el servicio de newsletter cuando exista. Por ahora no se envía ni se guarda.
    this.newsletterEnviado = true;
  }
}
