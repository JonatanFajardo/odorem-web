import { Component } from '@angular/core';
import { NoticiasFraganciasDto } from 'src/app/models/noticias-fragancias.models';
import { NoticiasService } from 'src/app/services/noticias.service';

interface Articulo {
  id: number;
  titulo: string;
  contenido: string;
  autor: string;
  fuente: string;
  imagen: string;
  fecha: Date | null;
  fechaTexto: string;
  etiquetas: string[];
}

const fechaLarga = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });

@Component({
  selector: 'app-noticias',
  templateUrl: './noticias.component.html',
  styleUrls: ['./noticias.component.scss'],
})
export class NoticiasComponent {
  /** 1 destacada + 6 en la grilla; "Mostrar más" suma 6. */
  private readonly inicial = 7;
  visibles = this.inicial;

  articulos: Articulo[] = [];
  /** Temas más usados, para filtrar. */
  temas: string[] = [];
  temaActivo: string | null = null;
  cargando = true;
  error = false;

  constructor(private noticiasService: NoticiasService) {
    this.ObtenerNoticiasFragancias();
  }

  ObtenerNoticiasFragancias() {
    this.cargando = true;
    this.error = false;
    this.noticiasService.NoticiasFragancias().subscribe({
      next: (datos) => {
        this.articulos = (datos ?? []).map((d) => this.aArticulo(d))
          .sort((a, b) => (b.fecha?.getTime() ?? 0) - (a.fecha?.getTime() ?? 0));
        this.temas = this.temasMasUsados(8);
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
        this.error = true;
      },
    });
  }

  get filtrados(): Articulo[] {
    return this.temaActivo
      ? this.articulos.filter((a) => a.etiquetas.includes(this.temaActivo as string))
      : this.articulos;
  }

  get destacado(): Articulo | null {
    return this.filtrados[0] ?? null;
  }

  get resto(): Articulo[] {
    return this.filtrados.slice(1, this.visibles);
  }

  filtrar(tema: string | null) {
    this.temaActivo = tema === this.temaActivo ? null : tema;
    this.visibles = this.inicial;
  }

  mostrarMas() {
    this.visibles += 6;
  }

  porId(_: number, a: Articulo): number {
    return a.id;
  }

  onImagenError(event: Event) {
    const img = event.target as HTMLImageElement;
    img.onerror = null;
    img.classList.add('sin-imagen');
  }

  private aArticulo(d: NoticiasFraganciasDto): Articulo {
    const fecha = d.fechaPublicacion ? new Date(d.fechaPublicacion) : null;
    const valida = fecha && !isNaN(fecha.getTime()) ? fecha : null;
    // Las imágenes apuntaban a un hosting que ya no existe (000webhost); los mismos
    // archivos están en assets/images/noticias, así que se toma solo el nombre.
    const archivo = (d.imagenUrl ?? '').split('/').pop() ?? '';
    return {
      id: d.idNoticiasFragancias,
      titulo: (d.titulo ?? '').trim(),
      contenido: (d.contenido ?? '').trim(),
      autor: (d.autor ?? '').trim(),
      fuente: (d.fuente ?? '').trim(),
      imagen: archivo ? `assets/images/noticias/${encodeURIComponent(archivo)}` : '',
      fecha: valida,
      fechaTexto: valida ? fechaLarga.format(valida) : '',
      etiquetas: (d.etiquetas ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean),
    };
  }

  private temasMasUsados(cuantos: number): string[] {
    const conteo = new Map<string, number>();
    for (const a of this.articulos) {
      for (const e of a.etiquetas) {
        conteo.set(e, (conteo.get(e) ?? 0) + 1);
      }
    }
    return [...conteo.entries()]
      .filter(([, n]) => n > 1)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
      .slice(0, cuantos)
      .map(([e]) => e);
  }
}
