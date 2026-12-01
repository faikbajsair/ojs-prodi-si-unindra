import { APP_CONFIG } from '../config.js';
import { SecurityCrypto } from '../utils/SecurityCrypto.js';
import { ApiService } from './ApiService.js';

/**
 * Model White-Label CMS (dengan cache terenkripsi AES-256-GCM & sanitasi URL/Warna)
 */
export class CmsModel {
  static _memoryConfig = { ...APP_CONFIG.DEFAULT_CMS };

  static getCachedConfig() {
    return { ...APP_CONFIG.DEFAULT_CMS, ...this._memoryConfig };
  }

  static async loadCachedConfig() {
    const dec = await SecurityCrypto.getSecureItem(APP_CONFIG.STORAGE_KEYS.CMS_CACHE, false);
    if (dec && typeof dec === 'object') {
      this._memoryConfig = { ...APP_CONFIG.DEFAULT_CMS, ...dec };
    }
    return this.getCachedConfig();
  }

  static async saveCache(config) {
    this._memoryConfig = { ...APP_CONFIG.DEFAULT_CMS, ...config };
    await SecurityCrypto.setSecureItem(APP_CONFIG.STORAGE_KEYS.CMS_CACHE, this._memoryConfig, false);
  }

  static async fetchConfig() {
    const res = await ApiService.get('getConfig');
    const merged = { ...APP_CONFIG.DEFAULT_CMS, ...(res.data || {}) };
    await this.saveCache(merged);
    this.applyThemeToDOM(merged);
    return merged;
  }

  static async updateConfig(newConfig) {
    const res = await ApiService.post('updateCmsConfig', newConfig);
    const merged = { ...APP_CONFIG.DEFAULT_CMS, ...(res.data || newConfig) };
    await this.saveCache(merged);
    this.applyThemeToDOM(merged);
    return merged;
  }

  static _safeHexColor(color, fallback) {
    return /^#[0-9A-Fa-f]{6}$/.test(String(color || '').trim()) ? color.trim() : fallback;
  }

  static applyThemeToDOM(config) {
    const cfg = { ...APP_CONFIG.DEFAULT_CMS, ...config };
    const root = document.documentElement;

    root.style.setProperty('--cms-primary', this._safeHexColor(cfg.primary_color, APP_CONFIG.DEFAULT_CMS.primary_color));
    root.style.setProperty('--cms-secondary', this._safeHexColor(cfg.secondary_color, APP_CONFIG.DEFAULT_CMS.secondary_color));
    root.style.setProperty('--cms-accent', this._safeHexColor(cfg.accent_color, APP_CONFIG.DEFAULT_CMS.accent_color));

    document.querySelectorAll('[data-cms-text]').forEach((el) => {
      const key = el.getAttribute('data-cms-text');
      if (cfg[key] !== undefined && cfg[key] !== '') {
        el.textContent = cfg[key];
      }
    });

    // Migrasi otomatis: logo SVG lama -> logo resmi UNINDRA (PNG)
    const rawLogo = String(cfg.logo_url || '').includes('logo-unindra-default.svg')
      ? APP_CONFIG.DEFAULT_CMS.logo_url
      : cfg.logo_url;
    const safeLogo = SecurityCrypto.sanitizeUrl(rawLogo, true) || APP_CONFIG.DEFAULT_CMS.logo_url;
    document.querySelectorAll('[data-cms-logo]').forEach((img) => {
      img.src = safeLogo;
      img.onerror = () => {
        img.src = APP_CONFIG.DEFAULT_CMS.logo_url;
      };
    });

    const safeTemplate = SecurityCrypto.sanitizeUrl(cfg.template_doc_url) || '#';
    document.querySelectorAll('[data-cms-template-link]').forEach((a) => {
      a.href = safeTemplate;
    });

    document.querySelectorAll('[data-cms-email-link]').forEach((a) => {
      a.href = `mailto:${cfg.contact_email || ''}`;
      a.textContent = cfg.contact_email || '';
    });

    if (!document.body.dataset.articleTitleActive && cfg.site_name) {
      const pageSuffix = document.body.dataset.pageTitle ? ` | ${document.body.dataset.pageTitle}` : '';
      document.title = `${cfg.site_name}${pageSuffix}`;
    }
  }
}
