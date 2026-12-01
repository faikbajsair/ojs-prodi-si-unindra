import { APP_CONFIG } from '../config.js';
import { UiComponents } from './UiComponents.js';

/**
 * Interactive Guided Tour (Ramah Pemula / Anti-Bingung)
 * Menampilkan spotlight dan popover langkah-demi-langkah berdasarkan peran pengguna.
 */
export class GuidedTourView {
  static currentSteps = [];
  static currentIndex = 0;
  static activeHighlightEl = null;

  static getStepsByRole(role) {
    const commonStart = [
      {
        selector: '#sidebar-brand',
        title: 'Selamat Datang di Dashboard OJS!',
        body: 'Panduan singkat ini akan mengenalkan fitur-fitur utama sesuai peran Anda agar proses pengelolaan jurnal terasa mudah dan bebas bingung.'
      },
      {
        selector: '#dashboard-nav',
        title: 'Menu Navigasi Sesuai Peran',
        body: 'Semua menu di sidebar sebelah kiri telah disesuaikan otomatis dengan hak akses (RBAC) Anda.'
      }
    ];

    const roleSteps = {
      author: [
        {
          selector: '[data-nav-tab="author-submit"]',
          title: 'Kirim Naskah dengan 3 Langkah Mudah',
          body: 'Gunakan menu "Submit Naskah Baru" untuk mengunggah artikel melalui Wizard 3 langkah: Metadata → Upload File → Konfirmasi.'
        },
        {
          selector: '[data-nav-tab="author-submissions"]',
          title: 'Pantau Progres & Unduh LoA Otomatis',
          body: 'Lihat status naskah Anda secara visual (Submitted hingga Published), unggah revisi, dan unduh LoA resmi (PDF) saat diterima.'
        }
      ],
      reviewer: [
        {
          selector: '[data-nav-tab="reviewer-queue"]',
          title: 'Tugas Review (Double-Blind)',
          body: 'Semua naskah yang ditugaskan kepada Anda tampil tanpa identitas penulis. Isi rekomendasi & komentar, lalu unduh E-Sertifikat Reviewer otomatis!'
        }
      ],
      editorial: [
        {
          selector: '[data-nav-tab="editorial-submissions"]',
          title: 'Kelola Naskah, Plagiasi & Reviewer',
          body: 'Periksa skor plagiasi, tugaskan Dosen/Reviewer secara Double-Blind, putuskan status Accepted (untuk LoA), hingga terbitkan ke Volume/Nomor.'
        },
        {
          selector: '[data-nav-tab="editorial-issues"]',
          title: 'Manajemen Volume & Nomor (Issues)',
          body: 'Buat edisi jurnal baru (Draft/Published) agar artikel yang diterbitkan langsung tampil di Current Issue & Archives portal publik.'
        },
        {
          selector: '[data-nav-tab="admin-users"]',
          title: 'Manajemen Pengguna & Dosen',
          body: 'Tambahkan akun Dosen, Reviewer, atau ubah peran pengguna secara dinamis langsung dari dashboard.'
        },
        {
          selector: '[data-nav-tab="admin-cms"]',
          title: 'White-Label CMS (Tanpa Coding)',
          body: 'Ganti Nama Jurnal, Logo Kampus, Warna Tema, ISSN, dan Link Template secara real-time untuk kustomisasi instansi Anda.'
        },
        {
          selector: '[data-nav-tab="admin-logs"]',
          title: 'Log Aktivitas & Monitoring Live',
          body: 'Pantau siapa saja yang sedang online/beraktivitas di sistem, telusuri riwayat audit trail, dan ekspor laporan CSV.'
        }
      ]
    };

    const roleKey = ['superadmin', 'kaprodi', 'sekprodi', 'editor'].includes(role)
      ? 'editorial'
      : role === 'reviewer'
      ? 'reviewer'
      : 'author';

    const commonEnd = [
      {
        selector: '#btn-open-help',
        title: 'Pusat Bantuan Kapan Saja',
        body: 'Butuh panduan cepat atau FAQ? Klik tombol "Bantuan" ini kapan saja, atau klik tombol "Tur Panduan" untuk memutar ulang tur ini.'
      }
    ];

    return [...commonStart, ...(roleSteps[roleKey] || []), ...commonEnd];
  }

  static startIfFirstTime(user) {
    if (!user) return;
    const key = `${APP_CONFIG.STORAGE_KEYS.TOUR_DONE_PREFIX}${user.id}`;
    if (!localStorage.getItem(key)) {
      setTimeout(() => this.start(user), 650);
    }
  }

  static start(user) {
    this.stop();
    const rawSteps = this.getStepsByRole(user?.role || 'author');
    // Filter hanya elemen yang memang ada di DOM saat ini
    this.currentSteps = rawSteps.filter((s) => document.querySelector(s.selector));
    if (this.currentSteps.length === 0) return;

    this.currentIndex = 0;
    this.userId = user?.id || 'guest';
    this._renderStep();
  }

  static _renderStep() {
    this._clearHighlight();

    const step = this.currentSteps[this.currentIndex];
    const targetEl = document.querySelector(step.selector);
    if (!targetEl) {
      this.stop();
      return;
    }

    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    targetEl.classList.add('tour-highlight');
    this.activeHighlightEl = targetEl;

    let popover = document.getElementById('guided-tour-popover');
    if (!popover) {
      popover = document.createElement('div');
      popover.id = 'guided-tour-popover';
      popover.className = 'tour-popover';
      document.body.appendChild(popover);
    }

    const isLast = this.currentIndex === this.currentSteps.length - 1;
    popover.innerHTML = `
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-cms-primary-soft text-cms-secondary">
          Panduan ${this.currentIndex + 1} / ${this.currentSteps.length}
        </span>
        <button type="button" id="tour-skip-btn" class="text-xs text-slate-400 hover:text-slate-700 font-semibold">Lewati</button>
      </div>
      <h4 class="text-base font-bold text-cms-secondary mb-1.5">${UiComponents.escapeHtml(step.title)}</h4>
      <p class="text-xs text-slate-600 leading-relaxed mb-4">${UiComponents.escapeHtml(step.body)}</p>
      <div class="flex items-center justify-between gap-2">
        <button type="button" id="tour-prev-btn" class="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-100 ${this.currentIndex === 0 ? 'invisible' : ''}">
          ← Sebelumnya
        </button>
        <button type="button" id="tour-next-btn" class="px-4 py-1.5 rounded-lg text-xs font-bold btn-accent-cms">
          ${isLast ? 'Selesai & Mulai!' : 'Lanjut →'}
        </button>
      </div>
    `;

    this._positionPopover(popover, targetEl);

    popover.querySelector('#tour-skip-btn').addEventListener('click', () => this.finish());
    popover.querySelector('#tour-prev-btn').addEventListener('click', () => {
      if (this.currentIndex > 0) {
        this.currentIndex--;
        this._renderStep();
      }
    });
    popover.querySelector('#tour-next-btn').addEventListener('click', () => {
      if (isLast) {
        this.finish();
      } else {
        this.currentIndex++;
        this._renderStep();
      }
    });
  }

  static _positionPopover(popover, targetEl) {
    const rect = targetEl.getBoundingClientRect();
    const popW = Math.min(360, window.innerWidth - 32);
    let top = rect.bottom + 14;
    let left = rect.left;

    // Jika dekat sisi kanan, geser ke kiri
    if (left + popW > window.innerWidth - 16) {
      left = window.innerWidth - popW - 16;
    }
    if (left < 16) left = 16;

    // Jika di sidebar kiri pada layar desktop, posisikan di kanan elemen
    if (rect.left < 280 && window.innerWidth >= 1024 && rect.right + popW + 24 < window.innerWidth) {
      left = rect.right + 16;
      top = Math.max(20, Math.min(rect.top, window.innerHeight - 230));
    } else if (top + 220 > window.innerHeight) {
      top = Math.max(16, rect.top - 210);
    }

    popover.style.top = `${top}px`;
    popover.style.left = `${left}px`;
  }

  static _clearHighlight() {
    if (this.activeHighlightEl) {
      this.activeHighlightEl.classList.remove('tour-highlight');
      this.activeHighlightEl = null;
    }
  }

  static finish() {
    if (this.userId) {
      localStorage.setItem(`${APP_CONFIG.STORAGE_KEYS.TOUR_DONE_PREFIX}${this.userId}`, '1');
    }
    this.stop();
  }

  static stop() {
    this._clearHighlight();
    const popover = document.getElementById('guided-tour-popover');
    if (popover) popover.remove();
  }
}
