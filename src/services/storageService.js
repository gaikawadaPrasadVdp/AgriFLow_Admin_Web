import { apiClient } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

// Helper to convert base64 data to a binary Blob client-side
function base64ToBlob(base64String) {
  const parts = base64String.split(';base64,');
  const contentType = parts[0].split(':')[1];
  const raw = window.atob(parts[1]);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);

  for (let i = 0; i < rawLength; ++i) {
    uInt8Array[i] = raw.charCodeAt(i);
  }

  return new Blob([uInt8Array], { type: contentType });
}

export const storageService = {
  async uploadBase64(base64Data, type = 'documents') {
    const blob = base64ToBlob(base64Data);
    const mimeType = blob.type;

    const extMap = {
      'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png',
      'image/gif': 'gif', 'image/webp': 'webp', 'application/pdf': 'pdf',
      'application/msword': 'doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    };

    const ext = extMap[mimeType] || 'bin';
    const filename = `${Date.now()}_${Math.random().toString(36).substring(2, 10)}.${ext}`;

    const bucketMap = {
      seed: 'seeds',
      seeds: 'seeds',
      visit: 'visits',
      visits: 'visits',
      crop_scan: 'crop_scans',
      crop_scans: 'crop_scans',
      avatar: 'avatars',
      avatars: 'avatars',
      documents: 'documents',
    };
    const formData = new FormData();
    formData.append('file', blob, filename);
    formData.append('bucket', bucketMap[type] || 'documents');

    const res = await apiClient.upload(API_ENDPOINTS.UPLOADS.DIRECT, formData);
    return {
      url: res?.public_url || res?.url || res?.file_url || '',
      object_path: res?.object_path || res?.filename || '',
      filename: res?.object_path || res?.filename || filename
    };
  },

  async uploadFile(bucketName, filePath, file) {
    const formData = new FormData();
    formData.append('file', file, file.name || 'upload');
    formData.append('bucket', bucketName || 'documents');

    const res = await apiClient.upload(API_ENDPOINTS.UPLOADS.DIRECT, formData);
    return {
      url: res?.public_url || res?.url || res?.file_url || '',
      filename: res?.object_path || res?.filename || file.name
    };
  },

  getPublicUrl(bucketName, filePath) {
    if (filePath && filePath.startsWith('http')) return filePath;
    return filePath;
  }
};

export default storageService;
