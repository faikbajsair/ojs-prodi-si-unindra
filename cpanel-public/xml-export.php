<?php
declare(strict_types=1);
ob_start();
require_once __DIR__ . '/inc/config.php';
ob_end_clean();

header('Content-Type: application/xml; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$type = isset($_GET['type']) ? strtolower(trim((string) $_GET['type'])) : 'crossref';
$id = isset($_GET['id']) ? trim((string) $_GET['id']) : '';
$issueId = isset($_GET['issue_id']) ? trim((string) $_GET['issue_id']) : '';

if ($id !== '' && !preg_match('/^[A-Za-z0-9_-]+$/', $id)) {
    http_response_code(400);
    echo '<?xml version="1.0" encoding="UTF-8"?><error>ID artikel tidak valid</error>';
    exit;
}
if ($issueId !== '' && !preg_match('/^[A-Za-z0-9_-]+$/', $issueId)) {
    http_response_code(400);
    echo '<?xml version="1.0" encoding="UTF-8"?><error>ID edisi tidak valid</error>';
    exit;
}

$publicPayload = fetch_semnas_public_data();
$issues = $publicPayload['data']['issues'] ?? [];
$articles = $publicPayload['data']['articles'] ?? [];

$issueMap = [];
foreach ($issues as $iss) {
    $issueMap[$iss['id']] = $iss;
}

$selected = [];
foreach ($articles as $a) {
    if ($id !== '' && ($a['id'] ?? '') === $id) {
        $selected[] = $a;
        break;
    }
    if ($issueId !== '' && ($a['issue_id'] ?? '') === $issueId) {
        $selected[] = $a;
    }
}

if (empty($selected)) {
    http_response_code(404);
    echo '<?xml version="1.0" encoding="UTF-8"?><error>Artikel atau edisi tidak ditemukan</error>';
    exit;
}

if ($type === 'jats') {
    $art = $selected[0];
    $iss = $issueMap[$art['issue_id'] ?? ''] ?? [];
    $yr = (string) ($iss['year'] ?? '2026');
    $pubIso = substr(format_iso_date($iss['published_at'] ?? $art['updated_at'] ?? $art['created_at'] ?? null, $yr), 0, 10);
    [$pubY, $pubM, $pubD] = array_pad(explode('-', $pubIso), 3, '01');
    [$fp, $lp] = parse_pages($art['pages'] ?? '');
    $authors = split_authors($art['author_name'] ?? '');
    $keywords = array_values(array_filter(array_map('trim', explode(',', (string) ($art['keywords'] ?? '')))));
    $landingUrl = SEMNAS_BASE_URL . '/article/' . rawurlencode((string) $art['id']);

    echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
    echo '<!DOCTYPE article PUBLIC "-//NLM//DTD JATS (Z39.96) Journal Publishing DTD v1.3 20210610//EN" "https://jats.nlm.nih.gov/publishing/1.3/JATS-journalpublishing1-3.dtd">' . "\n";
    echo '<article xmlns:xlink="http://www.w3.org/1999/xlink" article-type="research-article" xml:lang="id">' . "\n";
    echo "  <front>\n";
    echo "    <journal-meta>\n";
    echo "      <journal-id journal-id-type=\"publisher-id\">semnasristeksi</journal-id>\n";
    echo "      <journal-title-group><journal-title>" . xml_esc(SEMNAS_JOURNAL_TITLE) . "</journal-title></journal-title-group>\n";
    echo "      <issn pub-type=\"epub\">" . SEMNAS_ISSN_ONLINE . "</issn>\n";
    echo "      <issn pub-type=\"ppub\">" . SEMNAS_ISSN_PRINT . "</issn>\n";
    echo "      <publisher><publisher-name>" . xml_esc(SEMNAS_PUBLISHER) . "</publisher-name></publisher>\n";
    echo "    </journal-meta>\n";
    echo "    <article-meta>\n";
    echo "      <article-id pub-id-type=\"publisher-id\">" . xml_esc((string) $art['id']) . "</article-id>\n";
    if (!empty($art['doi'])) {
        echo "      <article-id pub-id-type=\"doi\">" . xml_esc((string) $art['doi']) . "</article-id>\n";
    }
    echo "      <title-group><article-title>" . xml_esc((string) ($art['title'] ?? '')) . "</article-title></title-group>\n";
    echo "      <contrib-group>\n";
    foreach ($authors as $au) {
        $parts = preg_split('/\s+/', trim($au));
        $surname = count($parts) > 1 ? array_pop($parts) : $au;
        $given = count($parts) > 0 ? implode(' ', $parts) : $au;
        echo "        <contrib contrib-type=\"author\">\n";
        echo "          <name><surname>" . xml_esc($surname) . "</surname><given-names>" . xml_esc($given) . "</given-names></name>\n";
        if (!empty($art['author_affiliation'])) {
            echo "          <aff>" . xml_esc((string) $art['author_affiliation']) . "</aff>\n";
        }
        echo "        </contrib>\n";
    }
    echo "      </contrib-group>\n";
    echo "      <pub-date date-type=\"pub\" publication-format=\"electronic\"><day>" . xml_esc($pubD) . "</day><month>" . xml_esc($pubM) . "</month><year>" . xml_esc($pubY) . "</year></pub-date>\n";
    if (!empty($iss['volume'])) {
        echo "      <volume>" . xml_esc((string) $iss['volume']) . "</volume>\n";
    }
    if (!empty($iss['number'])) {
        echo "      <issue>" . xml_esc((string) $iss['number']) . "</issue>\n";
    }
    if ($fp !== '') {
        echo "      <fpage>" . xml_esc($fp) . "</fpage>\n";
    }
    if ($lp !== '') {
        echo "      <lpage>" . xml_esc($lp) . "</lpage>\n";
    }
    echo "      <self-uri xlink:href=\"" . xml_esc($landingUrl) . "\"/>\n";
    echo "      <permissions><license license-type=\"open-access\" xlink:href=\"" . xml_esc(SEMNAS_LICENSE_URL) . "\"><license-p>" . xml_esc(SEMNAS_LICENSE_NAME) . "</license-p></license></permissions>\n";
    if (!empty($art['abstract'])) {
        echo "      <abstract><p>" . xml_esc((string) $art['abstract']) . "</p></abstract>\n";
    }
    if (!empty($keywords)) {
        echo "      <kwd-group kwd-group-type=\"author\">\n";
        foreach ($keywords as $kw) {
            echo "        <kwd>" . xml_esc($kw) . "</kwd>\n";
        }
        echo "      </kwd-group>\n";
    }
    echo "    </article-meta>\n";
    echo "  </front>\n";
    echo "  <body>\n    <sec><title>Naskah Lengkap</title><p>Versi PDF resmi tersedia pada tautan galeri penerbit.</p></sec>\n  </body>\n";
    echo "  <back><ref-list/></back>\n";
    echo "</article>\n";
    exit;
}

// CrossRef Deposit XML v5.3.1
$batchId = 'semnasristek-' . date('YmdHis');
$timestamp = date('YmdHis');
$firstIss = $issueMap[$selected[0]['issue_id'] ?? ''] ?? [];
$issYear = (string) ($firstIss['year'] ?? date('Y'));
$issVol = (string) ($firstIss['volume'] ?? '1');
$issNum = (string) ($firstIss['number'] ?? '1');

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<doi_batch xmlns="http://www.crossref.org/schema/5.3.1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:ai="http://www.crossref.org/AccessIndicators.xsd" version="5.3.1" xsi:schemaLocation="http://www.crossref.org/schema/5.3.1 https://www.crossref.org/schemas/crossref5.3.1.xsd">' . "\n";
echo "  <head>\n";
echo "    <doi_batch_id>" . xml_esc($batchId) . "</doi_batch_id>\n";
echo "    <timestamp>" . xml_esc($timestamp) . "</timestamp>\n";
echo "    <depositor><depositor_name>" . xml_esc(SEMNAS_DEPOSITOR_NAME) . "</depositor_name><email_address>" . xml_esc(SEMNAS_DEPOSITOR_EMAIL) . "</email_address></depositor>\n";
echo "    <registrant>" . xml_esc(SEMNAS_PUBLISHER) . "</registrant>\n";
echo "  </head>\n";
echo "  <body>\n";
echo "    <journal>\n";
echo "      <journal_metadata language=\"id\">\n";
echo "        <full_title>" . xml_esc(SEMNAS_JOURNAL_TITLE) . "</full_title>\n";
echo "        <abbrev_title>SEMNASRISTEK</abbrev_title>\n";
echo "        <issn media_type=\"electronic\">" . SEMNAS_ISSN_ONLINE . "</issn>\n";
echo "        <issn media_type=\"print\">" . SEMNAS_ISSN_PRINT . "</issn>\n";
echo "      </journal_metadata>\n";
echo "      <journal_issue>\n";
echo "        <publication_date media_type=\"online\"><year>" . xml_esc($issYear) . "</year></publication_date>\n";
echo "        <journal_volume><volume>" . xml_esc($issVol) . "</volume></journal_volume>\n";
echo "        <issue>" . xml_esc($issNum) . "</issue>\n";
echo "      </journal_issue>\n";

foreach ($selected as $art) {
    $iss = $issueMap[$art['issue_id'] ?? ''] ?? $firstIss;
    $yr = (string) ($iss['year'] ?? $issYear);
    $pubIso = substr(format_iso_date($iss['published_at'] ?? $art['updated_at'] ?? $art['created_at'] ?? null, $yr), 0, 10);
    [$pubY, $pubM, $pubD] = array_pad(explode('-', $pubIso), 3, '01');
    [$fp, $lp] = parse_pages($art['pages'] ?? '');
    $authors = split_authors($art['author_name'] ?? '');
    $landingUrl = SEMNAS_BASE_URL . '/article/' . rawurlencode((string) $art['id']);
    $pdfUrl = SEMNAS_BASE_URL . '/pdf/' . rawurlencode((string) $art['id']) . '.pdf';
    $doi = !empty($art['doi']) ? (string) $art['doi'] : (SEMNAS_DOI_PREFIX . '/semnasristek.' . strtolower((string) $art['id']));

    echo "      <journal_article publication_type=\"full_text\">\n";
    echo "        <titles><title>" . xml_esc((string) ($art['title'] ?? '')) . "</title></titles>\n";
    echo "        <contributors>\n";
    foreach ($authors as $idx => $au) {
        $parts = preg_split('/\s+/', trim($au));
        $surname = count($parts) > 1 ? array_pop($parts) : $au;
        $given = count($parts) > 0 ? implode(' ', $parts) : $au;
        $seq = $idx === 0 ? 'first' : 'additional';
        echo "          <person_name sequence=\"" . $seq . "\" contributor_role=\"author\">\n";
        echo "            <given_name>" . xml_esc($given) . "</given_name>\n";
        echo "            <surname>" . xml_esc($surname) . "</surname>\n";
        if (!empty($art['author_affiliation'])) {
            echo "            <affiliations><institution><institution_name>" . xml_esc((string) $art['author_affiliation']) . "</institution_name></institution></affiliations>\n";
        }
        echo "          </person_name>\n";
    }
    echo "        </contributors>\n";
    echo "        <publication_date media_type=\"online\"><month>" . xml_esc($pubM) . "</month><day>" . xml_esc($pubD) . "</day><year>" . xml_esc($pubY) . "</year></publication_date>\n";
    if ($fp !== '') {
        echo "        <pages><first_page>" . xml_esc($fp) . "</first_page>" . ($lp !== '' ? "<last_page>" . xml_esc($lp) . "</last_page>" : '') . "</pages>\n";
    }
    echo "        <ai:program name=\"AccessIndicators\"><ai:license_ref applies_to=\"vor\">" . xml_esc(SEMNAS_LICENSE_URL) . "</ai:license_ref></ai:program>\n";
    echo "        <doi_data>\n";
    echo "          <doi>" . xml_esc($doi) . "</doi>\n";
    echo "          <resource>" . xml_esc($landingUrl) . "</resource>\n";
    if (!empty($art['file_published_pdf_url'])) {
        echo "          <collection property=\"crawler-based\"><item crawler=\"iParadigms\"><resource mime_type=\"application/pdf\">" . xml_esc($pdfUrl) . "</resource></item></collection>\n";
    }
    echo "        </doi_data>\n";
    echo "      </journal_article>\n";
}

echo "    </journal>\n";
echo "  </body>\n";
echo "</doi_batch>\n";
