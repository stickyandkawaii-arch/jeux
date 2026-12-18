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

function cleanSumupSecret(raw) {
  return String(raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/^Bearer\s+/i, '')
    .trim();
}

function resolveSumupMode(env) {
  const rawTestMode = String(env.SUMUP_TEST_MODE ?? '').trim().toLowerCase();
  const prodKey = cleanSumupSecret(env.SUMUP_API_KEY);
  const prodMerchant = cleanSumupSecret(env.SUMUP_MERCHANT_CODE).toUpperCase();
  const sandboxKey = cleanSumupSecret(env.SUMUP_SANDBOX_API_KEY);
  const sandboxMerchant = cleanSumupSecret(env.SUMUP_SANDBOX_MERCHANT_CODE).toUpperCase();
  const currency = cleanSumupSecret(env.SUMUP_CURRENCY || 'EUR').toUpperCase() || 'EUR';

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

function getWorkerEmailThemeTokens(siteTheme) {
  if (siteTheme === 'classique') {
    return {
      pageBg: '#F6F2FB',
      cardBg: '#FFFDF9',
      borderColor: '#5D3B82',
      accentColor: '#8A5EB0',
      accentBorderColor: '#694191',
      primaryTextColor: '#5D3B82',
      bodyTextColor: '#2E233A',
      mutedTextColor: '#6C5E7E',
      trimGoldColor: '#B896D8',
      awningColors: ['#8A5EB0', '#FFFDF9', '#5D3B82', '#F4EDFA'],
      badgeBg: '#F4EDFA',
      badgeBorder: '#D8C5ED',
      badgeText: '#734998',
      bulletsBg: '#F8F4FC',
      bulletsBorder: '#E0D2F0',
      kvBg: '#F4EFFA',
      kvBorder: '#D4C2EA',
      dividerDashed: '#DFD1EF',
      signatureBg: '#F8F4FC',
      signatureBorder: '#D5C2EA',
      signatureLine: '🌸 Préparé à la main avec amour dans mon atelier 🌸',
      footerBg: '#5D3B82',
      footerAccentText: '#EFE3FA',
      footerMutedText: '#DECFF0',
    };
  }
  if (siteTheme === 'hiver') {
    return {
      pageBg: '#EDF5FA',
      cardBg: '#FFFFFF',
      borderColor: '#2B5B7A',
      accentColor: '#4E82A6',
      accentBorderColor: '#366586',
      primaryTextColor: '#2B5B7A',
      bodyTextColor: '#1E2C36',
      mutedTextColor: '#5B6F7E',
      trimGoldColor: '#8BB8D4',
      awningColors: ['#4E82A6', '#FFFFFF', '#2B5B7A', '#EBF4FA'],
      badgeBg: '#EBF4FA',
      badgeBorder: '#BDD7E8',
      badgeText: '#2B5B7A',
      bulletsBg: '#F2F8FC',
      bulletsBorder: '#CBDCE8',
      kvBg: '#ECF4FA',
      kvBorder: '#C1D8E8',
      dividerDashed: '#CBDCE8',
      signatureBg: '#F2F8FC',
      signatureBorder: '#BFD5E5',
      signatureLine: '❄️ Préparé à la main avec soin dans mon atelier ❄️',
      footerBg: '#2B5B7A',
      footerAccentText: '#DFF0FA',
      footerMutedText: '#C6DFEE',
    };
  }
  return {
    pageBg: '#FAF4EC',
    cardBg: '#FFFDF9',
    borderColor: '#1D3B31',
    accentColor: '#B82E3D',
    accentBorderColor: '#8E1F2C',
    primaryTextColor: '#1D3B31',
    bodyTextColor: '#2C221E',
    mutedTextColor: '#6E6258',
    trimGoldColor: '#D4AF37',
    awningColors: ['#B82E3D', '#FFFDF9', '#1D3B31', '#FFFDF9'],
    badgeBg: '#FDF2F3',
    badgeBorder: '#F3C6CB',
    badgeText: '#B82E3D',
    bulletsBg: '#FAF4EC',
    bulletsBorder: '#E6D7C3',
    kvBg: '#F4F8F6',
    kvBorder: '#C8DDD4',
    dividerDashed: '#E6D7C3',
    signatureBg: '#FAF4EC',
    signatureBorder: '#D8C7B2',
    signatureLine: '🎄 Préparé à la main avec amour dans mon atelier 🎄',
    footerBg: '#1D3B31',
    footerAccentText: '#F8E7B9',
    footerMutedText: '#C8DDD4',
  };
}

function formatWorkerEmailInline(rawLine, accentColor = '#B82E3D', primaryTextColor = '#1D3B31') {
  const escaped = escapeHtml(rawLine);
  const withLinks = escaped.replace(
    /(https?:\/\/[^\s<]+)/gi,
    (url) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:${accentColor};font-weight:bold;text-decoration:underline;word-break:break-all;">${url}</a>`
  );
  return withLinks.replace(
    /^([A-Za-zÀ-ÖØ-öø-ÿ0-9’'°\s-]{2,34}\s*:)\s*/,
    `<strong style="color:${primaryTextColor};">$1</strong> `
  );
}

function buildWorkerBrandedEmailHtml({ subject, bodyText, siteTheme }) {
  const tokens = getWorkerEmailThemeTokens(siteTheme);
  const isTest =
    /^\[TEST\]/i.test(subject || '') || /^\[COMMANDE DE TEST/i.test(bodyText || '');
  const cleanBody = String(bodyText || '')
    .replace(/^\[COMMANDE DE TEST[^\]]*\]\s*/i, '')
    .trim();
  const title = String(subject || 'Sticky & Kawaii')
    .replace(/^\[TEST\]\s*/i, '')
    .replace(/\s*·\s*Sticky & Kawaii$/i, '');
  const logoSrc = 'https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg';

  const blocks = cleanBody
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const renderedBlocksHtml = blocks
    .map((block) => {
      const lines = block
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return '';

      const hasBullets = lines.some((l) => /^[-•*]\s+/.test(l) || /^\d+\.\s+/.test(l));
      const keyValueCount = lines.filter((l) =>
        /^[A-Za-zÀ-ÖØ-öø-ÿ0-9’'°\s-]{2,34}\s*:\s*\S+/.test(l)
      ).length;

      if (hasBullets) {
        const introLines = [];
        const listLines = [];
        lines.forEach((l) => {
          if (/^[-•*]\s+/.test(l) || /^\d+\.\s+/.test(l)) {
            listLines.push(l.replace(/^[-•*]\s+/, ''));
          } else {
            introLines.push(l);
          }
        });
        return `
          <div style="margin:16px 0;background-color:${tokens.bulletsBg};border:1px solid ${tokens.bulletsBorder};border-left:4px solid ${tokens.accentColor};border-radius:14px;padding:14px 18px;">
            ${introLines
              .map(
                (il) =>
                  `<p style="margin:0 0 8px 0;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:0.05em;color:${tokens.primaryTextColor};">${formatWorkerEmailInline(
                    il,
                    tokens.accentColor,
                    tokens.primaryTextColor
                  )}</p>`
              )
              .join('')}
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
              ${listLines
                .map(
                  (li) => `
                <tr>
                  <td valign="top" width="20" style="padding:4px 0;color:${tokens.accentColor};font-weight:bold;font-size:14px;">✦</td>
                  <td valign="top" style="padding:4px 0;font-size:14px;line-height:1.55;color:${tokens.bodyTextColor};">${formatWorkerEmailInline(
                    li,
                    tokens.accentColor,
                    tokens.primaryTextColor
                  )}</td>
                </tr>`
                )
                .join('')}
            </table>
          </div>
        `;
      }

      if (keyValueCount >= 2 || (lines.length >= 2 && keyValueCount >= 1 && lines[0].endsWith(':'))) {
        return `
          <div style="margin:16px 0;background-color:${tokens.kvBg};border:1px solid ${tokens.kvBorder};border-left:4px solid ${tokens.borderColor};border-radius:14px;padding:14px 18px;">
            ${lines
              .map(
                (l) =>
                  `<div style="margin:0 0 6px 0;font-size:14px;line-height:1.6;color:${tokens.bodyTextColor};">${formatWorkerEmailInline(
                    l,
                    tokens.accentColor,
                    tokens.primaryTextColor
                  )}</div>`
              )
              .join('')}
          </div>
        `;
      }

      return `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.7;color:${tokens.bodyTextColor};">${lines
        .map((l) => formatWorkerEmailInline(l, tokens.accentColor, tokens.primaryTextColor))
        .join('<br/>')}</p>`;
    })
    .join('');

  const awningCells = Array.from({ length: 16 })
    .map(
      (_, i) =>
        `<td width="6.25%" height="16" style="background-color:${
          tokens.awningColors[i % tokens.awningColors.length]
        };font-size:0;line-height:0;">&nbsp;</td>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${tokens.pageBg};font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:${tokens.bodyTextColor};">
  <div style="background-color:${tokens.pageBg};padding:24px 12px;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;margin:0 auto;background-color:${tokens.cardBg};border:2px solid ${tokens.borderColor};border-radius:22px;overflow:hidden;box-shadow:0 10px 28px rgba(40,30,60,0.10);">
      <tr>
        <td style="padding:0;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>${awningCells}</tr>
          </table>
          <div style="height:4px;background-color:${tokens.trimGoldColor};font-size:0;line-height:0;">&nbsp;</div>
        </td>
      </tr>
      ${
        isTest
          ? `<tr>
        <td style="background-color:#FEF3C7;border-bottom:1px solid #F59E0B;padding:10px 18px;text-align:center;font-size:12px;font-weight:bold;color:#92400E;letter-spacing:0.04em;">
          🧪 COMMANDE DE TEST — AUCUN DÉBIT BANCAIRE NI EXPÉDITION RÉELLE
        </td>
      </tr>`
          : ''
      }
      <tr>
        <td align="center" style="padding:26px 24px 18px 24px;background-color:${tokens.cardBg};border-bottom:1px dashed ${tokens.dividerDashed};">
          <a href="https://stickyandkawaii.eu" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-block;">
            <img src="${logoSrc}" alt="Sticky &amp; Kawaii" width="230" style="max-width:230px;width:100%;height:auto;display:block;margin:0 auto;border:0;" />
          </a>
          <div style="margin-top:14px;">
            <span style="display:inline-block;background-color:${tokens.badgeBg};border:1px solid ${tokens.badgeBorder};color:${tokens.badgeText};font-size:11px;font-weight:bold;letter-spacing:0.07em;text-transform:uppercase;padding:5px 14px;border-radius:999px;">
              ✨ Atelier Sticky &amp; Kawaii
            </span>
          </div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;color:${tokens.primaryTextColor};font-weight:bold;">
            ${escapeHtml(title)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px 18px 28px;background-color:${tokens.cardBg};">
          ${renderedBlocksHtml}
          <div style="text-align:center;margin:26px 0 18px 0;">
            <a href="https://stickyandkawaii.eu/boutique" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${tokens.accentColor};color:#FFFFFF;font-size:14px;font-weight:bold;text-decoration:none;padding:13px 28px;border-radius:999px;border:2px solid ${tokens.accentBorderColor};box-shadow:0 4px 12px rgba(0,0,0,0.14);">
              🌸 Visiter la boutique Sticky &amp; Kawaii
            </a>
          </div>
          <div style="margin-top:22px;padding:14px 18px;background-color:${tokens.signatureBg};border:1px dashed ${tokens.signatureBorder};border-radius:14px;text-align:center;">
            <p style="margin:0 0 4px 0;font-size:13px;font-weight:bold;color:${tokens.primaryTextColor};">
              ${tokens.signatureLine}
            </p>
            <p style="margin:0;font-size:12px;color:${tokens.mutedTextColor};">
              Papeterie illustrée, stickers originaux, cartes postales &amp; créations kawaii · <strong>Sticky &amp; Kawaii</strong>
            </p>
          </div>
        </td>
      </tr>
      <tr>
        <td style="background-color:${tokens.footerBg};color:#FFFDF9;padding:18px 24px;text-align:center;border-top:3px solid ${tokens.trimGoldColor};">
          <p style="margin:0 0 8px 0;font-size:12px;font-weight:bold;letter-spacing:0.04em;color:${tokens.footerAccentText};">
            STICKY &amp; KAWAII · BOUTIQUE &amp; CLUB CRÉATIF
          </p>
          <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;">
            <a href="https://stickyandkawaii.eu/boutique" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Boutique</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/suivi-commande" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Suivi de commande</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/contact" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Contact &amp; SAV</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/cgv" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">CGV &amp; Mentions légales</a>
          </p>
          <p style="margin:0;font-size:11px;color:${tokens.footerMutedText};">
            © ${new Date().getFullYear()} Sticky &amp; Kawaii · <a href="https://stickyandkawaii.eu" target="_blank" rel="noopener noreferrer" style="color:${tokens.footerAccentText};text-decoration:none;">stickyandkawaii.eu</a>
          </p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

function cleanBrevoKey(raw) {
  return String(raw || '')
    .replace(/^['"]|['"]$/g, '')
    .replace(/^BREVO_API_KEY=/i, '')
    .trim();
}

async function resolveValidBrevoSenderWorker(brevoKey, requestedEmail, requestedName) {
  const cleanReqEmail = String(requestedEmail || '').trim();
  const cleanReqName = String(requestedName || 'Sticky & Kawaii').trim() || 'Sticky & Kawaii';
  try {
    const headers = { 'api-key': brevoKey, Accept: 'application/json' };
    const [sndRes, domRes] = await Promise.all([
      fetch('https://api.brevo.com/v3/senders', { headers }),
      fetch('https://api.brevo.com/v3/senders/domains', { headers }),
    ]);
    const sndData = sndRes.ok ? await sndRes.json().catch(() => ({})) : {};
    const domData = domRes.ok ? await domRes.json().catch(() => ({})) : {};
    const senders = Array.isArray(sndData?.senders)
      ? sndData.senders
          .map((s) => ({
            email: String(s.email || '').trim(),
            name: String(s.name || '').trim(),
            active: Boolean(s.active),
          }))
          .filter((s) => s.email.includes('@'))
      : [];
    const authenticatedDomains = Array.isArray(domData?.domains)
      ? domData.domains
          .filter((d) => Boolean(d.authenticated))
          .map((d) => String(d.domain_name || d.domainName || '').trim().toLowerCase())
          .filter(Boolean)
      : [];

    const reqLower = cleanReqEmail.toLowerCase();
    const reqDomain = reqLower.includes('@') ? reqLower.split('@')[1] : '';
    const exactActive = senders.find((s) => s.active && s.email.toLowerCase() === reqLower);
    const isAuthDom = Boolean(reqDomain && authenticatedDomains.includes(reqDomain));
    if (exactActive || isAuthDom) {
      return { email: cleanReqEmail, name: exactActive?.name || cleanReqName };
    }
    const bestSender =
      senders.find((s) => {
        const d = s.email.toLowerCase().split('@')[1] || '';
        return s.active && authenticatedDomains.includes(d);
      }) || senders.find((s) => s.active);
    if (bestSender) {
      return {
        email: bestSender.email,
        name: bestSender.name || cleanReqName,
        adjustedFrom: cleanReqEmail !== bestSender.email ? cleanReqEmail : undefined,
      };
    }
    if (authenticatedDomains.length > 0) {
      const fallbackEmail = `contact@${authenticatedDomains[0]}`;
      return {
        email: fallbackEmail,
        name: cleanReqName,
        adjustedFrom: cleanReqEmail !== fallbackEmail ? cleanReqEmail : undefined,
      };
    }
    if (senders.length > 0) {
      return {
        invalidSenderError: `Aucun expéditeur validé actif dans Brevo (${senders.map((s) => s.email).join(', ')}). Valide ton e-mail dans Brevo -> Expéditeurs et IP.`,
        email: cleanReqEmail,
        name: cleanReqName,
      };
    }
  } catch (e) {}
  return { email: cleanReqEmail, name: cleanReqName };
}

async function sendEmailViaBrevo(env, { to, subject, text, html, replyTo, siteTheme }) {
  const brevoKey = cleanBrevoKey(env.BREVO_API_KEY);
  if (!brevoKey || !to) {
    return { sent: false, delivered: false, reason: 'BREVO_NOT_CONFIGURED' };
  }
  const senderEmail = (env.MAIL_FROM_EMAIL || 'contact@stickyandkawaii.eu').trim();
  const senderName = (env.MAIL_FROM_NAME || 'Boutique Sticky & Kawaii').trim();
  const recipients = (Array.isArray(to) ? to : [to])
    .map((e) => String(e || '').trim())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    .map((email) => ({ email }));
  if (recipients.length === 0) {
    return { sent: false, delivered: false, reason: 'INVALID_RECIPIENT' };
  }

  const baseHtml =
    html && String(html).trim()
      ? String(html)
      : buildWorkerBrandedEmailHtml({ subject, bodyText: text, siteTheme });
  const htmlContent = baseHtml.replace(
    /src="\/assets\/sticky-kawaii-logo\.jpg"/g,
    'src="https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg"'
  );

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
    return { sent: false, delivered: false, reason: `BREVO_HTTP_${res.status}`, detail: errText.slice(0, 300) };
  }
  return { sent: true, delivered: true, provider: 'brevo' };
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
        brevoConfigured: Boolean(cleanBrevoKey(env.BREVO_API_KEY)),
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

    // 4B. SumUp Mail Club Recurring Subscriptions (Setup / Verify / Renewal / Cancel)
    if (url.pathname === '/api/sumup/subscription/setup' && request.method === 'POST') {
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
        const customer = body?.customer || {};
        const email = String(customer.email || '').trim().toLowerCase();
        const fullName = String(customer.fullName || '').trim();
        if (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > 1000000) {
          return jsonResponse({ success: false, error: 'Montant mensuel invalide.' }, 400);
        }
        if (!email || !email.includes('@') || !fullName) {
          return jsonResponse({ success: false, error: 'Nom complet et e-mail valides requis.' }, 400);
        }

        const subscriptionNumber = String(body?.subscriptionNumber || `ABO-${Date.now().toString().slice(-6)}`).slice(0, 60);
        const safeEmailSlug = email.replace(/[^a-z0-9]/g, '_').slice(0, 28);
        const sumupCustomerId = String(body?.sumupCustomerId || `cus_${safeEmailSlug}_${Date.now().toString(36)}`).slice(0, 60);
        const checkoutReference = `${subscriptionNumber}-INIT`.slice(0, 90);

        if (cfg.mode === 'sandbox_simulator') {
          const testCheckoutId = `chk_sub_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
          return jsonResponse({
            success: true,
            mode: 'sandbox_simulator',
            testMode: true,
            safeTestGuaranteed: true,
            isOfficialApi: false,
            sumupCustomerId: `cus_test_${safeEmailSlug}`,
            checkoutId: testCheckoutId,
            checkoutReference,
            status: 'PENDING',
          });
        }

        const nameParts = fullName.split(/\s+/);
        const firstName = nameParts[0] || fullName;
        const lastName = nameParts.slice(1).join(' ') || firstName;
        const custRes = await fetch('https://api.sumup.com/v0.1/customers', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            customer_id: sumupCustomerId,
            personal_details: {
              first_name: firstName,
              last_name: lastName,
              email,
              phone: String(customer.phone || '').trim() || undefined,
              address: {
                country: String(customer.countryCode || 'FR').slice(0, 2).toUpperCase(),
                postal_code: String(customer.postalCode || '').trim(),
                city: String(customer.city || '').trim(),
                line_1: String(customer.addressLine1 || '').trim(),
              },
            },
          }),
        });
        if (!custRes.ok && custRes.status !== 409) {
          const errCust = await custRes.json().catch(() => ({}));
          return jsonResponse(
            {
              success: false,
              error: errCust?.message || errCust?.error_message || 'Erreur création client SumUp.',
            },
            custRes.status || 502
          );
        }

        const chkRes = await fetch('https://api.sumup.com/v0.1/checkouts', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            checkout_reference: checkoutReference,
            amount: Number((amountCents / 100).toFixed(2)),
            currency: String(body?.currency || cfg.currency || 'EUR').toUpperCase().slice(0, 3),
            merchant_code: cfg.merchantCode,
            description: String(
              body?.description || `Abonnement Mail Club ${body?.formulaName || ''} (${subscriptionNumber})`
            ).slice(0, 250),
            customer_id: sumupCustomerId,
            purpose: 'SETUP_RECURRING_PAYMENT',
          }),
        });
        const chkData = await chkRes.json().catch(() => ({}));
        if (!chkRes.ok || !chkData?.id) {
          return jsonResponse(
            {
              success: false,
              error: chkData?.message || chkData?.error_message || 'Erreur création checkout récurrent SumUp.',
            },
            chkRes.status || 502
          );
        }

        return jsonResponse({
          success: true,
          mode: cfg.mode,
          testMode: cfg.testMode,
          safeTestGuaranteed: cfg.safeTestGuaranteed,
          isOfficialApi: true,
          sumupCustomerId,
          checkoutId: chkData.id,
          checkoutReference: chkData.checkout_reference || checkoutReference,
          status: chkData.status || 'PENDING',
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur setup abonnement.' }, 500);
      }
    }

    if (url.pathname === '/api/sumup/subscription/verify' && request.method === 'POST') {
      try {
        const cfg = resolveSumupMode(env);
        const body = await request.json();
        const checkoutId = String(body?.checkoutId || '').trim();
        const sumupCustomerId = String(body?.sumupCustomerId || '').trim();
        const simulatedOutcome = String(body?.simulatedOutcome || 'PAID').toUpperCase();
        if (!checkoutId) {
          return jsonResponse({ success: false, error: 'checkoutId manquant.' }, 400);
        }

        const isSimulated = checkoutId.startsWith('chk_sub_test_');
        if (isSimulated) {
          if (!cfg.testMode) {
            return jsonResponse({ success: false, error: 'Simulations désactivées hors mode test.' }, 403);
          }
          if (simulatedOutcome === 'FAILED' || simulatedOutcome === 'CANCELLED') {
            return jsonResponse({ success: true, paid: false, status: simulatedOutcome, isTest: true });
          }
          return jsonResponse({
            success: true,
            paid: true,
            status: 'PAID',
            isTest: true,
            sumupCustomerId,
            sumupPaymentToken: `tok_test_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            cardBrand: 'VISA',
            cardLast4: '4242',
            transactionId: `tx_sub_test_${Date.now()}`,
            transactionCode: `TEST-ABO-${Math.floor(Math.random() * 90000 + 10000)}`,
          });
        }

        if (!cfg.apiKey) {
          return jsonResponse({ success: false, error: 'Clé API SumUp manquante.' }, 503);
        }
        const chkRes = await fetch(`https://api.sumup.com/v0.1/checkouts/${encodeURIComponent(checkoutId)}`, {
          headers: { Authorization: `Bearer ${cfg.apiKey}` },
        });
        const chkData = await chkRes.json().catch(() => ({}));
        if (!chkRes.ok) {
          return jsonResponse({ success: false, error: chkData?.message || 'Erreur vérification SumUp.' }, chkRes.status || 502);
        }
        if (String(chkData?.status || '').toUpperCase() !== 'PAID') {
          return jsonResponse({ success: true, paid: false, status: chkData?.status || 'PENDING', isTest: cfg.testMode });
        }
        const firstTx = Array.isArray(chkData?.transactions)
          ? chkData.transactions.find((t) => String(t?.status).toUpperCase() === 'SUCCESSFUL') || chkData.transactions[0]
          : null;

        let token = '';
        let cardBrand = '';
        let cardLast4 = '';
        if (sumupCustomerId) {
          const instRes = await fetch(
            `https://api.sumup.com/v0.1/customers/${encodeURIComponent(sumupCustomerId)}/payment-instruments`,
            { headers: { Authorization: `Bearer ${cfg.apiKey}` } }
          );
          if (instRes.ok) {
            const instruments = await instRes.json().catch(() => []);
            const list = Array.isArray(instruments) ? instruments : instruments?.items || [];
            const activeCard = list.find((pi) => pi?.active !== false && pi?.token) || list[0];
            if (activeCard) {
              token = String(activeCard.token || '');
              cardBrand = String(activeCard?.card?.type || 'CARTE');
              cardLast4 = String(activeCard?.card?.last_4_digits || '');
            }
          }
        }

        return jsonResponse({
          success: true,
          paid: true,
          status: 'PAID',
          isTest: cfg.testMode,
          sumupCustomerId,
          sumupPaymentToken: token,
          cardBrand,
          cardLast4,
          transactionId: firstTx?.id || chkData?.transaction_id || null,
          transactionCode: firstTx?.transaction_code || chkData?.transaction_code || null,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur vérification abonnement.' }, 500);
      }
    }

    if (url.pathname === '/api/sumup/subscription/charge-renewal' && request.method === 'POST') {
      try {
        const cfg = resolveSumupMode(env);
        const body = await request.json();
        const sub = body?.subscription;
        if (!sub || !sub.sumupCustomerId || !sub.sumupPaymentToken) {
          return jsonResponse({ success: false, error: 'Données et jeton SumUp requis.' }, 400);
        }
        const isTest = Boolean(sub.isTest) || String(sub.sumupPaymentToken).startsWith('tok_test_');
        const now = Date.now();
        let paid = false;
        let checkoutId = '';
        let transactionId = '';
        let transactionCode = '';
        let errMsg = '';

        if (isTest || cfg.mode === 'sandbox_simulator') {
          if (!cfg.testMode && !isTest) {
            return jsonResponse({ success: false, error: 'Test désactivé en production.' }, 403);
          }
          if (String(body?.simulatedOutcome || 'PAID').toUpperCase() === 'FAILED') {
            paid = false;
            errMsg = 'Paiement mensuel simulé comme refusé (test).';
          } else {
            paid = true;
            checkoutId = `chk_ren_test_${now}`;
            transactionId = `tx_ren_test_${now}`;
            transactionCode = `TEST-REN-${Math.floor(Math.random() * 90000 + 10000)}`;
          }
        } else {
          if (!cfg.apiKey || !cfg.merchantCode) {
            return jsonResponse({ success: false, error: 'Clés SumUp manquantes.' }, 503);
          }
          const createRes = await fetch('https://api.sumup.com/v0.1/checkouts', {
            method: 'POST',
            headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              checkout_reference: `REN-${sub.subscriptionNumber}-${now}`.slice(0, 90),
              amount: Number((Number(sub.amountCents || 0) / 100).toFixed(2)),
              currency: String(sub.currency || cfg.currency || 'EUR').toUpperCase(),
              merchant_code: cfg.merchantCode,
              customer_id: sub.sumupCustomerId,
              description: `Renouvellement Mail Club ${sub.formulaName} (${sub.subscriptionNumber})`.slice(0, 250),
            }),
          });
          const created = await createRes.json().catch(() => ({}));
          if (!createRes.ok || !created?.id) {
            errMsg = created?.message || 'Erreur création checkout renouvellement SumUp.';
          } else {
            checkoutId = created.id;
            const payRes = await fetch(`https://api.sumup.com/v0.1/checkouts/${encodeURIComponent(checkoutId)}`, {
              method: 'PUT',
              headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                payment_type: 'card',
                customer_id: sub.sumupCustomerId,
                token: sub.sumupPaymentToken,
              }),
            });
            const payData = await payRes.json().catch(() => ({}));
            if (payRes.ok && String(payData?.status || '').toUpperCase() === 'PAID') {
              paid = true;
              const tx = Array.isArray(payData?.transactions)
                ? payData.transactions.find((t) => String(t?.status).toUpperCase() === 'SUCCESSFUL') || payData.transactions[0]
                : null;
              transactionId = tx?.id || payData?.transaction_id || '';
              transactionCode = tx?.transaction_code || payData?.transaction_code || '';
            } else {
              errMsg = payData?.message || payData?.error_message || `Échec paiement (${payData?.status || payRes.status}).`;
            }
          }
        }

        const event = {
          id: `evt_${now}_${Math.random().toString(36).substring(2, 7)}`,
          type: 'renewal',
          status: paid ? 'PAID' : 'FAILED',
          amountCents: Number(sub.amountCents || 0),
          checkoutId: checkoutId || undefined,
          transactionId: transactionId || undefined,
          transactionCode: transactionCode || undefined,
          errorMessage: errMsg || undefined,
          isTest,
          at: now,
        };
        return jsonResponse({ success: true, paid, event, error: paid ? undefined : errMsg });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur renouvellement.' }, 500);
      }
    }

    if (url.pathname === '/api/sumup/subscription/cancel' && request.method === 'POST') {
      try {
        const cfg = resolveSumupMode(env);
        const body = await request.json();
        const cancelMode = body?.cancelMode === 'immediate' ? 'immediate' : 'period_end';
        const sumupCustomerId = String(body?.sumupCustomerId || '').trim();
        const sumupPaymentToken = String(body?.sumupPaymentToken || '').trim();
        const isTest = Boolean(body?.isTest) || sumupPaymentToken.startsWith('tok_test_');
        if (cancelMode === 'immediate' && !isTest && cfg.apiKey && sumupCustomerId && sumupPaymentToken) {
          await fetch(
            `https://api.sumup.com/v0.1/customers/${encodeURIComponent(sumupCustomerId)}/payment-instruments/${encodeURIComponent(sumupPaymentToken)}`,
            { method: 'DELETE', headers: { Authorization: `Bearer ${cfg.apiKey}` } }
          ).catch(() => {});
        }
        return jsonResponse({ success: true, cancelMode });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur résiliation.' }, 500);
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
          html: body?.html,
          replyTo: body?.replyTo,
          siteTheme: body?.siteTheme,
        });
        return jsonResponse({ success: true, ...result });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur envoi e-mail.' }, 500);
      }
    }

    // 6. Optional Brevo Newsletter Sync
    if (url.pathname === '/api/shop/newsletter-sync' && request.method === 'POST') {
      try {
        const brevoKey = cleanBrevoKey(env.BREVO_API_KEY);
        const body = await request.json();
        const bodyListId = body?.listId ? Number(body.listId) : NaN;
        const envListId = Number(env.BREVO_LIST_ID || 0);
        const brevoListId = Number.isFinite(bodyListId) && bodyListId > 0 ? bodyListId : envListId;
        const email = String(body?.email || '').trim().toLowerCase();
        const firstName = String(body?.firstName || '').trim().slice(0, 80);
        const isUnsubscribed = Boolean(body?.unsubscribed) || String(body?.action || '') === 'unsubscribe';
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return jsonResponse({ success: false, error: 'E-mail invalide.' }, 400);
        }
        if (!brevoKey) {
          return jsonResponse({ success: true, synced: false, provider: 'local_only', reason: 'BREVO_NOT_CONFIGURED' });
        }

        const payload = {
          email,
          updateEnabled: true,
          emailBlacklisted: isUnsubscribed,
          ...(firstName ? { attributes: { PRENOM: firstName, FIRSTNAME: firstName } } : {}),
          ...(!isUnsubscribed && brevoListId > 0 ? { listIds: [brevoListId] } : {}),
          ...(isUnsubscribed && brevoListId > 0 ? { unlinkListIds: [brevoListId] } : {}),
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
        if (!r.ok) {
          const errBody = await r.json().catch(() => ({}));
          return jsonResponse({
            success: true,
            synced: false,
            provider: 'brevo',
            warning: errBody?.message || `HTTP ${r.status}`,
          });
        }
        return jsonResponse({ success: true, synced: true, provider: 'brevo' });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur sync Brevo.' }, 500);
      }
    }

    // 6B. Brevo Newsletter Studio Status, Events, Stats, Drafts & Sending
    if (url.pathname === '/api/shop/brevo-status' && request.method === 'GET') {
      const brevoKey = cleanBrevoKey(env.BREVO_API_KEY);
      const listIdRaw = String(env.BREVO_LIST_ID || '').trim();
      const activeListId = listIdRaw && /^\d+$/.test(listIdRaw) ? parseInt(listIdRaw, 10) : null;
      const defaultSenderEmail = String(env.MAIL_FROM_EMAIL || env.SMTP_USER || 'contact@stickyandkawaii.eu').trim();
      const defaultSenderName = String(env.MAIL_FROM_NAME || 'Sticky & Kawaii').trim();

      if (!brevoKey) {
        return jsonResponse({
          success: true,
          configured: false,
          connected: false,
          activeListId,
          lists: [],
          senders: [],
          defaultSenderEmail,
          defaultSenderName,
          message: 'Clé serveur BREVO_API_KEY non renseignée.',
        });
      }

      try {
        const headers = { 'api-key': brevoKey, Accept: 'application/json' };
        const [accRes, listsRes, sendersRes] = await Promise.all([
          fetch('https://api.brevo.com/v3/account', { headers }),
          fetch('https://api.brevo.com/v3/contacts/lists?limit=50&offset=0', { headers }),
          fetch('https://api.brevo.com/v3/senders', { headers }),
        ]);

        const accData = await accRes.json().catch(() => ({}));
        const listsData = await listsRes.json().catch(() => ({}));
        const sendersData = await sendersRes.json().catch(() => ({}));

        if (!accRes.ok) {
          return jsonResponse({
            success: true,
            configured: true,
            connected: false,
            activeListId,
            lists: [],
            senders: [],
            defaultSenderEmail,
            defaultSenderName,
            message: accData?.message || `Erreur Brevo HTTP ${accRes.status}`,
          });
        }

        const lists = Array.isArray(listsData?.lists)
          ? listsData.lists.map((l) => ({
              id: Number(l.id),
              name: String(l.name || `Liste #${l.id}`),
              totalSubscribers: Number(l.uniqueSubscribers ?? l.totalSubscribers ?? 0),
            }))
          : [];
        const senders = Array.isArray(sendersData?.senders)
          ? sendersData.senders.map((s) => ({
              id: Number(s.id),
              name: String(s.name || defaultSenderName),
              email: String(s.email || ''),
              active: Boolean(s.active),
            }))
          : [];

        const activeBrevoSender = senders.find((s) => s.active) || senders[0];
        return jsonResponse({
          success: true,
          configured: true,
          connected: true,
          accountEmail: String(accData?.email || ''),
          companyName: String(accData?.companyName || ''),
          activeListId: activeListId || (lists[0]?.id ?? null),
          lists,
          senders,
          defaultSenderEmail: activeBrevoSender?.email || defaultSenderEmail,
          defaultSenderName: activeBrevoSender?.name || defaultSenderName,
        });
      } catch (err) {
        return jsonResponse({
          success: true,
          configured: true,
          connected: false,
          activeListId,
          lists: [],
          senders: [],
          defaultSenderEmail,
          defaultSenderName,
          message: err?.message || "Impossible de joindre l'API Brevo.",
        });
      }
    }

    if (url.pathname === '/api/shop/brevo-events' && request.method === 'GET') {
      const brevoKey = cleanBrevoKey(env.BREVO_API_KEY);
      if (!brevoKey) {
        return jsonResponse({ success: true, configured: false, events: [], domains: [] });
      }
      try {
        const headers = { 'api-key': brevoKey, Accept: 'application/json' };
        const limitRaw = Number(url.searchParams.get('limit') || 10);
        const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(25, Math.round(limitRaw))) : 10;
        const emailFilter = String(url.searchParams.get('email') || '').trim().toLowerCase();

        const eventsUrl = new URL('https://api.brevo.com/v3/smtp/statistics/events');
        eventsUrl.searchParams.set('limit', String(limit));
        eventsUrl.searchParams.set('sort', 'desc');
        if (emailFilter && emailFilter.includes('@')) {
          eventsUrl.searchParams.set('email', emailFilter);
        }

        const [eventsRes, domainsRes] = await Promise.all([
          fetch(eventsUrl.toString(), { headers }),
          fetch('https://api.brevo.com/v3/senders/domains', { headers }),
        ]);
        const eventsData = await eventsRes.json().catch(() => ({}));
        const domainsData = await domainsRes.json().catch(() => ({}));

        const events = Array.isArray(eventsData?.events)
          ? eventsData.events.map((ev) => ({
              date: String(ev.date || ''),
              email: String(ev.email || ''),
              from: String(ev.from || ''),
              subject: String(ev.subject || ''),
              event: String(ev.event || ''),
              reason: ev.reason ? String(ev.reason) : undefined,
              messageId: String(ev.messageId || ''),
            }))
          : [];
        const domains = Array.isArray(domainsData?.domains)
          ? domainsData.domains.map((d) => ({
              domainName: String(d.domain_name || d.domainName || ''),
              authenticated: Boolean(d.authenticated),
              verified: Boolean(d.verified),
            }))
          : [];
        return jsonResponse({ success: true, configured: true, events, domains });
      } catch (err) {
        return jsonResponse(
          { success: false, events: [], domains: [], error: err?.message || 'Impossible de lire les événements Brevo.' },
          500
        );
      }
    }

    if (url.pathname === '/api/shop/brevo-campaigns-stats' && request.method === 'GET') {
      const brevoKey = cleanBrevoKey(env.BREVO_API_KEY);
      const round1 = (val) => Math.round(val * 10) / 10;
      const computeRates = (raw) => {
        const sent = Math.max(0, raw.sent);
        const delivered = Math.max(0, raw.delivered);
        const failed = Math.max(0, raw.hardBounces + raw.softBounces);
        const rateBaseOpen = delivered > 0 ? delivered : sent;
        return {
          sent,
          delivered,
          deliveryRate: sent > 0 ? round1((delivered / sent) * 100) : 0,
          failed,
          hardBounces: raw.hardBounces,
          softBounces: raw.softBounces,
          failureRate: sent > 0 ? round1((failed / sent) * 100) : 0,
          unsubscribed: raw.unsubscribed,
          unsubscribeRate: rateBaseOpen > 0 ? round1((raw.unsubscribed / rateBaseOpen) * 100) : 0,
          complaints: raw.complaints,
          uniqueOpens: raw.uniqueOpens,
          totalOpens: raw.totalOpens,
          openRate: rateBaseOpen > 0 ? round1((raw.uniqueOpens / rateBaseOpen) * 100) : 0,
          uniqueClicks: raw.uniqueClicks,
          totalClicks: raw.totalClicks,
          clickRate: rateBaseOpen > 0 ? round1((raw.uniqueClicks / rateBaseOpen) * 100) : 0,
        };
      };

      if (!brevoKey) {
        return jsonResponse({
          success: true,
          configured: false,
          connected: false,
          campaigns: [],
          summary: {
            totalCampaigns: 0,
            sentCampaigns: 0,
            totalSent: 0,
            totalDelivered: 0,
            totalFailed: 0,
            totalUnsubscribed: 0,
            avgDeliveryRate: 0,
            avgFailureRate: 0,
            avgOpenRate: 0,
            avgClickRate: 0,
          },
        });
      }

      try {
        const headers = { 'api-key': brevoKey, Accept: 'application/json' };
        const listRes = await fetch(
          'https://api.brevo.com/v3/emailCampaigns?limit=50&offset=0&sort=desc&statistics=globalStats',
          { headers }
        );
        const listData = await listRes.json().catch(() => ({}));
        if (!listRes.ok) {
          return jsonResponse(
            {
              success: false,
              connected: false,
              campaigns: [],
              error: listData?.message || `Erreur Brevo HTTP ${listRes.status}`,
            },
            400
          );
        }

        const brevoRawList = (Array.isArray(listData?.campaigns) ? listData.campaigns : []).filter(
          (camp) => String(camp?.name || '').trim() !== '__studio_test_draft__'
        );

        const allCampaigns = await Promise.all(
          brevoRawList.map(async (camp, idx) => {
            let gs = camp?.statistics?.globalStats;
            if (!gs && idx < 15 && camp?.id && camp?.status === 'sent') {
              try {
                const detailRes = await fetch(`https://api.brevo.com/v3/emailCampaigns/${camp.id}`, { headers });
                if (detailRes.ok) {
                  const detailData = await detailRes.json().catch(() => ({}));
                  gs = detailData?.statistics?.globalStats || gs;
                }
              } catch {}
            }
            const g = gs || {};
            const rawStatus = String(camp.status || 'draft').toLowerCase();
            const normalizedStatus =
              rawStatus === 'sent'
                ? 'sent'
                : rawStatus === 'queued' || rawStatus === 'in_process' || rawStatus === 'inprocess'
                ? 'in_process'
                : rawStatus === 'scheduled'
                ? 'scheduled'
                : rawStatus === 'suspended'
                ? 'suspended'
                : rawStatus === 'archive'
                ? 'archive'
                : 'draft';
            return {
              id: `brevo_${camp.id}`,
              brevoCampaignId: Number(camp.id),
              name: String(camp.name || `Campagne #${camp.id}`),
              subject: String(camp.subject || ''),
              status: normalizedStatus,
              source: 'brevo_campaign',
              sentAt: camp.sentDate || camp.scheduledAt || camp.createdAt,
              stats: computeRates({
                sent: Number(g.sent || 0),
                delivered: Number(g.delivered || 0),
                hardBounces: Number(g.hardBounces || 0),
                softBounces: Number(g.softBounces || 0),
                unsubscribed: Number(g.unsubscriptions || 0),
                complaints: Number(g.complaints || 0),
                uniqueOpens: Number(g.uniqueViews ?? g.viewed ?? 0),
                totalOpens: Number(g.viewed ?? g.uniqueViews ?? 0),
                uniqueClicks: Number(g.uniqueClicks ?? g.clickers ?? 0),
                totalClicks: Number(g.clicksCount ?? g.uniqueClicks ?? 0),
              }),
            };
          })
        );

        allCampaigns.sort((a, b) => {
          const ta = a.sentAt ? new Date(a.sentAt).getTime() : 0;
          const tb = b.sentAt ? new Date(b.sentAt).getTime() : 0;
          return tb - ta;
        });

        const sentWithVolume = allCampaigns.filter((c) => c.stats.sent > 0);
        const totalSent = sentWithVolume.reduce((acc, c) => acc + c.stats.sent, 0);
        const totalDelivered = sentWithVolume.reduce((acc, c) => acc + c.stats.delivered, 0);
        const totalFailed = sentWithVolume.reduce((acc, c) => acc + c.stats.failed, 0);
        const totalUnsubscribed = sentWithVolume.reduce((acc, c) => acc + c.stats.unsubscribed, 0);
        const totalUniqueOpens = sentWithVolume.reduce((acc, c) => acc + c.stats.uniqueOpens, 0);
        const totalUniqueClicks = sentWithVolume.reduce((acc, c) => acc + c.stats.uniqueClicks, 0);
        const rateDenom = totalDelivered > 0 ? totalDelivered : totalSent;

        return jsonResponse({
          success: true,
          configured: true,
          connected: true,
          campaigns: allCampaigns,
          summary: {
            totalCampaigns: allCampaigns.length,
            sentCampaigns: allCampaigns.filter((c) => c.status === 'sent').length,
            totalSent,
            totalDelivered,
            totalFailed,
            totalUnsubscribed,
            avgDeliveryRate: totalSent > 0 ? round1((totalDelivered / totalSent) * 100) : 0,
            avgFailureRate: totalSent > 0 ? round1((totalFailed / totalSent) * 100) : 0,
            avgOpenRate: rateDenom > 0 ? round1((totalUniqueOpens / rateDenom) * 100) : 0,
            avgClickRate: rateDenom > 0 ? round1((totalUniqueClicks / rateDenom) * 100) : 0,
          },
        });
      } catch (err) {
        return jsonResponse(
          {
            success: false,
            connected: false,
            campaigns: [],
            error: err?.message || 'Impossible de récupérer les statistiques Brevo.',
          },
          500
        );
      }
    }

    if (url.pathname === '/api/shop/brevo-campaign-recipients' && request.method === 'GET') {
      const brevoKey = cleanBrevoKey(env.BREVO_API_KEY);
      if (!brevoKey) {
        return jsonResponse(
          { success: false, error: 'Clé BREVO_API_KEY manquante côté serveur.' },
          400
        );
      }

      const source = String(url.searchParams.get('source') || 'brevo_campaign').trim();
      const campaignIdRaw = String(url.searchParams.get('campaignId') || '').trim();
      const brevoCampaignIdRaw = Number(
        url.searchParams.get('brevoCampaignId') ||
          (campaignIdRaw.startsWith('brevo_') ? campaignIdRaw.slice(6) : campaignIdRaw)
      );

      const headers = {
        'api-key': brevoKey,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };

      const parseBrevoCsv = (csvText) => {
        const cleaned = String(csvText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const lines = cleaned.split('\n').filter((l) => l.trim().length > 0);
        if (lines.length === 0) return [];
        const firstLine = lines[0];
        const semiCount = (firstLine.match(/;/g) || []).length;
        const commaCount = (firstLine.match(/,/g) || []).length;
        const tabCount = (firstLine.match(/\t/g) || []).length;
        const delimiter = semiCount >= commaCount && semiCount >= tabCount && semiCount > 0 ? ';' : tabCount > commaCount ? '\t' : ',';

        const splitRow = (line) => {
          const cells = [];
          let cur = '';
          let inQuotes = false;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
              if (inQuotes && line[i + 1] === '"') {
                cur += '"';
                i++;
              } else {
                inQuotes = !inQuotes;
              }
            } else if (ch === delimiter && !inQuotes) {
              cells.push(cur.trim());
              cur = '';
            } else {
              cur += ch;
            }
          }
          cells.push(cur.trim());
          return cells;
        };

        const rawHeaders = splitRow(lines[0]).map((h) => h.replace(/^"|"$/g, '').trim());
        const upperHeaders = rawHeaders.map((h) => h.toUpperCase());
        const rows = [];
        for (let r = 1; r < lines.length; r++) {
          const vals = splitRow(lines[r]);
          const upper = {};
          const urlCols = [];
          upperHeaders.forEach((h, idx) => {
            const val = String(vals[idx] ?? '').trim();
            upper[h] = val;
            if (/^https?:\/\//i.test(rawHeaders[idx] || '') && val && val !== '0') {
              urlCols.push({ url: rawHeaders[idx], val });
            }
          });
          if (!upper.EMAIL && !upper.EMAIL_ID) {
            const anyEmail = vals.find((v) => v.includes('@') && v.includes('.'));
            if (anyEmail) upper.EMAIL = anyEmail.trim();
          }
          rows.push({ upper, urlCols });
        }
        return rows;
      };

      const pickField = (row, keys) => {
        for (const k of keys) {
          if (row[k]) return row[k];
        }
        return '';
      };

      const buildName = (row) => {
        const full = pickField(row, ['NAME', 'NOM_COMPLET', 'FULLNAME']);
        if (full) return full;
        const first = pickField(row, ['FIRSTNAME', 'PRENOM', 'FIRST_NAME']);
        const last = pickField(row, ['LASTNAME', 'NOM', 'LAST_NAME']);
        const combined = [first, last].filter(Boolean).join(' ').trim();
        return combined || undefined;
      };

      try {
        if (source === 'subscribers_batch' || !Number.isFinite(brevoCampaignIdRaw) || brevoCampaignIdRaw <= 0) {
          const tagId = campaignIdRaw.startsWith('nl_') ? campaignIdRaw : `nl_${campaignIdRaw}`;
          const eventsUrl = new URL('https://api.brevo.com/v3/smtp/statistics/events');
          eventsUrl.searchParams.set('tag', tagId);
          eventsUrl.searchParams.set('limit', '1000');
          eventsUrl.searchParams.set('days', '90');
          eventsUrl.searchParams.set('sort', 'desc');

          const evRes = await fetch(eventsUrl.toString(), { headers });
          const evData = await evRes.json().catch(() => ({}));
          if (!evRes.ok) {
            return jsonResponse(
              { success: false, error: evData?.message || `Erreur Brevo HTTP ${evRes.status}` },
              400
            );
          }

          const rawEvents = Array.isArray(evData?.events) ? evData.events : [];
          const errorsMap = new Map();
          const openedMap = new Map();
          const clickedMap = new Map();
          const unsubMap = new Map();
          const linksAgg = new Map();

          for (const ev of rawEvents) {
            const email = String(ev?.email || '').trim().toLowerCase();
            if (!email) continue;
            const kind = String(ev?.event || '').toLowerCase();
            const date = ev?.date ? String(ev.date) : undefined;
            const reason = ev?.reason ? String(ev.reason) : undefined;
            const link = ev?.link ? String(ev.link) : undefined;

            if (
              kind === 'hardbounces' ||
              kind === 'hardbounce' ||
              kind === 'softbounces' ||
              kind === 'softbounce' ||
              kind === 'blocked' ||
              kind === 'invalid' ||
              kind === 'error' ||
              kind === 'spam' ||
              kind === 'complaint' ||
              kind === 'complaints' ||
              kind === 'deferred'
            ) {
              const label =
                kind.includes('hard')
                  ? 'Rebond permanent'
                  : kind.includes('soft')
                  ? 'Rebond temporaire'
                  : kind === 'blocked'
                  ? 'Bloqué'
                  : kind === 'invalid'
                  ? 'Adresse invalide'
                  : kind.includes('spam') || kind.includes('complaint')
                  ? 'Plainte spam'
                  : kind === 'deferred'
                  ? 'Différé'
                  : 'Erreur d’envoi';
              const k = `${email}__${label}`;
              if (!errorsMap.has(k)) {
                errorsMap.set(k, { email, type: label, reason, date });
              }
            } else if (kind === 'opened' || kind === 'uniqueopened' || kind === 'unique_opened') {
              const prev = openedMap.get(email);
              if (prev) {
                prev.count += 1;
                if (!prev.date && date) prev.date = date;
              } else {
                openedMap.set(email, { email, count: 1, date });
              }
            } else if (kind === 'clicks' || kind === 'click' || kind === 'clicked' || kind === 'uniqueclicked') {
              const k = `${email}__${link || ''}`;
              const prev = clickedMap.get(k);
              if (prev) {
                prev.count += 1;
                if (!prev.date && date) prev.date = date;
              } else {
                clickedMap.set(k, { email, link, count: 1, date });
              }
              if (link) {
                const lPrev = linksAgg.get(link) || { url: link, totalClicks: 0, emails: new Set() };
                lPrev.totalClicks += 1;
                lPrev.emails.add(email);
                linksAgg.set(link, lPrev);
              }
            } else if (kind === 'unsubscribed' || kind === 'unsubscription') {
              if (!unsubMap.has(email)) {
                unsubMap.set(email, { email, date });
              }
            }
          }

          return jsonResponse({
            success: true,
            source: 'subscribers_batch',
            errors: Array.from(errorsMap.values()),
            opened: Array.from(openedMap.values()),
            clicked: Array.from(clickedMap.values()),
            unsubscribed: Array.from(unsubMap.values()),
            links: Array.from(linksAgg.values()).map((l) => ({
              url: l.url,
              uniqueClicks: l.emails.size,
              totalClicks: l.totalClicks,
            })),
            warnings: [],
          });
        }

        const forceRefresh = String(url.searchParams.get('force') || '') === '1';
        const campRes = await fetch(
          `https://api.brevo.com/v3/emailCampaigns/${brevoCampaignIdRaw}?excludeHtmlContent=true`,
          { headers }
        );
        const campData = await campRes.json().catch(() => ({}));
        if (!campRes.ok) {
          return jsonResponse(
            { success: false, error: campData?.message || `Erreur Brevo HTTP ${campRes.status}` },
            400
          );
        }

        const rawGs = campData?.statistics?.globalStats || {};
        const campStatsArr = Array.isArray(campData?.statistics?.campaignStats)
          ? campData.statistics.campaignStats
          : [];
        const sumStat = (key) =>
          Math.max(
            Number(rawGs[key] || 0),
            campStatsArr.reduce((acc, item) => acc + Number(item?.[key] || 0), 0)
          );
        const gs = {
          sent: sumStat('sent'),
          delivered: sumStat('delivered'),
          hardBounces: sumStat('hardBounces'),
          softBounces: sumStat('softBounces'),
          uniqueViews: sumStat('uniqueViews'),
          viewed: sumStat('viewed'),
          uniqueClicks: Math.max(sumStat('uniqueClicks'), sumStat('clickers')),
          unsubscriptions: sumStat('unsubscriptions'),
          complaints: sumStat('complaints'),
        };
        const linksStatsObj = campData?.statistics?.linksStats || {};
        const links = Object.entries(linksStatsObj)
          .map(([linkUrl, info]) => ({
            url: String(linkUrl),
            uniqueClicks: Number(info?.uniqueClickCount ?? info?.uniqueClicks ?? info?.clickers ?? 0),
            totalClicks: Number(info?.clickCount ?? info?.clicks ?? info?.totalClicks ?? 0),
          }))
          .sort((a, b) => b.totalClicks - a.totalClicks);

        const warnings = [];
        const errors = [];
        const opened = [];
        const clicked = [];
        const unsubscribed = [];

        const seenErr = new Set();
        const seenOpen = new Set();
        const seenClick = new Set();
        const seenUnsub = new Set();

        const ingestCsvRows = (rows) => {
          for (const { upper: row, urlCols } of rows) {
            const email = pickField(row, ['EMAIL_ID', 'EMAIL', 'E-MAIL', 'MAIL', 'RECIPIENT']).toLowerCase();
            if (!email) continue;
            const name = buildName(row);

            const hbDate = pickField(row, ['HARD_BOUNCE_DATE']);
            const hbReason = pickField(row, ['HARD_BOUNCE_REASON']);
            if (hbDate || hbReason) {
              const k = `${email}__Rebond permanent`;
              if (!seenErr.has(k)) {
                seenErr.add(k);
                errors.push({
                  email,
                  name,
                  type: 'Rebond permanent',
                  reason: hbReason || undefined,
                  date: hbDate || undefined,
                });
              }
            }

            const sbDate = pickField(row, ['SOFT_BOUNCE_DATE']);
            const sbReason = pickField(row, ['SOFT_BOUNCE_REASON']);
            if (sbDate || sbReason) {
              const k = `${email}__Rebond temporaire`;
              if (!seenErr.has(k)) {
                seenErr.add(k);
                errors.push({
                  email,
                  name,
                  type: 'Rebond temporaire',
                  reason: sbReason || undefined,
                  date: sbDate || undefined,
                });
              }
            }

            const complaintDate = pickField(row, ['COMPLAINT_DATE']);
            if (complaintDate) {
              const k = `${email}__Plainte spam`;
              if (!seenErr.has(k)) {
                seenErr.add(k);
                errors.push({
                  email,
                  name,
                  type: 'Plainte spam',
                  reason: 'Signalé comme spam par le destinataire',
                  date: complaintDate,
                });
              }
            }

            const openDate = pickField(row, ['OPEN_DATE']);
            const rawOpens = Number(pickField(row, ['TOTAL OPENS', 'OPENS', 'OPEN_COUNT']) || 0);
            const mppOpens = Number(pickField(row, ['TOTAL APPLE MPP OPENS']) || 0);
            const totalOpens = rawOpens > 0 ? rawOpens : mppOpens;
            if (openDate || totalOpens > 0) {
              if (!seenOpen.has(email)) {
                seenOpen.add(email);
                opened.push({
                  email,
                  name,
                  count: totalOpens > 0 ? totalOpens : undefined,
                  date: openDate || undefined,
                });
              }
            }

            const clickedCount = Number(
              pickField(row, ['CLICKED_LINKS_COUNT', 'CLICKS', 'CLICK_COUNT']) || 0
            );
            if (urlCols.length > 0) {
              for (const u of urlCols) {
                const k = `${email}__${u.url}`;
                if (!seenClick.has(k)) {
                  seenClick.add(k);
                  const numericCount = /^\d+$/.test(u.val) ? Number(u.val) : undefined;
                  const clickDate = !numericCount ? u.val : openDate || pickField(row, ['SEND_DATE']) || undefined;
                  clicked.push({
                    email,
                    name,
                    link: u.url,
                    count: numericCount && numericCount > 0 ? numericCount : undefined,
                    date: clickDate,
                  });
                }
              }
            } else if (clickedCount > 0) {
              const fallbackLink = pickField(row, ['LINK', 'URL', 'CLICKED_URL']) || undefined;
              const k = `${email}__${fallbackLink || ''}`;
              if (!seenClick.has(k)) {
                seenClick.add(k);
                const clickDate = pickField(row, ['CLICK_DATE', 'OPEN_DATE', 'SEND_DATE']) || undefined;
                clicked.push({
                  email,
                  name,
                  link: fallbackLink,
                  count: clickedCount,
                  date: clickDate,
                });
              }
            }

            const unsubDate = pickField(row, ['UNSUBSCRIBE_DATE']);
            if (unsubDate) {
              if (!seenUnsub.has(email)) {
                seenUnsub.add(email);
                unsubscribed.push({ email, name, date: unsubDate });
              }
            }
          }
        };

        const runSingleAllExport = async () => {
          const expRes = await fetch(
            `https://api.brevo.com/v3/emailCampaigns/${brevoCampaignIdRaw}/exportRecipients`,
            {
              method: 'POST',
              headers,
              body: JSON.stringify({ recipientsType: 'all' }),
            }
          );
          const expRawText = await expRes.text().catch(() => '');
          let expData = {};
          try {
            expData = expRawText ? JSON.parse(expRawText) : {};
          } catch {
            expData = {};
          }
          if (!expRes.ok) {
            const msg = String(expData?.message || expRawText || `HTTP ${expRes.status}`);
            if (!msg.toLowerCase().includes('no data') && !msg.toLowerCase().includes('empty')) {
              warnings.push(`Export Brevo : ${msg}`);
            }
            return { ok: false, throttled: false, rows: [] };
          }
          const processId = expData?.processId;
          if (!processId) {
            if (expRawText && (expRawText.includes('Email_ID') || expRawText.includes(';'))) {
              return { ok: true, throttled: false, rows: parseBrevoCsv(expRawText) };
            }
            return { ok: false, throttled: true, rows: [] };
          }

          const delays = [400, 600, 800, 1000, 1100, 1300, 1500];
          for (const ms of delays) {
            await new Promise((resolve) => setTimeout(resolve, ms));
            const pRes = await fetch(`https://api.brevo.com/v3/processes/${processId}`, { headers });
            const pData = await pRes.json().catch(() => ({}));
            if (pRes.ok && pData?.status === 'completed') {
              if (!pData?.export_url) {
                return { ok: true, throttled: false, rows: [] };
              }
              const csvRes = await fetch(String(pData.export_url));
              if (csvRes.ok) {
                const csvText = await csvRes.text();
                return { ok: true, throttled: false, rows: parseBrevoCsv(csvText) };
              }
              return { ok: false, throttled: false, rows: [] };
            }
            if (pRes.ok && (pData?.status === 'failed' || pData?.status === 'error')) {
              return { ok: false, throttled: false, rows: [] };
            }
          }
          warnings.push('L’export Brevo est encore en cours de préparation (clique sur Rafraîchir dans quelques secondes).');
          return { ok: false, throttled: false, rows: [] };
        };

        const loadExistingProcessCsvs = async () => {
          try {
            const prRes = await fetch('https://api.brevo.com/v3/processes?limit=50&offset=0&sort=desc', {
              headers,
            });
            if (!prRes.ok) return 0;
            const prData = await prRes.json().catch(() => ({}));
            const procs = Array.isArray(prData?.processes) ? prData.processes : [];
            const encodedMarker = `campaign-%5B${brevoCampaignIdRaw}%5D`;
            const plainMarker = `campaign-[${brevoCampaignIdRaw}]`;
            const matching = procs
              .filter(
                (p) =>
                  p?.status === 'completed' &&
                  String(p?.name || '').toUpperCase() === 'CAMPAIGN_USER_DETAILS' &&
                  typeof p?.export_url === 'string' &&
                  (p.export_url.includes(encodedMarker) || p.export_url.includes(plainMarker))
              )
              .slice(0, 6);

            if (matching.length === 0) return 0;
            const csvTexts = await Promise.all(
              matching.map(async (p) => {
                try {
                  const r = await fetch(String(p.export_url));
                  return r.ok ? await r.text() : '';
                } catch {
                  return '';
                }
              })
            );
            let loadedFiles = 0;
            for (const txt of csvTexts) {
              if (txt) {
                loadedFiles += 1;
                ingestCsvRows(parseBrevoCsv(txt));
              }
            }
            return loadedFiles;
          } catch {
            return 0;
          }
        };

        let freshExportRan = false;
        let wasThrottled = false;

        if (forceRefresh) {
          const fresh = await runSingleAllExport();
          freshExportRan = fresh.ok;
          wasThrottled = fresh.throttled;
          if (fresh.rows.length > 0) {
            ingestCsvRows(fresh.rows);
          }
        }

        if (!freshExportRan) {
          const existingFiles = await loadExistingProcessCsvs();
          const expectedBounces = gs.hardBounces + gs.softBounces;
          const missingData =
            existingFiles === 0 ||
            errors.length < expectedBounces ||
            opened.length < gs.uniqueViews ||
            clicked.length < gs.uniqueClicks ||
            unsubscribed.length < gs.unsubscriptions;

          if (!forceRefresh && missingData) {
            const fresh = await runSingleAllExport();
            wasThrottled = fresh.throttled;
            if (fresh.rows.length > 0) {
              ingestCsvRows(fresh.rows);
            }
          }
        }

        const expectedTotalEvents =
          gs.hardBounces + gs.softBounces + gs.complaints + gs.uniqueViews + gs.uniqueClicks + gs.unsubscriptions;
        const recoveredTotalEvents =
          errors.length + opened.length + clicked.length + unsubscribed.length;

        if (wasThrottled) {
          if (recoveredTotalEvents > 0 && forceRefresh) {
            warnings.push(
              'Brevo limite temporairement les nouveaux exports CSV : affichage du dernier relevé Brevo disponible.'
            );
          } else if (recoveredTotalEvents === 0 && expectedTotalEvents > 0) {
            warnings.push(
              'Brevo limite temporairement les exports CSV nominatifs sur ce compte. Réessaie un peu plus tard ou consulte le rapport dans Brevo.'
            );
          }
        }

        return jsonResponse({
          success: true,
          source: 'brevo_campaign',
          brevoCampaignId: brevoCampaignIdRaw,
          errors,
          opened,
          clicked,
          unsubscribed,
          links,
          warnings,
        });
      } catch (err) {
        return jsonResponse(
          { success: false, error: err?.message || 'Impossible de récupérer le détail des destinataires Brevo.' },
          500
        );
      }
    }

    if (url.pathname === '/api/shop/newsletter-campaigns') {
      if (request.method === 'GET') {
        return jsonResponse({ success: true, campaigns: [] });
      }
      if (request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const campaign = body?.campaign || body;
        return jsonResponse({ success: true, campaign });
      }
    }

    if (url.pathname.startsWith('/api/shop/newsletter-campaigns/') && request.method === 'DELETE') {
      return jsonResponse({ success: true });
    }

    if (url.pathname === '/api/shop/brevo-newsletter/send' && request.method === 'POST') {
      try {
        const brevoKey = cleanBrevoKey(env.BREVO_API_KEY);
        if (!brevoKey) {
          return jsonResponse(
            {
              success: false,
              error: 'Clé BREVO_API_KEY manquante côté serveur. Ajoute BREVO_API_KEY dans les secrets serveur puis actualise le statut Brevo.',
            },
            400
          );
        }

        const body = await request.json().catch(() => ({}));
        const mode = String(body?.mode || 'test');
        const subject = String(body?.subject || '').trim();
        const htmlContentRaw = String(body?.htmlContent || '').trim();
        const textContent = String(body?.textContent || '').trim();
        const previewText = String(body?.previewText || '').trim();
        const campaignName = String(
          body?.campaignName || subject || `Newsletter ${new Date().toLocaleDateString('fr-FR')}`
        ).trim();

        if (!subject || !htmlContentRaw) {
          return jsonResponse(
            { success: false, error: "L'objet et le contenu visuel de la newsletter sont requis." },
            400
          );
        }

        const defaultSenderEmail = String(env.MAIL_FROM_EMAIL || env.SMTP_USER || 'contact@stickyandkawaii.eu').trim();
        const defaultSenderName = String(env.MAIL_FROM_NAME || 'Sticky & Kawaii').trim();
        const requestedSenderEmail = String(body?.senderEmail || defaultSenderEmail).trim();
        const requestedSenderName = String(body?.senderName || defaultSenderName).trim();

        if (!requestedSenderEmail || !requestedSenderEmail.includes('@')) {
          return jsonResponse({ success: false, error: "Adresse e-mail d'expéditeur invalide." }, 400);
        }

        const senderCheck = await resolveValidBrevoSenderWorker(brevoKey, requestedSenderEmail, requestedSenderName);
        if (senderCheck.invalidSenderError) {
          return jsonResponse({ success: false, error: senderCheck.invalidSenderError }, 400);
        }
        const senderEmail = senderCheck.email;
        const senderName = String(body?.senderName || senderCheck.name || defaultSenderName).trim();
        const rawReplyTo = String(body?.replyTo || '').trim();
        const replyToEmail =
          rawReplyTo && (!senderCheck.adjustedFrom || rawReplyTo.toLowerCase() !== senderCheck.adjustedFrom.toLowerCase())
            ? rawReplyTo
            : senderEmail;

        const htmlToPlainText = (rawHtml) =>
          String(rawHtml || '')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<(br|\/p|\/div|\/h[1-6]|\/tr|\/li)[^>]*>/gi, '\n')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/g, ' ')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/[ \t]{2,}/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim();

        const LOGO_ASSET_FALLBACKS = [
          {
            transparentUrl: 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_noel_logo_transparent.png',
            liveJpgFallback: 'https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg',
          },
          {
            transparentUrl: 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_winter_logo_transparent.png',
            liveJpgFallback: 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_winter_logo_1796897240927.jpg',
          },
          {
            transparentUrl: 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_violet_logo_transparent.png',
            liveJpgFallback: 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_violet_logo_1796897242096.jpg',
          },
        ];

        const resolveLiveLogoUrlsWorker = async (rawHtml) => {
          let out = rawHtml;
          let usedJpgFallback = false;
          for (const item of LOGO_ASSET_FALLBACKS) {
            if (!out.includes(item.transparentUrl)) continue;
            let isLive = false;
            try {
              const headRes = await fetch(item.transparentUrl, { method: 'HEAD' });
              const ct = String(headRes.headers.get('content-type') || '').toLowerCase();
              isLive = headRes.ok && ct.startsWith('image/');
            } catch {
              isLive = false;
            }
            if (!isLive) {
              out = out.split(item.transparentUrl).join(item.liveJpgFallback);
              usedJpgFallback = true;
            }
          }
          return { html: out, usedJpgFallback };
        };

        if (mode === 'test') {
          const testEmail = String(body?.testEmail || '').trim().toLowerCase();
          if (!testEmail || !testEmail.includes('@')) {
            return jsonResponse({ success: false, error: 'Renseigne une adresse e-mail de test valide.' }, 400);
          }
          const testSubject =
            subject.startsWith('[TEST]') || subject.startsWith('[Test]') ? subject : `[Test] ${subject}`;

          try {
            const resolvedInline = await resolveLiveLogoUrlsWorker(htmlContentRaw);
            let inlineCampaignHtml = resolvedInline.html
              .replace(/\{prenom\}/gi, 'Karine')
              .replace(/\{\{\s*mirror\s*\}\}/gi, 'https://stickyandkawaii.eu');
            if (!/\{\{\s*unsubscribe\s*\}\}/i.test(inlineCampaignHtml)) {
              inlineCampaignHtml = inlineCampaignHtml.replace(
                /<\/body>/i,
                `<p style="text-align:center;font-size:11px;color:#78716C;margin:12px 0 24px 0;"><a href="{{ unsubscribe }}" style="color:#78716C;text-decoration:underline;">Se désinscrire</a></p></body>`
              );
            }
            const brHeaders = {
              'api-key': brevoKey,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            };
            const envListId = env.BREVO_LIST_ID ? parseInt(String(env.BREVO_LIST_ID), 10) : NaN;
            const bodyListIds = Array.isArray(body?.listIds)
              ? body.listIds.map((v) => Number(v)).filter((n) => Number.isFinite(n) && n > 0)
              : Number.isFinite(envListId) && envListId > 0
              ? [envListId]
              : [];

            let testCampaignId = null;
            const draftsRes = await fetch(
              'https://api.brevo.com/v3/emailCampaigns?status=draft&limit=50&offset=0',
              { headers: { 'api-key': brevoKey, Accept: 'application/json' } }
            );
            if (draftsRes.ok) {
              const draftsData = await draftsRes.json().catch(() => ({}));
              const existingDraft = (Array.isArray(draftsData?.campaigns) ? draftsData.campaigns : []).find(
                (c) => String(c?.name || '').trim() === '__studio_test_draft__'
              );
              if (existingDraft?.id) testCampaignId = Number(existingDraft.id);
            }

            const draftPayload = {
              name: '__studio_test_draft__',
              subject: testSubject,
              previewText: previewText || undefined,
              sender: { name: senderName, email: senderEmail },
              replyTo: replyToEmail,
              type: 'classic',
              htmlContent: inlineCampaignHtml,
              inlineImageActivation: true,
              mirrorActive: true,
              ...(bodyListIds.length > 0 ? { recipients: { listIds: bodyListIds } } : {}),
            };

            if (testCampaignId) {
              const putRes = await fetch(`https://api.brevo.com/v3/emailCampaigns/${testCampaignId}`, {
                method: 'PUT',
                headers: brHeaders,
                body: JSON.stringify(draftPayload),
              });
              if (!putRes.ok) testCampaignId = null;
            }
            if (!testCampaignId) {
              const postRes = await fetch('https://api.brevo.com/v3/emailCampaigns', {
                method: 'POST',
                headers: brHeaders,
                body: JSON.stringify(draftPayload),
              });
              const postData = await postRes.json().catch(() => ({}));
              if (postRes.ok && postData?.id) testCampaignId = Number(postData.id);
            }

            if (testCampaignId) {
              const sendTestRes = await fetch(
                `https://api.brevo.com/v3/emailCampaigns/${testCampaignId}/sendTest`,
                {
                  method: 'POST',
                  headers: brHeaders,
                  body: JSON.stringify({ emailTo: [testEmail] }),
                }
              );
              if (sendTestRes.ok) {
                return jsonResponse({
                  success: true,
                  mode: 'test',
                  messageId: `campaign_test_${testCampaignId}_${Date.now()}`,
                  sentTo: testEmail,
                  senderEmail,
                  adjustedSenderFrom: senderCheck.adjustedFrom,
                  deliveryStatus: 'delivered',
                  usedLogoFallback: resolvedInline.usedJpgFallback,
                  inlineEmbedded: true,
                  provider: 'brevo',
                });
              }
            }
          } catch {}

          const resolvedLogo = await resolveLiveLogoUrlsWorker(htmlContentRaw);
          const personalizedHtml = resolvedLogo.html
            .replace(/\{prenom\}/gi, 'Karine')
            .replace(/\{\{\s*unsubscribe\s*\}\}/gi, 'https://stickyandkawaii.eu/mon-compte')
            .replace(/\{\{\s*mirror\s*\}\}/gi, 'https://stickyandkawaii.eu');
          const brRes = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
              'api-key': brevoKey,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              sender: { name: senderName, email: senderEmail },
              to: [{ email: testEmail }],
              replyTo: { email: replyToEmail },
              subject: testSubject,
              htmlContent: personalizedHtml,
              textContent: textContent || htmlToPlainText(personalizedHtml) || undefined,
              tags: ['newsletter-test'],
            }),
          });
          const brData = await brRes.json().catch(() => ({}));
          if (!brRes.ok) {
            return jsonResponse(
              {
                success: false,
                error:
                  brData?.message ||
                  `Brevo a refusé l'envoi test (HTTP ${brRes.status}). Vérifie que l'expéditeur "${senderEmail}" est validé dans Brevo.`,
              },
              400
            );
          }

          return jsonResponse({
            success: true,
            mode: 'test',
            messageId: String(brData?.messageId || '').trim(),
            sentTo: testEmail,
            senderEmail,
            adjustedSenderFrom: senderCheck.adjustedFrom,
            deliveryStatus: 'requests',
            usedLogoFallback: resolvedLogo.usedJpgFallback,
            provider: 'brevo',
          });
        }

        if (mode === 'brevo_campaign') {
          const envListId = env.BREVO_LIST_ID ? parseInt(String(env.BREVO_LIST_ID), 10) : NaN;
          const incomingListIds = Array.isArray(body?.listIds)
            ? body.listIds.map((v) => Number(v)).filter((n) => Number.isFinite(n) && n > 0)
            : [];
          const targetListIds =
            incomingListIds.length > 0
              ? incomingListIds
              : Number.isFinite(envListId) && envListId > 0
              ? [envListId]
              : [];

          if (targetListIds.length === 0) {
            return jsonResponse(
              {
                success: false,
                error: 'Sélectionne au moins une liste Brevo (ou configure BREVO_LIST_ID) pour envoyer une campagne Brevo.',
              },
              400
            );
          }

          const resolvedCampaignLogo = await resolveLiveLogoUrlsWorker(htmlContentRaw);
          let campaignHtml = resolvedCampaignLogo.html.replace(/\{prenom\}/gi, '{{ contact.PRENOM | default : "toi" }}');
          if (!/\{\{\s*unsubscribe\s*\}\}/i.test(campaignHtml)) {
            campaignHtml = campaignHtml.replace(
              /<\/body>/i,
              `<p style="text-align:center;font-size:11px;color:#78716C;margin:12px 0 24px 0;"><a href="{{ unsubscribe }}" style="color:#78716C;text-decoration:underline;">Se désinscrire de cette newsletter</a> · <a href="{{ mirror }}" style="color:#78716C;text-decoration:underline;">Afficher dans le navigateur</a></p></body>`
            );
          }

          const saveAsBrevoDraft = Boolean(body?.saveAsBrevoDraft);
          const scheduleAt = String(body?.scheduleAt || '').trim();
          const createPayload = {
            name: campaignName.slice(0, 120),
            subject,
            previewText: previewText || undefined,
            sender: { name: senderName, email: senderEmail },
            replyTo: replyToEmail,
            type: 'classic',
            htmlContent: campaignHtml,
            recipients: { listIds: targetListIds },
            inlineImageActivation: true,
            mirrorActive: true,
            ...(scheduleAt && !saveAsBrevoDraft ? { scheduledAt: new Date(scheduleAt).toISOString() } : {}),
          };

          const createRes = await fetch('https://api.brevo.com/v3/emailCampaigns', {
            method: 'POST',
            headers: {
              'api-key': brevoKey,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(createPayload),
          });
          const createData = await createRes.json().catch(() => ({}));
          if (!createRes.ok || !createData?.id) {
            return jsonResponse(
              {
                success: false,
                error:
                  createData?.message ||
                  `Impossible de créer la campagne Brevo (HTTP ${createRes.status}). Vérifie l'expéditeur et le nom de campagne.`,
              },
              400
            );
          }

          const brevoCampaignId = Number(createData.id);
          if (!saveAsBrevoDraft && !scheduleAt) {
            const sendRes = await fetch(`https://api.brevo.com/v3/emailCampaigns/${brevoCampaignId}/sendNow`, {
              method: 'POST',
              headers: { 'api-key': brevoKey, Accept: 'application/json' },
            });
            if (!sendRes.ok) {
              const sendErr = await sendRes.json().catch(() => ({}));
              return jsonResponse(
                {
                  success: false,
                  brevoCampaignId,
                  error:
                    sendErr?.message ||
                    `Campagne créée dans Brevo (#${brevoCampaignId}) mais envoi bloqué (HTTP ${sendRes.status}).`,
                },
                400
              );
            }
          }

          const savedStatus = saveAsBrevoDraft ? 'brevo_draft' : scheduleAt ? 'scheduled' : 'sent';
          return jsonResponse({
            success: true,
            mode: 'brevo_campaign',
            status: savedStatus,
            brevoCampaignId,
          });
        }

        // MODE 3: subscribers_batch
        const rawRecipients = Array.isArray(body?.subscribers) ? body.subscribers : [];
        const activeRecipients = [];
        const seenEmails = new Set();
        for (const s of rawRecipients) {
          if (!s || !s.email) continue;
          const em = String(s.email).trim().toLowerCase();
          if (!em.includes('@') || seenEmails.has(em)) continue;
          if (s.status === 'unsubscribed' || s.subscribed === false) continue;
          seenEmails.add(em);
          activeRecipients.push({ email: em, firstName: s.firstName ? String(s.firstName).trim() : '' });
        }

        if (activeRecipients.length === 0) {
          return jsonResponse({ success: false, error: 'Aucun abonné actif à qui envoyer cette newsletter.' }, 400);
        }

        const resolvedBatchLogo = await resolveLiveLogoUrlsWorker(htmlContentRaw);
        const batchCampaignId = String(body?.campaignId || `nl_${Date.now()}`);
        let sentCount = 0;
        let failedCount = 0;
        let lastError = '';
        for (const recipient of activeRecipients) {
          const personalizedHtml = resolvedBatchLogo.html
            .replace(/\{prenom\}/gi, recipient.firstName || 'toi')
            .replace(/\{\{\s*unsubscribe\s*\}\}/gi, 'https://stickyandkawaii.eu/mon-compte')
            .replace(/\{\{\s*mirror\s*\}\}/gi, 'https://stickyandkawaii.eu');
          const personalizedSubject = subject.replace(/\{prenom\}/gi, recipient.firstName || 'toi');
          const brRes = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
              'api-key': brevoKey,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              sender: { name: senderName, email: senderEmail },
              to: [{ email: recipient.email, name: recipient.firstName || undefined }],
              replyTo: { email: replyToEmail },
              subject: personalizedSubject,
              htmlContent: personalizedHtml,
              textContent: textContent || htmlToPlainText(personalizedHtml) || undefined,
              tags: ['newsletter-batch', `nl_${batchCampaignId}`],
            }),
          });
          if (brRes.ok) {
            sentCount++;
          } else {
            failedCount++;
            const errD = await brRes.json().catch(() => ({}));
            lastError = errD?.message || `HTTP ${brRes.status}`;
          }
        }

        return jsonResponse({
          success: sentCount > 0,
          mode: 'subscribers_batch',
          sentCount,
          failedCount,
          error: sentCount === 0 ? lastError || "Aucun e-mail n'a pu être envoyé via Brevo." : undefined,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || "Erreur d'envoi Brevo." }, 500);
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

    // 8. PayPal REST v2 & Isolated Sandbox Simulator
    const resolvePaypalModeWorker = (wEnv) => {
      const rawFlag = (wEnv.PAYPAL_TEST_MODE ?? '').trim().toLowerCase();
      const isExplicitProd = rawFlag === 'false' || rawFlag === '0' || rawFlag === 'live';
      const prodClientId = (wEnv.PAYPAL_CLIENT_ID || '').trim();
      const prodSecret = (wEnv.PAYPAL_CLIENT_SECRET || '').trim();
      const sandboxClientId = (wEnv.PAYPAL_SANDBOX_CLIENT_ID || '').trim();
      const sandboxSecret = (wEnv.PAYPAL_SANDBOX_CLIENT_SECRET || '').trim();
      const currency = (wEnv.PAYPAL_CURRENCY || 'EUR').trim().toUpperCase().slice(0, 3);

      if (isExplicitProd) {
        if (prodClientId && prodSecret) {
          return {
            mode: 'live',
            testMode: false,
            blocked: false,
            safeTestGuaranteed: false,
            isOfficialApi: true,
            baseUrl: 'https://api-m.paypal.com',
            activeClientId: prodClientId,
            activeSecret: prodSecret,
            hasRealCredentials: true,
            hasSandboxCredentials: Boolean(sandboxClientId && sandboxSecret),
            currency,
          };
        }
        return {
          mode: 'blocked',
          testMode: true,
          blocked: true,
          safeTestGuaranteed: true,
          isOfficialApi: false,
          baseUrl: '',
          activeClientId: '',
          activeSecret: '',
          hasRealCredentials: false,
          hasSandboxCredentials: Boolean(sandboxClientId && sandboxSecret),
          currency,
        };
      }

      if (sandboxClientId && sandboxSecret) {
        return {
          mode: 'paypal_sandbox_api',
          testMode: true,
          blocked: false,
          safeTestGuaranteed: true,
          isOfficialApi: true,
          baseUrl: 'https://api-m.sandbox.paypal.com',
          activeClientId: sandboxClientId,
          activeSecret: sandboxSecret,
          hasRealCredentials: Boolean(prodClientId && prodSecret),
          hasSandboxCredentials: true,
          currency,
        };
      }

      return {
        mode: 'sandbox_simulator',
        testMode: true,
        blocked: false,
        safeTestGuaranteed: true,
        isOfficialApi: false,
        baseUrl: '',
        activeClientId: '',
        activeSecret: '',
        hasRealCredentials: Boolean(prodClientId && prodSecret),
        hasSandboxCredentials: false,
        currency,
      };
    };

    const getPaypalTokenWorker = async (cfg) => {
      const basic = btoa(`${cfg.activeClientId}:${cfg.activeSecret}`);
      const r = await fetch(`${cfg.baseUrl}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d?.access_token) {
        throw new Error(d?.error_description || d?.error || 'Impossible d’authentifier PayPal.');
      }
      return String(d.access_token);
    };

    if (url.pathname === '/api/paypal/status' && request.method === 'GET') {
      const m = resolvePaypalModeWorker(env);
      return jsonResponse({
        configured: !m.blocked,
        enabled: true,
        mode: m.mode,
        testMode: m.testMode,
        blocked: m.blocked,
        safeTestGuaranteed: m.safeTestGuaranteed,
        isOfficialApi: m.isOfficialApi,
        clientId: m.isOfficialApi ? m.activeClientId : '',
        currency: m.currency,
        hasRealCredentials: m.hasRealCredentials,
        hasSandboxCredentials: m.hasSandboxCredentials,
      });
    }

    if (url.pathname === '/api/paypal/create-order' && request.method === 'POST') {
      try {
        const m = resolvePaypalModeWorker(env);
        if (m.blocked) {
          return jsonResponse({ success: false, error: 'Identifiants PayPal manquants pour le mode production.' }, 503);
        }
        const body = await request.json();
        const amountCents = Number(body?.amountCents);
        if (!Number.isFinite(amountCents) || amountCents <= 0) {
          return jsonResponse({ success: false, error: 'Montant invalide.' }, 400);
        }
        const orderRef = String(body?.orderNumber || `SK-${Date.now()}`).slice(0, 90);
        const currency = String(body?.currency || m.currency || 'EUR').toUpperCase().slice(0, 3);

        if (m.mode === 'sandbox_simulator') {
          return jsonResponse({
            success: true,
            paypalOrderId: `pp_ord_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`,
            mode: 'sandbox_simulator',
            testMode: true,
            safeTestGuaranteed: true,
            isOfficialApi: false,
            clientId: '',
            currency,
          });
        }

        const token = await getPaypalTokenWorker(m);
        const ppRes = await fetch(`${m.baseUrl}/v2/checkout/orders`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            intent: 'CAPTURE',
            purchase_units: [{
              reference_id: orderRef,
              description: String(body?.description || `Commande Sticky & Kawaii ${orderRef}`).slice(0, 127),
              amount: { currency_code: currency, value: (amountCents / 100).toFixed(2) },
            }],
          }),
        });
        const ppData = await ppRes.json().catch(() => ({}));
        if (!ppRes.ok || !ppData?.id) {
          return jsonResponse({ success: false, error: ppData?.message || 'Erreur création ordre PayPal.' }, ppRes.status || 502);
        }
        return jsonResponse({
          success: true,
          paypalOrderId: ppData.id,
          mode: m.mode,
          testMode: m.testMode,
          safeTestGuaranteed: m.safeTestGuaranteed,
          isOfficialApi: true,
          clientId: m.activeClientId,
          currency,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur PayPal.' }, 500);
      }
    }

    if (url.pathname === '/api/paypal/capture-order' && request.method === 'POST') {
      try {
        const m = resolvePaypalModeWorker(env);
        const body = await request.json();
        const paypalOrderId = String(body?.paypalOrderId || '').trim();
        if (!paypalOrderId) return jsonResponse({ success: false, error: 'paypalOrderId manquant.' }, 400);
        const isSimulated = paypalOrderId.startsWith('pp_ord_test_');
        const outcome = String(body?.simulatedOutcome || 'PAID').toUpperCase();

        if (isSimulated) {
          if (!m.testMode) return jsonResponse({ success: false, error: 'Mode test désactivé.' }, 403);
          if (outcome === 'FAILED' || outcome === 'CANCELLED') {
            return jsonResponse({
              success: true,
              paid: false,
              status: outcome,
              testMode: true,
              message: outcome === 'FAILED' ? 'Paiement PayPal test refusé.' : 'Paiement PayPal test annulé.',
            });
          }
          return jsonResponse({
            success: true,
            paid: true,
            status: 'PAID',
            testMode: true,
            paypalOrderId,
            paypalCaptureId: `pp_cap_test_${Date.now()}`,
            paypalPayerEmail: String(body?.order?.customer?.email || 'sandbox@paypal.test'),
          });
        }

        const token = await getPaypalTokenWorker(m);
        const capRes = await fetch(`${m.baseUrl}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        });
        const capData = await capRes.json().catch(() => ({}));
        if (!capRes.ok) {
          return jsonResponse({ success: false, error: capData?.message || 'Erreur capture PayPal.' }, capRes.status || 502);
        }
        const paid = String(capData?.status || '').toUpperCase() === 'COMPLETED';
        const firstCapture = capData?.purchase_units?.[0]?.payments?.captures?.[0];
        return jsonResponse({
          success: true,
          paid,
          status: paid ? 'PAID' : (capData?.status || 'PENDING'),
          testMode: m.testMode,
          paypalOrderId,
          paypalCaptureId: String(firstCapture?.id || ''),
          paypalPayerEmail: String(capData?.payer?.email_address || ''),
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur capture PayPal.' }, 500);
      }
    }

    if (url.pathname === '/api/paypal/refund' && request.method === 'POST') {
      try {
        const m = resolvePaypalModeWorker(env);
        const body = await request.json();
        const captureId = String(body?.captureId || '').trim();
        const amountCents = Number(body?.amountCents || 0);
        const currency = String(body?.currency || m.currency || 'EUR').toUpperCase().slice(0, 3);
        const isTest = Boolean(body?.isTestOrder) || m.testMode || captureId.startsWith('pp_cap_test_');
        if (!Number.isFinite(amountCents) || amountCents <= 0) {
          return jsonResponse({ success: false, error: 'Montant invalide.' }, 400);
        }
        if (isTest) {
          return jsonResponse({ success: true, simulated: true, refundId: `pp_ref_test_${Date.now()}`, amountCents });
        }
        const token = await getPaypalTokenWorker(m);
        const r = await fetch(`${m.baseUrl}/v2/payments/captures/${encodeURIComponent(captureId)}/refund`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: { value: (amountCents / 100).toFixed(2), currency_code: currency } }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) return jsonResponse({ success: false, error: d?.message || 'Refus remboursement PayPal.' }, r.status || 502);
        return jsonResponse({ success: true, simulated: false, refundId: d?.id || `pp_ref_live_${Date.now()}`, amountCents });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur remboursement PayPal.' }, 500);
      }
    }

    if (url.pathname === '/api/paypal/subscription/setup' && request.method === 'POST') {
      try {
        const m = resolvePaypalModeWorker(env);
        if (m.blocked) return jsonResponse({ success: false, error: 'Identifiants PayPal requis en production.' }, 503);
        const body = await request.json();
        const amountCents = Number(body?.amountCents);
        const email = String(body?.customer?.email || '').trim().toLowerCase();
        if (!Number.isFinite(amountCents) || amountCents <= 0 || !email.includes('@')) {
          return jsonResponse({ success: false, error: 'Montant ou e-mail invalide.' }, 400);
        }
        const subscriptionNumber = String(body?.subscriptionNumber || `ABO-${Date.now().toString().slice(-6)}`).slice(0, 60);
        const currency = String(body?.currency || m.currency || 'EUR').toUpperCase().slice(0, 3);
        if (m.mode === 'sandbox_simulator') {
          return jsonResponse({
            success: true,
            mode: 'sandbox_simulator',
            testMode: true,
            safeTestGuaranteed: true,
            isOfficialApi: false,
            clientId: '',
            paypalOrderId: `pp_sub_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`,
            subscriptionNumber,
            currency,
          });
        }
        const token = await getPaypalTokenWorker(m);
        const r = await fetch(`${m.baseUrl}/v2/checkout/orders`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            intent: 'CAPTURE',
            purchase_units: [{
              reference_id: subscriptionNumber,
              description: String(body?.description || `Mail Club Sticky — ${body?.formulaName || ''}`).slice(0, 127),
              amount: { currency_code: currency, value: (amountCents / 100).toFixed(2) },
            }],
          }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d?.id) return jsonResponse({ success: false, error: d?.message || 'Erreur setup PayPal.' }, r.status || 502);
        return jsonResponse({
          success: true,
          mode: m.mode,
          testMode: m.testMode,
          safeTestGuaranteed: m.safeTestGuaranteed,
          isOfficialApi: true,
          clientId: m.activeClientId,
          paypalOrderId: d.id,
          subscriptionNumber,
          currency,
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur PayPal.' }, 500);
      }
    }

    if (url.pathname === '/api/paypal/subscription/verify' && request.method === 'POST') {
      try {
        const m = resolvePaypalModeWorker(env);
        const body = await request.json();
        const paypalOrderId = String(body?.paypalOrderId || '').trim();
        if (!paypalOrderId) return jsonResponse({ success: false, error: 'paypalOrderId manquant.' }, 400);
        const isSimulated = paypalOrderId.startsWith('pp_sub_test_');
        const outcome = String(body?.simulatedOutcome || 'PAID').toUpperCase();
        if (isSimulated) {
          if (!m.testMode) return jsonResponse({ success: false, error: 'Simulations désactivées.' }, 403);
          if (outcome === 'FAILED' || outcome === 'CANCELLED') {
            return jsonResponse({
              success: true,
              paid: false,
              status: outcome,
              testMode: true,
              message: outcome === 'FAILED' ? 'Paiement PayPal test refusé.' : 'Paiement PayPal test annulé.',
            });
          }
          return jsonResponse({
            success: true,
            paid: true,
            status: 'PAID',
            isTest: true,
            paypalOrderId,
            paypalCaptureId: `pp_cap_sub_test_${Date.now()}`,
            paypalPayerEmail: String(body?.subscription?.customerEmail || 'sandbox@paypal.test'),
          });
        }
        const token = await getPaypalTokenWorker(m);
        const capRes = await fetch(`${m.baseUrl}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        });
        const capData = await capRes.json().catch(() => ({}));
        if (!capRes.ok) return jsonResponse({ success: false, error: capData?.message || 'Erreur capture PayPal.' }, capRes.status || 502);
        const paid = String(capData?.status || '').toUpperCase() === 'COMPLETED';
        const firstCapture = capData?.purchase_units?.[0]?.payments?.captures?.[0];
        return jsonResponse({
          success: true,
          paid,
          status: paid ? 'PAID' : (capData?.status || 'PENDING'),
          isTest: m.testMode,
          paypalOrderId,
          paypalCaptureId: String(firstCapture?.id || ''),
          paypalPayerEmail: String(capData?.payer?.email_address || ''),
        });
      } catch (err) {
        return jsonResponse({ success: false, error: err?.message || 'Erreur PayPal.' }, 500);
      }
    }

    if (
      (url.pathname === '/api/ga4/today-visitors' || url.pathname === '/api/ga4/report') &&
      request.method === 'POST'
    ) {
      try {
        const body = await request.json().catch(() => ({}));
        const rawPropId = String(body?.propertyId || env.GA4_PROPERTY_ID || '')
          .trim()
          .replace(/^properties\//i, '')
          .replace(/[^\d]/g, '');

        if (!/^\d{4,15}$/.test(rawPropId)) {
          return jsonResponse(
            {
              success: false,
              needsConnection: true,
              error: 'ID de propriété GA4 numérique invalide ou manquant.',
            },
            400
          );
        }

        const clientEmail = String(env.GA4_CLIENT_EMAIL || env.FIREBASE_CLIENT_EMAIL || '').trim();
        const privateKeyRaw = String(env.GA4_PRIVATE_KEY || env.FIREBASE_PRIVATE_KEY || '').trim();
        if (!clientEmail || !privateKeyRaw) {
          return jsonResponse({
            success: false,
            needsConnection: true,
            code: 'GA4_SERVER_NOT_CONFIGURED',
            error: 'Clique sur « Connecter Google GA4 » pour afficher directement ici tes statistiques Google Analytics.',
          });
        }

        const pemBody = privateKeyRaw
          .replace(/\\n/g, '\n')
          .replace(/-----BEGIN PRIVATE KEY-----/g, '')
          .replace(/-----END PRIVATE KEY-----/g, '')
          .replace(/\s+/g, '');
        const keyBytes = Uint8Array.from(atob(pemBody), (c) => c.charCodeAt(0));
        const cryptoKey = await crypto.subtle.importKey(
          'pkcs8',
          keyBytes.buffer,
          { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
          false,
          ['sign']
        );

        const toBase64Url = (input) => {
          const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
          let binary = '';
          for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
          return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
        };

        const nowSec = Math.floor(Date.now() / 1000);
        const headerB64 = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
        const claimB64 = toBase64Url(
          JSON.stringify({
            iss: clientEmail,
            scope: 'https://www.googleapis.com/auth/analytics.readonly',
            aud: 'https://oauth2.googleapis.com/token',
            exp: nowSec + 3600,
            iat: nowSec,
          })
        );
        const unsigned = `${headerB64}.${claimB64}`;
        const sigBuf = await crypto.subtle.sign(
          'RSASSA-PKCS1-v1_5',
          cryptoKey,
          new TextEncoder().encode(unsigned)
        );
        const assertion = `${unsigned}.${toBase64Url(sigBuf)}`;

        const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            assertion,
          }).toString(),
        });
        const tokenData = await tokenResp.json().catch(() => ({}));
        if (!tokenResp.ok || !tokenData?.access_token) {
          return jsonResponse({
            success: false,
            needsConnection: true,
            error: tokenData?.error_description || tokenData?.error || 'Jeton Google OAuth impossible à obtenir.',
          });
        }

        if (url.pathname === '/api/ga4/today-visitors') {
          const reportResp = await fetch(
            `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(rawPropId)}:runReport`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${tokenData.access_token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                dateRanges: [{ startDate: 'today', endDate: 'today' }],
                metrics: [
                  { name: 'totalUsers' },
                  { name: 'activeUsers' },
                  { name: 'screenPageViews' },
                ],
              }),
            }
          );
          const reportData = await reportResp.json().catch(() => ({}));
          if (!reportResp.ok) {
            return jsonResponse({
              success: false,
              needsConnection: true,
              error:
                reportData?.error?.message ||
                'Accès GA4 refusé au compte de service. Connecte Google Analytics dans Statistiques.',
            });
          }

          const rowVals = Array.isArray(reportData?.rows) && reportData.rows[0]?.metricValues
            ? reportData.rows[0].metricValues
            : Array.isArray(reportData?.totals) && reportData.totals[0]?.metricValues
            ? reportData.totals[0].metricValues
            : [];

          const totalUsers = Number(rowVals[0]?.value || 0);
          const activeUsers = Number(rowVals[1]?.value || 0);
          const screenPageViews = Number(rowVals[2]?.value || 0);

          return jsonResponse({
            success: true,
            propertyId: rawPropId,
            totalUsers: Number.isFinite(totalUsers) ? totalUsers : 0,
            activeUsers: Number.isFinite(activeUsers) ? activeUsers : 0,
            screenPageViews: Number.isFinite(screenPageViews) ? screenPageViews : 0,
          });
        }

        // Full period report (/api/ga4/report)
        const startDate = String(body?.startDate || '30daysAgo').trim();
        const endDate = String(body?.endDate || 'today').trim();
        const dateRanges = [{ startDate, endDate }];
        const batchResp = await fetch(
          `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(rawPropId)}:batchRunReports`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${tokenData.access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              requests: [
                {
                  dateRanges,
                  dimensions: [{ name: 'date' }],
                  metrics: [
                    { name: 'totalUsers' },
                    { name: 'activeUsers' },
                    { name: 'sessions' },
                    { name: 'screenPageViews' },
                    { name: 'averageSessionDuration' },
                    { name: 'bounceRate' },
                    { name: 'engagementRate' },
                  ],
                  metricAggregations: ['TOTAL'],
                  orderBys: [{ dimension: { dimensionName: 'date' } }],
                  limit: 400,
                },
                {
                  dateRanges,
                  dimensions: [{ name: 'sessionSourceMedium' }],
                  metrics: [{ name: 'sessions' }],
                  orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
                  limit: 10,
                },
                {
                  dateRanges,
                  dimensions: [{ name: 'deviceCategory' }],
                  metrics: [{ name: 'sessions' }],
                  orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
                  limit: 6,
                },
                {
                  dateRanges,
                  dimensions: [{ name: 'browser' }],
                  metrics: [{ name: 'sessions' }],
                  orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
                  limit: 8,
                },
                {
                  dateRanges,
                  dimensions: [{ name: 'pagePath' }],
                  metrics: [{ name: 'screenPageViews' }],
                  orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
                  limit: 12,
                },
              ],
            }),
          }
        );
        const batchData = await batchResp.json().catch(() => ({}));
        if (!batchResp.ok) {
          return jsonResponse({
            success: false,
            needsConnection: true,
            error:
              batchData?.error?.message ||
              'Accès GA4 refusé au compte de service. Connecte Google Analytics dans Statistiques.',
          });
        }

        const reports = Array.isArray(batchData?.reports) ? batchData.reports : [];
        const mainRep = reports[0] || {};
        const fmtDate = (raw) =>
          /^\d{8}$/.test(raw) ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}` : raw;
        const byDate = (Array.isArray(mainRep?.rows) ? mainRep.rows : [])
          .map((r) => ({
            date: fmtDate(String(r?.dimensionValues?.[0]?.value || '')),
            uniqueVisitors: Number(r?.metricValues?.[0]?.value || 0) || 0,
            sessions: Number(r?.metricValues?.[2]?.value || 0) || 0,
            pageViews: Number(r?.metricValues?.[3]?.value || 0) || 0,
          }))
          .filter((d) => Boolean(d.date))
          .sort((a, b) => a.date.localeCompare(b.date));

        const totalsVals =
          Array.isArray(mainRep?.totals) && mainRep.totals[0]?.metricValues
            ? mainRep.totals[0].metricValues
            : null;
        const visitors = totalsVals
          ? Number(totalsVals[0]?.value || 0)
          : byDate.reduce((s, d) => s + d.uniqueVisitors, 0);
        const activeUsers = totalsVals ? Number(totalsVals[1]?.value || 0) : visitors;
        const sessions = totalsVals
          ? Number(totalsVals[2]?.value || 0)
          : byDate.reduce((s, d) => s + d.sessions, 0);
        const pageViews = totalsVals
          ? Number(totalsVals[3]?.value || 0)
          : byDate.reduce((s, d) => s + d.pageViews, 0);
        const avgDurationSec = totalsVals ? Math.round(Number(totalsVals[4]?.value || 0)) : 0;
        const rawBounce = totalsVals ? Number(totalsVals[5]?.value || 0) : 0;
        const rawEngaged = totalsVals ? Number(totalsVals[6]?.value || 0) : 0;

        const parseMap = (rep, fn) => {
          const out = {};
          for (const r of Array.isArray(rep?.rows) ? rep.rows : []) {
            const rawKey = String(r?.dimensionValues?.[0]?.value || '').trim();
            const key = fn ? fn(rawKey) : rawKey || 'Autre';
            const val = Number(r?.metricValues?.[0]?.value || 0);
            if (Number.isFinite(val) && val > 0) out[key] = (out[key] || 0) + val;
          }
          return out;
        };

        return jsonResponse({
          success: true,
          propertyId: rawPropId,
          report: {
            startDate,
            endDate,
            visitors: Number.isFinite(visitors) ? visitors : 0,
            activeUsers: Number.isFinite(activeUsers) ? activeUsers : 0,
            sessions: Number.isFinite(sessions) ? sessions : 0,
            pageViews: Number.isFinite(pageViews) ? pageViews : 0,
            avgDurationSec: Number.isFinite(avgDurationSec) ? avgDurationSec : 0,
            bounceRate: Number.isFinite(rawBounce) ? (rawBounce <= 1 ? rawBounce * 100 : rawBounce) : 0,
            engagedRate: Number.isFinite(rawEngaged) ? (rawEngaged <= 1 ? rawEngaged * 100 : rawEngaged) : 0,
            byDate,
            sources: parseMap(reports[1], (s) =>
              !s || s === '(direct) / (none)' ? 'Accès direct' : s === '(not set)' ? 'Non renseigné' : s
            ),
            devices: parseMap(reports[2], (d) => {
              const l = d.toLowerCase();
              if (l === 'mobile') return 'Mobile';
              if (l === 'desktop') return 'Ordinateur';
              if (l === 'tablet') return 'Tablette';
              return d || 'Autre';
            }),
            browserMap: parseMap(reports[3]),
            pageCounts: parseMap(reports[4]),
          },
        });
      } catch (err) {
        return jsonResponse({
          success: false,
          needsConnection: true,
          error: err?.message || 'Erreur lors de l’interrogation Google Analytics.',
        });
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

    const assetResponse = await env.ASSETS.fetch(request);
    if (
      assetResponse.ok &&
      url.pathname.startsWith('/assets/') &&
      /-[a-zA-Z0-9_-]{6,}\.[a-z0-9]+$/i.test(url.pathname)
    ) {
      const cachedHeaders = new Headers(assetResponse.headers);
      cachedHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers: cachedHeaders,
      });
    }
    // Explicit SPA fallback for clean SEO URLs (e.g. /boutique, /produit/..., /blog/..., /contact)
    if (
      assetResponse.status === 404 &&
      request.method === 'GET' &&
      !url.pathname.startsWith('/api/') &&
      !/\.[a-z0-9]{1,8}$/i.test(url.pathname)
    ) {
      const indexUrl = new URL('/index.html', url.origin);
      return env.ASSETS.fetch(new Request(indexUrl.toString(), request));
    }
    return assetResponse;
  },
};
