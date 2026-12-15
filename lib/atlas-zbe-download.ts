/**
 * Validación pura de los ficheros que publica Atlas ZBE (sin E/S ni red).
 * La descarga y la escritura viven en scripts/descargar-atlaszbe.ts.
 */

/** URL base de las versiones publicadas de Atlas ZBE. */
export const ATLAS_ZBE_BASE_URL = 'https://datos.atlaszbe.es/v1/';
/** Ficheros que se descargan, en el orden en que se validan. */
export const ATLAS_ZBE_FILES = ['meta.json', 'zonas.json', 'municipios.json'] as const;
export type AtlasZbeFile = (typeof ATLAS_ZBE_FILES)[number];

const EXPECTED_SCHEMA = 'v1';
/** Qué hacer ante un fallo de descarga o validación. */
export const RETRY_HINT = 'Vuelve a ejecutar npm run atlaszbe:descargar más tarde.';
/** Propiedad que contiene la lista en zonas.json y municipios.json. */
const LIST_PROPERTY: Record<'zonas.json' | 'municipios.json', string> = {
  'zonas.json': 'zonas',
  'municipios.json': 'municipios',
};

function fail(file: AtlasZbeFile, reason: string): never {
  throw new Error(`Atlas ZBE: ${file} no es válido: ${reason}. ${RETRY_HINT}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): boolean {
  return typeof value === 'string' && value.length > 0;
}

function isPositiveNumber(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function validateMeta(parsed: unknown): void {
  if (!isRecord(parsed)) fail('meta.json', 'se esperaba un objeto');
  if (parsed.schema !== EXPECTED_SCHEMA) {
    fail('meta.json', `schema es ${JSON.stringify(parsed.schema)} y se esperaba "${EXPECTED_SCHEMA}"`);
  }
  if (!isNonEmptyString(parsed.dataVersion) || !isNonEmptyString(parsed.generatedAt)) {
    fail('meta.json', 'dataVersion y generatedAt deben ser cadenas no vacías');
  }
  const counts = parsed.counts;
  if (!isRecord(counts) || !isPositiveNumber(counts.zones) || !isPositiveNumber(counts.municipalities)) {
    fail('meta.json', 'counts.zones y counts.municipalities deben ser números mayores que 0');
  }
}

/** Propiedad identificadora que debe tener cada elemento de la lista. */
const IDENTIFIER_PROPERTY: Record<'zonas.json' | 'municipios.json', string> = {
  'zonas.json': 'id',
  'municipios.json': 'ine',
};

function validateList(file: 'zonas.json' | 'municipios.json', parsed: unknown): void {
  const property = LIST_PROPERTY[file];
  const list = isRecord(parsed) ? parsed[property] : undefined;
  if (!Array.isArray(list) || list.length === 0) {
    fail(file, `la propiedad "${property}" debe ser una lista no vacía`);
  }
  const identifier = IDENTIFIER_PROPERTY[file];
  const badIndex = list.findIndex((item) => !isRecord(item) || typeof item[identifier] !== 'string');
  if (badIndex !== -1) {
    fail(file, `el elemento ${badIndex} de "${property}" debe ser un objeto con "${identifier}" de tipo texto`);
  }
}

/** Lanza Error con el fichero y el motivo si `content` (texto JSON) no es una versión válida de ese fichero. Devuelve el JSON parseado. */
export function validateAtlasZbeFile(file: AtlasZbeFile, content: string): unknown {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    fail(file, `JSON ilegible (${error instanceof Error ? error.message : String(error)})`);
  }
  if (file === 'meta.json') validateMeta(parsed);
  else validateList(file, parsed);
  return parsed;
}

function listLength(parsed: unknown, property: string): number {
  const list = isRecord(parsed) ? parsed[property] : undefined;
  return Array.isArray(list) ? list.length : -1;
}

/** Lanza Error si los recuentos de meta.json no coinciden con la longitud de las listas de zonas.json y municipios.json. */
export function validateAtlasZbeConsistency(meta: unknown, zonas: unknown, municipios: unknown): void {
  const counts = isRecord(meta) && isRecord(meta.counts) ? meta.counts : {};
  const zonesLength = listLength(zonas, LIST_PROPERTY['zonas.json']);
  const municipalitiesLength = listLength(municipios, LIST_PROPERTY['municipios.json']);
  if (counts.zones !== zonesLength) {
    fail('meta.json', `counts.zones es ${counts.zones} pero zonas.json tiene ${zonesLength} zonas`);
  }
  if (counts.municipalities !== municipalitiesLength) {
    fail('meta.json', `counts.municipalities es ${counts.municipalities} pero municipios.json tiene ${municipalitiesLength} municipios`);
  }
}
