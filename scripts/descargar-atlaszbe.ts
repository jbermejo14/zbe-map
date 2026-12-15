/**
 * Descarga la última versión de Atlas ZBE (meta.json, zonas.json y municipios.json) a data/atlaszbe/.
 *
 * Uso: npx tsx scripts/descargar-atlaszbe.ts [--destino carpeta]
 * (npm run atlaszbe:descargar). `--destino` cambia la carpeta de escritura (por defecto data/atlaszbe/).
 *
 * Valida los tres ficheros antes de escribir nada; los escribe a temporales y los renombra al final,
 * de modo que se actualizan los tres o ninguno. No toca ATRIBUCION.md ni LICENSE-DbCL.
 * Después hay que ejecutar npm run atlaszbe:import y npm run perimeters:import (npm run atlaszbe:actualizar).
 */
import fs from 'node:fs';
import path from 'node:path';
import { ATLAS_ZBE_BASE_URL, ATLAS_ZBE_FILES, RETRY_HINT, validateAtlasZbeConsistency, validateAtlasZbeFile } from '../lib/atlas-zbe-download.ts';
import type { AtlasZbeFile } from '../lib/atlas-zbe-download.ts';

const DEFAULT_DIRECTORY = path.join(process.cwd(), 'data/atlaszbe');
const DESTINATION_ARGUMENT = '--destino';
const HTTP_OK = 200;
const TEMPORARY_SUFFIX = '.descarga.tmp';
const PREVIOUS_SUFFIX = '.anterior';
const DOWNLOAD_TIMEOUT_MS = 60_000;

function destinationDirectory(): string {
  const index = process.argv.indexOf(DESTINATION_ARGUMENT);
  if (index === -1) return DEFAULT_DIRECTORY;
  const value = process.argv[index + 1];
  if (!value) throw new Error(`Falta la carpeta después de ${DESTINATION_ARGUMENT}.`);
  return path.resolve(value);
}

async function downloadText(file: AtlasZbeFile): Promise<string> {
  const url = new URL(file, ATLAS_ZBE_BASE_URL).toString();
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  } catch (error) {
    throw new Error(`No se pudo descargar ${url}: ${error instanceof Error ? error.message : String(error)}. ${RETRY_HINT}`);
  }
  if (response.status !== HTTP_OK) {
    throw new Error(`${url} respondió HTTP ${response.status} (se esperaba ${HTTP_OK}). ${RETRY_HINT}`);
  }
  return response.text();
}

async function downloadAndValidate(): Promise<{ contents: Map<AtlasZbeFile, string>; meta: Record<string, unknown> }> {
  const contents = new Map<AtlasZbeFile, string>();
  const parsedFiles = new Map<AtlasZbeFile, unknown>();
  for (const file of ATLAS_ZBE_FILES) {
    const text = await downloadText(file);
    const parsed = validateAtlasZbeFile(file, text);
    parsedFiles.set(file, parsed);
    contents.set(file, text);
  }
  validateAtlasZbeConsistency(parsedFiles.get('meta.json'), parsedFiles.get('zonas.json'), parsedFiles.get('municipios.json'));
  return { contents, meta: parsedFiles.get('meta.json') as Record<string, unknown> };
}

function removeIfPresent(filePath: string): void {
  fs.rmSync(filePath, { force: true });
}

function backupCurrent(directory: string, files: readonly AtlasZbeFile[]): AtlasZbeFile[] {
  const backedUp: AtlasZbeFile[] = [];
  for (const file of files) {
    const current = path.join(directory, file);
    if (!fs.existsSync(current)) continue;
    fs.copyFileSync(current, current + PREVIOUS_SUFFIX);
    backedUp.push(file);
  }
  return backedUp;
}

function restoreBackup(directory: string, backedUp: readonly AtlasZbeFile[]): void {
  for (const file of backedUp) {
    fs.copyFileSync(path.join(directory, file + PREVIOUS_SUFFIX), path.join(directory, file));
  }
}

function renameAll(directory: string, files: readonly AtlasZbeFile[]): void {
  for (const file of files) {
    fs.renameSync(path.join(directory, file + TEMPORARY_SUFFIX), path.join(directory, file));
  }
}

/** Escribe los tres ficheros o ninguno: si un renombrado falla, restaura los vigentes desde .anterior y relanza el error. */
function writeAll(directory: string, contents: Map<AtlasZbeFile, string>): void {
  fs.mkdirSync(directory, { recursive: true });
  const files = [...contents.keys()];
  let backedUp: AtlasZbeFile[] = [];
  try {
    for (const [file, text] of contents) fs.writeFileSync(path.join(directory, file + TEMPORARY_SUFFIX), text);
    backedUp = backupCurrent(directory, files);
    try {
      renameAll(directory, files);
    } catch (error) {
      restoreBackup(directory, backedUp);
      throw error;
    }
  } finally {
    for (const file of files) {
      removeIfPresent(path.join(directory, file + TEMPORARY_SUFFIX));
      removeIfPresent(path.join(directory, file + PREVIOUS_SUFFIX));
    }
  }
}

async function main(): Promise<void> {
  const directory = destinationDirectory();
  const { contents, meta } = await downloadAndValidate();
  writeAll(directory, contents);
  console.log(`Atlas ZBE descargado en ${directory}: dataVersion ${meta.dataVersion}, generatedAt ${meta.generatedAt}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
