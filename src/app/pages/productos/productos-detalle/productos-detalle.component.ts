import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { Productos } from 'src/app/models/Productos';
import { ProductoDetalleDto } from 'src/app/models/producto-detalle';
import { ProductosService } from 'src/app/services/productos/productos.service';
import { RecientesService } from 'src/app/services/recientes.service';

type EstadoDetalle = 'cargando' | 'listo' | 'error' | 'no-encontrado';

/** Cuántas fragancias mostrar en "También te puede gustar". */
const CANTIDAD_SIMILARES = 4;

@Component({
  selector: 'app-productos-detalle',
  templateUrl: './productos-detalle.component.html',
  styleUrls: ['./productos-detalle.component.scss']
})
export class ProductosDetalleComponent implements OnInit, OnDestroy {
  estado: EstadoDetalle = 'cargando';
  producto: ProductoDetalleDto | null = null;

  similares: Productos[] = [];
  cargandoSimilares = false;

  /** Párrafos de la descripción ya limpios; vacío si no hay o si es texto de relleno. */
  parrafos: string[] = [];

  private idActual = 0;
  private readonly tituloOriginal: string;
  private subRuta?: Subscription;
  private subProducto?: Subscription;
  private subSimilares?: Subscription;

  constructor(
    private route: ActivatedRoute,
    private productosService: ProductosService,
    private title: Title,
    private recientesService: RecientesService,
  ) {
    this.tituloOriginal = this.title.getTitle();
  }

  ngOnInit(): void {
    // La misma instancia se reutiliza al ir de un perfume a otro (similares), por eso se escucha la ruta
    this.subRuta = this.route.paramMap.subscribe((params) => {
      this.cargarProducto(Number(params.get('id')));
    });
  }

  ngOnDestroy(): void {
    this.subRuta?.unsubscribe();
    this.subProducto?.unsubscribe();
    this.subSimilares?.unsubscribe();
    this.title.setTitle(this.tituloOriginal);
  }

  cargarProducto(id: number) {
    this.subProducto?.unsubscribe();
    this.subSimilares?.unsubscribe();
    this.idActual = id;
    this.producto = null;
    this.parrafos = [];
    this.similares = [];
    this.cargandoSimilares = false;

    if (!Number.isInteger(id) || id <= 0) {
      this.marcarNoEncontrado();
      return;
    }

    this.estado = 'cargando';
    this.subProducto = this.productosService.buscarProductos(id).subscribe({
      next: (datos) => {
        // Si el producto no existe la API responde 204 sin cuerpo (datos = null)
        if (!datos || !datos.nombre) {
          this.marcarNoEncontrado();
          return;
        }
        const producto = new ProductoDetalleDto(datos);
        this.producto = producto;
        this.parrafos = this.prepararDescripcion(producto.description);
        this.estado = 'listo';
        this.title.setTitle(`${producto.nombre} · Odórem`);

        this.recientesService.registrar(producto);

        this.cargarSimilares(producto);
      },
      error: (error: HttpErrorResponse) => {
        if (error?.status === 404) {
          this.marcarNoEncontrado();
        } else {
          this.estado = 'error';
        }
      },
    });
  }

  reintentar() {
    this.cargarProducto(this.idActual);
  }

  /** Género sin el "\r\n" que trae la API; si falta, se deduce del campo `sexo` (nuevo). */
  get genero(): string | null {
    const p = this.producto;
    if (!p) return null;
    if (p.nombreGenero) return p.nombreGenero;
    const sexo = (p.sexo ?? '').toUpperCase();
    return sexo === 'M' ? 'Masculino' : sexo === 'F' ? 'Femenino' : null;
  }

  /** Año de lanzamiento solo si es real (la API manda 0 cuando no se conoce). */
  get anio(): number | null {
    const anio = this.producto?.anioLanzamiento;
    return anio && anio > 1800 ? anio : null;
  }

  get mililitros(): number | null {
    const ml = Number(this.producto?.mililitros);
    return Number.isFinite(ml) && ml > 0 ? ml : null;
  }

  onImagenError(event: Event) {
    const img = event.target as HTMLImageElement;
    img.onerror = null;
    img.classList.add('sin-imagen');
  }

  trackProducto(_: number, producto: Productos): number {
    return producto.idProducto;
  }

  private cargarSimilares(producto: ProductoDetalleDto) {
    if (!producto.idTipoFragancia) return;
    this.cargandoSimilares = true;
    // Se pide uno de más porque la API puede devolver el mismo perfume que se está viendo
    this.subSimilares = this.productosService
      .ObtenerProductosSimilaresPorFragancia(producto.idTipoFragancia, CANTIDAD_SIMILARES + 1)
      .subscribe({
        next: (datos) => {
          this.similares = (datos ?? [])
            .filter((p) => p.idProducto !== producto.idProducto)
            .slice(0, CANTIDAD_SIMILARES);
          this.cargandoSimilares = false;
        },
        // Si falla, la sección simplemente no se muestra
        error: () => (this.cargandoSimilares = false),
      });
  }

  private marcarNoEncontrado() {
    this.estado = 'no-encontrado';
    this.title.setTitle('Perfume no encontrado · Odórem');
  }

  /**
   * Divide la descripción en párrafos (algunas traen "<br/>") y descarta el texto de
   * relleno "Lorem ipsum" que todavía tienen muchos productos en la base de datos.
   */
  private prepararDescripcion(texto: string | null): string[] {
    const limpio = (texto ?? '').trim();
    if (!limpio || /^lorem ipsum/i.test(limpio)) return [];
    return limpio
      .split(/<br\s*\/?>|\r?\n/i)
      .map((p) => p.replace(/<[^>]*>/g, '').trim())
      .filter((p) => p.length > 0);
  }
}
