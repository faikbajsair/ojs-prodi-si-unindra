import { ROLE_LABELS, SUBMISSION_STATUS, REVIEW_RECOMMENDATIONS, ADMIN_ROLES, COORDINATOR_ROLES, EDITORIAL_ROLES, ACTIVITY_ACTION_META } from '../config.js';
import { UiComponents } from './UiComponents.js';

/**
 * View Layer untuk Dashboard RBAC (dashboard.html)
 * Meng-handle seluruh panel: Overview, Author (Wizard 3 langkah & Tracker),
 * Reviewer (Double-Blind), Editorial, Issues, Users, White-Label CMS, dan Profil.
 */
export class DashboardView {
  static getNavigationItems(user) {
    const role = user?.role || 'author';
    const isEditorial = EDITORIAL_ROLES.includes(role);
    const isCoordinator = COORDINATOR_ROLES.includes(role);
    const isAdmin = ADMIN_ROLES.includes(role);
    const isReviewer = role === 'reviewer' || isEditorial;

    const items = [
      { id: 'overview', label: 'Ringkasan Dashboard', icon: '📊', visible: true },
      { id: 'author-submit', label: 'Submit Naskah Baru', icon: '✍️', visible: true },
      { id: 'author-submissions', label: 'Naskah Saya & LoA', icon: '📄', visible: true },
      { id: 'reviewer-queue', label: 'Tugas Review (Double-Blind)', icon: '🔍', visible: isReviewer },
      { id: 'editorial-submissions', label: 'Manajemen Naskah, Editor & Reviewer', icon: '🗂️', visible: isEditorial },
      { id: 'editorial-issues', label: 'Volume & Nomor (Issues)', icon: '📚', visible: isEditorial },
      { id: 'admin-payments', label: 'Peserta & Pembayaran', icon: '💳', visible: isEditorial },
      { id: 'admin-users', label: 'Manajemen Pengguna (Editor & Reviewer)', icon: '👥', visible: isAdmin || isCoordinator },
      { id: 'admin-cms', label: 'White-Label CMS', icon: '🎨', visible: isAdmin },
      { id: 'admin-logs', label: 'Log Aktivitas', icon: '🛡️', visible: isAdmin },
      { id: 'profile', label: 'Profil & Keamanan', icon: '⚙️', visible: true }
    ];

    return items.filter((i) => i.visible);
  }

  static renderSidebar(user, activeTab) {
    const navEl = document.getElementById('dashboard-nav');
    const userBox = document.getElementById('sidebar-user-info');
    if (userBox && user) {
      userBox.innerHTML = `
        <div class="font-bold text-white text-sm truncate">${UiComponents.escapeHtml(user.full_name)}</div>
        <div class="text-[11px] text-sky-200 truncate">${UiComponents.escapeHtml(ROLE_LABELS[user.role] || user.role)}</div>
      `;
    }

    if (!navEl) return;
    const items = this.getNavigationItems(user);
    navEl.innerHTML = items
      .map(
        (item) => `
        <button type="button" data-nav-tab="${item.id}" class="sidebar-link ${activeTab === item.id ? 'active' : ''}">
          <span class="text-base leading-none">${item.icon}</span>
          <span class="truncate">${UiComponents.escapeHtml(item.label)}</span>
        </button>
      `
      )
      .join('');
  }

  // ==========================================================================
  // 1. OVERVIEW TAB
  // ==========================================================================
  static renderOverview(data) {
    const { user, stats, submissions, reviews, logs } = data;
    const isEditorial = EDITORIAL_ROLES.includes(user.role);
    const mySubs = submissions.filter((s) => s.author_id === user.id);
    const myPendingReviews = reviews.filter((r) => r.reviewer_id === user.id && r.status !== 'completed');

    const kpiCards = isEditorial
      ? [
        ['Total Naskah Masuk', stats.total_submissions, 'bg-sky-50 text-sky-800 border-sky-200'],
        ['Sedang Direview', stats.under_review, 'bg-amber-50 text-amber-800 border-amber-200'],
        ['Terpublikasi', stats.published, 'bg-emerald-50 text-emerald-800 border-emerald-200'],
        ['Total Pengguna', stats.total_users, 'bg-indigo-50 text-indigo-800 border-indigo-200']
      ]
      : [
        ['Naskah Saya', mySubs.length, 'bg-sky-50 text-sky-800 border-sky-200'],
        ['Diterima / Terbit', mySubs.filter((s) => ['accepted', 'published'].includes(s.status)).length, 'bg-emerald-50 text-emerald-800 border-emerald-200'],
        ['Perlu Revisi', mySubs.filter((s) => s.status === 'revision_required').length, 'bg-orange-50 text-orange-800 border-orange-200'],
        ['Tugas Review Aktif', myPendingReviews.length, 'bg-amber-50 text-amber-800 border-amber-200']
      ];

    return `
      <div class="space-y-6">
        <!-- Welcome Banner -->
        <div class="hero-unindra text-white rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg">
          <div>
            <span class="inline-block px-3 py-1 rounded-full text-xs font-bold bg-white/15 text-sky-100 mb-2">
              ${UiComponents.escapeHtml(ROLE_LABELS[user.role] || user.role)}
            </span>
            <h2 class="text-2xl font-extrabold">Selamat Datang, ${UiComponents.escapeHtml(user.full_name)}</h2>
            <p class="text-sm text-sky-100 mt-1">
              Kelola pengiriman artikel, penilaian Double-Blind, penerbitan LoA, dan tampilan White-Label dari satu tempat.
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" data-quick-nav="author-submit" class="px-4 py-2.5 rounded-xl text-xs font-bold btn-accent-cms">
              + Submit Naskah Baru
            </button>
            ${isEditorial
        ? `<button type="button" data-quick-nav="editorial-submissions" class="px-4 py-2.5 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/25 transition">Kelola Editorial</button>`
        : ''
      }
          </div>
        </div>

        <!-- KPI Stats -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          ${kpiCards
        .map(
          ([label, val, cls]) => `
            <div class="academic-card p-5 border ${cls}">
              <div class="text-xs font-bold uppercase tracking-wider opacity-80">${label}</div>
              <div class="text-3xl font-extrabold mt-2">${val}</div>
            </div>`
        )
        .join('')}
        </div>

        <!-- Quick Status & Activity Logs -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div class="academic-card p-5 space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="font-bold text-cms-secondary">Naskah Terbaru</h3>
              <button type="button" data-quick-nav="${isEditorial ? 'editorial-submissions' : 'author-submissions'}" class="text-xs font-bold text-cms-secondary underline">Lihat Semua</button>
            </div>
            ${submissions.length === 0
        ? `<p class="text-xs text-slate-500 py-4 text-center">Belum ada naskah.</p>`
        : `<div class="space-y-2.5">
                    ${submissions
          .slice(0, 4)
          .map(
            (s) => `
                      <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3">
                        <div class="min-w-0">
                          <div class="text-xs font-bold text-slate-800 line-clamp-1">${UiComponents.escapeHtml(s.title)}</div>
                          <div class="text-[11px] text-slate-500 mt-0.5">${UiComponents.escapeHtml(s.author_name || '')} &bull; ${UiComponents.formatDate(s.created_at)}</div>
                        </div>
                        <div class="shrink-0">${UiComponents.renderStatusBadge(s.status)}</div>
                      </div>`
          )
          .join('')}
                  </div>`
      }
          </div>

          <div class="academic-card p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-bold text-cms-secondary">${logs && logs.length ? 'Aktivitas Pengguna Terbaru' : 'Panduan Cepat Pengguna'}</h3>
              ${logs && logs.length
        ? `<button type="button" data-quick-nav="admin-logs" class="text-xs font-bold text-cms-secondary underline">Monitor Lengkap →</button>`
        : ''
      }
            </div>
            ${logs && logs.length
        ? `<div class="space-y-2 max-h-64 overflow-y-auto pr-1">
                    ${logs
          .slice(0, 6)
          .map(
            (l) => `
                      <div class="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                        <div class="flex items-center justify-between gap-2">
                          <div class="flex items-center gap-1.5 min-w-0">
                            <span class="font-bold text-slate-900 truncate">${UiComponents.escapeHtml(l.user_name || l.user_id)}</span>
                            ${UiComponents.renderActionBadge(l.action)}
                          </div>
                          <span class="text-[10px] text-slate-400 shrink-0">${UiComponents.formatRelativeTime(l.timestamp)}</span>
                        </div>
                        <div class="text-slate-600 line-clamp-2">${UiComponents.escapeHtml(l.details)}</div>
                      </div>`
          )
          .join('')}
                  </div>`
        : this._renderRoleWorkflowGuide(user.role)
      }
          </div>
        </div>

        ${logs && logs.length
        ? `<div class="academic-card p-5 sm:p-6 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 class="font-bold text-cms-secondary text-base">Panduan Tahapan Alur Kerja OJS (Penulis Submit → Selesai)</h3>
                    <p class="text-xs text-slate-500">Panduan ringkas sesuai peran <strong>${UiComponents.escapeHtml(ROLE_LABELS[user.role] || user.role)}</strong> agar proses pengelolaan berjalan lancar.</p>
                  </div>
                  <button type="button" id="btn-replay-tour-inline" class="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-100">Putar Tur Panduan</button>
                </div>
                ${this._renderRoleWorkflowGuide(user.role, true)}
              </div>`
        : ''
      }
      </div>
    `;
  }

  static _renderRoleWorkflowGuide(role, isGrid = false) {
    const isEditorial = EDITORIAL_ROLES.includes(role);
    const isReviewer = role === 'reviewer';

    const steps = isEditorial
      ? [
        ['1. Pemakalah Submit Makalah', 'Pemakalah mendaftar & mengirim naskah (.docx/.pdf) lewat Wizard 3 Langkah. Status awal: Submitted.', 'bg-sky-50 border-sky-200 text-sky-900', ''],
        ['2. Manajemen Editor Cek Turnitin (≤ 30%)', 'Manajemen Editor menerima notifikasi pertama, memeriksa template & Turnitin (≤ 30%), lalu memberi info Revision / Rejected / Accepted.', 'bg-amber-50 border-amber-200 text-amber-900', 'editorial-submissions'],
        ['3. Pembayaran Pemakalah & Verifikasi', 'Jika Accepted, Pemakalah transfer ke Bank Mandiri 1290004012353 (a.n. Dwi Marlina) & unggah bukti. Sekprodi / Kaprodi verifikasi Lunas.', 'bg-indigo-50 border-indigo-200 text-indigo-900', 'admin-payments'],
        ['4. Manajemen Editor Pilih Editor', 'Setelah bayar diterima, Manajemen Editor memilih Editor (+ Editor). Editor me-review & memberi komentar revisi/minor ke Pemakalah.', 'bg-violet-50 border-violet-200 text-violet-900', 'editorial-submissions'],
        ['5. Editor Undang Reviewer', 'Editor mengundang Reviewer (+ Reviewer) sesuai bidang ilmu untuk menelaah substansi, metodologi, & memberi rekomendasi.', 'bg-orange-50 border-orange-200 text-orange-900', 'editorial-submissions'],
        ['6. Finalisasi, LoA, Publish & Sertifikat', 'Setelah revisi selesai/Accepted, Editor konfirmasi ke Pemakalah, Kaprodi/Sekprodi terbitkan LoA, Editor Publish ke Vol. 11 & kirim Sertifikat.', 'bg-emerald-50 border-emerald-200 text-emerald-900', 'editorial-issues']
      ]
      : isReviewer
        ? [
          ['1. Undangan dari Editor', 'Editor mengundang Anda untuk menelaah naskah secara Double-Blind sesuai bidang keahlian.', 'bg-sky-50 border-sky-200 text-sky-900', ''],
          ['2. Buka Menu "Tugas Review (Double-Blind)"', 'Klik menu "Tugas Review (Double-Blind)" di sidebar kiri. Naskah tampil tanpa identitas penulis (anonim).', 'bg-amber-50 border-amber-200 text-amber-900', 'reviewer-queue'],
          ['3. Telaah Substansi & Isi Rekomendasi', 'Periksa substansi, metodologi, kebaruan & referensi, lalu berikan komentar dan rekomendasi (Diterima / Revisi / Ditolak) kepada Editor.', 'bg-indigo-50 border-indigo-200 text-indigo-900', 'reviewer-queue'],
          ['4. Kirim Hasil Review & E-Sertifikat', 'Hasil review diteruskan kembali ke Editor, dan tombol "Unduh E-Sertifikat Reviewer (PDF)" langsung aktif otomatis!', 'bg-emerald-50 border-emerald-200 text-emerald-900', 'reviewer-queue']
        ]
        : [
          ['1. Submit Makalah', 'Gunakan Wizard 3 langkah di menu "Submit Naskah Baru" sesuai template resmi.', 'bg-cms-primary-soft border-cms-primary-soft text-cms-secondary', 'author-submit'],
          ['2. Cek Turnitin (≤ 30%) & Bayar APC', 'Koordinator Editor memeriksa template & Turnitin (≤ 30%). Jika Accepted, unggah bukti bayar APC di "Naskah Saya & LoA".', 'bg-slate-50 border-slate-200 text-slate-800', 'author-submissions'],
          ['3. Review Editor & Reviewer (Revisi)', 'Setelah pembayaran diverifikasi, Editor & Reviewer memeriksa naskah. Jika ada catatan revisi/minor, unggah file revisi di kartu naskah.', 'bg-orange-50 border-orange-200 text-orange-900', 'author-submissions'],
          ['4. LoA Resmi, Publish & E-Sertifikat', 'Setelah dinyatakan selesai/Accepted, unduh LoA PDF otomatis sebelum artikel diterbitkan ke Prosiding SEMNAS RISTEK 2027.', 'bg-amber-50 border-amber-200 text-amber-900', 'author-submissions']
        ];

    if (isGrid) {
      return `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          ${steps
          .map(
            ([title, desc, cls, nav]) => `
            <div class="p-3.5 rounded-xl border ${cls} flex flex-col justify-between gap-2">
              <div>
                <div class="font-bold mb-1">${title}</div>
                <p class="opacity-90 leading-relaxed">${desc}</p>
              </div>
              ${nav
                ? `<button type="button" data-quick-nav="${nav}" class="self-start text-[11px] font-bold underline mt-1">Buka Menu →</button>`
                : ''
              }
            </div>`
          )
          .join('')}
        </div>
      `;
    }

    return `
      <ul class="space-y-2.5 text-xs">
        ${steps
        .map(
          ([title, desc, cls, nav]) => `
          <li class="p-3 rounded-xl border ${cls} flex items-start justify-between gap-2">
            <div><strong>${title}:</strong> ${desc}</div>
            ${nav
              ? `<button type="button" data-quick-nav="${nav}" class="shrink-0 text-[11px] font-bold underline">Buka →</button>`
              : ''
            }
          </li>`
        )
        .join('')}
      </ul>
    `;
  }

  // ==========================================================================
  // 2. AUTHOR: 3-STEP SUBMISSION WIZARD
  // ==========================================================================
  static renderAuthorSubmitWizard(config) {
    return `
      <div class="max-w-3xl mx-auto space-y-6">
        <div class="academic-card p-6">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 class="text-xl font-extrabold text-cms-secondary">Submission Wizard (3 Langkah Mudah)</h2>
              <p class="text-xs text-slate-500 mt-0.5">Kirim naskah penelitian Anda ke redaksi secara mudah dan terpandu.</p>
            </div>
            <a href="${UiComponents.escapeHtml(config.template_doc_url || '#')}" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl text-xs font-bold border border-cms-secondary text-cms-secondary hover:bg-cms-primary-soft">
              Unduh Template (.docx)
            </a>
          </div>

          <!-- Indikator 3 Langkah -->
          <div class="grid grid-cols-3 gap-2 mb-6" id="wizard-step-indicators">
            <div data-wstep="1" class="wizard-ind p-3 rounded-xl border-2 border-cms-secondary bg-cms-primary-soft text-center">
              <div class="text-xs font-extrabold text-cms-secondary">Langkah 1</div>
              <div class="text-[11px] text-slate-700 font-semibold">Metadata Artikel</div>
            </div>
            <div data-wstep="2" class="wizard-ind p-3 rounded-xl border border-slate-200 bg-slate-50 text-center">
              <div class="text-xs font-extrabold text-slate-500">Langkah 2</div>
              <div class="text-[11px] text-slate-500">Upload Naskah</div>
            </div>
            <div data-wstep="3" class="wizard-ind p-3 rounded-xl border border-slate-200 bg-slate-50 text-center">
              <div class="text-xs font-extrabold text-slate-500">Langkah 3</div>
              <div class="text-[11px] text-slate-500">Konfirmasi & Kirim</div>
            </div>
          </div>

          <form id="form-submission-wizard" class="space-y-5">
            <!-- STEP 1 -->
            <div data-wizard-panel="1" class="space-y-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Judul Artikel Ilmiah *</label>
                <input type="text" name="title" required placeholder="Tuliskan judul artikel secara lengkap dan spesifik..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[var(--cms-primary)] focus:outline-none" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Abstrak (150 - 300 Kata) *</label>
                <textarea name="abstract" rows="5" required placeholder="Ringkasan latar belakang, metode penelitian, hasil utama, dan kesimpulan..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[var(--cms-primary)] focus:outline-none"></textarea>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Kata Kunci (pisahkan dengan koma) *</label>
                <input type="text" name="keywords" required placeholder="Contoh: Sistem Informasi, COBIT 2019, Audit TI, UNINDRA" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div class="flex justify-end">
                <button type="button" id="wizard-next-1" class="px-6 py-2.5 rounded-xl text-sm font-bold btn-primary-cms">Lanjut ke Upload File →</button>
              </div>
            </div>

            <!-- STEP 2 -->
            <div data-wizard-panel="2" class="hidden space-y-4">
              <div class="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>Tips Double-Blind Review:</strong> Pastikan file naskah (.docx atau .pdf) sudah mengikuti template jurnal dan tidak mencantumkan identitas penulis di isi naskah agar penilaian objektif.
              </div>
              <div class="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center bg-slate-50 hover:border-[var(--cms-secondary)] transition">
                <input type="file" id="wizard-file-input" accept=".doc,.docx,.pdf" class="hidden" />
                <label for="wizard-file-input" class="cursor-pointer inline-flex flex-col items-center gap-2">
                  <span class="w-12 h-12 rounded-full bg-cms-primary-soft text-cms-secondary flex items-center justify-center text-xl">📎</span>
                  <span class="text-sm font-bold text-cms-secondary">Klik untuk Pilih File Naskah (.docx / .pdf)</span>
                  <span class="text-xs text-slate-500">Maksimal 8 MB &bull; Otomatis tersimpan aman ke Google Drive</span>
                </label>
                <div id="wizard-file-status" class="mt-3 text-xs font-semibold text-slate-600">Belum ada file dipilih.</div>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Atau Tempel Tautan Google Drive Naskah (Opsional)</label>
                <input type="url" name="file_manuscript_url" id="wizard-file-url" placeholder="https://drive.google.com/..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div class="flex items-center justify-between">
                <button type="button" id="wizard-back-2" class="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-100">← Kembali</button>
                <button type="button" id="wizard-next-2" class="px-6 py-2.5 rounded-xl text-sm font-bold btn-primary-cms">Lanjut ke Konfirmasi →</button>
              </div>
            </div>

            <!-- STEP 3 -->
            <div data-wizard-panel="3" class="hidden space-y-4">
              <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm" id="wizard-summary-box"></div>
              <label class="flex items-start gap-2.5 text-xs text-slate-700 bg-cms-primary-soft p-3.5 rounded-xl border border-cms-primary-soft cursor-pointer">
                <input type="checkbox" id="wizard-agree-check" required class="mt-0.5 rounded" />
                <span>Saya menyatakan bahwa naskah ini adalah karya asli (bebas plagiarisme), belum pernah dipublikasikan di jurnal lain, dan bersedia mengikuti proses <em>Double-Blind Peer Review</em>.</span>
              </label>
              <div class="flex items-center justify-between">
                <button type="button" id="wizard-back-3" class="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-100">← Kembali</button>
                <button type="submit" class="px-7 py-2.5 rounded-xl text-sm font-bold btn-accent-cms">Kirim Naskah Sekarang ✓</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 3. AUTHOR: MY SUBMISSIONS + VISUAL STATUS TRACKER + REVISION + LOA
  // ==========================================================================
  static renderAuthorSubmissions(data) {
    const mySubs = data.submissions.filter((s) => s.author_id === data.user.id);

    if (!mySubs.length) {
      return `
        <div class="academic-card p-10 text-center space-y-3">
          <div class="text-4xl">📄</div>
          <h3 class="text-lg font-bold text-cms-secondary">Anda Belum Memiliki Naskah</h3>
          <p class="text-xs text-slate-500 max-w-md mx-auto">Mulai kirimkan artikel ilmiah pertama Anda melalui Wizard 3 Langkah yang ramah pemula.</p>
          <button type="button" data-quick-nav="author-submit" class="px-5 py-2.5 rounded-xl text-xs font-bold btn-accent-cms">+ Submit Naskah Pertama</button>
        </div>
      `;
    }

    return `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-cms-secondary">Naskah Saya & Status Publikasi</h2>
            <p class="text-xs text-slate-500">Pantau progres review, unggah revisi, dan unduh LoA resmi secara otomatis.</p>
          </div>
          <button type="button" data-quick-nav="author-submit" class="px-4 py-2 rounded-xl text-xs font-bold btn-accent-cms">+ Submit Naskah Baru</button>
        </div>

        ${mySubs
        .map((sub) => {
          const canLoA = ['accepted', 'published'].includes(sub.status);
          const canRevise = !['published', 'rejected'].includes(sub.status);
          const reviews = sub.reviews || [];

          return `
              <div class="academic-card p-5 sm:p-6 space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="space-y-1 flex-1 min-w-[240px]">
                    <div class="flex flex-wrap items-center gap-2 text-xs">
                      <span class="font-mono font-bold text-slate-500">${UiComponents.escapeHtml(sub.id)}</span>
                      ${UiComponents.renderStatusBadge(sub.status)}
                      ${this.renderPaymentBadge(sub.payment_status || 'belum_bayar')}
                      ${sub.plagiarism_score ? `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">Plagiasi: ${UiComponents.escapeHtml(sub.plagiarism_score)}%</span>` : ''}
                    </div>
                    <h3 class="text-base sm:text-lg font-bold text-cms-secondary">${UiComponents.escapeHtml(sub.title)}</h3>
                    <p class="text-xs text-slate-500">Dikirim: ${UiComponents.formatDate(sub.created_at)} &bull; Diperbarui: ${UiComponents.formatDate(sub.updated_at)}</p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    ${sub.file_manuscript_url
              ? `<a href="${UiComponents.escapeHtml(sub.file_manuscript_url)}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-100">Lihat Naskah</a>`
              : ''
            }
                    ${canRevise
              ? `<button type="button" data-open-revision="${UiComponents.escapeHtml(sub.id)}" class="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-orange-500 text-white hover:bg-orange-600">Unggah Revisi</button>`
              : ''
            }
                    ${sub.payment_proof_url
              ? `<a href="${UiComponents.escapeHtml(sub.payment_proof_url)}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg text-xs font-bold border border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100">Bukti Bayar</a>`
              : ''
            }
                    ${sub.payment_status !== 'lunas'
              ? `<button type="button" data-upload-payment-proof="${UiComponents.escapeHtml(sub.id)}" class="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700">Upload Bukti Bayar</button>`
              : ''
            }
                    ${canLoA
              ? `<button type="button" data-download-loa="${UiComponents.escapeHtml(sub.id)}" class="px-4 py-1.5 rounded-lg text-xs font-bold btn-accent-cms">Unduh LoA Resmi (PDF)</button>`
              : ''
            }
                    <button type="button" data-open-discussion="${UiComponents.escapeHtml(sub.id)}" class="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100">
                      💬 Diskusi &amp; Riwayat Revisi (${(sub.discussions || []).length})
                    </button>
                  </div>
                </div>

                <!-- Visual Status Tracker -->
                <div class="overflow-x-auto">
                  ${UiComponents.renderVisualStatusTracker(sub.status)}
                </div>

                <!-- Catatan & File Revisi dari Editor -->
                ${(sub.editor_notes || sub.editor_file_url)
              ? `<div class="border-t border-slate-100 pt-3 space-y-2">
                        <div class="text-xs font-bold text-cms-secondary">Catatan &amp; File Revisi dari Editor:</div>
                        <div class="p-3 rounded-xl bg-sky-50/80 border border-sky-200 text-xs space-y-2">
                          ${sub.editor_notes ? `<p class="text-slate-700 leading-relaxed whitespace-pre-line">${UiComponents.escapeHtml(sub.editor_notes)}</p>` : ''}
                          ${sub.editor_file_url ? `<div><a href="${UiComponents.escapeHtml(sub.editor_file_url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cms-secondary text-white font-bold hover:brightness-110">📎 Unduh File Revisi / Komentar Editor ↗</a></div>` : ''}
                        </div>
                      </div>`
              : ''
            }

                <!-- Catatan Reviewer (Double-Blind: identitas reviewer disembunyikan) -->
                ${reviews.length
              ? `<div class="border-t border-slate-100 pt-3 space-y-2">
                        <div class="text-xs font-bold text-cms-secondary">Catatan Mitra Bestari (Double-Blind):</div>
                        ${reviews
                .map(
                  (r) => `
                          <div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-2">
                            <div class="flex items-center justify-between">
                              <span class="font-bold text-slate-800">${UiComponents.escapeHtml(r.reviewer_alias || 'Mitra Bestari')}</span>
                              ${UiComponents.renderRecommendationBadge(r.recommendation)}
                            </div>
                            <p class="text-slate-700 leading-relaxed whitespace-pre-line">${UiComponents.escapeHtml(r.comments_to_author || '-')}</p>
                            ${r.review_file_url ? `<div><a href="${UiComponents.escapeHtml(r.review_file_url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700">📎 Unduh File Komentar / Revisi Reviewer ↗</a></div>` : ''}
                          </div>`
                )
                .join('')}
                      </div>`
              : ''
            }

                <!-- Peer Review Per Round (Round 1, Round 2, ...) & Editor Decision -->
                ${this.renderPeerReviewRoundsSection(sub, false)}
              </div>
            `;
        })
        .join('')}
      </div>
    `;
  }

  static buildPeerReviewRounds(sub) {
    const history = (sub.discussions || [])
      .filter((d) => d.channel === 'history')
      .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));

    const rounds = [
      {
        round: 1,
        reviewVersionUrl: sub.file_manuscript_url || '',
        reviewVersionDate: sub.created_at || '',
        initiated: sub.created_at || '',
        lastModified: sub.updated_at || sub.created_at || '',
        reviewerFiles: [],
        editorFiles: [],
        authorVersions: []
      }
    ];

    let current = rounds[0];
    let seenInitialAuthor = false;

    history.forEach((h) => {
      const msg = String(h.message || '').toLowerCase();
      const isInitial = !seenInitialAuthor && h.sender_role === 'author' && msg.includes('naskah awal');
      if (isInitial) {
        seenInitialAuthor = true;
        if (h.attachment_url) current.reviewVersionUrl = h.attachment_url;
        if (h.created_at) {
          current.reviewVersionDate = h.created_at;
          current.initiated = h.created_at;
        }
        return;
      }

      const hasFeedbackAlready = current.reviewerFiles.length > 0 || current.editorFiles.length > 0;
      if (h.sender_role === 'author' && msg.includes('revisi')) {
        current.authorVersions.push({
          url: h.attachment_url || sub.file_manuscript_url || '',
          date: h.created_at || '',
          note: h.message || ''
        });
        current.lastModified = h.created_at || current.lastModified;
        if (hasFeedbackAlready) {
          const nextRound = {
            round: rounds.length + 1,
            reviewVersionUrl: h.attachment_url || sub.file_manuscript_url || '',
            reviewVersionDate: h.created_at || '',
            initiated: h.created_at || '',
            lastModified: h.created_at || '',
            reviewerFiles: [],
            editorFiles: [],
            authorVersions: []
          };
          rounds.push(nextRound);
          current = nextRound;
        }
      } else if (h.sender_role === 'reviewer') {
        current.reviewerFiles.push({
          url: h.attachment_url || '',
          date: h.created_at || '',
          note: h.message || ''
        });
        current.lastModified = h.created_at || current.lastModified;
      } else {
        if (h.attachment_url) {
          current.editorFiles.push({
            url: h.attachment_url,
            date: h.created_at || '',
            note: h.message || ''
          });
        }
        current.lastModified = h.created_at || current.lastModified;
      }
    });

    // Fallback untuk data lama sebelum riwayat aktif
    if (!rounds[0].reviewerFiles.length) {
      (sub.reviews || []).forEach((r) => {
        if (r.review_file_url || r.reviewed_at) {
          rounds[0].reviewerFiles.push({
            url: r.review_file_url || '',
            date: r.reviewed_at || '',
            note: r.recommendation || ''
          });
        }
      });
    }
    if (!rounds[0].editorFiles.length && sub.editor_file_url) {
      rounds[0].editorFiles.push({
        url: sub.editor_file_url,
        date: sub.updated_at || '',
        note: sub.editor_notes || 'File Revisi Editor'
      });
    }

    return rounds;
  }

  static renderPeerReviewRoundsSection(sub, isEditorial = false) {
    const rounds = this.buildPeerReviewRounds(sub);
    const statusLabel = SUBMISSION_STATUS[sub.status]?.label || sub.status;
    const canRevise = !isEditorial && !['published', 'rejected'].includes(sub.status);
    const shortName = (prefix, idx, ext = 'DOCX') => `${UiComponents.escapeHtml(sub.id)}-${prefix}-${idx}.${ext}`;

    const roundsHtml = rounds
      .map(
        (rd) => `
        <div class="border border-slate-200 rounded-xl overflow-hidden bg-white">
          <div class="px-3.5 py-2 bg-slate-100 border-b border-slate-200 font-extrabold text-xs text-cms-secondary">
            Round ${rd.round}
          </div>
          <div class="divide-y divide-slate-100 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-1">
              <div class="sm:col-span-4 font-semibold text-slate-500">Review Version</div>
              <div class="sm:col-span-8">
                ${rd.reviewVersionUrl
                  ? `<a href="${UiComponents.escapeHtml(rd.reviewVersionUrl)}" target="_blank" rel="noopener" class="text-blue-700 font-bold hover:underline">${shortName('RV', rd.round)}</a> <span class="text-[11px] text-slate-400 ml-1">${UiComponents.formatDate(rd.reviewVersionDate)}</span>`
                  : '<span class="text-slate-400">None</span>'}
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-1">
              <div class="sm:col-span-4 font-semibold text-slate-500">Initiated</div>
              <div class="sm:col-span-8 text-slate-700">${rd.initiated ? UiComponents.formatDate(rd.initiated) : '—'}</div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-1">
              <div class="sm:col-span-4 font-semibold text-slate-500">Last modified</div>
              <div class="sm:col-span-8 text-slate-700">${rd.lastModified ? UiComponents.formatDate(rd.lastModified) : '—'}</div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-1">
              <div class="sm:col-span-4 font-semibold text-slate-500">Uploaded file (Reviewer)</div>
              <div class="sm:col-span-8 space-y-1">
                ${rd.reviewerFiles.filter((f) => f.url).length
                  ? rd.reviewerFiles
                      .filter((f) => f.url)
                      .map((f, i) => `<div><a href="${UiComponents.escapeHtml(f.url)}" target="_blank" rel="noopener" class="text-amber-700 font-bold hover:underline">📎 ${shortName('REV', rd.round + '.' + (i + 1))}</a> <span class="text-[11px] text-slate-400 ml-1">${UiComponents.formatDate(f.date)}</span></div>`)
                      .join('')
                  : '<span class="text-slate-400">None</span>'}
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-1">
              <div class="sm:col-span-4 font-semibold text-slate-500">Editor Version</div>
              <div class="sm:col-span-8 space-y-1">
                ${rd.editorFiles.length
                  ? rd.editorFiles
                      .map((f, i) => `<div><a href="${UiComponents.escapeHtml(f.url)}" target="_blank" rel="noopener" class="text-indigo-700 font-bold hover:underline">📎 ${shortName('ED', rd.round + '.' + (i + 1))}</a> <span class="text-[11px] text-slate-400 ml-1">${UiComponents.formatDate(f.date)}</span></div>`)
                      .join('')
                  : '<span class="text-slate-400">None</span>'}
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-1">
              <div class="sm:col-span-4 font-semibold text-slate-500">Author Version</div>
              <div class="sm:col-span-8 space-y-1">
                ${rd.authorVersions.length
                  ? rd.authorVersions
                      .map((f, i) => `<div><a href="${UiComponents.escapeHtml(f.url)}" target="_blank" rel="noopener" class="text-emerald-700 font-bold hover:underline">📎 ${shortName('AU', rd.round + '.' + (i + 1))}</a> <span class="text-[11px] text-slate-400 ml-1">${UiComponents.formatDate(f.date)}</span></div>`)
                      .join('')
                  : '<span class="text-slate-400">None</span>'}
              </div>
            </div>
          </div>
        </div>`
      )
      .join('');

    return `
      <div class="border-t border-slate-200 pt-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-extrabold uppercase tracking-wider text-cms-secondary">Peer Review (Per Putaran / Round)</div>
          <span class="text-[11px] text-slate-500">${rounds.length} Putaran Review</span>
        </div>

        <div class="space-y-3">${roundsHtml}</div>

        <!-- Blok Editor Decision -->
        <div class="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/70">
          <div class="px-3.5 py-2 bg-cms-secondary text-white font-extrabold text-xs">Editor Decision</div>
          <div class="divide-y divide-slate-200/80 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2.5 gap-1">
              <div class="sm:col-span-4 font-semibold text-slate-600">Decision</div>
              <div class="sm:col-span-8 space-y-1">
                <div class="font-bold text-cms-secondary">${UiComponents.escapeHtml(statusLabel)}</div>
                ${sub.editor_notes ? `<div class="text-slate-600 whitespace-pre-line">${UiComponents.escapeHtml(sub.editor_notes)}</div>` : ''}
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2.5 gap-1 items-center">
              <div class="sm:col-span-4 font-semibold text-slate-600">Notify &amp; Discussion</div>
              <div class="sm:col-span-8 flex flex-wrap gap-2">
                <button type="button" data-open-discussion="${UiComponents.escapeHtml(sub.id)}" data-discussion-tab="editor" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-cms-secondary font-bold hover:bg-slate-100">
                  ✉️ Editor/Author Email &amp; Diskusi
                </button>
                <button type="button" data-open-discussion="${UiComponents.escapeHtml(sub.id)}" data-discussion-tab="reviewer" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-800 font-bold hover:bg-amber-50">
                  🔒 Diskusi Reviewer
                </button>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2.5 gap-1">
              <div class="sm:col-span-4 font-semibold text-slate-600">Editor Version</div>
              <div class="sm:col-span-8">
                ${sub.editor_file_url
                  ? `<a href="${UiComponents.escapeHtml(sub.editor_file_url)}" target="_blank" rel="noopener" class="text-indigo-700 font-bold hover:underline">📎 Unduh Editor Version ↗</a>`
                  : '<span class="text-slate-400">None</span>'}
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2.5 gap-1">
              <div class="sm:col-span-4 font-semibold text-slate-600">Author Version</div>
              <div class="sm:col-span-8">
                ${sub.file_manuscript_url
                  ? `<a href="${UiComponents.escapeHtml(sub.file_manuscript_url)}" target="_blank" rel="noopener" class="text-blue-700 font-bold hover:underline">📎 Unduh Author Version Terbaru ↗</a>`
                  : '<span class="text-slate-400">None</span>'}
              </div>
            </div>
            ${canRevise ? `
            <div class="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2.5 gap-2 items-center bg-white">
              <div class="sm:col-span-4 font-semibold text-slate-600">Upload Author Version</div>
              <div class="sm:col-span-8">
                <button type="button" data-open-revision="${UiComponents.escapeHtml(sub.id)}" class="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-orange-500 text-white hover:bg-orange-600">
                  📤 Upload File Revisi Baru
                </button>
              </div>
            </div>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 4. REVIEWER: DOUBLE-BLIND QUEUE + E-SERTIFIKAT
  // ==========================================================================
  static renderReviewerQueue(data) {
    const myReviews = data.reviews.filter((r) =>
      EDITORIAL_ROLES.includes(data.user.role) ? true : r.reviewer_id === data.user.id
    );

    return `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-cms-secondary">Tugas Review (Double-Blind Peer Review)</h2>
            <p class="text-xs text-slate-500">Identitas penulis disembunyikan secara otomatis untuk menjaga objektivitas penilaian ilmiah.</p>
          </div>
          <span class="px-3 py-1.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
            🔒 Mode Double-Blind Aktif
          </span>
        </div>

        ${!myReviews.length
        ? `<div class="academic-card p-10 text-center text-sm text-slate-500">Belum ada naskah yang ditugaskan untuk direview saat ini.</div>`
        : myReviews
          .map((rev) => {
            const isDone = rev.status === 'completed';
            return `
                    <div class="academic-card p-5 space-y-4">
                      <div class="flex flex-wrap items-start justify-between gap-3">
                        <div class="space-y-1 flex-1 min-w-[240px]">
                          <div class="flex flex-wrap items-center gap-2 text-xs">
                            <span class="font-mono text-slate-500">${UiComponents.escapeHtml(rev.id)}</span>
                            <span class="px-2.5 py-0.5 rounded-full font-bold ${isDone ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                              ${isDone ? 'Review Selesai' : 'Menunggu Penilaian'}
                            </span>
                            ${isDone ? UiComponents.renderRecommendationBadge(rev.recommendation) : ''}
                          </div>
                          <h3 class="text-base font-bold text-cms-secondary">${UiComponents.escapeHtml(rev.manuscript_title)}</h3>
                          <p class="text-xs text-slate-500">Penulis: <span class="italic font-semibold">[Disembunyikan - Double-Blind]</span> &bull; Kata Kunci: ${UiComponents.escapeHtml(rev.manuscript_keywords)}</p>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                          ${rev.manuscript_file_url
                ? `<a href="${UiComponents.escapeHtml(rev.manuscript_file_url)}" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl text-xs font-bold border border-cms-secondary text-cms-secondary hover:bg-cms-primary-soft">Baca Naskah</a>`
                : ''
              }
                          <button type="button" data-open-review-form="${UiComponents.escapeHtml(rev.id)}" class="px-4 py-2 rounded-xl text-xs font-bold btn-primary-cms">
                            ${isDone ? 'Edit Penilaian' : 'Mulai / Isi Penilaian'}
                          </button>
                          <button type="button" data-open-discussion="${UiComponents.escapeHtml(rev.submission_id)}" data-discussion-tab="reviewer" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100">
                            💬 Diskusi (${(rev.discussions || []).length})
                          </button>
                          ${isDone
                ? `<button type="button" data-download-cert="${UiComponents.escapeHtml(rev.id)}" class="px-4 py-2 rounded-xl text-xs font-bold btn-accent-cms">Unduh E-Sertifikat</button>`
                : ''
              }
                        </div>
                      </div>

                      <div class="bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                        <strong class="text-slate-900">Abstrak:</strong> ${UiComponents.escapeHtml(rev.manuscript_abstract)}
                      </div>
                    </div>
                  `;
          })
          .join('')
      }
      </div>
    `;
  }

  // ==========================================================================
  // 5. EDITORIAL: SUBMISSIONS MANAGEMENT (PLAGIASI, ASSIGN REVIEWER, PUBLISH)
  // ==========================================================================
  static sortEditorialSubmissions(subs = []) {
    return [...subs].sort((a, b) => {
      const aLeg = String(a.id || '').startsWith('LEG-') ? 1 : 0;
      const bLeg = String(b.id || '').startsWith('LEG-') ? 1 : 0;
      if (aLeg !== bLeg) return aLeg - bLeg;
      return String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''));
    });
  }

  static renderEditorialSubmissions(data) {
    const subs = this.sortEditorialSubmissions(data.submissions || []);
    const activeSubs = subs.filter((s) => !String(s.id || '').startsWith('LEG-'));
    const initialSubs = activeSubs.length ? activeSubs : subs;
    const isCoordinator = COORDINATOR_ROLES.includes(data.user?.role);

    return `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-cms-secondary">Manajemen Naskah, Editor &amp; Reviewer</h2>
            <p class="text-xs text-slate-500">Cek Turnitin (&le; 30%), verifikasi bayar, pilih Editor (Koordinator Editor), undang Reviewer, &amp; terbitkan ke Volume/Issue.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <input
              type="search"
              id="editorial-search-input"
              placeholder="Cari judul, penulis, atau ID..."
              class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white w-56 focus:outline-none focus:ring-2 focus:ring-[var(--cms-primary)]"
            />
            <select id="editorial-status-filter" class="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white">
              ${activeSubs.length ? `<option value="__active__" selected>Naskah Aktif / Baru (${activeSubs.length})</option>` : ''}
              <option value="" ${activeSubs.length ? '' : 'selected'}>Semua Naskah &amp; Arsip (${subs.length})</option>
              ${Object.entries(SUBMISSION_STATUS)
        .map(([k, v]) => `<option value="${k}">${v.label}</option>`)
        .join('')}
            </select>
          </div>
        </div>

        <div class="academic-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <th class="py-3.5 px-4">Naskah &amp; Penulis</th>
                  <th class="py-3.5 px-3">Turnitin</th>
                  <th class="py-3.5 px-3">Editor &amp; Reviewer</th>
                  <th class="py-3.5 px-3">Status &amp; Bayar</th>
                  <th class="py-3.5 px-4 text-right">Aksi Editorial</th>
                </tr>
              </thead>
              <tbody id="editorial-table-body" class="divide-y divide-slate-100">
                ${this.renderEditorialRows(initialSubs, isCoordinator)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  static renderEditorialRows(subs, isCoordinator = false) {
    if (!subs.length) {
      return `<tr><td colspan="5" class="py-8 text-center text-slate-500">Tidak ada naskah pada filter ini.</td></tr>`;
    }
    return subs
      .map((s) => {
        const assignedEditors = Array.isArray(s.assigned_editors) && s.assigned_editors.length
          ? s.assigned_editors
          : s.assigned_editor_id
            ? String(s.assigned_editor_id)
              .split(',')
              .map((eid) => eid.trim())
              .filter(Boolean)
              .map((eid, idx) => ({
                id: eid,
                full_name: idx === 0 && s.assigned_editor_name ? s.assigned_editor_name : eid
              }))
            : [];

        const editorList = assignedEditors
          .map(
            (ed) =>
              `<div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900 mr-1 mb-1">
                <span class="font-semibold">${UiComponents.escapeHtml(ed.full_name)}</span>
                ${isCoordinator
                ? `<button type="button" data-remove-editor="${UiComponents.escapeHtml(s.id)}" data-editor-id="${UiComponents.escapeHtml(ed.id)}" title="Hapus Editor" class="text-rose-600 hover:text-rose-800 font-extrabold px-0.5">&times;</button>`
                : ''
              }
              </div>`
          )
          .join('');

        const revList = (s.reviews || [])
          .map(
            (r) =>
              `<div class="text-[11px] mb-1 flex items-center gap-1 flex-wrap">
                <strong>${UiComponents.escapeHtml(r.reviewer_name)}</strong>: ${r.status === 'completed' ? UiComponents.renderRecommendationBadge(r.recommendation) : '<span class="text-amber-700">Assigned</span>'
              }
                ${isCoordinator
                ? `<button type="button" data-remove-reviewer="${UiComponents.escapeHtml(r.id)}" title="Hapus Reviewer" class="text-rose-600 hover:text-rose-800 font-extrabold px-1">&times;</button>`
                : ''
              }
              </div>`
          )
          .join('');

        return `
          <tr class="hover:bg-slate-50/70">
            <td class="py-3.5 px-4 max-w-sm">
              <div class="font-mono text-[10px] text-slate-400">${UiComponents.escapeHtml(s.id)}</div>
              <div class="font-bold text-slate-900 leading-snug mt-0.5">${UiComponents.escapeHtml(s.title)}</div>
              <div class="text-[11px] text-slate-500 mt-1">${UiComponents.escapeHtml(s.author_name)} (${UiComponents.escapeHtml(s.author_affiliation || '-')})</div>
            </td>
            <td class="py-3.5 px-3 whitespace-nowrap">
              ${s.plagiarism_score
            ? `<span class="px-2 py-1 rounded-lg font-bold ${Number(s.plagiarism_score) <= 30 ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}">${UiComponents.escapeHtml(s.plagiarism_score)}%</span>`
            : '<span class="text-slate-400">Belum dicek</span>'
          }
            </td>
            <td class="py-3.5 px-3 min-w-[220px] space-y-1.5">
              <div>
                <div class="text-[10px] font-bold uppercase text-slate-400 mb-0.5">Editor (${assignedEditors.length}):</div>
                ${editorList || '<span class="text-[11px] text-slate-400">Belum dipilih</span>'}
              </div>
              <div>
                <div class="text-[10px] font-bold uppercase text-slate-400 mb-0.5">Reviewer (${(s.reviews || []).length}):</div>
                ${revList || '<span class="text-[11px] text-slate-400">Belum ada reviewer</span>'}
              </div>
            </td>
            <td class="py-3.5 px-3 whitespace-nowrap space-y-1">
              <div>${UiComponents.renderStatusBadge(s.status)}</div>
              ${!String(s.id || '').startsWith('LEG-') ? `<div>${this.renderPaymentBadge(s.payment_status || 'belum_bayar')}</div>` : ''}
            </td>
            <td class="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
              <button type="button" data-open-editorial-manage="${UiComponents.escapeHtml(s.id)}" class="px-2.5 py-1.5 rounded-lg font-bold btn-primary-cms">Kelola</button>
              <button type="button" data-open-rounds="${UiComponents.escapeHtml(s.id)}" class="px-2.5 py-1.5 rounded-lg font-bold bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100">📋 Round</button>
              <button type="button" data-open-discussion="${UiComponents.escapeHtml(s.id)}" class="px-2.5 py-1.5 rounded-lg font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100">💬 Diskusi</button>
              ${isCoordinator
            ? `<button type="button" data-open-assign-editor="${UiComponents.escapeHtml(s.id)}" class="px-2.5 py-1.5 rounded-lg font-bold border border-indigo-400 text-indigo-700 hover:bg-indigo-50">+ Editor</button>`
            : ''
          }
              <button type="button" data-open-assign-reviewer="${UiComponents.escapeHtml(s.id)}" class="px-2.5 py-1.5 rounded-lg font-bold border border-cms-secondary text-cms-secondary hover:bg-cms-primary-soft">+ Reviewer</button>
              ${['accepted', 'published'].includes(s.status)
            ? `<button type="button" data-download-loa="${UiComponents.escapeHtml(s.id)}" class="px-3 py-1.5 rounded-lg font-bold btn-accent-cms">LoA</button>`
            : ''
          }
            </td>
          </tr>
        `;
      })
      .join('');
  }

  // ==========================================================================
  // 6. EDITORIAL: ISSUES MANAGEMENT
  // ==========================================================================
  static renderEditorialIssues(data) {
    const issues = data.issues || [];
    return `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-cms-secondary">Manajemen Volume & Nomor (Issues)</h2>
            <p class="text-xs text-slate-500">Buat edisi jurnal baru dan atur status Published agar tampil di portal depan.</p>
          </div>
          <button type="button" id="btn-open-create-issue" class="px-4 py-2 rounded-xl text-xs font-bold btn-accent-cms">+ Buat Edisi Baru</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${issues
        .map(
          (iss) => `
            <div class="academic-card p-5 flex flex-col justify-between gap-4">
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-cms-secondary text-white">Vol. ${UiComponents.escapeHtml(iss.volume)} No. ${UiComponents.escapeHtml(iss.number)} (${UiComponents.escapeHtml(iss.year)})</span>
                  <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${iss.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">
                    ${iss.status === 'published' ? 'Published' : 'Draft'}
                  </span>
                </div>
                <h3 class="font-bold text-sm text-slate-900">${UiComponents.escapeHtml(iss.title)}</h3>
                <p class="text-[11px] text-slate-500">ID: ${UiComponents.escapeHtml(iss.id)} &bull; Terbit: ${UiComponents.formatDate(iss.published_at)}</p>
              </div>
              <button type="button" data-toggle-issue-status="${UiComponents.escapeHtml(iss.id)}" data-current-status="${UiComponents.escapeHtml(iss.status)}" class="w-full py-2 rounded-xl text-xs font-bold border border-cms-secondary text-cms-secondary hover:bg-cms-secondary hover:text-white transition">
                ${iss.status === 'published' ? 'Kembalikan ke Draft' : 'Terbitkan Edisi (Publish)'}
              </button>
            </div>`
        )
        .join('')}
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 7. ADMIN: USER MANAGEMENT
  // ==========================================================================
  static renderAdminUsers(data) {
    const users = data.users || [];
    return `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-cms-secondary">Manajemen Pengguna & Dosen</h2>
            <p class="text-xs text-slate-500">Tambah akun Dosen UNINDRA, atur peran Reviewer/Editor/Penulis, atau nonaktifkan akun.</p>
          </div>
          <button type="button" id="btn-open-create-user" class="px-4 py-2 rounded-xl text-xs font-bold btn-accent-cms">+ Tambah Anggota / Dosen</button>
        </div>

        <div class="academic-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <th class="py-3 px-4">Nama & Afiliasi</th>
                  <th class="py-3 px-3">Username / Email</th>
                  <th class="py-3 px-3">Peran (Role)</th>
                  <th class="py-3 px-3">Status</th>
                  <th class="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${users
        .map(
          (u) => `
                  <tr class="hover:bg-slate-50/70">
                    <td class="py-3 px-4">
                      <div class="font-bold text-slate-900">${UiComponents.escapeHtml(u.full_name)}</div>
                      <div class="text-[11px] text-slate-500">${UiComponents.escapeHtml(u.affiliation || '-')} ${u.nidn_or_orcid ? `• ${UiComponents.escapeHtml(u.nidn_or_orcid)}` : ''}</div>
                    </td>
                    <td class="py-3 px-3">
                      <div class="font-mono font-semibold text-slate-700">${UiComponents.escapeHtml(u.username)}</div>
                      <div class="text-[11px] text-slate-500">${UiComponents.escapeHtml(u.email)}</div>
                    </td>
                    <td class="py-3 px-3">${UiComponents.renderRoleBadge(u.role)}</td>
                    <td class="py-3 px-3">
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${u.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}">
                        ${u.status === 'active' ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td class="py-3 px-4 text-right">
                      <button type="button" data-edit-user="${UiComponents.escapeHtml(u.id)}" class="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-100">Edit</button>
                    </td>
                  </tr>`
        )
        .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 8. ADMIN: WHITE-LABEL CMS APPEARANCE & SETTINGS
  // ==========================================================================
  static renderAdminCms(data) {
    const cfg = data.config || {};
    return `
      <div class="max-w-4xl space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-cms-secondary">White-Label CMS (Appearance & Settings)</h2>
            <p class="text-xs text-slate-500">Kustomisasi nama jurnal, logo kampus, palet warna, ISSN, dan kop surat LoA secara real-time tanpa coding.</p>
          </div>
          <button type="button" id="btn-reset-unindra-theme" class="px-3.5 py-2 rounded-xl text-xs font-bold border border-cms-secondary text-cms-secondary hover:bg-cms-primary-soft">
            Reset Tema Khas UNINDRA
          </button>
        </div>

        <form id="form-cms-settings" class="academic-card p-6 space-y-6">
          <!-- Identitas & Logo -->
          <div class="space-y-4">
            <h3 class="text-sm font-bold text-cms-secondary border-b border-slate-200 pb-2">1. Identitas Jurnal & Institusi</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Jurnal (Site Name)</label>
                <input type="text" name="site_name" value="${UiComponents.escapeHtml(cfg.site_name)}" required class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Kampus / Institusi</label>
                <input type="text" name="institution_name" value="${UiComponents.escapeHtml(cfg.institution_name)}" required class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Program Studi / Fakultas</label>
                <input type="text" name="department_name" value="${UiComponents.escapeHtml(cfg.department_name || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Tagline Jurnal</label>
                <input type="text" name="site_tagline" value="${UiComponents.escapeHtml(cfg.site_tagline || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
            </div>

            <!-- Logo Upload / URL -->
            <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <img id="cms-logo-preview" src="${UiComponents.escapeHtml(cfg.logo_url || 'assets/img/logo-unindra.png')}" alt="Logo Preview" class="w-16 h-16 rounded-xl bg-white p-1.5 border border-slate-200 object-contain shrink-0" />
              <div class="flex-1 w-full space-y-2">
                <label class="block text-xs font-bold text-slate-700">URL Logo atau Upload Logo Baru (PNG/SVG/JPG)</label>
                <div class="flex flex-wrap gap-2">
                  <input type="text" name="logo_url" id="cms-logo-url-input" value="${UiComponents.escapeHtml(cfg.logo_url || '')}" class="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                  <label class="px-3.5 py-2 rounded-lg text-xs font-bold btn-primary-cms cursor-pointer">
                    Upload Logo
                    <input type="file" id="cms-logo-file-input" accept="image/*" class="hidden" />
                  </label>
                </div>
              </div>
            </div>
          </div>

          <!-- Color Picker Real-time -->
          <div class="space-y-4">
            <h3 class="text-sm font-bold text-cms-secondary border-b border-slate-200 pb-2">2. Palet Warna Tema (Live Preview Real-Time)</h3>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                <label class="block text-xs font-bold text-slate-700 mb-2">Primary Color (Sky Blue)</label>
                <div class="flex items-center gap-2">
                  <input type="color" name="primary_color" value="${UiComponents.escapeHtml(cfg.primary_color || '#89CFF0')}" class="cms-color-picker w-12 h-10 rounded cursor-pointer border-0" />
                  <span class="text-xs font-mono text-slate-600">${UiComponents.escapeHtml(cfg.primary_color || '#89CFF0')}</span>
                </div>
              </div>
              <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                <label class="block text-xs font-bold text-slate-700 mb-2">Secondary / Navy (Header)</label>
                <div class="flex items-center gap-2">
                  <input type="color" name="secondary_color" value="${UiComponents.escapeHtml(cfg.secondary_color || '#0F2C59')}" class="cms-color-picker w-12 h-10 rounded cursor-pointer border-0" />
                  <span class="text-xs font-mono text-slate-600">${UiComponents.escapeHtml(cfg.secondary_color || '#0F2C59')}</span>
                </div>
              </div>
              <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                <label class="block text-xs font-bold text-slate-700 mb-2">Accent / Torch Gold (CTA)</label>
                <div class="flex items-center gap-2">
                  <input type="color" name="accent_color" value="${UiComponents.escapeHtml(cfg.accent_color || '#F5B82E')}" class="cms-color-picker w-12 h-10 rounded cursor-pointer border-0" />
                  <span class="text-xs font-mono text-slate-600">${UiComponents.escapeHtml(cfg.accent_color || '#F5B82E')}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- ISSN, Kontak, Template & Kop LoA -->
          <div class="space-y-4">
            <h3 class="text-sm font-bold text-cms-secondary border-b border-slate-200 pb-2">3. ISSN, Redaksi, Template & Pejabat LoA</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">ISSN Online (E-ISSN)</label>
                <input type="text" name="issn_online" value="${UiComponents.escapeHtml(cfg.issn_online || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">ISSN Cetak (P-ISSN)</label>
                <input type="text" name="issn_print" value="${UiComponents.escapeHtml(cfg.issn_print || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Email Redaksi</label>
                <input type="email" name="contact_email" value="${UiComponents.escapeHtml(cfg.contact_email || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Link Download Template Jurnal (.docx)</label>
                <input type="url" name="template_doc_url" value="${UiComponents.escapeHtml(cfg.template_doc_url || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Penandatangan LoA (Kaprodi / EiC)</label>
                <input type="text" name="loa_signatory_name" value="${UiComponents.escapeHtml(cfg.loa_signatory_name || "Bu Za'imatun")}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Nama Managing Editor (Sekprodi)</label>
                <input type="text" name="loa_managing_name" value="${UiComponents.escapeHtml(cfg.loa_managing_name || 'Bu Dwi Marlina')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Alamat Redaksi</label>
              <input type="text" name="editorial_address" value="${UiComponents.escapeHtml(cfg.editorial_address || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Focus & Scope Jurnal</label>
              <textarea name="focus_scope" rows="3" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">${UiComponents.escapeHtml(cfg.focus_scope || '')}</textarea>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Teks Footer</label>
              <input type="text" name="footer_text" value="${UiComponents.escapeHtml(cfg.footer_text || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div class="pt-3 border-t border-slate-200 space-y-3">
              <div class="text-xs font-extrabold text-cms-secondary uppercase tracking-wider">Notifikasi Bot Telegram (Opsional)</div>
              <p class="text-[11px] text-slate-500">Isi Token dari <strong>@BotFather</strong> dan Chat ID dari <strong>@userinfobot</strong> agar setiap naskah baru, revisi, peserta baru, &amp; bukti bayar langsung masuk ke Telegram Anda.</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Telegram Bot Token</label>
                  <input type="password" name="telegram_bot_token" value="${UiComponents.escapeHtml(cfg.telegram_bot_token || '')}" placeholder="123456789:AAH..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono" />
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">Telegram Chat ID</label>
                  <input type="text" name="telegram_chat_id" value="${UiComponents.escapeHtml(cfg.telegram_chat_id || '')}" placeholder="Contoh: 123456789 atau -100..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono" />
                </div>
              </div>
            </div>
          </div>

          <div class="flex justify-end pt-2">
            <button type="submit" class="px-7 py-2.5 rounded-xl text-sm font-bold btn-accent-cms">Simpan Perubahan CMS White-Label</button>
          </div>
        </form>
      </div>
    `;
  }

  static renderPaymentBadge(paymentStatus, isFreeQuota = false, quotaSlot = '') {
    const status = String(paymentStatus || 'belum_bayar');
    const isFree = isFreeQuota === true || String(isFreeQuota).toLowerCase() === 'true' || status === 'lunas_free';
    if (isFree) {
      const slotText = quotaSlot ? ` #${UiComponents.escapeHtml(String(quotaSlot))}/50` : '';
      return `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">Lunas (Free 50${slotText})</span>`;
    }
    if (status === 'lunas') {
      return '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">Lunas</span>';
    }
    if (status === 'menunggu_verifikasi') {
      return '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Menunggu Verifikasi</span>';
    }
    return '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">Belum Bayar</span>';
  }

  static renderAdminPayments(data) {
    const participants = data.participants || [];
    const quota = data.participantQuota || { free_limit: 50, free_used: 0, free_remaining: 50 };
    const submissions = (data.submissions || []).filter((s) => !String(s.id || '').startsWith('LEG-'));

    const paidParticipantsCount = participants.filter((p) => ['lunas', 'lunas_free'].includes(p.payment_status) || p.is_free_quota === true || String(p.is_free_quota).toLowerCase() === 'true').length;
    const pendingCount =
      participants.filter((p) => p.payment_status === 'menunggu_verifikasi').length +
      submissions.filter((s) => s.payment_status === 'menunggu_verifikasi').length;
    const unpaidCount =
      participants.filter((p) => !['lunas', 'lunas_free', 'menunggu_verifikasi'].includes(p.payment_status) && p.is_free_quota !== true && String(p.is_free_quota).toLowerCase() !== 'true').length +
      submissions.filter((s) => !['lunas', 'menunggu_verifikasi'].includes(s.payment_status)).length;

    return `
      <div class="space-y-6">
        <div>
          <h2 class="text-xl font-extrabold text-cms-secondary">Peserta Non-Pemakalah &amp; Verifikasi Pembayaran</h2>
          <p class="text-xs text-slate-500">Pantau kuota Gratis 50 Mahasiswa pertama, verifikasi bukti transfer peserta, dan status pembayaran APC pemakalah.</p>
        </div>

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="academic-card p-4 border border-emerald-200 bg-emerald-50/70">
            <div class="text-xs font-bold text-emerald-800">Kuota Free 50 Mahasiswa</div>
            <div class="text-2xl font-extrabold text-emerald-900 mt-1">${quota.free_used} / ${quota.free_limit}</div>
            <div class="text-[11px] text-emerald-700 mt-0.5">Sisa kuota gratis: ${quota.free_remaining}</div>
          </div>
          <div class="academic-card p-4 border border-sky-200 bg-sky-50/70">
            <div class="text-xs font-bold text-sky-800">Peserta Lunas (Free + Bayar)</div>
            <div class="text-2xl font-extrabold text-sky-900 mt-1">${paidParticipantsCount}</div>
            <div class="text-[11px] text-sky-700 mt-0.5">Total pendaftar: ${participants.length}</div>
          </div>
          <div class="academic-card p-4 border border-amber-200 bg-amber-50/70">
            <div class="text-xs font-bold text-amber-800">Menunggu Verifikasi</div>
            <div class="text-2xl font-extrabold text-amber-900 mt-1">${pendingCount}</div>
            <div class="text-[11px] text-amber-700 mt-0.5">Peserta &amp; Pemakalah</div>
          </div>
          <div class="academic-card p-4 border border-rose-200 bg-rose-50/70">
            <div class="text-xs font-bold text-rose-800">Belum Bayar</div>
            <div class="text-2xl font-extrabold text-rose-900 mt-1">${unpaidCount}</div>
            <div class="text-[11px] text-rose-700 mt-0.5">Perlu konfirmasi pembayaran</div>
          </div>
        </div>

        <!-- TABEL PESERTA NON-PEMAKALAH -->
        <div class="academic-card overflow-hidden">
          <div class="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-extrabold text-cms-secondary">Daftar Peserta Non-Pemakalah (${participants.length})</h3>
              <p class="text-[11px] text-slate-500">50 pendaftar mahasiswa pertama otomatis masuk kuota Free 50. Pendaftar ke-51 dst &amp; Umum dikenakan biaya Rp 50.000.</p>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-100 text-slate-700 font-bold uppercase text-[11px]">
                <tr>
                  <th class="px-4 py-3">Kode &amp; Nama</th>
                  <th class="px-4 py-3">Kategori &amp; Instansi</th>
                  <th class="px-4 py-3">Status Kuota Free 50</th>
                  <th class="px-4 py-3">Status Bayar &amp; Bukti</th>
                  <th class="px-4 py-3 text-right">Verifikasi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${participants.length
        ? participants
          .map((p) => {
            const isFree = p.is_free_quota === true || String(p.is_free_quota).toLowerCase() === 'true' || p.payment_status === 'lunas_free';
            return `
                            <tr class="hover:bg-slate-50">
                              <td class="px-4 py-3">
                                <div class="font-mono text-[11px] text-slate-500">${UiComponents.escapeHtml(p.id)}</div>
                                <div class="font-bold text-slate-800">${UiComponents.escapeHtml(p.full_name)}</div>
                                <div class="text-[11px] text-slate-500">${UiComponents.escapeHtml(p.email)} &bull; ${UiComponents.escapeHtml(p.whatsapp)}</div>
                              </td>
                              <td class="px-4 py-3">
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${p.category === 'mahasiswa' ? 'bg-blue-50 text-blue-700' : 'bg-purple-50 text-purple-700'}">
                                  ${UiComponents.escapeHtml(String(p.category || 'mahasiswa').toUpperCase())}
                                </span>
                                <div class="text-[11px] text-slate-600 mt-1">${UiComponents.escapeHtml(p.affiliation || '-')}</div>
                              </td>
                              <td class="px-4 py-3">
                                ${isFree
                ? `<span class="font-bold text-emerald-700">Masuk Free 50 (#${UiComponents.escapeHtml(String(p.quota_slot || '-'))}/50)</span>`
                : `<span class="font-semibold text-slate-600">Tidak Masuk Free (Rp 50.000)</span>`
              }
                              </td>
                              <td class="px-4 py-3 space-y-1">
                                <div>${this.renderPaymentBadge(p.payment_status, p.is_free_quota, p.quota_slot)}</div>
                                ${p.payment_proof_url
                ? `<a href="${UiComponents.escapeHtml(p.payment_proof_url)}" target="_blank" rel="noopener" class="inline-block text-[11px] font-bold text-blue-700 underline">Lihat Bukti</a>`
                : '<span class="text-[11px] text-slate-400">Tidak ada file</span>'
              }
                              </td>
                              <td class="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                                ${!isFree
                ? `<button type="button" data-verify-participant-payment="${UiComponents.escapeHtml(p.id)}" data-payment-status="lunas" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700">Lunas</button>
                                       <button type="button" data-verify-participant-payment="${UiComponents.escapeHtml(p.id)}" data-payment-status="belum_bayar" class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 font-bold hover:bg-rose-200">Belum</button>`
                : '<span class="text-[11px] text-emerald-700 font-semibold">Otomatis Lunas</span>'
              }
                              </td>
                            </tr>
                          `;
          })
          .join('')
        : '<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">Belum ada pendaftar peserta non-pemakalah.</td></tr>'
      }
              </tbody>
            </table>
          </div>
        </div>

        <!-- TABEL PEMBAYARAN APC PEMAKALAH -->
        <div class="academic-card overflow-hidden">
          <div class="p-4 border-b border-slate-200 bg-slate-50">
            <h3 class="text-sm font-extrabold text-cms-secondary">Pembayaran APC Pemakalah / Artikel (${submissions.length})</h3>
            <p class="text-[11px] text-slate-500">Gelombang 1: Rp 175.000 &bull; Gelombang 2: Rp 250.000.</p>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-100 text-slate-700 font-bold uppercase text-[11px]">
                <tr>
                  <th class="px-4 py-3">Naskah &amp; Penulis</th>
                  <th class="px-4 py-3">Status Naskah</th>
                  <th class="px-4 py-3">Status Pembayaran</th>
                  <th class="px-4 py-3">Bukti Transfer</th>
                  <th class="px-4 py-3 text-right">Verifikasi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${submissions.length
        ? submissions
          .map((s) => `
                          <tr class="hover:bg-slate-50">
                            <td class="px-4 py-3 max-w-xs">
                              <div class="font-mono text-[11px] text-slate-500">${UiComponents.escapeHtml(s.id)}</div>
                              <div class="font-bold text-slate-800 truncate">${UiComponents.escapeHtml(s.title)}</div>
                              <div class="text-[11px] text-slate-500">${UiComponents.escapeHtml(s.author_name || 'Penulis')}</div>
                            </td>
                            <td class="px-4 py-3">${UiComponents.renderStatusBadge(s.status)}</td>
                            <td class="px-4 py-3">${this.renderPaymentBadge(s.payment_status || 'belum_bayar')}</td>
                            <td class="px-4 py-3">
                              ${s.payment_proof_url
              ? `<a href="${UiComponents.escapeHtml(s.payment_proof_url)}" target="_blank" rel="noopener" class="text-[11px] font-bold text-blue-700 underline">Lihat Bukti Transfer</a>`
              : '<span class="text-[11px] text-slate-400">Belum diunggah</span>'
            }
                            </td>
                            <td class="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                              <button type="button" data-verify-submission-payment="${UiComponents.escapeHtml(s.id)}" data-payment-status="lunas" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700">Lunas</button>
                              <button type="button" data-verify-submission-payment="${UiComponents.escapeHtml(s.id)}" data-payment-status="belum_bayar" class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 font-bold hover:bg-rose-200">Belum</button>
                            </td>
                          </tr>
                        `)
          .join('')
        : '<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">Belum ada naskah baru yang disubmit.</td></tr>'
      }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 9. ADMIN: ACTIVITY LOG & LIVE ACTIVE USERS MONITOR
  // ==========================================================================
  static renderAdminLogs(data) {
    const logs = data.logs || [];
    const activeUsers = data.activeUsers || [];
    const onlineCount = activeUsers.filter((u) => u.presence_status === 'online').length;
    const todayDate = new Date().toDateString();
    const todayCount = logs.filter((l) => l.timestamp && new Date(l.timestamp).toDateString() === todayDate).length;
    const securityCount = logs.filter((l) => ['LOGIN_LOCKOUT', 'DELETE_SUBMISSION'].includes(l.action)).length;

    return `
      <div class="space-y-6">
        <!-- Header -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-cms-secondary">Log Aktivitas &amp; Monitoring Pengguna Aktif</h2>
            <p class="text-xs text-slate-500">Pantau siapa saja yang sedang beraktivitas di sistem beserta jejak audit lengkap secara real-time.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="btn-refresh-logs" class="px-3.5 py-2 rounded-xl text-xs font-bold border border-cms-secondary text-cms-secondary hover:bg-cms-primary-soft transition">
              ↻ Refresh Live
            </button>
            <button type="button" id="btn-export-logs-csv" class="px-4 py-2 rounded-xl text-xs font-bold btn-accent-cms">
              ⬇ Export Audit CSV
            </button>
          </div>
        </div>

        <!-- KPI Ringkas -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="academic-card p-4 border border-emerald-200 bg-emerald-50/70">
            <div class="flex items-center gap-2 text-xs font-bold text-emerald-800">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Sedang Online
            </div>
            <div class="text-2xl font-extrabold text-emerald-900 mt-1.5">${onlineCount} <span class="text-xs font-semibold opacity-75">pengguna</span></div>
          </div>
          <div class="academic-card p-4 border border-sky-200 bg-sky-50/70">
            <div class="text-xs font-bold text-sky-800">Aktif (30 Menit Terakhir)</div>
            <div class="text-2xl font-extrabold text-sky-900 mt-1.5">${activeUsers.length} <span class="text-xs font-semibold opacity-75">pengguna</span></div>
          </div>
          <div class="academic-card p-4 border border-indigo-200 bg-indigo-50/70">
            <div class="text-xs font-bold text-indigo-800">Aktivitas Hari Ini</div>
            <div class="text-2xl font-extrabold text-indigo-900 mt-1.5">${todayCount} <span class="text-xs font-semibold opacity-75">kejadian</span></div>
          </div>
          <div class="academic-card p-4 border ${securityCount > 0 ? 'border-red-200 bg-red-50/70' : 'border-slate-200 bg-slate-50'}">
            <div class="text-xs font-bold ${securityCount > 0 ? 'text-red-800' : 'text-slate-600'}">Event Keamanan / Hapus</div>
            <div class="text-2xl font-extrabold ${securityCount > 0 ? 'text-red-900' : 'text-slate-800'} mt-1.5">${securityCount}</div>
          </div>
        </div>

        <!-- PANEL 1: SIAPA YANG SEDANG BERAKTIVITAS SEKARANG -->
        <div class="academic-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 class="text-sm font-extrabold text-cms-secondary">Siapa yang Sedang Beraktivitas Sekarang</h3>
              <p class="text-[11px] text-slate-500">Menampilkan pengguna yang sedang membuka dashboard beserta aktivitas/halaman terakhir mereka.</p>
            </div>
            <span class="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              ● Live Presence Aktif
            </span>
          </div>

          <div id="live-active-users-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            ${this.renderActiveUsersCards(activeUsers)}
          </div>
        </div>

        <!-- PANEL 2: TABEL AUDIT TRAIL LENGKAP -->
        <div class="academic-card overflow-hidden">
          <div class="p-4 border-b border-slate-200 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 class="text-sm font-extrabold text-cms-secondary">Riwayat Log Aktivitas Lengkap (${logs.length})</h3>
              <p class="text-[11px] text-slate-500">Audit trail seluruh aksi login, submit naskah, review, penerbitan LoA, hingga perubahan CMS.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <input
                type="search"
                id="log-search-input"
                placeholder="Cari nama, username, atau aktivitas..."
                class="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white w-56 focus:outline-none focus:ring-2 focus:ring-[var(--cms-primary)]"
              />
              <select id="log-action-filter" class="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white font-semibold">
                <option value="">Semua Aksi</option>
                ${Object.entries(ACTIVITY_ACTION_META)
        .map(([k, v]) => `<option value="${k}">${UiComponents.escapeHtml(v.label)}</option>`)
        .join('')}
              </select>
              <select id="log-role-filter" class="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white font-semibold">
                <option value="">Semua Peran</option>
                ${Object.entries(ROLE_LABELS)
        .map(([k, v]) => `<option value="${k}">${UiComponents.escapeHtml(v)}</option>`)
        .join('')}
                <option value="system">Sistem</option>
                <option value="security">Keamanan</option>
              </select>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-slate-50/80 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <th class="py-3 px-4">Waktu</th>
                  <th class="py-3 px-3">Pengguna &amp; Peran</th>
                  <th class="py-3 px-3">Kategori Aksi</th>
                  <th class="py-3 px-4">Rincian Aktivitas</th>
                </tr>
              </thead>
              <tbody id="activity-logs-tbody" class="divide-y divide-slate-100">
                ${this.renderActivityLogRows(logs)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  static renderActiveUsersCards(activeUsers) {
    if (!activeUsers || !activeUsers.length) {
      return `<div class="col-span-full text-center py-6 text-xs text-slate-500">Belum ada pengguna lain yang terdeteksi aktif dalam 30 menit terakhir.</div>`;
    }

    return activeUsers
      .map((u) => {
        const isOnline = u.presence_status === 'online';
        const initials = (u.full_name || 'U')
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0].toUpperCase())
          .join('');
        return `
          <div class="p-3.5 rounded-xl border ${isOnline ? 'border-emerald-200 bg-emerald-50/35' : 'border-slate-200 bg-slate-50/70'} flex items-start gap-3">
            <div class="relative shrink-0">
              <div class="w-10 h-10 rounded-xl bg-cms-secondary text-white font-extrabold text-xs flex items-center justify-center">
                ${UiComponents.escapeHtml(initials)}
              </div>
              <span class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}" title="${isOnline ? 'Sedang Online' : 'Idle'}"></span>
            </div>
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex items-center justify-between gap-2">
                <div class="font-bold text-xs text-slate-900 truncate">${UiComponents.escapeHtml(u.full_name)}</div>
                <span class="text-[10px] font-semibold ${isOnline ? 'text-emerald-700' : 'text-amber-700'} shrink-0">
                  ${isOnline ? 'Online' : 'Idle'}
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                ${UiComponents.renderRoleBadge(u.role)}
                <span class="text-[10px] font-mono text-slate-400">@${UiComponents.escapeHtml(u.username)}</span>
              </div>
              <div class="text-[11px] text-slate-700 bg-white/90 border border-slate-200/80 rounded-lg px-2.5 py-1.5 mt-1">
                <span class="font-semibold text-cms-secondary">Aktivitas:</span> ${UiComponents.escapeHtml(u.activity || 'Mengakses Dashboard')}
              </div>
              <div class="text-[10px] text-slate-400">Terakhir aktif: ${UiComponents.formatRelativeTime(u.last_seen)}</div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  static renderActivityLogRows(logs) {
    if (!logs || !logs.length) {
      return `<tr><td colspan="4" class="py-8 text-center text-slate-500">Tidak ada riwayat aktivitas yang sesuai dengan filter.</td></tr>`;
    }

    return logs
      .map((l) => {
        const roleBadge =
          l.user_role === 'system'
            ? '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">Sistem</span>'
            : l.user_role === 'security'
              ? '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">Keamanan</span>'
              : UiComponents.renderRoleBadge(l.user_role);

        return `
          <tr class="hover:bg-slate-50/80">
            <td class="py-3 px-4 whitespace-nowrap">
              <div class="font-semibold text-slate-800">${UiComponents.formatDateTime(l.timestamp)}</div>
              <div class="text-[10px] text-slate-400">${UiComponents.formatRelativeTime(l.timestamp)}</div>
            </td>
            <td class="py-3 px-3 whitespace-nowrap">
              <div class="font-bold text-slate-900">${UiComponents.escapeHtml(l.user_name || l.user_id)}</div>
              <div class="flex items-center gap-1.5 mt-0.5">
                ${roleBadge}
                ${l.username ? `<span class="text-[10px] font-mono text-slate-400">@${UiComponents.escapeHtml(l.username)}</span>` : ''}
              </div>
            </td>
            <td class="py-3 px-3 whitespace-nowrap">
              ${UiComponents.renderActionBadge(l.action)}
            </td>
            <td class="py-3 px-4 text-slate-700 max-w-md leading-relaxed">
              ${UiComponents.escapeHtml(l.details)}
            </td>
          </tr>
        `;
      })
      .join('');
  }

  // ==========================================================================
  // 10. PROFILE TAB
  // ==========================================================================
  static renderProfile(user) {
    return `
      <div class="max-w-2xl academic-card p-6 space-y-5">
        <div>
          <h2 class="text-xl font-extrabold text-cms-secondary">Profil & Keamanan Akun</h2>
          <p class="text-xs text-slate-500">Perbarui nama lengkap, afiliasi akademik, NIDN/ORCID, atau ganti password Anda.</p>
        </div>
        <form id="form-user-profile" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Username</label>
              <input type="text" value="${UiComponents.escapeHtml(user.username)}" disabled class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Peran</label>
              <input type="text" value="${UiComponents.escapeHtml(ROLE_LABELS[user.role] || user.role)}" disabled class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap & Gelar</label>
            <input type="text" name="full_name" value="${UiComponents.escapeHtml(user.full_name)}" required class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Afiliasi / Program Studi</label>
              <input type="text" name="affiliation" value="${UiComponents.escapeHtml(user.affiliation || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">NIDN / ORCID</label>
              <input type="text" name="nidn_or_orcid" value="${UiComponents.escapeHtml(user.nidn_or_orcid || '')}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Password Baru (kosongkan jika tidak ingin mengganti)</label>
            <input type="password" name="new_password" minlength="8" autocomplete="new-password" placeholder="Minimal 8 karakter" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div class="flex justify-end">
            <button type="submit" class="px-6 py-2.5 rounded-xl text-sm font-bold btn-primary-cms">Simpan Profil</button>
          </div>
        </form>
      </div>
    `;
  }
}
