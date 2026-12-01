import { APP_CONFIG } from '../config.js';
import { ApiService } from './ApiService.js';

/**
 * Model Data Jurnal: Public Portal, Submissions, Reviews, Issues, Users, dan Upload File Drive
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

  // --- Submissions ---
  static async createSubmission(payload) {
    return ApiService.post('createSubmission', payload);
  }

  static async submitRevision(payload) {
    return ApiService.post('submitRevision', payload);
  }

  static async updateSubmission(payload) {
    return ApiService.post('updateSubmission', payload);
  }

  static async deleteSubmission(id) {
    return ApiService.post('deleteSubmission', { id });
  }

  // --- Reviews ---
  static async assignReviewer(submissionId, reviewerId) {
    return ApiService.post('assignReviewer', {
      submission_id: submissionId,
      reviewer_id: reviewerId
    });
  }

  static async submitReview(payload) {
    return ApiService.post('submitReview', payload);
  }

  // --- Issues ---
  static async createIssue(payload) {
    return ApiService.post('createIssue', payload);
  }

  static async updateIssue(payload) {
    return ApiService.post('updateIssue', payload);
  }

  // --- Users ---
  static async createUser(payload) {
    return ApiService.post('createUser', payload);
  }

  static async updateUser(payload) {
    return ApiService.post('updateUser', payload);
  }

  static async updateProfile(payload) {
    return ApiService.post('updateProfile', payload);
  }

  // --- Upload File ke Google Drive via GAS Base64 ---
  static async uploadFile(file, folderType = 'manuscripts') {
    if (!file) throw new Error('Pilih file terlebih dahulu.');
    const maxBytes = APP_CONFIG.MAX_UPLOAD_SIZE_MB * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error(`Ukuran file terlalu besar. Maksimal ${APP_CONFIG.MAX_UPLOAD_SIZE_MB} MB.`);
    }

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
