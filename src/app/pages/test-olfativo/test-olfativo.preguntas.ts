// Preguntas del test olfativo (una por pantalla). Los valores coinciden con los tipos del motor.
import { RespuestasTest } from './test-olfativo.motor';

export type ClavePregunta = 'sexo' | 'momento' | 'ambiente' | 'notas' | 'intensidad' | 'presupuesto';

export interface OpcionTest {
  valor: string;
  titulo: string;
  descripcion: string;
  /** Trazos SVG (atributo d) en una caja de 24×24. */
  icono: string[];
}

export interface PreguntaTest {
  clave: ClavePregunta;
  /** Nombre corto del paso ('Momento'). */
  etiqueta: string;
  titulo: string;
  ayuda: string;
  /** Selección múltiple (notas). */
  multiple?: boolean;
  opciones: OpcionTest[];
}

/** Círculo como trazo SVG, para dibujarlo con <path>. */
function circulo(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
}

const ONDA = (y: number) => `M3 ${y}c3-3 6 3 9 0s6 3 9 0`;

/** Moneda vista de lado (para apilarlas en presupuesto). */
const MONEDA = (y: number) => [`M5 ${y}a7 2.5 0 1 0 14 0a7 2.5 0 1 0 -14 0`, `M5 ${y}v2.5a7 2.5 0 0 0 14 0V${y}`];

export const PREGUNTAS: PreguntaTest[] = [
  {
    clave: 'sexo',
    etiqueta: 'Para quién',
    titulo: '¿Para quién es?',
    ayuda: 'Si es un regalo, piensa en la persona que lo va a llevar.',
    opciones: [
      { valor: 'F', titulo: 'Femenino', descripcion: 'Fragancias pensadas para ella', icono: [circulo(12, 9, 5), 'M12 14v7M9 18h6'] },
      { valor: 'M', titulo: 'Masculino', descripcion: 'Fragancias pensadas para él', icono: [circulo(10, 14, 5), 'M13.5 10.5 20 4M15 4h5v5'] },
      { valor: 'X', titulo: 'Me da igual', descripcion: 'Muéstrame de todo', icono: [circulo(9, 12, 5), circulo(15, 12, 5)] },
    ],
  },
  {
    clave: 'momento',
    etiqueta: 'Momento',
    titulo: '¿Cuándo la usarías?',
    ayuda: 'Cada momento pide una intensidad y un carácter distintos.',
    opciones: [
      {
        valor: 'dia', titulo: 'Día y oficina', descripcion: 'Discreta y luminosa, para el día a día',
        icono: [circulo(12, 12, 4), 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'],
      },
      { valor: 'noche', titulo: 'Noches y salidas', descripcion: 'Con presencia, para cenas y fiestas', icono: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z'] },
      {
        valor: 'especial', titulo: 'Ocasiones especiales', descripcion: 'Bodas, citas y momentos únicos',
        icono: ['M12 2c.5 5.5 2.5 7.5 8 8-5.5.5-7.5 2.5-8 8-.5-5.5-2.5-7.5-8-8 5.5-.5 7.5-2.5 8-8Z'],
      },
      { valor: 'todo', titulo: 'Todo el día', descripcion: 'Una firma versátil que te acompañe', icono: [circulo(12, 12, 9), 'M12 7v5l3 2'] },
    ],
  },
  {
    clave: 'ambiente',
    etiqueta: 'Ambiente',
    titulo: '¿Qué ambiente te atrae?',
    ayuda: 'Elige el que más se parezca a ti. Es lo que más pesa en el resultado.',
    opciones: [
      { valor: 'fresco', titulo: 'Fresco y limpio', descripcion: 'Cítricos, notas acuáticas y aromáticas', icono: ['M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z', 'M9 14.5a3 3 0 0 0 3 3'] },
      {
        valor: 'floral', titulo: 'Floral y romántico', descripcion: 'Rosas, jazmín y flores blancas',
        icono: [circulo(12, 7, 3), circulo(17, 12, 3), circulo(12, 17, 3), circulo(7, 12, 3), circulo(12, 12, 1.2)],
      },
      {
        valor: 'calido', titulo: 'Cálido y dulce', descripcion: 'Ámbar, vainilla y acordes orientales',
        icono: ['M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.2 3 2.5 3.5C11 9 11 6 12 3Z'],
      },
      { valor: 'amaderado', titulo: 'Elegante y amaderado', descripcion: 'Maderas, cuero, fougère y especias', icono: ['M12 3 6 12h3l-3 5h12l-3-5h3L12 3Z', 'M12 17v4'] },
    ],
  },
  {
    clave: 'notas',
    etiqueta: 'Notas',
    titulo: '¿Qué notas te gustan?',
    ayuda: 'Elige todas las que quieras, o ninguna si tienes dudas.',
    multiple: true,
    opciones: [
      { valor: 'citricas', titulo: 'Cítricas', descripcion: 'Bergamota, limón, mandarina, toronja', icono: [circulo(12, 12, 8), 'M12 4v16M4 12h16M6.3 6.3l11.4 11.4M17.7 6.3 6.3 17.7'] },
      { valor: 'florales', titulo: 'Florales', descripcion: 'Rosa, jazmín, lila, flor de azahar', icono: ['M12 21v-8', 'M7 4v4a5 5 0 0 0 10 0V4l-2.5 2L12 3 9.5 6 7 4Z', 'M12 17c-2-2-4-2-5-1 1 2 3 2 5 1Z'] },
      { valor: 'dulces', titulo: 'Dulces', descripcion: 'Vainilla, caramelo, praliné, haba tonka', icono: [circulo(12, 12, 4), 'M8.5 10 4 7v10l4.5-3M15.5 10 20 7v10l-4.5-3'] },
      { valor: 'amaderadas', titulo: 'Amaderadas', descripcion: 'Sándalo, cedro, vetiver, pachulí, oud', icono: [circulo(12, 12, 8.5), circulo(12, 12, 5), circulo(12, 12, 1.6)] },
      { valor: 'especiadas', titulo: 'Especiadas', descripcion: 'Pimienta, canela, cardamomo, jengibre', icono: ['M12 3l2.4 5.6L20 9.5l-4.3 3.9L17 19l-5-3-5 3 1.3-5.6L4 9.5l5.6-.9L12 3Z'] },
      { valor: 'frescas', titulo: 'Frescas', descripcion: 'Menta, lavanda, notas marinas y verdes', icono: ['M5 19c0-8 5-14 15-14 0 10-6 15-14 15', 'M5 19 13 11'] },
    ],
  },
  {
    clave: 'intensidad',
    etiqueta: 'Intensidad',
    titulo: '¿Qué intensidad prefieres?',
    ayuda: 'Cuánto se nota a tu alrededor y cuánto dura en la piel.',
    opciones: [
      { valor: 'suave', titulo: 'Suave', descripcion: 'Eau de Toilette y colonias: ligera y fresca', icono: [ONDA(12)] },
      { valor: 'media', titulo: 'Media', descripcion: 'Eau de Parfum: equilibrio y buena duración', icono: [ONDA(9), ONDA(15)] },
      { valor: 'intensa', titulo: 'Intensa', descripcion: 'Parfum y Eau de Parfum: estela profunda', icono: [ONDA(7), ONDA(12), ONDA(17)] },
    ],
  },
  {
    clave: 'presupuesto',
    etiqueta: 'Presupuesto',
    titulo: '¿Cuál es tu presupuesto?',
    ayuda: 'Precio por frasco, en lempiras.',
    opciones: [
      { valor: 'hasta1500', titulo: 'Hasta HNL 1,500', descripcion: 'Grandes clásicos a buen precio', icono: MONEDA(16) },
      { valor: '1500a3000', titulo: 'HNL 1,500 – 3,000', descripcion: 'Lo más buscado de la colección', icono: [...MONEDA(16), ...MONEDA(11)] },
      { valor: 'mas3000', titulo: 'Más de HNL 3,000', descripcion: 'Ediciones de lujo y de nicho', icono: [...MONEDA(16), ...MONEDA(11), ...MONEDA(6)] },
      {
        valor: 'sinlimite', titulo: 'Sin límite', descripcion: 'Lo importante es que me encante',
        icono: ['M12 12c-1.5-2-3-3.5-5-3.5a3.5 3.5 0 0 0 0 7c2 0 3.5-1.5 5-3.5s3-3.5 5-3.5a3.5 3.5 0 0 1 0 7c-2 0-3.5-1.5-5-3.5Z'],
      },
    ],
  },
];

/** Título de la opción elegida en una pregunta ('Noches y salidas'), o null. */
export function tituloOpcion(clave: ClavePregunta, valor: string | undefined): string | null {
  const pregunta = PREGUNTAS.find((p) => p.clave === clave);
  return pregunta?.opciones.find((o) => o.valor === valor)?.titulo ?? null;
}

/** Respuestas en texto para el resumen del resultado: ['Femenino', 'Noches y salidas', ...]. */
export function resumenRespuestas(r: RespuestasTest): string[] {
  const notas = r.notas.map((n) => tituloOpcion('notas', n)).filter((t): t is string => !!t);
  const textos = [
    r.sexo === 'X' ? 'Femenino o masculino' : tituloOpcion('sexo', r.sexo),
    tituloOpcion('momento', r.momento),
    tituloOpcion('ambiente', r.ambiente),
    notas.length ? `Notas ${unirConY(notas.map((n) => n.toLocaleLowerCase('es')))}` : null,
    r.intensidad ? `Estela ${tituloOpcion('intensidad', r.intensidad)?.toLocaleLowerCase('es')}` : null,
    tituloOpcion('presupuesto', r.presupuesto),
  ];
  return textos.filter((t): t is string => !!t);
}

/** ['a', 'b', 'c'] → 'a, b y c' */
export function unirConY(lista: string[]): string {
  if (lista.length <= 1) {
    return lista.join('');
  }
  return `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}`;
}
