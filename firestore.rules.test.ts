// Security test specification covering the Dirty Dozen payloads in security_spec.md.
export const dirtyDozenCases = [
  { id: 1, name: 'Unauthenticated product create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Non-admin price tamper on product update', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified spoofed admin email token delete', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field injection on product payload', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Oversized document ID poisoning (>128 chars)', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Non-admin get on /orders PII document', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Non-admin list query on /orders collection', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Self-assigned privilege escalation on /admins', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Type poisoning on priceRetail (string instead of number)', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized product description (>1200 chars)', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Unauthenticated update on /settings/store', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Tampered order status or negative total', expected: 'PERMISSION_DENIED' },
] as const;
