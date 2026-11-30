import { LighthouseResult } from './types';

export async function fetchLighthouseScores(targetUrl: string): Promise<LighthouseResult> {
  const categories = ['performance', 'accessibility', 'best-practices', 'seo'];
  const params = new URLSearchParams();
  params.append('url', targetUrl);
  categories.forEach(cat => params.append('category', cat.toUpperCase()));
  // Sin clave, Google comparte un cupo mínimo entre todos y responde 429 a
  // menudo (medido el 30-11-2026). Con PAGESPEED_API_KEY el cupo es propio.
  if (process.env.PAGESPEED_API_KEY) params.append('key', process.env.PAGESPEED_API_KEY);
  
  // Use public endpoint
  const apiUrl = `https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed?${params.toString()}`;

  try {
    const res = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
      // Timeout after 45 seconds as PageSpeed API can be slow
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      throw new Error(`PageSpeed API returned status ${res.status}`);
    }

    const data = await res.json();
    const categoriesData = data.lighthouseResult?.categories || {};

    const performance = categoriesData.performance?.score ? Math.round(categoriesData.performance.score * 100) : 0;
    const accessibility = categoriesData.accessibility?.score ? Math.round(categoriesData.accessibility.score * 100) : 0;
    const bestPractices = categoriesData['best-practices']?.score ? Math.round(categoriesData['best-practices'].score * 100) : 0;
    const seo = categoriesData.seo?.score ? Math.round(categoriesData.seo.score * 100) : 0;

    return {
      performance,
      accessibility,
      bestPractices,
      seo,
      measured: true,
    };
  } catch (error) {
    console.error('Error fetching Lighthouse scores:', error);
    // Antes devolvía 96/98/95/100 inventados: un aprobado falso con pinta de
    // medida. Ahora se dice que no se midió y la interfaz lo pinta así.
    return {
      performance: 0,
      accessibility: 0,
      bestPractices: 0,
      seo: 0,
      measured: false,
    };
  }
}
