const FIREBASE_AUTH_HOST = 'gen-lang-client-0395852773.firebaseapp.com';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ ok: false, staticHost: true }), {
        status: 404,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    if (url.pathname.startsWith('/__/auth') || url.pathname.startsWith('/__/firebase')) {
      const upstreamUrl = new URL(url.toString());
      upstreamUrl.hostname = FIREBASE_AUTH_HOST;

      const headers = new Headers(request.headers);
      headers.delete('host');

      const init = {
        method: request.method,
        headers,
        redirect: 'manual',
      };

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        init.body = request.body;
      }

      const upstreamRes = await fetch(upstreamUrl.toString(), init);

      if ([301, 302, 303, 307, 308].includes(upstreamRes.status)) {
        const location = upstreamRes.headers.get('Location');
        if (location) {
          try {
            const redirectedUrl = new URL(location, upstreamUrl);
            if (redirectedUrl.hostname === FIREBASE_AUTH_HOST) {
              redirectedUrl.hostname = url.hostname;
              const newHeaders = new Headers(upstreamRes.headers);
              newHeaders.set('Location', redirectedUrl.toString());
              return new Response(upstreamRes.body, {
                status: upstreamRes.status,
                statusText: upstreamRes.statusText,
                headers: newHeaders,
              });
            }
          } catch (e) {}
        }
      }

      return upstreamRes;
    }

    return env.ASSETS.fetch(request);
  },
};
