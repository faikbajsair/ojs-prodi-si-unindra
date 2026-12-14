import { APP_CONFIG, ADMIN_ROLES, EDITORIAL_ROLES } from '../config.js';
import { SecurityCrypto } from '../utils/SecurityCrypto.js';
import { getInitialDemoDatabase } from './SeedDemoStore.js';

/**
 * Layer komunikasi API terpadu ke Google Apps Script Web App (`doGet` & `doPost`).
 * - Menggunakan POST `text/plain;charset=utf-8` agar bebas masalah CORS preflight di GAS.
 * - Token sesi hanya disimpan di memori runtime (dipulihkan dari AES-256-GCM storage oleh AuthModel).
 * - Jika `APP_CONFIG.GAS_WEB_APP_URL` kosong, otomatis menggunakan Demo Engine Terenkripsi AES-256-GCM + PBKDF2-SHA256.
 */
export class ApiService {
  static _runtimeToken = '';

  static setRuntimeToken(token) {
    this._runtimeToken = String(token || '');
  }

  static getToken() {
    return this._runtimeToken || '';
  }

  static isDemoMode() {
    return !APP_CONFIG.GAS_WEB_APP_URL || APP_CONFIG.GAS_WEB_APP_URL.trim() === '';
  }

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
  // ENCRYPTED DEMO ENGINE (AES-256-GCM Storage + PBKDF2-SHA256 Auth)
  // ==========================================================================

  static async _loadDemoDb() {
    const decrypted = await SecurityCrypto.getSecureItem(APP_CONFIG.STORAGE_KEYS.DEMO_DB, false);
    if (decrypted && Array.isArray(decrypted.Users)) {
      if (!Array.isArray(decrypted.Sessions)) decrypted.Sessions = [];
      if (!Array.isArray(decrypted.ActivePresence)) decrypted.ActivePresence = [];
      if (decrypted.CMS_Config && String(decrypted.CMS_Config.logo_url || '').includes('logo-unindra-default.svg')) {
        decrypted.CMS_Config.logo_url = APP_CONFIG.DEFAULT_CMS.logo_url;
      }
      return decrypted;
    }
    const seed = getInitialDemoDatabase();
    await SecurityCrypto.setSecureItem(APP_CONFIG.STORAGE_KEYS.DEMO_DB, seed, false);
    return seed;
  }

  static async _saveDemoDb(db) {
    await SecurityCrypto.setSecureItem(APP_CONFIG.STORAGE_KEYS.DEMO_DB, db, false);
  }

  static _sanitizeUser(u) {
    if (!u) return null;
    const { password_hash, ...safe } = u;
    return safe;
  }

  static _createDemoSessionToken(db, userId) {
    const rand = crypto.getRandomValues(new Uint8Array(24));
    const token = Array.from(rand, (b) => b.toString(16).padStart(2, '0')).join('');
    db.Sessions = (db.Sessions || []).filter((s) => s.exp > Date.now()).slice(-20);
    db.Sessions.push({
      token,
      userId,
      exp: Date.now() + 24 * 60 * 60 * 1000
    });
    return token;
  }

  static _getDemoUserByToken(db) {
    const token = this.getToken();
    if (!token) throw new Error('Sesi tidak valid. Silakan login kembali.');
    const session = (db.Sessions || []).find(
      (s) => SecurityCrypto.timingSafeEqual(s.token, token) && s.exp > Date.now()
    );
    if (!session) throw new Error('Sesi tidak valid atau telah berakhir. Silakan login kembali.');
    const user = db.Users.find((u) => u.id === session.userId && u.status === 'active');
    if (!user) throw new Error('Akun tidak ditemukan atau sedang dinonaktifkan.');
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

  static _touchDemoPresence(db, user, activityLabel) {
    const nowMs = Date.now();
    db.ActivePresence = (db.ActivePresence || []).filter(
      (p) => p.user_id !== user.id && nowMs - (p.last_seen_ms || 0) <= 30 * 60 * 1000
    );
    db.ActivePresence.unshift({
      user_id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      activity: String(activityLabel || 'Aktif di Dashboard').slice(0, 120),
      last_seen: new Date(nowMs).toISOString(),
      last_seen_ms: nowMs
    });
  }

  static _getDemoActiveUsers(db) {
    const nowMs = Date.now();
    return (db.ActivePresence || [])
      .filter((p) => nowMs - (p.last_seen_ms || 0) <= 30 * 60 * 1000)
      .map((p) => ({
        ...p,
        presence_status: nowMs - (p.last_seen_ms || 0) <= 5 * 60 * 1000 ? 'online' : 'idle'
      }))
      .sort((a, b) => (b.last_seen_ms || 0) - (a.last_seen_ms || 0));
  }

  static _enrichDemoLogs(db, userMap) {
    return [...(db.Logs || [])]
      .slice(-200)
      .reverse()
      .map((l) => {
        const u = userMap[l.user_id] || null;
        return {
          ...l,
          user_name: u
            ? u.full_name
            : l.user_id === 'SYSTEM'
            ? 'Sistem Otomatis'
            : l.user_id === 'SECURITY'
            ? 'Sistem Keamanan'
            : l.user_id,
          username: u ? u.username : String(l.user_id || '').toLowerCase(),
          user_role: u ? u.role : l.user_id === 'SECURITY' ? 'security' : 'system'
        };
      });
  }

  static _computeDemoParticipantQuota(db) {
    const list = db.Participants || [];
    const freeUsed = list.filter(
      (p) => p.is_free_quota === true || p.payment_status === 'lunas_free' || p.status === 'registered_free'
    ).length;
    return {
      free_limit: 50,
      free_used: freeUsed,
      free_remaining: Math.max(0, 50 - freeUsed),
      total_participants: list.length
    };
  }

  static async _handleDemoRequest(action, payload = {}) {
    await new Promise((r) => setTimeout(r, 110));
    const db = await this._loadDemoDb();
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
              file_published_pdf_url: SecurityCrypto.sanitizeUrl(s.file_published_pdf_url || s.file_manuscript_url),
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
          data: {
            config: db.CMS_Config,
            issues,
            articles,
            editorialTeam,
            participantQuota: this._computeDemoParticipantQuota(db)
          }
        };
      }

      case 'login': {
        const idf = String(payload.username || '').trim().toLowerCase();
        const pwdCandidate = String(payload.password || '');
        const user = db.Users.find(
          (u) => u.username.toLowerCase() === idf || u.email.toLowerCase() === idf
        );
        if (!user) {
          throw new Error('Username atau password salah.');
        }
        const valid = await SecurityCrypto.verifyPasswordPBKDF2(pwdCandidate, user.password_hash);
        if (!valid) {
          throw new Error('Username atau password salah.');
        }
        if (user.status !== 'active') {
          throw new Error('Akun Anda sedang dinonaktifkan.');
        }
        const token = this._createDemoSessionToken(db, user.id);
        this._touchDemoPresence(db, user, 'Baru saja masuk (Dashboard)');
        this._appendDemoLog(db, user.id, 'LOGIN', `User ${user.full_name} (${user.username}) berhasil login.`);
        await this._saveDemoDb(db);
        return {
          success: true,
          token,
          user: this._sanitizeUser(user)
        };
      }

      case 'logout': {
        try {
          const user = this._getDemoUserByToken(db);
          db.ActivePresence = (db.ActivePresence || []).filter((p) => p.user_id !== user.id);
          db.Sessions = (db.Sessions || []).filter((s) => s.token !== this.getToken());
          this._appendDemoLog(db, user.id, 'LOGOUT', `User ${user.full_name} (${user.username}) keluar dari sistem.`);
          await this._saveDemoDb(db);
        } catch {
          // ignore
        }
        return { success: true, message: 'Logout berhasil.' };
      }

      case 'heartbeat': {
        const user = this._getDemoUserByToken(db);
        this._touchDemoPresence(db, user, payload.activity || 'Mengakses Dashboard');
        await this._saveDemoDb(db);
        return {
          success: true,
          data: {
            activeUsers: ADMIN_ROLES.includes(user.role) ? this._getDemoActiveUsers(db) : []
          }
        };
      }

      case 'logClientActivity': {
        const user = this._getDemoUserByToken(db);
        const allowed = ['DOWNLOAD_LOA', 'DOWNLOAD_CERT', 'EXPORT_LOGS', 'VIEW_ARTICLE_ADMIN'];
        const act = String(payload.action || '').toUpperCase();
        if (!allowed.includes(act)) throw new Error('Tipe log tidak diizinkan.');
        this._appendDemoLog(db, user.id, act, String(payload.details || '').slice(0, 260));
        await this._saveDemoDb(db);
        return { success: true };
      }

      case 'getActivityLogs': {
        const user = this._getDemoUserByToken(db);
        if (!ADMIN_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const allUsers = db.Users.map((u) => this._sanitizeUser(u));
        const userMap = Object.fromEntries(allUsers.map((u) => [u.id, u]));
        return {
          success: true,
          data: {
            logs: this._enrichDemoLogs(db, userMap),
            activeUsers: this._getDemoActiveUsers(db)
          }
        };
      }

      case 'registerParticipant': {
        db.Participants = db.Participants || [];
        const quotaBefore = this._computeDemoParticipantQuota(db);
        const category = String(payload.category || 'mahasiswa');
        const qualifiesFree = category === 'mahasiswa' && quotaBefore.free_used < 50;
        const quotaSlot = qualifiesFree ? quotaBefore.free_used + 1 : '';
        const proofUrl = payload.file_name
          ? `https://drive.google.com/file/d/DEMO-${Date.now()}/view`
          : '';
        const paymentStatus = qualifiesFree
          ? 'lunas_free'
          : proofUrl
          ? 'menunggu_verifikasi'
          : 'belum_bayar';
        const participant = {
          id: `PRT-DEMO-${Date.now()}`,
          full_name: payload.full_name || 'Peserta',
          email: payload.email || '',
          whatsapp: payload.whatsapp || '',
          affiliation: payload.affiliation || '',
          category,
          payment_proof_url: proofUrl,
          status: qualifiesFree ? 'registered_free' : proofUrl ? 'pending_verification' : 'pending_payment',
          created_at: now,
          is_free_quota: qualifiesFree,
          quota_slot: quotaSlot,
          payment_status: paymentStatus
        };
        db.Participants.push(participant);
        await this._saveDemoDb(db);
        const quotaAfter = this._computeDemoParticipantQuota(db);
        return {
          success: true,
          message: qualifiesFree
            ? `Pendaftaran berhasil! Masuk kuota GRATIS 50 Mahasiswa (Slot #${quotaSlot}/50).`
            : 'Pendaftaran berhasil! Status: Menunggu Pembayaran Rp 50.000 (Mode Demo).',
          participant,
          quota: quotaAfter
        };
      }

      case 'register': {
        const username = String(payload.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
        const email = String(payload.email || '').trim().toLowerCase();
        const derivedPwd = String(payload.password || '');
        const fullName = String(payload.full_name || '').trim();
        if (!username || username.length < 4) throw new Error('Username minimal 4 karakter.');
        if (!derivedPwd) throw new Error('Password tidak valid.');
        if (!fullName || !email) throw new Error('Nama lengkap dan email wajib diisi.');
        if (db.Users.some((u) => u.username.toLowerCase() === username || u.email.toLowerCase() === email)) {
          throw new Error('Username atau email sudah terdaftar.');
        }
        const safeRole = payload.role === 'reviewer' ? 'reviewer' : 'author';
        const passwordHash = await SecurityCrypto.hashPasswordPBKDF2(derivedPwd);
        const newUser = {
          id: this._demoId('USR'),
          username,
          password_hash: passwordHash,
          full_name: fullName,
          email,
          affiliation: payload.affiliation || 'Universitas Indraprasta PGRI (UNINDRA)',
          role: safeRole,
          nidn_or_orcid: payload.nidn_or_orcid || '',
          status: 'active',
          created_at: now
        };
        db.Users.push(newUser);
        const token = this._createDemoSessionToken(db, newUser.id);
        this._appendDemoLog(db, newUser.id, 'REGISTER', `Registrasi mandiri (${safeRole}): ${username}`);
        await this._saveDemoDb(db);
        return {
          success: true,
          token,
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
          ? allUsers.filter((u) => u.status === 'active' && ['reviewer', 'editor', 'managing_editor', 'kaprodi', 'sekprodi'].includes(u.role))
          : [];
        const editors = ['superadmin', 'kaprodi', 'sekprodi', 'managing_editor'].includes(currentUser.role)
          ? allUsers.filter((u) => u.status === 'active' && ['editor', 'managing_editor', 'kaprodi', 'sekprodi'].includes(u.role))
          : [];

        const stats = {
          total_submissions: db.Submissions.length,
          under_review: db.Submissions.filter((s) => s.status === 'under_review').length,
          accepted: db.Submissions.filter((s) => s.status === 'accepted').length,
          published: db.Submissions.filter((s) => s.status === 'published').length,
          total_users: allUsers.length,
          total_issues: db.Issues.length
        };

        this._touchDemoPresence(db, currentUser, 'Membuka Dashboard');
        await this._saveDemoDb(db);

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
            editors,
            participants: isEditorial ? [...(db.Participants || [])].reverse() : [],
            participantQuota: isEditorial ? this._computeDemoParticipantQuota(db) : null,
            users: isAdmin ? allUsers : [],
            logs: isAdmin ? this._enrichDemoLogs(db, userMap) : [],
            activeUsers: isAdmin ? this._getDemoActiveUsers(db) : []
          }
        };
      }

      case 'uploadFile': {
        this._getDemoUserByToken(db);
        const isImg = /^image\/(png|jpeg|webp)$/i.test(String(payload.mimeType || ''));
        const url = isImg
          ? SecurityCrypto.sanitizeUrl(payload.base64Data, true)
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
          file_manuscript_url: SecurityCrypto.sanitizeUrl(payload.file_manuscript_url || ''),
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
        await this._saveDemoDb(db);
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
        if (payload.file_manuscript_url) {
          sub.file_manuscript_url = SecurityCrypto.sanitizeUrl(payload.file_manuscript_url);
        }
        sub.status = 'under_review';
        sub.updated_at = now;
        this._appendDemoLog(db, user.id, 'SUBMIT_REVISION', `Revisi diunggah untuk ${sub.id}`);
        await this._saveDemoDb(db);
        return { success: true, message: 'Naskah revisi berhasil dikirim ke Editor.' };
      }

      case 'updateSubmission': {
        const user = this._getDemoUserByToken(db);
        if (!EDITORIAL_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const sub = db.Submissions.find((s) => s.id === payload.id);
        if (!sub) throw new Error('Naskah tidak ditemukan.');
        ['issue_id', 'plagiarism_score', 'status', 'doi', 'pages'].forEach((k) => {
          if (payload[k] !== undefined) sub[k] = String(payload[k]);
        });
        if (payload.file_published_pdf_url !== undefined) {
          sub.file_published_pdf_url = SecurityCrypto.sanitizeUrl(payload.file_published_pdf_url);
        }
        if (sub.status === 'published' && !sub.doi) {
          sub.doi = `10.30998/semnasristeksi.${sub.id.toLowerCase()}`;
        }
        sub.updated_at = now;
        this._appendDemoLog(db, user.id, 'UPDATE_SUBMISSION', `Update ${sub.id} -> ${sub.status}`);
        await this._saveDemoDb(db);
        return { success: true, data: sub, message: 'Data naskah diperbarui.' };
      }

      case 'uploadPaymentProof': {
        const user = this._getDemoUserByToken(db);
        const sub = db.Submissions.find((s) => s.id === payload.id);
        if (!sub) throw new Error('Naskah tidak ditemukan.');
        if (sub.author_id !== user.id && !EDITORIAL_ROLES.includes(user.role)) {
          throw new Error('Tidak memiliki izin mengunggah bukti bayar.');
        }
        sub.payment_proof_url = `https://drive.google.com/file/d/DEMO-APC-${Date.now()}/view`;
        sub.payment_status = 'menunggu_verifikasi';
        sub.updated_at = now;
        this._appendDemoLog(db, user.id, 'UPLOAD_PAYMENT_PROOF', `Upload bukti bayar APC ${sub.id}`);
        await this._saveDemoDb(db);
        return { success: true, data: sub, message: 'Bukti pembayaran diunggah (Mode Demo).' };
      }

      case 'updateSubmissionPayment': {
        const user = this._getDemoUserByToken(db);
        if (!EDITORIAL_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const sub = db.Submissions.find((s) => s.id === payload.id);
        if (!sub) throw new Error('Naskah tidak ditemukan.');
        sub.payment_status = String(payload.payment_status || 'lunas');
        sub.updated_at = now;
        this._appendDemoLog(db, user.id, 'UPDATE_SUBMISSION_PAYMENT', `Pembayaran ${sub.id} -> ${sub.payment_status}`);
        await this._saveDemoDb(db);
        return { success: true, data: sub, message: `Status pembayaran naskah -> ${sub.payment_status}` };
      }

      case 'updateParticipantPayment': {
        const user = this._getDemoUserByToken(db);
        if (!EDITORIAL_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const part = (db.Participants || []).find((p) => p.id === payload.id);
        if (!part) throw new Error('Peserta tidak ditemukan.');
        part.payment_status = String(payload.payment_status || 'lunas');
        this._appendDemoLog(db, user.id, 'UPDATE_PARTICIPANT_PAYMENT', `Pembayaran peserta ${part.id} -> ${part.payment_status}`);
        await this._saveDemoDb(db);
        return { success: true, data: part, message: `Status pembayaran peserta -> ${part.payment_status}` };
      }

      case 'deleteSubmission': {
        const user = this._getDemoUserByToken(db);
        if (!ADMIN_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        db.Submissions = db.Submissions.filter((s) => s.id !== payload.id);
        await this._saveDemoDb(db);
        return { success: true, message: 'Naskah berhasil dihapus.' };
      }

      case 'assignEditor': {
        const user = this._getDemoUserByToken(db);
        if (!['superadmin', 'kaprodi', 'sekprodi', 'managing_editor'].includes(user.role)) throw new Error('Akses ditolak.');
        const sub = db.Submissions.find((s) => s.id === payload.submission_id);
        if (!sub) throw new Error('Naskah tidak ditemukan.');
        const ed = db.Users.find((u) => u.id === payload.editor_id);
        const ids = String(sub.assigned_editor_id || '').split(',').map((x) => x.trim()).filter(Boolean);
        if (!ids.includes(payload.editor_id)) ids.push(payload.editor_id);
        sub.assigned_editor_id = ids.join(',');
        sub.assigned_editors = ids.map((eid) => {
          const u = db.Users.find((x) => x.id === eid);
          return { id: eid, full_name: u ? u.full_name : eid };
        });
        sub.assigned_editor_name = sub.assigned_editors.map((e) => e.full_name).join(', ');
        sub.updated_at = now;
        await this._saveDemoDb(db);
        return { success: true, data: sub, message: `Editor ${ed ? ed.full_name : ''} berhasil ditambahkan (Mode Demo).` };
      }

      case 'removeEditor': {
        const user = this._getDemoUserByToken(db);
        if (!['superadmin', 'kaprodi', 'sekprodi', 'managing_editor'].includes(user.role)) throw new Error('Akses ditolak.');
        const sub = db.Submissions.find((s) => s.id === payload.submission_id);
        if (!sub) throw new Error('Naskah tidak ditemukan.');
        const nextIds = String(sub.assigned_editor_id || '').split(',').map((x) => x.trim()).filter((x) => x && x !== payload.editor_id);
        sub.assigned_editor_id = nextIds.join(',');
        sub.assigned_editors = nextIds.map((eid) => {
          const u = db.Users.find((x) => x.id === eid);
          return { id: eid, full_name: u ? u.full_name : eid };
        });
        sub.assigned_editor_name = sub.assigned_editors.map((e) => e.full_name).join(', ');
        sub.updated_at = now;
        await this._saveDemoDb(db);
        return { success: true, data: sub, message: 'Editor berhasil dihapus (Mode Demo).' };
      }

      case 'removeReviewer': {
        const user = this._getDemoUserByToken(db);
        if (!['superadmin', 'kaprodi', 'sekprodi', 'managing_editor'].includes(user.role)) throw new Error('Akses ditolak.');
        db.Reviews = db.Reviews.filter((r) => r.id !== payload.review_id);
        await this._saveDemoDb(db);
        return { success: true, message: 'Reviewer berhasil dihapus (Mode Demo).' };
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
        await this._saveDemoDb(db);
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
        if (payload.review_file_url) rev.review_file_url = SecurityCrypto.sanitizeUrl(payload.review_file_url);
        rev.status = 'completed';
        rev.reviewed_at = now;
        this._appendDemoLog(db, user.id, 'SUBMIT_REVIEW', `Review ${rev.id} selesai (${rev.recommendation})`);
        await this._saveDemoDb(db);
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
          cover_url: SecurityCrypto.sanitizeUrl(payload.cover_url || '', true),
          status: payload.status === 'published' ? 'published' : 'draft',
          published_at: payload.status === 'published' ? now : ''
        };
        db.Issues.unshift(issue);
        this._appendDemoLog(db, user.id, 'CREATE_ISSUE', `Issue baru: Vol ${issue.volume} No ${issue.number}`);
        await this._saveDemoDb(db);
        return { success: true, data: issue, message: 'Edisi/Issue baru berhasil dibuat.' };
      }

      case 'updateIssue': {
        const user = this._getDemoUserByToken(db);
        if (!EDITORIAL_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const issue = db.Issues.find((i) => i.id === payload.id);
        if (!issue) throw new Error('Issue tidak ditemukan.');
        ['volume', 'number', 'year', 'title', 'status'].forEach((k) => {
          if (payload[k] !== undefined) issue[k] = String(payload[k]);
        });
        if (payload.cover_url !== undefined) issue.cover_url = SecurityCrypto.sanitizeUrl(payload.cover_url, true);
        if (issue.status === 'published' && !issue.published_at) issue.published_at = now;
        await this._saveDemoDb(db);
        return { success: true, data: issue, message: 'Issue berhasil diperbarui.' };
      }

      case 'createUser': {
        const admin = this._getDemoUserByToken(db);
        if (!ADMIN_ROLES.includes(admin.role)) throw new Error('Akses ditolak.');
        const username = String(payload.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
        const email = String(payload.email || '').trim().toLowerCase();
        if (db.Users.some((u) => u.username.toLowerCase() === username || u.email.toLowerCase() === email)) {
          throw new Error('Username atau email sudah digunakan.');
        }
        const pwdHash = await SecurityCrypto.hashPasswordPBKDF2(String(payload.password || ''));
        const u = {
          id: this._demoId('USR'),
          username,
          password_hash: pwdHash,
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
        await this._saveDemoDb(db);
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
        if (payload.new_password) {
          u.password_hash = await SecurityCrypto.hashPasswordPBKDF2(String(payload.new_password));
        }
        this._appendDemoLog(db, admin.id, 'UPDATE_USER', `Update user ${u.username}`);
        await this._saveDemoDb(db);
        return { success: true, data: this._sanitizeUser(u), message: 'Data pengguna berhasil diperbarui.' };
      }

      case 'updateProfile': {
        const currentUser = this._getDemoUserByToken(db);
        const u = db.Users.find((x) => x.id === currentUser.id);
        if (payload.full_name) u.full_name = payload.full_name;
        if (payload.affiliation !== undefined) u.affiliation = payload.affiliation;
        if (payload.nidn_or_orcid !== undefined) u.nidn_or_orcid = payload.nidn_or_orcid;
        if (payload.new_password) {
          u.password_hash = await SecurityCrypto.hashPasswordPBKDF2(String(payload.new_password));
        }
        await this._saveDemoDb(db);
        return { success: true, user: this._sanitizeUser(u), message: 'Profil berhasil diperbarui.' };
      }

      case 'updateCmsConfig': {
        const user = this._getDemoUserByToken(db);
        if (!ADMIN_ROLES.includes(user.role)) throw new Error('Akses ditolak.');
        const safePayload = { ...payload };
        if (safePayload.logo_url !== undefined) {
          safePayload.logo_url = SecurityCrypto.sanitizeUrl(safePayload.logo_url, true) || APP_CONFIG.DEFAULT_CMS.logo_url;
        }
        if (safePayload.template_doc_url !== undefined) {
          safePayload.template_doc_url = SecurityCrypto.sanitizeUrl(safePayload.template_doc_url);
        }
        db.CMS_Config = { ...db.CMS_Config, ...safePayload };
        this._appendDemoLog(db, user.id, 'UPDATE_CMS', 'Memperbarui konfigurasi White-Label CMS.');
        await this._saveDemoDb(db);
        return { success: true, data: db.CMS_Config, message: 'Pengaturan White-Label CMS berhasil disimpan!' };
      }

      default:
        throw new Error(`Action tidak dikenal: ${action}`);
    }
  }
}
