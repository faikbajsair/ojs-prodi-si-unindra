import { APP_CONFIG, ROLE_LABELS, SUBMISSION_STATUS, REVIEW_RECOMMENDATIONS, ADMIN_ROLES, COORDINATOR_ROLES, EDITORIAL_ROLES } from '../config.js';
import { ApiService } from '../models/ApiService.js';
import { AuthModel } from '../models/AuthModel.js';
import { CmsModel } from '../models/CmsModel.js';
import { JournalModel } from '../models/JournalModel.js';
import { UiComponents } from '../views/UiComponents.js';
import { DashboardView } from '../views/DashboardView.js';
import { PdfGeneratorView } from '../views/PdfGeneratorView.js';
import { GuidedTourView } from '../views/GuidedTourView.js';
import { HelpCenterView } from '../views/HelpCenterView.js';

/**
 * Controller Utama Dashboard RBAC (dashboard.html)
 */
class DashboardController {
  constructor() {
    this.data = null;
    this.activeTab = 'overview';
    this.wizardUploadedUrl = '';
    this.heartbeatTimer = null;
  }

  getActivityLabelForTab(tabId) {
    const map = {
      overview: 'Melihat Ringkasan Dashboard',
      'author-submit': 'Mengisi Submission Wizard (Submit Naskah)',
      'author-submissions': 'Memantau Naskah Saya & Status LoA',
      'reviewer-queue': 'Meninjau Tugas Review (Double-Blind)',
      'editorial-submissions': 'Mengelola Manajemen Naskah Editorial',
      'editorial-issues': 'Mengelola Volume & Nomor (Issues)',
      'admin-payments': 'Memverifikasi Peserta & Pembayaran',
      'admin-users': 'Mengelola Manajemen Pengguna & Dosen',
      'admin-cms': 'Mengedit Tampilan White-Label CMS',
      'admin-logs': 'Memantau Log Aktivitas & Pengguna Aktif',
      profile: 'Mengedit Profil & Keamanan Akun'
    };
    return map[tabId] || 'Aktif di Dashboard SemnasRistekSI';
  }

  startPresenceHeartbeat() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    const beat = async () => {
      if (!AuthModel.isAuthenticated()) return;
      try {
        const res = await JournalModel.sendHeartbeat(this.getActivityLabelForTab(this.activeTab));
        if (this.data && res && Array.isArray(res.activeUsers)) {
          this.data.activeUsers = res.activeUsers;
          if (this.activeTab === 'admin-logs') {
            const grid = document.getElementById('live-active-users-grid');
            if (grid) grid.innerHTML = DashboardView.renderActiveUsersCards(res.activeUsers);
          }
        }
      } catch {
        // Silent heartbeat failure
      }
    };
    beat();
    this.heartbeatTimer = setInterval(beat, 45000);
  }

  async init() {
    // Pulihkan sesi terenkripsi AES-256-GCM sebelum cek Auth Guard
    await AuthModel.restoreSession();
    if (!AuthModel.isAuthenticated()) {
      window.location.href = 'index.html?login=1';
      return;
    }

    // Aktifkan Auto Idle Timeout (30 menit) demi keamanan akun
    AuthModel.startIdleGuard(() => {
      UiComponents.showToast('Sesi berakhir otomatis karena tidak ada aktivitas selama 30 menit.', 'warning');
      setTimeout(() => {
        window.location.href = 'index.html?login=1';
      }, 1200);
    });

    // Terapkan cache CMS terenkripsi langsung
    const cachedCms = await CmsModel.loadCachedConfig();
    CmsModel.applyThemeToDOM(cachedCms);

    // Tampilkan badge Demo Mode jika belum connect GAS
    const demoBadge = document.getElementById('dashboard-demo-badge');
    if (demoBadge) demoBadge.classList.toggle('hidden', !ApiService.isDemoMode());

    // Cek hash tab awal (misal dashboard.html#author-submit)
    const hashTab = window.location.hash.replace('#', '');
    if (hashTab) this.activeTab = hashTab;

    this.bindGlobalEvents();
    await this.loadDashboardData(true);
    this.startPresenceHeartbeat();
  }

  async loadDashboardData(isFirstLoad = false) {
    UiComponents.setLoading(true, 'Memuat data dashboard...');
    try {
      this.data = await JournalModel.getDashboardData();
      await AuthModel.updateStoredUser(this.data.user);
      await CmsModel.saveCache(this.data.config);
      CmsModel.applyThemeToDOM(this.data.config);

      // Validasi apakah tab aktif valid untuk role user saat ini
      const allowedTabs = DashboardView.getNavigationItems(this.data.user).map((i) => i.id);
      if (!allowedTabs.includes(this.activeTab)) {
        this.activeTab = 'overview';
      }

      this.renderActiveView();

      if (isFirstLoad) {
        GuidedTourView.startIfFirstTime(this.data.user);
      }
    } catch (err) {
      UiComponents.showToast(err.message || 'Sesi berakhir. Silakan login kembali.', 'error');
      if (String(err.message || '').toLowerCase().includes('sesi')) {
        AuthModel.clearSession();
        setTimeout(() => {
          window.location.href = 'index.html?login=1';
        }, 900);
      }
    } finally {
      UiComponents.setLoading(false);
    }
  }

  renderActiveView() {
    if (!this.data) return;
    DashboardView.renderSidebar(this.data.user, this.activeTab);

    const contentEl = document.getElementById('dashboard-content');
    if (!contentEl) return;

    switch (this.activeTab) {
      case 'overview':
        contentEl.innerHTML = DashboardView.renderOverview(this.data);
        break;
      case 'author-submit':
        contentEl.innerHTML = DashboardView.renderAuthorSubmitWizard(this.data.config);
        this.bindSubmissionWizard();
        break;
      case 'author-submissions':
        contentEl.innerHTML = DashboardView.renderAuthorSubmissions(this.data);
        break;
      case 'reviewer-queue':
        contentEl.innerHTML = DashboardView.renderReviewerQueue(this.data);
        break;
      case 'editorial-submissions':
        contentEl.innerHTML = DashboardView.renderEditorialSubmissions(this.data);
        this.bindEditorialFilter();
        break;
      case 'editorial-issues':
        contentEl.innerHTML = DashboardView.renderEditorialIssues(this.data);
        break;
      case 'admin-payments':
        contentEl.innerHTML = DashboardView.renderAdminPayments(this.data);
        break;
      case 'admin-users':
        contentEl.innerHTML = DashboardView.renderAdminUsers(this.data);
        break;
      case 'admin-cms':
        contentEl.innerHTML = DashboardView.renderAdminCms(this.data);
        this.bindCmsEditor();
        break;
      case 'admin-logs':
        contentEl.innerHTML = DashboardView.renderAdminLogs(this.data);
        this.bindActivityLogsPanel();
        break;
      case 'profile':
        contentEl.innerHTML = DashboardView.renderProfile(this.data.user);
        this.bindProfileForm();
        break;
      default:
        contentEl.innerHTML = DashboardView.renderOverview(this.data);
    }

    // Tutup sidebar mobile jika terbuka
    this.toggleMobileSidebar(false);
  }

  switchTab(tabId) {
    this.activeTab = tabId;
    window.history.replaceState(null, '', `#${tabId}`);
    this.renderActiveView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Perbarui status aktivitas user secara real-time untuk monitor Live Presence
    JournalModel.sendHeartbeat(this.getActivityLabelForTab(tabId))
      .then((res) => {
        if (this.data && res && Array.isArray(res.activeUsers)) {
          this.data.activeUsers = res.activeUsers;
          if (this.activeTab === 'admin-logs') {
            const grid = document.getElementById('live-active-users-grid');
            if (grid) grid.innerHTML = DashboardView.renderActiveUsersCards(res.activeUsers);
          }
        }
      })
      .catch(() => {});
  }

  toggleMobileSidebar(open) {
    const sidebar = document.getElementById('dashboard-sidebar');
    const backdrop = document.getElementById('sidebar-mobile-backdrop');
    if (!sidebar || !backdrop) return;
    if (open) {
      sidebar.classList.remove('-translate-x-full');
      backdrop.classList.remove('hidden');
    } else {
      sidebar.classList.add('-translate-x-full');
      backdrop.classList.add('hidden');
    }
  }

  // ==========================================================================
  // AUTHOR: 3-STEP SUBMISSION WIZARD LOGIC
  // ==========================================================================
  bindSubmissionWizard() {
    const form = document.getElementById('form-submission-wizard');
    if (!form) return;

    const setStep = (stepNum) => {
      form.querySelectorAll('[data-wizard-panel]').forEach((p) => {
        p.classList.toggle('hidden', Number(p.dataset.wizardPanel) !== stepNum);
      });
      document.querySelectorAll('.wizard-ind').forEach((ind) => {
        const idx = Number(ind.dataset.wstep);
        const active = idx === stepNum;
        const done = idx < stepNum;
        ind.className = `wizard-ind p-3 rounded-xl text-center transition ${
          active
            ? 'border-2 border-cms-secondary bg-cms-primary-soft'
            : done
            ? 'border border-emerald-300 bg-emerald-50'
            : 'border border-slate-200 bg-slate-50'
        }`;
      });
    };

    const fileInput = document.getElementById('wizard-file-input');
    const fileUrlInput = document.getElementById('wizard-file-url');
    const fileStatus = document.getElementById('wizard-file-status');

    fileInput?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      UiComponents.setLoading(true, `Mengunggah ${file.name} ke Google Drive...`);
      try {
        const uploaded = await JournalModel.uploadFile(file, 'manuscripts');
        this.wizardUploadedUrl = uploaded.url;
        if (fileUrlInput) fileUrlInput.value = uploaded.url;
        if (fileStatus) {
          fileStatus.innerHTML = `<span class="text-emerald-700">✓ Berhasil diunggah: ${UiComponents.escapeHtml(file.name)}</span>`;
        }
        UiComponents.showToast('File naskah berhasil diunggah ke Google Drive!', 'success');
      } catch (err) {
        UiComponents.showToast(err.message, 'error');
      } finally {
        UiComponents.setLoading(false);
      }
    });

    document.getElementById('wizard-next-1')?.addEventListener('click', () => {
      const title = form.querySelector('[name="title"]').value.trim();
      const abs = form.querySelector('[name="abstract"]').value.trim();
      const kw = form.querySelector('[name="keywords"]').value.trim();
      if (!title || !abs || !kw) {
        UiComponents.showToast('Mohon lengkapi Judul, Abstrak, dan Kata Kunci terlebih dahulu.', 'warning');
        return;
      }
      setStep(2);
    });

    document.getElementById('wizard-back-2')?.addEventListener('click', () => setStep(1));
    document.getElementById('wizard-next-2')?.addEventListener('click', () => {
      const title = form.querySelector('[name="title"]').value.trim();
      const abs = form.querySelector('[name="abstract"]').value.trim();
      const kw = form.querySelector('[name="keywords"]').value.trim();
      const url = form.querySelector('[name="file_manuscript_url"]').value.trim();

      const summary = document.getElementById('wizard-summary-box');
      if (summary) {
        summary.innerHTML = `
          <div><span class="text-xs font-bold text-slate-500">Judul:</span><div class="font-bold text-cms-secondary">${UiComponents.escapeHtml(title)}</div></div>
          <div><span class="text-xs font-bold text-slate-500">Kata Kunci:</span><div class="text-xs text-slate-700">${UiComponents.escapeHtml(kw)}</div></div>
          <div><span class="text-xs font-bold text-slate-500">Abstrak:</span><div class="text-xs text-slate-600 line-clamp-3">${UiComponents.escapeHtml(abs)}</div></div>
          <div><span class="text-xs font-bold text-slate-500">File Naskah:</span><div class="text-xs font-mono text-emerald-700 break-all">${url ? UiComponents.escapeHtml(url) : 'Belum ada file diunggah (masih bisa dilengkapi saat revisi)'}</div></div>
        `;
      }
      setStep(3);
    });
    document.getElementById('wizard-back-3')?.addEventListener('click', () => setStep(2));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      UiComponents.setLoading(true, 'Mengirim naskah ke redaksi...');
      try {
        await JournalModel.createSubmission({
          title: fd.get('title'),
          abstract: fd.get('abstract'),
          keywords: fd.get('keywords'),
          file_manuscript_url: fd.get('file_manuscript_url') || this.wizardUploadedUrl
        });
        this.wizardUploadedUrl = '';
        UiComponents.showToast('Selamat! Naskah berhasil disubmit ke Redaksi.', 'success');
        this.activeTab = 'author-submissions';
        await this.loadDashboardData();
      } catch (err) {
        UiComponents.showToast(err.message, 'error');
      } finally {
        UiComponents.setLoading(false);
      }
    });
  }

  // ==========================================================================
  // AUTHOR: REVISION MODAL
  // ==========================================================================
  openRevisionModal(submissionId) {
    const sub = this.data.submissions.find((s) => s.id === submissionId);
    if (!sub) return;

    UiComponents.openModal({
      title: `Unggah Revisi Naskah (${sub.id})`,
      bodyHtml: `
        <form id="form-submit-revision" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Judul Artikel</label>
            <input type="text" name="title" value="${UiComponents.escapeHtml(sub.title)}" required class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Abstrak Terbaru</label>
            <textarea name="abstract" rows="4" required class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">${UiComponents.escapeHtml(sub.abstract)}</textarea>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Upload File Revisi (.docx / .pdf)</label>
            <input type="file" id="rev-file-input" accept=".doc,.docx,.pdf" class="w-full text-xs border border-slate-300 rounded-xl p-2 bg-slate-50" />
            <input type="url" name="file_manuscript_url" id="rev-file-url" value="${UiComponents.escapeHtml(sub.file_manuscript_url || '')}" placeholder="Atau tempel URL Google Drive revisi" class="w-full mt-2 px-3.5 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Catatan Perbaikan untuk Editor / Reviewer (Opsional)</label>
            <textarea name="revision_note" rows="2" placeholder="Ringkas bagian yang telah diperbaiki sesuai komentar..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"></textarea>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="cancel-rev-btn" class="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700">Batal</button>
            <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold btn-accent-cms">Kirim Revisi ke Redaksi</button>
          </div>
        </form>
      `,
      onMount: (root) => {
        root.querySelector('#cancel-rev-btn').addEventListener('click', () => UiComponents.closeModal());
        root.querySelector('#rev-file-input').addEventListener('change', async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          UiComponents.setLoading(true, 'Mengunggah file revisi...');
          try {
            const up = await JournalModel.uploadFile(f, 'manuscripts');
            root.querySelector('#rev-file-url').value = up.url;
            UiComponents.showToast('File revisi terunggah!', 'success');
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });

        root.querySelector('#form-submit-revision').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          UiComponents.setLoading(true, 'Menyimpan revisi...');
          try {
            await JournalModel.submitRevision({
              id: sub.id,
              title: fd.get('title'),
              abstract: fd.get('abstract'),
              file_manuscript_url: fd.get('file_manuscript_url'),
              revision_note: fd.get('revision_note')
            });
            UiComponents.closeModal();
            UiComponents.showToast('Revisi naskah berhasil dikirim!', 'success');
            await this.loadDashboardData();
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });
      }
    });
  }

  // ==========================================================================
  // REVIEWER: DOUBLE-BLIND EVALUATION MODAL
  // ==========================================================================
  openReviewFormModal(reviewId) {
    const rev = this.data.reviews.find((r) => r.id === reviewId);
    if (!rev) return;

    UiComponents.openModal({
      title: `Formulir Penilaian Double-Blind (${rev.id})`,
      size: 'max-w-2xl',
      bodyHtml: `
        <form id="form-submit-review" class="space-y-4">
          <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div class="font-bold text-cms-secondary">${UiComponents.escapeHtml(rev.manuscript_title)}</div>
            <div class="text-slate-500 mt-0.5">Penulis disembunyikan (Double-Blind Peer Review)</div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Rekomendasi Keputusan *</label>
            <select name="recommendation" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
              <option value="">-- Pilih Rekomendasi --</option>
              ${Object.entries(REVIEW_RECOMMENDATIONS)
                .map(
                  ([k, v]) =>
                    `<option value="${k}" ${rev.recommendation === k ? 'selected' : ''}>${v.label}</option>`
                )
                .join('')}
            </select>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Catatan Konstruktif untuk Penulis (Terlihat oleh Penulis tanpa nama Anda) *</label>
            <textarea name="comments_to_author" rows="4" required placeholder="Berikan masukan terkait kebaruan, metodologi, analisis hasil, dan tata tulis..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">${UiComponents.escapeHtml(rev.comments_to_author || '')}</textarea>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Catatan Rahasia untuk Editor (Opsional)</label>
            <textarea name="comments_to_editor" rows="2" placeholder="Catatan khusus yang hanya dibaca oleh Kaprodi/Sekprodi/Editor..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">${UiComponents.escapeHtml(rev.comments_to_editor || '')}</textarea>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Unggah File Naskah Berkomentar / Track Changes (Opsional)</label>
            <input type="file" id="review-attach-input" accept=".doc,.docx,.pdf" class="w-full text-xs border border-slate-300 rounded-xl p-2 bg-slate-50" />
            <input type="hidden" name="review_file_url" id="review-attach-url" value="${UiComponents.escapeHtml(rev.review_file_url || '')}" />
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="cancel-review-btn" class="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700">Batal</button>
            <button type="submit" class="px-6 py-2 rounded-xl text-xs font-bold btn-accent-cms">Kirim Hasil Review</button>
          </div>
        </form>
      `,
      onMount: (root) => {
        root.querySelector('#cancel-review-btn').addEventListener('click', () => UiComponents.closeModal());
        root.querySelector('#review-attach-input').addEventListener('change', async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          UiComponents.setLoading(true, 'Mengunggah lampiran review...');
          try {
            const up = await JournalModel.uploadFile(f, 'reviews');
            root.querySelector('#review-attach-url').value = up.url;
            UiComponents.showToast('Lampiran review terunggah!', 'success');
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });

        root.querySelector('#form-submit-review').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          UiComponents.setLoading(true, 'Menyimpan hasil penilaian...');
          try {
            await JournalModel.submitReview({
              id: rev.id,
              recommendation: fd.get('recommendation'),
              comments_to_author: fd.get('comments_to_author'),
              comments_to_editor: fd.get('comments_to_editor'),
              review_file_url: fd.get('review_file_url')
            });
            UiComponents.closeModal();
            UiComponents.showToast('Hasil review berhasil dikirim! E-Sertifikat kini tersedia.', 'success');
            await this.loadDashboardData();
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });
      }
    });
  }

  // ==========================================================================
  // EDITORIAL: FILTER, MANAGE SUBMISSION, ASSIGN REVIEWER, ISSUES
  // ==========================================================================
  bindEditorialFilter() {
    const select = document.getElementById('editorial-status-filter');
    const searchInput = document.getElementById('editorial-search-input');
    const tbody = document.getElementById('editorial-table-body');
    if (!select || !tbody) return;

    const applyFilter = () => {
      const val = select.value;
      const q = String(searchInput?.value || '').trim().toLowerCase();
      let filtered = DashboardView.sortEditorialSubmissions(this.data.submissions || []);

      if (val === '__active__') {
        filtered = filtered.filter((s) => !String(s.id || '').startsWith('LEG-'));
      } else if (val) {
        filtered = filtered.filter((s) => s.status === val);
      }

      if (q) {
        filtered = filtered.filter((s) => {
          const hay = `${s.id || ''} ${s.title || ''} ${s.author_name || ''} ${s.author_affiliation || ''}`.toLowerCase();
          return hay.includes(q);
        });
      }

      const isCoordinator = COORDINATOR_ROLES.includes(this.data.user?.role);
      tbody.innerHTML = DashboardView.renderEditorialRows(filtered, isCoordinator);
    };

    select.addEventListener('change', applyFilter);
    if (searchInput) {
      searchInput.addEventListener('input', applyFilter);
    }
  }

  openEditorialManageModal(submissionId) {
    const sub = this.data.submissions.find((s) => s.id === submissionId);
    if (!sub) return;

    const issueOptions = (this.data.issues || [])
      .map(
        (i) =>
          `<option value="${UiComponents.escapeHtml(i.id)}" ${sub.issue_id === i.id ? 'selected' : ''}>Vol. ${UiComponents.escapeHtml(i.volume)} No. ${UiComponents.escapeHtml(i.number)} (${UiComponents.escapeHtml(i.year)}) [${i.status}]</option>`
      )
      .join('');

    const reviewsSummary = (sub.reviews || []).length
      ? sub.reviews
          .map(
            (r) => `
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div class="flex justify-between font-bold">
              <span>${UiComponents.escapeHtml(r.reviewer_name)}</span>
              ${UiComponents.renderRecommendationBadge(r.recommendation)}
            </div>
            ${r.comments_to_editor ? `<div class="text-slate-600 mt-1"><strong>Untuk Editor:</strong> ${UiComponents.escapeHtml(r.comments_to_editor)}</div>` : ''}
            ${r.comments_to_author ? `<div class="text-slate-600 mt-0.5"><strong>Untuk Penulis:</strong> ${UiComponents.escapeHtml(r.comments_to_author)}</div>` : ''}
            ${r.review_file_url ? `<div class="mt-1"><a href="${UiComponents.escapeHtml(r.review_file_url)}" target="_blank" class="underline font-bold text-amber-800">📎 File Komentar Reviewer ↗</a></div>` : ''}
          </div>`
          )
          .join('')
      : '<p class="text-xs text-slate-400">Belum ada hasil review.</p>';

    UiComponents.openModal({
      title: `Keputusan Editorial & Publikasi (${sub.id})`,
      size: 'max-w-2xl',
      bodyHtml: `
        <form id="form-editorial-update" class="space-y-4">
          <div class="p-3.5 rounded-xl bg-cms-primary-soft border border-cms-primary-soft text-xs space-y-1">
            <div class="font-bold text-cms-secondary text-sm">${UiComponents.escapeHtml(sub.title)}</div>
            <div>Penulis: <strong>${UiComponents.escapeHtml(sub.author_name)}</strong> (${UiComponents.escapeHtml(sub.author_email || '-')})</div>
            ${sub.file_manuscript_url ? `<div><a href="${UiComponents.escapeHtml(sub.file_manuscript_url)}" target="_blank" class="underline font-bold text-cms-secondary">Buka File Naskah Penulis ↗</a></div>` : ''}
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-bold text-slate-700">Ringkasan Penilaian Reviewer:</div>
            ${reviewsSummary}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Status Keputusan Editorial</label>
              <select name="status" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-semibold">
                ${Object.entries(SUBMISSION_STATUS)
                  .map(([k, v]) => `<option value="${k}" ${sub.status === k ? 'selected' : ''}>${v.label}</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Skor Turnitin / Plagiasi (Maks. 30%)</label>
              <input type="number" name="plagiarism_score" min="0" max="100" value="${UiComponents.escapeHtml(sub.plagiarism_score || '')}" placeholder="misal: 18" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Catatan / Komentar Editor untuk Pemakalah (Opsional)</label>
            <textarea name="editor_notes" rows="2" placeholder="Misal: Perbaiki format sitasi IEEE / Minor revision pada metodologi..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">${UiComponents.escapeHtml(sub.editor_notes || '')}</textarea>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Unggah File Komentar / Revisi Editor ke Pemakalah (.docx / .pdf, Opsional)</label>
            <input type="file" id="ed-file-input" accept=".doc,.docx,.pdf" class="w-full text-xs border border-slate-300 rounded-xl p-2 bg-slate-50" />
            <input type="url" name="editor_file_url" id="ed-file-url" value="${UiComponents.escapeHtml(sub.editor_file_url || '')}" placeholder="URL file revisi/komentar Editor (otomatis terkirim ke Pemakalah)" class="w-full mt-2 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="sm:col-span-2">
              <label class="block text-xs font-bold text-slate-700 mb-1">Terbitkan pada Volume / Issue</label>
              <select name="issue_id" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                <option value="">-- Belum Ditempatkan --</option>
                ${issueOptions}
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Halaman (Pages)</label>
              <input type="text" name="pages" value="${UiComponents.escapeHtml(sub.pages || '')}" placeholder="1-12" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">DOI (otomatis dibuat saat Published jika kosong)</label>
            <input type="text" name="doi" value="${UiComponents.escapeHtml(sub.doi || '')}" placeholder="10.30998/jsi-unindra.v1i1.xxxx" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">PDF Final Terpublikasi (Layout Jurnal)</label>
            <input type="file" id="pub-pdf-input" accept=".pdf" class="w-full text-xs border border-slate-300 rounded-xl p-2 bg-slate-50" />
            <input type="url" name="file_published_pdf_url" id="pub-pdf-url" value="${UiComponents.escapeHtml(sub.file_published_pdf_url || '')}" placeholder="URL PDF final di Google Drive" class="w-full mt-2 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="cancel-ed-btn" class="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700">Batal</button>
            <button type="submit" class="px-6 py-2 rounded-xl text-xs font-bold btn-accent-cms">Simpan Keputusan</button>
          </div>
        </form>
      `,
      onMount: (root) => {
        root.querySelector('#cancel-ed-btn').addEventListener('click', () => UiComponents.closeModal());
        root.querySelector('#ed-file-input').addEventListener('change', async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          UiComponents.setLoading(true, 'Mengunggah file komentar Editor ke Drive...');
          try {
            const up = await JournalModel.uploadFile(f, 'reviews');
            root.querySelector('#ed-file-url').value = up.url;
            UiComponents.showToast('File komentar Editor berhasil diunggah!', 'success');
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });
        root.querySelector('#pub-pdf-input').addEventListener('change', async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          UiComponents.setLoading(true, 'Mengunggah PDF publikasi ke Drive...');
          try {
            const up = await JournalModel.uploadFile(f, 'published_pdfs');
            root.querySelector('#pub-pdf-url').value = up.url;
            UiComponents.showToast('PDF publikasi berhasil diunggah!', 'success');
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });

        root.querySelector('#form-editorial-update').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          UiComponents.setLoading(true, 'Memperbarui status naskah...');
          try {
            await JournalModel.updateSubmission({
              id: sub.id,
              status: fd.get('status'),
              plagiarism_score: fd.get('plagiarism_score'),
              issue_id: fd.get('issue_id'),
              pages: fd.get('pages'),
              doi: fd.get('doi'),
              editor_notes: fd.get('editor_notes'),
              editor_file_url: fd.get('editor_file_url'),
              file_published_pdf_url: fd.get('file_published_pdf_url')
            });
            UiComponents.closeModal();
            UiComponents.showToast('Keputusan editorial berhasil disimpan!', 'success');
            await this.loadDashboardData();
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });
      }
    });
  }

  openRoundsModal(submissionId) {
    const sub = (this.data.submissions || []).find((s) => s.id === submissionId);
    if (!sub) return;

    UiComponents.openModal({
      title: `Peer Review & Editor Decision (${sub.id})`,
      size: 'max-w-3xl',
      bodyHtml: `
        <div class="space-y-4">
          <div class="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/70 text-xs">
            <div class="px-3.5 py-2 bg-slate-100 border-b border-slate-200 font-extrabold text-cms-secondary">Submission Summary</div>
            <div class="divide-y divide-slate-200/70">
              <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-1">
                <div class="sm:col-span-4 font-semibold text-slate-500">Authors</div>
                <div class="sm:col-span-8 font-bold text-slate-800">${UiComponents.escapeHtml(sub.author_name || '-')}</div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-1">
                <div class="sm:col-span-4 font-semibold text-slate-500">Title</div>
                <div class="sm:col-span-8 font-bold text-cms-secondary">${UiComponents.escapeHtml(sub.title || '-')}</div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-1">
                <div class="sm:col-span-4 font-semibold text-slate-500">Editor</div>
                <div class="sm:col-span-8 text-slate-700">${UiComponents.escapeHtml(sub.assigned_editor_name || 'Belum ditugaskan')}</div>
              </div>
            </div>
          </div>
          ${DashboardView.renderPeerReviewRoundsSection(sub, true)}
        </div>
      `
    });
  }

  openDiscussionModal(submissionId, defaultTab = 'history') {
    const sub = (this.data.submissions || []).find((s) => s.id === submissionId);
    const revItem = (this.data.reviews || []).find((r) => r.submission_id === submissionId);
    if (!sub && !revItem) return;

    const title = sub ? sub.title : revItem.manuscript_title;
    const allDisc = (sub ? sub.discussions : revItem.discussions) || [];
    const role = this.data.user?.role || 'author';
    const isReviewerOnly = role === 'reviewer' && !sub;
    let activeTab = isReviewerOnly && defaultTab === 'editor' ? 'reviewer' : defaultTab;

    const renderChannelList = (channel) => {
      const list = allDisc.filter((d) => d.channel === channel);
      if (!list.length) {
        return `<div class="py-6 text-center text-xs text-slate-400">Belum ada catatan atau pesan pada bagian ini.</div>`;
      }
      return list
        .map(
          (d) => `
          <div class="p-3 rounded-xl border ${d.sender_role === 'author' ? 'bg-sky-50/70 border-sky-200' : d.sender_role === 'reviewer' ? 'bg-amber-50/70 border-amber-200' : 'bg-slate-50 border-slate-200'} text-xs space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-cms-secondary">${UiComponents.escapeHtml(d.sender_label || d.sender_role)}</span>
              <span class="text-[10px] text-slate-500">${UiComponents.formatDate(d.created_at)}</span>
            </div>
            <p class="text-slate-700 leading-relaxed whitespace-pre-line">${UiComponents.escapeHtml(d.message)}</p>
            ${d.attachment_url ? `<div><a href="${UiComponents.escapeHtml(d.attachment_url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-cms-secondary font-bold hover:bg-slate-100">📎 Buka File Lampiran ↗</a></div>` : ''}
          </div>`
        )
        .join('');
    };

    const buildBody = () => `
      <div class="space-y-4">
        <div class="p-3 rounded-xl bg-cms-primary-soft border border-cms-primary-soft text-xs font-bold text-cms-secondary">
          ${UiComponents.escapeHtml(title)} <span class="font-mono text-[10px] text-slate-500">(${UiComponents.escapeHtml(submissionId)})</span>
        </div>

        <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          <button type="button" data-disc-tab="history" class="px-3 py-1.5 rounded-lg text-xs font-bold ${activeTab === 'history' ? 'btn-primary-cms' : 'bg-slate-100 text-slate-700'}">
            📜 Riwayat Proses Revisi (${allDisc.filter((d) => d.channel === 'history').length})
          </button>
          ${!isReviewerOnly ? `
            <button type="button" data-disc-tab="editor" class="px-3 py-1.5 rounded-lg text-xs font-bold ${activeTab === 'editor' ? 'btn-primary-cms' : 'bg-slate-100 text-slate-700'}">
              💬 Pemakalah ↔ Editor (${allDisc.filter((d) => d.channel === 'editor').length})
            </button>
          ` : ''}
          <button type="button" data-disc-tab="reviewer" class="px-3 py-1.5 rounded-lg text-xs font-bold ${activeTab === 'reviewer' ? 'btn-primary-cms' : 'bg-slate-100 text-slate-700'}">
            🔒 Pemakalah ↔ Reviewer (${allDisc.filter((d) => d.channel === 'reviewer').length})
          </button>
        </div>

        <div id="disc-messages-box" class="space-y-2.5 max-h-64 overflow-y-auto pr-1">
          ${renderChannelList(activeTab)}
        </div>

        ${activeTab !== 'history' ? `
          <form id="form-post-discussion" class="pt-3 border-t border-slate-200 space-y-2.5">
            <textarea name="message" rows="2" required placeholder="Tulis pesan diskusi atau tanggapan revisi di sini..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"></textarea>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 flex-1 min-w-[200px]">
                <input type="file" id="disc-file-input" accept=".doc,.docx,.pdf" class="text-[11px] max-w-[210px]" />
                <input type="hidden" name="attachment_url" id="disc-file-url" value="" />
              </div>
              <button type="submit" class="px-4 py-2 rounded-xl text-xs font-bold btn-accent-cms">Kirim Pesan →</button>
            </div>
          </form>
        ` : ''}
      </div>
    `;

    UiComponents.openModal({
      title: `Riwayat Revisi & Diskusi (${submissionId})`,
      size: 'max-w-2xl',
      bodyHtml: buildBody(),
      onMount: (root) => {
        const bindInner = () => {
          root.querySelectorAll('[data-disc-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
              activeTab = btn.dataset.discTab;
              root.querySelector('#modal-body').innerHTML = buildBody();
              bindInner();
            });
          });

          const fileIn = root.querySelector('#disc-file-input');
          if (fileIn) {
            fileIn.addEventListener('change', async (e) => {
              const f = e.target.files[0];
              if (!f) return;
              UiComponents.setLoading(true, 'Mengunggah lampiran diskusi...');
              try {
                const up = await JournalModel.uploadFile(f, 'reviews');
                root.querySelector('#disc-file-url').value = up.url;
                UiComponents.showToast('Lampiran diskusi terunggah!', 'success');
              } catch (err) {
                UiComponents.showToast(err.message, 'error');
              } finally {
                UiComponents.setLoading(false);
              }
            });
          }

          const form = root.querySelector('#form-post-discussion');
          if (form) {
            form.addEventListener('submit', async (e) => {
              e.preventDefault();
              const fd = new FormData(form);
              UiComponents.setLoading(true, 'Mengirim pesan diskusi...');
              try {
                const res = await JournalModel.postDiscussion({
                  submission_id: submissionId,
                  channel: activeTab,
                  review_id: revItem ? revItem.id : '',
                  message: fd.get('message'),
                  attachment_url: fd.get('attachment_url')
                });
                if (res.data) {
                  allDisc.push(res.data);
                }
                UiComponents.showToast('Pesan diskusi terkirim!', 'success');
                root.querySelector('#modal-body').innerHTML = buildBody();
                bindInner();
                this.loadDashboardData();
              } catch (err) {
                UiComponents.showToast(err.message, 'error');
              } finally {
                UiComponents.setLoading(false);
              }
            });
          }
        };
        bindInner();
      }
    });
  }

  openAssignEditorModal(submissionId) {
    const sub = this.data.submissions.find((s) => s.id === submissionId);
    if (!sub) return;
    const editors = this.data.editors || this.data.reviewers || [];
    const currentEditors = Array.isArray(sub.assigned_editors) ? sub.assigned_editors : [];
    const currentIds = currentEditors.map((e) => e.id);

    UiComponents.openModal({
      title: 'Kelola Editor Naskah (Tambah / Hapus)',
      size: 'max-w-lg',
      bodyHtml: `
        <div class="space-y-4">
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-cms-secondary">
            ${UiComponents.escapeHtml(sub.title)}
          </div>
          <div class="space-y-1.5">
            <div class="text-xs font-bold text-slate-700">Editor Saat Ini (${currentEditors.length}):</div>
            ${
              currentEditors.length
                ? currentEditors
                    .map(
                      (ed) => `
                  <div class="flex items-center justify-between px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-xs">
                    <span class="font-semibold text-indigo-950">${UiComponents.escapeHtml(ed.full_name)}</span>
                    <button type="button" data-modal-remove-editor="${UiComponents.escapeHtml(ed.id)}" class="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold hover:bg-rose-200">Hapus</button>
                  </div>`
                    )
                    .join('')
                : '<p class="text-xs text-slate-400">Belum ada Editor yang ditugaskan.</p>'
            }
          </div>
          <form id="form-assign-editor" class="space-y-3 pt-2 border-t border-slate-200">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Tambah Editor Baru</label>
              <select name="editor_id" required class="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
                <option value="">-- Pilih Editor --</option>
                ${editors
                  .filter((ed) => !currentIds.includes(ed.id))
                  .map(
                    (ed) =>
                      `<option value="${UiComponents.escapeHtml(ed.id)}">${UiComponents.escapeHtml(ed.full_name)} (${UiComponents.escapeHtml(ROLE_LABELS[ed.role] || ed.role)})</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" id="cancel-assign-ed" class="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700">Tutup</button>
              <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold btn-accent-cms">+ Tambah Editor</button>
            </div>
          </form>
        </div>
      `,
      onMount: (root) => {
        root.querySelector('#cancel-assign-ed').addEventListener('click', () => UiComponents.closeModal());
        root.querySelectorAll('[data-modal-remove-editor]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const editorId = btn.dataset.modalRemoveEditor;
            UiComponents.setLoading(true, 'Menghapus Editor...');
            try {
              const res = await JournalModel.removeEditor(sub.id, editorId);
              UiComponents.closeModal();
              UiComponents.showToast(res.message || 'Editor dihapus.', 'success');
              await this.loadDashboardData();
            } catch (err) {
              UiComponents.showToast(err.message, 'error');
            } finally {
              UiComponents.setLoading(false);
            }
          });
        });
        root.querySelector('#form-assign-editor').addEventListener('submit', async (e) => {
          e.preventDefault();
          const editorId = new FormData(e.target).get('editor_id');
          UiComponents.setLoading(true, 'Menambahkan Editor & mengirim notifikasi...');
          try {
            const res = await JournalModel.assignEditor(sub.id, editorId);
            UiComponents.closeModal();
            UiComponents.showToast(res.message || 'Editor berhasil ditambahkan!', 'success');
            await this.loadDashboardData();
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });
      }
    });
  }

  openAssignReviewerModal(submissionId) {
    const sub = this.data.submissions.find((s) => s.id === submissionId);
    if (!sub) return;
    const reviewers = this.data.reviewers || [];
    const currentReviews = sub.reviews || [];
    const currentRevIds = currentReviews.map((r) => r.reviewer_id);

    UiComponents.openModal({
      title: 'Kelola Reviewer Naskah (Tambah / Hapus)',
      size: 'max-w-lg',
      bodyHtml: `
        <div class="space-y-4">
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-cms-secondary">
            ${UiComponents.escapeHtml(sub.title)}
          </div>
          <div class="space-y-1.5">
            <div class="text-xs font-bold text-slate-700">Reviewer Saat Ini (${currentReviews.length}):</div>
            ${
              currentReviews.length
                ? currentReviews
                    .map(
                      (r) => `
                  <div class="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div>
                      <span class="font-semibold text-slate-900">${UiComponents.escapeHtml(r.reviewer_name)}</span>
                      <span class="ml-1 text-[11px] text-slate-500">(${r.status === 'completed' ? 'Selesai' : 'Assigned'})</span>
                    </div>
                    <button type="button" data-modal-remove-reviewer="${UiComponents.escapeHtml(r.id)}" class="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold hover:bg-rose-200">Hapus</button>
                  </div>`
                    )
                    .join('')
                : '<p class="text-xs text-slate-400">Belum ada Reviewer yang ditugaskan.</p>'
            }
          </div>
          <form id="form-assign-reviewer" class="space-y-3 pt-2 border-t border-slate-200">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Tambah Dosen / Reviewer Baru</label>
              <select name="reviewer_id" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
                <option value="">-- Pilih Reviewer --</option>
                ${reviewers
                  .filter((r) => !currentRevIds.includes(r.id))
                  .map(
                    (r) =>
                      `<option value="${UiComponents.escapeHtml(r.id)}">${UiComponents.escapeHtml(r.full_name)} (${UiComponents.escapeHtml(ROLE_LABELS[r.role] || r.role)})</option>`
                  )
                  .join('')}
              </select>
              <p class="text-[11px] text-slate-500 mt-1">Status naskah akan otomatis berpindah ke <strong>Under Review</strong>.</p>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" id="cancel-assign-btn" class="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700">Tutup</button>
              <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold btn-accent-cms">+ Tambah Reviewer</button>
            </div>
          </form>
        </div>
      `,
      onMount: (root) => {
        root.querySelector('#cancel-assign-btn').addEventListener('click', () => UiComponents.closeModal());
        root.querySelectorAll('[data-modal-remove-reviewer]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const reviewId = btn.dataset.modalRemoveReviewer;
            UiComponents.setLoading(true, 'Menghapus Reviewer...');
            try {
              const res = await JournalModel.removeReviewer(reviewId);
              UiComponents.closeModal();
              UiComponents.showToast(res.message || 'Reviewer dihapus.', 'success');
              await this.loadDashboardData();
            } catch (err) {
              UiComponents.showToast(err.message, 'error');
            } finally {
              UiComponents.setLoading(false);
            }
          });
        });
        root.querySelector('#form-assign-reviewer').addEventListener('submit', async (e) => {
          e.preventDefault();
          const revId = new FormData(e.target).get('reviewer_id');
          UiComponents.setLoading(true, 'Menugaskan reviewer...');
          try {
            await JournalModel.assignReviewer(sub.id, revId);
            UiComponents.closeModal();
            UiComponents.showToast('Reviewer berhasil ditugaskan secara Double-Blind!', 'success');
            await this.loadDashboardData();
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });
      }
    });
  }

  openCreateIssueModal() {
    UiComponents.openModal({
      title: 'Buat Volume & Nomor Baru (Issue)',
      size: 'max-w-lg',
      bodyHtml: `
        <form id="form-create-issue" class="space-y-4">
          <div class="grid grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Volume *</label>
              <input type="number" name="volume" required min="1" value="1" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Nomor *</label>
              <input type="number" name="number" required min="1" value="3" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Tahun *</label>
              <input type="number" name="year" required value="${new Date().getFullYear()}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Tema / Judul Edisi *</label>
            <input type="text" name="title" required placeholder="Contoh: Rekayasa Sistem Informasi & Data Science" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Status Awal</label>
            <select name="status" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              <option value="draft">Draft (Belum tampil di publik)</option>
              <option value="published">Published (Langsung tampil di Portal Publik)</option>
            </select>
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" id="cancel-iss-btn" class="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700">Batal</button>
            <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold btn-accent-cms">Simpan Edisi</button>
          </div>
        </form>
      `,
      onMount: (root) => {
        root.querySelector('#cancel-iss-btn').addEventListener('click', () => UiComponents.closeModal());
        root.querySelector('#form-create-issue').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          UiComponents.setLoading(true, 'Membuat edisi baru...');
          try {
            await JournalModel.createIssue(Object.fromEntries(fd.entries()));
            UiComponents.closeModal();
            UiComponents.showToast('Edisi jurnal baru berhasil dibuat!', 'success');
            await this.loadDashboardData();
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });
      }
    });
  }

  // ==========================================================================
  // ADMIN: USERS CRUD MODAL
  // ==========================================================================
  openUserFormModal(existingUser = null) {
    const isEdit = Boolean(existingUser);
    UiComponents.openModal({
      title: isEdit ? `Edit Pengguna: ${existingUser.full_name}` : 'Tambah Anggota / Dosen / Reviewer Baru',
      size: 'max-w-lg',
      bodyHtml: `
        <form id="form-admin-user" class="space-y-3.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap & Gelar *</label>
              <input type="text" name="full_name" required value="${UiComponents.escapeHtml(existingUser?.full_name || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Username *</label>
              <input type="text" name="username" required ${isEdit ? 'disabled' : ''} value="${UiComponents.escapeHtml(existingUser?.username || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm ${isEdit ? 'bg-slate-100 text-slate-500' : ''}" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Email *</label>
              <input type="email" name="email" required value="${UiComponents.escapeHtml(existingUser?.email || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">${isEdit ? 'Reset Password (Opsional)' : 'Password Akun *'}</label>
              <input type="password" name="${isEdit ? 'new_password' : 'password'}" ${isEdit ? '' : 'required'} minlength="8" autocomplete="new-password" placeholder="${isEdit ? 'Kosongkan jika tetap' : 'Minimal 8 karakter'}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Peran (Role)</label>
              <select name="role" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                ${Object.entries(ROLE_LABELS)
                  .map(
                    ([k, v]) =>
                      `<option value="${k}" ${(existingUser?.role || 'reviewer') === k ? 'selected' : ''}>${v}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Status Akun</label>
              <select name="status" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                <option value="active" ${(existingUser?.status || 'active') === 'active' ? 'selected' : ''}>Aktif</option>
                <option value="inactive" ${existingUser?.status === 'inactive' ? 'selected' : ''}>Nonaktif</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Afiliasi</label>
              <input type="text" name="affiliation" value="${UiComponents.escapeHtml(existingUser?.affiliation || 'Program Studi Sistem Informasi - UNINDRA')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">NIDN / ORCID</label>
              <input type="text" name="nidn_or_orcid" value="${UiComponents.escapeHtml(existingUser?.nidn_or_orcid || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" id="cancel-usr-btn" class="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700">Batal</button>
            <button type="submit" class="px-5 py-2 rounded-xl text-xs font-bold btn-accent-cms">${isEdit ? 'Simpan Perubahan' : 'Tambah Pengguna'}</button>
          </div>
        </form>
      `,
      onMount: (root) => {
        root.querySelector('#cancel-usr-btn').addEventListener('click', () => UiComponents.closeModal());
        root.querySelector('#form-admin-user').addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = Object.fromEntries(new FormData(e.target).entries());
          UiComponents.setLoading(true, isEdit ? 'Memperbarui pengguna...' : 'Menambahkan pengguna...');
          try {
            if (isEdit) {
              await JournalModel.updateUser({ ...payload, id: existingUser.id });
              UiComponents.showToast('Data pengguna berhasil diperbarui!', 'success');
            } else {
              await JournalModel.createUser(payload);
              UiComponents.showToast('Pengguna baru berhasil ditambahkan!', 'success');
            }
            UiComponents.closeModal();
            await this.loadDashboardData();
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });
      }
    });
  }

  // ==========================================================================
  // ADMIN: WHITE-LABEL CMS LIVE PREVIEW & SAVE
  // ==========================================================================
  bindCmsEditor() {
    const form = document.getElementById('form-cms-settings');
    if (!form) return;

    // Live color preview saat user menggeser color picker
    form.querySelectorAll('.cms-color-picker').forEach((input) => {
      input.addEventListener('input', () => {
        const hexSpan = input.nextElementSibling;
        if (hexSpan) hexSpan.textContent = input.value;
        const previewCfg = Object.fromEntries(new FormData(form).entries());
        CmsModel.applyThemeToDOM(previewCfg);
      });
    });

    // Upload Logo ke Drive via GAS
    const logoFileInput = document.getElementById('cms-logo-file-input');
    const logoUrlInput = document.getElementById('cms-logo-url-input');
    const logoPreview = document.getElementById('cms-logo-preview');

    logoFileInput?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      UiComponents.setLoading(true, 'Mengunggah logo baru...');
      try {
        const up = await JournalModel.uploadFile(file, 'cms_assets');
        if (logoUrlInput) logoUrlInput.value = up.url;
        if (logoPreview) logoPreview.src = up.url;
        CmsModel.applyThemeToDOM({ ...this.data.config, logo_url: up.url });
        UiComponents.showToast('Logo berhasil diunggah! Klik Simpan untuk menerapkan permanen.', 'success');
      } catch (err) {
        UiComponents.showToast(err.message, 'error');
      } finally {
        UiComponents.setLoading(false);
      }
    });

    // Reset ke warna & identitas default UNINDRA
    document.getElementById('btn-reset-unindra-theme')?.addEventListener('click', () => {
      form.querySelector('[name="primary_color"]').value = APP_CONFIG.DEFAULT_CMS.primary_color;
      form.querySelector('[name="secondary_color"]').value = APP_CONFIG.DEFAULT_CMS.secondary_color;
      form.querySelector('[name="accent_color"]').value = APP_CONFIG.DEFAULT_CMS.accent_color;
      form.querySelector('[name="logo_url"]').value = APP_CONFIG.DEFAULT_CMS.logo_url;
      if (logoPreview) logoPreview.src = APP_CONFIG.DEFAULT_CMS.logo_url;
      CmsModel.applyThemeToDOM(Object.fromEntries(new FormData(form).entries()));
      UiComponents.showToast('Palet warna dikembalikan ke identitas default UNINDRA. Klik Simpan untuk menyimpan.', 'info');
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(form).entries());
      UiComponents.setLoading(true, 'Menyimpan konfigurasi CMS White-Label...');
      try {
        const updated = await CmsModel.updateConfig(payload);
        this.data.config = updated;
        UiComponents.showToast('Tema & Pengaturan White-Label CMS berhasil disimpan!', 'success');
      } catch (err) {
        UiComponents.showToast(err.message, 'error');
      } finally {
        UiComponents.setLoading(false);
      }
    });
  }

  // ==========================================================================
  // ADMIN: ACTIVITY LOGS FILTER, LIVE REFRESH & EXPORT CSV
  // ==========================================================================
  bindActivityLogsPanel() {
    const searchEl = document.getElementById('log-search-input');
    const actionEl = document.getElementById('log-action-filter');
    const roleEl = document.getElementById('log-role-filter');
    const tbody = document.getElementById('activity-logs-tbody');

    const getFilteredLogs = () => {
      const q = String(searchEl?.value || '').trim().toLowerCase();
      const act = String(actionEl?.value || '');
      const role = String(roleEl?.value || '');
      return (this.data?.logs || []).filter((l) => {
        if (act && l.action !== act) return false;
        if (role && l.user_role !== role) return false;
        if (q) {
          const hay = `${l.user_name || ''} ${l.username || ''} ${l.action || ''} ${l.details || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    };

    const applyFilter = () => {
      if (tbody) tbody.innerHTML = DashboardView.renderActivityLogRows(getFilteredLogs());
    };

    searchEl?.addEventListener('input', applyFilter);
    actionEl?.addEventListener('change', applyFilter);
    roleEl?.addEventListener('change', applyFilter);

    document.getElementById('btn-refresh-logs')?.addEventListener('click', async () => {
      UiComponents.setLoading(true, 'Memperbarui log aktivitas live...');
      try {
        const fresh = await JournalModel.getActivityLogs();
        this.data.logs = fresh.logs || [];
        this.data.activeUsers = fresh.activeUsers || [];
        this.renderActiveView();
        UiComponents.showToast('Log aktivitas & daftar pengguna aktif diperbarui!', 'success');
      } catch (err) {
        UiComponents.showToast(err.message, 'error');
      } finally {
        UiComponents.setLoading(false);
      }
    });

    document.getElementById('btn-export-logs-csv')?.addEventListener('click', async () => {
      const rows = getFilteredLogs();
      if (!rows.length) {
        UiComponents.showToast('Tidak ada data log untuk diekspor.', 'warning');
        return;
      }
      const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['ID', 'Waktu', 'Nama Pengguna', 'Username', 'Peran', 'Kategori Aksi', 'Rincian Aktivitas'];
      const lines = [
        header.map(escCsv).join(','),
        ...rows.map((r) =>
          [r.id, r.timestamp, r.user_name || r.user_id, r.username || '', r.user_role || '', r.action, r.details]
            .map(escCsv)
            .join(',')
        )
      ];
      const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SemnasRistekSI_Activity_Logs_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      await JournalModel.logActivity('EXPORT_LOGS', `Mengekspor ${rows.length} baris audit log aktivitas ke CSV.`);
      UiComponents.showToast(`Berhasil mengekspor ${rows.length} baris log ke CSV!`, 'success');
    });
  }

  // ==========================================================================
  // PROFILE FORM
  // ==========================================================================
  bindProfileForm() {
    const form = document.getElementById('form-user-profile');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(form).entries());
      UiComponents.setLoading(true, 'Menyimpan profil...');
      try {
        const res = await JournalModel.updateProfile(payload);
        await AuthModel.updateStoredUser(res.user);
        this.data.user = res.user;
        DashboardView.renderSidebar(this.data.user, this.activeTab);
        UiComponents.showToast('Profil Anda berhasil diperbarui!', 'success');
      } catch (err) {
        UiComponents.showToast(err.message, 'error');
      } finally {
        UiComponents.setLoading(false);
      }
    });
  }

  // ==========================================================================
  // GLOBAL EVENT DELEGATION
  // ==========================================================================
  bindGlobalEvents() {
    document.getElementById('btn-toggle-sidebar')?.addEventListener('click', () => this.toggleMobileSidebar(true));
    document.getElementById('sidebar-mobile-backdrop')?.addEventListener('click', () => this.toggleMobileSidebar(false));

    document.getElementById('btn-open-help')?.addEventListener('click', () => {
      HelpCenterView.open(this.data?.config || CmsModel.getCachedConfig());
    });

    document.getElementById('btn-start-tour')?.addEventListener('click', () => {
      GuidedTourView.start(this.data?.user || AuthModel.getCurrentUser());
    });

    document.getElementById('btn-logout')?.addEventListener('click', async () => {
      if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
      await JournalModel.notifyLogout();
      AuthModel.clearSession();
      window.location.href = 'index.html';
    });

    document.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-replay-tour-inline')) {
        GuidedTourView.start(this.data?.user || AuthModel.getCurrentUser());
        return;
      }

      const navBtn = e.target.closest('[data-nav-tab]');
      if (navBtn) {
        this.switchTab(navBtn.dataset.navTab);
        return;
      }

      const quickNav = e.target.closest('[data-quick-nav]');
      if (quickNav) {
        this.switchTab(quickNav.dataset.quickNav);
        return;
      }

      const revBtn = e.target.closest('[data-open-revision]');
      if (revBtn) {
        this.openRevisionModal(revBtn.dataset.openRevision);
        return;
      }

      const loaBtn = e.target.closest('[data-download-loa]');
      if (loaBtn) {
        const sub = this.data?.submissions?.find((s) => s.id === loaBtn.dataset.downloadLoa);
        if (sub) {
          JournalModel.logActivity('DOWNLOAD_LOA', `Membuka/Mengunduh PDF LoA resmi untuk naskah ${sub.id} (${sub.title}).`);
          PdfGeneratorView.openLoAModal(sub, this.data.config);
        }
        return;
      }

      const reviewFormBtn = e.target.closest('[data-open-review-form]');
      if (reviewFormBtn) {
        this.openReviewFormModal(reviewFormBtn.dataset.openReviewForm);
        return;
      }

      const certBtn = e.target.closest('[data-download-cert]');
      if (certBtn) {
        const rev = this.data?.reviews?.find((r) => r.id === certBtn.dataset.downloadCert);
        if (rev) {
          JournalModel.logActivity('DOWNLOAD_CERT', `Membuka/Mengunduh E-Sertifikat Reviewer untuk review ${rev.id}.`);
          PdfGeneratorView.openReviewerCertificateModal(rev, this.data.user, this.data.config);
        }
        return;
      }

      const edManageBtn = e.target.closest('[data-open-editorial-manage]');
      if (edManageBtn) {
        this.openEditorialManageModal(edManageBtn.dataset.openEditorialManage);
        return;
      }

      const assignEditorBtn = e.target.closest('[data-open-assign-editor]');
      if (assignEditorBtn) {
        this.openAssignEditorModal(assignEditorBtn.dataset.openAssignEditor);
        return;
      }

      const roundsBtn = e.target.closest('[data-open-rounds]');
      if (roundsBtn) {
        this.openRoundsModal(roundsBtn.dataset.openRounds);
        return;
      }

      const discBtn = e.target.closest('[data-open-discussion]');
      if (discBtn) {
        this.openDiscussionModal(discBtn.dataset.openDiscussion, discBtn.dataset.discussionTab || 'history');
        return;
      }

      const removeEditorBtn = e.target.closest('[data-remove-editor]');
      if (removeEditorBtn) {
        const subId = removeEditorBtn.dataset.removeEditor;
        const editorId = removeEditorBtn.dataset.editorId;
        UiComponents.setLoading(true, 'Menghapus Editor dari naskah...');
        try {
          const res = await JournalModel.removeEditor(subId, editorId);
          UiComponents.showToast(res.message || 'Editor berhasil dihapus.', 'success');
          await this.loadDashboardData();
        } catch (err) {
          UiComponents.showToast(err.message, 'error');
        } finally {
          UiComponents.setLoading(false);
        }
        return;
      }

      const removeReviewerBtn = e.target.closest('[data-remove-reviewer]');
      if (removeReviewerBtn) {
        const reviewId = removeReviewerBtn.dataset.removeReviewer;
        UiComponents.setLoading(true, 'Menghapus Reviewer dari naskah...');
        try {
          const res = await JournalModel.removeReviewer(reviewId);
          UiComponents.showToast(res.message || 'Reviewer berhasil dihapus.', 'success');
          await this.loadDashboardData();
        } catch (err) {
          UiComponents.showToast(err.message, 'error');
        } finally {
          UiComponents.setLoading(false);
        }
        return;
      }

      const assignBtn = e.target.closest('[data-open-assign-reviewer]');
      if (assignBtn) {
        this.openAssignReviewerModal(assignBtn.dataset.openAssignReviewer);
        return;
      }

      if (e.target.closest('#btn-open-create-issue')) {
        this.openCreateIssueModal();
        return;
      }

      const toggleIssBtn = e.target.closest('[data-toggle-issue-status]');
      if (toggleIssBtn) {
        const id = toggleIssBtn.dataset.toggleIssueStatus;
        const nextStatus = toggleIssBtn.dataset.currentStatus === 'published' ? 'draft' : 'published';
        UiComponents.setLoading(true, 'Memperbarui status edisi...');
        try {
          await JournalModel.updateIssue({ id, status: nextStatus });
          UiComponents.showToast(`Edisi berhasil diubah ke status ${nextStatus.toUpperCase()}.`, 'success');
          await this.loadDashboardData();
        } catch (err) {
          UiComponents.showToast(err.message, 'error');
        } finally {
          UiComponents.setLoading(false);
        }
        return;
      }

      if (e.target.closest('#btn-open-create-user')) {
        this.openUserFormModal(null);
        return;
      }

      const editUserBtn = e.target.closest('[data-edit-user]');
      if (editUserBtn) {
        const u = this.data?.users?.find((x) => x.id === editUserBtn.dataset.editUser);
        if (u) this.openUserFormModal(u);
        return;
      }

      const uploadPayBtn = e.target.closest('[data-upload-payment-proof]');
      if (uploadPayBtn) {
        this.openUploadPaymentProofModal(uploadPayBtn.dataset.uploadPaymentProof);
        return;
      }

      const verifyPartBtn = e.target.closest('[data-verify-participant-payment]');
      if (verifyPartBtn) {
        const id = verifyPartBtn.dataset.verifyParticipantPayment;
        const paymentStatus = verifyPartBtn.dataset.paymentStatus;
        UiComponents.setLoading(true, 'Memperbarui status pembayaran peserta...');
        try {
          const res = await JournalModel.updateParticipantPayment(id, paymentStatus);
          UiComponents.showToast(res.message || 'Status pembayaran peserta diperbarui.', 'success');
          await this.loadDashboardData();
        } catch (err) {
          UiComponents.showToast(err.message, 'error');
        } finally {
          UiComponents.setLoading(false);
        }
        return;
      }

      const verifySubBtn = e.target.closest('[data-verify-submission-payment]');
      if (verifySubBtn) {
        const id = verifySubBtn.dataset.verifySubmissionPayment;
        const paymentStatus = verifySubBtn.dataset.paymentStatus;
        UiComponents.setLoading(true, 'Memperbarui status pembayaran naskah...');
        try {
          const res = await JournalModel.updateSubmissionPayment(id, paymentStatus);
          UiComponents.showToast(res.message || 'Status pembayaran naskah diperbarui.', 'success');
          await this.loadDashboardData();
        } catch (err) {
          UiComponents.showToast(err.message, 'error');
        } finally {
          UiComponents.setLoading(false);
        }
      }
    });
  }

  openUploadPaymentProofModal(subId) {
    const sub = this.data?.submissions?.find((s) => s.id === subId);
    if (!sub) return;

    const bodyHtml = `
      <form id="form-upload-payment-proof" class="space-y-4">
        <div class="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-slate-700 space-y-1">
          <div class="font-bold text-cms-secondary">${UiComponents.escapeHtml(sub.title)}</div>
          <div>Transfer APC (Gel. 1 Rp 175.000 / Gel. 2 Rp 250.000) ke:</div>
          <div>&bull; <strong>Bank Mandiri 1290004012353</strong> a.n. Dwi Marlina</div>
          <div>&bull; Konfirmasi WA: <strong>081381674008</strong></div>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">File Bukti Transfer (JPG, PNG, PDF) *</label>
          <input type="file" name="proof_file" required accept=".jpg,.jpeg,.png,.pdf" class="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:font-bold file:bg-slate-100 file:text-cms-secondary hover:file:bg-slate-200" />
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl text-sm font-bold btn-accent-cms shadow">
          Kirim Bukti Pembayaran
        </button>
      </form>
    `;

    UiComponents.openModal({
      title: 'Unggah Bukti Pembayaran APC',
      bodyHtml,
      size: 'max-w-md',
      onMount: (root) => {
        const form = root.querySelector('#form-upload-payment-proof');
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fileInput = form.querySelector('input[name="proof_file"]');
          const file = fileInput?.files?.[0];
          if (!file) {
            UiComponents.showToast('Pilih file bukti pembayaran terlebih dahulu.', 'error');
            return;
          }
          UiComponents.setLoading(true, 'Mengunggah bukti pembayaran...');
          try {
            const res = await JournalModel.uploadPaymentProof(subId, file);
            UiComponents.closeModal();
            UiComponents.showToast(res.message || 'Bukti pembayaran berhasil diunggah.', 'success');
            await this.loadDashboardData();
          } catch (err) {
            UiComponents.showToast(err.message, 'error');
          } finally {
            UiComponents.setLoading(false);
          }
        });
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const controller = new DashboardController();
  controller.init();
});
