import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';
import JavaScriptObfuscator from 'javascript-obfuscator';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function copyFileSafe(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

async function bundleAndObfuscateJs(entryFile, outFile) {
  const result = await esbuild.build({
    entryPoints: [entryFile],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    sourcemap: false,
    legalComments: 'none',
    write: false
  });

  const bundledCode = result.outputFiles[0].text;

  // Obfuskasi kuat namun tetap cepat dan 100% kompatibel dengan Web Crypto API & ES2020
  const obfuscated = JavaScriptObfuscator.obfuscate(bundledCode, {
    compact: true,
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.45,
    deadCodeInjection: false,
    debugProtection: false,
    disableConsoleOutput: true,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,
    selfDefending: false,
    simplify: true,
    splitStrings: true,
    splitStringsChunkLength: 10,
    stringArray: true,
    stringArrayCallsTransform: true,
    stringArrayEncoding: ['rc4'],
    stringArrayIndexShift: true,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayWrappersCount: 2,
    stringArrayWrappersType: 'function',
    stringArrayThreshold: 0.85,
    transformObjectKeys: false,
    unicodeEscapeSequence: false
  });

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, obfuscated.getObfuscatedCode(), 'utf8');
}

async function minifyCss(srcCss, destCss) {
  const result = await esbuild.build({
    entryPoints: [srcCss],
    bundle: false,
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    write: false
  });
  fs.mkdirSync(path.dirname(destCss), { recursive: true });
  fs.writeFileSync(destCss, result.outputFiles[0].text, 'utf8');
}

const BUILD_VERSION = Date.now();

function buildHtml(srcHtml, destHtml, bundleJsPath) {
  let html = fs.readFileSync(srcHtml, 'utf8');
  // Hapus komentar HTML agar tidak ada petunjuk internal yang bocor
  html = html.replace(/<!--[\s\S]*?-->/g, '');
  // Arahkan CSS ke versi minified dengan cache-buster dinamis
  html = html.replace(/assets\/css\/style\.css(\?v=\d+)?/g, `assets/css/style.min.css?v=${BUILD_VERSION}`);
  // Ganti modul controller mentah menjadi bundle terobfuskasi dengan cache-buster dinamis
  html = html.replace(
    /<script\s+type="module"\s+src="assets\/js\/controllers\/[^"]+"><\/script>/g,
    `<script src="${bundleJsPath}?v=${BUILD_VERSION}" defer></script>`
  );
  fs.writeFileSync(destHtml, html, 'utf8');
}

async function main() {
  console.log('[SemnasRistekSI] Memulai secure production build...');
  cleanDir(DIST);

  // 1. Copy aset gambar publik saja (TIDAK menyalin backend-gas, README, scripts, atau source JS mentah)
  copyFileSafe(
    path.join(ROOT, 'assets/img/logo-unindra.png'),
    path.join(DIST, 'assets/img/logo-unindra.png')
  );
  copyFileSafe(
    path.join(ROOT, 'assets/img/logo-prodi-si.png'),
    path.join(DIST, 'assets/img/logo-prodi-si.png')
  );
  copyFileSafe(
    path.join(ROOT, 'assets/img/logo-unindra-default.svg'),
    path.join(DIST, 'assets/img/logo-unindra-default.svg')
  );
  copyFileSafe(
    path.join(ROOT, 'assets/img/google-scholar.png'),
    path.join(DIST, 'assets/img/google-scholar.png')
  );
  copyFileSafe(
    path.join(ROOT, 'assets/img/garuda.png'),
    path.join(DIST, 'assets/img/garuda.png')
  );
  copyFileSafe(
    path.join(ROOT, 'assets/img/poster-semnas-2027.jpg'),
    path.join(DIST, 'assets/img/poster-semnas-2027.jpg')
  );
  const keynotesSrc = path.join(ROOT, 'assets/img/keynotes');
  if (fs.existsSync(keynotesSrc)) {
    for (const file of fs.readdirSync(keynotesSrc)) {
      copyFileSafe(
        path.join(keynotesSrc, file),
        path.join(DIST, 'assets/img/keynotes', file)
      );
    }
  }

  // 1b. Copy cPanel OAI-PMH 2.0, SSR Google Scholar Meta, PDF Streamer & CrossRef/JATS XML endpoints
  const cpanelSrc = path.join(ROOT, 'cpanel-public');
  if (fs.existsSync(cpanelSrc)) {
    const copyDirRecursive = (srcDir, destDir) => {
      for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
        const srcPath = path.join(srcDir, entry.name);
        const destPath = path.join(destDir, entry.name);
        if (entry.isDirectory()) {
          copyDirRecursive(srcPath, destPath);
        } else {
          copyFileSafe(srcPath, destPath);
        }
      }
    };
    copyDirRecursive(cpanelSrc, DIST);
    console.log('✓ Endpoint OAI-PMH 2.0, SSR Article, PDF & XML disalin ke dist/');
  }

  // 2. Minify CSS
  await minifyCss(
    path.join(ROOT, 'assets/css/style.css'),
    path.join(DIST, 'assets/css/style.min.css')
  );
  console.log('✓ CSS minified -> dist/assets/css/style.min.css');

  // 3. Bundle & Obfuscate JS (Public & Dashboard)
  await bundleAndObfuscateJs(
    path.join(ROOT, 'assets/js/controllers/PublicController.js'),
    path.join(DIST, 'assets/js/public.min.js')
  );
  console.log('✓ Public JS bundled & obfuscated (RC4) -> dist/assets/js/public.min.js');

  await bundleAndObfuscateJs(
    path.join(ROOT, 'assets/js/controllers/DashboardController.js'),
    path.join(DIST, 'assets/js/dashboard.min.js')
  );
  console.log('✓ Dashboard JS bundled & obfuscated (RC4) -> dist/assets/js/dashboard.min.js');

  // 4. Build HTML files
  buildHtml(
    path.join(ROOT, 'index.html'),
    path.join(DIST, 'index.html'),
    'assets/js/public.min.js'
  );
  buildHtml(
    path.join(ROOT, 'dashboard.html'),
    path.join(DIST, 'dashboard.html'),
    'assets/js/dashboard.min.js'
  );
  console.log('✓ HTML pages compiled -> dist/index.html & dist/dashboard.html');
  console.log('[SemnasRistekSI] Secure build selesai! Folder dist/ siap di-deploy.');
}

main().catch((err) => {
  console.error('Secure build gagal:', err);
  process.exit(1);
});
