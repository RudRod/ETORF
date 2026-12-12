// =====================================================================
// ETORF — Génération et vérification des références
// Section 6 : Code de contrôle lié à la clé du projet
// =====================================================================

import crypto from 'crypto';

export function computeControlCode(
  sequence: bigint,
  saltBuffer: Buffer,
  length: 6 | 8
): string {
  const digits = length === 6 ? 2 : 3;
  const modulo = length === 6 ? 100n : 1000n;

  const hmac = crypto.createHmac('sha256', saltBuffer);
  hmac.update(sequence.toString());
  const hash = hmac.digest();

  const first8Bytes = hash.subarray(0, 8);
  let numericValue = 0n;
  for (let i = 0; i < 8; i++) {
    numericValue = (numericValue << 8n) | BigInt(first8Bytes[i]);
  }

  const control = numericValue % modulo;
  return control.toString().padStart(digits, '0');
}

export function generateReference(
  sequence: bigint,
  saltBuffer: Buffer,
  length: 6 | 8
): string {
  const seqDigits = length === 6 ? 4 : 5;
  const moduloSeq = length === 6 ? 10000n : 100000n;

  const seqPart = (sequence % moduloSeq).toString().padStart(seqDigits, '0');
  const ctrlPart = computeControlCode(sequence, saltBuffer, length);

  return `${seqPart}${ctrlPart}`;
}

export function verifyReference(
  reference: string,
  saltBuffer: Buffer,
  length: 6 | 8
): boolean {
  if (reference.length !== length) return false;
  if (!/^\d+$/.test(reference)) return false;

  const seqDigits = length === 6 ? 4 : 5;
  const seqPart = reference.substring(0, seqDigits);
  const ctrlPart = reference.substring(seqDigits);

  const sequence = BigInt(seqPart);
  const expectedCtrl = computeControlCode(sequence, saltBuffer, length);

  return ctrlPart === expectedCtrl;
}
