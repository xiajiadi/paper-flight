import { defineConfig } from 'vite'
import { cpSync, readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { relative, sep } from 'node:path'
import react from '@vitejs/plugin-react'
import viteCompression from 'vite-plugin-compression';

const START_PAGE_PATHS = new Set(['/start', '/start/']);

function rewriteStartPage(req, _res, next) {
  const [pathname, query = ''] = req.url.split('?');

  if (START_PAGE_PATHS.has(pathname)) {
    req.url = `/start/index.html${query ? `?${query}` : ''}`;
  }

  next();
}

function serveStaticStartPage() {
  return {
    name: 'serve-static-start-page',
    configureServer(server) {
      server.middlewares.use(rewriteStartPage);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteStartPage);
    }
  };
}

// The upstream public folder also contains source backups and personal artwork.
const excludedAssets = /^(?:textures\/entrance\/(?:(?:garden|blossoms|kitten(?:-body)?|dadi_sitting_\w+|wind_chime_transparent|sakura)\.png|pot_with_duck1\.webp)|sounds\/szum\w+\.mp3)$|(^|\/)(backups|avatar_anim|videos)(\/|$)|\.tmp$|_ORIGINAL\.|_backup\.|(^|\/)(?:monitor_front|rysuneknaobraz|avatar_window|cat_(?:blink|front_body|meow_body|sketch)|awatarnachmurce|SOT[DMY]|FEATURED|uowyspa|freelancewyspa|monetuneprzod|timberkittyprzod|youngmultiprzod|bioprzod|tvfront_filmik|monitorfront_postnafb|phonefront_followme|og-image|favico|_headers|_redirects)/i;

function copyPortfolioAssets() {
  const versions = {};
  return {
    name: 'copy-portfolio-assets',
    apply: 'build',
    config() {
      for (const name of readdirSync('public/textures', { recursive: true }).sort()) {
        const path = 'textures/' + name.split(sep).join('/');
        if (excludedAssets.test(path) || !/\.(webp|png|svg)$/.test(path)) continue;
        versions['/' + path] = createHash('sha256').update(readFileSync('public/' + path)).digest('hex').slice(0, 16);
      }
      return { define: { __TEXTURE_VERSIONS__: JSON.stringify(versions) } };
    },
    transformIndexHtml(_, { bundle }) {
      const experience = Object.values(bundle).find(file => file.type === 'chunk' && file.name === 'Experience');
      const tags = experience ? [{ tag: 'link', attrs: { rel: 'modulepreload', href: '/' + experience.fileName, crossorigin: '' } }] : [];
      for (const path of ['/textures/entrance/garden.webp','/textures/entrance/kitten.webp','/textures/entrance/kitten-body.webp','/textures/entrance/tree-composed.webp','/textures/entrance/dadi-composed.webp','/textures/common/jiadi.svg']) {
        tags.push({tag:'link', attrs:{rel:'preload',as:'image',href:path+'?v='+versions[path],crossorigin:'anonymous',fetchpriority:'auto'}});
      }
      return tags;
    },
    writeBundle({ dir }) {
      cpSync('public', dir, {
        recursive: true,
        filter: file => !excludedAssets.test(relative('public', file).split(sep).join('/'))
      });
    }
  };
}

// https://vite.dev/config/
export default defineConfig({
  build: { copyPublicDir: false },
  plugins: [copyPortfolioAssets(), serveStaticStartPage(), react(), viteCompression({ verbose: false, filter: /\.(js|mjs|json|css|svg|html|xml|txt)$/i, threshold: 1024 })],
})
