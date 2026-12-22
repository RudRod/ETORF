import 'server-only';

const SUSPICIOUS_UA_PATTERNS = [
  /^$/,
  /^curl\//i,
  /^wget\//i,
  /^python-requests/i,
  /^go-http-client/i,
  /^java\//i,
  /^okhttp/i,
  /^axios\//i,
  /^node-fetch/i,
];

export function isSuspiciousUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return true;
  return SUSPICIOUS_UA_PATTERNS.some((pattern) => pattern.test(ua));
}

export function isBrowserUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return false;
  return /Mozilla|Chrome|Safari|Firefox|Edge|Opera/i.test(ua);
}
