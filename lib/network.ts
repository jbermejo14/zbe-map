import fs from 'node:fs';
import { BASE_PATH } from './site.ts';

/** Variable de entorno con la ruta absoluta de config/red-enlaces.json de ododex-sitio. */
export const NETWORK_FILE_VARIABLE = 'ODODEX_RED_ENLACES';

const NETWORK_FORMAT_VERSION = 1;

/** Sección (otra web) de la red de Ododex. */
export interface NetworkSection {
  ruta: string;
  nombre: string;
  descripcion: string;
}

export interface NetworkData {
  version: number;
  secciones: NetworkSection[];
  enlaces: Record<string, unknown>;
}

// El fichero pesa más de 1 MB: se lee una sola vez por ruta durante la compilación.
const networkCache = new Map<string, NetworkData>();

function networkFileError(filePath: string, reason: string): Error {
  return new Error(
    `El fichero de red de Ododex (${filePath}) no es válido: ${reason}. Regenéralo con npm run red en ododex-sitio.`,
  );
}

function parseNetwork(filePath: string, text: string): NetworkData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw networkFileError(filePath, 'no es JSON');
  }
  const data = raw as Partial<NetworkData> | null;
  if (data === null || typeof data !== 'object' || data.version !== NETWORK_FORMAT_VERSION) {
    throw networkFileError(filePath, `se esperaba version ${NETWORK_FORMAT_VERSION}`);
  }
  if (!Array.isArray(data.secciones) || typeof data.enlaces !== 'object' || data.enlaces === null) {
    throw networkFileError(filePath, 'faltan "secciones" o "enlaces"');
  }
  return data as NetworkData;
}

/**
 * Lee el JSON de la red (solo en compilación, usa fs) con caché por ruta.
 * Sin variable de entorno o sin fichero devuelve null: desarrollo local, sin enlaces de red.
 * Lanza Error si el JSON es inválido o su versión no es la 1.
 *
 * @param filePath Ruta alternativa; existe para las pruebas. Por defecto, la variable ODODEX_RED_ENLACES.
 */
export function loadNetwork(filePath: string | undefined = process.env[NETWORK_FILE_VARIABLE]): NetworkData | null {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const cached = networkCache.get(filePath);
  if (cached) return cached;
  const data = parseNetwork(filePath, fs.readFileSync(filePath, 'utf8'));
  networkCache.set(filePath, data);
  return data;
}

/** Secciones de la red sin la propia (para el pie). null si no hay red. */
export function getNetworkSections(ownRoute: string = BASE_PATH, filePath?: string): NetworkSection[] | null {
  const network = loadNetwork(filePath);
  if (network === null) return null;
  return network.secciones.filter((section) => section.ruta !== ownRoute);
}

/** Enlace de la red a otra sección (rutas desde la raíz del dominio, sin basePath). */
export interface NetworkLink {
  seccion: string;
  texto: string;
  href: string;
}

/** Clave de red de una ciudad: `${BASE_PATH}/${citySlug}` (BASE_PATH es "/es/zbe"). */
export function cityNetworkKey(citySlug: string): string {
  return `${BASE_PATH}/${citySlug}`;
}

function isNetworkLink(value: unknown): value is NetworkLink {
  if (typeof value !== 'object' || value === null) return false;
  const link = value as Record<string, unknown>;
  return typeof link.seccion === 'string' && typeof link.texto === 'string' && typeof link.href === 'string';
}

/**
 * Enlaces de red de una página. null si no hay red (sin variable o sin fichero);
 * lista vacía si la clave no existe. Lanza Error en español si la entrada de la
 * clave no es una lista de objetos con `seccion`, `texto` y `href` de tipo string.
 */
export function getNetworkLinks(pageKey: string, filePath?: string): NetworkLink[] | null {
  const network = loadNetwork(filePath);
  if (network === null) return null;
  if (!Object.hasOwn(network.enlaces, pageKey)) return [];
  const entry = network.enlaces[pageKey];
  if (!Array.isArray(entry) || !entry.every(isNetworkLink)) {
    throw new Error(
      `La entrada de red de Ododex para la clave "${pageKey}" no es válida: se esperaba una lista de objetos con seccion, texto y href de tipo texto. Regenera el fichero con npm run red en ododex-sitio.`,
    );
  }
  return entry;
}
