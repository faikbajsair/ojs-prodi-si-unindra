import { APP_CONFIG, ADMIN_ROLES, EDITORIAL_ROLES } from '../config.js';
import { ApiService } from './ApiService.js';

/**
 * Model Autentikasi & RBAC (Session Token + Role Checks)
 */
export class AuthModel {
  static getCurrentUser() {
    const raw =
      localStorage.getItem(APP_CONFIG.STORAGE_KEYS.USER) ||
      sessionStorage.getItem(APP_CONFIG.STORAGE_KEYS.USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  static isAuthenticated() {
    return Boolean(ApiService.getToken() && this.getCurrentUser());
  }

  static saveSession(token, user, rememberMe = true) {
    this.clearSession();
    const store = rememberMe ? localStorage : sessionStorage;
    store.setItem(APP_CONFIG.STORAGE_KEYS.TOKEN, token);
    store.setItem(APP_CONFIG.STORAGE_KEYS.USER, JSON.stringify(user));
  }

  static updateStoredUser(user) {
    if (localStorage.getItem(APP_CONFIG.STORAGE_KEYS.TOKEN)) {
      localStorage.setItem(APP_CONFIG.STORAGE_KEYS.USER, JSON.stringify(user));
    } else if (sessionStorage.getItem(APP_CONFIG.STORAGE_KEYS.TOKEN)) {
      sessionStorage.setItem(APP_CONFIG.STORAGE_KEYS.USER, JSON.stringify(user));
    }
  }

  static clearSession() {
    localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.TOKEN);
    localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.USER);
    sessionStorage.removeItem(APP_CONFIG.STORAGE_KEYS.TOKEN);
    sessionStorage.removeItem(APP_CONFIG.STORAGE_KEYS.USER);
  }

  static async login(username, password, rememberMe = true) {
    const res = await ApiService.post('login', { username, password });
    this.saveSession(res.token, res.user, rememberMe);
    return res;
  }

  static async register(formData) {
    const res = await ApiService.post('register', formData);
    this.saveSession(res.token, res.user, true);
    return res;
  }

  static async verifySession() {
    if (!ApiService.getToken()) return null;
    try {
      const res = await ApiService.post('verifySession');
      this.updateStoredUser(res.user);
      return res.user;
    } catch {
      this.clearSession();
      return null;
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
