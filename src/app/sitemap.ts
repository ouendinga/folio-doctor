import type { MetadataRoute } from 'next';

const SITE = 'https://foliodoctor.alvarosolis.dev';

// El robots.txt declara este sitemap, así que tiene que existir de verdad.
// La herramienta es una sola página; lo demás son los textos legales.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE, changeFrequency: 'monthly', priority: 1 },
    { url: `${SITE}/aviso-legal`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE}/privacidad`, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
