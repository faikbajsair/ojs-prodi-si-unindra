import { ROLE_LABELS } from '../config.js';
import { UiComponents } from './UiComponents.js';

/**
 * View Layer untuk Portal Publik OJS (index.html)
 * Mencakup: Current Issue, Daftar Artikel & Pencarian, Archives, Editorial Team,
 * Detail Artikel + Cite (APA/IEEE/BibTeX) + Dynamic Google Scholar Meta Tags, dan Modal Auth.
 */
export class PublicView {
  static renderCurrentIssueBanner(latestIssue, articleCount) {
    const el = document.getElementById('current-issue-banner');
    if (!el) return;
    if (!latestIssue) {
      el.innerHTML = `
        <div class="p-6 text-center text-slate-500 text-sm">Belum ada edisi yang diterbitkan.</div>
      `;
      return;
    }

    el.innerHTML = `
      <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-5 p-6 bg-cms-primary-soft border border-cms-primary-soft rounded-2xl">
        <div class="space-y-1.5">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-cms-secondary text-white">
            EDISI TERBARU (CURRENT ISSUE)
          </span>
          <h3 class="text-xl sm:text-2xl font-extrabold text-cms-secondary">
            Vol. ${UiComponents.escapeHtml(latestIssue.volume)} No. ${UiComponents.escapeHtml(latestIssue.number)} (${UiComponents.escapeHtml(latestIssue.year)})
          </h3>
          <p class="text-sm text-slate-700 font-medium">${UiComponents.escapeHtml(latestIssue.title)}</p>
          <p class="text-xs text-slate-500">
            Diterbitkan: ${UiComponents.formatDate(latestIssue.published_at)} &bull; ${articleCount} Artikel Terpublikasi
          </p>
        </div>
        <button type="button" data-filter-issue="${UiComponents.escapeHtml(latestIssue.id)}" class="px-5 py-2.5 rounded-xl text-sm font-bold btn-accent-cms shrink-0">
          Lihat Semua Artikel Edisi Ini
        </button>
      </div>
    `;
  }

  static renderArticlesList(articles, activeFilterLabel = '', page = 1, pageSize = 9) {
    const container = document.getElementById('articles-grid');
    const countEl = document.getElementById('articles-count-label');
    if (!container) return;

    const total = articles.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const startIdx = (safePage - 1) * pageSize;
    const pagedArticles = articles.slice(startIdx, startIdx + pageSize);

    if (countEl) {
      if (total === 0) {
        countEl.textContent = activeFilterLabel
          ? `Menampilkan 0 artikel (${activeFilterLabel})`
          : 'Belum ada artikel terpublikasi';
      } else {
        const from = startIdx + 1;
        const to = Math.min(startIdx + pagedArticles.length, total);
        countEl.textContent = activeFilterLabel
          ? `Menampilkan ${from}–${to} dari ${total} artikel (${activeFilterLabel})`
          : `Menampilkan ${from}–${to} dari ${total} artikel terpublikasi`;
      }
    }

    if (!pagedArticles.length) {
      container.innerHTML = `
        <div class="col-span-full academic-card p-10 text-center">
          <p class="text-base font-bold text-slate-700 mb-1">Tidak ada artikel yang cocok dengan pencarian Anda</p>
          <p class="text-xs text-slate-500">Coba kata kunci lain atau klik "Reset Filter" untuk melihat semua artikel.</p>
        </div>
      `;
      this.renderPagination(0, 1, pageSize);
      return;
    }

    container.innerHTML = pagedArticles
      .map((a) => {
        const keywords = String(a.keywords || '')
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean)
          .slice(0, 4);

        return `
          <article class="academic-card p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div class="space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="px-2.5 py-1 rounded-full font-bold bg-cms-primary-soft text-cms-secondary">
                  ${UiComponents.escapeHtml(a.issue_label || 'Edisi Terpublikasi')}
                </span>
                <span class="text-slate-500 font-medium">
                  ${a.pages ? `Hal. ${UiComponents.escapeHtml(a.pages)}` : UiComponents.formatDate(a.published_at)}
                </span>
              </div>

              <h3 class="text-base sm:text-lg font-bold text-cms-secondary leading-snug hover:underline cursor-pointer" data-open-article="${UiComponents.escapeHtml(a.id)}">
                ${UiComponents.escapeHtml(a.title)}
              </h3>

              <div class="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span class="font-bold text-slate-800">${UiComponents.escapeHtml(a.author_name)}</span>
                ${a.author_affiliation ? `<span class="text-slate-400">&bull;</span><span>${UiComponents.escapeHtml(a.author_affiliation)}</span>` : ''}
              </div>

              <p class="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                ${UiComponents.escapeHtml(a.abstract)}
              </p>

              <div class="flex flex-wrap gap-1.5 pt-1">
                ${keywords
                  .map(
                    (kw) =>
                      `<span class="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">#${UiComponents.escapeHtml(kw)}</span>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span class="text-[11px] font-mono text-slate-500 truncate max-w-[180px]" title="${UiComponents.escapeHtml(a.doi || '')}">
                ${a.doi ? `DOI: ${UiComponents.escapeHtml(a.doi)}` : `ID: ${UiComponents.escapeHtml(a.id)}`}
              </span>
              <div class="flex items-center gap-2">
                <button type="button" data-open-article="${UiComponents.escapeHtml(a.id)}" class="px-3.5 py-1.5 rounded-lg text-xs font-bold btn-primary-cms">
                  Abstrak & Sitasi
                </button>
                ${
                  a.file_published_pdf_url
                    ? `<a href="${UiComponents.escapeHtml(a.file_published_pdf_url)}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg text-xs font-bold border border-cms-secondary text-cms-secondary hover:bg-cms-primary-soft transition">PDF</a>`
                    : ''
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    this.renderPagination(total, safePage, pageSize);
  }

  static renderPagination(totalItems, currentPage, pageSize) {
    const el = document.getElementById('articles-pagination');
    if (!el) return;

    const totalPages = Math.ceil(totalItems / pageSize);
    if (totalPages <= 1) {
      el.innerHTML = '';
      return;
    }

    const pages = [];
    const addPage = (p) => {
      if (!pages.includes(p)) pages.push(p);
    };
    addPage(1);
    for (let p = Math.max(2, currentPage - 1); p <= Math.min(totalPages - 1, currentPage + 1); p++) {
      addPage(p);
    }
    addPage(totalPages);

    const itemsHtml = [];
    let prev = 0;
    pages.forEach((p) => {
      if (prev && p - prev > 1) {
        itemsHtml.push('<span class="px-2 text-xs text-slate-400 select-none">...</span>');
      }
      const isActive = p === currentPage;
      itemsHtml.push(
        `<button type="button" data-articles-page="${p}" class="min-w-[34px] h-8 px-2.5 rounded-lg text-xs font-bold transition ${
          isActive
            ? 'bg-cms-secondary text-white shadow-sm'
            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
        }">${p}</button>`
      );
      prev = p;
    });

    el.innerHTML = `
      <div class="text-xs text-slate-500 font-medium">
        Halaman <strong class="text-cms-secondary">${currentPage}</strong> dari <strong>${totalPages}</strong>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" data-articles-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''} class="px-3 h-8 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed">
          ← Sebelumnya
        </button>
        ${itemsHtml.join('')}
        <button type="button" data-articles-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''} class="px-3 h-8 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed">
          Berikutnya →
        </button>
      </div>
    `;
  }

  static renderArchives(issues, allArticles) {
    const el = document.getElementById('archives-list');
    if (!el) return;

    if (!issues.length) {
      el.innerHTML = `<div class="col-span-full text-sm text-slate-500 text-center py-6">Arsip edisi belum tersedia.</div>`;
      return;
    }

    el.innerHTML = issues
      .map((iss) => {
        const count = allArticles.filter((a) => a.issue_id === iss.id).length;
        return `
          <div class="academic-card p-5 flex flex-col justify-between gap-4">
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-cms-secondary text-white">
                  Vol. ${UiComponents.escapeHtml(iss.volume)} No. ${UiComponents.escapeHtml(iss.number)}
                </span>
                <span class="text-xs font-bold text-slate-500">${UiComponents.escapeHtml(iss.year)}</span>
              </div>
              <h4 class="font-bold text-sm text-slate-900 leading-snug">${UiComponents.escapeHtml(iss.title)}</h4>
              <p class="text-xs text-slate-500">Terbit: ${UiComponents.formatDate(iss.published_at)} &bull; ${count} artikel</p>
            </div>
            <button type="button" data-filter-issue="${UiComponents.escapeHtml(iss.id)}" class="w-full py-2 rounded-lg text-xs font-bold border border-cms-secondary text-cms-secondary hover:bg-cms-secondary hover:text-white transition">
              Buka Edisi Ini
            </button>
          </div>
        `;
      })
      .join('');
  }

  static renderEditorialTeam(team) {
    const el = document.getElementById('editorial-team-grid');
    if (!el) return;

    const order = { kaprodi: 1, sekprodi: 2, editor: 3 };
    const sorted = [...team]
      .filter((m) => m.role !== 'reviewer')
      .sort((a, b) => (order[a.role] || 9) - (order[b.role] || 9));

    if (!sorted.length) {
      el.innerHTML = `<div class="col-span-full text-sm text-slate-500 text-center">Belum ada daftar dewan redaksi.</div>`;
      return;
    }

    el.innerHTML = sorted
      .map((m) => {
        const initials = (m.full_name || 'U')
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0].toUpperCase())
          .join('');
        return `
          <div class="academic-card p-5 flex items-start gap-4">
            <div class="w-12 h-12 rounded-xl bg-cms-secondary text-white font-extrabold flex items-center justify-center shrink-0 text-sm border-2 border-cms-accent">
              ${UiComponents.escapeHtml(initials)}
            </div>
            <div class="min-w-0">
              <div class="mb-1">${UiComponents.renderRoleBadge(m.role)}</div>
              <h4 class="font-bold text-sm text-slate-900 truncate">${UiComponents.escapeHtml(m.full_name)}</h4>
              <p class="text-xs text-slate-600 mt-0.5">${UiComponents.escapeHtml(m.affiliation || '')}</p>
              ${
                m.nidn_or_orcid
                  ? `<p class="text-[11px] font-mono text-slate-400 mt-1">NIDN/ORCID: ${UiComponents.escapeHtml(m.nidn_or_orcid)}</p>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');
  }

  /**
   * Menyuntikkan Google Scholar / Highwire Press Meta Tags secara dinamis ke <head>
   */
  static injectGoogleScholarMeta(article, config) {
    document.querySelectorAll('meta[data-dynamic-scholar="true"]').forEach((m) => m.remove());
    if (!article) {
      delete document.body.dataset.articleTitleActive;
      return;
    }

    document.body.dataset.articleTitleActive = '1';
    document.title = `${article.title} | ${config.site_name || 'OJS'}`;

    const pagesParts = String(article.pages || '').split('-');
    const pubDate = article.published_at
      ? new Date(article.published_at).toISOString().slice(0, 10).replace(/-/g, '/')
      : `${article.year || new Date().getFullYear()}/01/01`;

    const tags = [
      ['citation_title', article.title],
      ['citation_author', article.author_name],
      ['citation_author_institution', article.author_affiliation],
      ['citation_publication_date', pubDate],
      ['citation_journal_title', config.site_name],
      ['citation_issn', config.issn_online],
      ['citation_volume', article.volume],
      ['citation_issue', article.number],
      ['citation_firstpage', pagesParts[0] || ''],
      ['citation_lastpage', pagesParts[1] || ''],
      ['citation_doi', article.doi],
      ['citation_pdf_url', article.file_published_pdf_url],
      ['citation_keywords', article.keywords],
      ['citation_abstract', article.abstract]
    ];

    tags.forEach(([name, content]) => {
      if (!content) return;
      const meta = document.createElement('meta');
      meta.setAttribute('name', name);
      meta.setAttribute('content', String(content));
      meta.setAttribute('data-dynamic-scholar', 'true');
      document.head.appendChild(meta);
    });
  }

  /**
   * Modal Detail Artikel: Abstrak, Kata Kunci, Baca/Unduh PDF, Cite This Article (APA, IEEE, BibTeX)
   */
  static openArticleDetailModal(article, config) {
    this.injectGoogleScholarMeta(article, config);

    // Update URL query ?article=ID agar mudah dibagikan & diindeks
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('article', article.id);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }

    const citations = UiComponents.generateCitations(article, config);
    const keywords = String(article.keywords || '')
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    const bodyHtml = `
      <div class="space-y-6">
        <div class="space-y-2">
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span class="px-2.5 py-1 rounded-full font-bold bg-cms-secondary text-white">${UiComponents.escapeHtml(article.issue_label || 'Published')}</span>
            ${article.pages ? `<span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">Halaman ${UiComponents.escapeHtml(article.pages)}</span>` : ''}
            <span class="text-slate-500">Terbit: ${UiComponents.formatDate(article.published_at)}</span>
          </div>
          <h2 class="text-xl font-extrabold text-cms-secondary leading-snug">${UiComponents.escapeHtml(article.title)}</h2>
          <div class="text-sm text-slate-700">
            <strong>${UiComponents.escapeHtml(article.author_name)}</strong>
            ${article.author_affiliation ? `<span class="text-slate-500"> &mdash; ${UiComponents.escapeHtml(article.author_affiliation)}</span>` : ''}
          </div>
          ${article.doi ? `<div class="text-xs font-mono text-cms-secondary">DOI: https://doi.org/${UiComponents.escapeHtml(article.doi)}</div>` : ''}
        </div>

        <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
          <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500">Abstrak</h4>
          <p class="text-sm text-slate-700 leading-relaxed text-justify">${UiComponents.escapeHtml(article.abstract)}</p>
          <div class="pt-2 flex flex-wrap gap-1.5">
            <span class="text-xs font-bold text-slate-600 mr-1">Kata Kunci:</span>
            ${keywords.map((k) => `<span class="text-xs px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">${UiComponents.escapeHtml(k)}</span>`).join('')}
          </div>
        </div>

        <!-- Tombol PDF & Bagikan -->
        <div class="flex flex-wrap items-center gap-3">
          ${
            article.file_published_pdf_url
              ? `<a href="${UiComponents.escapeHtml(article.file_published_pdf_url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold btn-accent-cms">
                  Baca / Unduh Full-Text PDF
                </a>`
              : `<span class="text-xs text-slate-500 italic">File PDF publikasi belum ditautkan.</span>`
          }
          <button type="button" id="btn-copy-article-link" class="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-100">
            Salin Tautan Artikel
          </button>
          <span class="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full font-semibold">
            ✓ Google Scholar Meta Tags Aktif
          </span>
        </div>

        <!-- Cite This Article -->
        <div class="border border-slate-200 rounded-xl overflow-hidden">
          <div class="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-bold uppercase tracking-wider text-cms-secondary">Cite This Article (Sitasi Otomatis)</span>
            <div class="flex gap-1" id="cite-format-tabs">
              <button type="button" data-cite="apa" class="cite-tab px-2.5 py-1 rounded text-xs font-bold bg-cms-secondary text-white">APA</button>
              <button type="button" data-cite="ieee" class="cite-tab px-2.5 py-1 rounded text-xs font-semibold bg-white border border-slate-200 text-slate-700">IEEE</button>
              <button type="button" data-cite="bibtex" class="cite-tab px-2.5 py-1 rounded text-xs font-semibold bg-white border border-slate-200 text-slate-700">BibTeX</button>
            </div>
          </div>
          <div class="p-4 bg-white space-y-3">
            <pre id="cite-output" class="text-xs text-slate-700 whitespace-pre-wrap font-mono bg-slate-50 p-3 rounded-lg border border-slate-200 select-all">${UiComponents.escapeHtml(citations.apa)}</pre>
            <button type="button" id="btn-copy-cite" class="px-3.5 py-1.5 rounded-lg text-xs font-bold btn-primary-cms">
              Salin Format Sitasi
            </button>
          </div>
        </div>
      </div>
    `;

    UiComponents.openModal({
      title: 'Detail Artikel Ilmiah',
      bodyHtml,
      size: 'max-w-3xl',
      onMount: (root) => {
        let activeCite = citations.apa;
        const outEl = root.querySelector('#cite-output');

        root.querySelectorAll('.cite-tab').forEach((btn) => {
          btn.addEventListener('click', () => {
            const fmt = btn.dataset.cite;
            activeCite = citations[fmt] || citations.apa;
            outEl.textContent = activeCite;
            root.querySelectorAll('.cite-tab').forEach((b) => {
              const isAct = b.dataset.cite === fmt;
              b.className = `cite-tab px-2.5 py-1 rounded text-xs ${
                isAct ? 'font-bold bg-cms-secondary text-white' : 'font-semibold bg-white border border-slate-200 text-slate-700'
              }`;
            });
          });
        });

        root.querySelector('#btn-copy-cite').addEventListener('click', async () => {
          await navigator.clipboard.writeText(activeCite);
          UiComponents.showToast('Sitasi berhasil disalin ke clipboard!', 'success');
        });

        root.querySelector('#btn-copy-article-link').addEventListener('click', async () => {
          await navigator.clipboard.writeText(window.location.href);
          UiComponents.showToast('Tautan artikel berhasil disalin!', 'success');
        });
      }
    });
  }

  /**
   * Modal Login & Registrasi Mandiri (Penulis / Dosen UNINDRA)
   */
  static openAuthModal({ config, initialTab = 'login', isDemoMode = false, onLogin, onRegister }) {
    const logoSrc = (config?.logo_url && !String(config.logo_url).includes('logo-unindra-default.svg')) ? config.logo_url : 'assets/img/logo-unindra.png';
    const bodyHtml = `
      <div class="space-y-5">
        <div class="flex flex-col items-center text-center gap-2">
          <img src="${UiComponents.escapeHtml(logoSrc)}" alt="Logo" class="w-14 h-14 object-contain" />
          <div class="text-sm font-bold text-cms-secondary">${UiComponents.escapeHtml(config?.site_name || 'SemnasRistekSI')}</div>
          ${
            isDemoMode
              ? `<div class="w-full text-left bg-sky-50 border border-sky-200 rounded-xl p-3 text-xs text-slate-700">
                  <div class="font-bold text-cms-secondary mb-1">🔒 Autentikasi Terenkripsi (AES-256-GCM + PBKDF2-SHA256)</div>
                  <p class="text-[11px] leading-relaxed">Masukkan username dan password akun resmi Anda. Password tidak pernah disimpan dalam bentuk plaintext.</p>
                </div>`
              : ''
          }
        </div>

        <div class="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
          <button type="button" data-auth-tab="login" class="auth-tab py-2 rounded-lg text-sm font-bold transition">Masuk (Login)</button>
          <button type="button" data-auth-tab="register" class="auth-tab py-2 rounded-lg text-sm font-bold transition">Daftar Mandiri</button>
        </div>

        <!-- Form Login -->
        <form id="form-login" class="space-y-3.5">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Username atau Email</label>
            <input type="text" name="username" required placeholder="misal: kaprodi.si atau email Anda" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--cms-primary)]" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <input type="password" name="password" required placeholder="Masukkan password" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--cms-primary)]" />
          </div>
          <label class="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input type="checkbox" name="remember" checked class="rounded" />
            Ingat sesi saya di perangkat ini
          </label>
          <button type="submit" class="w-full py-2.5 rounded-xl text-sm font-bold btn-accent-cms">Masuk ke Dashboard</button>
        </form>

        <!-- Form Register -->
        <form id="form-register" class="hidden space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap & Gelar *</label>
              <input type="text" name="full_name" required placeholder="Contoh: Budi Santoso, S.Kom." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Username *</label>
              <input type="text" name="username" required minlength="4" placeholder="minimal 4 karakter" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Email Aktif *</label>
              <input type="email" name="email" required placeholder="nama@unindra.ac.id" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Password *</label>
              <input type="password" name="password" required minlength="8" autocomplete="new-password" placeholder="minimal 8 karakter" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Instansi / Afiliasi</label>
              <input type="text" name="affiliation" value="Universitas Indraprasta PGRI (UNINDRA)" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">NIDN / NPM / ORCID (Opsional)</label>
              <input type="text" name="nidn_or_orcid" placeholder="03xxxxxx atau 0000-0002-..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Daftar Sebagai</label>
            <select name="role" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              <option value="author">Penulis (Author) - Mahasiswa / Dosen / Peneliti</option>
              <option value="reviewer">Mitra Bestari (Reviewer) - Dosen UNINDRA / Pakar</option>
            </select>
          </div>
          <button type="submit" class="w-full py-2.5 rounded-xl text-sm font-bold btn-primary-cms">Buat Akun & Masuk</button>
        </form>
      </div>
    `;

    UiComponents.openModal({
      title: 'Akses Sistem OJS',
      bodyHtml,
      size: 'max-w-lg',
      onMount: (root) => {
        const loginForm = root.querySelector('#form-login');
        const regForm = root.querySelector('#form-register');
        const setTab = (tab) => {
          loginForm.classList.toggle('hidden', tab !== 'login');
          regForm.classList.toggle('hidden', tab !== 'register');
          root.querySelectorAll('.auth-tab').forEach((btn) => {
            const act = btn.dataset.authTab === tab;
            btn.className = `auth-tab py-2 rounded-lg text-sm font-bold transition ${
              act ? 'bg-white text-cms-secondary shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`;
          });
        };
        setTab(initialTab);

        root.querySelectorAll('.auth-tab').forEach((btn) => {
          btn.addEventListener('click', () => setTab(btn.dataset.authTab));
        });

        loginForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(loginForm);
          await onLogin(fd.get('username'), fd.get('password'), Boolean(fd.get('remember')));
        });

        regForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(regForm);
          await onRegister(Object.fromEntries(fd.entries()));
        });
      }
    });
  }

  static openParticipantRegModal({ onSubmit, participantQuota = null }) {
    const freeLimit = Number(participantQuota?.free_limit || 50);
    const freeUsed = Number(participantQuota?.free_used || 0);
    const freeRemaining = participantQuota
      ? Math.max(0, Number(participantQuota.free_remaining ?? (freeLimit - freeUsed)))
      : freeLimit;
    const isQuotaFull = freeRemaining <= 0;

    const bodyHtml = `
      <form id="form-participant-reg" class="space-y-4">
        <div class="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-slate-700 space-y-1">
          <div class="font-bold text-cms-secondary">Informasi Peserta Non-Pemakalah SEMNAS RISTEK 2027</div>
          <div>&bull; <strong>Mahasiswa:</strong> Gratis untuk 50 pendaftar pertama.</div>
          <div>&bull; <strong>Umum / Non-Gratis:</strong> Rp 50.000 (Transfer ke Bank Mandiri <strong>1290004012353</strong> a.n. Dwi Marlina &bull; Konfirmasi WA: 081381674008).</div>
          <div class="pt-1 font-semibold ${isQuotaFull ? 'text-rose-700' : 'text-emerald-700'}">
            Status Kuota Free Mahasiswa: ${
              isQuotaFull
                ? `Penuh (${freeUsed}/${freeLimit}) &mdash; Pendaftar berikutnya dikenakan biaya Rp 50.000.`
                : `Tersedia ${freeRemaining} dari ${freeLimit} kuota gratis (${freeUsed}/${freeLimit} terpakai).`
            }
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap &amp; Gelar (untuk E-Sertifikat) *</label>
          <input type="text" name="full_name" required placeholder="Contoh: Ahmad Fauzi, S.Kom" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Email Aktif *</label>
            <input type="email" name="email" required placeholder="nama@email.com" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">No. WhatsApp *</label>
            <input type="tel" name="whatsapp" required placeholder="0812xxxxxxxx" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Asal Institusi / Universitas *</label>
            <input type="text" name="affiliation" required value="Universitas Indraprasta PGRI (UNINDRA)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Kategori Peserta *</label>
            <select name="category" id="participant-category-select" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
              <option value="mahasiswa">${isQuotaFull ? 'Mahasiswa (Kuota Free 50 Penuh - Rp 50.000)' : 'Mahasiswa (Gratis 50 Pendaftar Pertama)'}</option>
              <option value="umum">Umum / Dosen / Praktisi (Rp 50.000)</option>
            </select>
          </div>
        </div>
        <div id="participant-proof-wrap">
          <label class="block text-xs font-bold text-slate-700 mb-1">Bukti Transfer / Kartu Mahasiswa (JPG/PNG/PDF${isQuotaFull ? ', Wajib untuk Non-Free' : ', Opsional untuk Mahasiswa Free'})</label>
          <input type="file" name="proof_file" accept=".jpg,.jpeg,.png,.pdf" class="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:font-bold file:bg-slate-100 file:text-cms-secondary hover:file:bg-slate-200" />
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl text-sm font-bold btn-accent-cms shadow">
          Kirim Pendaftaran Peserta
        </button>
      </form>
    `;

    UiComponents.openModal({
      title: 'Registrasi Peserta Non-Pemakalah 2027',
      bodyHtml,
      size: 'max-w-lg',
      onMount: (root) => {
        const form = root.querySelector('#form-participant-reg');
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const fileInput = form.querySelector('input[name="proof_file"]');
          const file = fileInput?.files?.[0] || null;
          await onSubmit({
            full_name: String(fd.get('full_name') || '').trim(),
            email: String(fd.get('email') || '').trim(),
            whatsapp: String(fd.get('whatsapp') || '').trim(),
            affiliation: String(fd.get('affiliation') || '').trim(),
            category: String(fd.get('category') || 'mahasiswa'),
            file
          });
        });
      }
    });
  }
}
