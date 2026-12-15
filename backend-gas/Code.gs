/**
 * ============================================================================
 * OJS PROGRAM STUDI SISTEM INFORMASI UNINDRA - WHITE-LABEL CMS
 * Backend RESTful API berbasis Google Apps Script (GAS) + Spreadsheet + Drive
 * ============================================================================
 *
 * Cara Setup Cepat:
 * 1. Buat Google Spreadsheet baru.
 * 2. Buka Extensions -> Apps Script.
 * 3. Tempel seluruh isi file ini ke Code.gs, lalu Simpan.
 * 4. Pilih fungsi `setupDatabase` di toolbar atas -> klik Run (izinkan akses).
 * 5. (Opsional) Pilih fungsi `seedDemoContent` -> klik Run untuk contoh data awal.
 * 6. Klik Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 7. Salin URL Web App ke `/assets/js/config.js` pada variabel `GAS_WEB_APP_URL`.
 */

// ============================================================================
// KONSTANTA & SKEMA DATABASE
// ============================================================================

const SHEETS = {
  CMS_CONFIG: 'CMS_Config',
  USERS: 'Users',
  ISSUES: 'Issues',
  SUBMISSIONS: 'Submissions',
  REVIEWS: 'Reviews',
  LOGS: 'Logs',
  PARTICIPANTS: 'Participants',
  DISCUSSIONS: 'Discussions'
};

const FREE_PARTICIPANT_QUOTA = 50;

const SCHEMA = {
  CMS_Config: ['key', 'value', 'updated_at'],
  Users: [
    'id',
    'username',
    'password_hash',
    'full_name',
    'email',
    'affiliation',
    'role',
    'nidn_or_orcid',
    'status',
    'created_at'
  ],
  Issues: [
    'id',
    'volume',
    'number',
    'year',
    'title',
    'cover_url',
    'status',
    'published_at'
  ],
  Submissions: [
    'id',
    'issue_id',
    'author_id',
    'title',
    'abstract',
    'keywords',
    'file_manuscript_url',
    'file_published_pdf_url',
    'plagiarism_score',
    'status',
    'doi',
    'pages',
    'created_at',
    'updated_at',
    'payment_status',
    'payment_proof_url',
    'assigned_editor_id',
    'editor_notes',
    'editor_file_url'
  ],
  Discussions: [
    'id',
    'submission_id',
    'channel',
    'review_id',
    'sender_id',
    'sender_role',
    'sender_label',
    'message',
    'attachment_url',
    'created_at'
  ],
  Reviews: [
    'id',
    'submission_id',
    'reviewer_id',
    'recommendation',
    'comments_to_author',
    'comments_to_editor',
    'review_file_url',
    'status',
    'reviewed_at'
  ],
  Logs: ['id', 'user_id', 'action', 'details', 'timestamp'],
  Participants: [
    'id',
    'full_name',
    'email',
    'whatsapp',
    'affiliation',
    'category',
    'payment_proof_url',
    'status',
    'created_at',
    'is_free_quota',
    'quota_slot',
    'payment_status'
  ]
};

const DEFAULT_CMS_CONFIG = {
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
};

const ADMIN_ROLES = ['superadmin'];
const COORDINATOR_ROLES = ['superadmin', 'kaprodi', 'sekprodi', 'managing_editor'];
const EDITORIAL_ROLES = ['superadmin', 'kaprodi', 'sekprodi', 'managing_editor', 'editor'];

const DRIVE_ROOT_FOLDER_NAME = 'OJS_SI_UNINDRA_STORAGE';
const DRIVE_ROOT_FOLDER_ID = '1caXwS_g_Lw1t9s_qdszn8jk_MGcbspAK';
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam
const AUTH_DOMAIN_PEPPER = 'SEMNASRISTEKSI::UNINDRA::AUTH::V2';
const PASSWORD_STRETCH_ROUNDS = 2000;
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_SECONDS = 600; // 10 menit
const SYSTEM_SENDER_EMAIL = 'ojs.prodisi@gmail.com';
const APP_PUBLIC_URL = 'https://semnasristek.unindra.ac.id';

// ============================================================================
// 1. AUTO-SETUP DATABASE & SEED DATA
// ============================================================================

/**
 * Jalankan fungsi ini pertama kali dari Apps Script Editor.
 * Otomatis membuat semua tab/sheet, header, CMS default, dan akun Prodi default.
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Jalankan script ini dari Google Spreadsheet (Container-bound Apps Script).');
  }

  // Pastikan secret key untuk token dan salt password tersedia
  ensureSecuritySecrets_();

  // Buat setiap sheet sesuai skema jika belum ada
  Object.keys(SCHEMA).forEach(function (sheetName) {
    let sheet = ss.getSheetByName(sheetName);
    const headers = SCHEMA[sheetName];
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#0F2C59')
        .setFontColor('#FFFFFF');
      sheet.setFrozenRows(1);
    }
  });

  // Seed CMS Config default jika kosong
  seedDefaultCmsConfig_(ss);

  // Seed akun default Kaprodi & Sekprodi
  seedInitialUsers();

  // Pastikan folder Google Drive tersedia
  getOrCreateDriveStorageFolder_('manuscripts');
  getOrCreateDriveStorageFolder_('published_pdfs');
  getOrCreateDriveStorageFolder_('plagiarism_reports');
  getOrCreateDriveStorageFolder_('reviews');
  getOrCreateDriveStorageFolder_('cms_assets');

  appendLog_('SYSTEM', 'SETUP_DATABASE', 'Inisialisasi database OJS SI UNINDRA selesai.');
  Logger.log('setupDatabase() berhasil dijalankan.');
  return { success: true, message: 'Database OJS SI UNINDRA berhasil diinisialisasi.' };
}

/**
 * Seeding akun default Program Studi Sistem Informasi UNINDRA:
 * 1. Bu Za'imatun (kaprodi.si / UnindraSI2026!)
 * 2. Bu Dwi Marlina (sekprodi.si / UnindraSI2026!)
 */
function seedInitialUsers() {
  ensureSecuritySecrets_();
  const sheet = getSheet_(SHEETS.USERS);
  const existingUsers = sheetToObjects_(sheet);
  const existingUsernames = {};
  existingUsers.forEach(function (u) {
    existingUsernames[String(u.username || '').toLowerCase()] = true;
  });

  const now = new Date().toISOString();
  const defaultDerivedPwd = deriveTransportPasswordServer_('UnindraSI2026!');
  const defaultUsers = [
    {
      id: 'USR-KAPRODI-001',
      username: 'kaprodi.si',
      password_hash: hashPassword_(defaultDerivedPwd),
      full_name: "Dr. Za'imatun Niswati, S.Pt., M.Pd., M.Kom.",
      email: 'zaimatunnis@gmail.com',
      affiliation: 'Program Studi Sistem Informasi - UNINDRA',
      role: 'kaprodi',
      nidn_or_orcid: '0317047203',
      status: 'active',
      created_at: now
    },
    {
      id: 'USR-SEKPRODI-002',
      username: 'sekprodi.si',
      password_hash: hashPassword_(defaultDerivedPwd),
      full_name: 'Dr. Dwi Marlina, M.Kom.',
      email: 'dhuwie.marlina@gmail.com',
      affiliation: 'Program Studi Sistem Informasi - UNINDRA',
      role: 'sekprodi',
      nidn_or_orcid: '0305107703',
      status: 'active',
      created_at: now
    }
  ];

  let added = 0;
  defaultUsers.forEach(function (user) {
    if (!existingUsernames[user.username.toLowerCase()]) {
      appendObjectRow_(sheet, SCHEMA.Users, user);
      added++;
    }
  });

  if (added > 0) {
    appendLog_('SYSTEM', 'SEED_USERS', 'Menambahkan ' + added + ' akun default Prodi SI UNINDRA.');
  }
  Logger.log('seedInitialUsers() selesai. Akun ditambahkan: ' + added);
  return { success: true, added: added };
}

/**
 * Opsional: Jalankan untuk mengisi 1 edisi perdana + 2 contoh artikel terbit
 * agar tampilan portal publik langsung terisi saat pertama kali rilis.
 */
function seedDemoContent() {
  setupDatabase();
  const issuesSheet = getSheet_(SHEETS.ISSUES);
  const submissionsSheet = getSheet_(SHEETS.SUBMISSIONS);
  const now = new Date().toISOString();

  if (sheetToObjects_(issuesSheet).length === 0) {
    appendObjectRow_(issuesSheet, SCHEMA.Issues, {
      id: 'ISS-2026-V1N1',
      volume: '1',
      number: '1',
      year: '2026',
      title: 'Transformasi Digital & Tata Kelola Sistem Informasi Berkelanjutan',
      cover_url: '',
      status: 'published',
      published_at: now
    });
  }

  if (sheetToObjects_(submissionsSheet).length === 0) {
    appendObjectRow_(submissionsSheet, SCHEMA.Submissions, {
      id: 'SUB-2026-0001',
      issue_id: 'ISS-2026-V1N1',
      author_id: 'USR-KAPRODI-001',
      title: 'Perancangan Tata Kelola Teknologi Informasi Menggunakan Framework COBIT 2019 pada Institusi Pendidikan Tinggi',
      abstract: 'Penelitian ini bertujuan mengevaluasi dan merancang model tata kelola teknologi informasi berbasis COBIT 2019 guna meningkatkan keselarasan strategi akademik dan layanan sistem informasi kampus.',
      keywords: 'COBIT 2019, Tata Kelola TI, Sistem Informasi, Pendidikan Tinggi',
      file_manuscript_url: '',
      file_published_pdf_url: '',
      plagiarism_score: '8',
      status: 'published',
      doi: '10.30998/jsi-unindra.v1i1.0001',
      pages: '1-12',
      created_at: now,
      updated_at: now
    });
  }
  return { success: true, message: 'Contoh edisi dan artikel perdana berhasil ditambahkan.' };
}

function seedDefaultCmsConfig_(ss) {
  const sheet = ss.getSheetByName(SHEETS.CMS_CONFIG);
  const existing = sheetToObjects_(sheet);
  const existingKeys = {};
  existing.forEach(function (row) {
    existingKeys[row.key] = true;
  });

  const now = new Date().toISOString();
  Object.keys(DEFAULT_CMS_CONFIG).forEach(function (key) {
    if (!existingKeys[key]) {
      appendObjectRow_(sheet, SCHEMA.CMS_Config, {
        key: key,
        value: DEFAULT_CMS_CONFIG[key],
        updated_at: now
      });
    }
  });
}

/**
 * Sinkronisasi data resmi SEMNAS RISTEK (2017-2026) & 9 Reviewer Proposal 2027.
 * Aman dijalankan berulang kali (idempoten): hanya menambah item yang belum ada.
 */
function seedLegacyIssuesAndReviewers() {
  ensureSecuritySecrets_();
  const now = new Date().toISOString();

  // 1. Perbarui ISSN resmi di CMS_Config bila masih placeholder
  const cmsSheet = getSheet_(SHEETS.CMS_CONFIG);
  const issnUpdates = {
    issn_online: '2527-5941 (E-ISSN)',
    issn_print: '2527-5321 (P-ISSN)'
  };
  Object.keys(issnUpdates).forEach(function (key) {
    const found = findRowByField_(cmsSheet, 'key', key);
    if (found && (String(found.obj.value || '').indexOf('2988-') === 0 || !found.obj.value)) {
      updateObjectRow_(cmsSheet, SCHEMA.CMS_Config, found.rowIndex, {
        key: key,
        value: issnUpdates[key],
        updated_at: now
      });
    }
  });

  // 2. Seed Arsip Edisi Prosiding (2017-2027)
  const issueSheet = getSheet_(SHEETS.ISSUES);
  const existingIssues = {};
  sheetToObjects_(issueSheet).forEach(function (i) { existingIssues[i.id] = true; });
  const legacyIssues = [
    { id: 'ISS-2027', volume: '11', number: '1', year: '2027', title: 'Prosiding SEMNAS RISTEK 2027', published_at: '2027-07-24T08:00:00.000Z' },
    { id: 'ISS-2026', volume: '10', number: '1', year: '2026', title: 'Prosiding SEMNAS RISTEK 2026', published_at: '2026-02-27T08:00:00.000Z' },
    { id: 'ISS-2025', volume: '9', number: '1', year: '2025', title: 'Prosiding SEMNAS RISTEK 2025', published_at: '2025-06-24T08:00:00.000Z' },
    { id: 'ISS-2024', volume: '8', number: '1', year: '2024', title: 'Prosiding SEMNAS RISTEK 2024', published_at: '2024-07-01T08:00:00.000Z' },
    { id: 'ISS-2023', volume: '7', number: '1', year: '2023', title: 'Prosiding SEMNAS RISTEK 2023', published_at: '2023-07-01T08:00:00.000Z' },
    { id: 'ISS-2022', volume: '6', number: '1', year: '2022', title: 'Prosiding SEMNAS RISTEK 2022', published_at: '2022-07-01T08:00:00.000Z' },
    { id: 'ISS-2021', volume: '5', number: '1', year: '2021', title: 'Prosiding SEMNAS RISTEK 2021', published_at: '2021-07-01T08:00:00.000Z' },
    { id: 'ISS-2020', volume: '4', number: '1', year: '2020', title: 'Prosiding SEMNAS RISTEK 2020', published_at: '2020-01-27T08:00:00.000Z' },
    { id: 'ISS-2019', volume: '3', number: '1', year: '2019', title: 'Prosiding SEMNAS RISTEK 2019', published_at: '2019-01-24T08:00:00.000Z' },
    { id: 'ISS-2018', volume: '2', number: '1', year: '2018', title: 'Prosiding SEMNAS RISTEK 2018', published_at: '2018-03-02T08:00:00.000Z' },
    { id: 'ISS-2017', volume: '1', number: '1', year: '2017', title: 'Prosiding SEMNAS RISTEK 2017', published_at: '2017-03-03T08:00:00.000Z' }
  ];
  let addedIssues = 0;
  legacyIssues.forEach(function (iss) {
    if (!existingIssues[iss.id]) {
      appendObjectRow_(issueSheet, SCHEMA.Issues, {
        id: iss.id, volume: iss.volume, number: iss.number, year: iss.year,
        title: iss.title, cover_url: '', status: 'published', published_at: iss.published_at
      });
      addedIssues++;
    }
  });

  // 3. Seed 9 Reviewer Resmi (Lampiran 6 Proposal SEMNAS RISTEK 2027)
  const userSheet = getSheet_(SHEETS.USERS);
  const existingUsers = {};
  sheetToObjects_(userSheet).forEach(function (u) {
    existingUsers[String(u.username || '').toLowerCase()] = true;
  });
  const defaultPwd = hashPassword_(deriveTransportPasswordServer_('UnindraSI2026!'));
  const reviewers = [
    { id: 'USR-REV-001', username: 'rev.harisoetanto', full_name: 'Prof. Ir. Dr. Hari Soetanto, M.Kom.', affiliation: 'Universitas Budi Luhur', email: 'hari.soetanto@reviewer.semnasristek.id' },
    { id: 'USR-REV-002', username: 'rev.rusdah', full_name: 'Dr. Rusdah, M.Kom', affiliation: 'Universitas Budi Luhur', email: 'rusdah@reviewer.semnasristek.id' },
    { id: 'USR-REV-003', username: 'rev.achmadsolichin', full_name: 'Dr. Ir. Achmad Solichin, M.T.I', affiliation: 'Universitas Budi Luhur', email: 'achmad.solichin@reviewer.semnasristek.id' },
    { id: 'USR-REV-004', username: 'rev.totoharyanto', full_name: 'Dr. Toto Haryanto, M.Si', affiliation: 'IPB University', email: 'toto.haryanto@reviewer.semnasristek.id' },
    { id: 'USR-REV-005', username: 'rev.amrilmutoi', full_name: 'Dr. Amril Mutoi Siregar, M.Kom', affiliation: 'Institut Teknologi Sains Bandung', email: 'amril.mutoi@reviewer.semnasristek.id' },
    { id: 'USR-REV-006', username: 'rev.enengtita', full_name: 'Dr. Eneng Tita Tosida, M.Si., M.Kom', affiliation: 'Universitas Pakuan', email: 'eneng.tita@reviewer.semnasristek.id' },
    { id: 'USR-REV-007', username: 'rev.endangsuhendar', full_name: 'Dr. Endang Suhendar, M.T', affiliation: 'Universitas Indraprasta PGRI', email: 'endang.suhendar@unindra.ac.id' },
    { id: 'USR-REV-008', username: 'rev.intanmutia', full_name: 'Dr. Intan Mutia, S.T., M.M.S.I', affiliation: 'Universitas Indraprasta PGRI', email: 'as.syifaraa@gmail.com' },
    { id: 'USR-REV-009', username: 'rev.yulianingsih', full_name: 'Dr. Yulianingsih, M.Kom', affiliation: 'Universitas Indraprasta PGRI', email: 'yulianingsih@unindra.ac.id' }
  ];
  let addedRev = 0;
  reviewers.forEach(function (r) {
    if (!existingUsers[r.username]) {
      appendObjectRow_(userSheet, SCHEMA.Users, {
        id: r.id, username: r.username, password_hash: defaultPwd,
        full_name: r.full_name, email: r.email, affiliation: r.affiliation,
        role: 'reviewer', nidn_or_orcid: '', status: 'active', created_at: now
      });
      addedRev++;
    }
  });

  // 3b. Perbarui nama lengkap & NIDN Dewan Redaksi (Kaprodi & Sekprodi)
  [
    { id: 'USR-KAPRODI-001', full_name: "Dr. Za'imatun Niswati, S.Pt., M.Pd., M.Kom.", nidn_or_orcid: '0317047203' },
    { id: 'USR-SEKPRODI-002', full_name: 'Dr. Dwi Marlina, M.Kom.', nidn_or_orcid: '0305107703' }
  ].forEach(function (upd) {
    const foundUser = findRowByField_(userSheet, 'id', upd.id);
    if (foundUser) {
      updateObjectRow_(userSheet, SCHEMA.Users, foundUser.rowIndex, Object.assign({}, foundUser.obj, {
        full_name: upd.full_name,
        nidn_or_orcid: upd.nidn_or_orcid
      }));
    }
  });

  appendLog_('SYSTEM', 'SEED_LEGACY', 'Sinkronisasi arsip edisi (' + addedIssues + ') & reviewer (' + addedRev + ').');
  Logger.log('seedLegacyIssuesAndReviewers() selesai. Edisi ditambahkan: ' + addedIssues + ', Reviewer ditambahkan: ' + addedRev);
  return { success: true, addedIssues: addedIssues, addedReviewers: addedRev };
}

// ============================================================================
// 2. HTTP ENTRY POINTS (doGet & doPost) - CORS SAFE
// ============================================================================

function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || 'health';

    switch (action) {
      case 'health':
        return jsonResponse_({
          success: true,
          service: 'SemnasRistekSI - OJS Prodi SI UNINDRA API',
          version: '1.0.0',
          timestamp: new Date().toISOString()
        });

      case 'getPublicData':
        return jsonResponse_(handleGetPublicData_());

      case 'getConfig':
        return jsonResponse_({ success: true, data: getCmsConfigMap_() });

      case 'getPublishedArticles':
        return jsonResponse_(handleGetPublishedArticles_(params));

      case 'getArticle':
        return jsonResponse_(handleGetSingleArticle_(params.id));

      case 'getEditorialTeam':
        return jsonResponse_(handleGetEditorialTeam_());

      case 'getDashboardData':
        return jsonResponse_(handleGetDashboardData_(params.token));

      default:
        return jsonResponse_({ success: false, error: 'Action GET tidak dikenal: ' + action });
    }
  } catch (err) {
    return jsonResponse_({ success: false, error: err.message || String(err) });
  }
}

/**
 * Frontend mengirim POST dengan Content-Type: text/plain agar bebas CORS preflight.
 * Body tetap berupa JSON string: { action, token, payload }
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ success: false, error: 'Body request kosong.' });
    }

    const req = JSON.parse(e.postData.contents);
    const action = req.action;
    const token = req.token || '';
    const payload = req.payload || {};

    switch (action) {
      // --- PUBLIC / AUTH ---
      case 'login':
        return jsonResponse_(handleLogin_(payload));

      case 'register':
        return jsonResponse_(handleRegister_(payload));

      case 'registerParticipant':
        return jsonResponse_(handleRegisterParticipant_(payload));

      case 'verifySession':
        return jsonResponse_(handleVerifySession_(token));

      case 'getPublicData':
        return jsonResponse_(handleGetPublicData_());

      // --- DASHBOARD DATA & ACTIVITY MONITORING ---
      case 'getDashboardData':
        return jsonResponse_(handleGetDashboardData_(token));

      case 'heartbeat':
        return jsonResponse_(handleHeartbeat_(token, payload));

      case 'logout':
        return jsonResponse_(handleLogout_(token));

      case 'logClientActivity':
        return jsonResponse_(handleLogClientActivity_(token, payload));

      case 'getActivityLogs':
        return jsonResponse_(handleGetActivityLogs_(token));

      // --- FILE UPLOAD ---
      case 'uploadFile':
        return jsonResponse_(handleUploadFile_(token, payload));

      // --- SUBMISSIONS (AUTHOR & EDITORIAL) ---
      case 'createSubmission':
        return jsonResponse_(handleCreateSubmission_(token, payload));

      case 'updateSubmission':
        return jsonResponse_(handleUpdateSubmission_(token, payload));

      case 'submitRevision':
        return jsonResponse_(handleSubmitRevision_(token, payload));

      case 'deleteSubmission':
        return jsonResponse_(handleDeleteSubmission_(token, payload));

      // --- PAYMENTS (AUTHOR & EDITORIAL) ---
      case 'uploadPaymentProof':
        return jsonResponse_(handleUploadPaymentProof_(token, payload));

      case 'updateSubmissionPayment':
        return jsonResponse_(handleUpdateSubmissionPayment_(token, payload));

      case 'updateParticipantPayment':
        return jsonResponse_(handleUpdateParticipantPayment_(token, payload));

      // --- REVIEWS (EDITORIAL & REVIEWER) ---
      case 'assignEditor':
        return jsonResponse_(handleAssignEditor_(token, payload));

      case 'removeEditor':
        return jsonResponse_(handleRemoveEditor_(token, payload));

      case 'assignReviewer':
        return jsonResponse_(handleAssignReviewer_(token, payload));

      case 'removeReviewer':
        return jsonResponse_(handleRemoveReviewer_(token, payload));

      case 'submitReview':
        return jsonResponse_(handleSubmitReview_(token, payload));

      case 'postDiscussion':
        return jsonResponse_(handlePostDiscussion_(token, payload));

      // --- ISSUES (EDITORIAL) ---
      case 'createIssue':
        return jsonResponse_(handleCreateIssue_(token, payload));

      case 'updateIssue':
        return jsonResponse_(handleUpdateIssue_(token, payload));

      // --- USERS MANAGEMENT (KAPRODI / SEKPRODI / SUPERADMIN) ---
      case 'createUser':
        return jsonResponse_(handleCreateUser_(token, payload));

      case 'updateUser':
        return jsonResponse_(handleUpdateUser_(token, payload));

      case 'updateProfile':
        return jsonResponse_(handleUpdateProfile_(token, payload));

      // --- CMS WHITE-LABEL SETTINGS ---
      case 'updateCmsConfig':
        return jsonResponse_(handleUpdateCmsConfig_(token, payload));

      default:
        return jsonResponse_({ success: false, error: 'Action POST tidak dikenal: ' + action });
    }
  } catch (err) {
    return jsonResponse_({ success: false, error: err.message || String(err) });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================================
// 3. AUTHENTICATION & RBAC
// ============================================================================

function ensureSecuritySecrets_() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('OJS_TOKEN_SECRET')) {
    props.setProperty('OJS_TOKEN_SECRET', Utilities.getUuid() + '-' + new Date().getTime());
  }
  if (!props.getProperty('OJS_PASSWORD_SALT')) {
    props.setProperty('OJS_PASSWORD_SALT', 'UNINDRA_SI_OJS_2026_' + Utilities.getUuid().slice(0, 8));
  }
}

function timingSafeEqual_(a, b) {
  const sA = String(a || '');
  const sB = String(b || '');
  const maxLen = Math.max(sA.length, sB.length);
  let diff = sA.length ^ sB.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (sA.charCodeAt(i) || 0) ^ (sB.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function sha256Hex_(text) {
  const rawBytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(text),
    Utilities.Charset.UTF_8
  );
  return bytesToHex_(rawBytes);
}

function deriveTransportPasswordServer_(plainPassword) {
  return sha256Hex_(AUTH_DOMAIN_PEPPER + '::' + String(plainPassword));
}

/**
 * Password hashing v2: per-user random salt + global secret pepper + iterated SHA-256 key stretching
 * Format: v2$<rounds>$<salt>$<hashHex>
 */
function hashPassword_(transportDerivedPassword, customSalt, customRounds) {
  ensureSecuritySecrets_();
  const serverPepper = PropertiesService.getScriptProperties().getProperty('OJS_PASSWORD_SALT');
  const salt = customSalt || Utilities.getUuid().replace(/-/g, '');
  const rounds = customRounds || PASSWORD_STRETCH_ROUNDS;

  let digest = sha256Hex_(serverPepper + '::' + salt + '::' + String(transportDerivedPassword));
  for (let i = 1; i < rounds; i++) {
    digest = sha256Hex_(digest + ':' + salt);
  }
  return 'v2$' + rounds + '$' + salt + '$' + digest;
}

function verifyPassword_(candidatePassword, storedHash, authFormat) {
  const stored = String(storedHash || '');
  const candidate = authFormat === 'sha256_v2'
    ? String(candidatePassword)
    : deriveTransportPasswordServer_(candidatePassword);

  // Format v2 (iterated salted SHA-256)
  if (stored.indexOf('v2$') === 0) {
    const parts = stored.split('$');
    if (parts.length !== 4) return false;
    const rounds = parseInt(parts[1], 10);
    const salt = parts[2];
    if (!rounds || !salt) return false;
    const computed = hashPassword_(candidate, salt, rounds);
    return timingSafeEqual_(computed, stored);
  }

  // Fallback kompatibilitas v1 legacy
  ensureSecuritySecrets_();
  const legacySalt = PropertiesService.getScriptProperties().getProperty('OJS_PASSWORD_SALT');
  const legacyHash = sha256Hex_(legacySalt + '::' + String(candidatePassword));
  return timingSafeEqual_(legacyHash, stored);
}

function checkLoginRateLimit_(identifier) {
  // Dinonaktifkan agar tidak memblokir percobaan login pengguna
}

function recordLoginFailure_(identifier) {
  // Dinonaktifkan agar tidak memblokir percobaan login pengguna
}

function clearLoginFailures_(identifier) {
  const cache = CacheService.getScriptCache();
  const key = 'login_fail_' + sha256Hex_(identifier).slice(0, 24);
  cache.remove(key);
}

function createToken_(user) {
  ensureSecuritySecrets_();
  const secret = PropertiesService.getScriptProperties().getProperty('OJS_TOKEN_SECRET');
  const payloadObj = {
    id: user.id,
    username: user.username,
    role: user.role,
    nonce: Utilities.getUuid().slice(0, 8),
    exp: new Date().getTime() + TOKEN_TTL_MS
  };
  const payloadB64 = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  const sigBytes = Utilities.computeHmacSha256Signature(payloadB64, secret);
  const sigB64 = Utilities.base64EncodeWebSafe(sigBytes);
  return payloadB64 + '.' + sigB64;
}

function verifyToken_(token) {
  if (!token || String(token).indexOf('.') === -1) {
    throw new Error('Sesi tidak valid. Silakan login kembali.');
  }
  ensureSecuritySecrets_();
  const secret = PropertiesService.getScriptProperties().getProperty('OJS_TOKEN_SECRET');
  const parts = String(token).split('.');
  if (parts.length !== 2) {
    throw new Error('Format token tidak valid.');
  }
  const payloadB64 = parts[0];
  const sigB64 = parts[1];
  const expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(payloadB64, secret)
  );
  if (!timingSafeEqual_(sigB64, expectedSig)) {
    throw new Error('Signature token tidak valid.');
  }

  const decoded = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(payloadB64)).getDataAsString());
  if (!decoded.exp || new Date().getTime() > decoded.exp) {
    throw new Error('Sesi Anda telah berakhir. Silakan login kembali.');
  }

  const user = findUserById_(decoded.id);
  if (!user || user.status !== 'active') {
    throw new Error('Akun tidak ditemukan atau sedang dinonaktifkan.');
  }
  return user;
}

function requireRoles_(user, allowedRoles) {
  if (allowedRoles.indexOf(user.role) === -1) {
    throw new Error('Akses ditolak. Peran Anda (' + user.role + ') tidak memiliki izin untuk aksi ini.');
  }
}

function sanitizeUser_(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    full_name: user.full_name,
    email: user.email,
    affiliation: user.affiliation,
    role: user.role,
    nidn_or_orcid: user.nidn_or_orcid,
    status: user.status,
    created_at: user.created_at
  };
}

function handleLogin_(payload) {
  const identifier = String(payload.username || '').trim().toLowerCase();
  const password = String(payload.password || '');
  const authFormat = String(payload.auth_format || '');
  if (!identifier || !password) {
    return { success: false, error: 'Username/Email dan password wajib diisi.' };
  }

  checkLoginRateLimit_(identifier);

  const users = sheetToObjects_(getSheet_(SHEETS.USERS));
  const user = users.find(function (u) {
    return (
      String(u.username || '').toLowerCase() === identifier ||
      String(u.email || '').toLowerCase() === identifier
    );
  });

  if (!user) {
    recordLoginFailure_(identifier);
    return { success: false, error: 'Username atau password salah.' };
  }
  if (user.status !== 'active') {
    return { success: false, error: 'Akun Anda sedang dinonaktifkan. Hubungi Pengelola Jurnal.' };
  }

  if (!verifyPassword_(password, user.password_hash, authFormat)) {
    recordLoginFailure_(identifier);
    return { success: false, error: 'Username atau password salah.' };
  }

  clearLoginFailures_(identifier);
  const token = createToken_(user);
  recordUserPresence_(user, 'Baru saja masuk (Dashboard)');
  appendLog_(user.id, 'LOGIN', 'User ' + user.full_name + ' (' + user.username + ') berhasil login.');

  return {
    success: true,
    token: token,
    user: sanitizeUser_(user)
  };
}

function handleLogout_(token) {
  try {
    const user = verifyToken_(token);
    removeUserPresence_(user.id);
    appendLog_(user.id, 'LOGOUT', 'User ' + user.full_name + ' (' + user.username + ') keluar dari sistem.');
  } catch (e) {
    // Abaikan jika token sudah kadaluarsa saat logout
  }
  return { success: true, message: 'Logout berhasil.' };
}

function handleHeartbeat_(token, payload) {
  const user = verifyToken_(token);
  const activityLabel = String(payload.activity || 'Mengakses Dashboard').slice(0, 120);
  recordUserPresence_(user, activityLabel);
  const isAdmin = ADMIN_ROLES.indexOf(user.role) !== -1;
  return {
    success: true,
    data: {
      activeUsers: isAdmin ? getActiveUsersList_() : []
    }
  };
}

function handleLogClientActivity_(token, payload) {
  const user = verifyToken_(token);
  const allowedActions = ['DOWNLOAD_LOA', 'DOWNLOAD_CERT', 'EXPORT_LOGS', 'VIEW_ARTICLE_ADMIN'];
  const act = String(payload.action || '').toUpperCase();
  if (allowedActions.indexOf(act) === -1) {
    return { success: false, error: 'Tipe log tidak diizinkan.' };
  }
  const details = String(payload.details || '').slice(0, 260);
  appendLog_(user.id, act, details);
  return { success: true };
}

function handleGetActivityLogs_(token) {
  const user = verifyToken_(token);
  requireRoles_(user, ADMIN_ROLES);
  const allUsers = sheetToObjects_(getSheet_(SHEETS.USERS)).map(sanitizeUser_);
  const userMap = {};
  allUsers.forEach(function (u) { userMap[u.id] = u; });
  const allLogs = sheetToObjects_(getSheet_(SHEETS.LOGS));
  return {
    success: true,
    data: {
      logs: enrichLogs_(allLogs, userMap).slice(0, 200),
      activeUsers: getActiveUsersList_()
    }
  };
}

function recordUserPresence_(user, activityLabel) {
  try {
    const cache = CacheService.getScriptCache();
    const raw = cache.get('OJS_ACTIVE_PRESENCE_MAP');
    const map = raw ? JSON.parse(raw) : {};
    const nowMs = new Date().getTime();

    // Bersihkan user yang tidak aktif > 30 menit
    Object.keys(map).forEach(function (uid) {
      if (!map[uid] || nowMs - map[uid].last_seen_ms > 30 * 60 * 1000) {
        delete map[uid];
      }
    });

    map[user.id] = {
      user_id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      activity: activityLabel || 'Aktif di Dashboard',
      last_seen: new Date(nowMs).toISOString(),
      last_seen_ms: nowMs
    };
    cache.put('OJS_ACTIVE_PRESENCE_MAP', JSON.stringify(map), 1800);
  } catch (e) {
    // Non-blocking
  }
}

function removeUserPresence_(userId) {
  try {
    const cache = CacheService.getScriptCache();
    const raw = cache.get('OJS_ACTIVE_PRESENCE_MAP');
    if (!raw) return;
    const map = JSON.parse(raw);
    delete map[userId];
    cache.put('OJS_ACTIVE_PRESENCE_MAP', JSON.stringify(map), 1800);
  } catch (e) {
    // Non-blocking
  }
}

function getActiveUsersList_() {
  try {
    const cache = CacheService.getScriptCache();
    const raw = cache.get('OJS_ACTIVE_PRESENCE_MAP');
    if (!raw) return [];
    const map = JSON.parse(raw);
    const nowMs = new Date().getTime();
    return Object.keys(map)
      .map(function (uid) { return map[uid]; })
      .filter(function (item) { return item && (nowMs - item.last_seen_ms <= 30 * 60 * 1000); })
      .map(function (item) {
        const diffMs = nowMs - item.last_seen_ms;
        return Object.assign({}, item, {
          presence_status: diffMs <= 5 * 60 * 1000 ? 'online' : 'idle'
        });
      })
      .sort(function (a, b) { return b.last_seen_ms - a.last_seen_ms; });
  } catch (e) {
    return [];
  }
}

function enrichLogs_(allLogs, userMap) {
  return allLogs
    .slice(-200)
    .reverse()
    .map(function (l) {
      const u = userMap[l.user_id] || null;
      return Object.assign({}, l, {
        user_name: u ? u.full_name : (l.user_id === 'SYSTEM' ? 'Sistem Otomatis' : (l.user_id === 'SECURITY' ? 'Sistem Keamanan' : l.user_id)),
        username: u ? u.username : String(l.user_id || '').toLowerCase(),
        user_role: u ? u.role : (l.user_id === 'SECURITY' ? 'security' : 'system')
      });
    });
}

function handleRegister_(payload) {
  const username = String(payload.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const password = String(payload.password || '');
  const authFormat = String(payload.auth_format || '');
  const fullName = String(payload.full_name || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const affiliation = String(payload.affiliation || '').trim();
  const nidnOrOrcid = String(payload.nidn_or_orcid || '').trim();
  // Registrasi mandiri hanya mengizinkan role author atau reviewer (Dosen UNINDRA bisa mengajukan sebagai author/reviewer)
  const requestedRole = String(payload.role || 'author').toLowerCase();
  const safeRole = (requestedRole === 'reviewer') ? 'reviewer' : 'author';

  if (!username || username.length < 4) {
    return { success: false, error: 'Username minimal 4 karakter (huruf, angka, titik, underscore).' };
  }
  if (!password || (authFormat !== 'sha256_v2' && password.length < 8)) {
    return { success: false, error: 'Password minimal 8 karakter.' };
  }
  if (!fullName || !email) {
    return { success: false, error: 'Nama lengkap dan email wajib diisi.' };
  }

  const sheet = getSheet_(SHEETS.USERS);
  const users = sheetToObjects_(sheet);
  const exists = users.some(function (u) {
    return (
      String(u.username || '').toLowerCase() === username ||
      String(u.email || '').toLowerCase() === email
    );
  });
  if (exists) {
    return { success: false, error: 'Username atau email sudah terdaftar.' };
  }

  const derived = authFormat === 'sha256_v2' ? password : deriveTransportPasswordServer_(password);
  const newUser = {
    id: generateId_('USR'),
    username: username,
    password_hash: hashPassword_(derived),
    full_name: fullName,
    email: email,
    affiliation: affiliation || 'Universitas Indraprasta PGRI (UNINDRA)',
    role: safeRole,
    nidn_or_orcid: nidnOrOrcid,
    status: 'active',
    created_at: new Date().toISOString()
  };

  appendObjectRow_(sheet, SCHEMA.Users, newUser);
  appendLog_(newUser.id, 'REGISTER', 'Registrasi mandiri akun baru (' + safeRole + '): ' + username);

  sendHtmlEmailSafe_(
    email,
    'Selamat Datang di OJS SEMNAS RISTEK 2027',
    '<p>Halo <strong>' + escapeHtmlServer_(fullName) + '</strong>,</p>' +
    '<p>Akun Anda pada sistem OJS <strong>SEMNAS RISTEK 2027 Prodi Sistem Informasi UNINDRA</strong> berhasil dibuat.</p>' +
    '<ul><li>Username: <strong>' + escapeHtmlServer_(username) + '</strong></li><li>Peran: <strong>' + escapeHtmlServer_(safeRole.toUpperCase()) + '</strong></li></ul>' +
    '<p><a href="' + APP_PUBLIC_URL + '/dashboard.html">Buka Dashboard OJS</a></p>'
  );
  sendTelegramSafe_(
    '👤 <b>AKUN BARU TERDAFTAR</b>\nNama: ' + escapeTelegram_(fullName) + '\nUsername: <code>' + escapeTelegram_(username) + '</code>\nPeran: <b>' + escapeTelegram_(safeRole.toUpperCase()) + '</b>'
  );

  const token = createToken_(newUser);
  return {
    success: true,
    token: token,
    user: sanitizeUser_(newUser),
    message: 'Registrasi berhasil! Selamat datang di OJS.'
  };
}

function handleVerifySession_(token) {
  const user = verifyToken_(token);
  return { success: true, user: sanitizeUser_(user) };
}

// ============================================================================
// 4. PUBLIC PORTAL ENDPOINTS
// ============================================================================

function computeParticipantQuota_(participants) {
  const list = participants || [];
  let freeUsed = 0;
  list.forEach(function (p) {
    const isFree = (
      p.is_free_quota === true ||
      String(p.is_free_quota).toLowerCase() === 'true' ||
      p.payment_status === 'lunas_free' ||
      p.status === 'registered_free'
    );
    if (isFree) freeUsed += 1;
  });
  return {
    free_limit: FREE_PARTICIPANT_QUOTA,
    free_used: freeUsed,
    free_remaining: Math.max(0, FREE_PARTICIPANT_QUOTA - freeUsed),
    total_participants: list.length
  };
}

function handleRegisterParticipant_(payload) {
  const fullName = String(payload.full_name || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const whatsapp = String(payload.whatsapp || '').trim();
  const affiliation = String(payload.affiliation || '').trim();
  const category = String(payload.category || 'mahasiswa').trim();

  if (!fullName || !email || !whatsapp) {
    throw new Error('Nama lengkap, email, dan nomor WhatsApp wajib diisi.');
  }

  let proofUrl = '';
  if (payload.base64_data && payload.file_name) {
    const folder = getOrCreateDriveStorageFolder_('payment_proofs');
    const bytes = Utilities.base64Decode(payload.base64_data);
    const blob = Utilities.newBlob(bytes, payload.mime_type || 'application/octet-stream', 'PRT_' + Date.now() + '_' + payload.file_name);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    proofUrl = 'https://drive.google.com/file/d/' + file.getId() + '/view?usp=sharing';
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  let participant;
  let quotaAfter;
  try {
    const sheet = getSheet_(SHEETS.PARTICIPANTS);
    const existing = sheetToObjects_(sheet);
    const quotaBefore = computeParticipantQuota_(existing);
    const qualifiesFree = (category === 'mahasiswa' && quotaBefore.free_used < FREE_PARTICIPANT_QUOTA);
    const quotaSlot = qualifiesFree ? (quotaBefore.free_used + 1) : '';
    const paymentStatus = qualifiesFree
      ? 'lunas_free'
      : (proofUrl ? 'menunggu_verifikasi' : 'belum_bayar');

    participant = {
      id: generateId_('PRT'),
      full_name: fullName,
      email: email,
      whatsapp: whatsapp,
      affiliation: affiliation,
      category: category,
      payment_proof_url: proofUrl,
      status: qualifiesFree ? 'registered_free' : (proofUrl ? 'pending_verification' : 'pending_payment'),
      created_at: new Date().toISOString(),
      is_free_quota: qualifiesFree,
      quota_slot: quotaSlot,
      payment_status: paymentStatus
    };

    appendObjectRow_(sheet, SCHEMA.Participants, participant);
    quotaAfter = computeParticipantQuota_(existing.concat([participant]));
  } finally {
    lock.releaseLock();
  }

  const freeLabel = participant.is_free_quota
    ? ('Masuk Free 50 (Slot #' + participant.quota_slot + '/' + FREE_PARTICIPANT_QUOTA + ')')
    : 'Non-Free (Rp 50.000)';
  appendLog_('SYSTEM', 'REGISTER_PARTICIPANT', 'Peserta Non-Pemakalah baru: ' + fullName + ' (' + category + ' - ' + freeLabel + ').');

  sendHtmlEmailSafe_(
    email,
    'Konfirmasi Pendaftaran Peserta (' + participant.id + ')',
    '<p>Halo <strong>' + escapeHtmlServer_(fullName) + '</strong>,</p>' +
    '<p>Pendaftaran Anda sebagai <strong>Peserta Non-Pemakalah SEMNAS RISTEK 2027</strong> telah tercatat.</p>' +
    '<ul><li>Kode Registrasi: <strong>' + escapeHtmlServer_(participant.id) + '</strong></li>' +
    '<li>Kategori: <strong>' + escapeHtmlServer_(category.toUpperCase()) + '</strong></li>' +
    '<li>Status Kuota &amp; Pembayaran: <strong>' + escapeHtmlServer_(freeLabel) + '</strong></li></ul>' +
    (participant.is_free_quota ? '<p>Selamat! Anda termasuk dalam kuota <strong>50 Mahasiswa Pertama GRATIS</strong>.</p>' : '<p>Silakan transfer Rp 50.000 ke <strong>Bank Mandiri 1290004012353</strong> a.n. <strong>Dwi Marlina</strong> &amp; konfirmasi WA <strong>081381674008</strong>.</p>')
  );
  sendHtmlEmailSafe_(
    getManagerNotificationEmails_(),
    'Peserta Non-Pemakalah Baru: ' + fullName,
    '<p>Peserta Non-Pemakalah baru mendaftar:</p>' +
    '<ul><li>Kode: <strong>' + escapeHtmlServer_(participant.id) + '</strong></li><li>Nama: <strong>' + escapeHtmlServer_(fullName) + '</strong></li><li>Status: <strong>' + escapeHtmlServer_(freeLabel) + '</strong></li>' +
    (proofUrl ? '<li>Bukti Transfer: <a href="' + proofUrl + '">Lihat di Drive</a></li>' : '') + '</ul>' +
    '<p><a href="' + APP_PUBLIC_URL + '/dashboard.html#admin-payments">Cek di Dashboard Pembayaran</a></p>'
  );
  sendTelegramSafe_(
    '🎟️ <b>PESERTA NON-PEMAKALAH BARU</b>\nKode: <code>' + escapeTelegram_(participant.id) + '</code>\nNama: ' + escapeTelegram_(fullName) + '\nStatus: <b>' + escapeTelegram_(freeLabel) + '</b>'
  );

  const msg = participant.is_free_quota
    ? ('Pendaftaran berhasil! Anda masuk kuota GRATIS 50 Mahasiswa pertama (Slot #' + participant.quota_slot + '/' + FREE_PARTICIPANT_QUOTA + '). Kode: ' + participant.id)
    : ('Pendaftaran berhasil! Kuota Free 50 tidak berlaku untuk pendaftaran ini (' + (category === 'mahasiswa' ? 'kuota 50 sudah penuh' : 'kategori Umum') + '). Biaya Rp 50.000. Kode: ' + participant.id);

  return {
    success: true,
    message: msg,
    participant: participant,
    quota: quotaAfter
  };
}

function handleGetPublicData_() {
  const config = getCmsConfigMap_();
  const users = sheetToObjects_(getSheet_(SHEETS.USERS));
  const userMap = {};
  users.forEach(function (u) {
    userMap[u.id] = sanitizeUser_(u);
  });

  const issues = sheetToObjects_(getSheet_(SHEETS.ISSUES))
    .filter(function (i) { return i.status === 'published'; })
    .sort(function (a, b) {
      return String(b.published_at || '').localeCompare(String(a.published_at || ''));
    });

  const publishedArticles = sheetToObjects_(getSheet_(SHEETS.SUBMISSIONS))
    .filter(function (s) { return s.status === 'published'; })
    .map(function (s) {
      const author = userMap[s.author_id] || {};
      const legacyParts = (!author.full_name && String(s.author_id || '').indexOf('LEGACY::') === 0)
        ? String(s.author_id).split('::')
        : null;
      const resolvedAuthorName = author.full_name || (legacyParts && legacyParts[1]) || 'Penulis Terdaftar';
      const resolvedAffiliation = author.affiliation || (legacyParts && legacyParts[2]) || '';
      const issue = issues.find(function (i) { return i.id === s.issue_id; }) || null;
      return {
        id: s.id,
        issue_id: s.issue_id,
        issue_label: issue ? ('Vol. ' + issue.volume + ' No. ' + issue.number + ' (' + issue.year + ')') : '',
        volume: issue ? issue.volume : '',
        number: issue ? issue.number : '',
        year: issue ? issue.year : '',
        author_id: s.author_id,
        author_name: resolvedAuthorName,
        author_affiliation: resolvedAffiliation,
        author_orcid: author.nidn_or_orcid || '',
        title: s.title,
        abstract: s.abstract,
        keywords: s.keywords,
        file_published_pdf_url: s.file_published_pdf_url || s.file_manuscript_url,
        doi: s.doi,
        pages: s.pages,
        published_at: (issue && issue.published_at) ? issue.published_at : s.updated_at,
        created_at: s.created_at
      };
    })
    .sort(function (a, b) {
      return String(b.published_at || '').localeCompare(String(a.published_at || ''));
    });

  const editorialTeam = users
    .filter(function (u) {
      return u.status === 'active' && ['kaprodi', 'sekprodi', 'editor'].indexOf(u.role) !== -1;
    })
    .map(sanitizeUser_);

  const participants = sheetToObjects_(getSheet_(SHEETS.PARTICIPANTS));
  const participantQuota = computeParticipantQuota_(participants);

  return {
    success: true,
    data: {
      config: sanitizePublicConfig_(config),
      issues: issues,
      articles: publishedArticles,
      editorialTeam: editorialTeam,
      participantQuota: participantQuota
    }
  };
}

function handleGetPublishedArticles_(params) {
  const pub = handleGetPublicData_().data;
  let articles = pub.articles;
  if (params.issue_id) {
    articles = articles.filter(function (a) { return a.issue_id === params.issue_id; });
  }
  if (params.q) {
    const q = String(params.q).toLowerCase();
    articles = articles.filter(function (a) {
      return (
        String(a.title || '').toLowerCase().indexOf(q) !== -1 ||
        String(a.author_name || '').toLowerCase().indexOf(q) !== -1 ||
        String(a.keywords || '').toLowerCase().indexOf(q) !== -1 ||
        String(a.abstract || '').toLowerCase().indexOf(q) !== -1
      );
    });
  }
  return { success: true, data: articles };
}

function handleGetSingleArticle_(id) {
  const pub = handleGetPublicData_().data;
  const article = pub.articles.find(function (a) { return a.id === id; });
  if (!article) {
    return { success: false, error: 'Artikel tidak ditemukan.' };
  }
  return { success: true, data: article };
}

function handleGetEditorialTeam_() {
  const pub = handleGetPublicData_().data;
  return { success: true, data: pub.editorialTeam };
}

// ============================================================================
// 5. DASHBOARD DATA (ROLE-FILTERED & DOUBLE-BLIND SAFE)
// ============================================================================

function handleGetDashboardData_(token) {
  const currentUser = verifyToken_(token);
  const config = getCmsConfigMap_();
  const allUsers = sheetToObjects_(getSheet_(SHEETS.USERS)).map(sanitizeUser_);
  const userMap = {};
  allUsers.forEach(function (u) { userMap[u.id] = u; });

  const allIssues = sheetToObjects_(getSheet_(SHEETS.ISSUES));
  const allSubmissions = sheetToObjects_(getSheet_(SHEETS.SUBMISSIONS));
  const allReviews = sheetToObjects_(getSheet_(SHEETS.REVIEWS));
  const allLogs = sheetToObjects_(getSheet_(SHEETS.LOGS));
  const allDiscussions = sheetToObjects_(getSheet_(SHEETS.DISCUSSIONS));

  const isEditorial = EDITORIAL_ROLES.indexOf(currentUser.role) !== -1;
  const isCoordinator = COORDINATOR_ROLES.indexOf(currentUser.role) !== -1;
  const isAdmin = ADMIN_ROLES.indexOf(currentUser.role) !== -1;
  const isAssessor = currentUser.role === 'assessor' || currentUser.role === 'auditor';

  // Enrich submissions
  let submissions = [];
  if (isEditorial || isAssessor) {
    submissions = allSubmissions.map(function (s) {
      const author = userMap[s.author_id] || {};
      const editorIds = String(s.assigned_editor_id || '')
        .split(',')
        .map(function (id) { return id.trim(); })
        .filter(Boolean);
      const assignedEditors = editorIds.map(function (eid) {
        const u = userMap[eid] || {};
        return { id: eid, full_name: u.full_name || eid };
      });
      const subReviews = allReviews
        .filter(function (r) { return r.submission_id === s.id; })
        .map(function (r) {
          const revUser = userMap[r.reviewer_id] || {};
          return Object.assign({}, r, { reviewer_name: revUser.full_name || 'Reviewer' });
        });
      const subDiscussions = allDiscussions
        .filter(function (d) { return d.submission_id === s.id; })
        .sort(function (a, b) { return String(a.created_at || '').localeCompare(String(b.created_at || '')); });
      return Object.assign({}, s, {
        author_name: author.full_name || 'Penulis',
        author_email: author.email || '',
        author_affiliation: author.affiliation || '',
        assigned_editors: assignedEditors,
        assigned_editor_name: assignedEditors.map(function (e) { return e.full_name; }).join(', '),
        reviews: subReviews,
        discussions: subDiscussions
      });
    });
  } else if (currentUser.role === 'author') {
    submissions = allSubmissions
      .filter(function (s) { return s.author_id === currentUser.id; })
      .map(function (s) {
        // Author hanya melihat comments_to_author (bukan identitas reviewer & bukan comments_to_editor)
        const subReviews = allReviews
          .filter(function (r) { return r.submission_id === s.id && r.status === 'completed'; })
          .map(function (r, idx) {
            return {
              id: r.id,
              reviewer_alias: 'Reviewer #' + (idx + 1),
              recommendation: r.recommendation,
              comments_to_author: r.comments_to_author,
              review_file_url: r.review_file_url,
              reviewed_at: r.reviewed_at
            };
          });
        // Double-Blind: sembunyikan nama asli reviewer pada diskusi/riwayat
        const subDiscussions = allDiscussions
          .filter(function (d) { return d.submission_id === s.id; })
          .map(function (d) {
            const safeLabel = d.sender_role === 'reviewer' ? 'Mitra Bestari (Double-Blind)' : d.sender_label;
            return Object.assign({}, d, { sender_label: safeLabel });
          })
          .sort(function (a, b) { return String(a.created_at || '').localeCompare(String(b.created_at || '')); });
        return Object.assign({}, s, {
          author_name: currentUser.full_name,
          author_affiliation: currentUser.affiliation,
          reviews: subReviews,
          discussions: subDiscussions
        });
      });
  }

  // Enrich reviewer assignments (DOUBLE-BLIND: identitas penulis dihapus!)
  let myReviews = [];
  if (currentUser.role === 'reviewer' || isEditorial) {
    const relevantReviews = isEditorial
      ? allReviews
      : allReviews.filter(function (r) { return r.reviewer_id === currentUser.id; });

    myReviews = relevantReviews.map(function (r) {
      const sub = allSubmissions.find(function (s) { return s.id === r.submission_id; }) || {};
      const revUser = userMap[r.reviewer_id] || {};
      return {
        id: r.id,
        submission_id: r.submission_id,
        reviewer_id: r.reviewer_id,
        reviewer_name: revUser.full_name || 'Reviewer',
        recommendation: r.recommendation,
        comments_to_author: r.comments_to_author,
        comments_to_editor: r.comments_to_editor,
        review_file_url: r.review_file_url,
        status: r.status,
        reviewed_at: r.reviewed_at,
        // Metadata naskah tanpa data penulis (Double-Blind)
        manuscript_title: sub.title || '-',
        manuscript_abstract: sub.abstract || '-',
        manuscript_keywords: sub.keywords || '-',
        manuscript_file_url: sub.file_manuscript_url || '',
        manuscript_status: sub.status || '',
        discussions: allDiscussions
          .filter(function (d) { return d.submission_id === r.submission_id && (d.channel === 'reviewer' || d.channel === 'history'); })
          .map(function (d) {
            const safeLabel = d.sender_role === 'author' ? 'Penulis (Double-Blind)' : (d.sender_role === 'reviewer' && d.sender_id !== currentUser.id ? 'Reviewer Lain (Double-Blind)' : d.sender_label);
            return Object.assign({}, d, { sender_label: safeLabel });
          })
          .sort(function (a, b) { return String(a.created_at || '').localeCompare(String(b.created_at || '')); })
      };
    });
  }

  // Daftar reviewer untuk dropdown penugasan
  const reviewers = isEditorial
    ? allUsers.filter(function (u) {
        return u.status === 'active' && ['reviewer', 'editor', 'managing_editor', 'kaprodi', 'sekprodi'].indexOf(u.role) !== -1;
      })
    : [];

  const editors = isCoordinator
    ? allUsers.filter(function (u) {
        return u.status === 'active' && ['editor', 'managing_editor', 'kaprodi', 'sekprodi'].indexOf(u.role) !== -1;
      })
    : [];

  // Statistik ringkas
  const stats = {
    total_submissions: allSubmissions.length,
    under_review: allSubmissions.filter(function (s) { return s.status === 'under_review'; }).length,
    accepted: allSubmissions.filter(function (s) { return s.status === 'accepted'; }).length,
    published: allSubmissions.filter(function (s) { return s.status === 'published'; }).length,
    total_users: allUsers.length,
    total_issues: allIssues.length
  };

  recordUserPresence_(currentUser, 'Membuka Dashboard');

  const allParticipants = isEditorial
    ? sheetToObjects_(getSheet_(SHEETS.PARTICIPANTS)).sort(function (a, b) {
        return String(b.created_at || '').localeCompare(String(a.created_at || ''));
      })
    : [];
  const participantQuota = isEditorial ? computeParticipantQuota_(allParticipants) : null;

  return {
    success: true,
    data: {
      user: sanitizeUser_(currentUser),
      config: isAdmin ? config : sanitizePublicConfig_(config),
      stats: stats,
      issues: allIssues,
      submissions: submissions,
      reviews: myReviews,
      reviewers: reviewers,
      editors: editors,
      participants: allParticipants,
      participantQuota: participantQuota,
      users: (isAdmin || isCoordinator) ? allUsers : [],
      logs: (isAdmin || isAssessor) ? enrichLogs_(allLogs, userMap) : [],
      activeUsers: isAdmin ? getActiveUsersList_() : []
    }
  };
}

// ============================================================================
// 6. SUBMISSIONS CRUD
// ============================================================================

function handleCreateSubmission_(token, payload) {
  const user = verifyToken_(token);
  const title = String(payload.title || '').trim();
  const abstractText = String(payload.abstract || '').trim();
  const keywords = String(payload.keywords || '').trim();
  const fileUrl = String(payload.file_manuscript_url || '').trim();

  if (!title || !abstractText || !keywords) {
    return { success: false, error: 'Judul, Abstrak, dan Kata Kunci wajib diisi.' };
  }

  const now = new Date().toISOString();
  const submission = {
    id: generateId_('SUB'),
    issue_id: '',
    author_id: user.id,
    title: title,
    abstract: abstractText,
    keywords: keywords,
    file_manuscript_url: fileUrl,
    file_published_pdf_url: '',
    plagiarism_score: '',
    status: 'submitted',
    doi: '',
    pages: '',
    created_at: now,
    updated_at: now,
    payment_status: 'belum_bayar',
    payment_proof_url: '',
    assigned_editor_id: '',
    editor_notes: '',
    editor_file_url: ''
  };

  appendObjectRow_(getSheet_(SHEETS.SUBMISSIONS), SCHEMA.Submissions, submission);
  appendLog_(user.id, 'CREATE_SUBMISSION', 'Naskah baru disubmit: ' + submission.id + ' - ' + title);
  appendDiscussionEntry_(submission.id, 'history', '', user.id, 'author', user.full_name, 'Naskah awal disubmit oleh Pemakalah.', fileUrl);

  sendHtmlEmailSafe_(
    user.email,
    'Tanda Terima Naskah (' + submission.id + ')',
    '<p>Halo <strong>' + escapeHtmlServer_(user.full_name) + '</strong>,</p>' +
    '<p>Naskah Anda telah berhasil kami terima untuk proses seleksi <strong>SEMNAS RISTEK 2027</strong>.</p>' +
    '<ul><li>ID Naskah: <strong>' + escapeHtmlServer_(submission.id) + '</strong></li><li>Judul: <strong>' + escapeHtmlServer_(title) + '</strong></li><li>Status: <strong>Submitted</strong></li></ul>' +
    '<p>Pantau progres review dan unggah bukti pembayaran melalui <a href="' + APP_PUBLIC_URL + '/dashboard.html#author-submissions">Dashboard Penulis</a>.</p>'
  );
  sendHtmlEmailSafe_(
    getCoordinatorNotificationEmails_(),
    'Naskah Baru Masuk (Cek Template & Turnitin <=30%): ' + submission.id,
    '<p>Yth. <strong>Koordinator Editor (Bu Syifa &amp; Pak Syukri)</strong>,</p>' +
    '<p>Ada pemakalah baru yang mengunggah makalah di OJS SEMNAS RISTEK 2027:</p>' +
    '<ul><li>ID: <strong>' + escapeHtmlServer_(submission.id) + '</strong></li>' +
    '<li>Judul: <strong>' + escapeHtmlServer_(title) + '</strong></li>' +
    '<li>Penulis: <strong>' + escapeHtmlServer_(user.full_name) + '</strong> (' + escapeHtmlServer_(user.email) + ')</li>' +
    (fileUrl ? '<li>File Naskah: <a href="' + fileUrl + '">Buka di Google Drive</a></li>' : '') + '</ul>' +
    '<p>Mohon periksa kesesuaian template &amp; Turnitin (&le; 30%), lalu tentukan status (<strong>Revision</strong>, <strong>Rejected</strong>, atau <strong>Accepted</strong>) di <a href="' + APP_PUBLIC_URL + '/dashboard.html#editorial-submissions">Dashboard Editorial</a>.</p>'
  );
  sendTelegramSafe_(
    '📄 <b>NASKAH BARU MASUK (SUBMIT)</b>\nID: <code>' + escapeTelegram_(submission.id) + '</code>\nJudul: <b>' + escapeTelegram_(title) + '</b>\nPenulis: ' + escapeTelegram_(user.full_name) + ' (' + escapeTelegram_(user.affiliation || '-') + ')\n🔗 ' + APP_PUBLIC_URL + '/dashboard.html#editorial-submissions'
  );

  return { success: true, data: submission, message: 'Naskah berhasil dikirim ke redaksi!' };
}

function handleSubmitRevision_(token, payload) {
  const user = verifyToken_(token);
  const subId = String(payload.id || '');
  const sheet = getSheet_(SHEETS.SUBMISSIONS);
  const found = findRowByField_(sheet, 'id', subId);
  if (!found) {
    return { success: false, error: 'Naskah tidak ditemukan.' };
  }
  if (found.obj.author_id !== user.id && EDITORIAL_ROLES.indexOf(user.role) === -1) {
    return { success: false, error: 'Anda tidak berwenang merevisi naskah ini.' };
  }

  const updates = {
    title: payload.title ? String(payload.title).trim() : found.obj.title,
    abstract: payload.abstract ? String(payload.abstract).trim() : found.obj.abstract,
    keywords: payload.keywords ? String(payload.keywords).trim() : found.obj.keywords,
    file_manuscript_url: payload.file_manuscript_url || found.obj.file_manuscript_url,
    status: 'under_review',
    updated_at: new Date().toISOString()
  };

  updateObjectRow_(sheet, SCHEMA.Submissions, found.rowIndex, Object.assign({}, found.obj, updates));
  appendLog_(user.id, 'SUBMIT_REVISION', 'Penulis mengunggah revisi naskah: ' + subId);
  const revNote = String(payload.revision_note || '').trim();
  appendDiscussionEntry_(
    subId,
    'history',
    '',
    user.id,
    'author',
    user.full_name,
    'Pemakalah mengunggah naskah revisi.' + (revNote ? ' Catatan: ' + revNote : ''),
    updates.file_manuscript_url
  );

  sendHtmlEmailSafe_(
    getManagerNotificationEmails_(),
    'Revisi Naskah Diunggah: ' + subId,
    '<p>Penulis <strong>' + escapeHtmlServer_(user.full_name) + '</strong> telah mengunggah naskah revisi:</p>' +
    '<ul><li>ID: <strong>' + escapeHtmlServer_(subId) + '</strong></li><li>Judul: <strong>' + escapeHtmlServer_(updates.title) + '</strong></li></ul>' +
    '<p><a href="' + APP_PUBLIC_URL + '/dashboard.html#editorial-submissions">Periksa di Dashboard Editorial</a></p>'
  );
  sendTelegramSafe_(
    '🔄 <b>REVISI NASKAH DIUNGGAH</b>\nID: <code>' + escapeTelegram_(subId) + '</code>\nJudul: ' + escapeTelegram_(updates.title) + '\nOleh: ' + escapeTelegram_(user.full_name)
  );

  return { success: true, message: 'Naskah revisi berhasil diunggah dan dikirim ulang ke Editor.' };
}

function handleUpdateSubmission_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, EDITORIAL_ROLES);

  const subId = String(payload.id || '');
  const sheet = getSheet_(SHEETS.SUBMISSIONS);
  const found = findRowByField_(sheet, 'id', subId);
  if (!found) {
    return { success: false, error: 'Naskah tidak ditemukan.' };
  }

  const updated = Object.assign({}, found.obj, {
    issue_id: payload.issue_id !== undefined ? String(payload.issue_id) : found.obj.issue_id,
    plagiarism_score: payload.plagiarism_score !== undefined ? String(payload.plagiarism_score) : found.obj.plagiarism_score,
    status: payload.status !== undefined ? String(payload.status) : found.obj.status,
    file_published_pdf_url: payload.file_published_pdf_url !== undefined ? String(payload.file_published_pdf_url) : found.obj.file_published_pdf_url,
    doi: payload.doi !== undefined ? String(payload.doi) : found.obj.doi,
    pages: payload.pages !== undefined ? String(payload.pages) : found.obj.pages,
    editor_notes: payload.editor_notes !== undefined ? String(payload.editor_notes) : (found.obj.editor_notes || ''),
    editor_file_url: payload.editor_file_url !== undefined ? String(payload.editor_file_url) : (found.obj.editor_file_url || ''),
    updated_at: new Date().toISOString()
  });

  // Auto-generate DOI jika status published dan DOI masih kosong
  if (updated.status === 'published' && !updated.doi) {
    updated.doi = '10.30998/jsi-unindra.' + String(updated.id).toLowerCase();
  }

  updateObjectRow_(sheet, SCHEMA.Submissions, found.rowIndex, updated);
  appendLog_(user.id, 'UPDATE_SUBMISSION', 'Update naskah ' + subId + ' -> status: ' + updated.status);

  const notesChanged = payload.editor_notes !== undefined && String(payload.editor_notes).trim() !== String(found.obj.editor_notes || '').trim();
  const editorFileChanged = payload.editor_file_url !== undefined && String(payload.editor_file_url).trim() !== String(found.obj.editor_file_url || '').trim();
  const statusChanged = found.obj.status !== updated.status;

  if (statusChanged || notesChanged || editorFileChanged) {
    appendDiscussionEntry_(
      subId,
      'history',
      '',
      user.id,
      user.role,
      user.full_name + ' (Editor)',
      'Keputusan/catatan Editor (Status: ' + updated.status + ')' + (updated.editor_notes ? ' — ' + updated.editor_notes : ''),
      updated.editor_file_url || ''
    );
    if ((notesChanged || editorFileChanged) && (updated.editor_notes || updated.editor_file_url)) {
      appendDiscussionEntry_(
        subId,
        'editor',
        '',
        user.id,
        user.role,
        user.full_name + ' (Editor)',
        updated.editor_notes || 'Editor mengirimkan file revisi/komentar naskah.',
        updated.editor_file_url || ''
      );
    }
  }

  if ((statusChanged && ['revision_required', 'accepted', 'published', 'rejected'].indexOf(updated.status) !== -1) || notesChanged || editorFileChanged) {
    const authorUser = findUserById_(updated.author_id);
    if (authorUser && authorUser.email) {
      let decisionNote = '<p>Status naskah <strong>' + escapeHtmlServer_(updated.title) + '</strong> (' + escapeHtmlServer_(subId) + ') diperbarui menjadi <strong>' + escapeHtmlServer_(updated.status.toUpperCase()) + '</strong>.</p>';
      if (updated.editor_notes) {
        decisionNote += '<p><strong>Catatan Editor:</strong><br/>' + escapeHtmlServer_(updated.editor_notes) + '</p>';
      }
      if (updated.editor_file_url) {
        decisionNote += '<p><strong>File Komentar/Revisi Editor:</strong> <a href="' + escapeHtmlServer_(updated.editor_file_url) + '">Unduh File Revisi Editor</a></p>';
      }
      if (updated.status === 'accepted') {
        decisionNote += '<p>Selamat! Naskah Anda <strong>DITERIMA (Accepted)</strong>. Silakan melakukan pembayaran APC ke <strong>Bank Mandiri 1290004012353 a.n. Dwi Marlina</strong> (konfirmasi WA 081381674008) dan mengunggah bukti transfer melalui <a href="' + APP_PUBLIC_URL + '/dashboard.html#author-submissions">Dashboard Penulis</a> agar dapat diproses ke tahap Editor &amp; Reviewer. LoA resmi juga tersedia di Dashboard.</p>';
      } else if (updated.status === 'revision_required') {
        decisionNote += '<p>Silakan buka <a href="' + APP_PUBLIC_URL + '/dashboard.html#author-submissions">Dashboard Penulis</a> untuk membaca catatan Editor/Reviewer dan mengunggah naskah revisi.</p>';
      } else if (updated.status === 'published') {
        decisionNote += '<p>Artikel Anda telah selesai dan resmi terbit di portal <strong>SEMNAS RISTEK 2027</strong> (DOI: ' + escapeHtmlServer_(updated.doi || '-') + '). <a href="' + APP_PUBLIC_URL + '">Lihat di Portal</a></p>';
      }
      sendHtmlEmailSafe_(authorUser.email, 'Pembaruan Status Naskah (' + subId + '): ' + updated.status.toUpperCase(), decisionNote);
    }
    sendTelegramSafe_(
      '📌 <b>STATUS NASKAH DIPERBARUI</b>\nID: <code>' + escapeTelegram_(subId) + '</code>\nStatus: <b>' + escapeTelegram_(updated.status.toUpperCase()) + '</b>\nJudul: ' + escapeTelegram_(updated.title)
    );
  }

  return { success: true, data: updated, message: 'Data naskah berhasil diperbarui.' };
}

function handleDeleteSubmission_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, ADMIN_ROLES);

  const subId = String(payload.id || '');
  const sheet = getSheet_(SHEETS.SUBMISSIONS);
  const found = findRowByField_(sheet, 'id', subId);
  if (!found) {
    return { success: false, error: 'Naskah tidak ditemukan.' };
  }
  sheet.deleteRow(found.rowIndex);
  appendLog_(user.id, 'DELETE_SUBMISSION', 'Menghapus naskah: ' + subId);
  return { success: true, message: 'Naskah berhasil dihapus.' };
}

function handleUploadPaymentProof_(token, payload) {
  const user = verifyToken_(token);
  const subId = String(payload.id || '').trim();
  const sheet = getSheet_(SHEETS.SUBMISSIONS);
  const found = findRowByField_(sheet, 'id', subId);
  if (!found) {
    return { success: false, error: 'Naskah tidak ditemukan.' };
  }
  if (found.obj.author_id !== user.id && EDITORIAL_ROLES.indexOf(user.role) === -1) {
    return { success: false, error: 'Anda tidak berwenang mengunggah bukti bayar untuk naskah ini.' };
  }

  let proofUrl = String(payload.payment_proof_url || '').trim();
  if (payload.base64_data && payload.file_name) {
    const folder = getOrCreateDriveStorageFolder_('payment_proofs');
    const bytes = Utilities.base64Decode(payload.base64_data);
    const blob = Utilities.newBlob(bytes, payload.mime_type || 'application/octet-stream', 'APC_' + subId + '_' + Date.now() + '_' + payload.file_name);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    proofUrl = 'https://drive.google.com/file/d/' + file.getId() + '/view?usp=sharing';
  }

  if (!proofUrl) {
    return { success: false, error: 'File bukti pembayaran wajib dipilih.' };
  }

  const updated = Object.assign({}, found.obj, {
    payment_proof_url: proofUrl,
    payment_status: 'menunggu_verifikasi',
    updated_at: new Date().toISOString()
  });

  updateObjectRow_(sheet, SCHEMA.Submissions, found.rowIndex, updated);
  appendLog_(user.id, 'UPLOAD_PAYMENT_PROOF', 'Mengunggah bukti bayar APC untuk naskah ' + subId);

  sendHtmlEmailSafe_(
    user.email,
    'Bukti Pembayaran APC Diterima (' + subId + ')',
    '<p>Halo <strong>' + escapeHtmlServer_(user.full_name) + '</strong>,</p><p>Bukti pembayaran APC untuk naskah <strong>' + escapeHtmlServer_(updated.title) + '</strong> telah diterima dan sedang menunggu verifikasi panitia.</p>'
  );
  sendHtmlEmailSafe_(
    getManagerNotificationEmails_(),
    'Bukti Pembayaran APC Baru: ' + subId,
    '<p>Pemakalah <strong>' + escapeHtmlServer_(user.full_name) + '</strong> mengunggah bukti transfer APC:</p>' +
    '<ul><li>ID Naskah: <strong>' + escapeHtmlServer_(subId) + '</strong></li><li>Judul: <strong>' + escapeHtmlServer_(updated.title) + '</strong></li><li>Bukti Transfer: <a href="' + proofUrl + '">Lihat di Google Drive</a></li></ul>' +
    '<p><a href="' + APP_PUBLIC_URL + '/dashboard.html#admin-payments">Verifikasi di Dashboard Pembayaran</a></p>'
  );
  sendTelegramSafe_(
    '💳 <b>BUKTI BAYAR APC DIUNGGAH</b>\nID: <code>' + escapeTelegram_(subId) + '</code>\nPenulis: ' + escapeTelegram_(user.full_name) + '\n🔗 ' + proofUrl
  );

  return {
    success: true,
    data: updated,
    message: 'Bukti pembayaran berhasil diunggah dan menunggu verifikasi panitia.'
  };
}

function handleUpdateSubmissionPayment_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, EDITORIAL_ROLES);

  const subId = String(payload.id || '').trim();
  const paymentStatus = String(payload.payment_status || 'lunas').trim();
  const allowed = ['lunas', 'menunggu_verifikasi', 'belum_bayar'];
  if (allowed.indexOf(paymentStatus) === -1) {
    return { success: false, error: 'Status pembayaran tidak valid.' };
  }

  const sheet = getSheet_(SHEETS.SUBMISSIONS);
  const found = findRowByField_(sheet, 'id', subId);
  if (!found) {
    return { success: false, error: 'Naskah tidak ditemukan.' };
  }

  const updated = Object.assign({}, found.obj, {
    payment_status: paymentStatus,
    updated_at: new Date().toISOString()
  });

  updateObjectRow_(sheet, SCHEMA.Submissions, found.rowIndex, updated);
  appendLog_(user.id, 'UPDATE_SUBMISSION_PAYMENT', 'Verifikasi pembayaran naskah ' + subId + ' -> ' + paymentStatus);

  if (paymentStatus === 'lunas') {
    const authorUser = findUserById_(updated.author_id);
    if (authorUser && authorUser.email) {
      sendHtmlEmailSafe_(
        authorUser.email,
        'Pembayaran APC Terverifikasi LUNAS (' + subId + ')',
        '<p>Halo <strong>' + escapeHtmlServer_(authorUser.full_name) + '</strong>,</p><p>Pembayaran APC untuk naskah <strong>' + escapeHtmlServer_(updated.title) + '</strong> (' + escapeHtmlServer_(subId) + ') telah diverifikasi <strong>LUNAS</strong>. Terima kasih.</p>'
      );
    }
  }

  return {
    success: true,
    data: updated,
    message: 'Status pembayaran naskah diperbarui menjadi ' + paymentStatus + '.'
  };
}

function handleUpdateParticipantPayment_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, EDITORIAL_ROLES);

  const partId = String(payload.id || '').trim();
  const paymentStatus = String(payload.payment_status || 'lunas').trim();
  const allowed = ['lunas', 'lunas_free', 'menunggu_verifikasi', 'belum_bayar'];
  if (allowed.indexOf(paymentStatus) === -1) {
    return { success: false, error: 'Status pembayaran peserta tidak valid.' };
  }

  const sheet = getSheet_(SHEETS.PARTICIPANTS);
  const found = findRowByField_(sheet, 'id', partId);
  if (!found) {
    return { success: false, error: 'Data peserta tidak ditemukan.' };
  }

  const statusMap = {
    lunas: 'verified_paid',
    lunas_free: 'registered_free',
    menunggu_verifikasi: 'pending_verification',
    belum_bayar: 'pending_payment'
  };

  const updated = Object.assign({}, found.obj, {
    payment_status: paymentStatus,
    status: statusMap[paymentStatus] || found.obj.status
  });

  updateObjectRow_(sheet, SCHEMA.Participants, found.rowIndex, updated);
  appendLog_(user.id, 'UPDATE_PARTICIPANT_PAYMENT', 'Verifikasi pembayaran peserta ' + partId + ' -> ' + paymentStatus);

  if (paymentStatus === 'lunas' && updated.email) {
    sendHtmlEmailSafe_(
      updated.email,
      'Pembayaran Peserta Terverifikasi LUNAS (' + partId + ')',
      '<p>Halo <strong>' + escapeHtmlServer_(updated.full_name) + '</strong>,</p><p>Pembayaran peserta non-pemakalah Anda (' + escapeHtmlServer_(partId) + ') telah diverifikasi <strong>LUNAS</strong>. Sampai jumpa di SEMNAS RISTEK 2027!</p>'
    );
  }

  return {
    success: true,
    data: updated,
    message: 'Status pembayaran peserta diperbarui menjadi ' + paymentStatus + '.'
  };
}

// ============================================================================
// 7. REVIEWS (DOUBLE-BLIND)
// ============================================================================

function handleAssignEditor_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, COORDINATOR_ROLES);

  const submissionId = String(payload.submission_id || '').trim();
  const editorId = String(payload.editor_id || '').trim();
  if (!submissionId || !editorId) {
    return { success: false, error: 'Naskah dan Editor harus dipilih.' };
  }

  const subSheet = getSheet_(SHEETS.SUBMISSIONS);
  const subFound = findRowByField_(subSheet, 'id', submissionId);
  if (!subFound) {
    return { success: false, error: 'Naskah tidak ditemukan.' };
  }

  const editorUser = findUserById_(editorId);
  if (!editorUser) {
    return { success: false, error: 'Akun Editor tidak ditemukan.' };
  }
  if (String(subFound.obj.author_id || '') === editorId) {
    return { success: false, error: 'Konflik kepentingan: Penulis tidak dapat ditugaskan sebagai Editor pada naskahnya sendiri.' };
  }

  const currentIds = String(subFound.obj.assigned_editor_id || '')
    .split(',')
    .map(function (id) { return id.trim(); })
    .filter(Boolean);
  if (currentIds.indexOf(editorId) !== -1) {
    return { success: false, error: 'Editor tersebut sudah ditugaskan pada naskah ini.' };
  }
  currentIds.push(editorId);

  const updated = Object.assign({}, subFound.obj, {
    assigned_editor_id: currentIds.join(','),
    updated_at: new Date().toISOString()
  });
  updateObjectRow_(subSheet, SCHEMA.Submissions, subFound.rowIndex, updated);
  appendLog_(user.id, 'ASSIGN_EDITOR', 'Menambahkan editor ' + editorUser.full_name + ' untuk naskah ' + submissionId);

  if (editorUser.email) {
    sendHtmlEmailSafe_(
      editorUser.email,
      'Penugasan Editor Naskah (' + submissionId + ')',
      '<p>Yth. <strong>' + escapeHtmlServer_(editorUser.full_name) + '</strong>,</p>' +
      '<p>Manajemen Editor menugaskan Anda sebagai <strong>Editor</strong> untuk memeriksa &amp; mengelola naskah berikut:</p>' +
      '<ul><li>ID Naskah: <strong>' + escapeHtmlServer_(submissionId) + '</strong></li><li>Judul: <strong>' + escapeHtmlServer_(updated.title) + '</strong></li><li>Status Pembayaran: <strong>' + escapeHtmlServer_(updated.payment_status || 'belum_bayar') + '</strong></li></ul>' +
      '<p>Silakan buka <a href="' + APP_PUBLIC_URL + '/dashboard.html#editorial-submissions">Dashboard Editorial</a> untuk memeriksa naskah, memberi komentar, dan mengundang Reviewer.</p>'
    );
  }
  sendTelegramSafe_(
    '🧑‍💼 <b>EDITOR DITUGASKAN</b>\nID: <code>' + escapeTelegram_(submissionId) + '</code>\nEditor: <b>' + escapeTelegram_(editorUser.full_name) + '</b>'
  );

  return { success: true, data: updated, message: 'Editor ' + editorUser.full_name + ' berhasil ditambahkan.' };
}

function handleRemoveEditor_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, COORDINATOR_ROLES);

  const submissionId = String(payload.submission_id || '').trim();
  const editorId = String(payload.editor_id || '').trim();
  if (!submissionId || !editorId) {
    return { success: false, error: 'ID naskah dan ID editor wajib diisi.' };
  }

  const subSheet = getSheet_(SHEETS.SUBMISSIONS);
  const subFound = findRowByField_(subSheet, 'id', submissionId);
  if (!subFound) {
    return { success: false, error: 'Naskah tidak ditemukan.' };
  }

  const nextIds = String(subFound.obj.assigned_editor_id || '')
    .split(',')
    .map(function (id) { return id.trim(); })
    .filter(function (id) { return id && id !== editorId; });

  const updated = Object.assign({}, subFound.obj, {
    assigned_editor_id: nextIds.join(','),
    updated_at: new Date().toISOString()
  });
  updateObjectRow_(subSheet, SCHEMA.Submissions, subFound.rowIndex, updated);
  appendLog_(user.id, 'REMOVE_EDITOR', 'Menghapus editor ' + editorId + ' dari naskah ' + submissionId);

  return { success: true, data: updated, message: 'Editor berhasil dihapus dari naskah.' };
}

function handleRemoveReviewer_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, COORDINATOR_ROLES);

  const reviewId = String(payload.review_id || payload.id || '').trim();
  if (!reviewId) {
    return { success: false, error: 'ID tugas review wajib diisi.' };
  }

  const reviewSheet = getSheet_(SHEETS.REVIEWS);
  const found = findRowByField_(reviewSheet, 'id', reviewId);
  if (!found) {
    return { success: false, error: 'Data penugasan reviewer tidak ditemukan.' };
  }

  reviewSheet.deleteRow(found.rowIndex);
  appendLog_(user.id, 'REMOVE_REVIEWER', 'Menghapus reviewer ' + found.obj.reviewer_id + ' dari naskah ' + found.obj.submission_id);

  return { success: true, message: 'Reviewer berhasil dihapus dari naskah.' };
}

function handleAssignReviewer_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, EDITORIAL_ROLES);

  const submissionId = String(payload.submission_id || '');
  const reviewerId = String(payload.reviewer_id || '');
  if (!submissionId || !reviewerId) {
    return { success: false, error: 'Naskah dan Reviewer harus dipilih.' };
  }

  const subSheet = getSheet_(SHEETS.SUBMISSIONS);
  const subFound = findRowByField_(subSheet, 'id', submissionId);
  if (!subFound) {
    return { success: false, error: 'Naskah tidak ditemukan.' };
  }
  if (String(subFound.obj.author_id || '') === reviewerId) {
    return { success: false, error: 'Konflik kepentingan: Penulis tidak dapat ditugaskan sebagai Reviewer pada naskahnya sendiri.' };
  }

  const reviewSheet = getSheet_(SHEETS.REVIEWS);
  const existing = sheetToObjects_(reviewSheet).find(function (r) {
    return r.submission_id === submissionId && r.reviewer_id === reviewerId;
  });
  if (existing) {
    return { success: false, error: 'Reviewer tersebut sudah ditugaskan untuk naskah ini.' };
  }

  const review = {
    id: generateId_('REV'),
    submission_id: submissionId,
    reviewer_id: reviewerId,
    recommendation: '',
    comments_to_author: '',
    comments_to_editor: '',
    review_file_url: '',
    status: 'assigned',
    reviewed_at: ''
  };
  appendObjectRow_(reviewSheet, SCHEMA.Reviews, review);

  // Otomatis ubah status submission menjadi under_review
  updateObjectRow_(subSheet, SCHEMA.Submissions, subFound.rowIndex, Object.assign({}, subFound.obj, {
    status: 'under_review',
    updated_at: new Date().toISOString()
  }));

  appendLog_(user.id, 'ASSIGN_REVIEWER', 'Menugaskan reviewer ' + reviewerId + ' untuk ' + submissionId);

  const reviewerUser = findUserById_(reviewerId);
  if (reviewerUser && reviewerUser.email && subFound) {
    sendHtmlEmailSafe_(
      reviewerUser.email,
      'Undangan Review Naskah (' + submissionId + ')',
      '<p>Yth. <strong>' + escapeHtmlServer_(reviewerUser.full_name) + '</strong>,</p>' +
      '<p>Anda ditugaskan sebagai Mitra Bestari (<em>Double-Blind Review</em>) untuk naskah berikut:</p>' +
      '<ul><li>ID Naskah: <strong>' + escapeHtmlServer_(submissionId) + '</strong></li><li>Judul: <strong>' + escapeHtmlServer_(subFound.obj.title) + '</strong></li></ul>' +
      '<p>Silakan masuk ke <a href="' + APP_PUBLIC_URL + '/dashboard.html#reviewer-queue">Dashboard Reviewer</a> untuk mengunduh naskah dan mengisi penilaian.</p>'
    );
  }

  return { success: true, data: review, message: 'Reviewer berhasil ditugaskan.' };
}

function handleSubmitReview_(token, payload) {
  const user = verifyToken_(token);
  const reviewId = String(payload.id || '');
  const recommendation = String(payload.recommendation || '');
  const commentsToAuthor = String(payload.comments_to_author || '').trim();
  const commentsToEditor = String(payload.comments_to_editor || '').trim();
  const reviewFileUrl = String(payload.review_file_url || '').trim();

  if (!recommendation || !commentsToAuthor) {
    return { success: false, error: 'Rekomendasi dan catatan untuk penulis wajib diisi.' };
  }

  const sheet = getSheet_(SHEETS.REVIEWS);
  const found = findRowByField_(sheet, 'id', reviewId);
  if (!found) {
    return { success: false, error: 'Tugas review tidak ditemukan.' };
  }
  if (found.obj.reviewer_id !== user.id && EDITORIAL_ROLES.indexOf(user.role) === -1) {
    return { success: false, error: 'Anda tidak berwenang mengisi review ini.' };
  }

  const updated = Object.assign({}, found.obj, {
    recommendation: recommendation,
    comments_to_author: commentsToAuthor,
    comments_to_editor: commentsToEditor,
    review_file_url: reviewFileUrl || found.obj.review_file_url,
    status: 'completed',
    reviewed_at: new Date().toISOString()
  });

  updateObjectRow_(sheet, SCHEMA.Reviews, found.rowIndex, updated);
  appendLog_(user.id, 'SUBMIT_REVIEW', 'Menyelesaikan review ' + reviewId + ' (' + recommendation + ')');

  // Sinkronkan status naskah & catat riwayat revisi jika Reviewer merekomendasikan revisi
  const subSheet = getSheet_(SHEETS.SUBMISSIONS);
  const subFound = findRowByField_(subSheet, 'id', updated.submission_id);
  const finalFileUrl = updated.review_file_url || '';

  appendDiscussionEntry_(
    updated.submission_id,
    'history',
    reviewId,
    user.id,
    'reviewer',
    'Mitra Bestari (Double-Blind)',
    'Hasil review dikirim (' + recommendation + '): ' + commentsToAuthor,
    finalFileUrl
  );
  appendDiscussionEntry_(
    updated.submission_id,
    'reviewer',
    reviewId,
    user.id,
    'reviewer',
    'Mitra Bestari (Double-Blind)',
    commentsToAuthor,
    finalFileUrl
  );

  if (subFound) {
    const subObj = subFound.obj;
    const isRevisionRec = (recommendation === 'minor_revision' || recommendation === 'major_revision');
    // Jangan biarkan status tetap 'accepted' atau 'under_review' jika Reviewer meminta revisi!
    if (isRevisionRec && subObj.status !== 'published') {
      updateObjectRow_(subSheet, SCHEMA.Submissions, subFound.rowIndex, Object.assign({}, subObj, {
        status: 'revision_required',
        updated_at: new Date().toISOString()
      }));
      const authorUser = findUserById_(subObj.author_id);
      if (authorUser && authorUser.email) {
        sendHtmlEmailSafe_(
          authorUser.email,
          'Revisi Diperlukan dari Reviewer (' + updated.submission_id + ')',
          '<p>Halo <strong>' + escapeHtmlServer_(authorUser.full_name) + '</strong>,</p>' +
          '<p>Mitra Bestari telah memberikan hasil telaah (<strong>' + escapeHtmlServer_(recommendation) + '</strong>) untuk naskah <strong>' + escapeHtmlServer_(subObj.title) + '</strong>.</p>' +
          '<p><strong>Catatan Reviewer:</strong><br/>' + escapeHtmlServer_(commentsToAuthor) + '</p>' +
          (finalFileUrl ? '<p><strong>File Revisi/Komentar Reviewer:</strong> <a href="' + escapeHtmlServer_(finalFileUrl) + '">Unduh File Review</a></p>' : '') +
          '<p>Silakan buka <a href="' + APP_PUBLIC_URL + '/dashboard.html#author-submissions">Dashboard Penulis</a> untuk melihat riwayat revisi, berdiskusi, dan mengunggah file perbaikan.</p>'
        );
      }
    }
  }

  sendHtmlEmailSafe_(
    getManagerNotificationEmails_(),
    'Hasil Review Selesai: ' + updated.submission_id + ' (' + recommendation + ')',
    '<p>Reviewer <strong>' + escapeHtmlServer_(user.full_name) + '</strong> telah menyelesaikan penilaian:</p>' +
    '<ul><li>ID Naskah: <strong>' + escapeHtmlServer_(updated.submission_id) + '</strong></li><li>Rekomendasi: <strong>' + escapeHtmlServer_(recommendation) + '</strong></li></ul>' +
    '<p><a href="' + APP_PUBLIC_URL + '/dashboard.html#editorial-submissions">Tinjau Keputusan Editorial</a></p>'
  );
  sendTelegramSafe_(
    '✅ <b>HASIL REVIEW SELESAI</b>\nNaskah: <code>' + escapeTelegram_(updated.submission_id) + '</code>\nRekomendasi: <b>' + escapeTelegram_(recommendation) + '</b>\nReviewer: ' + escapeTelegram_(user.full_name)
  );

  return { success: true, data: updated, message: 'Hasil review berhasil dikirim. E-Sertifikat Reviewer kini tersedia!' };
}

function appendDiscussionEntry_(submissionId, channel, reviewId, senderId, senderRole, senderLabel, message, attachmentUrl) {
  try {
    const discSheet = getSheet_(SHEETS.DISCUSSIONS);
    const entry = {
      id: generateId_('DSC'),
      submission_id: String(submissionId || ''),
      channel: String(channel || 'editor'),
      review_id: String(reviewId || ''),
      sender_id: String(senderId || ''),
      sender_role: String(senderRole || ''),
      sender_label: String(senderLabel || ''),
      message: String(message || ''),
      attachment_url: String(attachmentUrl || ''),
      created_at: new Date().toISOString()
    };
    appendObjectRow_(discSheet, SCHEMA.Discussions, entry);
    return entry;
  } catch (err) {
    return null;
  }
}

function handlePostDiscussion_(token, payload) {
  const user = verifyToken_(token);
  const submissionId = String(payload.submission_id || '').trim();
  const channel = payload.channel === 'reviewer' ? 'reviewer' : 'editor';
  const message = String(payload.message || '').trim();
  const attachmentUrl = String(payload.attachment_url || '').trim();

  if (!submissionId || (!message && !attachmentUrl)) {
    return { success: false, error: 'Pesan atau file lampiran diskusi wajib diisi.' };
  }

  const subFound = findRowByField_(getSheet_(SHEETS.SUBMISSIONS), 'id', submissionId);
  if (!subFound) {
    return { success: false, error: 'Naskah tidak ditemukan.' };
  }

  const isEditorial = EDITORIAL_ROLES.indexOf(user.role) !== -1;
  const isAuthor = subFound.obj.author_id === user.id;
  const isAssignedReviewer = sheetToObjects_(getSheet_(SHEETS.REVIEWS)).some(function (r) {
    return r.submission_id === submissionId && r.reviewer_id === user.id;
  });

  if (!isEditorial && !isAuthor && !isAssignedReviewer) {
    return { success: false, error: 'Anda tidak berwenang mengirim pesan pada diskusi naskah ini.' };
  }

  const senderRole = isAuthor ? 'author' : (isEditorial ? 'editor' : 'reviewer');
  let senderLabel = user.full_name;
  if (channel === 'reviewer') {
    if (senderRole === 'author') senderLabel = 'Penulis (Double-Blind)';
    else if (senderRole === 'reviewer') senderLabel = 'Mitra Bestari (Double-Blind)';
    else senderLabel = user.full_name + ' (Editor)';
  } else if (isEditorial) {
    senderLabel = user.full_name + ' (Editor)';
  }

  const entry = appendDiscussionEntry_(
    submissionId,
    channel,
    String(payload.review_id || ''),
    user.id,
    senderRole,
    senderLabel,
    message || 'Mengunggah file lampiran diskusi.',
    attachmentUrl
  );

  appendLog_(user.id, 'POST_DISCUSSION', 'Diskusi [' + channel + '] pada naskah ' + submissionId);

  // Notifikasi email ke pihak terkait
  const authorUser = findUserById_(subFound.obj.author_id);
  if (isAuthor) {
    sendHtmlEmailSafe_(
      getManagerNotificationEmails_(),
      'Pesan Diskusi Baru dari Pemakalah (' + submissionId + ')',
      '<p>Pemakalah mengirim pesan diskusi pada channel <strong>' + escapeHtmlServer_(channel) + '</strong> untuk naskah <strong>' + escapeHtmlServer_(subFound.obj.title) + '</strong>:</p>' +
      '<blockquote>' + escapeHtmlServer_(message) + '</blockquote>' +
      (attachmentUrl ? '<p>Lampiran: <a href="' + escapeHtmlServer_(attachmentUrl) + '">Buka File</a></p>' : '')
    );
  } else if (authorUser && authorUser.email) {
    sendHtmlEmailSafe_(
      authorUser.email,
      'Pesan Diskusi Baru (' + submissionId + ')',
      '<p>Ada pesan diskusi baru dari <strong>' + escapeHtmlServer_(senderLabel) + '</strong> untuk naskah <strong>' + escapeHtmlServer_(subFound.obj.title) + '</strong>:</p>' +
      '<blockquote>' + escapeHtmlServer_(message) + '</blockquote>' +
      (attachmentUrl ? '<p>Lampiran: <a href="' + escapeHtmlServer_(attachmentUrl) + '">Buka File</a></p>' : '') +
      '<p>Balas diskusi melalui <a href="' + APP_PUBLIC_URL + '/dashboard.html#author-submissions">Dashboard Penulis</a>.</p>'
    );
  }

  return { success: true, data: entry, message: 'Pesan diskusi berhasil dikirim.' };
}

// ============================================================================
// 8. ISSUES MANAGEMENT
// ============================================================================

function handleCreateIssue_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, EDITORIAL_ROLES);

  const volume = String(payload.volume || '').trim();
  const number = String(payload.number || '').trim();
  const year = String(payload.year || new Date().getFullYear()).trim();
  const title = String(payload.title || '').trim();
  const status = payload.status === 'published' ? 'published' : 'draft';

  if (!volume || !number || !year) {
    return { success: false, error: 'Volume, Nomor, dan Tahun wajib diisi.' };
  }

  const issue = {
    id: generateId_('ISS'),
    volume: volume,
    number: number,
    year: year,
    title: title || ('Edisi Vol. ' + volume + ' No. ' + number + ' Tahun ' + year),
    cover_url: String(payload.cover_url || ''),
    status: status,
    published_at: status === 'published' ? new Date().toISOString() : ''
  };

  appendObjectRow_(getSheet_(SHEETS.ISSUES), SCHEMA.Issues, issue);
  appendLog_(user.id, 'CREATE_ISSUE', 'Membuat Issue baru: Vol ' + volume + ' No ' + number + ' (' + year + ')');
  return { success: true, data: issue, message: 'Edisi/Issue berhasil dibuat.' };
}

function handleUpdateIssue_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, EDITORIAL_ROLES);

  const sheet = getSheet_(SHEETS.ISSUES);
  const found = findRowByField_(sheet, 'id', String(payload.id || ''));
  if (!found) {
    return { success: false, error: 'Issue tidak ditemukan.' };
  }

  const newStatus = payload.status !== undefined ? String(payload.status) : found.obj.status;
  const updated = Object.assign({}, found.obj, {
    volume: payload.volume !== undefined ? String(payload.volume) : found.obj.volume,
    number: payload.number !== undefined ? String(payload.number) : found.obj.number,
    year: payload.year !== undefined ? String(payload.year) : found.obj.year,
    title: payload.title !== undefined ? String(payload.title) : found.obj.title,
    cover_url: payload.cover_url !== undefined ? String(payload.cover_url) : found.obj.cover_url,
    status: newStatus,
    published_at: (newStatus === 'published' && !found.obj.published_at)
      ? new Date().toISOString()
      : found.obj.published_at
  });

  updateObjectRow_(sheet, SCHEMA.Issues, found.rowIndex, updated);
  appendLog_(user.id, 'UPDATE_ISSUE', 'Memperbarui Issue: ' + updated.id + ' (' + newStatus + ')');
  return { success: true, data: updated, message: 'Edisi/Issue berhasil diperbarui.' };
}

// ============================================================================
// 9. USER MANAGEMENT (ADMIN / PRODI)
// ============================================================================

function handleCreateUser_(token, payload) {
  const admin = verifyToken_(token);
  requireRoles_(admin, COORDINATOR_ROLES);

  const username = String(payload.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const password = String(payload.password || 'UnindraSI2026!');
  const fullName = String(payload.full_name || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const role = String(payload.role || 'author');
  if (role === 'superadmin' && ADMIN_ROLES.indexOf(admin.role) === -1) {
    return { success: false, error: 'Hanya Super Admin yang dapat membuat akun Administrator.' };
  }

  if (!username || !fullName || !email) {
    return { success: false, error: 'Username, Nama Lengkap, dan Email wajib diisi.' };
  }

  const sheet = getSheet_(SHEETS.USERS);
  const users = sheetToObjects_(sheet);
  if (users.some(function (u) {
    return String(u.username).toLowerCase() === username || String(u.email).toLowerCase() === email;
  })) {
    return { success: false, error: 'Username atau email sudah digunakan.' };
  }

  const authFormat = String(payload.auth_format || '');
  const derivedPwd = authFormat === 'sha256_v2' ? password : deriveTransportPasswordServer_(password);
  const newUser = {
    id: generateId_('USR'),
    username: username,
    password_hash: hashPassword_(derivedPwd),
    full_name: fullName,
    email: email,
    affiliation: String(payload.affiliation || 'Universitas Indraprasta PGRI (UNINDRA)'),
    role: role,
    nidn_or_orcid: String(payload.nidn_or_orcid || ''),
    status: 'active',
    created_at: new Date().toISOString()
  };

  appendObjectRow_(sheet, SCHEMA.Users, newUser);
  appendLog_(admin.id, 'CREATE_USER', 'Menambah pengguna baru: ' + username + ' (' + role + ')');
  return { success: true, data: sanitizeUser_(newUser), message: 'Pengguna berhasil ditambahkan.' };
}

function handleUpdateUser_(token, payload) {
  const admin = verifyToken_(token);
  requireRoles_(admin, COORDINATOR_ROLES);

  const sheet = getSheet_(SHEETS.USERS);
  const found = findRowByField_(sheet, 'id', String(payload.id || ''));
  if (!found) {
    return { success: false, error: 'Pengguna tidak ditemukan.' };
  }
  if ((found.obj.role === 'superadmin' || payload.role === 'superadmin') && ADMIN_ROLES.indexOf(admin.role) === -1) {
    return { success: false, error: 'Hanya Super Admin yang dapat mengubah akun Administrator.' };
  }

  const updated = Object.assign({}, found.obj, {
    full_name: payload.full_name !== undefined ? String(payload.full_name).trim() : found.obj.full_name,
    email: payload.email !== undefined ? String(payload.email).trim().toLowerCase() : found.obj.email,
    affiliation: payload.affiliation !== undefined ? String(payload.affiliation).trim() : found.obj.affiliation,
    role: payload.role !== undefined ? String(payload.role) : found.obj.role,
    nidn_or_orcid: payload.nidn_or_orcid !== undefined ? String(payload.nidn_or_orcid).trim() : found.obj.nidn_or_orcid,
    status: payload.status !== undefined ? String(payload.status) : found.obj.status
  });

  if (payload.new_password && String(payload.new_password).length >= 6) {
    const derivedNew = payload.auth_format === 'sha256_v2'
      ? String(payload.new_password)
      : deriveTransportPasswordServer_(payload.new_password);
    updated.password_hash = hashPassword_(derivedNew);
  }

  updateObjectRow_(sheet, SCHEMA.Users, found.rowIndex, updated);
  appendLog_(admin.id, 'UPDATE_USER', 'Memperbarui pengguna: ' + updated.username);
  return { success: true, data: sanitizeUser_(updated), message: 'Data pengguna berhasil diperbarui.' };
}

function handleUpdateProfile_(token, payload) {
  const currentUser = verifyToken_(token);
  const sheet = getSheet_(SHEETS.USERS);
  const found = findRowByField_(sheet, 'id', currentUser.id);
  if (!found) {
    return { success: false, error: 'Profil tidak ditemukan.' };
  }

  const updated = Object.assign({}, found.obj, {
    full_name: payload.full_name ? String(payload.full_name).trim() : found.obj.full_name,
    affiliation: payload.affiliation !== undefined ? String(payload.affiliation).trim() : found.obj.affiliation,
    nidn_or_orcid: payload.nidn_or_orcid !== undefined ? String(payload.nidn_or_orcid).trim() : found.obj.nidn_or_orcid
  });

  if (payload.new_password && String(payload.new_password).length >= 6) {
    const derivedNew = payload.auth_format === 'sha256_v2'
      ? String(payload.new_password)
      : deriveTransportPasswordServer_(payload.new_password);
    updated.password_hash = hashPassword_(derivedNew);
  }

  updateObjectRow_(sheet, SCHEMA.Users, found.rowIndex, updated);
  appendLog_(currentUser.id, 'UPDATE_PROFILE', 'Memperbarui profil pribadi.');
  return { success: true, user: sanitizeUser_(updated), message: 'Profil berhasil diperbarui.' };
}

// ============================================================================
// 10. CMS WHITE-LABEL CONFIGURATION
// ============================================================================

function getCmsConfigMap_() {
  const sheet = getSheet_(SHEETS.CMS_CONFIG);
  const rows = sheetToObjects_(sheet);
  const config = Object.assign({}, DEFAULT_CMS_CONFIG);
  rows.forEach(function (r) {
    if (r.key) {
      config[r.key] = r.value;
    }
  });
  return config;
}

function handleUpdateCmsConfig_(token, payload) {
  const user = verifyToken_(token);
  requireRoles_(user, ADMIN_ROLES);

  const sheet = getSheet_(SHEETS.CMS_CONFIG);
  const now = new Date().toISOString();

  Object.keys(payload).forEach(function (key) {
    const val = String(payload[key] === undefined || payload[key] === null ? '' : payload[key]);
    const found = findRowByField_(sheet, 'key', key);
    if (found) {
      updateObjectRow_(sheet, SCHEMA.CMS_Config, found.rowIndex, {
        key: key,
        value: val,
        updated_at: now
      });
    } else {
      appendObjectRow_(sheet, SCHEMA.CMS_Config, {
        key: key,
        value: val,
        updated_at: now
      });
    }
  });

  appendLog_(user.id, 'UPDATE_CMS', 'Memperbarui konfigurasi White-Label CMS.');
  return {
    success: true,
    data: getCmsConfigMap_(),
    message: 'Pengaturan tampilan & CMS White-Label berhasil disimpan!'
  };
}

// ============================================================================
// 11. GOOGLE DRIVE BASE64 FILE UPLOAD
// ============================================================================

function handleUploadFile_(token, payload) {
  const user = verifyToken_(token);
  const base64Data = String(payload.base64Data || '');
  const fileName = String(payload.fileName || ('file_' + new Date().getTime()));
  const mimeType = String(payload.mimeType || 'application/octet-stream').toLowerCase();
  const folderType = String(payload.folderType || 'manuscripts');

  if (!base64Data) {
    return { success: false, error: 'Data file Base64 kosong.' };
  }

  // Whitelist ketat ekstensi & MIME type untuk mencegah upload file berbahaya
  const lowerName = fileName.toLowerCase();
  const isCmsAsset = folderType === 'cms_assets';
  const allowedExt = isCmsAsset ? ['.png', '.jpg', '.jpeg', '.webp'] : ['.pdf', '.doc', '.docx'];
  const hasValidExt = allowedExt.some(function (ext) { return lowerName.slice(-ext.length) === ext; });
  if (!hasValidExt) {
    return { success: false, error: 'Format file tidak diizinkan oleh kebijakan keamanan server.' };
  }

  const allowedMimes = isCmsAsset
    ? ['image/png', 'image/jpeg', 'image/webp']
    : [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/octet-stream'
      ];
  if (allowedMimes.indexOf(mimeType) === -1) {
    return { success: false, error: 'Tipe MIME file ditolak oleh kebijakan keamanan server.' };
  }

  // Hapus prefix data:...;base64, jika ada
  const cleanedB64 = base64Data.indexOf(',') !== -1 ? base64Data.split(',')[1] : base64Data;
  const decodedBytes = Utilities.base64Decode(cleanedB64);

  // Batas aman ukuran upload via GAS POST (~10MB)
  if (decodedBytes.length > 10 * 1024 * 1024) {
    return { success: false, error: 'Ukuran file melebihi batas maksimal 10 MB.' };
  }

  const safeName = new Date().getTime() + '_' + fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const blob = Utilities.newBlob(decodedBytes, mimeType, safeName);
  const folder = getOrCreateDriveStorageFolder_(folderType);
  const file = folder.createFile(blob);

  // Set agar file bisa dilihat/diunduh melalui link oleh reviewer/pembaca
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const fileId = file.getId();
  const isImage = mimeType.indexOf('image/') === 0;
  const fileUrl = isImage
    ? ('https://lh3.googleusercontent.com/d/' + fileId)
    : ('https://drive.google.com/file/d/' + fileId + '/view');
  const downloadUrl = 'https://drive.google.com/uc?export=download&id=' + fileId;

  appendLog_(user.id, 'UPLOAD_FILE', 'Upload file ke Drive (' + folderType + '): ' + safeName);

  return {
    success: true,
    data: {
      fileId: fileId,
      fileName: safeName,
      url: fileUrl,
      downloadUrl: downloadUrl
    }
  };
}

function getOrCreateDriveStorageFolder_(subFolderName) {
  const allowedSub = ['manuscripts', 'published_pdfs', 'plagiarism_reports', 'reviews', 'cms_assets', 'payment_proofs'];
  const targetSub = allowedSub.indexOf(subFolderName) !== -1 ? subFolderName : 'manuscripts';

  // 1. Coba gunakan folder ID spesifik hanya jika akun eksekutor memiliki akses OWNER / EDIT
  if (typeof DRIVE_ROOT_FOLDER_ID !== 'undefined' && DRIVE_ROOT_FOLDER_ID) {
    try {
      const boundFolder = DriveApp.getFolderById(DRIVE_ROOT_FOLDER_ID);
      const me = Session.getEffectiveUser().getEmail();
      const access = me ? boundFolder.getAccess(me) : DriveApp.Permission.NONE;
      if (access === DriveApp.Permission.OWNER || access === DriveApp.Permission.EDIT) {
        const subIter = boundFolder.getFoldersByName(targetSub);
        if (subIter.hasNext()) return subIter.next();
        return boundFolder.createFolder(targetSub);
      }
    } catch (e) {
      // Fallback ke My Drive pemilik script jika folder ID hanya Viewer / akses ditolak
    }
  }

  // 2. Fallback: buat/gunakan OJS_SI_UNINDRA_STORAGE di My Drive pemilik script
  const rootIter = DriveApp.getFoldersByName(DRIVE_ROOT_FOLDER_NAME);
  const rootFolder = rootIter.hasNext()
    ? rootIter.next()
    : DriveApp.createFolder(DRIVE_ROOT_FOLDER_NAME);

  const subIter = rootFolder.getFoldersByName(targetSub);
  return subIter.hasNext() ? subIter.next() : rootFolder.createFolder(targetSub);
}

// ============================================================================
// 12. SPREADSHEET HELPER UTILITIES
// ============================================================================

function getSheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(name);
  }
  const expectedHeaders = SCHEMA[name];
  if (sheet && expectedHeaders && sheet.getLastRow() >= 1) {
    const lastCol = sheet.getLastColumn();
    if (lastCol < expectedHeaders.length) {
      const missing = expectedHeaders.slice(lastCol);
      sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
    }
  }
  return sheet;
}

function sheetToObjects_(sheet) {
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0];
  const results = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    // Lewati baris kosong total
    if (row.every(function (cell) { return cell === '' || cell === null; })) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      const val = row[j];
      obj[headers[j]] = (val instanceof Date) ? val.toISOString() : val;
    }
    results.push(obj);
  }
  return results;
}

function findRowByField_(sheet, fieldName, value) {
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2) return null;

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0];
  const colIdx = headers.indexOf(fieldName);
  if (colIdx === -1) return null;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][colIdx]) === String(value)) {
      const obj = {};
      headers.forEach(function (h, idx) {
        const val = values[i][idx];
        obj[h] = (val instanceof Date) ? val.toISOString() : val;
      });
      return { rowIndex: i + 1, obj: obj };
    }
  }
  return null;
}

/**
 * Mencegah Spreadsheet Formula Injection (=, +, -, @ di awal sel teks)
 */
function sanitizeCellValue_(val) {
  if (val === undefined || val === null) return '';
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return "'" + val;
  }
  return val;
}

function appendObjectRow_(sheet, headers, obj) {
  const row = headers.map(function (h) {
    return sanitizeCellValue_(obj[h] !== undefined && obj[h] !== null ? obj[h] : '');
  });
  sheet.appendRow(row);
}

function updateObjectRow_(sheet, headers, rowIndex, obj) {
  const row = headers.map(function (h) {
    return sanitizeCellValue_(obj[h] !== undefined && obj[h] !== null ? obj[h] : '');
  });
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([row]);
}

function findUserById_(id) {
  const found = findRowByField_(getSheet_(SHEETS.USERS), 'id', id);
  return found ? found.obj : null;
}

function appendLog_(userId, action, details) {
  try {
    const sheet = getSheet_(SHEETS.LOGS);
    appendObjectRow_(sheet, SCHEMA.Logs, {
      id: generateId_('LOG'),
      user_id: userId,
      action: action,
      details: details,
      timestamp: new Date().toISOString()
    });
  } catch (e) {
    // Jangan ganggu proses utama jika log gagal ditulis
  }
}

// ============================================================================
// 13. NOTIFIKASI EMAIL (MailApp) & BOT TELEGRAM
// ============================================================================

function sanitizePublicConfig_(config) {
  const copy = Object.assign({}, config || {});
  delete copy.telegram_bot_token;
  delete copy.telegram_chat_id;
  return copy;
}

function escapeHtmlServer_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeTelegram_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getCoordinatorNotificationEmails_() {
  const emails = {};
  emails[SYSTEM_SENDER_EMAIL] = true;
  try {
    const users = sheetToObjects_(getSheet_(SHEETS.USERS));
    users.forEach(function (u) {
      const role = String(u.role || '').toLowerCase();
      const status = String(u.status || 'active').toLowerCase();
      const em = String(u.email || '').trim();
      if (status === 'active' && role === 'managing_editor' && em.indexOf('@') !== -1) {
        emails[em.toLowerCase()] = true;
      }
    });
    // Fallback jika belum ada akun managing_editor aktif
    if (Object.keys(emails).length <= 1) {
      users.forEach(function (u) {
        const role = String(u.role || '').toLowerCase();
        const status = String(u.status || 'active').toLowerCase();
        const em = String(u.email || '').trim();
        if (status === 'active' && ['kaprodi', 'sekprodi', 'superadmin'].indexOf(role) !== -1 && em.indexOf('@') !== -1) {
          emails[em.toLowerCase()] = true;
        }
      });
    }
  } catch (e) {
    Logger.log('Gagal mengambil email Koordinator Editor: ' + e);
  }
  return Object.keys(emails);
}

function getManagerNotificationEmails_() {
  const emails = {};
  emails[SYSTEM_SENDER_EMAIL] = true;
  try {
    const users = sheetToObjects_(getSheet_(SHEETS.USERS));
    users.forEach(function (u) {
      const role = String(u.role || '').toLowerCase();
      const status = String(u.status || 'active').toLowerCase();
      const em = String(u.email || '').trim();
      if (status === 'active' && ['kaprodi', 'sekprodi', 'superadmin', 'managing_editor', 'editor'].indexOf(role) !== -1 && em.indexOf('@') !== -1) {
        emails[em.toLowerCase()] = true;
      }
    });
  } catch (e) {
    Logger.log('Gagal mengambil daftar email pengelola: ' + e);
  }
  return Object.keys(emails);
}

function wrapEmailTemplate_(title, bodyHtml) {
  return (
    '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">' +
    '<div style="background:#0F2C59;color:#ffffff;padding:18px 24px;">' +
    '<div style="font-size:12px;color:#fbbf24;font-weight:bold;letter-spacing:0.5px;">SEMNAS RISTEK 2027 &bull; PRODI SI UNINDRA</div>' +
    '<div style="font-size:17px;font-weight:bold;margin-top:4px;">' + escapeHtmlServer_(title) + '</div>' +
    '</div>' +
    '<div style="padding:22px 24px;color:#1e293b;font-size:14px;line-height:1.6;">' + bodyHtml + '</div>' +
    '<div style="background:#f8fafc;padding:14px 24px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">' +
    'Dikirim otomatis oleh Sistem OJS Semnas Ristek SI UNINDRA (' + APP_PUBLIC_URL + '). Balas email ini untuk menghubungi pengelola (' + SYSTEM_SENDER_EMAIL + ').' +
    '</div></div>'
  );
}

function sendHtmlEmailSafe_(recipients, subject, bodyHtml) {
  try {
    const list = Array.isArray(recipients) ? recipients : [recipients];
    const clean = list
      .map(function (e) { return String(e || '').trim(); })
      .filter(function (e) { return e.indexOf('@') !== -1; });
    if (!clean.length) return;

    MailApp.sendEmail({
      to: clean.join(','),
      subject: '[SEMNAS RISTEK 2027] ' + subject,
      htmlBody: wrapEmailTemplate_(subject, bodyHtml),
      name: 'OJS Semnas Ristek SI UNINDRA',
      replyTo: SYSTEM_SENDER_EMAIL
    });
  } catch (err) {
    Logger.log('sendHtmlEmailSafe_ error: ' + err);
  }
}

function sendTelegramSafe_(htmlMessage) {
  try {
    const config = getCmsConfigMap_();
    const props = PropertiesService.getScriptProperties();
    const botToken = String(config.telegram_bot_token || props.getProperty('TELEGRAM_BOT_TOKEN') || '').trim();
    const chatId = String(config.telegram_chat_id || props.getProperty('TELEGRAM_CHAT_ID') || '').trim();
    if (!botToken || !chatId) return;

    UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        chat_id: chatId,
        text: htmlMessage,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }),
      muteHttpExceptions: true
    });
  } catch (err) {
    Logger.log('sendTelegramSafe_ error: ' + err);
  }
}

/**
 * Jalankan fungsi ini dari Apps Script Editor untuk memicu izin MailApp & UrlFetchApp
 * sekaligus menguji pengiriman email ke pengelola & notifikasi Telegram.
 */
function testEmailDanTelegram() {
  // Panggil UrlFetchApp secara langsung agar Apps Script memunculkan popup izin script.external_request
  UrlFetchApp.fetch('https://api.telegram.org', { muteHttpExceptions: true });
  const managers = getManagerNotificationEmails_();
  MailApp.sendEmail({
    to: SYSTEM_SENDER_EMAIL,
    subject: '[TEST] Koneksi Email OJS SEMNAS RISTEK 2027 Aktif',
    htmlBody: wrapEmailTemplate_(
      'Uji Coba Notifikasi Email Berhasil',
      '<p>Email notifikasi OJS <strong>SEMNAS RISTEK 2027</strong> aktif.</p><p>Daftar penerima pengelola saat ini: <strong>' + escapeHtmlServer_(managers.join(', ')) + '</strong></p>'
    ),
    name: 'OJS Semnas Ristek SI UNINDRA',
    replyTo: SYSTEM_SENDER_EMAIL
  });
  sendTelegramSafe_('🔔 <b>TES NOTIFIKASI OJS SEMNAS RISTEK 2027</b>\nKoneksi Google Apps Script &amp; Bot Telegram sudah aktif!');
  Logger.log('Tes email terkirim ke ' + SYSTEM_SENDER_EMAIL + '. Pengelola: ' + managers.join(', '));
}

/**
 * Jalankan fungsi ini dari Apps Script Editor untuk memicu izin penuh Google Drive (DriveApp)
 * dan memastikan folder OJS_SI_UNINDRA_STORAGE bisa ditulis oleh script.
 */
function testIzinDrive() {
  const me = Session.getEffectiveUser().getEmail();
  Logger.log('Akun eksekutor: ' + me);
  try {
    const bound = DriveApp.getFolderById(DRIVE_ROOT_FOLDER_ID);
    const owner = bound.getOwner() ? bound.getOwner().getEmail() : 'unknown';
    const access = me ? bound.getAccess(me) : 'unknown';
    Logger.log('Folder target ID ' + DRIVE_ROOT_FOLDER_ID + ' -> Owner: ' + owner + ', Akses Anda: ' + access);
  } catch (e) {
    Logger.log('Info cek bound folder: ' + e);
  }

  const folder = getOrCreateDriveStorageFolder_('manuscripts');
  const testFile = folder.createFile('__test_izin_drive__.txt', 'OK', MimeType.PLAIN_TEXT);
  testFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  testFile.setTrashed(true);
  getOrCreateDriveStorageFolder_('payment_proofs');
  Logger.log('Izin DriveApp penuh AKTIF! Folder upload: ' + folder.getName() + ' (ID: ' + folder.getId() + ')');
}

/**
 * Jalankan fungsi ini dari Apps Script Editor untuk membuat 6 akun Panitia/Editor+Reviewer.
 * Role 'editor' otomatis memiliki hak akses Editor sekaligus Reviewer di sistem OJS.
 */
function seedCommitteeEditors() {
  ensureSecuritySecrets_();
  const sheet = getSheet_(SHEETS.USERS);
  const existingUsers = sheetToObjects_(sheet);
  const existingMap = {};
  existingUsers.forEach(function (u) {
    existingMap[String(u.username || '').toLowerCase()] = true;
    existingMap[String(u.email || '').toLowerCase()] = true;
  });

  const now = new Date().toISOString();
  const defaultPwd = hashPassword_(deriveTransportPasswordServer_('UnindraSI2026!'));
  const editors = [
    { id: 'USR-EDT-001', username: 'sekar.ageng', full_name: 'Sekar Ageng Pratiwi, S.T., M.M.S.I.', email: 'sekarageng.p@gmail.com', alt_email: 'sekar.agengpratiwi@unindra.ac.id' },
    { id: 'USR-EDT-002', username: 'asep.sumantri', full_name: 'Asep Sumantri, M.Kom.', email: 'asep.sumantri@unindra.ac.id', alt_email: 'asepsumantri@ymail.com' },
    { id: 'USR-EDT-003', username: 'rina.mayanti', full_name: 'Rina Mayanti, S.T., M.M.S.I.', email: 'rinamayanti16@gmail.com', alt_email: 'rina.mayanti@unindra.ac.id' },
    { id: 'USR-EDT-004', username: 'syifa.afidah', full_name: 'Syifa Afidah Nurul Arifin, M.Pd.', email: 'syifa.afidah@unindra.ac.id', alt_email: '' },
    { id: 'USR-EDT-005', username: 'syukriyansyah', full_name: 'Syukriyansyah, S.Pd., M.Kom.', email: 'syukrieyansyah@gmail.com', alt_email: '' },
    { id: 'USR-EDT-006', username: 'octsa.khairus', full_name: 'Octsa Khairus Praharsyarendra, S.Kom., M.M.', email: 'octsarndr@gmail.com', alt_email: '' }
  ];

  let added = 0;
  let emailed = 0;
  editors.forEach(function (ed) {
    if (!existingMap[ed.username] && !existingMap[ed.email]) {
      appendObjectRow_(sheet, SCHEMA.Users, {
        id: ed.id,
        username: ed.username,
        password_hash: defaultPwd,
        full_name: ed.full_name,
        email: ed.email,
        affiliation: 'Program Studi Sistem Informasi - UNINDRA',
        role: 'editor',
        nidn_or_orcid: '',
        status: 'active',
        created_at: now
      });
      added++;
    }

    const recipients = [ed.email];
    if (ed.alt_email) recipients.push(ed.alt_email);
    sendHtmlEmailSafe_(
      recipients,
      'Informasi Akun Editor & Reviewer OJS SEMNAS RISTEK 2027',
      '<p>Yth. <strong>' + escapeHtmlServer_(ed.full_name) + '</strong>,</p>' +
      '<p>Akun Anda sebagai <strong>Editor &amp; Reviewer</strong> pada sistem OJS <strong>SEMNAS RISTEK 2027 Prodi Sistem Informasi UNINDRA</strong> telah aktif. Berikut detail login Anda:</p>' +
      '<ul>' +
      '<li>URL Login: <a href="' + APP_PUBLIC_URL + '/dashboard.html">' + APP_PUBLIC_URL + '/dashboard.html</a></li>' +
      '<li>Username: <strong>' + escapeHtmlServer_(ed.username) + '</strong></li>' +
      '<li>Email Terdaftar: <strong>' + escapeHtmlServer_(ed.email) + '</strong></li>' +
      '<li>Password Awal: <strong>UnindraSI2026!</strong></li>' +
      '<li>Peran: <strong>Editor + Reviewer</strong></li>' +
      '</ul>' +
      '<p>Demi keamanan, silakan segera mengganti password Anda setelah login melalui menu <strong>Profil &amp; Keamanan</strong>.</p>'
    );
    emailed++;
  });

  appendLog_('SYSTEM', 'SEED_COMMITTEE_EDITORS', 'Menambahkan ' + added + ' akun Editor+Reviewer dan mengirim ' + emailed + ' email info login.');
  Logger.log('seedCommitteeEditors() selesai. Akun ditambahkan: ' + added + ', Email terkirim: ' + emailed);
  return { success: true, added: added, emailed: emailed };
}

/**
 * Jalankan fungsi ini dari Apps Script Editor untuk membuat 12 akun Editor kelas paralel
 * dan langsung mengirim email kredensial login ke masing-masing email terdaftar.
 */
function seedParallelEditors() {
  ensureSecuritySecrets_();
  const sheet = getSheet_(SHEETS.USERS);
  const existingUsers = sheetToObjects_(sheet);
  const existingMap = {};
  existingUsers.forEach(function (u) {
    existingMap[String(u.username || '').toLowerCase()] = true;
    existingMap[String(u.email || '').toLowerCase()] = true;
  });

  const now = new Date().toISOString();
  const defaultPwd = hashPassword_(deriveTransportPasswordServer_('UnindraSI2026!'));
  const editors = [
    { id: 'USR-EDT-101', username: 'esa.nur', full_name: 'Esa Nur Aziiz, M.Kom.', email: 'esanur.unindra@gmail.com', sendMail: true },
    { id: 'USR-EDT-102', username: 'muhammad.aziz', full_name: 'Muhammad Aziz Mutaqqin, M.Pd.', email: 'kontak.aziz@gmail.com', sendMail: true },
    { id: 'USR-EDT-103', username: 'deni.si', full_name: 'Deni, S.Pd., M.M.', email: 'dheni7229@gmail.com', sendMail: true },
    { id: 'USR-EDT-104', username: 'hana.cintia', full_name: 'Hana Cintia Ayu R, M.Pd.', email: 'radita.hanna@gmail.com', sendMail: true },
    { id: 'USR-EDT-105', username: 'ahmad.taufik', full_name: 'Ahmad Taufik, M.Kom.', email: 'ahmadtaufik0998@gmail.com', sendMail: true },
    { id: 'USR-EDT-106', username: 'istiqomah.sumadikarta', full_name: 'Istiqomah Sumadikarta, M.Kom.', email: 'istiqomah.sumadikarta@unindra.ac.id', sendMail: false },
    { id: 'USR-EDT-107', username: 'utari.sekar', full_name: 'Utari Sekar Putri, M.Kom.', email: 'utarisekarputri98@gmail.com', sendMail: true },
    { id: 'USR-EDT-108', username: 'syam.gunawan', full_name: 'Syam Gunawan, M.Kom.', email: 'syam.gun@gmail.com', sendMail: true },
    { id: 'USR-EDT-109', username: 'dieni.mulyasari', full_name: 'Dieni Mulyasari, S.T., M.M.', email: 'mulyasari.dieni@gmail.com', sendMail: true },
    { id: 'USR-EDT-110', username: 'aprilianti.putri', full_name: 'Aprilianti Putri, M.Kom.', email: 'tjokroaprilianti@gmail.com', sendMail: true },
    { id: 'USR-EDT-111', username: 'dery.satya', full_name: 'Dery Satya Pramdhana, M.Kom.', email: 'derysatya@gmail.com', sendMail: true },
    { id: 'USR-EDT-112', username: 'niken.harsanti', full_name: 'Niken Harsanti, M.Kom.', email: 'tazkianiken@gmail.com', sendMail: true }
  ];

  let added = 0;
  let emailed = 0;
  editors.forEach(function (ed) {
    if (!existingMap[ed.username] && !existingMap[ed.email]) {
      appendObjectRow_(sheet, SCHEMA.Users, {
        id: ed.id,
        username: ed.username,
        password_hash: defaultPwd,
        full_name: ed.full_name,
        email: ed.email,
        affiliation: 'Program Studi Sistem Informasi - UNINDRA',
        role: 'editor',
        nidn_or_orcid: '',
        status: 'active',
        created_at: now
      });
      added++;
    }

    if (ed.sendMail) {
      sendHtmlEmailSafe_(
        ed.email,
        'Informasi Akun Editor OJS SEMNAS RISTEK 2027',
        '<p>Yth. <strong>' + escapeHtmlServer_(ed.full_name) + '</strong>,</p>' +
        '<p>Akun Anda sebagai <strong>Editor</strong> pada sistem OJS <strong>SEMNAS RISTEK 2027 Prodi Sistem Informasi UNINDRA</strong> telah aktif. Berikut detail login Anda:</p>' +
        '<ul>' +
        '<li>URL Login: <a href="' + APP_PUBLIC_URL + '/dashboard.html">' + APP_PUBLIC_URL + '/dashboard.html</a></li>' +
        '<li>Username: <strong>' + escapeHtmlServer_(ed.username) + '</strong></li>' +
        '<li>Email Terdaftar: <strong>' + escapeHtmlServer_(ed.email) + '</strong></li>' +
        '<li>Password Awal: <strong>UnindraSI2026!</strong></li>' +
        '<li>Peran: <strong>Editor</strong></li>' +
        '</ul>' +
        '<p>Demi keamanan, silakan segera mengganti password Anda setelah login melalui menu <strong>Profil &amp; Keamanan</strong>.</p>'
      );
      emailed++;
    }
  });

  appendLog_('SYSTEM', 'SEED_PARALLEL_EDITORS', 'Menambahkan ' + added + ' akun Editor dan mengirim ' + emailed + ' email info login.');
  Logger.log('seedParallelEditors() selesai. Akun ditambahkan: ' + added + ', Email terkirim: ' + emailed);
  return { success: true, added: added, emailed: emailed };
}

/**
 * Jalankan fungsi ini dari Apps Script Editor untuk mengganti email Bu Intan Mutia
 * di sheet Users menjadi as.syifaraa@gmail.com.
 */
function updateEmailBuIntan() {
  const sheet = getSheet_(SHEETS.USERS);
  const users = sheetToObjects_(sheet);
  let updated = 0;

  users.forEach(function (u, idx) {
    const uname = String(u.username || '').trim().toLowerCase();
    if (u.id === 'USR-REV-008' || uname === 'rev.intanmutia') {
      updateObjectRow_(sheet, SCHEMA.Users, idx + 2, Object.assign({}, u, {
        email: 'as.syifaraa@gmail.com'
      }));
      updated++;
    }
  });

  appendLog_('SYSTEM', 'UPDATE_USER_EMAIL', 'Memperbarui email Bu Intan Mutia -> as.syifaraa@gmail.com (' + updated + ')');
  Logger.log('updateEmailBuIntan() selesai. Diperbarui: ' + updated);
  return { success: true, updated: updated };
}

/**
 * Jalankan fungsi ini dari Apps Script Editor untuk memastikan role Koordinator Editor
 * (Bu Syifa & Pak Syukri -> managing_editor) aktif di sheet Users.
 */
function updateRolesKoordinator() {
  const sheet = getSheet_(SHEETS.USERS);
  const users = sheetToObjects_(sheet);
  const targetUsernames = ['syifa.afidah', 'syukriyansyah'];
  const targetEmails = ['syifa.afidah@unindra.ac.id', 'syukrieyansyah@gmail.com'];
  let updated = 0;

  users.forEach(function (u, idx) {
    const uname = String(u.username || '').trim().toLowerCase();
    const uemail = String(u.email || '').trim().toLowerCase();
    if (targetUsernames.indexOf(uname) !== -1 || targetEmails.indexOf(uemail) !== -1) {
      if (u.role !== 'managing_editor') {
        updateObjectRow_(sheet, SCHEMA.Users, idx + 2, Object.assign({}, u, {
          role: 'managing_editor'
        }));
        updated++;
      }
    }
  });

  appendLog_('SYSTEM', 'UPDATE_COORDINATOR_ROLES', 'Memperbarui role Koordinator Editor (Bu Syifa & Pak Syukri): ' + updated);
  Logger.log('updateRolesKoordinator() selesai. Diperbarui: ' + updated);
  return { success: true, updated: updated };
}

function generateId_(prefix) {
  const ts = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return prefix + '-' + ts + '-' + rand;
}

function bytesToHex_(bytes) {
  return bytes.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}
