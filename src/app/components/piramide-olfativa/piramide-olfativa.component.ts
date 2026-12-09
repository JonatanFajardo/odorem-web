import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export type ClaveNivel = 'salida' | 'corazon' | 'fondo' | 'principales';

export interface NivelPiramide {
  clave: ClaveNivel;
  nombre: string;
  descripcion: string;
  notas: string[];
}

const NIVELES: Record<ClaveNivel, Omit<NivelPiramide, 'notas'>> = {
  salida: { clave: 'salida', nombre: 'Salida', descripcion: 'Lo primero que percibes' },
  corazon: { clave: 'corazon', nombre: 'Corazón', descripcion: 'El alma del perfume' },
  fondo: { clave: 'fondo', nombre: 'Fondo', descripcion: 'Lo que permanece en la piel' },
  principales: { clave: 'principales', nombre: 'Notas principales', descripcion: 'Los acordes que definen el perfume' },
};

/**
 * Pirámide olfativa en franjas apiladas (angosta arriba, ancha abajo).
 * Uso: <app-piramide-olfativa [notas]="producto.notasPrincipales"></app-piramide-olfativa>
 *
 * Acepta dos formatos de `notas`:
 *  - Explícito: "Salida: a, b | Corazón: c | Fondo: d" (sin distinguir mayúsculas ni tildes).
 *  - Lista simple por comas: se reparte en niveles según el orden informado por la casa.
 * Sin notas no dibuja nada.
 */
@Component({
  selector: 'app-piramide-olfativa',
  templateUrl: './piramide-olfativa.component.html',
  styleUrls: ['./piramide-olfativa.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PiramideOlfativaComponent {
  niveles: NivelPiramide[] = [];
  /** Silueta (clip-path) de la franja de cada nivel, en el mismo orden que `niveles`. */
  formas: string[] = [];
  /** true si los niveles se dedujeron del orden de la lista (no vinieron indicados). */
  inferida = false;

  @Input() set notas(texto: string | null | undefined) {
    const explicita = parsearExplicita(texto ?? '');
    this.inferida = !explicita;
    this.niveles = explicita ?? repartirPorOrden(separarNotas(texto ?? ''));
    this.formas = this.niveles.map((_, i) => forma(i, this.niveles.length));
  }

  numero(indice: number): string {
    return String(indice + 1).padStart(2, '0');
  }

  trackNivel(_: number, nivel: NivelPiramide): string {
    return nivel.clave;
  }
}

/**
 * Trapecio de una franja. El ancho crece de forma continua de arriba (22 %)
 * a abajo (100 %), así el borde inferior de una franja coincide con el superior de la siguiente.
 */
function forma(indice: number, total: number): string {
  const ancho = (i: number) => 22 + (78 * i) / total;
  const arriba = (100 - ancho(indice)) / 2;
  const abajo = (100 - ancho(indice + 1)) / 2;
  const r = (x: number) => +x.toFixed(2);
  return `polygon(${r(arriba)}% 0, ${r(100 - arriba)}% 0, ${r(100 - abajo)}% 100%, ${r(abajo)}% 100%)`;
}

// ---------- Parseo ----------

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function separarNotas(texto: string): string[] {
  return texto.split(',').map((n) => n.trim()).filter((n) => n.length > 0);
}

function claveDeEtiqueta(etiqueta: string): ClaveNivel | null {
  const e = normalizar(etiqueta);
  if (/salida|cabeza/.test(e)) return 'salida';
  if (/corazon|medio/.test(e)) return 'corazon';
  if (/fondo|base/.test(e)) return 'fondo';
  return null;
}

/** "Salida: a, b | Corazón: c | Fondo: d" → niveles; null si el texto no viene en ese formato. */
function parsearExplicita(texto: string): NivelPiramide[] | null {
  if (!/(salida|cabeza|corazon|medio|fondo|base)\s*:/.test(normalizar(texto))) return null;

  const notasPorNivel = new Map<ClaveNivel, string[]>();
  for (const segmento of texto.split(/[|\n]/)) {
    const dosPuntos = segmento.indexOf(':');
    if (dosPuntos < 0) continue;
    const clave = claveDeEtiqueta(segmento.slice(0, dosPuntos));
    // Los segmentos con una etiqueta desconocida se ignoran
    if (!clave) continue;
    const previas = notasPorNivel.get(clave) ?? [];
    notasPorNivel.set(clave, [...previas, ...separarNotas(segmento.slice(dosPuntos + 1))]);
  }

  const niveles = (['salida', 'corazon', 'fondo'] as ClaveNivel[])
    .filter((clave) => (notasPorNivel.get(clave) ?? []).length > 0)
    .map((clave) => ({ ...NIVELES[clave], notas: notasPorNivel.get(clave) ?? [] }));
  return niveles.length ? niveles : null;
}

/**
 * Reparte la lista en orden: 1 nota → "Notas principales"; 2 → salida y fondo;
 * 3 → una por nivel; 4 o más → en tercios. Lo que sobra al dividir se le da primero
 * al fondo y luego al corazón (4 → 1·1·2, 5 → 1·2·2): suele ser donde terminan las
 * notas amaderadas y almizcladas, y respeta la forma de pirámide.
 */
function repartirPorOrden(notas: string[]): NivelPiramide[] {
  const n = notas.length;
  if (n === 0) return [];
  if (n === 1) return [{ ...NIVELES.principales, notas }];
  if (n === 2) {
    return [
      { ...NIVELES.salida, notas: [notas[0]] },
      { ...NIVELES.fondo, notas: [notas[1]] },
    ];
  }

  const base = Math.floor(n / 3);
  const resto = n % 3;
  const enSalida = base;
  const enCorazon = base + (resto === 2 ? 1 : 0);
  return [
    { ...NIVELES.salida, notas: notas.slice(0, enSalida) },
    { ...NIVELES.corazon, notas: notas.slice(enSalida, enSalida + enCorazon) },
    { ...NIVELES.fondo, notas: notas.slice(enSalida + enCorazon) },
  ];
}
