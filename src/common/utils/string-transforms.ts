export function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export function normalizeEmail(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export function trimTransform({ value }: { value: unknown }): unknown {
  return trimString(value);
}

export function normalizeEmailTransform({
  value,
}: {
  value: unknown;
}): unknown {
  return normalizeEmail(value);
}

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
