<?php
declare(strict_types=1);
require_once __DIR__ . '/inc/config.php';

$id = isset($_GET['id']) ? trim((string) $_GET['id']) : '';
if (!preg_match('/^[A-Za-z0-9_-]+$/', $id)) {
    http_response_code(400);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'ID artikel tidak valid.';
    exit;
}

$publicPayload = fetch_semnas_public_data();
$articles = $publicPayload['data']['articles'] ?? [];

$target = null;
foreach ($articles as $a) {
    if (($a['id'] ?? '') === $id) {
        $target = $a;
        break;
    }
}

if ($target === null || empty($target['file_published_pdf_url'])) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'File PDF tidak ditemukan untuk artikel ini.';
    exit;
}

$rawUrl = trim((string) $target['file_published_pdf_url']);

// Konversi URL Google Drive /file/d/<ID>/view menjadi direct download URL
if (preg_match('#https?://drive\.google\.com/file/d/([A-Za-z0-9_-]+)#', $rawUrl, $m)) {
    $rawUrl = 'https://drive.google.com/uc?export=download&id=' . $m[1];
} elseif (preg_match('#https?://drive\.google\.com/open\?id=([A-Za-z0-9_-]+)#', $rawUrl, $m)) {
    $rawUrl = 'https://drive.google.com/uc?export=download&id=' . $m[1];
}

$parsed = parse_url($rawUrl);
$host = strtolower((string) ($parsed['host'] ?? ''));
$allowedHosts = ['drive.google.com', 'docs.google.com', 'lh3.googleusercontent.com', 'semnasristek.unindra.ac.id'];

$hostAllowed = false;
foreach ($allowedHosts as $ah) {
    if ($host === $ah || str_ends_with($host, '.googleusercontent.com')) {
        $hostAllowed = true;
        break;
    }
}

if (!$hostAllowed || ($parsed['scheme'] ?? '') !== 'https') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Sumber PDF tidak diizinkan.';
    exit;
}

$ch = curl_init($rawUrl);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_MAXREDIRS => 6,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_USERAGENT => 'SemnasRistekSI-PDF-Streamer/1.0',
]);
$pdfBytes = curl_exec($ch);
$httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
$contentType = strtolower((string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE));
curl_close($ch);

if ($pdfBytes === false || $httpCode >= 400 || (!str_contains($contentType, 'pdf') && !str_starts_with($pdfBytes, '%PDF'))) {
    // Jika Drive menampilkan halaman konfirmasi virus scan untuk file besar, redirect aman ke Drive view
    header('Location: ' . $rawUrl, true, 302);
    exit;
}

header('Content-Type: application/pdf');
header('Content-Disposition: inline; filename="' . $id . '.pdf"');
header('Content-Length: ' . strlen($pdfBytes));
header('X-Content-Type-Options: nosniff');
header('Cache-Control: public, max-age=86400');
echo $pdfBytes;
