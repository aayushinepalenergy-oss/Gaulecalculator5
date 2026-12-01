/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Firebase Storage Attachment Uploader
 * Uploads local base64/data:image photos and bill attachments strictly to
 * MY Firebase Storage under `users/{uid}/attachments/{module}/{recordId}/...`
 * before structured metadata is persisted to Cloud Firestore.
 */

import { ref, uploadString, getDownloadURL, listAll, deleteObject, StorageReference } from 'firebase/storage';
import { storage } from './config';

export function isDataUriAttachment(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('data:image/');
}

function sanitizeSegment(segment: string): string {
  return String(segment || 'item').replace(/[^a-zA-Z0-9_.\-:]/g, '_').slice(0, 120);
}

export type FirebaseStorageFolder = 'profile' | 'receipts' | 'documents' | 'backups' | 'attachments';

export function resolveStorageBucketFolder(module: string, fieldName: string): FirebaseStorageFolder {
  const mod = String(module || '').toLowerCase();
  const fld = String(fieldName || '').toLowerCase();
  if (mod === 'profile' || mod === 'privateprofile' || fld.includes('avatar') || fld === 'photourl' || fld === 'photo') {
    return 'profile';
  }
  if (fld.includes('receipt') || fld.includes('bill') || mod === 'transactions') {
    return 'receipts';
  }
  if (mod === 'documents' || fld.includes('pdf') || fld.includes('doc')) {
    return 'documents';
  }
  if (mod === 'backups' || fld.includes('backup')) {
    return 'backups';
  }
  return 'attachments';
}

/**
 * Uploads a single `data:image/...` attachment directly to Firebase Storage under
 * `users/{uid}/{folder}/{module}/{recordId}/{fieldName}` and returns the remote `https://` download URL.
 */
export async function uploadAttachmentDataUri(
  uid: string,
  module: string,
  recordId: string,
  fieldName: string,
  dataUri: string
): Promise<string> {
  if (!uid || uid.startsWith('guest_')) {
    throw new Error('Authentication required to upload attachments to Firebase Storage.');
  }
  if (!isDataUriAttachment(dataUri)) {
    return dataUri;
  }

  // Test hook for headless/node verification suites
  const testUploader = (globalThis as any).__GHAULE_TEST_STORAGE_UPLOADER__;
  if (typeof testUploader === 'function') {
    return await testUploader(uid, module, recordId, fieldName, dataUri);
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Offline: attachment queued locally until internet is available.');
  }

  const folder = resolveStorageBucketFolder(module, fieldName);
  const safeMod = sanitizeSegment(module);
  const safeId = sanitizeSegment(recordId);
  const safeField = sanitizeSegment(fieldName);
  const storagePath = `users/${uid}/${folder}/${safeMod}/${safeId}/${safeField}`;
  const fileRef = ref(storage, storagePath);

  await uploadString(fileRef, dataUri, 'data_url');
  return await getDownloadURL(fileRef);
}

/**
 * Uploads binary/text/PDF/backup files directly under `users/{uid}/{folder}/{recordId}/{fileName}`
 * enforcing UID-based ownership and Firebase Storage Security Rules.
 */
export async function uploadBinaryOrDocumentFile(
  uid: string,
  folder: FirebaseStorageFolder,
  recordId: string,
  fileName: string,
  content: string,
  contentType = 'application/pdf',
  format: 'raw' | 'data_url' | 'base64' = 'raw'
): Promise<{ storagePath: string; downloadUrl: string }> {
  if (!uid || uid.startsWith('guest_')) {
    throw new Error('Authentication required to upload files to Firebase Storage.');
  }
  const safeId = sanitizeSegment(recordId);
  const safeName = sanitizeSegment(fileName);
  const storagePath = `users/${uid}/${folder}/${safeId}/${safeName}`;

  const testUploader = (globalThis as any).__GHAULE_TEST_STORAGE_UPLOADER__;
  if (typeof testUploader === 'function') {
    const downloadUrl = await testUploader(uid, folder, recordId, fileName, content);
    return { storagePath, downloadUrl };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Offline: file saved locally until internet returns.');
  }

  const fileRef = ref(storage, storagePath);
  await uploadString(fileRef, content, format, { contentType });
  const downloadUrl = await getDownloadURL(fileRef);
  return { storagePath, downloadUrl };
}

/**
 * Walks known attachment fields on a record payload and replaces any `data:image/...` strings
 * with Firebase Storage `https://` URLs under `users/{uid}/...`.
 * Preserves a cloned object without mutating the caller's in-memory UI state.
 */
export async function resolveRecordAttachmentsForCloud(
  uid: string,
  module: string,
  recordId: string,
  payload: any
): Promise<any> {
  if (!payload || typeof payload !== 'object') return payload;
  if (!uid || uid.startsWith('guest_')) return payload;

  const cloned: any = Array.isArray(payload) ? [...payload] : { ...payload };

  const imageFields = [
    'photoUrl',
    'photoURL',
    'photo',
    'logoDataUrl',
    'logoUrl',
    'avatar',
    'billPhoto',
    'attachment',
    'attachmentUrl',
    'image',
    'imageUrl',
    'receiptImage',
    'qrCodeDataUrl',
  ];

  for (const field of imageFields) {
    const val = cloned[field];
    if (isDataUriAttachment(val)) {
      cloned[field] = await uploadAttachmentDataUri(uid, module, recordId, field, val);
    }
  }

  if (Array.isArray(cloned.payments)) {
    const nextPayments = [...cloned.payments];
    for (let i = 0; i < nextPayments.length; i += 1) {
      const p = nextPayments[i];
      if (p && typeof p === 'object' && isDataUriAttachment(p.billPhoto)) {
        const uploadedUrl = await uploadAttachmentDataUri(
          uid,
          module,
          recordId,
          `payment_${i}_billPhoto`,
          p.billPhoto
        );
        nextPayments[i] = { ...p, billPhoto: uploadedUrl };
      }
    }
    cloned.payments = nextPayments;
  }

  if (Array.isArray(cloned.attachments)) {
    const nextAttachments = [...cloned.attachments];
    for (let i = 0; i < nextAttachments.length; i += 1) {
      const att = nextAttachments[i];
      if (isDataUriAttachment(att)) {
        nextAttachments[i] = await uploadAttachmentDataUri(
          uid,
          module,
          recordId,
          `attachment_${i}`,
          att
        );
      } else if (att && typeof att === 'object' && isDataUriAttachment(att.dataUri || att.url)) {
        const src = att.dataUri || att.url;
        const uploadedUrl = await uploadAttachmentDataUri(
          uid,
          module,
          recordId,
          `attachment_${i}`,
          src
        );
        nextAttachments[i] = { ...att, url: uploadedUrl, dataUri: undefined };
      }
    }
    cloned.attachments = nextAttachments;
  }

  return cloned;
}

async function deleteStoragePrefixRecursive(prefixRef: StorageReference): Promise<number> {
  const listed = await listAll(prefixRef);
  let deletedCount = 0;

  for (const itemRef of listed.items) {
    try {
      await deleteObject(itemRef);
      deletedCount += 1;
    } catch {
      // Ignore already-deleted objects
    }
  }

  for (const subPrefix of listed.prefixes) {
    deletedCount += await deleteStoragePrefixRecursive(subPrefix);
  }

  return deletedCount;
}

/**
 * Permanently deletes all Firebase Storage files owned by `uid` under `users/{uid}/`.
 * Never touches any other user's Storage prefix.
 */
export async function deleteAllUserStorageFiles(uid: string): Promise<number> {
  if (!uid || uid.startsWith('guest_')) return 0;

  const testDeleter = (globalThis as any).__GHAULE_TEST_STORAGE_DELETER__;
  if (typeof testDeleter === 'function') {
    return Number((await testDeleter(uid)) || 0);
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 0;
  }

  try {
    const userRootRef = ref(storage, `users/${uid}`);
    return await deleteStoragePrefixRecursive(userRootRef);
  } catch {
    return 0;
  }
}
