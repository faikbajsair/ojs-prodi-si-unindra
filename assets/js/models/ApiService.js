import { APP_CONFIG, ADMIN_ROLES, EDITORIAL_ROLES } from '../config.js';
import { getInitialDemoDatabase } from './SeedDemoStore.js';

/**
 * Layer komunikasi API terpadu ke Google Apps Script Web App (`doGet` & `doPost`).
 * - Menggunakan POST `text/plain;charset=utf-8` agar bebas masalah CORS preflight di GAS.
 * - Jika `APP_CONFIG.GAS_WEB_APP_URL` kosong, otomatis menggunakan Demo LocalStorage Engine
 *   yang meniru persis perilaku backend GAS.
 */
export class ApiService {
  static isDemoMode() {
    return !APP_CONFIG.GAS_WEB_APP_URL || APP_CONFIG.GAS_WEB_APP_URL.trim() === '';
  }

  static getToken() {
    return (
      localStorage.getItem(APP_CONFIG.STORAGE_KEYS.TOKEN) ||
      sessionStorage.getItem(APP_CONFIG.STORAGE_KEYS.TOKEN) ||
      ''
    );
  }

  /**
   * Kirim request ke GAS (atau Demo Engine)
   */
  static async post(action, payload = {}) {
    if (this.isDemoMode()) {
      return this._handleDemoRequest(action, payload);
    }

    const body = JSON.stringify({
      action,
      token: this.getToken(),
      payload
    });

    const response = await fetch(APP_CONFIG.GAS_WEB_APP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body,
      redirect: 'follow'
    });

    if (!response.ok) {
      throw new Error(`Gagal menghubungi server GAS (HTTP ${response.status}).`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Terjadi kesalahan pada server.');
    }
    return result;
  }

  static async get(action, params = {}) {
    if (this.isDemoMode()) {
      return this._handleDemoRequest(action, params);
    }

    const url = new URL(APP_CONFIG.GAS_WEB_APP_URL);
    url.searchParams.set('action', action);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    });

    const response = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'follow'
    });

    if (!response.ok) {
      throw new Error(`Gagal memuat data dari GAS (HTTP ${response.status}).`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Gagal memuat data.');
    }
    return result;
  }

  // ==========================================================================
  // DEMO LOCALSTORAGE ENGINE (Identik dengan Code.gs)
  // ==========================================================================

  static _loadDemoDb() {
    const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.DEMO_DB);
    if (!raw) {
      const seed = getInitialDemoDatabase();
      localStorage.setItem(APP_CONFIG.STORAGE_KEYS.DEMO_DB, JSON.stringify(seed));
      return seed;
    }
    try {
      return JSON.parse(raw);
    } catch {
      const seed = getInitialDemoDatabase();
      localStorage.setItem(APP_CONFIG.STORAGE_KEYS.DEMO_DB, JSON.stringify(seed));
      return seed;
    }
  }

  static _saveDemoDb(db) {
    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.DEMO_DB, JSON.stringify(db));
  }

  static _sanitizeUser(u) {
    if (!u) return null;
    const { password_plain_demo, password_hash, ...safe } = u;
    return safe;
  }

  static _getDemoUserByToken(db) {
    const token = this.getToken();
    if (!token || !token.startsWith('DEMO_TOKEN::')) {
      throw new Error('Sesi tidak valid. Silakan login kembali.');
    }
    const userId = token.replace('DEMO_TOKEN::', '');
    const user = db.Users.find((u) => u.id === userId && u.status === 'active');
    if (!user) throw new Error('Sesi berakhir atau akun dinonaktifkan.');
    return user;
  }

  static _demoId(prefix) {
    return `${prefix}-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
  }

  static _appendDemoLog(db, userId, action, details) {
    db.Logs.push({
      id: this._demoId('LOG'),
      user_id: userId,
      action,
      details,
      timestamp: new Date().toISOString()
    });
  }

  static async _handleDemoRequest(action, payload = {}) {
    // Simulasi latency kecil agar UI loading state terasa natural
    await new Promise((r) => setTimeout(r, 120));
    const db = this._loadDemoDb();
    const now = new Date().toISOString();

    switch (action) {
      case 'getConfig':
        return { success: true, data: db.CMS_Config };

      case 'getPublicData': {
        const userMap = Object.fromEntries(db.Users.map((u) => [u.id, this._sanitizeUser(u)]));
        const issues = db.Issues.filter((i) => i.status === 'published').sort((a, b) =>
          String(b.published_at || '').localeCompare(String(a.published_at || ''))
        );
        const articles = db.Submissions.filter((s) => s.status === 'published')
          .map((s) => {
            const author = userMap[s.author_id] || {};
            const issue = issues.find((i) => i.id === s.issue_id);
            return {
              id: s.id,
              issue_id: s.issue_id,
              issue_label: issue ? `Vol. ${issue.volume} No. ${issue.number} (${issue.year})` : '',
              volume: issue ? issue.volume : '',
              number: issue ? issue.number : '',
              year: issue ? issue.year : '',
              author_id: s.author_id,
              author_name: author.full_name || 'Penulis Terdaftar',
              author_affiliation: author.affiliation || '',
              author_orcid: author.nidn_or_orcid || '',
              title: s.title,
              abstract: s.abstract,
              keywords: s.keywords,
              file_published_pdf_url: s.file_published_pdf_url || s.file_manuscript_url,
              doi: s.doi,
              pages: s.pages,
              published_at: (issue && issue.published_at) || s.updated_at,
              created_at: s.created_at
            };
          })
          .sort((a, b) => String(b.published_at || '').localeCompare(String(a.published_at || '')));

        const editorialTeam = db.Users.filter(
          (u) => u.status === 'active' && ['kaprodi', 'sekprodi', 'editor', 'reviewer'].includes(u.role)
        ).map((u) => this._sanitizeUser(u));

        return {
          success: true,
          data: { config: db.CMS_Config, issues, articles, editorialTeam }
        };
      }

      case 'login': {
        const idf = String(payload.username || '').trim().toLowerCase();
        const pwd = String(payload.password || '');
        const user = db.Users.find(
          (u) => u.username.toLowerCase() === idf || u.email.toLowerCase() === idf
        );
        if (!user || user.password_plain_demo !== pwd) {
          throw new Error('Username atau password salah.');
        }
        if (user.status !== 'active') {
          throw new Error('Akun Anda sedang dinonaktifkan.');
        }
        this._appendDemoLog(db, user.id, 'LOGIN', `User ${user.username} login (Demo Mode).`);
        this._saveDemoDb(db);
        return {
          success: true,
          token: `DEMO_TOKEN::${user.id}`,
          user: this._sanitizeUser(user)
        };
      }

      case 'register': {
        const username = String(payload.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
        const email = String(payload.email || '').trim().toLowerCase();
        const password = String(payload.password || '');
        const fullName = String(payload.full_name || '').trim();
        if (!username || username.length < 4) throw new Error('Username minimal 4 karakter.');
        if (!password || password.length < 6) throw new Error('Password minimal 6 karakter.');
        if (!fullName || !email) throw new Error('Nama lengkap dan email wajib diisi.');
        if (db.Users.some((u) => u.username.toLowerCase() === username || u.email.toLowerCase() === email)) {
          throw new Error('Username atau email sudah terdaftar.');
        }
        const safeRole = payload.role === 'reviewer' ? 'reviewer' : 'author';
        const newUser = {
          id: this._demoId('USR'),
          username,
          password_plain_demo: password,
          full_name: fullName,
          email,
          affiliation: payload.affiliation || 'Universitas Indraprasta PGRI (UNINDRA)',
          role: safeRole,
          nidn_or_orcid: payload.nidn_or_orcid || '',
          status: 'active',
          created_at: now
        };
        db.Users.push(newUser);
        this._appendDemoLog(db, newUser.id, 'REGISTER', `Registrasi mandiri (${safeRole}): ${username}`);
        this._saveDemoDb(db);
        return {
          success: true,
          token: `DEMO_TOKEN::${newUser.id}`,
          user: this._sanitizeUser(newUser),
          message: 'Registrasi berhasil!'
        };
      }

      case 'verifySession': {
        const u = this._getDemoUserByToken(db);
        return { success: true, user: this._sanitizeUser(u) };
      }

      case 'getDashboardData': {
        const currentUser = this._getDemoUserByToken(db);
        const allUsers = db.Users.map((u) => this._sanitizeUser(u));
        const userMap = Object.fromEntries(allUsers.map((u) => [u.id, u]));
        const isEditorial = EDITORIAL_ROLES.includes(currentUser.role);
        const isAdmin = ADMIN_ROLES.includes(currentUser.role);

        let submissions = [];
        if (isEditorial) {
          submissions = db.Submissions.map((s) => {
            const author = userMap[s.author_id] || {};
            const subReviews = db.Reviews.filter((r) => r.submission_id === s.id).map((r) => ({
              ...r,
              reviewer_name: (userMap[r.reviewer_id] && userMap[r.reviewer_id].full_name) || 'Reviewer'
            }));
            return {
              ...s,
              author_name: author.full_name || 'Penulis',
              author_email: author.email || '',
              author_affiliation: author.affiliation || '',
              reviews: subReviews
            };
          });
        } else if (currentUser.role === 'author') {
          submissions = db.Submissions.filter((s) => s.author_id === currentUser.id).map((s) => ({
            ...s,
            author_name: currentUser.full_name,
            author_affiliation: currentUser.affiliation,
            reviews: db.Reviews.filter((r) => r.submission_id === s.id && r.status === 'completed').map((r, idx) => ({
              id: r.id,
              reviewer_alias: `Reviewer #${idx + 1}`,
              recommendation: r.recommendation,
              comments_to_author: r.comments_to_author,
              review_file_url: r.review_file_url,
              reviewed_at: r.reviewed_at
            }))
          }));
        }

        let reviews = [];
        if (currentUser.role === 'reviewer' || isEditorial) {
          const relevant = isEditorial
            ? db.Reviews
            : db.Reviews.filter((r) => r.reviewer_id === currentUser.id);
          reviews = relevant.map((r) => {
            const sub = db.Submissions.find((s) => s.id === r.submission_id) || {};
            const revUser = userMap[r.reviewer_id] || {};
            return {
              ...r,
              reviewer_name: revUser.full_name || 'Reviewer',
              manuscript_title: sub.title || '-',
              manuscript_abstract: sub.abstract || '-',
              manuscript_keywords: sub.keywords || '-',
              manuscript_file_url: sub.file_manuscript_url || '',
              manuscript_status: sub.status || ''
            };
          });
        }

        const reviewers = isEditorial
          ? allUsers.filter((u) => u.status === 'active' && ['reviewer', 'editor', 'kaprodi', 'sekprodi'].includes(u.role))
          : [];

        const stats = {
          total_submissions: db.Submissions.length,
          under_review: db.Submissions.filter((s) => s.status === 'under_review').length,
          accepted: db.Submissions.filter((s) => s.status === 'accepted').length,
          published: db.Submissions.filter((s) => s.status === 'published').length,
          total_users: allUsers.length,
          total_issues: db.Issues.length
        };

        return {
          success: true,
          data: {
            user: this._sanitizeUser(currentUser),
            config: db.CMS_Config,
            stats,
            issues: db.Issues,
            submissions,
            reviews,
            reviewers,
            users: isAdmin ? allUsers : [],
            logs: isAdmin ? [...db.Logs].slice(-30).reverse() : []
          }
        };
      }

      case 'uploadFile': {
        this._getDemoUserByToken(db);
        const isImg = String(payload.mimeType || '').startsWith('image/');
        // Untuk logo/gambar di Demo Mode, simpan langsung Data URL agar preview & CMS bekerja nyata!
        const url = isImg
          ? payload.base64Data
          : `https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf?file=${encodeURIComponent(payload.fileName || 'naskah.pdf')}`;
        return {
          success: true,
          data: {
            fileId: this._demoId('DRV'),
            fileName: payload.fileName || 'file',
            url,
            downloadUrl: url
          }
        };
      }

      case 'createSubmission': {
        const user = this._getDemoUserByToken(db);
        if (!payload.title || !payload.abstract || !payload.keywords) {
          throw new Error('Judul, Abstrak, dan Kata Kunci wajib diisi.');
        }
        const sub = {
          id: this._demoId('SUB'),
          issue_id: '',
          author_id: user.id,
          title: payload.title.trim(),
          abstract: payload.abstract.trim(),
          keywords: payload.keywords.trim(),
          file_manuscript_url: payload.file_manuscript_url || '',
          file_published_pdf_url: '',
          plagiarism_score: '',
          status: 'submitted',
          doi: '',
          pages: '',
          created_at: now,
          updated_at: now
        };
        db.Submissions.unshift(sub);
        this._appendDemoLog(db, user.id, 'CREATE_SUBMISSION', `Submit naskah baru: ${sub.id}`);
        this._saveDemoDb(db);
        return { success: true, data: sub, message: 'Naskah berhasil disubmit ke redaksi!' };
      }

      case 'submitRevision': {
        const user = this._getDemoUserByToken(db);
        const sub = db.Submissions.find((s) => s.id === payload.id);
        if (!sub) throw new Error('Naskah tidak ditemukan.');
        if (sub.author_id !== user.id && !EDITORIAL_ROLES.includes(user.role)) {
          throw new Error('Tidak memiliki izin merevisi naskah ini.');
        }
        if (payload.title) sub.title = payload.title.trim();
        if (payload.abstract) sub.abstract = payload.abstract.trim();
        if (payload.keywords) sub.keywords = payload.keywords.trim();
        if (payload.file_manuscript_url) sub.file_manuscript_url = payload.file_manuscript_url;
        sub.status = 'under_review';
        sub.updated_at = now;
        this._appendDemoLog(db, user.id, 'SUBMIT_REVISION', `Revisi diunggah untuk ${sub.id}`);
        this._saveDemoDb(db);
        return { success: true, message: 'Naskah revisi berhasil dikirim ke Editor.' };
      }

      case 'updateSubmission': {
        const user = this._getDemoUserByToken(db);
        if (!EDITORIAL_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const sub = db.Submissions.find((s) => s.id === payload.id);
        if (!sub) throw new Error('Naskah tidak ditemukan.');
        ['issue_id', 'plagiarism_score', 'status', 'file_published_pdf_url', 'doi', 'pages'].forEach((k) => {
          if (payload[k] !== undefined) sub[k] = String(payload[k]);
        });
        if (sub.status === 'published' && !sub.doi) {
          sub.doi = `10.30998/jsi-unindra.${sub.id.toLowerCase()}`;
        }
        sub.updated_at = now;
        this._appendDemoLog(db, user.id, 'UPDATE_SUBMISSION', `Update ${sub.id} -> ${sub.status}`);
        this._saveDemoDb(db);
        return { success: true, data: sub, message: 'Data naskah berhasil diperbarui.' };
      }

      case 'deleteSubmission': {
        const user = this._getDemoUserByToken(db);
        if (!ADMIN_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        db.Submissions = db.Submissions.filter((s) => s.id !== payload.id);
        this._saveDemoDb(db);
        return { success: true, message: 'Naskah berhasil dihapus.' };
      }

      case 'assignReviewer': {
        const user = this._getDemoUserByToken(db);
        if (!EDITORIAL_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const exists = db.Reviews.some(
          (r) => r.submission_id === payload.submission_id && r.reviewer_id === payload.reviewer_id
        );
        if (exists) throw new Error('Reviewer tersebut sudah ditugaskan untuk naskah ini.');
        const rev = {
          id: this._demoId('REV'),
          submission_id: payload.submission_id,
          reviewer_id: payload.reviewer_id,
          recommendation: '',
          comments_to_author: '',
          comments_to_editor: '',
          review_file_url: '',
          status: 'assigned',
          reviewed_at: ''
        };
        db.Reviews.push(rev);
        const sub = db.Submissions.find((s) => s.id === payload.submission_id);
        if (sub) {
          sub.status = 'under_review';
          sub.updated_at = now;
        }
        this._appendDemoLog(db, user.id, 'ASSIGN_REVIEWER', `Tugaskan ${payload.reviewer_id} ke ${payload.submission_id}`);
        this._saveDemoDb(db);
        return { success: true, data: rev, message: 'Reviewer berhasil ditugaskan.' };
      }

      case 'submitReview': {
        const user = this._getDemoUserByToken(db);
        const rev = db.Reviews.find((r) => r.id === payload.id);
        if (!rev) throw new Error('Tugas review tidak ditemukan.');
        if (rev.reviewer_id !== user.id && !EDITORIAL_ROLES.includes(user.role)) {
          throw new Error('Tidak memiliki izin.');
        }
        rev.recommendation = payload.recommendation;
        rev.comments_to_author = payload.comments_to_author;
        rev.comments_to_editor = payload.comments_to_editor || '';
        if (payload.review_file_url) rev.review_file_url = payload.review_file_url;
        rev.status = 'completed';
        rev.reviewed_at = now;
        this._appendDemoLog(db, user.id, 'SUBMIT_REVIEW', `Review ${rev.id} selesai (${rev.recommendation})`);
        this._saveDemoDb(db);
        return { success: true, data: rev, message: 'Review tersimpan! E-Sertifikat Reviewer siap diunduh.' };
      }

      case 'createIssue': {
        const user = this._getDemoUserByToken(db);
        if (!EDITORIAL_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const issue = {
          id: this._demoId('ISS'),
          volume: String(payload.volume || '1'),
          number: String(payload.number || '1'),
          year: String(payload.year || new Date().getFullYear()),
          title: payload.title || `Edisi Vol. ${payload.volume} No. ${payload.number}`,
          cover_url: payload.cover_url || '',
          status: payload.status === 'published' ? 'published' : 'draft',
          published_at: payload.status === 'published' ? now : ''
        };
        db.Issues.unshift(issue);
        this._appendDemoLog(db, user.id, 'CREATE_ISSUE', `Issue baru: Vol ${issue.volume} No ${issue.number}`);
        this._saveDemoDb(db);
        return { success: true, data: issue, message: 'Edisi/Issue baru berhasil dibuat.' };
      }

      case 'updateIssue': {
        const user = this._getDemoUserByToken(db);
        if (!EDITORIAL_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const issue = db.Issues.find((i) => i.id === payload.id);
        if (!issue) throw new Error('Issue tidak ditemukan.');
        ['volume', 'number', 'year', 'title', 'cover_url', 'status'].forEach((k) => {
          if (payload[k] !== undefined) issue[k] = String(payload[k]);
        });
        if (issue.status === 'published' && !issue.published_at) issue.published_at = now;
        this._saveDemoDb(db);
        return { success: true, data: issue, message: 'Issue berhasil diperbarui.' };
      }

      case 'createUser': {
        const admin = this._getDemoUserByToken(db);
        if (!ADMIN_ROLES.includes(admin.role)) throw new Error('Akses ditolak.');
        const username = String(payload.username || '').trim().toLowerCase();
        const email = String(payload.email || '').trim().toLowerCase();
        if (db.Users.some((u) => u.username.toLowerCase() === username || u.email.toLowerCase() === email)) {
          throw new Error('Username atau email sudah digunakan.');
        }
        const u = {
          id: this._demoId('USR'),
          username,
          password_plain_demo: payload.password || 'UnindraSI2026!',
          full_name: payload.full_name,
          email,
          affiliation: payload.affiliation || 'Universitas Indraprasta PGRI (UNINDRA)',
          role: payload.role || 'author',
          nidn_or_orcid: payload.nidn_or_orcid || '',
          status: 'active',
          created_at: now
        };
        db.Users.push(u);
        this._appendDemoLog(db, admin.id, 'CREATE_USER', `Tambah user ${username} (${u.role})`);
        this._saveDemoDb(db);
        return { success: true, data: this._sanitizeUser(u), message: 'Pengguna berhasil ditambahkan.' };
      }

      case 'updateUser': {
        const admin = this._getDemoUserByToken(db);
        if (!ADMIN_ROLES.includes(admin.role)) throw new Error('Akses ditolak.');
        const u = db.Users.find((x) => x.id === payload.id);
        if (!u) throw new Error('Pengguna tidak ditemukan.');
        ['full_name', 'email', 'affiliation', 'role', 'nidn_or_orcid', 'status'].forEach((k) => {
          if (payload[k] !== undefined) u[k] = String(payload[k]);
        });
        if (payload.new_password && payload.new_password.length >= 6) {
          u.password_plain_demo = payload.new_password;
        }
        this._appendDemoLog(db, admin.id, 'UPDATE_USER', `Update user ${u.username}`);
        this._saveDemoDb(db);
        return { success: true, data: this._sanitizeUser(u), message: 'Data pengguna berhasil diperbarui.' };
      }

      case 'updateProfile': {
        const currentUser = this._getDemoUserByToken(db);
        const u = db.Users.find((x) => x.id === currentUser.id);
        if (payload.full_name) u.full_name = payload.full_name;
        if (payload.affiliation !== undefined) u.affiliation = payload.affiliation;
        if (payload.nidn_or_orcid !== undefined) u.nidn_or_orcid = payload.nidn_or_orcid;
        if (payload.new_password && payload.new_password.length >= 6) {
          u.password_plain_demo = payload.new_password;
        }
        this._saveDemoDb(db);
        return { success: true, user: this._sanitizeUser(u), message: 'Profil berhasil diperbarui.' };
      }

      case 'updateCmsConfig': {
        const user = this._getDemoUserByToken(db);
        if (!ADMIN_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        db.CMS_Config = { ...db.CMS_Config, ...payload };
        this._appendDemoLog(db, user.id, 'UPDATE_CMS', 'Memperbarui konfigurasi White-Label CMS.');
        this._saveDemoDb(db);
        return { success: true, data: db.CMS_Config, message: 'Pengaturan White-Label CMS berhasil disimpan!' };
      }

      default:
        throw new Error(`Action tidak dikenal: ${action}`);
    }
  }
}
