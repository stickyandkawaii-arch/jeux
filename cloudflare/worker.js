const FIREBASE_AUTH_HOST = 'gen-lang-client-0395852773.firebaseapp.com';

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function extractSumupProductsFromHtml(html, sourceUrl) {
  const found = [];
  const seenNames = new Set();
  const toCents = (val) => {
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val > 500 && Number.isInteger(val) ? Math.round(val) : Math.round(val * 100);
    }
    const cleaned = String(val || '').replace(/[^\d.,]/g, '').replace(',', '.');
    const n = parseFloat(cleaned);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
  };
  const resolveImg = (rawImg) => {
    if (!rawImg) return '';
    try {
      return new URL(rawImg, sourceUrl).toString();
    } catch (e) {
      return rawImg;
    }
  };
  const pushCandidate = (cand) => {
    const name = String(cand?.name || '').trim();
    if (!name || seenNames.has(name.toLowerCase())) return;
    seenNames.add(name.toLowerCase());
    found.push({
      name,
      description: String(cand?.description || '').trim(),
      priceCents: toCents(cand?.priceCents ?? cand?.price ?? 0),
      imageUrl: resolveImg(String(cand?.imageUrl || cand?.image || '')),
      sumupSourceUrl: cand?.url ? resolveImg(String(cand.url)) : sourceUrl,
    });
  };

  const jsonLdMatches = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const m of jsonLdMatches) {
    try {
      const parsed = JSON.parse(m[1]);
      const nodes = Array.isArray(parsed) ? parsed : [parsed];
      for (const node of nodes) {
        if (node?.['@type'] === 'Product') {
          const offer = Array.isArray(node.offers) ? node.offers[0] : node.offers;
          const img = Array.isArray(node.image) ? node.image[0] : node.image;
          pushCandidate({
            name: node.name,
            description: node.description,
            price: offer?.price,
            image: typeof img === 'string' ? img : img?.url,
            url: offer?.url || node.url || sourceUrl,
          });
        } else if (node?.['@type'] === 'ItemList' && Array.isArray(node.itemListElement)) {
          for (const el of node.itemListElement) {
            const item = el?.item || el;
            if (item?.name) {
              const offer = Array.isArray(item.offers) ? item.offers[0] : item.offers;
              const img = Array.isArray(item.image) ? item.image[0] : item.image;
              pushCandidate({
                name: item.name,
                description: item.description,
                price: offer?.price,
                image: typeof img === 'string' ? img : img?.url,
                url: item.url || sourceUrl,
              });
            }
          }
        }
      }
    } catch (e) {}
  }

  if (found.length === 0) {
    const getMeta = (prop) => {
      const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
      const revRe = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
      return (html.match(re)?.[1] || html.match(revRe)?.[1] || '').trim();
    };
    const ogTitle = getMeta('og:title') || html.match(/<title>([^<]+)<\/title>/i)?.[1] || '';
    const ogDesc = getMeta('og:description') || getMeta('description');
    const ogImg = getMeta('og:image');
    const ogPrice = getMeta('product:price:amount') || getMeta('og:price:amount');
    if (ogTitle && (ogPrice || ogImg)) {
      pushCandidate({
        name: ogTitle.replace(/\s*\|\s*Sticky.*$/i, '').trim(),
        description: ogDesc,
        price: ogPrice,
        image: ogImg,
        url: sourceUrl,
      });
    }
  }

  const linkMatches = html.matchAll(/href=["']([^"']*\/(?:produit|product|products|produits)\/[^"'#?]+)["']/gi);
  const productUrls = new Set();
  for (const lm of linkMatches) {
    try {
      productUrls.add(new URL(lm[1], sourceUrl).toString());
    } catch (e) {}
  }

  return { items: found, discoveredLinks: Array.from(productUrls).slice(0, 60) };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // SumUp API & Importer endpoints inside Cloudflare Worker
    if (url.pathname === '/api/sumup/status' && request.method === 'GET') {
      const apiKey = (env.SUMUP_API_KEY || '').trim();
      const merchantCode = (env.SUMUP_MERCHANT_CODE || '').trim();
      const currency = (env.SUMUP_CURRENCY || 'EUR').trim().toUpperCase();
      const isTestMode = env.SUMUP_TEST_MODE === 'true';
      const hasRealCredentials = Boolean(apiKey && merchantCode);
      return jsonResponse({
        configured: hasRealCredentials || isTestMode,
        hasRealCredentials,
        merchantCodeSet: Boolean(merchantCode),
        currency,
        testMode: isTestMode,
      });
    }

    if (url.pathname === '/api/sumup/checkout' && request.method === 'POST') {
      try {
        const apiKey = (env.SUMUP_API_KEY || '').trim();
        const merchantCode = (env.SUMUP_MERCHANT_CODE || '').trim();
        const defaultCurrency = (env.SUMUP_CURRENCY || 'EUR').trim().toUpperCase();
        const isTestMode = env.SUMUP_TEST_MODE === 'true';

        const body = await request.json();
        const amountCents = Number(body?.amountCents);
        if (!Number.isFinite(amountCents) || amountCents <= 0) {
          return jsonResponse({ success: false, error: 'Montant invalide.' }, 400);
        }

        const checkoutReference = String(body?.checkoutReference || body?.orderNumber || `SK-${Date.now()}`).slice(0, 90);

        // Official SumUp API Call (executes both in Production and with official SumUp Sandbox credentials)
        if (apiKey && merchantCode) {
          const sumupPayload = {
            checkout_reference: checkoutReference,
            amount: Number((amountCents / 100).toFixed(2)),
            currency: String(body?.currency || defaultCurrency).toUpperCase().slice(0, 3),
            merchant_code: merchantCode,
            description: String(body?.description || `Commande Sticky & Kawaii ${checkoutReference}`).slice(0, 250),
          };
          if (body?.returnUrl && typeof body.returnUrl === 'string') {
            sumupPayload.return_url = body.returnUrl;
          }

          const sumupRes = await fetch('https://api.sumup.com/v0.1/checkouts', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(sumupPayload),
          });
          const sumupData = await sumupRes.json().catch(() => ({}));
          if (!sumupRes.ok || !sumupData?.id) {
            return jsonResponse({
              success: false,
              error: sumupData?.message || sumupData?.error_message || 'Erreur communication avec l\'API officielle SumUp.',
            }, sumupRes.status || 502);
          }

          return jsonResponse({
            success: true,
            checkoutId: sumupData.id,
            checkoutReference: sumupData.checkout_reference || checkoutReference,
            status: sumupData.status || 'PENDING',
            testMode: isTestMode,
            isOfficialApi: true,
          });
        }

        // Fallback local simulation ONLY if no SumUp keys configured yet AND testMode is true
        if (isTestMode) {
          const testCheckoutId = `chk_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
          return jsonResponse({
            success: true,
            checkoutId: testCheckoutId,
            checkoutReference,
            status: 'PENDING',
            testMode: true,
            isOfficialApi: false,
          });
        }

        return jsonResponse({
          success: false,
          code: 'SUMUP_NOT_CONFIGURED',
          error: 'Les secrets Cloudflare SUMUP_API_KEY et SUMUP_MERCHANT_CODE ne sont pas configurés.',
        }, 503);
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur SumUp Worker.' }, 500);
      }
    }

    if (url.pathname === '/api/sumup/verify' && request.method === 'POST') {
      try {
        const body = await request.json();
        const checkoutId = String(body?.checkoutId || '').trim();
        if (!checkoutId) {
          return jsonResponse({ success: false, error: 'checkoutId manquant.' }, 400);
        }

        const isTestMode = env.SUMUP_TEST_MODE === 'true';
        const isLocalSimulation = checkoutId.startsWith('chk_test_');
        const apiKey = (env.SUMUP_API_KEY || '').trim();

        let checkoutData = {};
        let paid = false;
        let firstTx = null;

        if (isLocalSimulation) {
          paid = true;
          checkoutData = {
            status: 'PAID',
            amount: Number((body?.order?.totalCents || 1000) / 100),
            currency: body?.order?.currency || 'EUR',
            transaction_id: `tx_test_${Date.now()}`,
            transaction_code: `TEST-TR-${Math.floor(Math.random() * 90000 + 10000)}`,
          };
          firstTx = { id: checkoutData.transaction_id, transaction_code: checkoutData.transaction_code };
        } else {
          if (!apiKey) {
            return jsonResponse({
              success: false,
              code: 'SUMUP_NOT_CONFIGURED',
              error: 'Secret SUMUP_API_KEY manquant.',
            }, 503);
          }
          const sumupRes = await fetch(`https://api.sumup.com/v0.1/checkouts/${encodeURIComponent(checkoutId)}`, {
            headers: { Authorization: `Bearer ${apiKey}` },
          });
          checkoutData = await sumupRes.json().catch(() => ({}));
          if (!sumupRes.ok) {
            return jsonResponse({
              success: false,
              error: checkoutData?.message || 'Erreur vérification SumUp.',
            }, sumupRes.status || 502);
          }
          const status = String(checkoutData?.status || '').toUpperCase();
          paid = status === 'PAID';
          firstTx = Array.isArray(checkoutData?.transactions)
            ? checkoutData.transactions.find((t) => String(t?.status).toUpperCase() === 'SUCCESSFUL') || checkoutData.transactions[0]
            : null;
        }

        return jsonResponse({
          success: true,
          paid,
          status: checkoutData?.status || 'PENDING',
          transactionId: firstTx?.id || checkoutData?.transaction_id || null,
          transactionCode: firstTx?.transaction_code || checkoutData?.transaction_code || null,
          amount: checkoutData?.amount,
          currency: checkoutData?.currency,
          isTestOrder: isTestMode || isLocalSimulation,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur vérification SumUp.' }, 500);
      }
    }

    if (url.pathname === '/api/shop/import-sumup' && request.method === 'POST') {
      try {
        const body = await request.json();
        const rawUrl = String(body?.url || '').trim();
        if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
          return jsonResponse({ success: false, error: 'URL invalide.' }, 400);
        }
        const fetchPage = async (target) => {
          const r = await fetch(target, {
            headers: {
              'User-Agent': 'StickyKawaiiShopImporter/1.0',
              Accept: 'text/html,application/xhtml+xml',
            },
          });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.text();
        };
        const html = await fetchPage(rawUrl);
        const parsed = extractSumupProductsFromHtml(html, rawUrl);
        if (parsed.discoveredLinks.length > 0 && parsed.items.length <= 1) {
          const batchLinks = parsed.discoveredLinks.slice(0, 12);
          const subResults = await Promise.all(
            batchLinks.map(async (link) => {
              try {
                const subHtml = await fetchPage(link);
                return extractSumupProductsFromHtml(subHtml, link).items;
              } catch (e) {
                return [];
              }
            })
          );
          const seen = new Set(parsed.items.map((it) => it.name.toLowerCase()));
          subResults.flat().forEach((it) => {
            if (it?.name && !seen.has(it.name.toLowerCase())) {
              seen.add(it.name.toLowerCase());
              parsed.items.push(it);
            }
          });
        }
        return jsonResponse({
          success: true,
          items: parsed.items,
          discoveredLinks: parsed.discoveredLinks,
        });
      } catch (err) {
        return jsonResponse({
          success: false,
          error: `Impossible de lire cette page (${err?.message || 'erreur réseau'}).`,
        }, 500);
      }
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ ok: false, staticHost: true }, 404);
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
