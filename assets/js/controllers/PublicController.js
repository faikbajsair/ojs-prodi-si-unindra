import { ApiService } from '../models/ApiService.js';
import { AuthModel } from '../models/AuthModel.js';
import { CmsModel } from '../models/CmsModel.js';
import { JournalModel } from '../models/JournalModel.js';
import { UiComponents } from '../views/UiComponents.js';
import { PublicView } from '../views/PublicView.js';
import { HelpCenterView } from '../views/HelpCenterView.js';

/**
 * Controller untuk Portal Publik OJS (index.html)
 */
class PublicController {
  constructor() {
    this.state = {
      config: CmsModel.getCachedConfig(),
      issues: [],
      articles: [],
      editorialTeam: [],
      participantQuota: null,
      searchQuery: '',
      selectedIssueId: '',
      currentPage: 1,
      pageSize: 9
    };
  }

  async init() {
    // Pulihkan sesi & cache CMS terenkripsi AES-256-GCM
    await AuthModel.restoreSession();
    this.state.config = await CmsModel.loadCachedConfig();
    CmsModel.applyThemeToDOM(this.state.config);
    this.renderAuthButtons();
    this.renderModeBanner();
    this.startCountdown();
    this.bindEvents();

    try {
      const pubData = await JournalModel.getPublicData();
      this.state.config = { ...this.state.config, ...(pubData.config || {}) };
      this.state.issues = pubData.issues || [];
      this.state.articles = pubData.articles || [];
      this.state.editorialTeam = pubData.editorialTeam || [];
      this.state.participantQuota = pubData.participantQuota || null;

      await CmsModel.saveCache(this.state.config);
      CmsModel.applyThemeToDOM(this.state.config);

      this.renderAllSections();
      this.handleUrlQueryParams();
    } catch (err) {
      UiComponents.showToast(err.message || 'Gagal memuat data jurnal.', 'error');
    }
  }

  renderModeBanner() {
    const badge = document.getElementById('demo-mode-indicator');
    if (badge) {
      badge.classList.toggle('hidden', !ApiService.isDemoMode());
    }
  }

  renderAuthButtons() {
    const user = AuthModel.getCurrentUser();
    const isLoggedIn = AuthModel.isAuthenticated();
    const container = document.getElementById('navbar-auth-actions');
    const mobileContainer = document.getElementById('mobile-auth-actions');

    const html = isLoggedIn
      ? `
        <a href="dashboard.html" class="px-4 py-2 rounded-xl text-xs font-bold btn-accent-cms shadow-sm">
          Dashboard (${UiComponents.escapeHtml(user.full_name.split(' ')[0])})
        </a>
        <button type="button" data-action="logout" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition">
          Keluar
        </button>
      `
      : `
        <button type="button" data-open-auth="login" class="px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/25 transition">
          Masuk
        </button>
        <button type="button" data-open-auth="register" class="px-4 py-2 rounded-xl text-xs font-bold btn-accent-cms shadow-sm">
          Daftar / Submit
        </button>
      `;

    if (container) container.innerHTML = html;
    if (mobileContainer) mobileContainer.innerHTML = html;
  }

  renderAllSections() {
    const latestIssue = this.state.issues[0] || null;
    const latestCount = latestIssue
      ? this.state.articles.filter((a) => a.issue_id === latestIssue.id).length
      : 0;

    // Update statistik hero
    const statArt = document.getElementById('hero-stat-articles');
    const statIss = document.getElementById('hero-stat-issues');
    const statTeam = document.getElementById('hero-stat-team');
    if (statArt) statArt.textContent = String(this.state.articles.length);
    if (statIss) statIss.textContent = String(this.state.issues.length);
    if (statTeam) statTeam.textContent = String(this.state.editorialTeam.length);

    PublicView.renderCurrentIssueBanner(latestIssue, latestCount);
    this.renderFilteredArticles();
    PublicView.renderArchives(this.state.issues, this.state.articles);
    PublicView.renderEditorialTeam(this.state.editorialTeam);
  }

  renderFilteredArticles() {
    let list = [...this.state.articles];
    let filterLabel = '';

    if (this.state.selectedIssueId) {
      const iss = this.state.issues.find((i) => i.id === this.state.selectedIssueId);
      list = list.filter((a) => a.issue_id === this.state.selectedIssueId);
      if (iss) filterLabel = `Vol. ${iss.volume} No. ${iss.number} (${iss.year})`;
    }

    if (this.state.searchQuery) {
      const q = this.state.searchQuery.toLowerCase();
      list = list.filter(
        (a) =>
          String(a.title || '').toLowerCase().includes(q) ||
          String(a.author_name || '').toLowerCase().includes(q) ||
          String(a.keywords || '').toLowerCase().includes(q) ||
          String(a.abstract || '').toLowerCase().includes(q)
      );
      filterLabel = filterLabel ? `${filterLabel} • "${this.state.searchQuery}"` : `Kata kunci "${this.state.searchQuery}"`;
    }

    const resetBtn = document.getElementById('btn-reset-filter');
    if (resetBtn) {
      resetBtn.classList.toggle('hidden', !this.state.selectedIssueId && !this.state.searchQuery);
    }

    PublicView.renderArticlesList(list, filterLabel, this.state.currentPage, this.state.pageSize);
  }

  handleUrlQueryParams() {
    const params = new URLSearchParams(window.location.search);
    const articleId = params.get('article');
    if (articleId) {
      const found = this.state.articles.find((a) => a.id === articleId);
      if (found) {
        PublicView.openArticleDetailModal(found, this.state.config);
      }
    }
    if (params.get('login') === '1' && !AuthModel.isAuthenticated()) {
      this.openAuth('login');
    }
  }

  openAuth(initialTab = 'login') {
    PublicView.openAuthModal({
      config: this.state.config,
      initialTab,
      isDemoMode: ApiService.isDemoMode(),
      onLogin: async (username, password, remember) => {
        UiComponents.setLoading(true, 'Memverifikasi akun...');
        try {
          await AuthModel.login(username, password, remember);
          UiComponents.showToast('Login berhasil! Mengarahkan ke Dashboard...', 'success');
          setTimeout(() => {
            window.location.href = 'dashboard.html';
          }, 450);
        } catch (err) {
          UiComponents.showToast(err.message, 'error');
        } finally {
          UiComponents.setLoading(false);
        }
      },
      onRegister: async (formData) => {
        UiComponents.setLoading(true, 'Mendaftarkan akun baru...');
        try {
          await AuthModel.register(formData);
          UiComponents.showToast('Registrasi berhasil! Mengarahkan ke Dashboard...', 'success');
          setTimeout(() => {
            window.location.href = 'dashboard.html';
          }, 450);
        } catch (err) {
          UiComponents.showToast(err.message, 'error');
        } finally {
          UiComponents.setLoading(false);
        }
      }
    });
  }

  bindEvents() {
    // Pencarian artikel (Hero & Section Artikel)
    const searchInput = document.getElementById('public-search-input');
    const searchForm = document.getElementById('public-search-form');
    if (searchForm && searchInput) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.state.searchQuery = searchInput.value.trim();
        this.state.currentPage = 1;
        this.switchSectionTab('artikel');
        this.renderFilteredArticles();
        document.getElementById('articles-section')?.scrollIntoView({ behavior: 'smooth' });
      });
      searchInput.addEventListener('input', () => {
        this.state.searchQuery = searchInput.value.trim();
        this.state.currentPage = 1;
        this.renderFilteredArticles();
      });
    }

    // Reset filter
    document.getElementById('btn-reset-filter')?.addEventListener('click', () => {
      this.state.searchQuery = '';
      this.state.selectedIssueId = '';
      this.state.currentPage = 1;
      if (searchInput) searchInput.value = '';
      this.renderFilteredArticles();
    });

    // Mobile hamburger menu
    const mobileBtn = document.getElementById('btn-mobile-menu');
    const mobileMenu = document.getElementById('mobile-nav-drawer');
    mobileBtn?.addEventListener('click', () => {
      mobileMenu?.classList.toggle('hidden');
    });

    // Delegasi event global untuk tombol dinamis
    document.addEventListener('click', (e) => {
      const sectionTabTrigger = e.target.closest('[data-section-tab]');
      if (sectionTabTrigger) {
        e.preventDefault();
        const tab = sectionTabTrigger.dataset.sectionTab || 'all';
        this.switchSectionTab(tab);
        document.getElementById('mobile-nav-drawer')?.classList.add('hidden');
        return;
      }

      const authTrigger = e.target.closest('[data-open-auth]');
      if (authTrigger) {
        this.openAuth(authTrigger.dataset.openAuth);
        return;
      }

      const submitCta = e.target.closest('[data-cta-submit]');
      if (submitCta) {
        if (AuthModel.isAuthenticated()) {
          window.location.href = 'dashboard.html#author-submit';
        } else {
          this.openAuth('register');
        }
        return;
      }

      if (e.target.closest('[data-action="logout"]')) {
        AuthModel.clearSession();
        this.renderAuthButtons();
        UiComponents.showToast('Anda telah keluar dari sistem.', 'info');
        return;
      }

      if (e.target.closest('[data-open-participant-reg]')) {
        PublicView.openParticipantRegModal({
          participantQuota: this.state.participantQuota,
          onSubmit: async (formData) => {
            UiComponents.setLoading(true, 'Mengirim pendaftaran peserta...');
            try {
              let proofPayload = {};
              if (formData.file) {
                const b64 = await new Promise((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
                  reader.onerror = reject;
                  reader.readAsDataURL(formData.file);
                });
                proofPayload = {
                  file_name: formData.file.name,
                  mime_type: formData.file.type || 'application/octet-stream',
                  base64_data: b64
                };
              }
              const res = await ApiService.post('registerParticipant', {
                full_name: formData.full_name,
                email: formData.email,
                whatsapp: formData.whatsapp,
                affiliation: formData.affiliation,
                category: formData.category,
                ...proofPayload
              });
              UiComponents.closeModal();
              if (res.quota) {
                this.state.participantQuota = res.quota;
              }
              UiComponents.showToast(
                res.message || `Pendaftaran berhasil! Kode Registrasi: ${res.participant?.id || 'TERDAFTAR'}`,
                'success'
              );
            } catch (err) {
              UiComponents.showToast(err.message || 'Gagal mengirim pendaftaran.', 'error');
            } finally {
              UiComponents.setLoading(false);
            }
          }
        });
        return;
      }

      if (e.target.closest('[data-open-help]')) {
        HelpCenterView.open(this.state.config);
        return;
      }

      const articleBtn = e.target.closest('[data-open-article]');
      if (articleBtn) {
        const art = this.state.articles.find((a) => a.id === articleBtn.dataset.openArticle);
        if (art) PublicView.openArticleDetailModal(art, this.state.config);
        return;
      }

      const issueBtn = e.target.closest('[data-filter-issue]');
      if (issueBtn) {
        this.state.selectedIssueId = issueBtn.dataset.filterIssue;
        this.state.currentPage = 1;
        this.switchSectionTab('artikel');
        this.renderFilteredArticles();
        document.getElementById('articles-section')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }

      const pageBtn = e.target.closest('[data-articles-page]');
      if (pageBtn && !pageBtn.disabled) {
        const nextPage = parseInt(pageBtn.dataset.articlesPage, 10);
        if (nextPage && nextPage > 0) {
          this.state.currentPage = nextPage;
          this.renderFilteredArticles();
          document.getElementById('articles-section')?.scrollIntoView({ behavior: 'smooth' });
        }
      }
    });
  }

  switchSectionTab(tab = 'all') {
    const map = {
      tema: { title: 'Tema 2027, Poster & Proposal Kegiatan', ids: ['semnas-2027'] },
      keynote: { title: 'Keynote Speaker 2027 & History List', ids: ['keynote-section'] },
      timeline: { title: 'Timeline, Biaya, Jadwal & Workflow Registrasi', ids: ['timeline-section', 'workflow-section'] },
      artikel: { title: 'Current Issue, Artikel Terpublikasi & Arsip Edisi', ids: ['current-issue', 'articles-section', 'archives-section'] },
      scope: { title: 'Focus & Scope + Panduan Penulis', ids: ['focus-scope'] },
      redaksi: { title: 'Dewan Redaksi (Editorial Team)', ids: ['editorial-section'] }
    };

    const allIds = [
      'semnas-2027',
      'keynote-section',
      'timeline-section',
      'workflow-section',
      'current-issue',
      'articles-section',
      'archives-section',
      'focus-scope',
      'editorial-section'
    ];

    const heroEl = document.getElementById('hero-section');
    const tabBarEl = document.getElementById('section-tab-bar');
    const tabTitleEl = document.getElementById('section-tab-title');

    if (tab === 'all' || !map[tab]) {
      heroEl?.classList.remove('hidden');
      tabBarEl?.classList.add('hidden');
      allIds.forEach((id) => document.getElementById(id)?.classList.remove('hidden'));
    } else {
      heroEl?.classList.add('hidden');
      tabBarEl?.classList.remove('hidden');
      if (tabTitleEl) tabTitleEl.textContent = map[tab].title;
      allIds.forEach((id) => {
        document.getElementById(id)?.classList.toggle('hidden', !map[tab].ids.includes(id));
      });
    }

    document.querySelectorAll('nav [data-section-tab]').forEach((link) => {
      const isActive = link.dataset.sectionTab === tab;
      link.classList.toggle('text-cms-accent', isActive);
      link.classList.toggle('font-bold', isActive);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  startCountdown() {
    const el = document.getElementById('semnas-countdown');
    if (!el) return;
    const targetMs = new Date('2027-07-24T08:00:00+07:00').getTime();
    const tick = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        el.textContent = 'SEDANG BERLANGSUNG / SELESAI';
        return;
      }
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = String(Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))).padStart(2, '0');
      const m = String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');
      const s = String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, '0');
      el.textContent = `${d} Hari ${h} : ${m} : ${s}`;
    };
    tick();
    setInterval(tick, 1000);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const app = new PublicController();
  app.init();
});
