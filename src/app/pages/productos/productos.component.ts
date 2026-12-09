import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';
import { IProductos, Productos } from 'src/app/models/Productos';
import { CartService } from 'src/app/services/cart.service';
import { MarcaService } from 'src/app/services/marca.service';
import { ProductosService } from 'src/app/services/productos/productos.service';

type Orden = 'relevancia' | 'precio-asc' | 'precio-desc' | 'nombre' | 'rating' | 'recientes';
const ORDENES: Orden[] = ['relevancia', 'precio-asc', 'precio-desc', 'nombre', 'rating', 'recientes'];

/** La clase Productos no declara los campos opcionales de perfumería; la interfaz sí. */
type Producto = Productos & IProductos;

/** Nombre de cada filtro en la URL: /productos?familia=Oriental&genero=F&concentracion=Eau%20de%20Parfum&tamano=91-125 */
type ParamFiltro = 'familia' | 'genero' | 'concentracion' | 'tamano';

interface MarcaFiltro {
  idMarca: number;
  nombre: string;
  cantidad: number;
  checked: boolean;
}

interface OpcionFiltro {
  /** Valor normalizado (sin tildes, en minúsculas) con el que se compara */
  clave: string;
  /** Lo que se escribe en la URL */
  valor: string;
  etiqueta: string;
  cantidad: number;
}

interface GrupoFiltro {
  param: ParamFiltro;
  titulo: string;
  /** Solo las opciones con productos (conteo > 0); vacío = el grupo se oculta */
  opciones: OpcionFiltro[];
  /** Claves marcadas → valor para la URL */
  seleccion: Map<string, string>;
  /** Opciones visibles antes de "Ver todas" (0 = todas) */
  limite: number;
  verTodas: boolean;
}

const GENEROS: Omit<OpcionFiltro, 'cantidad'>[] = [
  { clave: 'f', valor: 'F', etiqueta: 'Femenino' },
  { clave: 'm', valor: 'M', etiqueta: 'Masculino' },
];

/** Rangos de tamaño del frasco (ml); `hasta` es inclusivo. */
const TAMANOS: (Omit<OpcionFiltro, 'cantidad'> & { hasta: number })[] = [
  { clave: 'hasta-50', valor: 'hasta-50', etiqueta: 'Hasta 50 ml', hasta: 50 },
  { clave: '51-90', valor: '51-90', etiqueta: '51–90 ml', hasta: 90 },
  { clave: '91-125', valor: '91-125', etiqueta: '91–125 ml', hasta: 125 },
  { clave: 'mas-125', valor: 'mas-125', etiqueta: 'Más de 125 ml', hasta: Infinity },
];

/** Parámetros de la URL que maneja el catálogo (q y orden incluidos). */
const PARAMS_URL = ['q', 'familia', 'genero', 'concentracion', 'tamano', 'orden'];

@Component({
  selector: 'app-productos',
  templateUrl: './productos.component.html',
  styleUrls: ['./productos.component.scss'],
})
export class ProductosComponent implements OnInit, OnDestroy {
  readonly porPagina = 12;

  // Vacío = sin límite
  precioMinimo: number | null = null;
  precioMaximo: number | null = null;

  productos: Producto[] = [];
  productosFiltrados: Producto[] = [];
  page = 1;
  // Arreglo vacío hasta que llegan de la API (con undefined, `marcas.length` rompía la plantilla)
  marcas: MarcaFiltro[] = [];
  terminoMarca = '';
  terminoBusqueda: string = '';
  orden: Orden = 'relevancia';
  vistaActual: 'grid' | 'list' = 'grid';
  cargando = true;
  errorCarga = false;
  /** En móvil los filtros se muestran/ocultan con un botón. */
  filtrosAbiertos = false;
  /** Ids recién añadidos a la bolsa (vista de lista), para mostrar "Añadido ✓". */
  agregados = new Set<number>();
  /** Si algún producto trae rating / año, se ofrecen esos órdenes. */
  hayRating = false;
  hayAnio = false;

  /** Filtros de perfumería, en el orden en que se muestran en el panel. */
  grupos: GrupoFiltro[] = [
    { param: 'genero', titulo: 'Género', opciones: [], seleccion: new Map(), limite: 0, verTodas: false },
    { param: 'familia', titulo: 'Familia olfativa', opciones: [], seleccion: new Map(), limite: 8, verTodas: false },
    { param: 'concentracion', titulo: 'Concentración', opciones: [], seleccion: new Map(), limite: 0, verTodas: false },
    { param: 'tamano', titulo: 'Tamaño', opciones: [], seleccion: new Map(), limite: 0, verTodas: false },
  ];

  /** Texto normalizado donde busca el buscador (nombre, marca, notas y familia), por idProducto. */
  private textoBusqueda = new Map<number, string>();
  /** Firma de la última URL que escribimos nosotros, para no volver a leerla. */
  private firmaEscrita: string | null = null;
  private temporizadorUrl?: ReturnType<typeof setTimeout>;

  @ViewChild('resultados') resultados?: ElementRef<HTMLElement>;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private productosService: ProductosService,
    private marcasService: MarcaService,
    private cartService: CartService,
  ) {
    this.ObtenerProductosCards();
    this.ObtenerMarcas();
  }

  ngOnInit(): void {
    // Scroll al inicio al cargar la página
    window.scrollTo(0, 0);

    // Los filtros viven en la URL: /productos?q=texto&familia=Oriental&genero=F...
    // (el buscador del header y los enlaces del detalle/test olfativo llegan por aquí)
    this.route.queryParamMap.subscribe((params) => {
      if (this.firmaDeParamMap(params) === this.firmaEscrita) {
        return; // es la URL que acabamos de escribir: el estado ya coincide
      }
      this.leerParametros(params);
      this.filtrarProductos();
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.temporizadorUrl);
  }

  ObtenerProductosCards() {
    this.cargando = true;
    this.errorCarga = false;
    this.productosService.ObtenerProductosCards().subscribe({
      next: (datos) => {
        this.productos = datos ?? [];
        this.cargando = false;
        this.prepararDatos();
        // Respeta los filtros que ya hayan llegado por la URL
        this.filtrarProductos();
      },
      error: () => {
        this.cargando = false;
        this.errorCarga = true;
      },
    });
  }

  ObtenerMarcas() {
    this.marcasService.ObtenerMarcas().subscribe((datos: any[]) => {
      // La API manda idMarca, nombre (a veces con salto de línea al final) y marc_cantidad
      this.marcas = (datos ?? [])
        .map((m) => ({
          idMarca: m.idMarca,
          nombre: String(m.nombre ?? '').trim(),
          cantidad: m.marc_cantidad ?? 0,
          checked: false,
        }))
        .filter((m) => m.nombre)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    });
  }

  /** Marcas que coinciden con el buscador de marcas (las marcadas siempre se ven). */
  get marcasVisibles(): MarcaFiltro[] {
    const t = this.normalizar(this.terminoMarca);
    return t ? this.marcas.filter((m) => m.checked || this.normalizar(m.nombre).includes(t)) : this.marcas;
  }

  get marcasSeleccionadas(): number {
    return this.marcas.filter((m) => m.checked).length;
  }

  /** Grupos con al menos una opción (con la API vieja, sin estos campos, no se muestran). */
  get gruposVisibles(): GrupoFiltro[] {
    return this.grupos.filter((g) => g.opciones.length);
  }

  get filtrosActivos(): number {
    return this.marcasSeleccionadas
      + (this.precioMinimo != null ? 1 : 0)
      + (this.precioMaximo != null ? 1 : 0)
      + (this.terminoBusqueda.trim() ? 1 : 0)
      + this.grupos.reduce((total, g) => total + g.seleccion.size, 0);
  }

  /** Opciones a mostrar: las más comunes hasta el límite (las marcadas siempre se ven). */
  opcionesVisibles(grupo: GrupoFiltro): OpcionFiltro[] {
    if (!grupo.limite || grupo.verTodas || grupo.opciones.length <= grupo.limite) {
      return grupo.opciones;
    }
    return grupo.opciones.filter((o, i) => i < grupo.limite || grupo.seleccion.has(o.clave));
  }

  alternarOpcion(grupo: GrupoFiltro, opcion: OpcionFiltro) {
    if (grupo.seleccion.has(opcion.clave)) {
      grupo.seleccion.delete(opcion.clave);
    } else {
      grupo.seleccion.set(opcion.clave, opcion.valor);
    }
    this.aplicarFiltros();
  }

  /** Filtra y deja los filtros en la URL (para compartir el enlace o volver atrás). */
  aplicarFiltros() {
    this.filtrarProductos();
    this.programarActualizacionUrl();
  }

  filtrarProductos() {
    let lista = [...this.productos];

    // Búsqueda por nombre, marca, notas o familia (sin distinguir tildes ni mayúsculas).
    // Con varias palabras ("vainilla oriental") deben aparecer todas.
    const palabras = this.normalizar(this.terminoBusqueda).split(/\s+/).filter(Boolean);
    if (palabras.length) {
      lista = lista.filter((p) => {
        const texto = this.textoBusqueda.get(p.idProducto) ?? this.textoBuscable(p);
        return palabras.every((palabra) => texto.includes(palabra));
      });
    }

    // Marcas seleccionadas (la API identifica la marca del producto con idMarca)
    const ids = new Set(this.marcas.filter((m) => m.checked).map((m) => m.idMarca));
    if (ids.size) {
      lista = lista.filter((p) => ids.has(p.idMarca as number));
    }

    // Género, familia, concentración y tamaño: dentro de un grupo basta una opción; entre grupos, todas
    for (const grupo of this.grupos) {
      if (grupo.seleccion.size && grupo.opciones.length) {
        lista = lista.filter((p) => grupo.seleccion.has(this.claveProducto(grupo.param, p)));
      }
    }

    // Rango de precio
    if (this.precioMinimo != null) {
      lista = lista.filter((p) => p.precio >= (this.precioMinimo as number));
    }
    if (this.precioMaximo != null) {
      lista = lista.filter((p) => p.precio <= (this.precioMaximo as number));
    }

    // Orden (sort es estable: los empates conservan el orden de la API)
    switch (this.orden) {
      case 'precio-asc': lista.sort((a, b) => a.precio - b.precio); break;
      case 'precio-desc': lista.sort((a, b) => b.precio - a.precio); break;
      case 'nombre': lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); break;
      case 'rating': lista.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)); break;
      // Sin año (0 o vacío) quedan al final
      case 'recientes': lista.sort((a, b) => (b.anioLanzamiento || 0) - (a.anioLanzamiento || 0)); break;
    }

    this.productosFiltrados = lista;
    this.page = 1;
  }

  pageChange(pagina: number) {
    this.page = pagina;
    // Sube al inicio de los resultados, no al tope de la página
    this.resultados?.nativeElement.scrollIntoView({ block: 'start' });
  }

  limpiarFiltros() {
    this.precioMinimo = null;
    this.precioMaximo = null;
    this.terminoBusqueda = '';
    this.terminoMarca = '';
    this.marcas.forEach((m) => (m.checked = false));
    this.grupos.forEach((g) => g.seleccion.clear());
    this.aplicarFiltros();
  }

  limpiarBusqueda() {
    this.terminoBusqueda = '';
    this.aplicarFiltros();
  }

  cambiarVista(vista: 'grid' | 'list') {
    this.vistaActual = vista;
  }

  /** Línea "familia · concentración · ml" de la vista de lista (vacía si no hay datos). */
  fichaProducto(producto: Producto): string {
    return [
      producto.categoria?.trim(),
      producto.tipoFragancia?.trim(),
      producto.mililitros ? `${producto.mililitros} ml` : '',
    ].filter(Boolean).join(' · ');
  }

  agregarAlCarrito(producto: Productos) {
    this.cartService.addToCart({ ...producto, cantidad: 1 });
    this.agregados.add(producto.idProducto);
    setTimeout(() => this.agregados.delete(producto.idProducto), 1800);
  }

  onImagenError(event: Event) {
    const img = event.target as HTMLImageElement;
    img.onerror = null;
    img.classList.add('sin-imagen');
  }

  redirectToProductosDetalle(id: number) {
    this.router.navigateByUrl('/productos-detalle/' + id).then(() => {
      window.scrollTo(0, 0);
    });
  }

  // ---------- Datos de los filtros ----------

  /** Arma el texto de búsqueda y las opciones de cada grupo a partir de los productos cargados. */
  private prepararDatos() {
    this.textoBusqueda.clear();
    this.productos.forEach((p) => this.textoBusqueda.set(p.idProducto, this.textoBuscable(p)));
    this.hayRating = this.productos.some((p) => (p.rating ?? 0) > 0);
    this.hayAnio = this.productos.some((p) => (p.anioLanzamiento ?? 0) > 0);
    // Un ?orden=rating que no se puede aplicar (API sin esos datos) vuelve a "Destacados"
    if ((this.orden === 'rating' && !this.hayRating) || (this.orden === 'recientes' && !this.hayAnio)) {
      this.orden = 'relevancia';
    }

    for (const grupo of this.grupos) {
      const conteo = new Map<string, OpcionFiltro>();
      for (const p of this.productos) {
        const clave = this.claveProducto(grupo.param, p);
        if (!clave) continue;
        const opcion = conteo.get(clave);
        if (opcion) {
          opcion.cantidad++;
        } else {
          const texto = this.valorProducto(grupo.param, p);
          conteo.set(clave, { clave, valor: texto, etiqueta: texto, cantidad: 1 });
        }
      }

      if (grupo.param === 'genero' || grupo.param === 'tamano') {
        // Orden fijo y etiquetas propias
        const fijas = grupo.param === 'genero' ? GENEROS : TAMANOS;
        grupo.opciones = fijas
          .filter((f) => conteo.has(f.clave))
          .map((f) => ({ clave: f.clave, valor: f.valor, etiqueta: f.etiqueta, cantidad: conteo.get(f.clave)!.cantidad }));
      } else {
        // Familia y concentración: de la más común a la menos común
        grupo.opciones = [...conteo.values()].sort((a, b) => b.cantidad - a.cantidad || a.etiqueta.localeCompare(b.etiqueta, 'es'));
      }
    }

    this.depurarSelecciones();
  }

  /** Quita de la selección los valores que no existen en los productos (o grupos ocultos) y usa el texto oficial. */
  private depurarSelecciones() {
    if (this.cargando || this.errorCarga) return;
    for (const grupo of this.grupos) {
      const opciones = new Map(grupo.opciones.map((o) => [o.clave, o]));
      for (const clave of [...grupo.seleccion.keys()]) {
        const opcion = opciones.get(clave);
        if (opcion) {
          grupo.seleccion.set(clave, opcion.valor);
        } else {
          grupo.seleccion.delete(clave);
        }
      }
    }
  }

  /** Clave normalizada del producto para un grupo ('' si no tiene el dato). */
  private claveProducto(param: ParamFiltro, p: Producto): string {
    switch (param) {
      case 'familia': return this.normalizar(p.categoria ?? '');
      case 'concentracion': return this.normalizar(p.tipoFragancia ?? '');
      case 'genero': return this.claveGenero(p.sexo || p.nombreGenero || '');
      case 'tamano': {
        const ml = Number(p.mililitros);
        return ml > 0 ? TAMANOS.find((t) => ml <= t.hasta)!.clave : '';
      }
    }
  }

  /** Texto original del producto para un grupo (familia y concentración se muestran tal cual). */
  private valorProducto(param: ParamFiltro, p: Producto): string {
    switch (param) {
      case 'familia': return (p.categoria ?? '').trim();
      case 'concentracion': return (p.tipoFragancia ?? '').trim();
      default: return this.claveProducto(param, p);
    }
  }

  /** 'F', 'Femenino', 'mujer' → 'f'; 'M', 'Masculino', 'hombre' → 'm'. */
  private claveGenero(valor: string): string {
    const v = this.normalizar(valor);
    if (['f', 'femenino', 'mujer'].includes(v)) return 'f';
    if (['m', 'masculino', 'hombre'].includes(v)) return 'm';
    return '';
  }

  /** Clave de un valor que llega por la URL. */
  private claveDeValorUrl(param: ParamFiltro, valor: string): string {
    return param === 'genero' ? this.claveGenero(valor) : this.normalizar(valor);
  }

  private textoBuscable(p: Producto): string {
    return this.normalizar([p.nombre, p.marca, p.notasPrincipales, p.categoria].filter(Boolean).join(' | '));
  }

  // ---------- Sincronización con la URL ----------

  private leerParametros(params: ParamMap) {
    this.terminoBusqueda = params.get('q') ?? '';

    for (const grupo of this.grupos) {
      grupo.seleccion.clear();
      for (const valor of this.valoresDeParam(params, grupo.param)) {
        const clave = this.claveDeValorUrl(grupo.param, valor);
        if (clave) {
          grupo.seleccion.set(clave, valor);
        }
      }
    }

    const orden = params.get('orden') as Orden | null;
    this.orden = orden && ORDENES.includes(orden) ? orden : 'relevancia';

    this.depurarSelecciones();
  }

  /** Valores de un parámetro: puede venir repetido (?familia=A&familia=B) o separado por comas (?familia=A,B). */
  private valoresDeParam(params: ParamMap, nombre: string): string[] {
    return params.getAll(nombre)
      .reduce<string[]>((todos, v) => todos.concat(v.split(',')), [])
      .map((v) => v.trim())
      .filter(Boolean);
  }

  /** Escribe la URL un momento después (el buscador cambia en cada tecla). */
  private programarActualizacionUrl() {
    clearTimeout(this.temporizadorUrl);
    this.temporizadorUrl = setTimeout(() => this.actualizarUrl(), 300);
  }

  private actualizarUrl() {
    const queryParams: Params = {
      q: this.terminoBusqueda.trim() || null,
      orden: this.orden !== 'relevancia' ? this.orden : null,
    };
    for (const grupo of this.grupos) {
      const valores = [...grupo.seleccion.values()];
      queryParams[grupo.param] = valores.length ? valores : null;
    }

    this.firmaEscrita = this.firmaDeParams(queryParams);
    // replaceUrl: cambiar un filtro no llena el historial del navegador
    this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }

  private firmaDeParamMap(params: ParamMap): string {
    return JSON.stringify(PARAMS_URL.map((nombre) => params.getAll(nombre)));
  }

  private firmaDeParams(params: Params): string {
    return JSON.stringify(PARAMS_URL.map((nombre) => {
      const valor = params[nombre];
      return valor == null ? [] : ([] as string[]).concat(valor).map(String);
    }));
  }

  private normalizar(texto: string | null | undefined): string {
    return (texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }
}
