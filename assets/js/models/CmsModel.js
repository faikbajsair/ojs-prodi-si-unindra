import { APP_CONFIG } from '../config.js';
import { ApiService } from './ApiService.js';

/**
 * Model White-Label CMS:
 * Mengambil, menyimpan, dan menerapkan tema warna, logo, ISSN, serta identitas instansi
 * ke seluruh halaman secara real-time melalui CSS Variables.
 */
export class CmsModel {
  static getCachedConfig() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.CMS_CACHE);
      if (raw) {
        return { ...APP_CONFIG.DEFAULT_CMS, ...JSON.parse(raw) };
      }
    } catch {
      // ignore
    }
    return { ...APP_CONFIG.DEFAULT_CMS };
  }

  static saveCache(config) {
    try {
      localStorage.setItem(APP_CONFIG.STORAGE_KEYS.CMS_CACHE, JSON.stringify(config));
    } catch {
      // ignore quota errors
    }
  }

  static async fetchConfig() {
    const res = await ApiService.get('getConfig');
    const merged = { ...APP_CONFIG.DEFAULT_CMS, ...(res.data || {}) };
    this.saveCache(merged);
    this.applyThemeToDOM(merged);
    return merged;
  }

  static async updateConfig(newConfig) {
    const res = await ApiService.post('updateCmsConfig', newConfig);
    const merged = { ...APP_CONFIG.DEFAULT_CMS, ...(res.data || newConfig) };
    this.saveCache(merged);
    this.applyThemeToDOM(merged);
    return merged;
  }

  /**
   * Menerapkan warna tema dan teks branding ke DOM secara real-time (termasuk saat live preview).
   */
  static applyThemeToDOM(config) {
    const cfg = { ...APP_CONFIG.DEFAULT_CMS, ...config };
    const root = document.documentElement;

    if (cfg.primary_color) root.style.setProperty('--cms-primary', cfg.primary_color);
    if (cfg.secondary_color) root.style.setProperty('--cms-secondary', cfg.secondary_color);
    if (cfg.accent_color) root.style.setProperty('--cms-accent', cfg.accent_color);

    // Update seluruh elemen dengan atribut data-cms-text
    document.querySelectorAll('[data-cms-text]').forEach((el) => {
      const key = el.getAttribute('data-cms-text');
      if (cfg[key] !== undefined && cfg[key] !== '') {
        el.textContent = cfg[key];
      }
    });

    // Update seluruh logo dengan atribut data-cms-logo
    const logoSrc = cfg.logo_url || APP_CONFIG.DEFAULT_CMS.logo_url;
    document.querySelectorAll('[data-cms-logo]').forEach((img) => {
      img.src = logoSrc;
      img.onerror = () => {
        img.src = APP_CONFIG.DEFAULT_CMS.logo_url;
      };
    });

    // Update link template jurnal
    document.querySelectorAll('[data-cms-template-link]').forEach((a) => {
      a.href = cfg.template_doc_url || '#';
    });

    // Update email link
    document.querySelectorAll('[data-cms-email-link]').forEach((a) => {
      a.href = `mailto:${cfg.contact_email || ''}`;
      a.textContent = cfg.contact_email || '';
    });

    // Update judul tab browser jika tidak sedang menampilkan detail artikel
    if (!document.body.dataset.articleTitleActive && cfg.site_name) {
      const pageSuffix = document.body.dataset.pageTitle ? ` | ${document.body.dataset.pageTitle}` : '';
      document.title = `${cfg.site_name}${pageSuffix}`;
    }
  }
}
