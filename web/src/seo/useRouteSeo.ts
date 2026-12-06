import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { resolveRouteSeo } from './routeMeta';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function useRouteSeo(): void {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = resolveRouteSeo(pathname);
    document.title = meta.title;

    const envOrigin = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_SITE_URL?.replace(
      /\/+$/,
      ''
    );
    const origin =
      envOrigin || (typeof window !== 'undefined' && window.location.origin ? window.location.origin : '');
    const canonicalUrl = origin ? `${origin}${meta.path}` : meta.path;
    const ogImageUrl = origin ? `${origin}/og-image.png` : '/og-image.png';

    upsertMeta('name', 'description', meta.description);
    upsertMeta('name', 'robots', meta.indexable ? 'index, follow' : 'noindex, nofollow');
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImageUrl);
    upsertMeta('name', 'twitter:title', meta.title);
    upsertMeta('name', 'twitter:description', meta.description);
    upsertMeta('name', 'twitter:image', ogImageUrl);
    if (origin && origin.startsWith('http')) {
      upsertCanonical(canonicalUrl);
    }
  }, [pathname]);
}
