/**
 * Security Rule Verification Suite (Phase 0 - Dirty Dozen Adversarial Payloads)
 * Intended for execution against the Firebase Firestore Emulator via rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Unauthenticated visitor attempts to create a template',
    path: 'templates/tpl-hack',
    operation: 'create',
    auth: null,
    payload: {
      id: 'tpl-hack',
      code: '999',
      title: 'Hack',
      categoryId: 'new-year',
      imageUrl: 'data:image/svg+xml;utf8,<svg></svg>',
      isPublic: true,
      sortOrder: 1,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Non-admin signed-in user attempts to lower material price',
    path: 'materials/banner',
    operation: 'update',
    auth: { uid: 'buyer-1', email: 'buyer@example.com', email_verified: true },
    payload: { pricePerSqm: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Admin email spoof with email_verified: false attempts to modify settings',
    path: 'settings/public',
    operation: 'update',
    auth: { uid: 'spoof-1', email: 'tedem.yt@gmail.com', email_verified: false },
    payload: { companyName: 'Hijacked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Admin attempts shadow/ghost field injection on template create',
    path: 'templates/tpl-shadow',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'tedem.yt@gmail.com', email_verified: true },
    payload: {
      id: 'tpl-shadow',
      code: '109',
      title: 'Shadow',
      categoryId: 'new-year',
      imageUrl: 'data:image/svg+xml;utf8,<svg></svg>',
      isPublic: true,
      sortOrder: 1,
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Admin attempts to store secret adminPassword inside public settings',
    path: 'settings/public',
    operation: 'update',
    auth: { uid: 'admin-1', email: 'tedem.yt@gmail.com', email_verified: true },
    payload: { adminPassword: 'secret' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Path ID poisoning with invalid characters / excessive length',
    path: 'templates/invalid$id!@#' + 'a'.repeat(140),
    operation: 'create',
    auth: { uid: 'admin-1', email: 'tedem.yt@gmail.com', email_verified: true },
    payload: { code: '109' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Document data.id mismatches path templateId',
    path: 'templates/tpl-1',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'tedem.yt@gmail.com', email_verified: true },
    payload: {
      id: 'tpl-2',
      code: '109',
      title: 'Mismatch',
      categoryId: 'new-year',
      imageUrl: 'data:image/svg+xml;utf8,<svg></svg>',
      isPublic: true,
      sortOrder: 1,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Value poisoning with negative pricePerSqm on material',
    path: 'materials/banner',
    operation: 'update',
    auth: { uid: 'admin-1', email: 'tedem.yt@gmail.com', email_verified: true },
    payload: { pricePerSqm: -500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Resource exhaustion string > 200 chars in template title',
    path: 'templates/tpl-long',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'tedem.yt@gmail.com', email_verified: true },
    payload: {
      id: 'tpl-long',
      code: '109',
      title: 'X'.repeat(250),
      categoryId: 'new-year',
      imageUrl: 'data:image/svg+xml;utf8,<svg></svg>',
      isPublic: true,
      sortOrder: 1,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Client-forged createdAt timestamp instead of serverTimestamp',
    path: 'categories/cat-forged',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'tedem.yt@gmail.com', email_verified: true },
    payload: {
      id: 'cat-forged',
      name: 'Test',
      isPublic: true,
      sortOrder: 1,
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Tampering with immutable createdAt during template update',
    path: 'templates/tpl-101',
    operation: 'update',
    auth: { uid: 'admin-1', email: 'tedem.yt@gmail.com', email_verified: true },
    payload: {
      createdAt: '2025-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Unauthenticated visitor attempts to list /settings or read /admins',
    path: 'admins/admin-1',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
];
