export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const isEmail = (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export function str(body, key, { required = true, max = 2000, min = 1 } = {}) {
  const v = body?.[key];
  if (v === undefined || v === null || String(v).trim() === '') {
    if (required) throw new HttpError(400, `${key} is required.`);
    return null;
  }
  const s = String(v).trim();
  if (s.length < min) throw new HttpError(400, `${key} is too short.`);
  if (s.length > max) throw new HttpError(400, `${key} is too long (max ${max}).`);
  return s;
}

export function int(body, key, { required = true, min = -Infinity, max = Infinity } = {}) {
  const v = body?.[key];
  if (v === undefined || v === null || v === '') {
    if (required) throw new HttpError(400, `${key} is required.`);
    return null;
  }
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${key} is invalid.`);
  return n;
}

export function slugify(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
}
