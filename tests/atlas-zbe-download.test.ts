import assert from 'node:assert/strict';
import test from 'node:test';
import { ATLAS_ZBE_FILES, validateAtlasZbeConsistency, validateAtlasZbeFile } from '../lib/atlas-zbe-download.ts';

const validMeta = { schema: 'v1', dataVersion: '2026-12-15', generatedAt: '2026-12-15T03:00:00Z', counts: { zones: 5, municipalities: 3, osmZones: 1 } };
const meta = (override: object) => JSON.stringify({ ...validMeta, ...override });

test('meta.json válido pasa y devuelve el JSON parseado', () => {
  assert.deepEqual(validateAtlasZbeFile('meta.json', JSON.stringify(validMeta)), validMeta);
});

test('meta.json con schema distinto de v1 falla nombrando el fichero', () => {
  assert.throws(() => validateAtlasZbeFile('meta.json', meta({ schema: 'v2' })), /meta\.json.*schema/);
});

test('meta.json con counts a 0 o ausentes falla', () => {
  assert.throws(() => validateAtlasZbeFile('meta.json', meta({ counts: { zones: 0, municipalities: 3 } })), /meta\.json/);
  assert.throws(() => validateAtlasZbeFile('meta.json', meta({ counts: { zones: 4, municipalities: '3' } })), /meta\.json/);
  assert.throws(() => validateAtlasZbeFile('meta.json', meta({ counts: undefined })), /meta\.json/);
});

test('JSON roto falla nombrando el fichero', () => {
  for (const file of ATLAS_ZBE_FILES) {
    assert.throws(() => validateAtlasZbeFile(file, '{no es json'), new RegExp(file.replace('.', '\\.')));
  }
});

test('zonas.json y municipios.json válidos pasan', () => {
  assert.ok(validateAtlasZbeFile('zonas.json', JSON.stringify({ zonas: [{ id: 'z1' }] })));
  assert.ok(validateAtlasZbeFile('municipios.json', JSON.stringify({ municipios: [{ ine: '11001' }] })));
});

test('zonas.json y municipios.json vacíos o sin contenedor fallan', () => {
  assert.throws(() => validateAtlasZbeFile('zonas.json', JSON.stringify({ zonas: [] })), /zonas\.json/);
  assert.throws(() => validateAtlasZbeFile('municipios.json', JSON.stringify({ municipios: [] })), /municipios\.json/);
  assert.throws(() => validateAtlasZbeFile('zonas.json', '[]'), /zonas\.json/);
  assert.throws(() => validateAtlasZbeFile('municipios.json', JSON.stringify({ zonas: [{}] })), /municipios\.json/);
});

const validZones = { zonas: [{ id: 'z1' }, { id: 'z2' }, { id: 'z3' }, { id: 'z4' }, { id: 'z5' }] };
const validMunicipalities = { municipios: [{ ine: '1' }, { ine: '2' }, { ine: '3' }] };

test('consistencia: recuentos que coinciden pasan', () => {
  assert.doesNotThrow(() => validateAtlasZbeConsistency(validMeta, validZones, validMunicipalities));
});

test('consistencia: zonas que no coinciden fallan con los dos números', () => {
  const zones = { zonas: validZones.zonas.slice(0, 4) };
  assert.throws(() => validateAtlasZbeConsistency(validMeta, zones, validMunicipalities), /counts\.zones es 5.*tiene 4/);
});

test('consistencia: municipios que no coinciden fallan con los dos números', () => {
  const municipalities = { municipios: validMunicipalities.municipios.slice(0, 2) };
  assert.throws(() => validateAtlasZbeConsistency(validMeta, validZones, municipalities), /counts\.municipalities es 3.*tiene 2/);
});

test('zonas sin id o municipios sin ine fallan indicando el índice', () => {
  assert.throws(() => validateAtlasZbeFile('zonas.json', JSON.stringify({ zonas: [{ id: 'a' }, { nombre: 'b' }] })), /elemento 1/);
  assert.throws(() => validateAtlasZbeFile('zonas.json', JSON.stringify({ zonas: [{ id: 7 }] })), /elemento 0/);
  assert.throws(() => validateAtlasZbeFile('municipios.json', JSON.stringify({ municipios: [{ ine: 'a' }, null] })), /elemento 1/);
  assert.throws(() => validateAtlasZbeFile('municipios.json', JSON.stringify({ municipios: [{ id: 'a' }] })), /elemento 0.*ine/);
});

test('meta.json como array falla', () => {
  assert.throws(() => validateAtlasZbeFile('meta.json', '[]'), /meta\.json/);
});

test('meta.json con dataVersion o generatedAt vacíos o ausentes falla', () => {
  assert.throws(() => validateAtlasZbeFile('meta.json', meta({ dataVersion: '' })), /dataVersion/);
  assert.throws(() => validateAtlasZbeFile('meta.json', meta({ generatedAt: undefined })), /generatedAt/);
});

test('meta.json con counts negativos o NaN falla', () => {
  assert.throws(() => validateAtlasZbeFile('meta.json', meta({ counts: { zones: -1, municipalities: 3 } })), /meta\.json/);
  assert.throws(() => validateAtlasZbeFile('meta.json', meta({ counts: { zones: 4, municipalities: null } })), /meta\.json/);
});
