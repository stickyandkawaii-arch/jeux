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

function resolveSumupMode(env) {
  const rawTestMode = String(env.SUMUP_TEST_MODE ?? '').trim().toLowerCase();
  const prodKey = (env.SUMUP_API_KEY || '').trim();
  const prodMerchant = (env.SUMUP_MERCHANT_CODE || '').trim();
  const sandboxKey = (env.SUMUP_SANDBOX_API_KEY || '').trim();
  const sandboxMerchant = (env.SUMUP_SANDBOX_MERCHANT_CODE || '').trim();
  const currency = (env.SUMUP_CURRENCY || 'EUR').trim().toUpperCase();

  // Strict mode resolution: never fall back silently to live payments when test mode is enabled or ambiguous
  if (rawTestMode === 'true') {
    if (sandboxKey && sandboxMerchant) {
      return {
        mode: 'sumup_sandbox_api',
        testMode: true,
        safeTestGuaranteed: true,
        configured: true,
        hasRealCredentials: Boolean(prodKey && prodMerchant),
        hasSandboxCredentials: true,
        apiKey: sandboxKey,
        merchantCode: sandboxMerchant,
        currency,
      };
    }
    return {
      mode: 'sandbox_simulator',
      testMode: true,
      safeTestGuaranteed: true,
      configured: true,
      hasRealCredentials: Boolean(prodKey && prodMerchant),
      hasSandboxCredentials: false,
      apiKey: '',
      merchantCode: '',
      currency,
    };
  }

  if (rawTestMode === 'false') {
    const hasLive = Boolean(prodKey && prodMerchant);
    return {
      mode: hasLive ? 'live' : 'blocked',
      testMode: false,
      safeTestGuaranteed: false,
      configured: hasLive,
      hasRealCredentials: hasLive,
      hasSandboxCredentials: Boolean(sandboxKey && sandboxMerchant),
      apiKey: prodKey,
      merchantCode: prodMerchant,
      currency,
      blockReason: hasLive
        ? null
        : 'Mode production actif mais SUMUP_API_KEY ou SUMUP_MERCHANT_CODE manquant.',
    };
  }

  // Ambiguous / missing SUMUP_TEST_MODE: block payments rather than risking accidental live charges
  return {
    mode: 'blocked',
    testMode: false,
    safeTestGuaranteed: false,
    configured: false,
    hasRealCredentials: Boolean(prodKey && prodMerchant),
    hasSandboxCredentials: Boolean(sandboxKey && sandboxMerchant),
    apiKey: '',
    merchantCode: '',
    currency,
    blockReason:
      'Variable SUMUP_TEST_MODE absente ou invalide (doit être "true" ou "false"). Paiement bloqué par sécurité.',
  };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendEmailViaBrevo(env, { to, subject, text, replyTo }) {
  const brevoKey = (env.BREVO_API_KEY || '').trim();
  if (!brevoKey || !to) {
    return { delivered: false, reason: 'BREVO_NOT_CONFIGURED' };
  }
  const senderEmail = (env.MAIL_FROM_EMAIL || 'contact@stickyandkawaii.eu').trim();
  const senderName = (env.MAIL_FROM_NAME || 'Boutique Sticky & Kawaii').trim();
  const recipients = (Array.isArray(to) ? to : [to])
    .map((e) => String(e || '').trim())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    .map((email) => ({ email }));
  if (recipients.length === 0) {
    return { delivered: false, reason: 'INVALID_RECIPIENT' };
  }

  const htmlContent = `<div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; padding: 24px; border: 1px solid #E5DDD0; border-radius: 16px; background: #FAF7F2; color: #1E1B18; line-height: 1.6;">
    <p style="font-size: 12px; font-weight: bold; color: #C83E4D; margin: 0 0 12px 0;">Sticky &amp; Kawaii</p>
    <div style="background: #FFFFFF; border: 1px solid #E5DDD0; border-radius: 12px; padding: 18px; white-space: pre-wrap; font-size: 14px;">${escapeHtml(text).replace(/\n/g, '<br />')}</div>
  </div>`;

  const payload = {
    sender: { name: senderName, email: senderEmail },
    to: recipients,
    subject: String(subject || 'Sticky & Kawaii').slice(0, 220),
    htmlContent,
    textContent: String(text || ''),
  };
  if (replyTo && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(replyTo).trim())) {
    payload.replyTo = { email: String(replyTo).trim() };
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': brevoKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { delivered: false, reason: `BREVO_HTTP_${res.status}`, detail: errText.slice(0, 300) };
  }
  return { delivered: true, provider: 'brevo' };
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

    // 1. SumUp Payment Status
    if (url.pathname === '/api/sumup/status' && request.method === 'GET') {
      const cfg = resolveSumupMode(env);
      return jsonResponse({
        configured: cfg.configured,
        mode: cfg.mode,
        testMode: cfg.testMode,
        safeTestGuaranteed: cfg.safeTestGuaranteed,
        hasRealCredentials: cfg.hasRealCredentials,
        hasSandboxCredentials: cfg.hasSandboxCredentials,
        merchantCodeSet: Boolean((env.SUMUP_MERCHANT_CODE || '').trim()),
        currency: cfg.currency,
        blockReason: cfg.blockReason || null,
        brevoConfigured: Boolean((env.BREVO_API_KEY || '').trim()),
      });
    }

    // 2. SumUp Checkout Creation (Strictly isolated in Test Mode!)
    if (url.pathname === '/api/sumup/checkout' && request.method === 'POST') {
      try {
        const cfg = resolveSumupMode(env);
        if (cfg.mode === 'blocked') {
          return jsonResponse(
            {
              success: false,
              code: 'PAYMENT_BLOCKED',
              error: cfg.blockReason || 'Configuration SumUp invalide. Paiement bloqué par sécurité.',
            },
            503
          );
        }

        const body = await request.json();
        const amountCents = Number(body?.amountCents);
        if (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > 5000000) {
          return jsonResponse({ success: false, error: 'Montant de commande invalide.' }, 400);
        }

        const checkoutReference = String(
          body?.checkoutReference || body?.orderNumber || `SK-${Date.now()}`
        ).slice(0, 90);

        // SAFE SANDBOX SIMULATOR: Never calls production SumUp API when SUMUP_TEST_MODE=true without explicit Sandbox credentials
        if (cfg.mode === 'sandbox_simulator') {
          const testCheckoutId = `chk_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
          return jsonResponse({
            success: true,
            checkoutId: testCheckoutId,
            checkoutReference,
            status: 'PENDING',
            mode: 'sandbox_simulator',
            testMode: true,
            safeTestGuaranteed: true,
            isOfficialApi: false,
          });
        }

        // OFFICIAL SUMUP API CALL (either dedicated Sandbox credentials OR live mode when SUMUP_TEST_MODE=false)
        const sumupPayload = {
          checkout_reference: checkoutReference,
          amount: Number((amountCents / 100).toFixed(2)),
          currency: String(body?.currency || cfg.currency).toUpperCase().slice(0, 3),
          merchant_code: cfg.merchantCode,
          description: String(body?.description || `Commande Sticky & Kawaii ${checkoutReference}`).slice(0, 250),
        };
        if (body?.returnUrl && typeof body.returnUrl === 'string') {
          sumupPayload.return_url = body.returnUrl;
        }

        const sumupRes = await fetch('https://api.sumup.com/v0.1/checkouts', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(sumupPayload),
        });
        const sumupData = await sumupRes.json().catch(() => ({}));
        if (!sumupRes.ok || !sumupData?.id) {
          return jsonResponse(
            {
              success: false,
              error: sumupData?.message || sumupData?.error_message || 'Erreur communication avec SumUp.',
            },
            sumupRes.status || 502
          );
        }

        return jsonResponse({
          success: true,
          checkoutId: sumupData.id,
          checkoutReference: sumupData.checkout_reference || checkoutReference,
          status: sumupData.status || 'PENDING',
          mode: cfg.mode,
          testMode: cfg.testMode,
          safeTestGuaranteed: cfg.safeTestGuaranteed,
          isOfficialApi: true,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur SumUp Worker.' }, 500);
      }
    }

    // 3. SumUp Payment Verification (supports PAID / FAILED / CANCELLED simulation in Sandbox)
    if (url.pathname === '/api/sumup/verify' && request.method === 'POST') {
      try {
        const cfg = resolveSumupMode(env);
        const body = await request.json();
        const checkoutId = String(body?.checkoutId || '').trim();
        if (!checkoutId) {
          return jsonResponse({ success: false, error: 'checkoutId manquant.' }, 400);
        }

        const isLocalSimulation = checkoutId.startsWith('chk_test_');

        if (isLocalSimulation) {
          if (!cfg.testMode) {
            return jsonResponse(
              { success: false, error: 'Les paiements simulés sont désactivés hors mode test.' },
              403
            );
          }
          const outcome = String(body?.simulatedOutcome || 'PAID').toUpperCase();
          if (outcome === 'FAILED' || outcome === 'CANCELLED') {
            return jsonResponse({
              success: true,
              paid: false,
              status: outcome,
              isTestOrder: true,
              testModeType: 'sandbox_simulator',
            });
          }
          const txId = `tx_test_${Date.now()}`;
          const txCode = `TEST-TR-${Math.floor(Math.random() * 90000 + 10000)}`;
          return jsonResponse({
            success: true,
            paid: true,
            status: 'PAID',
            transactionId: txId,
            transactionCode: txCode,
            amount: Number((body?.order?.totalCents || 0) / 100),
            currency: body?.order?.currency || cfg.currency,
            isTestOrder: true,
            testModeType: 'sandbox_simulator',
          });
        }

        if (!cfg.apiKey) {
          return jsonResponse(
            {
              success: false,
              code: 'SUMUP_NOT_CONFIGURED',
              error: 'Clé API SumUp manquante pour vérifier cette transaction.',
            },
            503
          );
        }

        const sumupRes = await fetch(`https://api.sumup.com/v0.1/checkouts/${encodeURIComponent(checkoutId)}`, {
          headers: { Authorization: `Bearer ${cfg.apiKey}` },
        });
        const checkoutData = await sumupRes.json().catch(() => ({}));
        if (!sumupRes.ok) {
          return jsonResponse(
            {
              success: false,
              error: checkoutData?.message || 'Erreur vérification SumUp.',
            },
            sumupRes.status || 502
          );
        }
        const status = String(checkoutData?.status || '').toUpperCase();
        const paid = status === 'PAID';
        const firstTx = Array.isArray(checkoutData?.transactions)
          ? checkoutData.transactions.find((t) => String(t?.status).toUpperCase() === 'SUCCESSFUL') ||
            checkoutData.transactions[0]
          : null;

        return jsonResponse({
          success: true,
          paid,
          status: checkoutData?.status || 'PENDING',
          transactionId: firstTx?.id || checkoutData?.transaction_id || null,
          transactionCode: firstTx?.transaction_code || checkoutData?.transaction_code || null,
          amount: checkoutData?.amount,
          currency: checkoutData?.currency,
          isTestOrder: cfg.testMode,
          testModeType: cfg.testMode ? 'sumup_sandbox_api' : undefined,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur vérification SumUp.' }, 500);
      }
    }

    // 4. SumUp Refund Endpoint (Protected against double refunds and safe in test mode)
    if (url.pathname === '/api/sumup/refund' && request.method === 'POST') {
      try {
        const cfg = resolveSumupMode(env);
        const body = await request.json();
        const transactionId = String(body?.transactionId || '').trim();
        const amountCents = Number(body?.amountCents || 0);
        const maxRefundableCents = Number(body?.maxRefundableCents || amountCents);
        const isTestOrder = Boolean(body?.isTestOrder || cfg.testMode || transactionId.startsWith('tx_test_'));

        if (!Number.isFinite(amountCents) || amountCents <= 0) {
          return jsonResponse({ success: false, error: 'Montant de remboursement invalide.' }, 400);
        }
        if (Number.isFinite(maxRefundableCents) && amountCents > maxRefundableCents) {
          return jsonResponse(
            { success: false, error: 'Le montant dépasse le solde remboursable (protection anti double remboursement).' },
            400
          );
        }

        if (isTestOrder) {
          return jsonResponse({
            success: true,
            refundId: `ref_test_${Date.now()}`,
            status: 'simulated',
            amountCents,
            isTest: true,
          });
        }

        if (!transactionId) {
          return jsonResponse({ success: false, error: 'Identifiant de transaction SumUp manquant.' }, 400);
        }
        if (!cfg.apiKey) {
          return jsonResponse({ success: false, error: 'Clé API SumUp manquante pour le remboursement.' }, 503);
        }

        const refundRes = await fetch(
          `https://api.sumup.com/v0.1/me/refund/${encodeURIComponent(transactionId)}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cfg.apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ amount: Number((amountCents / 100).toFixed(2)) }),
          }
        );

        if (!refundRes.ok) {
          const errData = await refundRes.json().catch(() => ({}));
          return jsonResponse(
            {
              success: false,
              error: errData?.message || errData?.error_message || `Erreur remboursement SumUp (HTTP ${refundRes.status}).`,
            },
            refundRes.status
          );
        }

        return jsonResponse({
          success: true,
          refundId: `ref_sumup_${Date.now()}`,
          status: 'succeeded',
          amountCents,
          isTest: false,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur remboursement.' }, 500);
      }
    }

    // 5. Transactional Email via Brevo API (works natively on Cloudflare Workers!)
    if (url.pathname === '/api/shop/send-email' && request.method === 'POST') {
      try {
        const body = await request.json();
        const result = await sendEmailViaBrevo(env, {
          to: body?.to,
          subject: body?.subject,
          text: body?.text,
          replyTo: body?.replyTo,
        });
        return jsonResponse({ success: true, ...result });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur envoi e-mail.' }, 500);
      }
    }

    // 6. Optional Brevo Newsletter Sync
    if (url.pathname === '/api/shop/newsletter-sync' && request.method === 'POST') {
      try {
        const brevoKey = (env.BREVO_API_KEY || '').trim();
        const brevoListId = Number(env.BREVO_LIST_ID || 0);
        const body = await request.json();
        const email = String(body?.email || '').trim().toLowerCase();
        const action = String(body?.action || 'subscribe');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return jsonResponse({ success: false, error: 'E-mail invalide.' }, 400);
        }
        if (!brevoKey) {
          return jsonResponse({ success: true, synced: false, reason: 'BREVO_NOT_CONFIGURED' });
        }

        const payload = {
          email,
          updateEnabled: true,
          emailBlacklisted: action === 'unsubscribe',
          ...(body?.firstName ? { attributes: { PRENOM: String(body.firstName).slice(0, 80) } } : {}),
          ...(action === 'subscribe' && brevoListId > 0 ? { listIds: [brevoListId] } : {}),
          ...(action === 'unsubscribe' && brevoListId > 0 ? { unlinkListIds: [brevoListId] } : {}),
        };

        const r = await fetch('https://api.brevo.com/v3/contacts', {
          method: 'POST',
          headers: {
            'api-key': brevoKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
        });
        return jsonResponse({ success: true, synced: r.ok, status: r.status });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur sync Brevo.' }, 500);
      }
    }

    // 7. SumUp Product Page Importer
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
        return jsonResponse(
          {
            success: false,
            error: `Impossible de lire cette page (${err?.message || 'erreur réseau'}).`,
          },
          500
        );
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
