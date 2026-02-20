import { emptyRedactionStats, RedactionStats } from './redactionStats';

function countMatches(text: string, pattern: RegExp): number {
  const matches = text.match(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`));
  return matches?.length ?? 0;
}

export function redactSensitiveText(input: string): string {
  return redactSensitiveTextWithStats(input).text;
}

export function redactSensitiveTextWithStats(input: string): { text: string; stats: RedactionStats } {
  let text = input;
  const stats = emptyRedactionStats();

  const patterns: Array<{ key: string; regex: RegExp }> = [
    { key: 'apiKey', regex: /api[_-]?key\s*[:=]\s*[^\s'"`]+/gi },
    { key: 'authorization', regex: /authorization:\s*[^\n]+/gi },
    { key: 'bearer', regex: /bearer\s+[A-Za-z0-9\-_.]+/gi },
    { key: 'pem', regex: /-----BEGIN (RSA|EC|OPENSSH) PRIVATE KEY-----[\s\S]*?-----END (RSA|EC|OPENSSH) PRIVATE KEY-----/g },
    { key: 'jwt', regex: /eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+/g }
  ];

  for (const p of patterns) {
    const count = countMatches(text, p.regex);
    if (count > 0) {
      text = text.replace(p.regex, '[REDACTED]');
      stats.categories[p.key] = (stats.categories[p.key] ?? 0) + count;
      stats.total += count;
    }
  }

  const keyValueRegex = /(token|secret|password|passwd|key|private_key|client_secret)\s*[:=]\s*(["']?)[^\n"']+\2/gi;
  const kvCount = countMatches(text, keyValueRegex);
  if (kvCount > 0) {
    text = text.replace(keyValueRegex, '$1: [REDACTED]');
    stats.categories.configKeyValue = (stats.categories.configKeyValue ?? 0) + kvCount;
    stats.total += kvCount;
  }

  return { text, stats };
}
