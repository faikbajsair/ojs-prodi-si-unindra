<?php
declare(strict_types=1);
require_once __DIR__ . '/inc/config.php';

$id = isset($_GET['id']) ? trim((string) $_GET['id']) : '';
if (!preg_match('/^[A-Za-z0-9_-]+$/', $id)) {
    http_response_code(404);
    echo '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Artikel Tidak Ditemukan</title></head><body><h1>404 - Artikel Tidak Ditemukan</h1><p><a href="/">Kembali ke Beranda</a></p></body></html>';
    exit;
}

$publicPayload = fetch_semnas_public_data();
$data = $publicPayload['data'] ?? [];
$issues = $data['issues'] ?? [];
$articles = $data['articles'] ?? [];

$article = null;
foreach ($articles as $a) {
    if (($a['id'] ?? '') === $id) {
        $article = $a;
        break;
    }
}

if ($article === null) {
    http_response_code(404);
    echo '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Artikel Tidak Ditemukan</title></head><body><h1>404 - Artikel Tidak Ditemukan</h1><p><a href="/">Kembali ke Beranda</a></p></body></html>';
    exit;
}

$issue = [];
foreach ($issues as $iss) {
    if (($iss['id'] ?? '') === ($article['issue_id'] ?? '')) {
        $issue = $iss;
        break;
    }
}

$yr = (string) ($issue['year'] ?? '2026');
$vol = (string) ($issue['volume'] ?? '');
$num = (string) ($issue['number'] ?? '');
$scholarDate = format_scholar_date($issue['published_at'] ?? $article['updated_at'] ?? $article['created_at'] ?? null, $yr);
$dcDate = substr(format_iso_date($issue['published_at'] ?? $article['updated_at'] ?? $article['created_at'] ?? null, $yr), 0, 10);
$authors = split_authors($article['author_name'] ?? '');
[$firstPage, $lastPage] = parse_pages($article['pages'] ?? '');
$landingUrl = SEMNAS_BASE_URL . '/article/' . rawurlencode($id);
$pdfUrl = SEMNAS_BASE_URL . '/pdf/' . rawurlencode($id) . '.pdf';
$hasPdf = !empty($article['file_published_pdf_url']);
$doi = trim((string) ($article['doi'] ?? ''));
$keywords = array_values(array_filter(array_map('trim', explode(',', (string) ($article['keywords'] ?? '')))));
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?= html_esc((string) ($article['title'] ?? 'Artikel')) ?> | <?= html_esc(SEMNAS_JOURNAL_TITLE) ?></title>
  <link rel="canonical" href="<?= html_esc($landingUrl) ?>" />
  <link rel="icon" type="image/png" href="/assets/img/logo-unindra.png" />

  <!-- Highwire Press Meta Tags (Google Scholar, Zotero, Mendeley) -->
  <meta name="citation_journal_title" content="<?= html_esc(SEMNAS_JOURNAL_TITLE) ?>" />
  <meta name="citation_publisher" content="<?= html_esc(SEMNAS_PUBLISHER) ?>" />
  <meta name="citation_issn" content="<?= html_esc(SEMNAS_ISSN_ONLINE) ?>" />
  <meta name="citation_issn" content="<?= html_esc(SEMNAS_ISSN_PRINT) ?>" />
  <meta name="citation_title" content="<?= html_esc((string) ($article['title'] ?? '')) ?>" />
<?php foreach ($authors as $au): ?>
  <meta name="citation_author" content="<?= html_esc($au) ?>" />
<?php endforeach; ?>
<?php if (!empty($article['author_affiliation'])): ?>
  <meta name="citation_author_institution" content="<?= html_esc((string) $article['author_affiliation']) ?>" />
<?php endif; ?>
  <meta name="citation_publication_date" content="<?= html_esc($scholarDate) ?>" />
<?php if ($vol !== ''): ?>
  <meta name="citation_volume" content="<?= html_esc($vol) ?>" />
<?php endif; ?>
<?php if ($num !== ''): ?>
  <meta name="citation_issue" content="<?= html_esc($num) ?>" />
<?php endif; ?>
<?php if ($firstPage !== ''): ?>
  <meta name="citation_firstpage" content="<?= html_esc($firstPage) ?>" />
<?php endif; ?>
<?php if ($lastPage !== ''): ?>
  <meta name="citation_lastpage" content="<?= html_esc($lastPage) ?>" />
<?php endif; ?>
<?php if ($hasPdf): ?>
  <meta name="citation_pdf_url" content="<?= html_esc($pdfUrl) ?>" />
<?php endif; ?>
<?php if ($doi !== ''): ?>
  <meta name="citation_doi" content="<?= html_esc($doi) ?>" />
<?php endif; ?>
  <meta name="citation_abstract_html_url" content="<?= html_esc($landingUrl) ?>" />
  <meta name="citation_language" content="id" />

  <!-- Dublin Core Meta Tags (Garuda, SINTA, OAI Harvesters) -->
  <meta name="DC.title" content="<?= html_esc((string) ($article['title'] ?? '')) ?>" />
<?php foreach ($authors as $au): ?>
  <meta name="DC.creator" content="<?= html_esc($au) ?>" />
<?php endforeach; ?>
  <meta name="DC.date" content="<?= html_esc($dcDate) ?>" />
  <meta name="DC.identifier" content="<?= html_esc($landingUrl) ?>" />
<?php if ($doi !== ''): ?>
  <meta name="DC.identifier" content="https://doi.org/<?= html_esc($doi) ?>" />
<?php endif; ?>
  <meta name="DC.source" content="<?= html_esc(SEMNAS_JOURNAL_TITLE) ?>" />
  <meta name="DC.language" content="id" />
  <meta name="DC.rights" content="<?= html_esc(SEMNAS_LICENSE_NAME) ?>" />

  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900 min-h-screen flex flex-col">
  <header class="bg-[#0F2C59] text-white border-b border-white/15">
    <div class="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
      <a href="/" class="flex items-center gap-3">
        <div class="flex items-center gap-2 bg-white rounded-xl px-2.5 py-1.5">
          <img src="/assets/img/logo-unindra.png" alt="Logo UNINDRA" class="w-8 h-8 object-contain" />
          <span class="w-px h-6 bg-slate-200"></span>
          <img src="/assets/img/logo-prodi-si.png" alt="Logo Prodi SI" class="h-6 w-auto object-contain" />
        </div>
        <div>
          <div class="font-extrabold text-sm">Semnas Ristek SI</div>
          <div class="text-[11px] text-sky-200">E-ISSN: <?= SEMNAS_ISSN_ONLINE ?> &bull; P-ISSN: <?= SEMNAS_ISSN_PRINT ?></div>
        </div>
      </a>
      <a href="/" class="px-4 py-2 rounded-xl text-xs font-bold bg-[#F5B82E] text-[#0F2C59] hover:brightness-95">← Kembali ke Portal</a>
    </div>
  </header>

  <main class="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
    <article class="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
      <div class="flex flex-wrap items-center gap-2 text-xs">
        <span class="px-3 py-1 rounded-full bg-sky-50 text-[#0F2C59] font-bold border border-sky-200">
          Vol. <?= html_esc($vol ?: '-') ?>, No. <?= html_esc($num ?: '-') ?> (<?= html_esc($yr) ?>)
        </span>
        <?php if (!empty($article['pages'])): ?>
          <span class="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">Halaman <?= html_esc((string) $article['pages']) ?></span>
        <?php endif; ?>
        <?php if ($doi !== ''): ?>
          <a href="https://doi.org/<?= html_esc($doi) ?>" target="_blank" rel="noopener" class="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
            DOI: <?= html_esc($doi) ?>
          </a>
        <?php endif; ?>
      </div>

      <h1 class="text-xl sm:text-3xl font-extrabold text-[#0F2C59] leading-snug">
        <?= html_esc((string) ($article['title'] ?? '')) ?>
      </h1>

      <div class="text-sm text-slate-700 space-y-1">
        <div class="font-bold"><?= html_esc(implode(', ', $authors)) ?></div>
        <?php if (!empty($article['author_affiliation'])): ?>
          <div class="text-xs text-slate-500"><?= html_esc((string) $article['author_affiliation']) ?></div>
        <?php endif; ?>
        <div class="text-xs text-slate-500">Tanggal Terbit: <?= html_esc($dcDate) ?></div>
      </div>

      <div class="flex flex-wrap gap-2.5 pt-2">
        <?php if ($hasPdf): ?>
          <a href="<?= html_esc($pdfUrl) ?>" target="_blank" rel="noopener" class="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#0F2C59] text-white hover:brightness-110">
            Unduh Full Text (PDF)
          </a>
        <?php endif; ?>
        <a href="/xml/jats/<?= html_esc(rawurlencode($id)) ?>" target="_blank" rel="noopener" class="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-50">
          JATS XML
        </a>
        <a href="/xml/crossref/<?= html_esc(rawurlencode($id)) ?>" target="_blank" rel="noopener" class="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-50">
          CrossRef XML
        </a>
      </div>

      <section class="pt-4 border-t border-slate-200 space-y-2">
        <h2 class="text-sm font-extrabold uppercase tracking-wider text-[#0F2C59]">Abstrak</h2>
        <p class="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          <?= html_esc((string) ($article['abstract'] ?? 'Abstrak belum tersedia.')) ?>
        </p>
      </section>

      <?php if (!empty($keywords)): ?>
      <section class="space-y-2">
        <h2 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Kata Kunci</h2>
        <div class="flex flex-wrap gap-2">
          <?php foreach ($keywords as $kw): ?>
            <span class="px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium"><?= html_esc($kw) ?></span>
          <?php endforeach; ?>
        </div>
      </section>
      <?php endif; ?>

      <section class="pt-4 border-t border-slate-200 bg-slate-50 rounded-xl p-4 text-xs text-slate-600 space-y-1">
        <div class="font-bold text-[#0F2C59]">Lisensi &amp; Hak Cipta (Open Access)</div>
        <p>Artikel ini tersedia secara akses terbuka (Open Access) di bawah lisensi <a href="<?= html_esc(SEMNAS_LICENSE_URL) ?>" target="_blank" rel="license noopener" class="underline font-semibold text-[#0F2C59]"><?= html_esc(SEMNAS_LICENSE_NAME) ?></a>.</p>
      </section>
    </article>
  </main>
</body>
</html>
