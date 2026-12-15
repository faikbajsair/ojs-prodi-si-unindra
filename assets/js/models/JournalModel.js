import { APP_CONFIG } from '../config.js';
import { SecurityCrypto } from '../utils/SecurityCrypto.js';
import { ApiService } from './ApiService.js';

/**
 * Model Data Jurnal dengan validasi file ketat & pre-hashing password sebelum transmisi
 */
export class JournalModel {
  static async getPublicData() {
    const res = await ApiService.get('getPublicData');
    return res.data;
  }

  static async getDashboardData() {
    const res = await ApiService.post('getDashboardData');
    return res.data;
  }

  // --- Activity Monitoring & Live Presence ---
  static async sendHeartbeat(activity) {
    const res = await ApiService.post('heartbeat', { activity });
    return res.data;
  }

  static async logActivity(action, details) {
    try {
      return await ApiService.post('logClientActivity', { action, details });
    } catch {
      return null;
    }
  }

  static async getActivityLogs() {
    const res = await ApiService.post('getActivityLogs');
    return res.data;
  }

  static async notifyLogout() {
    try {
      await ApiService.post('logout');
    } catch {
      // Abaikan error jaringan saat logout
    }
  }

  // --- Submissions ---
  static async createSubmission(payload) {
    return ApiService.post('createSubmission', {
      ...payload,
      file_manuscript_url: SecurityCrypto.sanitizeUrl(payload.file_manuscript_url || '')
    });
  }

  static async submitRevision(payload) {
    return ApiService.post('submitRevision', {
      ...payload,
      file_manuscript_url: SecurityCrypto.sanitizeUrl(payload.file_manuscript_url || '')
    });
  }

  static async updateSubmission(payload) {
    return ApiService.post('updateSubmission', {
      ...payload,
      editor_file_url: payload.editor_file_url !== undefined
        ? SecurityCrypto.sanitizeUrl(payload.editor_file_url)
        : undefined,
      file_published_pdf_url: payload.file_published_pdf_url !== undefined
        ? SecurityCrypto.sanitizeUrl(payload.file_published_pdf_url)
        : undefined
    });
  }

  static async postDiscussion(payload) {
    return ApiService.post('postDiscussion', {
      submission_id: payload.submission_id,
      channel: payload.channel === 'reviewer' ? 'reviewer' : 'editor',
      review_id: payload.review_id || '',
      message: payload.message || '',
      attachment_url: SecurityCrypto.sanitizeUrl(payload.attachment_url || '')
    });
  }

  static async deleteSubmission(id) {
    return ApiService.post('deleteSubmission', { id });
  }

  // --- Payments (Author APC & Editorial Verification) ---
  static async uploadPaymentProof(id, file) {
    SecurityCrypto.validateUploadFile(file, 'cms_assets', APP_CONFIG.MAX_UPLOAD_SIZE_MB);
    const dataUrl = await this._fileToBase64(file);
    const base64Data = String(dataUrl || '').split(',')[1] || '';
    return ApiService.post('uploadPaymentProof', {
      id,
      file_name: file.name,
      mime_type: file.type || 'application/octet-stream',
      base64_data: base64Data
    });
  }

  static async updateSubmissionPayment(id, paymentStatus) {
    return ApiService.post('updateSubmissionPayment', {
      id,
      payment_status: paymentStatus
    });
  }

  static async updateParticipantPayment(id, paymentStatus) {
    return ApiService.post('updateParticipantPayment', {
      id,
      payment_status: paymentStatus
    });
  }

  // --- Reviews & Editor Assignment ---
  static async assignEditor(submissionId, editorId) {
    return ApiService.post('assignEditor', {
      submission_id: submissionId,
      editor_id: editorId
    });
  }

  static async removeEditor(submissionId, editorId) {
    return ApiService.post('removeEditor', {
      submission_id: submissionId,
      editor_id: editorId
    });
  }

  static async assignReviewer(submissionId, reviewerId) {
    return ApiService.post('assignReviewer', {
      submission_id: submissionId,
      reviewer_id: reviewerId
    });
  }

  static async removeReviewer(reviewId) {
    return ApiService.post('removeReviewer', {
      review_id: reviewId
    });
  }

  static async submitReview(payload) {
    return ApiService.post('submitReview', {
      ...payload,
      review_file_url: SecurityCrypto.sanitizeUrl(payload.review_file_url || '')
    });
  }

  // --- Issues ---
  static async createIssue(payload) {
    return ApiService.post('createIssue', payload);
  }

  static async updateIssue(payload) {
    return ApiService.post('updateIssue', payload);
  }

  // --- Users (Pre-hash password sebelum dikirim ke GAS) ---
  static async createUser(payload) {
    const rawPwd = String(payload.password || '');
    if (rawPwd.length < 8) {
      throw new Error('Password pengguna baru minimal 8 karakter.');
    }
    const derivedPassword = await SecurityCrypto.deriveTransportPassword(rawPwd);
    return ApiService.post('createUser', {
      ...payload,
      password: derivedPassword,
      auth_format: 'sha256_v2'
    });
  }

  static async updateUser(payload) {
    const next = { ...payload };
    if (next.new_password) {
      if (String(next.new_password).length < 8) {
        throw new Error('Password baru minimal 8 karakter.');
      }
      next.new_password = await SecurityCrypto.deriveTransportPassword(next.new_password);
      next.auth_format = 'sha256_v2';
    } else {
      delete next.new_password;
    }
    return ApiService.post('updateUser', next);
  }

  static async updateProfile(payload) {
    const next = { ...payload };
    if (next.new_password) {
      if (String(next.new_password).length < 8) {
        throw new Error('Password baru minimal 8 karakter.');
      }
      next.new_password = await SecurityCrypto.deriveTransportPassword(next.new_password);
      next.auth_format = 'sha256_v2';
    } else {
      delete next.new_password;
    }
    return ApiService.post('updateProfile', next);
  }

  // --- Upload File ke Google Drive via GAS Base64 (dengan validasi ketat) ---
  static async uploadFile(file, folderType = 'manuscripts') {
    SecurityCrypto.validateUploadFile(file, folderType, APP_CONFIG.MAX_UPLOAD_SIZE_MB);

    const base64Data = await this._fileToBase64(file);
    const res = await ApiService.post('uploadFile', {
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      folderType,
      base64Data
    });
    return res.data;
  }

  static _fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Gagal membaca file dari perangkat Anda.'));
      reader.readAsDataURL(file);
    });
  }
}
