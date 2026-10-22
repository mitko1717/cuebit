import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { UserError } from '../common/user-error';

const PRIVATE_V4 = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
];

function isPrivateAddress(address: string): boolean {
  if (isIP(address) === 6) {
    const lower = address.toLowerCase();
    const mapped = lower.startsWith('::ffff:') ? lower.slice(7) : null;

    if (mapped) {
      return isPrivateAddress(mapped);
    }

    return lower === '::1' || lower === '::' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
  }

  return PRIVATE_V4.some((pattern) => pattern.test(address));
}

/** Blocks checks of non-admin users from reaching localhost / private networks (SSRF). */
export async function assertPublicUrl(raw: string): Promise<void> {
  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    throw new UserError(`Некоректний URL «${raw}»`);
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new UserError('Дозволені лише http(s) адреси');
  }

  const host = url.hostname.replace(/^\[|\]$/g, '');
  const isInternalName = host === 'localhost' || host.endsWith('.internal') || host.endsWith('.local');

  if (isInternalName) {
    throw new UserError('Внутрішні адреси перевіряти не можна');
  }

  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });

  if (addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new UserError('Внутрішні адреси перевіряти не можна');
  }
}
