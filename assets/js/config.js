/**
 * ============================================================================
 * KONFIGURASI UTAMA APLIKASI OJS PRODI SI UNINDRA (WHITE-LABEL CMS)
 * ============================================================================
 * Panduan Menghubungkan ke Backend Google Apps Script:
 * 1. Deploy file `/backend-gas/Code.gs` sebagai Web App di Google Apps Script.
 * 2. Salin URL Web App (berakhiran `/exec`), lalu tempelkan ke `GAS_WEB_APP_URL` di bawah.
 * 3. Jika `GAS_WEB_APP_URL` masih kosong (''), aplikasi otomatis berjalan dalam
 *    "Mode Demo Lokal (LocalStorage)" sehingga seluruh fitur tetap bisa diuji coba langsung!
 */

export const APP_CONFIG = {
  // URL Web App Google Apps Script (Production Backend):
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbzmxAlprJZIKngZgMUx34kRXpTw3j44usB0dXjZGDuWZs7_uXCQlFbz1lBlvpB4Mt6C/exec',

  // Kunci penyimpanan sesi & cache lokal (seluruh payload dienkripsi AES-256-GCM)
  STORAGE_KEYS: {
    SESSION_ENC: '__srk_session_enc_v3',
    CMS_CACHE: '__srk_cms_enc_v5',
    DEMO_DB: '__srk_db_enc_v5',
    TOUR_DONE_PREFIX: '__srk_tour_',
    LEGACY_KEYS: [
      'ojs_unindra_token',
      'ojs_unindra_user',
      'ojs_unindra_cms_cache',
      'ojs_unindra_demo_db_v1',
      'semnasristeksi_cms_cache_v2',
      'semnasristeksi_demo_db_v2',
      '__srk_cms_enc_v3',
      '__srk_db_enc_v3',
      '__srk_db_enc_v4'
    ]
  },

  // Durasi idle timeout dashboard (30 menit)
  IDLE_TIMEOUT_MS: 30 * 60 * 1000,

  // Batas ukuran file upload (8 MB agar nyaman dikirim Base64 ke GAS)
  MAX_UPLOAD_SIZE_MB: 8,

  // Nilai default White-Label CMS khas UNINDRA (terpakai sebelum sinkron dari sheet CMS_Config)
  DEFAULT_CMS: {
    site_name: 'Semnas Ristek SI',
    site_tagline: 'Open Journal Systems Terakreditasi - Program Studi Sistem Informasi UNINDRA',
    institution_name: 'Universitas Indraprasta PGRI (UNINDRA)',
    department_name: 'Program Studi Sistem Informasi - Fakultas Teknik dan Ilmu Komputer',
    logo_url: 'assets/img/logo-unindra.png',
    primary_color: '#89CFF0',
    secondary_color: '#0F2C59',
    accent_color: '#F5B82E',
    issn_online: '2527-5941 (E-ISSN)',
    issn_print: '2527-5321 (P-ISSN)',
    footer_text: '© 2026 Program Studi Sistem Informasi Universitas Indraprasta PGRI (UNINDRA). Diterbitkan dengan lisensi CC BY-SA 4.0.',
    contact_email: 'jurnal.si@unindra.ac.id',
    editorial_address: 'Kampus A: Jl. Nangka 58C Tanjung Barat, Jakarta Selatan 12530 | Kampus B: Jl. Raya Tengah No. 80, Pasar Rebo, Jakarta Timur 13760',
    template_doc_url: 'https://docs.google.com/document/d/17H7Po-svuBYtaueyGS8K8fL84wSbBSk2/edit?usp=sharing&ouid=113414010477854974922&rtpof=true&sd=true',
    focus_scope: 'Sistem Informasi Manajemen, Rekayasa Perangkat Lunak, Data Science & Business Intelligence, Audit & Tata Kelola TI (COBIT/ITIL), E-Government, Enterprise Architecture, UI/UX, serta Kecerdasan Buatan Terapan.',
    loa_signatory_name: "Dr. Za'imatun Niswati, S.Pt., M.Pd., M.Kom.",
    loa_signatory_title: 'Ketua Program Studi Sistem Informasi / Editor-in-Chief',
    loa_managing_name: 'Dr. Dwi Marlina, M.Kom.',
    loa_managing_title: 'Sekretaris Program Studi / Managing Editor'
  }
};

export const ROLE_LABELS = {
  superadmin: 'Super Admin (Administrator)',
  kaprodi: 'Kaprodi (Administrator / EiC)',
  sekprodi: 'Sekprodi (Administrator / Bendahara)',
  managing_editor: 'Koordinator Editor (Manajemen Editor & Reviewer)',
  editor: 'Editor',
  reviewer: 'Mitra Bestari (Reviewer)',
  author: 'Penulis (Author)'
};

export const SUBMISSION_STATUS = {
  submitted: { label: 'Submitted', step: 1, color: 'bg-sky-100 text-sky-800 border-sky-200', desc: 'Naskah diterima sistem, menunggu pemeriksaan awal redaksi.' },
  desk_eval: { label: 'Desk Evaluation', step: 2, color: 'bg-indigo-100 text-indigo-800 border-indigo-200', desc: 'Koordinator Editor memeriksa kesesuaian template & Turnitin (maks. 30%).' },
  under_review: { label: 'Under Review', step: 3, color: 'bg-amber-100 text-amber-800 border-amber-200', desc: 'Sedang dinilai secara Double-Blind oleh Mitra Bestari (Reviewer).' },
  revision_required: { label: 'Revisi Diperlukan', step: 4, color: 'bg-orange-100 text-orange-800 border-orange-200', desc: 'Mohon perbaiki naskah sesuai catatan reviewer dan unggah revisi.' },
  accepted: { label: 'Accepted (LoA Siap)', step: 5, color: 'bg-emerald-100 text-emerald-800 border-emerald-200', desc: 'Selamat! Naskah diterima. Anda dapat mengunduh LoA resmi.' },
  published: { label: 'Published', step: 6, color: 'bg-green-700 text-white border-green-800', desc: 'Artikel telah terbit secara resmi pada portal jurnal.' },
  rejected: { label: 'Ditolak (Rejected)', step: -1, color: 'bg-red-100 text-red-800 border-red-200', desc: 'Naskah belum dapat diterima pada edisi ini.' }
};

export const REVIEW_RECOMMENDATIONS = {
  accept: { label: 'Accept Submission (Diterima)', color: 'bg-emerald-100 text-emerald-800' },
  minor_revision: { label: 'Minor Revision (Revisi Kecil)', color: 'bg-amber-100 text-amber-800' },
  major_revision: { label: 'Major Revision (Revisi Besar)', color: 'bg-orange-100 text-orange-800' },
  reject: { label: 'Reject Submission (Ditolak)', color: 'bg-red-100 text-red-800' }
};

export const ADMIN_ROLES = ['superadmin', 'kaprodi', 'sekprodi'];
export const COORDINATOR_ROLES = ['superadmin', 'kaprodi', 'sekprodi', 'managing_editor'];
export const EDITORIAL_ROLES = ['superadmin', 'kaprodi', 'sekprodi', 'managing_editor', 'editor'];

export const ACTIVITY_ACTION_META = {
  LOGIN: { label: 'Login', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  LOGOUT: { label: 'Logout', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  REGISTER: { label: 'Registrasi Akun', color: 'bg-teal-100 text-teal-800 border-teal-200' },
  CREATE_SUBMISSION: { label: 'Submit Naskah', color: 'bg-sky-100 text-sky-800 border-sky-200' },
  SUBMIT_REVISION: { label: 'Unggah Revisi', color: 'bg-orange-100 text-orange-800 border-orange-200' },
  UPDATE_SUBMISSION: { label: 'Keputusan Editorial', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  DELETE_SUBMISSION: { label: 'Hapus Naskah', color: 'bg-red-100 text-red-800 border-red-200' },
  ASSIGN_REVIEWER: { label: 'Tugaskan Reviewer', color: 'bg-violet-100 text-violet-800 border-violet-200' },
  SUBMIT_REVIEW: { label: 'Selesai Review', color: 'bg-amber-100 text-amber-900 border-amber-200' },
  CREATE_ISSUE: { label: 'Buat Edisi', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  UPDATE_ISSUE: { label: 'Update Edisi', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  CREATE_USER: { label: 'Tambah Pengguna', color: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
  UPDATE_USER: { label: 'Edit Pengguna', color: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
  UPDATE_PROFILE: { label: 'Update Profil', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  UPDATE_CMS: { label: 'Update CMS', color: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200' },
  UPLOAD_FILE: { label: 'Upload Drive', color: 'bg-sky-100 text-sky-800 border-sky-200' },
  DOWNLOAD_LOA: { label: 'Unduh LoA', color: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  DOWNLOAD_CERT: { label: 'Unduh E-Sertifikat', color: 'bg-amber-100 text-amber-900 border-amber-300' },
  EXPORT_LOGS: { label: 'Ekspor Log CSV', color: 'bg-slate-100 text-slate-800 border-slate-300' },
  LOGIN_LOCKOUT: { label: 'Blokir Brute-Force', color: 'bg-red-100 text-red-800 border-red-300' },
  SETUP_DATABASE: { label: 'Setup Sistem', color: 'bg-slate-100 text-slate-700 border-slate-200' }
};
