import { APP_CONFIG } from '../config.js';

/**
 * Demo/Offline Store berbasis LocalStorage dengan struktur 100% identik dengan
 * 6 sheet Google Spreadsheet di `backend-gas/Code.gs`.
 * Aktif otomatis jika `GAS_WEB_APP_URL` di `config.js` belum diisi.
 */
export function getInitialDemoDatabase() {
  const now = new Date().toISOString();
  return {
    CMS_Config: { ...APP_CONFIG.DEFAULT_CMS },
    Users: [
      {
        id: 'USR-KAPRODI-001',
        username: 'kaprodi.si',
        password_hash: 'pbkdf2_sha256$100000$b66ba4f02f76ae64b07690e50defa72c$6f9664884c671542b7658fecbd0946f15cb314eb81bfbf9d9184cdb76a228d67',
        full_name: "Dr. Za'imatun Niswati, S.Pt., M.Pd., M.Kom.",
        email: 'kaprodi.si@unindra.ac.id',
        affiliation: 'Program Studi Sistem Informasi - UNINDRA',
        role: 'kaprodi',
        nidn_or_orcid: '0317047203',
        status: 'active',
        created_at: '2026-01-10T08:00:00.000Z'
      },
      {
        id: 'USR-SEKPRODI-002',
        username: 'sekprodi.si',
        password_hash: 'pbkdf2_sha256$100000$33fac72472348c2889bb9deb0c56ef73$5ac95f7a98cf67deae5cbec6126c24f2f6d1d31f335f919fb59e9c5a8acc4ce0',
        full_name: 'Dr. Dwi Marlina, M.Kom.',
        email: 'sekprodi.si@unindra.ac.id',
        affiliation: 'Program Studi Sistem Informasi - UNINDRA',
        role: 'sekprodi',
        nidn_or_orcid: '0305107703',
        status: 'active',
        created_at: '2026-01-10T08:05:00.000Z'
      },
      {
        id: 'USR-REV-003',
        username: 'reviewer.si',
        password_hash: 'pbkdf2_sha256$100000$8d3bce24a60e3b3660c1625023e63ec6$20ef714d59bd721fa8990d60d590f7555103556e341bd36deaddc53798ffeb06',
        full_name: 'Dr. Hendra Kusuma, M.Kom.',
        email: 'hendra.kusuma@unindra.ac.id',
        affiliation: 'Dosen Sistem Informasi - UNINDRA',
        role: 'reviewer',
        nidn_or_orcid: '0320058203',
        status: 'active',
        created_at: '2026-01-15T09:00:00.000Z'
      },
      {
        id: 'USR-AUTH-004',
        username: 'penulis.si',
        password_hash: 'pbkdf2_sha256$100000$54a79eb50d867c10a75efebc489c44d6$97c2a429765224d8a91716c516d9d678534d505da0c36c5ed418ed251ec696d2',
        full_name: 'Ahmad Fauzan, S.Kom., M.MSI.',
        email: 'ahmad.fauzan@unindra.ac.id',
        affiliation: 'Program Studi Sistem Informasi - UNINDRA',
        role: 'author',
        nidn_or_orcid: '0000-0002-1825-0097',
        status: 'active',
        created_at: '2026-02-01T10:00:00.000Z'
      }
    ],
    Sessions: [],
    Issues: [
      {
        id: 'ISS-2026-V1N2',
        volume: '1',
        number: '2',
        year: '2026',
        title: 'Inovasi Kecerdasan Buatan, Enterprise Architecture & Sistem Informasi Akademik',
        cover_url: '',
        status: 'published',
        published_at: '2026-10-15T08:00:00.000Z'
      },
      {
        id: 'ISS-2026-V1N1',
        volume: '1',
        number: '1',
        year: '2026',
        title: 'Transformasi Digital & Tata Kelola Teknologi Informasi Berkelanjutan',
        cover_url: '',
        status: 'published',
        published_at: '2026-04-20T08:00:00.000Z'
      }
    ],
    Submissions: [
      {
        id: 'SUB-2026-0001',
        issue_id: 'ISS-2026-V1N2',
        author_id: 'USR-AUTH-004',
        title: 'Audit Tata Kelola Teknologi Informasi Menggunakan Framework COBIT 2019 pada Layanan Akademik Perguruan Tinggi',
        abstract: 'Transformasi digital perguruan tinggi menuntut tata kelola teknologi informasi yang terukur dan selaras dengan tujuan strategis institusi. Penelitian ini mengukur tingkat kapabilitas domain APO12, BAI06, dan DSS02 menggunakan COBIT 2019 pada sistem informasi akademik. Hasil evaluasi menunjukkan kesenjangan kapabilitas sebesar 0,85 poin dan menghasilkan peta jalan rekomendasi perbaikan tata kelola layanan TI yang terstruktur.',
        keywords: 'COBIT 2019, Audit TI, Tata Kelola Sistem Informasi, Perguruan Tinggi',
        file_manuscript_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_published_pdf_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        plagiarism_score: '9',
        status: 'published',
        doi: '10.30998/jsi-unindra.v1i2.0001',
        pages: '1-14',
        created_at: '2026-08-12T09:15:00.000Z',
        updated_at: '2026-10-15T08:00:00.000Z'
      },
      {
        id: 'SUB-2026-0002',
        issue_id: 'ISS-2026-V1N2',
        author_id: 'USR-KAPRODI-001',
        title: 'Perancangan Enterprise Architecture Sistem Informasi Akademik Berbasis TOGAF ADM pada Universitas Swasta',
        abstract: 'Integrasi data antar unit kerja akademik sering terkendala oleh arsitektur aplikasi yang terfragmentasi. Penelitian ini menerapkan fase Preliminary hingga Migration Planning pada TOGAF ADM untuk menyusun cetak biru arsitektur bisnis, data, aplikasi, dan teknologi guna meningkatkan efisiensi pelayanan mahasiswa dan dosen secara menyeluruh.',
        keywords: 'Enterprise Architecture, TOGAF ADM, Sistem Informasi Akademik, Integrasi Data',
        file_manuscript_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_published_pdf_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        plagiarism_score: '6',
        status: 'published',
        doi: '10.30998/jsi-unindra.v1i2.0002',
        pages: '15-28',
        created_at: '2026-08-20T11:30:00.000Z',
        updated_at: '2026-10-15T08:00:00.000Z'
      },
      {
        id: 'SUB-2026-0003',
        issue_id: 'ISS-2026-V1N1',
        author_id: 'USR-SEKPRODI-002',
        title: 'Analisis Penerimaan Sistem E-Learning Menggunakan Model TAM dan UTAUT2 pada Mahasiswa Sistem Informasi',
        abstract: 'Keberhasilan implementasi platform pembelajaran daring sangat dipengaruhi oleh faktor persepsi kegunaan, kemudahan penggunaan, dan dukungan infrastruktur. Studi kuantitatif terhadap 320 responden mahasiswa menunjukkan bahwa Performance Expectancy dan Facilitating Conditions berpengaruh signifikan terhadap niat penggunaan berkelanjutan.',
        keywords: 'E-Learning, TAM, UTAUT2, Sistem Informasi, Kepuasan Pengguna',
        file_manuscript_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_published_pdf_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        plagiarism_score: '11',
        status: 'published',
        doi: '10.30998/jsi-unindra.v1i1.0003',
        pages: '1-12',
        created_at: '2026-02-14T07:45:00.000Z',
        updated_at: '2026-04-20T08:00:00.000Z'
      },
      {
        id: 'SUB-2026-0004',
        issue_id: '',
        author_id: 'USR-AUTH-004',
        title: 'Implementasi Dashboard Business Intelligence Berbasis Predictive Analytics untuk Monitoring Kelulusan Tepat Waktu',
        abstract: 'Penelitian ini membangun prototipe dashboard Business Intelligence dengan algoritma Random Forest untuk memprediksi risiko keterlambatan studi mahasiswa secara dini. Hasil pengujian akurasi mencapai 91,4% dan membantu Ketua Program Studi dalam melakukan pembinaan akademik berbasis data.',
        keywords: 'Business Intelligence, Predictive Analytics, Random Forest, Data Mining',
        file_manuscript_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_published_pdf_url: '',
        plagiarism_score: '12',
        status: 'accepted',
        doi: '',
        pages: '',
        created_at: '2026-11-05T10:00:00.000Z',
        updated_at: now
      },
      {
        id: 'SUB-2026-0005',
        issue_id: '',
        author_id: 'USR-AUTH-004',
        title: 'Evaluasi Usability dan Perancangan Ulang UI/UX Portal Layanan Kemahasiswaan Menggunakan Metode Design Thinking',
        abstract: 'Pengukuran System Usability Scale (SUS) awal terhadap portal kemahasiswaan memperoleh skor 54,5 yang masuk kategori marginal. Melalui tahapan Empathize hingga Test pada Design Thinking, prototipe antarmuka baru berhasil meningkatkan skor SUS menjadi 84,2 dengan tingkat keberhasilan tugas 96%.',
        keywords: 'UI/UX, Design Thinking, System Usability Scale, Sistem Informasi',
        file_manuscript_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_published_pdf_url: '',
        plagiarism_score: '14',
        status: 'under_review',
        doi: '',
        pages: '',
        created_at: '2026-11-20T14:20:00.000Z',
        updated_at: now
      }
    ],
    Reviews: [
      {
        id: 'REV-2026-0001',
        submission_id: 'SUB-2026-0004',
        reviewer_id: 'USR-REV-003',
        recommendation: 'accept',
        comments_to_author: 'Metodologi penelitian sangat jelas, dataset valid, dan evaluasi model Random Forest sudah dilengkapi confusion matrix. Layak diterbitkan.',
        comments_to_editor: 'Naskah berkualitas baik dan sesuai ruang lingkup JSI-UNINDRA. Direkomendasikan Accept.',
        review_file_url: '',
        status: 'completed',
        reviewed_at: '2026-11-18T15:30:00.000Z'
      },
      {
        id: 'REV-2026-0002',
        submission_id: 'SUB-2026-0005',
        reviewer_id: 'USR-REV-003',
        recommendation: '',
        comments_to_author: '',
        comments_to_editor: '',
        review_file_url: '',
        status: 'assigned',
        reviewed_at: ''
      }
    ],
    ActivePresence: [
      {
        user_id: 'USR-SEKPRODI-002',
        username: 'sekprodi.si',
        full_name: 'Bu Dwi Marlina',
        role: 'sekprodi',
        activity: 'Meninjau Manajemen Naskah Editorial',
        last_seen: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
        last_seen_ms: Date.now() - 2 * 60 * 1000
      },
      {
        user_id: 'USR-REV-003',
        username: 'reviewer.si',
        full_name: 'Dr. Hendra Kusuma, M.Kom.',
        role: 'reviewer',
        activity: 'Menilai Naskah Double-Blind (SUB-2026-0005)',
        last_seen: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
        last_seen_ms: Date.now() - 4 * 60 * 1000
      },
      {
        user_id: 'USR-AUTH-004',
        username: 'penulis.si',
        full_name: 'Ahmad Fauzan, S.Kom., M.MSI.',
        role: 'author',
        activity: 'Melihat Naskah Saya & Status LoA',
        last_seen: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
        last_seen_ms: Date.now() - 12 * 60 * 1000
      }
    ],
    Logs: [
      {
        id: 'LOG-001',
        user_id: 'SYSTEM',
        action: 'SETUP_DATABASE',
        details: 'Inisialisasi sistem & enkripsi AES-256-GCM SemnasRistekSI.',
        timestamp: new Date(Date.now() - 180 * 60 * 1000).toISOString()
      },
      {
        id: 'LOG-002',
        user_id: 'USR-AUTH-004',
        action: 'CREATE_SUBMISSION',
        details: 'Mengirim naskah baru SUB-2026-0005: Evaluasi Usability dan Perancangan Ulang UI/UX Portal Layanan Kemahasiswaan.',
        timestamp: new Date(Date.now() - 95 * 60 * 1000).toISOString()
      },
      {
        id: 'LOG-003',
        user_id: 'USR-SEKPRODI-002',
        action: 'ASSIGN_REVIEWER',
        details: 'Menugaskan Dr. Hendra Kusuma, M.Kom. sebagai reviewer Double-Blind untuk naskah SUB-2026-0005.',
        timestamp: new Date(Date.now() - 62 * 60 * 1000).toISOString()
      },
      {
        id: 'LOG-004',
        user_id: 'USR-REV-003',
        action: 'SUBMIT_REVIEW',
        details: 'Menyelesaikan penilaian Double-Blind untuk SUB-2026-0004 dengan rekomendasi: Accept Submission.',
        timestamp: new Date(Date.now() - 40 * 60 * 1000).toISOString()
      },
      {
        id: 'LOG-005',
        user_id: 'USR-KAPRODI-001',
        action: 'UPDATE_SUBMISSION',
        details: 'Menyetujui naskah SUB-2026-0004 -> status ACCEPTED (LoA resmi aktif).',
        timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString()
      },
      {
        id: 'LOG-006',
        user_id: 'USR-AUTH-004',
        action: 'DOWNLOAD_LOA',
        details: 'Mengunduh PDF Letter of Acceptance (LoA) resmi untuk naskah SUB-2026-0004.',
        timestamp: new Date(Date.now() - 14 * 60 * 1000).toISOString()
      },
      {
        id: 'LOG-007',
        user_id: 'USR-SEKPRODI-002',
        action: 'UPDATE_CMS',
        details: 'Memperbarui identitas White-Label CMS menjadi SemnasRistekSI.',
        timestamp: new Date(Date.now() - 6 * 60 * 1000).toISOString()
      }
    ]
  };
}
