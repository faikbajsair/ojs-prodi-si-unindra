/**
 * ============================================================================
 * SECURITY & CRYPTOGRAPHY MODULE — SemnasRistekSI
 * ============================================================================
 * Menggunakan Web Crypto API standar (AES-256-GCM & PBKDF2-SHA256) untuk:
 * 1. Enkripsi penyimpanan lokal (localStorage / sessionStorage) dengan AES-256-GCM
 * 2. Hashing password berbasis PBKDF2-SHA256 (100.000 iterasi + salt acak)
 * 3. Pre-hash transport password agar password mentah tidak melintas plaintext
 * 4. Constant-time comparison (mencegah timing attack)
 * 5. Validasi ketat URL (anti Stored XSS / javascript: URI) & file upload
 * 6. Client-side login rate limiting (anti brute-force)
 */

const TEXT_ENCODER = new TextEncoder();
const TEXT_DECODER = new TextDecoder();

const PBKDF2_ITERATIONS = 100000;
const AUTH_DOMAIN_PEPPER = 'SEMNASRISTEKSI::UNINDRA::AUTH::V2';
const STORAGE_KEY_SEED_NAME = '__srk_dkey_v2';
const LOCKOUT_KEY = '__srk_login_guard_v2';

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    arr[i] = bin.charCodeAt(i);
  }
  return arr;
}

export class SecurityCrypto {
  /**
   * Constant-time comparison untuk mencegah timing attack
   */
  static timingSafeEqual(a, b) {
    const strA = String(a || '');
    const strB = String(b || '');
    const maxLen = Math.max(strA.length, strB.length);
    let diff = strA.length ^ strB.length;
    for (let i = 0; i < maxLen; i++) {
      diff |= (strA.charCodeAt(i) || 0) ^ (strB.charCodeAt(i) || 0);
    }
    return diff === 0;
  }

  /**
   * SHA-256 hex digest
   */
  static async sha256Hex(message) {
    const hashBuf = await crypto.subtle.digest('SHA-256', TEXT_ENCODER.encode(String(message)));
    return bytesToHex(new Uint8Array(hashBuf));
  }

  /**
   * Pre-hash password sebelum dikirim ke backend GAS:
   * Password asli pengguna tidak pernah dikirim plaintext di payload HTTP.
   */
  static async deriveTransportPassword(plainPassword) {
    return this.sha256Hex(`${AUTH_DOMAIN_PEPPER}::${String(plainPassword)}`);
  }

  /**
   * Hash password menggunakan PBKDF2-SHA256 (100.000 iterasi + 16-byte random salt)
   * Format output: pbkdf2_sha256$100000$<saltHex>$<hashHex>
   */
  static async hashPasswordPBKDF2(plainOrDerived, saltHex = null, iterations = PBKDF2_ITERATIONS) {
    const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      TEXT_ENCODER.encode(String(plainOrDerived)),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt,
        iterations,
        hash: 'SHA-256'
      },
      keyMaterial,
      256
    );
    return `pbkdf2_sha256$${iterations}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derivedBits))}`;
  }

  /**
   * Verifikasi password terhadap hash PBKDF2-SHA256 dengan constant-time comparison
   */
  static async verifyPasswordPBKDF2(candidate, storedHash) {
    const parts = String(storedHash || '').split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
    const iterations = parseInt(parts[1], 10);
    const saltHex = parts[2];
    if (!iterations || !saltHex) return false;
    const computed = await this.hashPasswordPBKDF2(candidate, saltHex, iterations);
    return this.timingSafeEqual(computed, storedHash);
  }

  // ==========================================================================
  // AES-256-GCM ENCRYPTED STORAGE
  // ==========================================================================

  static _cachedAesKey = null;

  static async _getDeviceAesKey() {
    if (this._cachedAesKey) return this._cachedAesKey;

    let deviceSeed = localStorage.getItem(STORAGE_KEY_SEED_NAME);
    if (!deviceSeed) {
      const rand = crypto.getRandomValues(new Uint8Array(32));
      deviceSeed = bytesToBase64(rand);
      localStorage.setItem(STORAGE_KEY_SEED_NAME, deviceSeed);
    }

    const originContext = `${window.location.origin}::${AUTH_DOMAIN_PEPPER}::${deviceSeed}`;
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      TEXT_ENCODER.encode(originContext),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    const salt = TEXT_ENCODER.encode('SEMNASRISTEKSI_AES_GCM_SALT_V2');
    this._cachedAesKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: 50000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
    return this._cachedAesKey;
  }

  static async encryptObject(data) {
    const key = await this._getDeviceAesKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = TEXT_ENCODER.encode(JSON.stringify(data));
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return `enc.v2.${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(cipherBuf))}`;
  }

  static async decryptObject(cipherText) {
    if (!cipherText || !String(cipherText).startsWith('enc.v2.')) return null;
    try {
      const parts = String(cipherText).split('.');
      if (parts.length !== 4) return null;
      const iv = base64ToBytes(parts[2]);
      const data = base64ToBytes(parts[3]);
      const key = await this._getDeviceAesKey();
      const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
      return JSON.parse(TEXT_DECODER.decode(plainBuf));
    } catch {
      return null;
    }
  }

  static async setSecureItem(key, value, useSession = false) {
    const store = useSession ? sessionStorage : localStorage;
    const encrypted = await this.encryptObject(value);
    store.setItem(key, encrypted);
  }

  static async getSecureItem(key, useSession = false) {
    const store = useSession ? sessionStorage : localStorage;
    const raw = store.getItem(key);
    if (!raw) return null;
    return this.decryptObject(raw);
  }

  static removeSecureItem(key) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }

  // ==========================================================================
  // INPUT, URL & FILE VALIDATION (ANTI-XSS & ANTI-MALICIOUS UPLOAD)
  // ==========================================================================

  /**
   * Memastikan URL aman (hanya https:, http:, path relatif assets/, atau data:image aman)
   */
  static sanitizeUrl(url, allowDataImage = false) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (raw.startsWith('assets/')) return raw;
    if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(raw)) {
      return raw;
    }
    try {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return raw;
      }
    } catch {
      // invalid URL
    }
    return '';
  }

  /**
   * Validasi whitelist ekstensi & MIME type sebelum file dibaca dan diunggah
   */
  static validateUploadFile(file, folderType = 'manuscripts', maxMb = 8) {
    if (!file) throw new Error('Pilih file terlebih dahulu.');
    if (file.size > maxMb * 1024 * 1024) {
      throw new Error(`Ukuran file melebihi batas maksimal ${maxMb} MB.`);
    }

    const name = String(file.name || '').toLowerCase();
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';

    const isCmsImage = folderType === 'cms_assets';
    const allowedExt = isCmsImage
      ? ['.png', '.jpg', '.jpeg', '.webp']
      : ['.pdf', '.doc', '.docx'];

    if (!allowedExt.includes(ext)) {
      throw new Error(
        isCmsImage
          ? 'Format logo hanya mengizinkan PNG, JPG, JPEG, atau WEBP.'
          : 'Format dokumen hanya mengizinkan PDF, DOC, atau DOCX.'
      );
    }

    const allowedMime = isCmsImage
      ? ['image/png', 'image/jpeg', 'image/webp']
      : [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          ''
        ];

    if (file.type && !allowedMime.includes(file.type)) {
      throw new Error('Tipe MIME file tidak sesuai dengan dokumen yang diizinkan.');
    }
    return true;
  }

  // ==========================================================================
  // CLIENT-SIDE BRUTE-FORCE GUARD
  // ==========================================================================

  static async checkLoginLockout() {
    const state = (await this.getSecureItem(LOCKOUT_KEY)) || { attempts: 0, lockedUntil: 0 };
    const now = Date.now();
    if (state.lockedUntil && now < state.lockedUntil) {
      const waitSec = Math.ceil((state.lockedUntil - now) / 1000);
      throw new Error(`Terlalu banyak percobaan login gagal. Coba lagi dalam ${waitSec} detik.`);
    }
  }

  static async recordLoginFailure() {
    const state = (await this.getSecureItem(LOCKOUT_KEY)) || { attempts: 0, lockedUntil: 0 };
    const now = Date.now();
    const attempts = state.lockedUntil && now >= state.lockedUntil ? 1 : (state.attempts || 0) + 1;
    const lockedUntil = attempts >= 5 ? now + 60 * 1000 : 0;
    await this.setSecureItem(LOCKOUT_KEY, { attempts, lockedUntil });
    if (lockedUntil) {
      throw new Error('Akun dikunci sementara selama 60 detik karena 5 kali percobaan gagal.');
    }
  }

  static clearLoginFailures() {
    this.removeSecureItem(LOCKOUT_KEY);
  }
}
