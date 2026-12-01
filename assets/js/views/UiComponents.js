import { SUBMISSION_STATUS, ROLE_LABELS, REVIEW_RECOMMENDATIONS, ACTIVITY_ACTION_META } from '../config.js';

/**
 * Komponen UI Reusable: XSS Escape, Toast, Modal, Status Badge, Visual Stepper, Citation Generator
 */
export class UiComponents {
  static escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  static formatDate(isoStr) {
    if (!isoStr) return '-';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      });
    } catch {
      return isoStr;
    }
  }

  static formatDateTime(isoStr) {
    if (!isoStr) return '-';
    try {
      const d = new Date(isoStr);
      return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return isoStr;
    }
  }

  static formatRelativeTime(isoStr) {
    if (!isoStr) return '-';
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000));
    if (diffSec < 45) return 'Baru saja';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} menit lalu`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} jam lalu`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay} hari lalu`;
  }

  static renderActionBadge(action) {
    const key = String(action || '').toUpperCase();
    const meta = ACTIVITY_ACTION_META[key] || {
      label: key || 'AKTIVITAS',
      color: 'bg-slate-100 text-slate-700 border-slate-200'
    };
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.color}">${this.escapeHtml(meta.label)}</span>`;
  }

  static renderStatusBadge(status) {
    const info = SUBMISSION_STATUS[status] || {
      label: status || 'Unknown',
      color: 'bg-slate-100 text-slate-700 border-slate-200'
    };
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${info.color}">${this.escapeHtml(info.label)}</span>`;
  }

  static renderRoleBadge(role) {
    const label = ROLE_LABELS[role] || role;
    const palette = {
      superadmin: 'bg-purple-100 text-purple-800',
      kaprodi: 'bg-sky-100 text-sky-900',
      sekprodi: 'bg-blue-100 text-blue-900',
      editor: 'bg-indigo-100 text-indigo-800',
      reviewer: 'bg-amber-100 text-amber-900',
      author: 'bg-emerald-100 text-emerald-800'
    };
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${palette[role] || 'bg-slate-100 text-slate-800'}">${this.escapeHtml(label)}</span>`;
  }

  static renderRecommendationBadge(rec) {
    if (!rec) return '<span class="text-xs text-slate-400">Belum dinilai</span>';
    const info = REVIEW_RECOMMENDATIONS[rec] || { label: rec, color: 'bg-slate-100 text-slate-700' };
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${info.color}">${this.escapeHtml(info.label)}</span>`;
  }

  /**
   * Visual Status Tracker Interaktif untuk Penulis (6 Langkah)
   */
  static renderVisualStatusTracker(status) {
    const steps = [
      { key: 'submitted', label: 'Submitted' },
      { key: 'desk_eval', label: 'Desk Eval' },
      { key: 'under_review', label: 'Review' },
      { key: 'revision_required', label: 'Revisi' },
      { key: 'accepted', label: 'Accepted' },
      { key: 'published', label: 'Published' }
    ];

    const currentInfo = SUBMISSION_STATUS[status] || { step: 1, desc: '' };
    const isRejected = status === 'rejected';

    const itemsHtml = steps
      .map((s, idx) => {
        const stepNum = idx + 1;
        let stateClass = '';
        let icon = String(stepNum);

        if (isRejected) {
          if (stepNum <= 2) {
            stateClass = 'completed';
            icon = '✓';
          } else if (stepNum === 3) {
            stateClass = 'rejected';
            icon = '✕';
          }
        } else {
          if (currentInfo.step > stepNum || (status === 'published' && stepNum === 6)) {
            stateClass = 'completed';
            icon = '✓';
          } else if (currentInfo.step === stepNum) {
            stateClass = 'active';
            icon = String(stepNum);
          }
        }

        return `
          <div class="status-step ${stateClass}">
            <div class="status-dot">${icon}</div>
            <span class="mt-1.5 text-[11px] font-semibold ${stateClass ? 'text-slate-800' : 'text-slate-400'}">${s.label}</span>
          </div>
        `;
      })
      .join('');

    return `
      <div class="w-full py-3">
        <div class="status-stepper">${itemsHtml}</div>
        <p class="mt-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <strong class="text-cms-secondary">Status Saat Ini:</strong> ${this.escapeHtml(currentInfo.desc || status)}
        </p>
      </div>
    `;
  }

  /**
   * Generator Sitasi Otomatis (APA 7th, IEEE, BibTeX)
   */
  static generateCitations(article, config) {
    const author = article.author_name || 'Penulis';
    const year = article.year || new Date(article.published_at || Date.now()).getFullYear();
    const title = article.title || 'Untitled';
    const journal = config.site_name || 'SemnasRistekSI';
    const vol = article.volume || '1';
    const num = article.number || '1';
    const pages = article.pages || '1-10';
    const doi = article.doi ? `https://doi.org/${article.doi}` : window.location.href;
    const bibKey = `${author.split(' ')[0].replace(/[^a-zA-Z]/g, '').toLowerCase()}${year}${String(article.id || '').slice(-4)}`;

    const apa = `${author}. (${year}). ${title}. ${journal}, ${vol}(${num}), ${pages}. ${doi}`;
    const ieee = `${author}, "${title}," ${journal}, vol. ${vol}, no. ${num}, pp. ${pages}, ${year}.${article.doi ? ` doi: ${article.doi}.` : ''}`;
    const bibtex = `@article{${bibKey},
  author  = {${author}},
  title   = {${title}},
  journal = {${journal}},
  year    = {${year}},
  volume  = {${vol}},
  number  = {${num}},
  pages   = {${pages}},
  doi     = {${article.doi || ''}}
}`;

    return { apa, ieee, bibtex };
  }

  /**
   * Toast Notification
   */
  static showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'fixed top-5 right-5 z-[10000] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0';
      document.body.appendChild(container);
    }

    const styles = {
      success: 'bg-emerald-600 text-white border-emerald-700',
      error: 'bg-red-600 text-white border-red-700',
      warning: 'bg-amber-500 text-slate-950 border-amber-600',
      info: 'bg-cms-secondary text-white border-slate-800'
    };

    const icons = {
      success: '✓',
      error: '✕',
      warning: '!',
      info: 'ℹ'
    };

    const toast = document.createElement('div');
    toast.className = `toast-item pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium ${styles[type] || styles.info}`;
    toast.innerHTML = `
      <span class="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">${icons[type] || 'ℹ'}</span>
      <span class="flex-1 leading-snug">${this.escapeHtml(message)}</span>
      <button type="button" class="opacity-75 hover:opacity-100 text-base leading-none ml-1" aria-label="Tutup">&times;</button>
    `;

    toast.querySelector('button').addEventListener('click', () => toast.remove());
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 4200);
  }

  /**
   * Modal Universal
   */
  static openModal({ title, bodyHtml, size = 'max-w-2xl', onMount }) {
    this.closeModal();

    const modalRoot = document.createElement('div');
    modalRoot.id = 'global-modal-root';
    modalRoot.className = 'fixed inset-0 z-[9500] flex items-center justify-center p-4 modal-backdrop overflow-y-auto';
    modalRoot.innerHTML = `
      <div class="bg-white rounded-2xl shadow-2xl w-full ${size} max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 animate-[fadeScaleIn_0.2s_ease]">
        <div class="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <h3 class="text-lg font-bold text-cms-secondary pr-4">${title}</h3>
          <button type="button" id="global-modal-close" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition" aria-label="Tutup modal">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="p-6 overflow-y-auto flex-1">${bodyHtml}</div>
      </div>
    `;

    document.body.appendChild(modalRoot);
    document.body.style.overflow = 'hidden';

    const closeBtn = modalRoot.querySelector('#global-modal-close');
    closeBtn.addEventListener('click', () => this.closeModal());
    modalRoot.addEventListener('click', (e) => {
      if (e.target === modalRoot) this.closeModal();
    });

    if (typeof onMount === 'function') {
      onMount(modalRoot);
    }
    return modalRoot;
  }

  static closeModal() {
    const existing = document.getElementById('global-modal-root');
    if (existing) existing.remove();
    document.body.style.overflow = '';
  }

  /**
   * Loading Overlay
   */
  static setLoading(isLoading, text = 'Memproses data...') {
    let overlay = document.getElementById('global-loading-overlay');
    if (isLoading) {
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'global-loading-overlay';
        overlay.className = 'fixed inset-0 z-[9998] bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-4';
        overlay.innerHTML = `
          <div class="bg-white rounded-2xl shadow-2xl px-6 py-5 flex items-center gap-4 border border-slate-200">
            <div class="w-7 h-7 rounded-full border-4 border-slate-200 border-t-[var(--cms-secondary)] animate-spin"></div>
            <span id="global-loading-text" class="text-sm font-semibold text-slate-800">${this.escapeHtml(text)}</span>
          </div>
        `;
        document.body.appendChild(overlay);
      } else {
        const txtEl = overlay.querySelector('#global-loading-text');
        if (txtEl) txtEl.textContent = text;
      }
    } else if (overlay) {
      overlay.remove();
    }
  }
}
