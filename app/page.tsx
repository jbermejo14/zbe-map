import type { Metadata } from 'next';
import { AdSlot } from '@/components/AdSlot';
import { SplitDashboard } from '@/components/SplitDashboard';
import { absoluteUrl, SECTION_NAME, SITE_NAME } from '@/lib/site';
import { SEO_CURRENT_YEAR } from '@/lib/seo';
import { fitDescription, fitTitle, socialMetadata } from '@/lib/seo-metadata';

const homeUrl = absoluteUrl('/');

const HOME_TITLE = fitTitle([
  `Zonas de bajas emisiones ${SEO_CURRENT_YEAR}: mapa y etiqueta DGT`,
  `Zonas de bajas emisiones (ZBE) ${SEO_CURRENT_YEAR}: mapa y etiqueta DGT`,
  `ZBE ${SEO_CURRENT_YEAR}: mapa y restricciones por etiqueta DGT`,
]);
const HOME_DESCRIPTION = fitDescription([
  `Consulta el mapa de todas las Zonas de Bajas Emisiones (ZBE) en España en ${SEO_CURRENT_YEAR}: restricciones por etiqueta DGT, horarios, multas y excepciones.`,
  'Comprueba si tu coche puede entrar en las ZBE de cada ciudad de España según su etiqueta DGT. Mapa interactivo, ordenanzas, multas y excepciones.',
]);

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: {
    canonical: homeUrl,
  },
  ...socialMetadata({
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    path: '/',
    imageAlt: `${SITE_NAME} · Zonas de Bajas Emisiones`,
  }),
};

export default function HomePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: `${SITE_NAME} · ${SECTION_NAME}`,
    url: homeUrl,
    applicationCategory: 'TravelApplication',
    operatingSystem: 'All',
    description:
      'Buscador visual y mapa interactivo con perímetros de Zonas de Bajas Emisiones en España. Consulta las restricciones para tu vehículo según su distintivo DGT.',
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero Headline */}
      <div className="text-center max-w-2xl mx-auto mb-6">
        <div className="tag tag-accent mb-3">
          <span>Perímetros ZBE actualizados a {SEO_CURRENT_YEAR}</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black text-fg tracking-tight">
          ¿Dónde puede circular tu coche?{' '}
          <span className="text-accent">
            Zonas ZBE España
          </span>
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-secondary leading-relaxed max-w-xl mx-auto">
          Elige la marca, el combustible y el año de tu coche y visualiza en el mapa el perímetro
          de cada Zona de Bajas Emisiones (ZBE), con horarios, condiciones de parking y multas.
        </p>
      </div>

      {/* Split Dashboard */}
      <SplitDashboard />

      <AdSlot />
    </div>
  );
}
