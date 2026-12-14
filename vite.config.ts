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
  try {
    var savedTheme = localStorage.getItem('sk_site_theme');
    if (savedTheme) document.documentElement.dataset.skTheme = savedTheme;
  } catch(e){}
  if (typeof fetch !== 'function' || location.pathname.indexOf('/__/auth') === 0) return;
  var base = ${JSON.stringify(base)};
  var key = ${JSON.stringify(key)};
  var safeJson = function(p){ return p.then(function(r){ return r && r.ok ? r.json() : null; }).catch(function(){ return null; }); };
  var homePromise = safeJson(fetch(base + '/home_settings/default' + key, { cache: 'no-store' }));
  var shopSettingsPromise = safeJson(fetch(base + '/shop_settings/default' + key, { cache: 'no-store' }));
  var productsPromise = safeJson(fetch(base + ':runQuery' + key, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'shop_products' }],
        where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'active' } } }
      }
    })
  }));
  shopSettingsPromise.then(function(doc){
    try {
      var t = doc && doc.fields && doc.fields.siteTheme && doc.fields.siteTheme.stringValue;
      if (t) {
        document.documentElement.dataset.skTheme = t;
        localStorage.setItem('sk_site_theme', t);
      }
    } catch(e){}
  });
  productsPromise.then(function(rows){
    try {
      if (!Array.isArray(rows)) return;
      var urls = [];
      for (var i = 0; i < rows.length && urls.length < 6; i++) {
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
  window.__SK_EARLY_BOOT__ = {
    homePromise: homePromise,
    shopSettingsPromise: shopSettingsPromise,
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
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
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
