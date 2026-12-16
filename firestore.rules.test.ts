// Dirty Dozen security rule verification specification for GramaSeva Portal
// Verifies that unauthorized mutations, role escalations, shadow fields, PII leaks, and oversized payloads are denied.
export const DIRTY_DOZEN_TEST_CASES = [
  { id: 1, name: 'Unauthenticated profile write', path: 'users/attacker', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Self-assigned official_pdo role escalation', path: 'users/uid1', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow field isVerified injection', path: 'users/uid1', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Cross-user private PII read', path: 'users/victim/private/info', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Unverified admin email spoof', path: 'complaints/c1', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unauthenticated complaint creation', path: 'complaints/c1', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Forged ownerUid on complaint creation', path: 'complaints/c1', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Complaint created directly as resolved', path: 'complaints/c1', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Citizen attempting PDO status update', path: 'complaints/c1', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized description > 1000 chars', path: 'complaints/c1', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Invalid complaint ID path characters', path: 'complaints/bad$id', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Client forged createdAt timestamp', path: 'complaints/c1', expected: 'PERMISSION_DENIED' },
];
