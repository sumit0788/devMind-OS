import { Evidence } from './types.js';

/** Formats that are only ever used by real credentials. Case matters: these prefixes are case-sensitive. */
const KNOWN_KEYS: [RegExp, string][] = [
  [/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/, 'AWS access key'],
  [/-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/, 'private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{60,}/, 'GitHub token'],
  [/\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{32,}/, 'AI provider key'],
  [/\bAIza[A-Za-z0-9_-]{35}\b/, 'Google API key'],
  [/\bGOCSPX-[A-Za-z0-9_-]{28}\b/, 'Google client secret'],
  [/\bsk_live_[A-Za-z0-9]{20,}/, 'Stripe live key'],
];

/** `JWT_SECRET = "..."`, `password: '...'`, `process.env.API_KEY || '...'` */
const NAMED_VALUE =
  /(secret|passw(?:or)?d|api[_-]?key|private[_-]?key|(?:access|auth|bearer)[_-]?token)(?:_?(?:key|value|salt|default))?\d*["']?\s*(?:\|\||\?\?|[:=])\s*(["'`])([^"'`\s]{8,})\2/i;

const NOT_SHIPPED = /\.(?:md|mdx|txt|rst|lock|map|svg|css|html)$|(^|\/)(?:package-lock\.json|docs?|examples?|samples?|fixtures?|mocks?|sample)(?:\/|$)|example|sample|template/i;
const PLACEHOLDER = /your|example|change|placeholder|xxxx|\*{3}|dummy|<|\$\{|%s|todo|insert|replace|^(?:test|secret|password)+$/i;

const mask = (line: string, value: string) => line.replace(value, `${value.slice(0, 3)}${'•'.repeat(8)}`);

/** Credentials written into the code. The value itself never leaves the server. */
export function findSecrets(texts: Map<string, string>, isTest: (file: string) => boolean): (Evidence & { what: string })[] {
  const found: (Evidence & { what: string })[] = [];
  for (const [file, text] of texts) {
    if (NOT_SHIPPED.test(file) || isTest(file)) continue;
    text.split('\n').forEach((line, index) => {
      if (line.length > 2000) return;
      for (const [pattern, what] of KNOWN_KEYS) {
        const value = pattern.exec(line)?.[0];
        if (value && !PLACEHOLDER.test(value)) {
          found.push({ file, line: index + 1, text: mask(line.trim(), value).slice(0, 120), what });
          return;
        }
      }
      const named = NAMED_VALUE.exec(line);
      const value = named?.[3];
      // A word such as 'refresh_token' names something, it does not unlock anything.
      if (value && !PLACEHOLDER.test(value) && (/\d/.test(value) || value.length >= 24) && !/^[a-z]+(?:[-_.:/][a-z]+)*$/i.test(value) && !/^https?:/.test(value)) {
        found.push({ file, line: index + 1, text: mask(line.trim(), value).slice(0, 120), what: named![1].toLowerCase().replace(/[_-]/g, ' ') });
      }
    });
  }
  return found;
}
