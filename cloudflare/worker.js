const FIREBASE_PROJECT_ID = 'gen-lang-client-0395852773';
const FIREBASE_DATABASE_ID = 'ai-studio-jeux-caf087c0-bd21-4faf-8979-962a62722239';
const FIREBASE_AUTH_HOST = `${FIREBASE_PROJECT_ID}.firebaseapp.com`;
const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIREBASE_DATABASE_ID}/documents`;

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

// =========================================================================
// FIRESTORE REST VALUE DECODER / ENCODER (zero dependencies)
// =========================================================================
function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return Date.parse(val.timestampValue) || 0;
  if ('arrayValue' in val) {
    const arr = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return arr.map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out = {};
    for (const [k, v] of Object.entries(fields)) {
      const decoded = decodeFirestoreValue(v);
      if (decoded !== undefined) out[k] = decoded;
    }
    if (typeof out._fs_nested_array_ === 'string') {
      try {
        return JSON.parse(out._fs_nested_array_);
      } catch {
        return out._fs_nested_array_;
      }
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc(docJson) {
  if (!docJson || !docJson.fields) return null;
  const out = {};
  for (const [k, v] of Object.entries(docJson.fields)) {
    const decoded = decodeFirestoreValue(v);
    if (decoded !== undefined) out[k] = decoded;
  }
  return out;
}

function encodeFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => encodeFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = encodeFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

async function fetchPublicFirestoreCollection(collectionName, bearerToken) {
  try {
    const headers = {};
    if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
    const res = await fetch(`${FIRESTORE_REST_BASE}/${collectionName}?pageSize=200`, { headers });
    if (!res.ok) return [];
    const json = await res.json().catch(() => ({}));
    const docs = Array.isArray(json?.documents) ? json.documents : [];
    return docs.map((d) => decodeFirestoreDoc(d)).filter(Boolean);
  } catch {
    return [];
  }
}

async function fetchPublicFirestoreDoc(collectionName, docId, bearerToken) {
  try {
    const headers = {};
    if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
    const res = await fetch(`${FIRESTORE_REST_BASE}/${collectionName}/${encodeURIComponent(docId)}`, { headers });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    return decodeFirestoreDoc(json);
  } catch {
    return null;
  }
}

async function patchFirestoreDoc(collectionName, docId, data, bearerToken) {
  if (!bearerToken) return false;
  const fields = {};
  const maskParams = [];
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = encodeFirestoreValue(v);
      maskParams.push(`updateMask.fieldPaths=${encodeURIComponent(k)}`);
    }
  }
  const res = await fetch(
    `${FIRESTORE_REST_BASE}/${collectionName}/${encodeURIComponent(docId)}?${maskParams.join('&')}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fields }),
    }
  );
  return res.ok;
}

// Optional Service Account OAuth2 JWT for Cron Triggers (zero paid add-ons)
async function getFirestoreServiceAccessToken(env) {
  const clientEmail = String(env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKeyPem = String(env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (!clientEmail || !privateKeyPem) return null;

  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const enc = new TextEncoder();
    const b64url = (input) => {
      const bytes = typeof input === 'string' ? enc.encode(input) : new Uint8Array(input);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    };
    const headerB64 = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claimB64 = b64url(
      JSON.stringify({
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );
    const unsigned = `${headerB64}.${claimB64}`;

    const pemBody = privateKeyPem
      .replace(/-----BEGIN PRIVATE KEY-----/g, '')
      .replace(/-----END PRIVATE KEY-----/g, '')
      .replace(/\s+/g, '');
    const keyBin = atob(pemBody);
    const keyBuf = new Uint8Array(keyBin.length);
    for (let i = 0; i < keyBin.length; i++) keyBuf[i] = keyBin.charCodeAt(i);

    const cryptoKey = await crypto.subtle.importKey(
      'pkcs8',
      keyBuf.buffer,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, enc.encode(unsigned));
    const jwt = `${unsigned}.${b64url(sig)}`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${encodeURIComponent(jwt)}`,
    });
    const tokenJson = await tokenRes.json().catch(() => ({}));
    return tokenJson?.access_token || null;
  } catch {
    return null;
  }
}

// =========================================================================
// SUMUP MODE & SECURITY EVALUATION (Strict Test/Sandbox isolation — §15)
// =========================================================================
function evaluateSumupConfig(env) {
  const rawTestMode = String(env.SUMUP_TEST_MODE ?? '').trim().toLowerCase();
  const currency = String(env.SUMUP_CURRENCY || 'EUR').trim().toUpperCase() || 'EUR';
  const liveApiKey = String(env.SUMUP_API_KEY || '').trim();
  const liveMerchantCode = String(env.SUMUP_MERCHANT_CODE || '').trim();
  const sandboxApiKey = String(env.SUMUP_SANDBOX_API_KEY || '').trim();
  const sandboxMerchantCode = String(env.SUMUP_SANDBOX_MERCHANT_CODE || '').trim();
  const useOfficialSandbox = String(env.SUMUP_USE_OFFICIAL_SANDBOX || '').trim().toLowerCase() === 'true';

  if (rawTestMode !== 'true' && rawTestMode !== 'false') {
    return {
      configured: false,
      testMode: false,
      safeTestGuaranteed: false,
      paymentMode: 'blocked',
      currency,
      hasRealCredentials: Boolean(liveApiKey && liveMerchantCode),
      hasSandboxCredentials: Boolean(sandboxApiKey && sandboxMerchantCode),
      merchantCodeSet: Boolean(liveMerchantCode),
      misconfiguredReason:
        "SUMUP_TEST_MODE est absente ou invalide (attendu : 'true' ou 'false'). Paiement bloqué par sécurité.",
      apiKey: '',
      merchantCode: '',
    };
  }

  if (rawTestMode === 'true') {
    if (useOfficialSandbox) {
      if (!sandboxApiKey || !sandboxMerchantCode) {
        return {
          configured: false,
          testMode: true,
          safeTestGuaranteed: false,
          paymentMode: 'blocked',
          currency,
          hasRealCredentials: Boolean(liveApiKey && liveMerchantCode),
          hasSandboxCredentials: false,
          merchantCodeSet: false,
          misconfiguredReason:
            'SUMUP_USE_OFFICIAL_SANDBOX=true exige des identifiants Sandbox dédiés (SUMUP_SANDBOX_API_KEY et SUMUP_SANDBOX_MERCHANT_CODE). Les clés de production ne sont jamais utilisées en mode test.',
          apiKey: '',
          merchantCode: '',
        };
      }
      return {
        configured: true,
        testMode: true,
        safeTestGuaranteed: true,
        paymentMode: 'official_sandbox',
        currency,
        hasRealCredentials: Boolean(liveApiKey && liveMerchantCode),
        hasSandboxCredentials: true,
        merchantCodeSet: true,
        misconfiguredReason: null,
        apiKey: sandboxApiKey,
        merchantCode: sandboxMerchantCode,
      };
    }

    // Safe isolated simulation: NEVER calls api.sumup.com live keys even when SUMUP_API_KEY is present!
    return {
      configured: true,
      testMode: true,
      safeTestGuaranteed: true,
      paymentMode: 'simulation',
      currency,
      hasRealCredentials: Boolean(liveApiKey && liveMerchantCode),
      hasSandboxCredentials: Boolean(sandboxApiKey && sandboxMerchantCode),
      merchantCodeSet: Boolean(liveMerchantCode),
      misconfiguredReason: null,
      apiKey: '',
      merchantCode: '',
    };
  }

  // rawTestMode === 'false' -> Production mode
  if (!liveApiKey || !liveMerchantCode) {
    return {
      configured: false,
      testMode: false,
      safeTestGuaranteed: false,
      paymentMode: 'blocked',
      currency,
      hasRealCredentials: false,
      hasSandboxCredentials: Boolean(sandboxApiKey && sandboxMerchantCode),
      merchantCodeSet: Boolean(liveMerchantCode),
      misconfiguredReason:
        'Mode production actif mais SUMUP_API_KEY ou SUMUP_MERCHANT_CODE est manquant dans Cloudflare Secrets.',
      apiKey: '',
      merchantCode: '',
    };
  }

  return {
    configured: true,
    testMode: false,
    safeTestGuaranteed: false,
    paymentMode: 'live',
    currency,
    hasRealCredentials: true,
    hasSandboxCredentials: Boolean(sandboxApiKey && sandboxMerchantCode),
    merchantCodeSet: true,
    misconfiguredReason: null,
    apiKey: liveApiKey,
    merchantCode: liveMerchantCode,
  };
}

// =========================================================================
// AUTHORITATIVE PRICING & PROMO VERIFIER (Mirrors src/utils/shopPricing.ts)
// =========================================================================
function isProductNewActiveWorker(product, nowMs) {
  if (!product?.isNew) return false;
  if (typeof product.newUntilAt === 'number' && product.newUntilAt > 0 && nowMs > product.newUntilAt) {
    return false;
  }
  return true;
}

function isTimeWindowActiveWorker(startsAt, endsAt, nowMs) {
  if (typeof startsAt === 'number' && startsAt > 0 && nowMs < startsAt) return false;
  if (typeof endsAt === 'number' && endsAt > 0 && nowMs > endsAt) return false;
  return true;
}

function resolveEffectivePriceWorker(product, variantId, flashSales, nowMs) {
  const variant =
    variantId && Array.isArray(product.variants)
      ? product.variants.find((v) => v.id === variantId)
      : undefined;

  const isNew = isProductNewActiveWorker(product, nowMs);
  const regularPriceCents =
    variant && typeof variant.priceCents === 'number' && variant.priceCents > 0
      ? Math.round(variant.priceCents)
      : Math.max(0, Math.round(product.priceCents || 0));

  const stock = variant
    ? Math.max(0, Math.round(variant.stock || 0))
    : Array.isArray(product.variants) && product.variants.length > 0
    ? product.variants.reduce((sum, v) => sum + Math.max(0, Math.round(v.stock || 0)), 0)
    : Math.max(0, Math.round(product.stock || 0));

  const weightGrams =
    variant && typeof variant.weightGrams === 'number' && variant.weightGrams >= 0
      ? Math.round(variant.weightGrams)
      : Math.max(0, Math.round(product.weightGrams ?? 40));

  let bestUnitPrice = regularPriceCents;
  let discountSource = 'none';

  if (!isNew && regularPriceCents > 0) {
    if (
      variant &&
      variant.promoActive &&
      typeof variant.promoPriceCents === 'number' &&
      variant.promoPriceCents > 0 &&
      variant.promoPriceCents < regularPriceCents &&
      isTimeWindowActiveWorker(variant.promoStartsAt, variant.promoEndsAt, nowMs)
    ) {
      bestUnitPrice = Math.round(variant.promoPriceCents);
      discountSource = 'variant_promo';
    }

    if (
      discountSource === 'none' &&
      product.promoActive &&
      isTimeWindowActiveWorker(product.promoStartsAt, product.promoEndsAt, nowMs)
    ) {
      let cand = regularPriceCents;
      if (product.promoMode === 'percent' && typeof product.promoPercent === 'number' && product.promoPercent > 0) {
        cand = Math.max(1, Math.round(regularPriceCents * (1 - Math.min(95, Math.max(1, product.promoPercent)) / 100)));
      } else if (typeof product.promoPriceCents === 'number' && product.promoPriceCents > 0) {
        cand = Math.round(product.promoPriceCents);
      }
      if (cand > 0 && cand < bestUnitPrice) {
        bestUnitPrice = cand;
        discountSource = 'product_promo';
      }
    }

    for (const sale of flashSales || []) {
      if (!sale || !sale.active || sale.cancelled) continue;
      if (nowMs < sale.startsAt || nowMs > sale.endsAt) continue;
      const applies =
        sale.targetType === 'categories'
          ? Array.isArray(sale.categories) && sale.categories.includes(product.category)
          : Array.isArray(sale.productIds) && sale.productIds.includes(product.id);
      if (!applies) continue;
      const cand =
        sale.discountType === 'percent'
          ? Math.max(1, Math.round(regularPriceCents * (1 - Math.min(95, Math.max(1, sale.value)) / 100)))
          : Math.max(1, regularPriceCents - Math.max(0, Math.round(sale.value)));
      if (cand > 0 && cand < bestUnitPrice) {
        bestUnitPrice = cand;
        discountSource = 'flash_sale';
      }
    }
  }

  return { unitPriceCents: bestUnitPrice, stock, weightGrams, discountSource };
}

function evaluatePromoCodeWorker(rawCode, promoCodes, subtotalCents, customerEmail, nowMs) {
  const clean = String(rawCode || '').trim().toUpperCase();
  if (!clean) return { valid: false, discountCents: 0, error: 'Code vide.' };
  const found = (promoCodes || []).find((p) => String(p.code || '').trim().toUpperCase() === clean);
  if (!found || !found.active) {
    return { valid: false, discountCents: 0, error: 'Code promo invalide ou inactif.' };
  }
  if (typeof found.startsAt === 'number' && found.startsAt > 0 && nowMs < found.startsAt) {
    return { valid: false, discountCents: 0, error: 'Ce code promo n’est pas encore actif.' };
  }
  if (typeof found.expiresAt === 'number' && found.expiresAt > 0 && nowMs > found.expiresAt) {
    return { valid: false, discountCents: 0, error: 'Ce code promo a expiré.' };
  }
  if (typeof found.maxUses === 'number' && found.maxUses > 0 && (found.usedCount || 0) >= found.maxUses) {
    return { valid: false, discountCents: 0, error: 'Ce code promo a atteint sa limite d’utilisations.' };
  }
  if (Array.isArray(found.assignedCustomerEmails) && found.assignedCustomerEmails.length > 0) {
    const norm = String(customerEmail || '').trim().toLowerCase();
    const allowed = found.assignedCustomerEmails.map((em) => String(em || '').trim().toLowerCase());
    if (!norm || !allowed.includes(norm)) {
      return { valid: false, discountCents: 0, error: 'Code promo réservé à un autre compte client.' };
    }
  }
  if (typeof found.minSubtotalCents === 'number' && found.minSubtotalCents > 0 && subtotalCents < found.minSubtotalCents) {
    return { valid: false, discountCents: 0, error: 'Montant minimum du panier non atteint.' };
  }
  const raw =
    found.discountType === 'percent'
      ? Math.round((subtotalCents * Math.min(100, Math.max(0, found.value))) / 100)
      : Math.max(0, Math.round(found.value));
  return { valid: true, promo: found, discountCents: Math.min(subtotalCents, raw) };
}

function getZoneFromCountryWorker(countryCode) {
  const c = String(countryCode || 'FR').toUpperCase();
  if (c === 'FR') return 'FR';
  if (['BE', 'CH', 'LU', 'EU'].includes(c)) return 'EU';
  return 'WORLD';
}

function computeShippingCentsWorker(rule, subtotalAfterDiscountCents, globalFreeThresholdCents) {
  if (!rule) return 0;
  if (
    rule.zone === 'FR' &&
    typeof globalFreeThresholdCents === 'number' &&
    globalFreeThresholdCents > 0 &&
    subtotalAfterDiscountCents >= globalFreeThresholdCents &&
    rule.priceCents <= 690
  ) {
    return 0;
  }
  if (typeof rule.freeThresholdCents === 'number' && rule.freeThresholdCents > 0 && subtotalAfterDiscountCents >= rule.freeThresholdCents) {
    return 0;
  }
  return Math.max(0, Math.round(rule.priceCents || 0));
}

async function computeAuthoritativeCartQuote(body, env) {
  const items = Array.isArray(body?.items) ? body.items : [];
  if (items.length === 0) return { ok: false, error: 'Panier vide.' };

  const [products, settings, flashSales] = await Promise.all([
    fetchPublicFirestoreCollection('shop_products'),
    fetchPublicFirestoreDoc('shop_settings', 'default'),
    fetchPublicFirestoreCollection('shop_flash_sales'),
  ]);

  if (products.length === 0) {
    // Graceful skip only if Firestore shop_products isn't seeded yet, still enforces positive amount
    return { ok: true, skippedCatalogMissing: true };
  }

  const nowMs = Date.now();
  let subtotalCents = 0;
  let totalWeightGrams = 0;
  for (const item of items) {
    const prod = products.find((p) => p.id === item.productId);
    if (!prod || prod.status !== 'active') {
      return { ok: false, error: `Produit indisponible (${item.productId || 'inconnu'}).` };
    }
    const qty = Math.max(1, Math.round(Number(item.quantity || 1)));
    const resolved = resolveEffectivePriceWorker(prod, item.variantId, flashSales, nowMs);
    if (resolved.stock < qty) {
      return {
        ok: false,
        error: `Stock insuffisant pour "${prod.name}" (disponible : ${resolved.stock}).`,
      };
    }
    subtotalCents += resolved.unitPriceCents * qty;
    totalWeightGrams += resolved.weightGrams * qty;
  }

  let discountCents = 0;
  if (body?.promoCode) {
    const promoEval = evaluatePromoCodeWorker(
      body.promoCode,
      settings?.promoCodes || [],
      subtotalCents,
      body?.customerEmail,
      nowMs
    );
    if (!promoEval.valid) {
      return { ok: false, error: promoEval.error || 'Code promo invalide.' };
    }
    discountCents = promoEval.discountCents;
  }

  const afterDiscount = Math.max(0, subtotalCents - discountCents);
  const rules = Array.isArray(settings?.shippingRules) ? settings.shippingRules : [];
  const zone = getZoneFromCountryWorker(body?.countryCode || 'FR');
  const eligibleRules = rules.filter((r) => {
    if (!r.active || r.zone !== zone) return false;
    if (typeof r.minOrderCents === 'number' && r.minOrderCents > 0 && afterDiscount < r.minOrderCents) return false;
    if (typeof r.maxWeightGrams === 'number' && r.maxWeightGrams > 0 && totalWeightGrams > r.maxWeightGrams) return false;
    return true;
  });
  const chosenRule = eligibleRules.find((r) => r.id === body?.shippingRuleId) || eligibleRules[0];
  if (rules.length > 0 && !chosenRule) {
    return { ok: false, error: 'Aucun tarif de livraison compatible pour ce poids/destination.' };
  }
  const shippingCents = chosenRule
    ? computeShippingCentsWorker(chosenRule, afterDiscount, settings?.freeShippingGlobalThresholdCents)
    : 0;
  const totalCents = Math.max(1, afterDiscount + shippingCents);

  return {
    ok: true,
    subtotalCents,
    discountCents,
    shippingCents,
    totalCents,
    totalWeightGrams,
  };
}

async function signQuotePayload(env, payloadObj) {
  const secret = String(env.SUMUP_QUOTE_SECRET || env.SUMUP_API_KEY || 'sk-sticky-kawaii-quote-v1');
  const enc = new TextEncoder();
  const payloadStr = JSON.stringify(payloadObj);
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payloadStr));
  const bytes = new Uint8Array(sig);
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  return btoa(unescape(encodeURIComponent(payloadStr))) + '.' + hex;
}

async function verifyQuoteToken(env, token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [b64, hex] = token.split('.');
  const secret = String(env.SUMUP_QUOTE_SECRET || env.SUMUP_API_KEY || 'sk-sticky-kawaii-quote-v1');
  const enc = new TextEncoder();
  try {
    const payloadStr = decodeURIComponent(escape(atob(b64)));
    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const sigBytes = new Uint8Array((hex.match(/.{1,2}/g) || []).map((h) => parseInt(h, 16)));
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payloadStr));
    if (!valid) return null;
    const parsed = JSON.parse(payloadStr);
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// =========================================================================
// BREVO HTTP EMAIL HELPER (Free tier compatible — zero Node sockets needed)
// =========================================================================
async function sendTransactionalEmailWorker(env, { toEmail, toName, subject, htmlContent, replyTo }) {
  const brevoKey = String(env.BREVO_API_KEY || '').trim();
  const senderEmail = String(env.SMTP_USER || 'contact@stickyandkawaii.eu').trim();
  if (!brevoKey) {
    return {
      sent: false,
      code: 'BREVO_API_KEY_MISSING',
      error:
        "Cloudflare Workers n'autorise pas les connexions SMTP directes (port 465). Renseignez le secret BREVO_API_KEY (gratuit sur votre compte Brevo existant) dans Cloudflare Secrets.",
    };
  }
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': brevoKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'Atelier Sticky & Kawaii', email: senderEmail },
      to: [{ email: toEmail, ...(toName ? { name: toName } : {}) }],
      ...(replyTo ? { replyTo: { email: replyTo } } : {}),
      subject,
      htmlContent,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      sent: false,
      code: 'BREVO_API_ERROR',
      error: data?.message || `Erreur Brevo HTTP ${res.status}`,
    };
  }
  return { sent: true, messageId: data?.messageId || null };
}

function renderReminderTemplateHtml(templateHtml, vars) {
  let out = String(templateHtml || '');
  const map = {
    '{{firstName}}': vars.firstName || 'Ami(e)',
    '{{lastName}}': vars.lastName || '',
    '{{cartTotal}}': vars.cartTotal || '',
    '{{promoCode}}': vars.promoCode || '',
    '{{recoveryUrl}}': vars.recoveryUrl || 'https://stickyandkawaii.eu/#panier',
    '{{unsubscribeUrl}}': vars.unsubscribeUrl || 'https://stickyandkawaii.eu/#newsletter-unsub',
    '{{cartItemsHtml}}': vars.cartItemsHtml || '',
  };
  for (const [k, v] of Object.entries(map)) {
    out = out.split(k).join(v);
  }
  return out;
}

async function runScheduledAbandonedCartReminders(env) {
  const accessToken = await getFirestoreServiceAccessToken(env);
  if (!accessToken) {
    return {
      executed: false,
      reason: 'FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY manquants dans Cloudflare Secrets pour la lecture Cron sécurisée des paniers.',
    };
  }
  const settings = await fetchPublicFirestoreDoc('shop_settings', 'default', accessToken);
  const rules = Array.isArray(settings?.autoReminderRules)
    ? settings.autoReminderRules.filter((r) => r.enabled).sort((a, b) => (a.stepOrder || 0) - (b.stepOrder || 0))
    : [];
  if (rules.length === 0) {
    return { executed: true, checked: 0, sent: 0, reason: 'Aucune relance automatique activée.' };
  }

  const carts = await fetchPublicFirestoreCollection('shop_carts', accessToken);
  const orders = await fetchPublicFirestoreCollection('shop_orders', accessToken);
  const timeoutMinutes = Math.max(15, Number(settings?.abandonedCartTimeoutMinutes || 60));
  const globalMaxReminders = Math.max(1, Number(settings?.maxRemindersPerCart || 3));
  const now = Date.now();
  let sentCount = 0;
  let skippedCount = 0;

  for (const cart of carts) {
    if (!cart || !cart.id) continue;
    if (cart.isTestCart) continue;
    if (cart.status === 'converted' || cart.status === 'recovered' || cart.status === 'expired') continue;
    if (cart.stage === 'payment_pending' || cart.stage === 'payment_completed') continue;
    if (!cart.customerEmail || !cart.marketingEmailAllowed) continue;

    // Never send commercial follow-up if an order with this cart or recent email already paid
    const alreadyPaid = orders.some(
      (o) =>
        !o.isTestOrder &&
        o.paymentStatus === 'PAID' &&
        (o.sourceCartId === cart.id ||
          (o.customer?.email?.toLowerCase() === cart.customerEmail.toLowerCase() &&
            o.createdAt >= cart.createdAt))
    );
    if (alreadyPaid) {
      await patchFirestoreDoc('shop_carts', cart.id, { status: 'converted', updatedAt: now }, accessToken);
      continue;
    }

    const inactiveMs = now - (cart.lastActivityAt || cart.createdAt || now);
    if (inactiveMs < timeoutMinutes * 60 * 1000) continue;

    // Mark as abandoned if still marked active
    if (cart.status === 'active') {
      await patchFirestoreDoc(
        'shop_carts',
        cart.id,
        { status: 'abandoned', abandonedDetectedAt: cart.abandonedDetectedAt || now, updatedAt: now },
        accessToken
      );
    }

    const sentSoFar = Number(cart.remindersSentCount || 0);
    if (sentSoFar >= globalMaxReminders) continue;

    const nextRule = rules[sentSoFar];
    if (!nextRule) continue;
    if (nextRule.minSubtotalCents && (cart.subtotalCents || 0) < nextRule.minSubtotalCents) continue;
    if (inactiveMs < (nextRule.delayMinutes || 120) * 60 * 1000) continue;
    if (cart.lastReminderRuleId === nextRule.id) continue;

    const cartTotalStr = `${((cart.subtotalCents || 0) / 100).toFixed(2).replace('.', ',')} €`;
    const itemsHtml = (cart.items || [])
      .map(
        (it) =>
          `<div style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid #EFEAE1;">
            ${it.imageUrl ? `<img src="${it.imageUrl}" width="48" height="48" style="border-radius:8px;object-fit:cover;" alt="" />` : ''}
            <div><strong>${it.name}</strong>${it.variantLabel ? ` (${it.variantLabel})` : ''} × ${it.quantity}</div>
          </div>`
      )
      .join('');
    const recoveryUrl = `https://stickyandkawaii.eu/#panier?recover=${encodeURIComponent(cart.id)}&token=${encodeURIComponent(cart.recoveryToken || '')}&rem=${encodeURIComponent(nextRule.id)}`;
    const unsubUrl = `https://stickyandkawaii.eu/#newsletter-unsub?email=${encodeURIComponent(cart.customerEmail)}`;
    const html = renderReminderTemplateHtml(nextRule.htmlBody, {
      firstName: cart.customerFirstName || 'Client(e)',
      lastName: cart.customerLastName || '',
      cartTotal: cartTotalStr,
      promoCode: nextRule.promoCode || '',
      recoveryUrl,
      unsubscribeUrl: unsubUrl,
      cartItemsHtml: itemsHtml,
    });

    const mailRes = await sendTransactionalEmailWorker(env, {
      toEmail: cart.customerEmail,
      toName: cart.customerFirstName || '',
      subject: nextRule.subject,
      htmlContent: html,
    });

    const logId = `remlog_${now}_${Math.random().toString(36).slice(2, 7)}`;
    await patchFirestoreDoc(
      'shop_reminder_logs',
      logId,
      {
        id: logId,
        cartId: cart.id,
        ruleId: nextRule.id,
        ruleName: nextRule.name,
        mode: 'auto',
        recipientEmail: cart.customerEmail,
        subject: nextRule.subject,
        ...(nextRule.promoCode ? { promoCode: nextRule.promoCode } : {}),
        cartSubtotalCents: cart.subtotalCents || 0,
        status: mailRes.sent ? 'sent' : 'failed',
        ...(mailRes.error ? { errorMessage: mailRes.error } : {}),
        sentAt: now,
        updatedAt: now,
      },
      accessToken
    );

    if (mailRes.sent) {
      sentCount++;
      await patchFirestoreDoc(
        'shop_carts',
        cart.id,
        {
          remindersSentCount: sentSoFar + 1,
          lastReminderRuleId: nextRule.id,
          lastReminderAt: now,
          updatedAt: now,
        },
        accessToken
      );
    } else {
      skippedCount++;
    }
  }

  return { executed: true, checked: carts.length, sent: sentCount, failed: skippedCount };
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
    } catch {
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
    } catch {}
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
    } catch {}
  }

  return { items: found, discoveredLinks: Array.from(productUrls).slice(0, 60) };
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runScheduledAbandonedCartReminders(env));
  },

  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. SumUp configuration status (strict test/sandbox guard)
    if (url.pathname === '/api/sumup/status' && request.method === 'GET') {
      const cfg = evaluateSumupConfig(env);
      return jsonResponse({
        configured: cfg.configured,
        hasRealCredentials: cfg.hasRealCredentials,
        hasSandboxCredentials: cfg.hasSandboxCredentials,
        merchantCodeSet: cfg.merchantCodeSet,
        currency: cfg.currency,
        testMode: cfg.testMode,
        safeTestGuaranteed: cfg.safeTestGuaranteed,
        paymentMode: cfg.paymentMode,
        misconfiguredReason: cfg.misconfiguredReason,
        brevoConfigured: Boolean((env.BREVO_API_KEY || '').trim()),
        cronServiceAccountConfigured: Boolean((env.FIREBASE_CLIENT_EMAIL || '').trim() && (env.FIREBASE_PRIVATE_KEY || '').trim()),
      });
    }

    // 2. Server-side Promo Code validation
    if (url.pathname === '/api/shop/validate-promo' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const settings = await fetchPublicFirestoreDoc('shop_settings', 'default');
        const promoEval = evaluatePromoCodeWorker(
          body?.code,
          settings?.promoCodes || [],
          Math.max(0, Math.round(Number(body?.subtotalCents || 0))),
          body?.customerEmail,
          Date.now()
        );
        return jsonResponse(promoEval);
      } catch (err) {
        return jsonResponse({ valid: false, discountCents: 0, error: err?.message || 'Erreur serveur promo.' }, 500);
      }
    }

    // 3. Create SumUp Checkout (Authoritative Pricing + Strict Sandbox Isolation)
    if (url.pathname === '/api/sumup/checkout' && request.method === 'POST') {
      try {
        const cfg = evaluateSumupConfig(env);
        if (!cfg.configured || cfg.paymentMode === 'blocked') {
          return jsonResponse(
            {
              success: false,
              code: 'SUMUP_CONFIG_BLOCKED',
              error: cfg.misconfiguredReason || 'Configuration SumUp bloquée par sécurité.',
            },
            503
          );
        }

        const body = await request.json();
        const checkoutReference = String(body?.checkoutReference || body?.orderNumber || `SK-${Date.now()}`).slice(0, 90);
        const requestedCurrency = String(body?.currency || cfg.currency).toUpperCase().slice(0, 3);

        let authoritativeAmountCents = Number(body?.amountCents);
        if (Array.isArray(body?.items) && body.items.length > 0) {
          const quote = await computeAuthoritativeCartQuote(body, env);
          if (!quote.ok) {
            return jsonResponse({ success: false, error: quote.error }, 400);
          }
          if (!quote.skippedCatalogMissing && typeof quote.totalCents === 'number') {
            if (Math.abs(quote.totalCents - authoritativeAmountCents) > 2) {
              return jsonResponse(
                {
                  success: false,
                  code: 'PRICE_MISMATCH',
                  error: 'Les tarifs ou promotions ont changé. Veuillez actualiser votre panier.',
                  expectedTotalCents: quote.totalCents,
                },
                409
              );
            }
            authoritativeAmountCents = quote.totalCents;
          }
        }

        if (!Number.isFinite(authoritativeAmountCents) || authoritativeAmountCents <= 0) {
          return jsonResponse({ success: false, error: 'Montant de commande invalide.' }, 400);
        }

        const quoteToken = await signQuotePayload(env, {
          checkoutReference,
          amountCents: authoritativeAmountCents,
          currency: requestedCurrency,
          testMode: cfg.testMode,
          paymentMode: cfg.paymentMode,
          exp: Date.now() + 2 * 60 * 60 * 1000,
        });

        // SAFE ISOLATED SIMULATION (SUMUP_TEST_MODE=true without explicit official sandbox credentials)
        if (cfg.paymentMode === 'simulation') {
          const testCheckoutId = `chk_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
          return jsonResponse({
            success: true,
            checkoutId: testCheckoutId,
            checkoutReference,
            status: 'PENDING',
            testMode: true,
            safeTestGuaranteed: true,
            paymentMode: 'simulation',
            isOfficialApi: false,
            quoteToken,
          });
        }

        // OFFICIAL SANDBOX OR LIVE SUMUP API
        const sumupPayload = {
          checkout_reference: checkoutReference,
          amount: Number((authoritativeAmountCents / 100).toFixed(2)),
          currency: requestedCurrency,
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
              error: sumupData?.message || sumupData?.error_message || "Erreur communication avec l'API SumUp.",
            },
            sumupRes.status || 502
          );
        }

        return jsonResponse({
          success: true,
          checkoutId: sumupData.id,
          checkoutReference: sumupData.checkout_reference || checkoutReference,
          status: sumupData.status || 'PENDING',
          testMode: cfg.testMode,
          safeTestGuaranteed: cfg.safeTestGuaranteed,
          paymentMode: cfg.paymentMode,
          isOfficialApi: true,
          quoteToken,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur SumUp Worker.' }, 500);
      }
    }

    // 4. Verify SumUp Checkout & Outcomes (Paid / Failed / Cancelled)
    if (url.pathname === '/api/sumup/verify' && request.method === 'POST') {
      try {
        const cfg = evaluateSumupConfig(env);
        if (!cfg.configured || cfg.paymentMode === 'blocked') {
          return jsonResponse(
            {
              success: false,
              code: 'SUMUP_CONFIG_BLOCKED',
              error: cfg.misconfiguredReason || 'Configuration SumUp bloquée par sécurité.',
            },
            503
          );
        }

        const body = await request.json();
        const checkoutId = String(body?.checkoutId || '').trim();
        if (!checkoutId) {
          return jsonResponse({ success: false, error: 'checkoutId manquant.' }, 400);
        }

        const isLocalSimulation = checkoutId.startsWith('chk_test_');
        if (isLocalSimulation && (!cfg.testMode || cfg.paymentMode !== 'simulation')) {
          return jsonResponse(
            { success: false, error: 'Les sessions simulées ne sont pas autorisées hors Mode Test.' },
            403
          );
        }

        const quote = body?.quoteToken ? await verifyQuoteToken(env, body.quoteToken) : null;
        if (body?.quoteToken && !quote) {
          return jsonResponse(
            { success: false, code: 'INVALID_QUOTE_TOKEN', error: 'Jeton de devis invalide ou expiré.' },
            400
          );
        }

        let checkoutData = {};
        let paid = false;
        let firstTx = null;

        if (isLocalSimulation) {
          const outcome = String(body?.simulatedOutcome || 'PAID').toUpperCase();
          if (outcome === 'FAILED' || outcome === 'CANCELLED') {
            return jsonResponse({
              success: true,
              paid: false,
              status: outcome,
              transactionId: `tx_test_${outcome.toLowerCase()}_${Date.now()}`,
              transactionCode: `TEST-${outcome}-${Math.floor(Math.random() * 9000 + 1000)}`,
              isTestOrder: true,
              safeTestGuaranteed: true,
              paymentMode: 'simulation',
            });
          }
          paid = true;
          checkoutData = {
            status: 'PAID',
            amount: quote ? Number((quote.amountCents / 100).toFixed(2)) : Number((body?.order?.totalCents || 1000) / 100),
            currency: quote?.currency || body?.order?.currency || cfg.currency,
            transaction_id: `tx_test_${Date.now()}`,
            transaction_code: `TEST-TR-${Math.floor(Math.random() * 90000 + 10000)}`,
          };
          firstTx = { id: checkoutData.transaction_id, transaction_code: checkoutData.transaction_code };
        } else {
          const sumupRes = await fetch(`https://api.sumup.com/v0.1/checkouts/${encodeURIComponent(checkoutId)}`, {
            headers: { Authorization: `Bearer ${cfg.apiKey}` },
          });
          checkoutData = await sumupRes.json().catch(() => ({}));
          if (!sumupRes.ok) {
            return jsonResponse(
              { success: false, error: checkoutData?.message || 'Erreur vérification SumUp.' },
              sumupRes.status || 502
            );
          }
          const status = String(checkoutData?.status || '').toUpperCase();
          const sumupAmountCents = Math.round(Number(checkoutData?.amount || 0) * 100);
          const expectedCents = quote ? quote.amountCents : Number(body?.order?.totalCents || 0);
          const expectedCurrency = quote ? quote.currency : String(body?.order?.currency || cfg.currency).toUpperCase();
          const sumupCurrency = String(checkoutData?.currency || '').toUpperCase();

          if (status === 'PAID') {
            if (expectedCents > 0 && Math.abs(expectedCents - sumupAmountCents) > 2) {
              return jsonResponse(
                { success: false, error: 'Incohérence de montant détectée entre SumUp et la commande.' },
                400
              );
            }
            if (sumupCurrency && expectedCurrency && sumupCurrency !== expectedCurrency) {
              return jsonResponse(
                { success: false, error: 'Incohérence de devise détectée lors de la vérification SumUp.' },
                400
              );
            }
          }

          paid = status === 'PAID';
          firstTx = Array.isArray(checkoutData?.transactions)
            ? checkoutData.transactions.find((t) => String(t?.status).toUpperCase() === 'SUCCESSFUL') ||
              checkoutData.transactions[0]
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
          isTestOrder: cfg.testMode || isLocalSimulation,
          safeTestGuaranteed: cfg.safeTestGuaranteed,
          paymentMode: cfg.paymentMode,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur vérification SumUp.' }, 500);
      }
    }

    // 5. Shop Transactional & Reminder Email Endpoint (Brevo HTTP API on Worker)
    if (url.pathname === '/api/shop/send-email' && request.method === 'POST') {
      try {
        const body = await request.json();
        const toEmail = String(body?.toEmail || '').trim();
        const subject = String(body?.subject || '').trim();
        const htmlContent = String(body?.htmlContent || '').trim();
        if (!toEmail || !subject || !htmlContent) {
          return jsonResponse({ sent: false, error: 'Paramètres e-mail incomplets.' }, 400);
        }
        const res = await sendTransactionalEmailWorker(env, {
          toEmail,
          toName: body?.toName,
          subject,
          htmlContent,
          replyTo: body?.replyTo,
        });
        return jsonResponse(res);
      } catch (err) {
        return jsonResponse({ sent: false, error: err?.message || 'Erreur e-mail.' }, 500);
      }
    }

    // 6. Optional Brevo Contacts Sync (Respects opt-out, never auto-resubscribes!)
    if (url.pathname === '/api/shop/brevo-sync' && request.method === 'POST') {
      try {
        const brevoKey = String(env.BREVO_API_KEY || '').trim();
        if (!brevoKey) {
          return jsonResponse({
            synced: false,
            code: 'BREVO_API_KEY_MISSING',
            error: 'BREVO_API_KEY non configurée dans les secrets Cloudflare Workers.',
          });
        }
        const body = await request.json();
        const subscribers = Array.isArray(body?.subscribers) ? body.subscribers : [];
        const listId = Number(body?.listId || env.BREVO_LIST_ID || 0);
        let successCount = 0;
        let errorCount = 0;

        for (const sub of subscribers.slice(0, 200)) {
          if (!sub?.email) continue;
          const isUnsubscribed = sub.status === 'unsubscribed' || !sub.consentGiven;
          const payload = {
            email: String(sub.email).trim().toLowerCase(),
            attributes: {
              PRENOM: sub.firstName || '',
              NOM: sub.lastName || '',
            },
            emailBlacklisted: isUnsubscribed,
            updateEnabled: true,
            ...(listId > 0 && !isUnsubscribed ? { listIds: [listId] } : {}),
            ...(listId > 0 && isUnsubscribed ? { unlinkListIds: [listId] } : {}),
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
          if (r.ok || r.status === 204 || r.status === 201) successCount++;
          else errorCount++;
        }
        return jsonResponse({ synced: true, successCount, errorCount });
      } catch (err) {
        return jsonResponse({ synced: false, error: err?.message || 'Erreur synchronisation Brevo.' }, 500);
      }
    }

    // 7. Manual/Cron Trigger endpoint for automated reminders
    if (url.pathname === '/api/cron/shop-reminders' && (request.method === 'POST' || request.method === 'GET')) {
      const result = await runScheduledAbandonedCartReminders(env);
      return jsonResponse(result);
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
              } catch {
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
          } catch {}
        }
      }

      return upstreamRes;
    }

    return env.ASSETS.fetch(request);
  },
};
