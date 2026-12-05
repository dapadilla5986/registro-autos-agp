/**
 * Detección de novedades que impiden operar con seguridad (regla ISO 1.4 del instructivo V1.00).
 * Coincidencia por palabras, con negaciones simples para no bloquear por "sin fuga" o "frenos ok".
 */
const RIESGOS: Array<{ raiz: string; etiqueta: string; negableConSin: boolean }> = [
  { raiz: 'freno', etiqueta: 'frenos', negableConSin: false },
  { raiz: 'fuga', etiqueta: 'fuga', negableConSin: true },
  { raiz: 'testigo', etiqueta: 'testigo encendido', negableConSin: true },
  { raiz: 'varado', etiqueta: 'vehículo varado', negableConSin: false },
  { raiz: 'humo', etiqueta: 'humo', negableConSin: true },
  { raiz: 'direcci', etiqueta: 'dirección', negableConSin: false },
  { raiz: 'recalent', etiqueta: 'recalentamiento', negableConSin: true },
  { raiz: 'sin soat', etiqueta: 'sin SOAT', negableConSin: false },
  { raiz: 'sin luces', etiqueta: 'sin luces', negableConSin: false },
  { raiz: 'llanta', etiqueta: 'llanta', negableConSin: false },
  { raiz: 'pinchad', etiqueta: 'llanta pinchada', negableConSin: false },
  { raiz: 'choque', etiqueta: 'choque', negableConSin: true },
  { raiz: 'accidente', etiqueta: 'accidente', negableConSin: true },
  { raiz: 'aceite', etiqueta: 'aceite', negableConSin: false },
];

const POSITIVOS = /^\s*(ok|bien|buen[oa]s?|normal(es)?|perfect[oa]s?|en buen estado|funcionando|sin novedad)\b/;
const NEGACION_PREVIA = /(sin|no hay|ning[uú]n[a]?)\s+(\w+\s+)?$/;

function normalizar(t: string) {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Devuelve las etiquetas de riesgo presentes en el texto (vacío si no hay ninguna). */
export function detectarRiesgos(texto?: string | null): string[] {
  if (!texto) return [];
  const t = normalizar(texto);
  const encontrados = new Set<string>();
  for (const r of RIESGOS) {
    const raiz = normalizar(r.raiz);
    let idx = t.indexOf(raiz);
    while (idx !== -1) {
      const antes = t.slice(Math.max(0, idx - 18), idx);
      // fin de la palabra encontrada y lo que sigue
      let fin = idx + raiz.length;
      while (fin < t.length && /[a-z]/.test(t[fin])) fin++;
      const despues = t.slice(fin, fin + 25);
      const negadoAntes = r.negableConSin && NEGACION_PREVIA.test(antes);
      const positivoDespues = POSITIVOS.test(despues);
      if (!negadoAntes && !positivoDespues) {
        encontrados.add(r.etiqueta);
        break;
      }
      idx = t.indexOf(raiz, idx + raiz.length);
    }
  }
  return [...encontrados];
}

/** Acepta AAAA-MM-DD o DD/MM/AAAA. Devuelve null si no se puede leer. */
export function parsearFecha(f?: string | null): Date | null {
  if (!f) return null;
  const s = f.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59, 59);
  return null;
}
