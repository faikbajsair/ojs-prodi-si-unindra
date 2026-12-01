import { APP_CONFIG, ADMIN_ROLES, EDITORIAL_ROLES } from '../config.js';
import { SecurityCrypto } from '../utils/SecurityCrypto.js';
import { ApiService } from './ApiService.js';

/**
 * Model Autentikasi & RBAC Terenkripsi (AES-256-GCM Storage + PBKDF2/SHA-256 Transport + Idle Timeout)
 */
export class AuthModel {
  static _memorySession = null;
  static _idleTimer = null;

  /**
   * Hapus sisa key storage lama yang belum terenkripsi (migrasi keamanan otomatis)
   */
  static purgeLegacyUnencryptedStorage() {
    (APP_CONFIG.STORAGE_KEYS.LEGACY_KEYS || []).forEach((k) => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
  }

  /**
   * Memulihkan sesi terenkripsi dari localStorage / sessionStorage ke memori
   */
  static async restoreSession() {
    this.purgeLegacyUnencryptedStorage();
    const key = APP_CONFIG.STORAGE_KEYS.SESSION_ENC;
    let session = await SecurityCrypto.getSecureItem(key, false);
    if (!session) {
      session = await SecurityCrypto.getSecureItem(key, true);
    }

    if (session && session.token && session.user && (!session.expiresAt || Date.now() < session.expiresAt)) {
      this._memorySession = session;
      ApiService.setRuntimeToken(session.token);
      return session.user;
    }

    this.clearSession();
    return null;
  }

  static getCurrentUser() {
    return this._memorySession ? this._memorySession.user : null;
  }

  static getToken() {
    return this._memorySession ? this._memorySession.token : '';
  }

  static isAuthenticated() {
    return Boolean(this._memorySession && this._memorySession.token && this._memorySession.user);
  }

  static async saveSession(token, user, rememberMe = true) {
    this.clearSession();
    const session = {
      token,
      user,
      rememberMe: Boolean(rememberMe),
      createdAt: Date.now(),
      expiresAt: Date.now() + 24 * 60 * 60 * 1000
    };
    this._memorySession = session;
    ApiService.setRuntimeToken(token);
    await SecurityCrypto.setSecureItem(APP_CONFIG.STORAGE_KEYS.SESSION_ENC, session, !rememberMe);
  }

  static async updateStoredUser(user) {
    if (!this._memorySession) return;
    this._memorySession = { ...this._memorySession, user };
    await SecurityCrypto.setSecureItem(
      APP_CONFIG.STORAGE_KEYS.SESSION_ENC,
      this._memorySession,
      !this._memorySession.rememberMe
    );
  }

  static clearSession() {
    this._memorySession = null;
    ApiService.setRuntimeToken('');
    SecurityCrypto.removeSecureItem(APP_CONFIG.STORAGE_KEYS.SESSION_ENC);
    this.stopIdleGuard();
  }

  static async login(username, password, rememberMe = true) {
    await SecurityCrypto.checkLoginLockout();
    const derivedPassword = await SecurityCrypto.deriveTransportPassword(password);
    try {
      const res = await ApiService.post('login', {
        username: String(username || '').trim(),
        password: derivedPassword,
        auth_format: 'sha256_v2'
      });
      SecurityCrypto.clearLoginFailures();
      await this.saveSession(res.token, res.user, rememberMe);
      return res;
    } catch (err) {
      await SecurityCrypto.recordLoginFailure();
      throw err;
    }
  }

  static async register(formData) {
    const rawPwd = String(formData.password || '');
    if (rawPwd.length < 8) {
      throw new Error('Password minimal 8 karakter demi keamanan akun Anda.');
    }
    const derivedPassword = await SecurityCrypto.deriveTransportPassword(rawPwd);
    const res = await ApiService.post('register', {
      ...formData,
      password: derivedPassword,
      auth_format: 'sha256_v2'
    });
    await this.saveSession(res.token, res.user, true);
    return res;
  }

  static async verifySession() {
    if (!this.getToken()) return null;
    try {
      const res = await ApiService.post('verifySession');
      await this.updateStoredUser(res.user);
      return res.user;
    } catch {
      this.clearSession();
      return null;
    }
  }

  /**
   * Auto logout jika tidak ada aktivitas selama 30 menit
   */
  static startIdleGuard(onTimeout) {
    this.stopIdleGuard();
    const reset = () => {
      if (this._idleTimer) clearTimeout(this._idleTimer);
      this._idleTimer = setTimeout(() => {
        this.clearSession();
        if (typeof onTimeout === 'function') onTimeout();
      }, APP_CONFIG.IDLE_TIMEOUT_MS || 30 * 60 * 1000);
    };
    this._idleResetHandler = reset;
    ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, reset, { passive: true });
    });
    reset();
  }

  static stopIdleGuard() {
    if (this._idleTimer) {
      clearTimeout(this._idleTimer);
      this._idleTimer = null;
    }
    if (this._idleResetHandler) {
      ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach((evt) => {
        window.removeEventListener(evt, this._idleResetHandler);
      });
      this._idleResetHandler = null;
    }
  }

  static isAdmin(user = this.getCurrentUser()) {
    return Boolean(user && ADMIN_ROLES.includes(user.role));
  }

  static isEditorial(user = this.getCurrentUser()) {
    return Boolean(user && EDITORIAL_ROLES.includes(user.role));
  }

  static isReviewer(user = this.getCurrentUser()) {
    return Boolean(user && (user.role === 'reviewer' || EDITORIAL_ROLES.includes(user.role)));
  }
}
