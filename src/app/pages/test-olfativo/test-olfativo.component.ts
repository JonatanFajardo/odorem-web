import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Params } from '@angular/router';
import { combineLatest, map, Observable, shareReplay, Subscription, take, timer } from 'rxjs';
import { Productos } from 'src/app/models/Productos';
import { aResumen, ResumenProducto, resumenAProducto } from 'src/app/services/favoritos.service';
import { ProductosService } from 'src/app/services/productos/productos.service';
import { GrupoNotas, hayDatosSuficientes, recomendar, RespuestasTest } from './test-olfativo.motor';
import {
  ClavePregunta,
  OpcionTest,
  PreguntaTest,
  PREGUNTAS,
  resumenRespuestas,
  tituloOpcion,
} from './test-olfativo.preguntas';

type Estado = 'intro' | 'preguntas' | 'analizando' | 'resultados' | 'sin-datos' | 'error';

/** Lo que se guarda en localStorage para volver a ver el último resultado sin pedir nada a la API. */
interface ResultadoGuardado {
  version: 1;
  fecha: string;
  respuestas: RespuestasTest;
  familiaPrincipal: string | null;
  items: { resumen: ResumenProducto; categoria: string; razones: string[] }[];
}

interface ItemResultado {
  producto: Productos;
  razones: string[];
}

const CLAVE_RESULTADO = 'odorem.testOlfativo';

/** Pausa al elegir una opción antes de pasar a la siguiente pregunta (deja ver la selección). */
const PAUSA_AVANCE_MS = 320;
/** Duración mínima de la pantalla "Buscando tus fragancias…". */
const PAUSA_ANALISIS_MS = 1100;

function leerResultado(): ResultadoGuardado | null {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_RESULTADO) ?? 'null') as ResultadoGuardado | null;
    if (datos?.version !== 1 || !Array.isArray(datos.items) || !datos.items.length || !datos.respuestas) {
      return null;
    }
    return datos;
  } catch {
    return null;
  }
}

function guardarResultado(resultado: ResultadoGuardado): void {
  try {
    localStorage.setItem(CLAVE_RESULTADO, JSON.stringify(resultado));
  } catch {
    // Sin almacenamiento: el resultado se ve igual, solo que no se recuerda
  }
}

@Component({
  selector: 'app-test-olfativo',
  templateUrl: './test-olfativo.component.html',
  styleUrls: ['./test-olfativo.component.scss'],
})
export class TestOlfativoComponent implements OnInit, OnDestroy {
  readonly preguntas = PREGUNTAS;
  readonly total = PREGUNTAS.length;

  estado: Estado = 'intro';
  paso = 0;
  direccion: 'adelante' | 'atras' = 'adelante';
  respuestas: RespuestasTest = { notas: [] };

  /** Último resultado guardado en este navegador (para "Ver mi último resultado"). */
  ultimoResultado: ResultadoGuardado | null = leerResultado();
  resultado: ResultadoGuardado | null = null;
  items: ItemResultado[] = [];

  /** true cuando la API ya respondió y no trae familias ni notas (no tiene sentido hacer el test). */
  sinDatos = false;

  @ViewChild('foco') foco?: ElementRef<HTMLElement>;
  @ViewChild('inicio') inicio?: ElementRef<HTMLElement>;

  private productos$!: Observable<Productos[]>;
  private readonly subs = new Subscription();
  private timerAvance?: ReturnType<typeof setTimeout>;
  private timerFoco?: ReturnType<typeof setTimeout>;

  constructor(private productosService: ProductosService) {}

  ngOnInit(): void {
    this.prepararProductos();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    clearTimeout(this.timerAvance);
    clearTimeout(this.timerFoco);
  }

  // ---------- Preguntas ----------

  get pregunta(): PreguntaTest {
    return this.preguntas[this.paso];
  }

  get esUltima(): boolean {
    return this.paso === this.total - 1;
  }

  get porcentaje(): number {
    return ((this.paso + 1) / this.total) * 100;
  }

  empezar(): void {
    clearTimeout(this.timerAvance);
    this.respuestas = { notas: [] };
    this.paso = 0;
    this.direccion = 'adelante';
    this.estado = 'preguntas';
    this.enfocar();
  }

  valor(clave: ClavePregunta): string | undefined {
    const r = this.respuestas;
    switch (clave) {
      case 'sexo': return r.sexo;
      case 'momento': return r.momento;
      case 'ambiente': return r.ambiente;
      case 'intensidad': return r.intensidad;
      case 'presupuesto': return r.presupuesto;
      default: return undefined;
    }
  }

  estaElegida(p: PreguntaTest, o: OpcionTest): boolean {
    return p.multiple ? this.respuestas.notas.includes(o.valor as GrupoNotas) : this.valor(p.clave) === o.valor;
  }

  /** Las de selección única necesitan respuesta; la de notas es opcional. */
  respondida(p: PreguntaTest): boolean {
    return !!p.multiple || !!this.valor(p.clave);
  }

  elegir(p: PreguntaTest, o: OpcionTest): void {
    if (p.multiple) {
      const grupo = o.valor as GrupoNotas;
      const notas = this.respuestas.notas.includes(grupo)
        ? this.respuestas.notas.filter((n) => n !== grupo)
        : [...this.respuestas.notas, grupo];
      this.respuestas = { ...this.respuestas, notas };
      return;
    }
    this.respuestas = { ...this.respuestas, [p.clave]: o.valor } as RespuestasTest;
    // Avanza solo, tras una pausa corta para que se vea la opción marcada
    clearTimeout(this.timerAvance);
    const paso = this.paso;
    this.timerAvance = setTimeout(() => {
      if (this.estado === 'preguntas' && this.paso === paso) {
        this.siguiente();
      }
    }, this.reducirMovimiento ? 0 : PAUSA_AVANCE_MS);
  }

  siguiente(): void {
    clearTimeout(this.timerAvance);
    if (!this.respondida(this.pregunta)) {
      return;
    }
    if (this.esUltima) {
      this.finalizar();
      return;
    }
    this.direccion = 'adelante';
    this.paso++;
    this.enfocar();
  }

  atras(): void {
    clearTimeout(this.timerAvance);
    if (this.paso > 0) {
      this.direccion = 'atras';
      this.paso--;
    } else {
      this.estado = 'intro';
    }
    this.enfocar();
  }

  // ---------- Resultado ----------

  verUltimoResultado(): void {
    if (this.ultimoResultado) {
      this.mostrar(this.ultimoResultado);
    }
  }

  repetir(): void {
    this.empezar();
  }

  reintentar(): void {
    this.prepararProductos();
    this.finalizar();
  }

  /** Nombre del perfil para el título: 'cálido y dulce'. */
  get perfil(): string {
    const titulo = tituloOpcion('ambiente', this.resultado?.respuestas.ambiente);
    return titulo ? titulo.toLocaleLowerCase('es') : 'único';
  }

  get resumen(): string[] {
    return this.resultado ? resumenRespuestas(this.resultado.respuestas) : [];
  }

  /** /productos?familia=<familia principal>&genero=<M|F> */
  get queryVerMas(): Params {
    const params: Params = {};
    const familia = this.resultado?.familiaPrincipal;
    const sexo = this.resultado?.respuestas.sexo;
    if (familia) {
      params['familia'] = familia;
    }
    if (sexo === 'F' || sexo === 'M') {
      params['genero'] = sexo;
    }
    return params;
  }

  get fechaResultado(): string {
    return this.formatearFecha(this.resultado?.fecha);
  }

  get fechaUltimo(): string {
    return this.formatearFecha(this.ultimoResultado?.fecha);
  }

  porId(_: number, item: ItemResultado): number {
    return item.producto.idProducto;
  }

  // ---------- Internos ----------

  private prepararProductos(): void {
    this.productos$ = this.productosService.ObtenerProductosCards().pipe(
      map((datos) => datos ?? []),
      shareReplay(1),
    );
    // Se piden desde ya para que el resultado salga al instante al terminar
    this.subs.add(
      this.productos$.subscribe({
        next: (lista) => (this.sinDatos = !hayDatosSuficientes(lista)),
        error: () => (this.sinDatos = false),
      }),
    );
  }

  private finalizar(): void {
    this.estado = 'analizando';
    this.enfocar();
    this.subs.add(
      combineLatest([this.productos$, timer(this.reducirMovimiento ? 0 : PAUSA_ANALISIS_MS)])
        .pipe(take(1))
        .subscribe({
          next: ([productos]) => this.calcular(productos),
          error: () => {
            this.estado = 'error';
            this.enfocar();
          },
        }),
    );
  }

  private calcular(productos: Productos[]): void {
    if (!hayDatosSuficientes(productos)) {
      this.sinDatos = true;
      this.estado = 'sin-datos';
      this.enfocar();
      return;
    }
    const { recomendaciones, familiaPrincipal } = recomendar(productos, this.respuestas, 6);
    const items = recomendaciones
      .map((rec) => {
        const resumen = aResumen(rec.producto);
        return resumen ? { resumen, categoria: (rec.producto.categoria ?? '').trim(), razones: rec.razones } : null;
      })
      .filter((i): i is ResultadoGuardado['items'][number] => i !== null);

    if (!items.length) {
      this.estado = 'sin-datos';
      this.enfocar();
      return;
    }

    const resultado: ResultadoGuardado = {
      version: 1,
      fecha: new Date().toISOString(),
      respuestas: { ...this.respuestas, notas: [...this.respuestas.notas] },
      familiaPrincipal,
      items,
    };
    guardarResultado(resultado);
    this.ultimoResultado = resultado;
    this.mostrar(resultado);
  }

  private mostrar(resultado: ResultadoGuardado): void {
    this.resultado = resultado;
    this.items = resultado.items.map((i) => ({
      producto: resumenAProducto(i.resumen, i.categoria),
      razones: i.razones ?? [],
    }));
    this.estado = 'resultados';
    this.enfocar();
  }

  /** Lleva el foco al título de la pantalla nueva (lectores de pantalla y teclado) y sube hasta el test. */
  private enfocar(): void {
    clearTimeout(this.timerFoco);
    this.timerFoco = setTimeout(() => {
      this.foco?.nativeElement.focus({ preventScroll: true });
      const inicio = this.inicio?.nativeElement;
      if (inicio && inicio.getBoundingClientRect().top < 0) {
        inicio.scrollIntoView({ block: 'start', behavior: this.reducirMovimiento ? 'auto' : 'smooth' });
      }
    });
  }

  private get reducirMovimiento(): boolean {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  private formatearFecha(iso: string | undefined): string {
    if (!iso) {
      return '';
    }
    try {
      return new Date(iso).toLocaleDateString('es-HN', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
      return '';
    }
  }
}
