<?php
/**
 * Konfigurasi Publikasi Ilmiah & Integrasi Backend GAS
 * Domain Produksi: https://semnasristek.unindra.ac.id/
 */

declare(strict_types=1);

define('SEMNAS_BASE_URL', 'https://semnasristek.unindra.ac.id');
define('SEMNAS_GAS_URL', 'https://script.google.com/macros/s/AKfycbxJ2ij2-CrLNJUTu9OJrQxOEPHP3fdhFkcYurIxkmS0z4ypLnE9_hOHqHAFBlFK46B8/exec');

// Identitas Resmi Jurnal / Prosiding (BRIN ISSN & CrossRef)
define('SEMNAS_JOURNAL_TITLE', 'Prosiding SEMNAS RISTEK (Seminar Nasional Riset dan Inovasi Teknologi)');
define('SEMNAS_PUBLISHER', 'Program Studi Sistem Informasi, Fakultas Teknik dan Ilmu Komputer, Universitas Indraprasta PGRI (UNINDRA)');
define('SEMNAS_ISSN_ONLINE', '2527-5941');
define('SEMNAS_ISSN_PRINT', '2527-5321');
define('SEMNAS_ADMIN_EMAIL', 'jurnal.si@unindra.ac.id');
define('SEMNAS_LICENSE_URL', 'https://creativecommons.org/licenses/by-sa/4.0/');
define('SEMNAS_LICENSE_NAME', 'Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)');

// Konfigurasi Institusi yang wajib diisi saat aktivasi keanggotaan CrossRef Unindra:
define('SEMNAS_DOI_PREFIX', '10.xxxxx'); // [ISI_PREFIX_DOI_CROSSREF_UNINDRA]
define('SEMNAS_DEPOSITOR_NAME', 'Universitas Indraprasta PGRI');
define('SEMNAS_DEPOSITOR_EMAIL', 'jurnal.si@unindra.ac.id');

define('SEMNAS_CACHE_TTL', 600); // 10 menit
define('SEMNAS_CACHE_FILE', rtrim(sys_get_temp_dir(), '/') . '/semnasristek_public_cache.json');

/**
 * Mengambil data publik (issues, articles, editorialTeam, config) dari GAS dengan cache lokal.
 */
function fetch_semnas_public_data(bool $forceRefresh = false): array
{
    if (!$forceRefresh && is_file(SEMNAS_CACHE_FILE)) {
        $age = time() - (int) filemtime(SEMNAS_CACHE_FILE);
        if ($age >= 0 && $age < SEMNAS_CACHE_TTL) {
            $cached = @file_get_contents(SEMNAS_CACHE_FILE);
            if ($cached !== false) {
                $decoded = json_decode($cached, true);
                if (is_array($decoded) && !empty($decoded['success'])) {
                    return $decoded;
                }
            }
        }
    }

    $url = SEMNAS_GAS_URL . '?action=getPublicData';
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 5,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
    ]);
    $raw = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($raw !== false && $httpCode >= 200 && $httpCode < 300) {
        $decoded = json_decode($raw, true);
        if (is_array($decoded) && !empty($decoded['success'])) {
            @file_put_contents(SEMNAS_CACHE_FILE, $raw, LOCK_EX);
            return $decoded;
        }
    }

    // Fallback ke cache lama jika GAS sedang lambat
    if (is_file(SEMNAS_CACHE_FILE)) {
        $stale = @file_get_contents(SEMNAS_CACHE_FILE);
        $decoded = $stale !== false ? json_decode($stale, true) : null;
        if (is_array($decoded)) {
            return $decoded;
        }
    }

    return ['success' => false, 'data' => ['issues' => [], 'articles' => [], 'editorialTeam' => [], 'config' => []]];
}

function xml_esc(?string $val): string
{
    return htmlspecialchars((string) $val, ENT_XML1 | ENT_QUOTES, 'UTF-8');
}

function html_esc(?string $val): string
{
    return htmlspecialchars((string) $val, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function split_authors(?string $authorStr): array
{
    $raw = trim((string) $authorStr);
    if ($raw === '') {
        return ['Tim Penulis SEMNAS RISTEK'];
    }
    $parts = preg_split('/\s*(?:;|,(?=\s*[A-Z]))\s*/', $raw);
    $clean = array_values(array_filter(array_map('trim', $parts ?: [])));
    return !empty($clean) ? $clean : [$raw];
}

function parse_pages(?string $pages): array
{
    $raw = trim((string) $pages);
    if (preg_match('/^(\d+)\s*[-–]\s*(\d+)$/', $raw, $m)) {
        return [$m[1], $m[2]];
    }
    if (preg_match('/^\d+$/', $raw)) {
        return [$raw, $raw];
    }
    return ['', ''];
}

function format_iso_date(?string $dateStr, string $fallbackYear = '2026'): string
{
    $ts = $dateStr ? strtotime($dateStr) : false;
    if ($ts !== false) {
        return gmdate('Y-m-d\TH:i:s\Z', $ts);
    }
    return $fallbackYear . '-01-01T00:00:00Z';
}

function format_scholar_date(?string $dateStr, string $fallbackYear = '2026'): string
{
    $ts = $dateStr ? strtotime($dateStr) : false;
    if ($ts !== false) {
        return date('Y/m/d', $ts);
    }
    return $fallbackYear . '/01/01';
}
