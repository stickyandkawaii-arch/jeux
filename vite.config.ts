import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, Plugin } from 'vite';

function earlyFirestoreBootPlugin(): Plugin {
  return {
    name: 'early-firestore-boot',
    transformIndexHtml(html) {
      let cfg: { projectId?: string; firestoreDatabaseId?: string; apiKey?: string } = {};
      try {
        const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
        cfg = JSON.parse(raw);
      } catch {
        return html;
      }
      if (!cfg.projectId) return html;
      const dbId = cfg.firestoreDatabaseId || '(default)';
      const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents`;
      const key = cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : '';

      const script = `<script>
(function(){
  var applyEarlyAmbiance = function(themeVal, customObj){
    var valid = (themeVal === 'hiver' || themeVal === 'classique' || themeVal === 'noel') ? themeVal : '';
    var root = document.documentElement;
    if (customObj && typeof customObj === 'object' && customObj.baseTheme) {
      var bt = (customObj.baseTheme === 'hiver' || customObj.baseTheme === 'classique' || customObj.baseTheme === 'noel') ? customObj.baseTheme : 'classique';
      root.dataset.skTheme = bt;
      root.dataset.skCustomAmbiance = 'true';
      if (customObj.primaryColor) root.style.setProperty('--sk-primary', customObj.primaryColor);
      if (customObj.accentColor) root.style.setProperty('--sk-accent', customObj.accentColor);
      if (customObj.pageBgColor) root.style.setProperty('--sk-bg', customObj.pageBgColor);
      if (customObj.softSurfaceColor) root.style.setProperty('--sk-soft', customObj.softSurfaceColor);
      if (customObj.borderColor) root.style.setProperty('--sk-border', customObj.borderColor);
      if (customObj.highlightColor) root.style.setProperty('--sk-highlight', customObj.highlightColor);
      return;
    }
    if (valid) {
      root.dataset.skTheme = valid;
      delete root.dataset.skCustomAmbiance;
    }
  };
  try {
    var savedTheme = localStorage.getItem('sk_site_theme');
    var savedCustomRaw = localStorage.getItem('sk_site_custom_ambiance');
    var savedCustom = savedCustomRaw ? JSON.parse(savedCustomRaw) : null;
    if (!savedTheme) {
      var rawShop = localStorage.getItem('sticky_shop_settings');
      if (rawShop) {
        var parsedShop = JSON.parse(rawShop);
        if (parsedShop && parsedShop.siteTheme) savedTheme = parsedShop.siteTheme;
        if (!savedCustom && parsedShop && parsedShop.companySettings && parsedShop.companySettings.activeCustomAmbianceId && Array.isArray(parsedShop.companySettings.customAmbiances)) {
          savedCustom = parsedShop.companySettings.customAmbiances.find(function(a){ return a && a.id === parsedShop.companySettings.activeCustomAmbianceId; }) || null;
        }
      }
    }
    if (savedTheme || savedCustom) applyEarlyAmbiance(savedTheme, savedCustom);
  } catch(e){}
  if (typeof fetch !== 'function' || location.pathname.indexOf('/__/auth') === 0) return;
  var p = location.pathname || '/';
  var isHomeOrShop = (p === '/' || p === '' || p.indexOf('/boutique') === 0 || p.indexOf('/panier') === 0 || p.indexOf('/commande') === 0 || p.indexOf('/bv') === 0);
  var nowTs = Date.now();
  var freshTtl = function(k){ try { var t = Number(localStorage.getItem(k) || '0'); return t > 0 && (nowTs - t) < 300000; } catch(e){ return false; } };
  var hasWarmHome = freshTtl('sk_ttl_home_settings') && !!localStorage.getItem('mailclub_home_settings');
  var hasWarmShopSet = freshTtl('sk_ttl_shop_settings') && !!localStorage.getItem('sticky_shop_settings');
  var hasWarmProds = freshTtl('sk_ttl_shop_products');
  if (!isHomeOrShop && hasWarmShopSet) return;
  var base = ${JSON.stringify(base)};
  var key = ${JSON.stringify(key)};
  var safeJson = function(pr){ return pr.then(function(r){ return r && r.ok ? r.json() : null; }).catch(function(){ return null; }); };
  var homePromise = (isHomeOrShop && !hasWarmHome) ? safeJson(fetch(base + '/home_settings/default' + key, { cache: 'no-store' })) : Promise.resolve(null);
  var shopSettingsPromise = !hasWarmShopSet ? safeJson(fetch(base + '/shop_settings/default' + key, { cache: 'no-store' })) : Promise.resolve(null);
  var shopSettingsApiPromise = !hasWarmShopSet ? safeJson(fetch('/api/shop/settings', { cache: 'no-store' })) : Promise.resolve(null);
  var productsPromise = (isHomeOrShop && !hasWarmProds) ? safeJson(fetch(base + ':runQuery' + key, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'shop_products' }],
        where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'active' } } }
      }
    })
  })) : Promise.resolve(null);
  if (!hasWarmShopSet) {
    Promise.all([shopSettingsPromise, shopSettingsApiPromise]).then(function(pair){
      try {
        var fsDoc = pair[0];
        var apiJson = pair[1];
        var fsTheme = fsDoc && fsDoc.fields && fsDoc.fields.siteTheme && fsDoc.fields.siteTheme.stringValue;
        var fsUpdated = Number((fsDoc && fsDoc.fields && fsDoc.fields.updatedAt && (fsDoc.fields.updatedAt.integerValue || fsDoc.fields.updatedAt.doubleValue)) || 0);
        var apiSet = apiJson && apiJson.settings ? apiJson.settings : null;
        var apiTheme = apiSet && apiSet.siteTheme;
        var apiUpdated = Number((apiSet && apiSet.updatedAt) || 0);
        var t = (fsTheme && (!apiTheme || fsUpdated >= apiUpdated)) ? fsTheme : (apiTheme || fsTheme);
        if (t) {
          applyEarlyAmbiance(t, null);
          localStorage.setItem('sk_site_theme', t);
        }
      } catch(e){}
    });
  }
  if (isHomeOrShop && !hasWarmProds) {
    productsPromise.then(function(rows){
      try {
        if (!Array.isArray(rows)) return;
        var urls = [];
        for (var i = 0; i < rows.length && urls.length < 4; i++) {
          var f = rows[i] && rows[i].document && rows[i].document.fields;
          if (!f) continue;
          var isNew = f.isNew && f.isNew.booleanValue;
          var u = f.imageUrl && f.imageUrl.stringValue;
          if (u && u.indexOf('images.sumup.com/') !== -1 && (isNew || urls.length < 4)) {
            urls.push('https://wsrv.nl/?url=' + encodeURIComponent(u) + '&w=480&output=webp&q=80&we');
          }
        }
        urls.forEach(function(href){
          var img = new Image();
          img.referrerPolicy = 'no-referrer';
          img.decoding = 'async';
          img.src = href;
        });
      } catch(e){}
    });
  }
  window.__SK_EARLY_BOOT__ = {
    homePromise: homePromise,
    shopSettingsPromise: shopSettingsPromise,
    shopSettingsApiPromise: shopSettingsApiPromise,
    productsPromise: productsPromise
  };
})();
</script>`;
      return html.replace('</head>', `${script}\n  </head>`);
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), earlyFirestoreBootPlugin()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react-dom/server',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        'motion',
        'motion/react',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'canvas-confetti',
        'file-saver',
        'html-to-image',
        'jspdf',
        'jszip',
        'pdfjs-dist',
        'qrcode',
        'xlsx',
      ],
    },
    build: {
      rollupOptions: {
        output: {
          entryFileNames: `assets/[name]-[hash].js`,
          chunkFileNames: `assets/[name]-[hash].js`,
          assetFileNames: `assets/[name]-[hash].[ext]`,
          manualChunks(id) {
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) return 'vendor-react';
            if (id.includes('node_modules/lucide-react')) return 'vendor-lucide';
            if (id.includes('node_modules/firebase')) return 'vendor-firebase';
            if (id.includes('node_modules/pdfjs-dist')) return 'vendor-pdf';
            if (id.includes('node_modules/xlsx')) return 'vendor-xlsx';
          },
        },
      },
    },
    server: {
      hmr: false,
      watch: {
        ignored: [
          '**/data/**',
          '**/dist/**',
          '**/backups/**',
          '**/uploaded_rewards/**',
          '**/.aistudio/**',
          '**/shared_*.json',
        ],
      },
    },
  };
});
