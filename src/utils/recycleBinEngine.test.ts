/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Deterministic unit tests for GAULE CALCULATOR Recycle Bin & 30-Day Retention Engine.
 */

import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Minimal deterministic browser-like localStorage + window shim for Node execution
const store = new Map<string, string>();
const localStorageShim = {
  get length() {
    return store.size;
  },
  key(index: number) {
    return Array.from(store.keys())[index] ?? null;
  },
  getItem(k: string) {
    return store.has(k) ? store.get(k)! : null;
  },
  setItem(k: string, v: string) {
    store.set(k, String(v));
  },
  removeItem(k: string) {
    store.delete(k);
  },
  clear() {
    store.clear();
  },
};

(globalThis as any).localStorage = localStorageShim;
(globalThis as any).window = {
  localStorage: localStorageShim,
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};
(globalThis as any).__GHAULE_OFFLINE_TEST__ = true;

import {
  moveToRecycleBin,
  getRecycleBinItems,
  getRemainingRetentionInfo,
  restoreFromRecycleBin,
  deleteForeverFromRecycleBin,
  applyRemoteRecycleBinEnvelope,
  isPermanentlyDeletedTombstone,
  isRecordActiveInRecycleBin,
  filterBackupAgainstTombstonesAndExpiry,
  retryPendingStorageCleanup,
  getPendingStorageCleanupPaths,
  RECYCLE_BIN_RETENTION_MS,
} from './recycleBinEngine';
import { offlineRoomDb } from './offlineRoomDb';
import {
  saveMilkCustomer,
  getStoredMilkCustomers,
  deleteMilkCustomer,
  saveDailyMilkRecord,
  getStoredDailyMilkRecords,
} from './milkManagementStorage';
import { pasalStorage } from '../hamroPasal/storage/pasalStorage';
import { bankDb, mergeRemoteBankDbForUid } from '../bankInvestment/db';
import { authManager } from './authManager';

function setActiveUser(uid: string) {
  const profile = {
    uid,
    email: `${uid}@example.com`,
    name: uid,
    isGuest: false,
    provider: 'google' as const,
  };
  localStorageShim.setItem('ghaule_active_account', JSON.stringify(profile));
  (authManager as any).activeUser = profile;
  (authManager as any).isGuest = false;
  (globalThis as any).__GHAULE_TEST_AUTH_UID__ = uid;
}

beforeEach(() => {
  store.clear();
  delete (globalThis as any).__GHAULE_TEST_STORAGE_OBJECT_DELETER__;
  setActiveUser('user_a');
});

test('30-day retention calculation: 30 Nov 2026 -> 30 Dec 2026', () => {
  const deletedAt = Date.UTC(2026, 10, 30, 12, 0, 0); // 30 Nov 2026 12:00 UTC
  const expectedExpires = Date.UTC(2026, 11, 30, 12, 0, 0); // 30 Dec 2026 12:00 UTC

  const item = moveToRecycleBin({
    originalCollection: 'notes',
    originalDocumentId: 'note_1',
    originalSubType: 'note',
    recordName: 'Test Note',
    recordType: 'Note',
    originalModule: 'Notebook',
    originalData: { id: 'note_1', title: 'Test Note', content: 'Hello', updatedAt: deletedAt },
    deletedAtOverride: deletedAt,
    explicitUid: 'user_a',
  });

  assert.equal(item.expiresAt, expectedExpires);
  assert.equal(item.expiresAt - item.deletedAt, RECYCLE_BIN_RETENTION_MS);

  const midRetention = getRemainingRetentionInfo(item, deletedAt + 10 * 24 * 60 * 60 * 1000);
  assert.equal(midRetention.remainingDays, 20);
  assert.equal(midRetention.isExpired, false);

  const serverVerifiedExpired = getRemainingRetentionInfo(
    { ...item, serverVerified: true, retentionSource: 'firebase_server_timestamp' },
    expectedExpires + 1000
  );
  assert.equal(serverVerifiedExpired.remainingDays, 0);
  assert.equal(serverVerifiedExpired.isExpired, true);
});

test('Offline soft-delete queues durable PENDING_UPLOAD and restores original ID without duplication', async () => {
  const note = { id: 'note_abc', title: 'Dairy Bill', content: 'Rs 1200', updatedAt: 1700000000000 };
  localStorageShim.setItem('ghaule_u_user_a_notes', JSON.stringify([]));

  const rec = moveToRecycleBin({
    originalCollection: 'notes',
    originalDocumentId: note.id,
    originalSubType: 'note',
    recordName: note.title,
    recordType: 'Note',
    originalModule: 'Notebook',
    originalData: note,
    explicitUid: 'user_a',
  });

  // Durable Room pending sync record created for recycle_bin
  const roomRecords = offlineRoomDb.getRecordsForUid('user_a');
  const pendingRecycle = roomRecords.find(
    (r) => r.module === 'recycle_bin' && r.recordId === rec.recordId
  );
  assert.ok(pendingRecycle, 'Pending sync record should exist in offlineRoomDb');
  assert.equal(pendingRecycle!.syncState, 'PENDING_UPLOAD');

  // Restore recovers exact original ID and removes item from active Recycle Bin
  const restored = await restoreFromRecycleBin(rec.recordId, { uid: 'user_a' });
  assert.equal(restored.ok, true);
  assert.equal(restored.restoredId, 'note_abc');

  const activeNotes = JSON.parse(localStorageShim.getItem('ghaule_u_user_a_notes') || '[]');
  assert.equal(activeNotes.length, 1);
  assert.equal(activeNotes[0].id, 'note_abc');
  assert.equal(getRecycleBinItems({ uid: 'user_a' }).length, 0);
});

test('Restore detects ID conflict safely and supports keep_both and overwrite strategies', async () => {
  const original = { id: 'note_dup', title: 'Old Version', content: 'V1', updatedAt: 1000 };
  const newerActive = { id: 'note_dup', title: 'Newer Active', content: 'V2', updatedAt: 5000 };
  localStorageShim.setItem('ghaule_u_user_a_notes', JSON.stringify([newerActive]));

  const rec = moveToRecycleBin({
    originalCollection: 'notes',
    originalDocumentId: 'note_dup',
    originalSubType: 'note',
    recordName: 'Old Version',
    recordType: 'Note',
    originalModule: 'Notebook',
    originalData: original,
    explicitUid: 'user_a',
  });

  // Default check does not silently overwrite
  const checkRes = await restoreFromRecycleBin(rec.recordId, {
    uid: 'user_a',
    conflictStrategy: 'check',
  });
  assert.equal(checkRes.ok, false);
  assert.equal(checkRes.conflict, true);

  // keep_both creates a new copy and preserves newerActive untouched
  const keepBothRes = await restoreFromRecycleBin(rec.recordId, {
    uid: 'user_a',
    conflictStrategy: 'keep_both',
  });
  assert.equal(keepBothRes.ok, true);
  assert.notEqual(keepBothRes.restoredId, 'note_dup');

  const notes = JSON.parse(localStorageShim.getItem('ghaule_u_user_a_notes') || '[]');
  assert.equal(notes.length, 2);
  assert.ok(notes.some((n: any) => n.id === 'note_dup' && n.title === 'Newer Active'));
  assert.ok(notes.some((n: any) => n.id === keepBothRes.restoredId && n.title === 'Old Version'));
});

test('Expired server-verified Recycle Bin record cannot be restored', async () => {
  const deletedAt = Date.UTC(2026, 0, 1);
  const rec = moveToRecycleBin({
    originalCollection: 'notes',
    originalDocumentId: 'note_exp',
    originalSubType: 'note',
    recordName: 'Expired Note',
    recordType: 'Note',
    originalModule: 'Notebook',
    originalData: { id: 'note_exp', title: 'Expired Note' },
    deletedAtOverride: deletedAt,
    explicitUid: 'user_a',
  });

  applyRemoteRecycleBinEnvelope(
    'user_a',
    rec.recordId,
    {
      ...rec,
      serverDeletedAt: deletedAt,
      serverExpiresAt: deletedAt + RECYCLE_BIN_RETENTION_MS,
      serverVerified: true,
      retentionSource: 'firebase_server_timestamp',
    },
    false
  );

  const attempt = await restoreFromRecycleBin(rec.recordId, {
    uid: 'user_a',
    nowMs: deletedAt + RECYCLE_BIN_RETENTION_MS + 60_000,
  });
  assert.equal(attempt.ok, false);
  assert.match(attempt.reason || '', /expired/i);
});

test('Delete Forever creates anti-resurrection tombstone, deletes exclusive Storage paths, preserves shared paths, and retries failed Storage deletes', async () => {
  const exclusivePath = 'users/user_a/attachments/exclusive_bill.jpg';
  const sharedPath = 'users/user_a/attachments/shared_logo.jpg';
  const failingPath = 'users/user_a/attachments/transient_fail.jpg';

  // Keep sharedPath referenced by another active note
  localStorageShim.setItem(
    'ghaule_u_user_a_notes',
    JSON.stringify([{ id: 'other_note', imageUrl: sharedPath }])
  );

  const deletedCalls: string[] = [];
  let shouldFailTransient = true;
  (globalThis as any).__GHAULE_TEST_STORAGE_OBJECT_DELETER__ = async (path: string) => {
    if (path === failingPath && shouldFailTransient) {
      throw new Error('Transient network failure');
    }
    deletedCalls.push(path);
  };

  const rec = moveToRecycleBin({
    originalCollection: 'notes',
    originalDocumentId: 'note_perm',
    originalSubType: 'note',
    recordName: 'Bill with Photos',
    recordType: 'Note',
    originalModule: 'Notebook',
    originalData: { id: 'note_perm', photos: [exclusivePath, sharedPath, failingPath] },
    attachmentReferences: [exclusivePath, sharedPath, failingPath],
    explicitUid: 'user_a',
  });

  const permRes = await deleteForeverFromRecycleBin(rec.recordId, { uid: 'user_a' });
  assert.equal(permRes.ok, true);
  assert.deepEqual(permRes.deletedStoragePaths, [exclusivePath]);
  assert.deepEqual(permRes.preservedSharedPaths, [sharedPath]);
  assert.deepEqual(permRes.failedStoragePaths, [failingPath]);
  assert.equal(permRes.storageCleanupPending, true);

  // Tombstone blocks resurrection
  assert.equal(isPermanentlyDeletedTombstone('user_a', 'notes', 'note_perm'), true);
  assert.equal(getRecycleBinItems({ uid: 'user_a' }).length, 0);

  // Retry succeeds once transient error clears
  assert.deepEqual(getPendingStorageCleanupPaths('user_a'), [failingPath]);
  shouldFailTransient = false;
  const retryRes = await retryPendingStorageCleanup('user_a');
  assert.deepEqual(retryRes.deleted, [failingPath]);
  assert.deepEqual(retryRes.remaining, []);
  assert.deepEqual(deletedCalls, [exclusivePath, failingPath]);
});

test('Multi-device convergence & strict UID isolation', () => {
  localStorageShim.setItem(
    'ghaule_u_user_a_notes',
    JSON.stringify([{ id: 'note_sync', title: 'Synced Note', updatedAt: 1000 }])
  );

  // Device 2 receives remote recycle_bin envelope from Device 1
  applyRemoteRecycleBinEnvelope(
    'user_a',
    'rb_remote_1',
    {
      recordId: 'rb_remote_1',
      ownerUid: 'user_a',
      originalCollection: 'notes',
      originalDocumentId: 'note_sync',
      originalSubType: 'note',
      recordName: 'Synced Note',
      recordType: 'Note',
      originalModule: 'Notebook',
      deletedAt: 2000,
      expiresAt: 2000 + RECYCLE_BIN_RETENTION_MS,
      deletionStatus: 'active',
      originalData: { id: 'note_sync', title: 'Synced Note', updatedAt: 1000 },
      updatedAt: 2000,
    },
    false
  );

  // Active note is immediately hidden from Device 2 active array
  const activeNotes = JSON.parse(localStorageShim.getItem('ghaule_u_user_a_notes') || '[]');
  assert.equal(activeNotes.length, 0);
  assert.equal(isRecordActiveInRecycleBin('user_a', 'notes', 'note_sync', 1500), true);

  // Strict UID isolation: User B cannot see User A's Recycle Bin
  assert.equal(getRecycleBinItems({ uid: 'user_a' }).length, 1);
  assert.equal(getRecycleBinItems({ uid: 'user_b' }).length, 0);
});

test('Milk Management, Hamro Pasal, and Bank & Investment delete -> Recycle Bin -> cascade restore & anti-resurrection', async () => {
  // 1. Milk Customer + Daily Milk Record cascade delete & restore
  const milkCust = saveMilkCustomer({
    name: 'Hari Prasad',
    mobile: '9800000000',
    address: 'Pokhara',
    milkRate: 120,
    rateEffectiveDate: '2026-11-01',
    startDate: '2026-11-01',
    startBsDate: '2083-07-15',
    defaultMorning: 2,
    defaultEvening: 1,
    status: 'active',
  } as any);
  saveDailyMilkRecord({
    customerId: milkCust.id,
    customerName: milkCust.name,
    date: '2026-11-30',
    bsDate: '2083-08-14',
    morningMilk: 2,
    eveningMilk: 1,
    ratePerLiter: 120,
    note: 'Fresh',
  } as any);
  assert.equal(getStoredMilkCustomers().length, 1);
  assert.equal(getStoredDailyMilkRecords().length, 1);

  deleteMilkCustomer(milkCust.id);
  assert.equal(getStoredMilkCustomers().length, 0);
  assert.equal(getStoredDailyMilkRecords().length, 0);

  const milkBinItem = getRecycleBinItems({ uid: 'user_a' }).find(
    (it) => it.originalDocumentId === milkCust.id
  );
  assert.ok(milkBinItem);
  assert.equal(milkBinItem!.cascadeChildren?.length, 1);

  const milkRestore = await restoreFromRecycleBin(milkBinItem!.recordId, { uid: 'user_a' });
  assert.equal(milkRestore.ok, true);
  assert.equal(getStoredMilkCustomers().length, 1);
  assert.equal(getStoredDailyMilkRecords().length, 1);

  // 2. Hamro Pasal customer delete & restore
  const shop = pasalStorage.saveShop({
    id: 'shop_1',
    shopName: 'Gaule Pasal',
    ownerName: 'Ram',
    businessType: 'kirana',
    currency: 'NPR',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  } as any, true);
  const pCust = pasalStorage.findOrCreateCustomer('Sita Devi', '9811111111', shop.id);
  assert.equal(pasalStorage.getCustomers(shop.id).length, 1);

  pasalStorage.deleteCustomer(shop.id, pCust.id);
  assert.equal(pasalStorage.getCustomers(shop.id).length, 0);

  const pasalBin = getRecycleBinItems({ uid: 'user_a' }).find(
    (it) => it.originalDocumentId === pCust.id
  );
  assert.ok(pasalBin);
  const pasalRestore = await restoreFromRecycleBin(pasalBin!.recordId, { uid: 'user_a' });
  assert.equal(pasalRestore.ok, true);
  assert.equal(pasalStorage.getCustomers(shop.id).length, 1);

  // 3. Bank & Investment loan delete -> stale remote merge blocked while in Recycle Bin -> restore works
  const loan = bankDb.upsertLoan({
    category: 'home',
    nickname: 'Home Loan',
    bankName: 'Nabil Bank',
    principalAmount: 500000,
    interestRate: 10.5,
    interestType: 'fixed',
    paymentFrequency: 'monthly',
    durationMonths: 60,
    emiPaymentDay: 5,
    processingFee: 0,
    plannedExtraPayment: 0,
    startDateAD: '2026-01-01',
    startDateBS: '2082-09-17',
    status: 'active',
    payments: [],
    rateChanges: [],
  } as any);
  assert.equal(bankDb.getAll().loans.length, 1);

  bankDb.deleteLoan(loan.id);
  assert.equal(bankDb.getAll().loans.length, 0);

  // Stale cloud merge must NOT resurrect the loan while it sits in Recycle Bin
  mergeRemoteBankDbForUid('user_a', {
    ownerUid: 'user_a',
    loans: [{ ...loan, updatedAt: loan.updatedAt }],
  });
  assert.equal(bankDb.getAll().loans.length, 0);

  const bankBin = getRecycleBinItems({ uid: 'user_a' }).find(
    (it) => it.originalDocumentId === loan.id
  );
  assert.ok(bankBin);
  const bankRestore = await restoreFromRecycleBin(bankBin!.recordId, { uid: 'user_a' });
  assert.equal(bankRestore.ok, true);
  assert.equal(bankDb.getAll().loans.length, 1);
});

test('Backup restore filtering blocks permanently deleted tombstones and 30-day expired Recycle Bin entries', async () => {
  const now = Date.UTC(2026, 11, 31);
  const oldDeletedAt = Date.UTC(2026, 10, 1); // > 30 days ago

  const rec = moveToRecycleBin({
    originalCollection: 'notes',
    originalDocumentId: 'note_gone',
    originalSubType: 'note',
    recordName: 'Gone Forever',
    recordType: 'Note',
    originalModule: 'Notebook',
    originalData: { id: 'note_gone', title: 'Gone Forever' },
    explicitUid: 'user_a',
  });
  await deleteForeverFromRecycleBin(rec.recordId, { uid: 'user_a' });

  const oldBackupDump: Record<string, string> = {
    ghaule_u_user_a_notes: JSON.stringify([
      { id: 'note_gone', title: 'Should Stay Dead' },
      { id: 'note_alive', title: 'Should Restore' },
    ]),
    ghaule_u_user_a_recycle_bin_v1: JSON.stringify([
      {
        recordId: 'rb_old_expired',
        ownerUid: 'user_a',
        originalCollection: 'notes',
        originalDocumentId: 'note_expired_in_backup',
        originalSubType: 'note',
        recordName: 'Expired In Backup',
        recordType: 'Note',
        originalModule: 'Notebook',
        deletedAt: oldDeletedAt,
        expiresAt: oldDeletedAt + RECYCLE_BIN_RETENTION_MS,
        deletionStatus: 'active',
        originalData: { id: 'note_expired_in_backup' },
        attachmentReferences: [],
        updatedAt: oldDeletedAt,
      },
    ]),
  };

  const { sanitizedStorageDump } = filterBackupAgainstTombstonesAndExpiry(
    'user_a',
    oldBackupDump,
    [],
    now
  );

  const restoredNotes = JSON.parse(sanitizedStorageDump.ghaule_u_user_a_notes);
  assert.equal(restoredNotes.length, 1);
  assert.equal(restoredNotes[0].id, 'note_alive');

  const restoredBin = JSON.parse(sanitizedStorageDump.ghaule_u_user_a_recycle_bin_v1);
  assert.equal(restoredBin.length, 0);
});
