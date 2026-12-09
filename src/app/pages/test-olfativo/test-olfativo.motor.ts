// Motor del test olfativo: filtra, puntúa y explica ("por qué") cada recomendación.
// Es TypeScript puro (sin Angular) para poder probarlo aparte con los datos de la API.
//
// Cómo puntúa (más puntos = mejor):
//  - Ambiente (pregunta 3): +4 si la familia (`categoria`) tiene una palabra del ambiente
//    ('Floral oriental' cuenta para floral y para oriental); +1 más si es la primera palabra.
//  - Notas (pregunta 4): +2 por cada grupo elegido que aparece en `notasPrincipales`
//    y +0.75 por cada nota extra del mismo grupo (máximo +6).
//  - Momento (pregunta 2): hasta +2 por familia afín y hasta +1.5 por concentración afín.
//  - Intensidad (pregunta 5): hasta +3 según la concentración (EDT, EDP, Parfum...).
//  - Presupuesto (pregunta 6): +2 si está dentro; si se pasa, resta según cuánto se pasa.
//  - Sexo (pregunta 1): si eliges Femenino o Masculino se descartan los del otro (+1 a los que coinciden).
//  - Calificación (si la API la manda): ±0.8 alrededor de 3 estrellas.
// Nunca recomienda desodorantes, body mist ni body lotion. Se eligen los 6 mejores evitando
// repetir el mismo nombre y con máximo 2 por marca.

export type Sexo = 'F' | 'M' | 'X';
export type Momento = 'dia' | 'noche' | 'especial' | 'todo';
export type Ambiente = 'fresco' | 'floral' | 'calido' | 'amaderado';
export type GrupoNotas = 'citricas' | 'florales' | 'dulces' | 'amaderadas' | 'especiadas' | 'frescas';
export type Intensidad = 'suave' | 'media' | 'intensa';
export type Presupuesto = 'hasta1500' | '1500a3000' | 'mas3000' | 'sinlimite';

export interface RespuestasTest {
  sexo?: Sexo;
  momento?: Momento;
  ambiente?: Ambiente;
  notas: GrupoNotas[];
  intensidad?: Intensidad;
  presupuesto?: Presupuesto;
}

/** Lo que el motor necesita de un producto (Productos de ObtenerProductosCards cumple). */
export interface ProductoTest {
  idProducto: number;
  nombre: string;
  marca?: string | null;
  precio: number;
  linkDocumento?: string | null;
  categoria?: string | null;
  sexo?: string | null;
  nombreGenero?: string | null;
  anioLanzamiento?: number | null;
  idTipoFragancia?: number | null;
  tipoFragancia?: string | null;
  notasPrincipales?: string | null;
  rating?: number | null;
}

export interface Recomendacion<T extends ProductoTest = ProductoTest> {
  producto: T;
  puntaje: number;
  /** Chips de "por qué": 'Familia oriental', 'Tiene vainilla', 'Eau de Parfum', 'Dentro de tu presupuesto'... */
  razones: string[];
}

export interface ResultadoMotor<T extends ProductoTest = ProductoTest> {
  recomendaciones: Recomendacion<T>[];
  /** Familia (texto original de `categoria`) que más se repite en las recomendaciones. */
  familiaPrincipal: string | null;
  /** Cuántos productos pasaron los filtros de tipo y sexo. */
  candidatos: number;
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

/** Minúsculas, sin tildes y con espacios simples: 'Fougère  Acuático' → 'fougere acuatico'. */
export function normalizar(texto: string | null | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Notas separadas por coma (o punto y coma), sin espacios sobrantes. */
export function notasDe(notasPrincipales: string | null | undefined): string[] {
  return (notasPrincipales ?? '')
    .split(/[,;]/)
    .map((n) => n.trim())
    .filter((n) => n.length > 0);
}

export const NOMBRES_CONCENTRACION: Readonly<Record<number, string>> = {
  1: 'Eau de Toilette',
  2: 'Eau de Parfum',
  3: 'Parfum',
  4: 'Desodorante',
  5: 'Eau de Cologne',
  6: 'Cologne',
  7: 'Body Mist',
  8: 'Body Lotion',
};

/** Desodorante, body mist y body lotion no se recomiendan. */
const NO_PERFUMES = new Set([4, 7, 8]);

/** Id de concentración (1–8). Si la API no lo manda, lo deduce del texto o del nombre ('... EDP'). */
export function concentracionDe(p: ProductoTest): number | null {
  const id = Number(p.idTipoFragancia);
  if (Number.isInteger(id) && id >= 1 && id <= 8) {
    return id;
  }
  const t = normalizar(`${p.tipoFragancia ?? ''} ${p.nombre ?? ''}`);
  if (/\b(body lotion|lotion|locion)\b/.test(t)) return 8;
  if (/\b(body mist|mist|splash)\b/.test(t)) return 7;
  if (/\b(desodorante|deo|deodorant)\b/.test(t)) return 4;
  if (/\b(eau de parfum|edp)\b/.test(t)) return 2;
  if (/\b(eau de toilette|edt)\b/.test(t)) return 1;
  if (/\b(eau de cologne|edc)\b/.test(t)) return 5;
  if (/\b(extrait|parfum)\b/.test(t)) return 3;
  if (/\bcologne\b/.test(t)) return 6;
  return null;
}

/** Nombre de la concentración para mostrar ('Eau de Parfum'). */
export function nombreConcentracion(p: ProductoTest): string | null {
  const texto = (p.tipoFragancia ?? '').trim();
  if (texto) {
    return texto;
  }
  const id = concentracionDe(p);
  return id ? NOMBRES_CONCENTRACION[id] : null;
}

/** 'M' | 'F' según `sexo` o, si no viene, según `nombreGenero` ('Masculino\r\n'). */
export function sexoDe(p: ProductoTest): 'M' | 'F' | null {
  const s = (p.sexo ?? '').trim().toUpperCase();
  if (s === 'M' || s === 'F') {
    return s;
  }
  const g = normalizar(p.nombreGenero);
  if (g.startsWith('masc') || g === 'hombre') return 'M';
  if (g.startsWith('fem') || g === 'mujer') return 'F';
  return null;
}

/** Palabras de la familia: 'Floral oriental' → ['floral', 'oriental']. */
function palabrasFamilia(categoria: string | null | undefined): string[] {
  return normalizar(categoria).split(' ').filter(Boolean);
}

function tieneFamilia(palabras: string[], claves: readonly string[]): boolean {
  return palabras.some((pal) => claves.some((c) => pal.startsWith(c)));
}

// ---------------------------------------------------------------------------
// Tablas de puntuación
// ---------------------------------------------------------------------------

/** Pregunta 3: palabras clave de familia (sin tildes) de cada ambiente. */
export const FAMILIAS_AMBIENTE: Readonly<Record<Ambiente, readonly string[]>> = {
  fresco: ['citric', 'acuatic', 'fresc', 'aromatic'],
  floral: ['floral'],
  calido: ['oriental', 'vainilla'],
  amaderado: ['amaderad', 'cuero', 'fougere', 'especiad'],
};

interface ReglaMomento {
  /** [palabra de familia, puntos] (se usa la que más puntos dé). */
  familias: readonly (readonly [string, number])[];
  /** Puntos por id de concentración. */
  tipos: Readonly<Partial<Record<number, number>>>;
  razon: string;
}

/** Pregunta 2: familias y concentraciones que encajan con cada momento. */
const MOMENTOS: Readonly<Record<Momento, ReglaMomento>> = {
  dia: {
    familias: [['citric', 2], ['acuatic', 2], ['fresc', 2], ['aromatic', 2], ['floral', 1]],
    tipos: { 1: 1, 5: 1, 6: 1 },
    razon: 'Ideal para el día',
  },
  noche: {
    familias: [['oriental', 2], ['amaderad', 2], ['especiad', 2], ['cuero', 2], ['vainilla', 2], ['fougere', 1]],
    tipos: { 2: 1, 3: 1 },
    razon: 'Para tus noches',
  },
  especial: {
    familias: [['oriental', 1.5], ['floral', 1.5], ['cuero', 1.5], ['vainilla', 1.5], ['amaderad', 1]],
    tipos: { 3: 1.5, 2: 1 },
    razon: 'Para ocasiones especiales',
  },
  todo: {
    familias: [['aromatic', 1], ['floral', 1], ['amaderad', 1], ['fresc', 1], ['citric', 1], ['acuatic', 1]],
    tipos: { 2: 1, 1: 0.5 },
    razon: 'Versátil para todo el día',
  },
};

/** Pregunta 5: puntos por id de concentración. */
const INTENSIDADES: Readonly<Record<Intensidad, Readonly<Partial<Record<number, number>>>>> = {
  suave: { 1: 3, 5: 3, 6: 3, 2: 0.5, 3: -1 },
  media: { 2: 3, 1: 1, 3: 1 },
  intensa: { 3: 3, 2: 2.5, 1: -0.5, 5: -1, 6: -1 },
};

/** Pregunta 6: rango de precio en HNL. */
export const PRESUPUESTOS: Readonly<Record<Presupuesto, { min: number | null; max: number | null }>> = {
  hasta1500: { min: null, max: 1500 },
  '1500a3000': { min: 1500, max: 3000 },
  mas3000: { min: 3000, max: null },
  sinlimite: { min: null, max: null },
};

/**
 * Pregunta 4: palabras clave (sin tildes) de cada grupo de notas. Una nota pertenece al grupo
 * cuya palabra aparece primero, así 'Pimienta rosa' es especiada y no floral.
 */
export const GRUPOS_NOTAS: Readonly<Record<GrupoNotas, readonly string[]>> = {
  citricas: [
    'bergamota', 'limon', 'mandarina', 'toronja', 'pomelo', 'naranja', 'lima', 'yuzu', 'clementina',
    'tangerina', 'petitgrain', 'notas citricas', 'citricos', 'frutas citricas',
  ],
  florales: [
    'rosa', 'jazmin', 'lila', 'flor', 'azahar', 'peonia', 'iris', 'violeta', 'gardenia', 'orquidea', 'lirio',
    'magnolia', 'tuberosa', 'tuberose', 'nardo', 'fresia', 'freesia', 'frangipani', 'ylang-ylang', 'ylang',
    'jacinto', 'geranio', 'clavel', 'neroli', 'heliotropo', 'mimosa', 'camelia', 'narciso', 'azucena',
    'osmanthus', 'hibisco', 'loto', 'notas florales',
  ],
  dulces: [
    'vainilla', 'caramelo', 'praline', 'haba tonka', 'fava tonka', 'tonka', 'ambar', 'miel', 'cacao',
    'chocolate', 'azucar', 'dulce de leche', 'almendra', 'benjui', 'regaliz', 'coco', 'panna cotta',
  ],
  amaderadas: [
    'sandalo', 'cedro', 'vetiver', 'pachuli', 'oud', 'madera', 'notas amaderadas', 'abedul',
    'musgo de roble', 'guayaco', 'gaiac', 'cipres', 'driftwood',
  ],
  especiadas: [
    'pimienta', 'pink peppercorn', 'canela', 'cardamomo', 'jengibre', 'gengibre', 'nuez moscada', 'clavo',
    'azafran', 'especias', 'especia', 'notas especiadas', 'anis', 'cilantro', 'comino',
  ],
  frescas: [
    'menta', 'hierbabuena', 'lavanda', 'notas marinas', 'notas acuaticas', 'salida marina', 'agua de mar',
    'notas verdes', 'hojas verdes', 'te verde', 'pepino', 'bambu', 'salvia', 'romero', 'albahaca', 'posidonia',
  ],
};

const PATRONES_NOTAS: { grupo: GrupoNotas; rango: number; patron: RegExp }[] = (
  Object.keys(GRUPOS_NOTAS) as GrupoNotas[]
).flatMap((grupo) =>
  GRUPOS_NOTAS[grupo].map((clave, rango) => ({
    grupo,
    // Las primeras palabras de cada lista son las más representativas (se prefieren para el chip)
    rango,
    // Palabra completa (admite plural): 'lila' encuentra 'Lilas' pero 'rosa' no encuentra 'rosado'
    patron: new RegExp(`(?:^|[^a-z0-9])${clave.replace(/[-]/g, '\\-').replace(/ /g, '\\s+')}(?:s|es)?(?![a-z0-9])`),
  })),
);

/** Grupo de la nota y qué tan representativa es (0 = la más típica del grupo). */
function clasificarNota(nota: string): { grupo: GrupoNotas; rango: number } | null {
  const texto = normalizar(nota);
  let mejor: { grupo: GrupoNotas; rango: number } | null = null;
  let posicion = Infinity;
  for (const { grupo, rango, patron } of PATRONES_NOTAS) {
    const m = patron.exec(texto);
    if (m && m.index < posicion) {
      posicion = m.index;
      mejor = { grupo, rango };
    }
  }
  return mejor;
}

/** Grupo al que pertenece una nota, o null si no es de ninguno ('Almizcle', 'Cuero'...). */
export function grupoDeNota(nota: string): GrupoNotas | null {
  return clasificarNota(nota)?.grupo ?? null;
}

// ---------------------------------------------------------------------------
// Puntuación
// ---------------------------------------------------------------------------

/** Hay datos para el test si al menos 6 productos traen familia o notas. */
export function hayDatosSuficientes(productos: readonly ProductoTest[] | null | undefined): boolean {
  return (productos ?? []).filter((p) => normalizar(p.categoria) || normalizar(p.notasPrincipales)).length >= 6;
}

function enMinusculas(texto: string): string {
  return texto.toLocaleLowerCase('es');
}

function puntuar<T extends ProductoTest>(p: T, r: RespuestasTest): Recomendacion<T> {
  let puntaje = 0;
  const razones: string[] = [];
  const secundarias: string[] = [];
  const palabras = palabrasFamilia(p.categoria);
  const categoria = (p.categoria ?? '').trim();
  const tipo = concentracionDe(p);

  // 1. Ambiente → familia olfativa
  if (r.ambiente) {
    const claves = FAMILIAS_AMBIENTE[r.ambiente];
    if (tieneFamilia(palabras, claves)) {
      puntaje += 4;
      if (claves.some((c) => palabras[0].startsWith(c))) {
        puntaje += 1;
      }
      razones.push(`Familia ${enMinusculas(categoria)}`);
    }
  }

  // 2. Notas que le gustan
  if (r.notas.length) {
    const encontradas: { nota: string; grupo: GrupoNotas; rango: number }[] = [];
    for (const nota of notasDe(p.notasPrincipales)) {
      const c = clasificarNota(nota);
      if (c && r.notas.includes(c.grupo)) {
        encontradas.push({ nota, ...c });
      }
    }
    if (encontradas.length) {
      const grupos = new Set(encontradas.map((x) => x.grupo));
      puntaje += Math.min(6, grupos.size * 2 + (encontradas.length - grupos.size) * 0.75);
      // Un chip por grupo (la nota más representativa), máximo 2, en el orden en que eligió los grupos
      r.notas
        .filter((g) => grupos.has(g))
        .slice(0, 2)
        .forEach((g) => {
          const mejor = encontradas.filter((x) => x.grupo === g).sort((a, b) => a.rango - b.rango)[0];
          razones.push(`Tiene ${enMinusculas(mejor.nota)}`);
        });
    }
  }

  // 3. Momento de uso → familias e intensidad afines
  if (r.momento) {
    const regla = MOMENTOS[r.momento];
    const porFamilia = Math.max(
      0,
      ...regla.familias.filter(([clave]) => palabras.some((pal) => pal.startsWith(clave))).map(([, pts]) => pts),
    );
    const porTipo = tipo ? regla.tipos[tipo] ?? 0 : 0;
    puntaje += porFamilia + porTipo;
    if (porFamilia >= 1.5) {
      secundarias.push(regla.razon);
    }
  }

  // 4. Intensidad → concentración
  if (r.intensidad && tipo) {
    const pts = INTENSIDADES[r.intensidad][tipo] ?? 0;
    puntaje += pts;
    const nombre = nombreConcentracion(p);
    if (pts >= 2.5 && nombre) {
      razones.push(nombre);
    }
  }

  // 5. Presupuesto
  const rango = r.presupuesto ? PRESUPUESTOS[r.presupuesto] : null;
  const precio = Number(p.precio) || 0;
  if (rango && (rango.min !== null || rango.max !== null) && precio > 0) {
    if (rango.max !== null && precio > rango.max) {
      puntaje -= Math.min(6, 2 + (precio - rango.max) / 500);
    } else if (rango.min !== null && precio < rango.min) {
      puntaje -= rango.min >= 3000 ? 2 : 1;
    } else {
      puntaje += 2;
      razones.push('Dentro de tu presupuesto');
    }
  }

  // 6. Sexo (el filtro ya quitó los del otro; aquí se premia a los que coinciden seguro)
  if ((r.sexo === 'F' || r.sexo === 'M') && sexoDe(p) === r.sexo) {
    puntaje += 1;
  }

  // 7. Calificación, si la API la manda
  const rating = Number(p.rating);
  if (rating >= 1 && rating <= 5) {
    puntaje += (rating - 3) * 0.4;
    if (rating >= 4) {
      secundarias.push('Muy bien valorada');
    }
  }

  return { producto: p, puntaje: Math.round(puntaje * 100) / 100, razones: [...razones, ...secundarias].slice(0, 5) };
}

function compararRecomendaciones(a: Recomendacion, b: Recomendacion): number {
  return (
    b.puntaje - a.puntaje ||
    (Number(b.producto.rating) || 0) - (Number(a.producto.rating) || 0) ||
    (Number(b.producto.anioLanzamiento) || 0) - (Number(a.producto.anioLanzamiento) || 0) ||
    a.producto.idProducto - b.producto.idProducto
  );
}

/** Toma los mejores sin repetir nombre y con máximo 2 por marca (si no alcanza, relaja lo de la marca). */
function diversificar<T extends ProductoTest>(lista: Recomendacion<T>[], cantidad: number): Recomendacion<T>[] {
  const elegidos: Recomendacion<T>[] = [];
  const nombres = new Set<string>();
  const porMarca = new Map<string, number>();

  const intentar = (rec: Recomendacion<T>, limitarMarca: boolean) => {
    const nombre = normalizar(rec.producto.nombre);
    const marca = normalizar(rec.producto.marca);
    if (nombres.has(nombre) || (limitarMarca && marca && (porMarca.get(marca) ?? 0) >= 2)) {
      return;
    }
    nombres.add(nombre);
    porMarca.set(marca, (porMarca.get(marca) ?? 0) + 1);
    elegidos.push(rec);
  };

  for (const rec of lista) {
    if (elegidos.length >= cantidad) break;
    intentar(rec, true);
  }
  for (const rec of lista) {
    if (elegidos.length >= cantidad) break;
    intentar(rec, false);
  }
  return elegidos.sort(compararRecomendaciones);
}

function familiaMasRepetida(recs: Recomendacion[]): string | null {
  const conteo = new Map<string, { texto: string; veces: number }>();
  for (const rec of recs) {
    const texto = (rec.producto.categoria ?? '').trim();
    const clave = normalizar(texto);
    if (!clave) continue;
    const actual = conteo.get(clave);
    conteo.set(clave, { texto: actual?.texto ?? texto, veces: (actual?.veces ?? 0) + 1 });
  }
  let mejor: { texto: string; veces: number } | null = null;
  // Map conserva el orden de inserción: en empate gana la de la recomendación mejor ubicada
  for (const v of conteo.values()) {
    if (!mejor || v.veces > mejor.veces) {
      mejor = v;
    }
  }
  return mejor?.texto ?? null;
}

/** Puntúa todos los productos y devuelve los `cantidad` mejores con sus razones. */
export function recomendar<T extends ProductoTest>(
  productos: readonly T[],
  respuestas: RespuestasTest,
  cantidad = 6,
): ResultadoMotor<T> {
  const sexo = respuestas.sexo === 'F' || respuestas.sexo === 'M' ? respuestas.sexo : null;

  const candidatos = productos.filter((p) => {
    if (!p || !p.nombre || !(Number(p.idProducto) > 0)) return false;
    const tipo = concentracionDe(p);
    if (tipo !== null && NO_PERFUMES.has(tipo)) return false;
    // Si el producto no dice su sexo no se descarta (la API puede no mandarlo)
    const s = sexoDe(p);
    return !sexo || !s || s === sexo;
  });

  const puntuados = candidatos.map((p) => puntuar(p, respuestas)).sort(compararRecomendaciones);
  const recomendaciones = diversificar(puntuados, cantidad);

  return {
    recomendaciones,
    familiaPrincipal: familiaMasRepetida(recomendaciones),
    candidatos: candidatos.length,
  };
}
