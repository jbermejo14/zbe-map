import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NETWORK_FILE_VARIABLE, cityNetworkKey, getNetworkLinks } from '../lib/network.ts';
import { NetworkLinks } from '../components/NetworkLinks.tsx';

const CITY_SLUG = 'malaga';
const EMPTY_CITY_SLUG = 'vacia';
const BAD_CITY_SLUG = 'rota';
const NOT_A_LIST_CITY_SLUG = 'no-lista';
const WRONG_TYPE_CITY_SLUG = 'tipo-erroneo';
const ITV_LINK = { seccion: '/es/itv', texto: 'Centros ITV en Málaga', href: '/es/itv/centros/malaga' };
const RADAR_LINK = { seccion: '/es/radares', texto: 'Radares DGT en Málaga', href: '/es/radares/malaga' };

const NETWORK = {
  version: 1,
  secciones: [],
  enlaces: {
    [cityNetworkKey(CITY_SLUG)]: [ITV_LINK, RADAR_LINK],
    [cityNetworkKey(EMPTY_CITY_SLUG)]: [],
    [cityNetworkKey(BAD_CITY_SLUG)]: [{ seccion: '/es/itv', texto: 'Sin href' }],
    [cityNetworkKey(NOT_A_LIST_CITY_SLUG)]: 'no-es-lista',
    [cityNetworkKey(WRONG_TYPE_CITY_SLUG)]: [{ seccion: '/es/itv', texto: 'Href numérico', href: 1 }],
  },
};

function temporaryNetworkFile(): string {
  const file = join(mkdtempSync(join(tmpdir(), 'network-links-')), 'red-enlaces.json');
  writeFileSync(file, JSON.stringify(NETWORK));
  return file;
}

function renderWithNetwork(citySlug: string, file: string | undefined): string {
  const previous = process.env[NETWORK_FILE_VARIABLE];
  if (file === undefined) delete process.env[NETWORK_FILE_VARIABLE];
  else process.env[NETWORK_FILE_VARIABLE] = file;
  try {
    return renderToStaticMarkup(<NetworkLinks citySlug={citySlug} />);
  } finally {
    if (previous === undefined) delete process.env[NETWORK_FILE_VARIABLE];
    else process.env[NETWORK_FILE_VARIABLE] = previous;
  }
}

test('cityNetworkKey une la base de la web y el slug', () => {
  assert.equal(cityNetworkKey('malaga'), '/es/zbe/malaga');
});

test('getNetworkLinks devuelve los enlaces, [] si la clave no existe y null sin fichero', () => {
  const file = temporaryNetworkFile();
  assert.deepEqual(getNetworkLinks(cityNetworkKey(CITY_SLUG), file), [ITV_LINK, RADAR_LINK]);
  assert.deepEqual(getNetworkLinks('/es/zbe/no-existe', file), []);
  assert.equal(getNetworkLinks(cityNetworkKey(CITY_SLUG), join(tmpdir(), 'no-existe-red.json')), null);
});

test('getNetworkLinks lanza un error en español con la clave si la entrada está mal formada', () => {
  const file = temporaryNetworkFile();
  assert.throws(() => getNetworkLinks(cityNetworkKey(BAD_CITY_SLUG), file), /"\/es\/zbe\/rota".*npm run red/);
  assert.throws(() => getNetworkLinks(cityNetworkKey(NOT_A_LIST_CITY_SLUG), file), /npm run red/);
  assert.throws(() => getNetworkLinks(cityNetworkKey(WRONG_TYPE_CITY_SLUG), file), /npm run red/);
});

test('NetworkLinks pinta el título y los enlaces con su href tal cual', () => {
  const html = renderWithNetwork(CITY_SLUG, temporaryNetworkFile());
  assert.match(html, /<h2[^>]*>En Ododex también<\/h2>/);
  assert.match(html, /<ul[^>]*>.*<li>.*<\/li>.*<\/ul>/s);
  assert.ok(html.includes(`href="${ITV_LINK.href}"`));
  assert.ok(html.includes(ITV_LINK.texto));
  assert.ok(html.includes(`href="${RADAR_LINK.href}"`));
  assert.ok(html.includes(RADAR_LINK.texto));
});

test('NetworkLinks no pinta nada con lista vacía ni sin red', () => {
  assert.equal(renderWithNetwork(EMPTY_CITY_SLUG, temporaryNetworkFile()), '');
  assert.equal(renderWithNetwork(CITY_SLUG, undefined), '');
});
