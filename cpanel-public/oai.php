<?php
declare(strict_types=1);
ob_start();
require_once __DIR__ . '/inc/config.php';
ob_end_clean();

header('Content-Type: text/xml; charset=utf-8');
header('X-Content-Type-Options: nosniff');

const OAI_PAGE_SIZE = 50;
const OAI_PREFIX = 'oai:semnasristek.unindra.ac.id:';

$params = $_SERVER['REQUEST_METHOD'] === 'POST' ? $_POST : $_GET;
$verb = isset($params['verb']) ? trim((string) $params['verb']) : '';

function oai_header_xml(string $requestAttrs = ''): void
{
    echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
    echo '<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"' . "\n";
    echo '         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"' . "\n";
    echo '         xsi:schemaLocation="http://www.openarchives.org/OAI/2.0/ http://www.openarchives.org/OAI/2.0/OAI-PMH.xsd">' . "\n";
    echo '  <responseDate>' . gmdate('Y-m-d\TH:i:s\Z') . '</responseDate>' . "\n";
    echo '  <request' . $requestAttrs . '>' . xml_esc(SEMNAS_BASE_URL . '/oai') . '</request>' . "\n";
}

function oai_footer_xml(): void
{
    echo '</OAI-PMH>';
}

function oai_error(string $code, string $message, string $requestAttrs = ''): void
{
    oai_header_xml($requestAttrs);
    echo '  <error code="' . xml_esc($code) . '">' . xml_esc($message) . '</error>' . "\n";
    oai_footer_xml();
    exit;
}

function oai_valid_date(string $d): bool
{
    return (bool) preg_match('/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}Z)?$/', $d);
}

$allowedVerbs = ['Identify', 'ListMetadataFormats', 'ListSets', 'ListIdentifiers', 'ListRecords', 'GetRecord'];
if ($verb === '' || !in_array($verb, $allowedVerbs, true)) {
    oai_error('badVerb', 'Verb OAI-PMH tidak valid atau tidak disertakan.');
}

$publicPayload = fetch_semnas_public_data();
$data = $publicPayload['data'] ?? [];
$issues = $data['issues'] ?? [];
$articles = $data['articles'] ?? [];

$issueMap = [];
$earliestTs = time();
foreach ($issues as $iss) {
    $issueMap[$iss['id']] = $iss;
    $ts = strtotime((string) ($iss['published_at'] ?? (($iss['year'] ?? '2017') . '-01-01')));
    if ($ts !== false && $ts < $earliestTs) {
        $earliestTs = $ts;
    }
}
foreach ($articles as $art) {
    $ts = strtotime((string) ($art['updated_at'] ?? $art['created_at'] ?? '2017-01-01'));
    if ($ts !== false && $ts < $earliestTs) {
        $earliestTs = $ts;
    }
}
$earliestDatestamp = gmdate('Y-m-d\TH:i:s\Z', $earliestTs);

function build_set_spec(array $iss): string
{
    $vol = preg_replace('/[^A-Za-z0-9]/', '', (string) ($iss['volume'] ?? '1'));
    $no = preg_replace('/[^A-Za-z0-9]/', '', (string) ($iss['number'] ?? '1'));
    $yr = preg_replace('/[^0-9]/', '', (string) ($iss['year'] ?? '2026'));
    return 'vol' . $vol . '-no' . $no . '-' . $yr;
}

function render_record_header(array $art, array $issueMap): string
{
    $iss = $issueMap[$art['issue_id'] ?? ''] ?? [];
    $yr = (string) ($iss['year'] ?? '2026');
    $datestamp = format_iso_date($art['updated_at'] ?? $art['created_at'] ?? ($iss['published_at'] ?? null), $yr);
    $setSpec = !empty($iss) ? build_set_spec($iss) : 'general';
    $id = OAI_PREFIX . ($art['id'] ?? '');
    return "    <header>\n"
        . "      <identifier>" . xml_esc($id) . "</identifier>\n"
        . "      <datestamp>" . xml_esc($datestamp) . "</datestamp>\n"
        . "      <setSpec>" . xml_esc($setSpec) . "</setSpec>\n"
        . "    </header>\n";
}

function render_oai_dc_metadata(array $art, array $issueMap): string
{
    $iss = $issueMap[$art['issue_id'] ?? ''] ?? [];
    $yr = (string) ($iss['year'] ?? '2026');
    $pubDate = substr(format_iso_date($iss['published_at'] ?? $art['updated_at'] ?? $art['created_at'] ?? null, $yr), 0, 10);
    $authors = split_authors($art['author_name'] ?? '');
    $keywords = array_values(array_filter(array_map('trim', explode(',', (string) ($art['keywords'] ?? '')))));
    $landingUrl = SEMNAS_BASE_URL . '/article/' . rawurlencode((string) ($art['id'] ?? ''));
    $pdfUrl = SEMNAS_BASE_URL . '/pdf/' . rawurlencode((string) ($art['id'] ?? '')) . '.pdf';

    $out = "    <metadata>\n";
    $out .= "      <oai_dc:dc xmlns:oai_dc=\"http://www.openarchives.org/OAI/2.0/oai_dc/\"\n";
    $out .= "                 xmlns:dc=\"http://purl.org/dc/elements/1.1/\"\n";
    $out .= "                 xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\"\n";
    $out .= "                 xsi:schemaLocation=\"http://www.openarchives.org/OAI/2.0/oai_dc/ http://www.openarchives.org/OAI/2.0/oai_dc.xsd\">\n";
    $out .= "        <dc:title xml:lang=\"id\">" . xml_esc((string) ($art['title'] ?? '')) . "</dc:title>\n";
    foreach ($authors as $au) {
        $out .= "        <dc:creator>" . xml_esc($au) . "</dc:creator>\n";
    }
    foreach ($keywords as $kw) {
        $out .= "        <dc:subject>" . xml_esc($kw) . "</dc:subject>\n";
    }
    if (!empty($art['abstract'])) {
        $out .= "        <dc:description xml:lang=\"id\">" . xml_esc((string) $art['abstract']) . "</dc:description>\n";
    }
    $out .= "        <dc:publisher>" . xml_esc(SEMNAS_PUBLISHER) . "</dc:publisher>\n";
    $out .= "        <dc:date>" . xml_esc($pubDate) . "</dc:date>\n";
    $out .= "        <dc:type>Text</dc:type>\n";
    $out .= "        <dc:type>conferenceObject</dc:type>\n";
    $out .= "        <dc:format>application/pdf</dc:format>\n";
    $out .= "        <dc:identifier>" . xml_esc($landingUrl) . "</dc:identifier>\n";
    if (!empty($art['file_published_pdf_url'])) {
        $out .= "        <dc:identifier>" . xml_esc($pdfUrl) . "</dc:identifier>\n";
    }
    if (!empty($art['doi'])) {
        $out .= "        <dc:identifier>https://doi.org/" . xml_esc((string) $art['doi']) . "</dc:identifier>\n";
    }
    $out .= "        <dc:source>" . xml_esc(SEMNAS_JOURNAL_TITLE . '; Vol ' . ($iss['volume'] ?? '-') . ', No ' . ($iss['number'] ?? '-') . ' (' . $yr . ')') . "</dc:source>\n";
    $out .= "        <dc:source>E-ISSN: " . SEMNAS_ISSN_ONLINE . "; P-ISSN: " . SEMNAS_ISSN_PRINT . "</dc:source>\n";
    $out .= "        <dc:language>id</dc:language>\n";
    $out .= "        <dc:rights>" . xml_esc(SEMNAS_LICENSE_NAME . ' - ' . SEMNAS_LICENSE_URL) . "</dc:rights>\n";
    $out .= "      </oai_dc:dc>\n";
    $out .= "    </metadata>\n";
    return $out;
}

if ($verb === 'Identify') {
    oai_header_xml(' verb="Identify"');
    echo "  <Identify>\n";
    echo "    <repositoryName>" . xml_esc(SEMNAS_JOURNAL_TITLE) . "</repositoryName>\n";
    echo "    <baseURL>" . xml_esc(SEMNAS_BASE_URL . '/oai') . "</baseURL>\n";
    echo "    <protocolVersion>2.0</protocolVersion>\n";
    echo "    <adminEmail>" . xml_esc(SEMNAS_ADMIN_EMAIL) . "</adminEmail>\n";
    echo "    <earliestDatestamp>" . xml_esc($earliestDatestamp) . "</earliestDatestamp>\n";
    echo "    <deletedRecord>no</deletedRecord>\n";
    echo "    <granularity>YYYY-MM-DDThh:mm:ssZ</granularity>\n";
    echo "  </Identify>\n";
    oai_footer_xml();
    exit;
}

if ($verb === 'ListMetadataFormats') {
    $idParam = isset($params['identifier']) ? trim((string) $params['identifier']) : '';
    if ($idParam !== '') {
        $rawId = str_starts_with($idParam, OAI_PREFIX) ? substr($idParam, strlen(OAI_PREFIX)) : '';
        $found = false;
        foreach ($articles as $a) {
            if (($a['id'] ?? '') === $rawId) {
                $found = true;
                break;
            }
        }
        if (!$found) {
            oai_error('idDoesNotExist', 'Identifier artikel tidak ditemukan.', ' verb="ListMetadataFormats" identifier="' . xml_esc($idParam) . '"');
        }
    }
    oai_header_xml(' verb="ListMetadataFormats"');
    echo "  <ListMetadataFormats>\n";
    echo "    <metadataFormat>\n";
    echo "      <metadataPrefix>oai_dc</metadataPrefix>\n";
    echo "      <schema>http://www.openarchives.org/OAI/2.0/oai_dc.xsd</schema>\n";
    echo "      <metadataNamespace>http://www.openarchives.org/OAI/2.0/oai_dc/</metadataNamespace>\n";
    echo "    </metadataFormat>\n";
    echo "    <metadataFormat>\n";
    echo "      <metadataPrefix>jats</metadataPrefix>\n";
    echo "      <schema>https://jats.nlm.nih.gov/publishing/1.3/xsd/JATS-journalpublishing1-3.xsd</schema>\n";
    echo "      <metadataNamespace>https://jats.nlm.nih.gov/ns/archiving/1.3/</metadataNamespace>\n";
    echo "    </metadataFormat>\n";
    echo "  </ListMetadataFormats>\n";
    oai_footer_xml();
    exit;
}

if ($verb === 'ListSets') {
    if (empty($issues)) {
        oai_error('noSetHierarchy', 'Belum ada edisi/volume terbitan yang tersedia.', ' verb="ListSets"');
    }
    oai_header_xml(' verb="ListSets"');
    echo "  <ListSets>\n";
    foreach ($issues as $iss) {
        $spec = build_set_spec($iss);
        $name = 'Vol ' . ($iss['volume'] ?? '') . ' No ' . ($iss['number'] ?? '') . ' (' . ($iss['year'] ?? '') . ') - ' . ($iss['title'] ?? '');
        echo "    <set>\n";
        echo "      <setSpec>" . xml_esc($spec) . "</setSpec>\n";
        echo "      <setName>" . xml_esc($name) . "</setName>\n";
        echo "    </set>\n";
    }
    echo "  </ListSets>\n";
    oai_footer_xml();
    exit;
}

if ($verb === 'GetRecord') {
    $identifier = trim((string) ($params['identifier'] ?? ''));
    $prefix = trim((string) ($params['metadataPrefix'] ?? ''));
    if ($identifier === '' || $prefix === '') {
        oai_error('badArgument', 'Parameter identifier dan metadataPrefix wajib diisi.');
    }
    if (!in_array($prefix, ['oai_dc', 'jats'], true)) {
        oai_error('cannotDisseminateFormat', 'Format metadata tidak didukung: ' . $prefix);
    }
    $rawId = str_starts_with($identifier, OAI_PREFIX) ? substr($identifier, strlen(OAI_PREFIX)) : $identifier;
    $target = null;
    foreach ($articles as $a) {
        if (($a['id'] ?? '') === $rawId) {
            $target = $a;
            break;
        }
    }
    if ($target === null) {
        oai_error('idDoesNotExist', 'Artikel dengan identifier tersebut tidak ditemukan.');
    }
    oai_header_xml(' verb="GetRecord" identifier="' . xml_esc($identifier) . '" metadataPrefix="' . xml_esc($prefix) . '"');
    echo "  <GetRecord>\n";
    echo "    <record>\n";
    echo render_record_header($target, $issueMap);
    echo render_oai_dc_metadata($target, $issueMap);
    echo "    </record>\n";
    echo "  </GetRecord>\n";
    oai_footer_xml();
    exit;
}

// ListIdentifiers atau ListRecords
$tokenParam = isset($params['resumptionToken']) ? trim((string) $params['resumptionToken']) : '';
$cursor = 0;
$prefix = trim((string) ($params['metadataPrefix'] ?? ''));
$from = trim((string) ($params['from'] ?? ''));
$until = trim((string) ($params['until'] ?? ''));
$setFilter = trim((string) ($params['set'] ?? ''));

if ($tokenParam !== '') {
    $decoded = json_decode((string) base64_decode($tokenParam, true), true);
    if (!is_array($decoded) || !isset($decoded['cursor'], $decoded['prefix'], $decoded['exp']) || time() > (int) $decoded['exp']) {
        oai_error('badResumptionToken', 'resumptionToken tidak valid atau telah kedaluwarsa.');
    }
    $cursor = max(0, (int) $decoded['cursor']);
    $prefix = (string) $decoded['prefix'];
    $from = (string) ($decoded['from'] ?? '');
    $until = (string) ($decoded['until'] ?? '');
    $setFilter = (string) ($decoded['set'] ?? '');
} else {
    if ($prefix === '') {
        oai_error('badArgument', 'Parameter metadataPrefix wajib diisi.');
    }
    if (!in_array($prefix, ['oai_dc', 'jats'], true)) {
        oai_error('cannotDisseminateFormat', 'Format metadata tidak didukung: ' . $prefix);
    }
    if ($from !== '' && !oai_valid_date($from)) {
        oai_error('badArgument', 'Format tanggal from tidak valid.');
    }
    if ($until !== '' && !oai_valid_date($until)) {
        oai_error('badArgument', 'Format tanggal until tidak valid.');
    }
}

$fromTs = $from !== '' ? strtotime($from) : null;
$untilTs = $until !== '' ? strtotime(strlen($until) === 10 ? $until . 'T23:59:59Z' : $until) : null;

$filtered = [];
foreach ($articles as $art) {
    $iss = $issueMap[$art['issue_id'] ?? ''] ?? [];
    $yr = (string) ($iss['year'] ?? '2026');
    $artIso = format_iso_date($art['updated_at'] ?? $art['created_at'] ?? ($iss['published_at'] ?? null), $yr);
    $artTs = strtotime($artIso);
    if ($fromTs !== null && $artTs !== false && $artTs < $fromTs) {
        continue;
    }
    if ($untilTs !== null && $artTs !== false && $artTs > $untilTs) {
        continue;
    }
    if ($setFilter !== '') {
        $artSet = !empty($iss) ? build_set_spec($iss) : 'general';
        if ($artSet !== $setFilter) {
            continue;
        }
    }
    $filtered[] = $art;
}

$total = count($filtered);
if ($total === 0) {
    oai_error('noRecordsMatch', 'Tidak ada artikel yang sesuai dengan kriteria permintaan.');
}

$slice = array_slice($filtered, $cursor, OAI_PAGE_SIZE);
$nextCursor = $cursor + OAI_PAGE_SIZE;
$hasMore = $nextCursor < $total;

oai_header_xml(' verb="' . xml_esc($verb) . '" metadataPrefix="' . xml_esc($prefix) . '"');
echo "  <" . $verb . ">\n";
foreach ($slice as $art) {
    if ($verb === 'ListIdentifiers') {
        echo render_record_header($art, $issueMap);
    } else {
        echo "    <record>\n";
        echo render_record_header($art, $issueMap);
        echo render_oai_dc_metadata($art, $issueMap);
        echo "    </record>\n";
    }
}
if ($hasMore) {
    $nextToken = base64_encode((string) json_encode([
        'cursor' => $nextCursor,
        'prefix' => $prefix,
        'from' => $from,
        'until' => $until,
        'set' => $setFilter,
        'exp' => time() + 3600,
    ]));
    echo '    <resumptionToken completeListSize="' . $total . '" cursor="' . $cursor . '">' . xml_esc($nextToken) . "</resumptionToken>\n";
} elseif ($cursor > 0) {
    echo '    <resumptionToken completeListSize="' . $total . '" cursor="' . $cursor . '"/>' . "\n";
}
echo "  </" . $verb . ">\n";
oai_footer_xml();
