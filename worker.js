export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/index.html') {
      const assetReq = new Request(url.toString(), { method: 'GET' });
      const res = await env.ASSETS.fetch(assetReq);
      let html = await res.text();
      // Force browsers to fetch fresh font files (cache-bust) so Android
      // devices that cached the old (broken) fonts download the fixed ones.
      html = html.replace(/\.woff2\)/g, '.woff2?v=4)');
      return new Response(html, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store, no-cache, must-revalidate',
        },
      });
    }
    return env.ASSETS.fetch(request);
  }
};
