import { getNetworkLinks, cityNetworkKey } from '@/lib/network';

const NETWORK_LINKS_HEADING = 'En Ododex también';
const NETWORK_LINK_CLASS = 'text-accent hover:text-accent-hover underline font-medium';

interface NetworkLinksProps {
  citySlug: string;
}

/**
 * Bloque « En Ododex también » con enlaces a otras webs de la red para la ciudad.
 * Los destinos están fuera de basePath, por eso se usa `<a>` y no `next/link`.
 * No pinta nada si no hay red o no hay enlaces.
 */
export function NetworkLinks({ citySlug }: NetworkLinksProps) {
  const links = getNetworkLinks(cityNetworkKey(citySlug));
  if (!links || links.length === 0) return null;

  return (
    <div className="mb-8 rounded-2xl border border-line bg-elevated/60 p-6">
      <h2 className="text-xs font-bold uppercase tracking-wider text-secondary mb-3">{NETWORK_LINKS_HEADING}</h2>
      <ul className="space-y-2 text-sm">
        {links.map((link) => (
          <li key={link.href}>
            <a href={link.href} className={NETWORK_LINK_CLASS}>
              {link.texto}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
