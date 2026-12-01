import { describe, expect, it } from 'vitest';
import { isValidSecretSlug } from '@/lib/secretRoute';

describe('isValidSecretSlug', () => {
  it('accepts an exact matching secret slug', () => {
    expect(isValidSecretSlug('box-9f8e7d6c5b4a', 'box-9f8e7d6c5b4a')).toBe(true);
  });

  it('rejects empty, null, or undefined inputs', () => {
    expect(isValidSecretSlug('', 'abc')).toBe(false);
    expect(isValidSecretSlug('abc', '')).toBe(false);
    expect(isValidSecretSlug(undefined, 'abc')).toBe(false);
    expect(isValidSecretSlug('abc', null)).toBe(false);
  });

  it('rejects slugs with different lengths or differing characters', () => {
    expect(isValidSecretSlug('box-9f8e7d6c5b4b', 'box-9f8e7d6c5b4a')).toBe(false);
    expect(isValidSecretSlug('box-9f8e7d', 'box-9f8e7d6c5b4a')).toBe(false);
    expect(isValidSecretSlug('box-9f8e7d6c5b4a-extra', 'box-9f8e7d6c5b4a')).toBe(false);
  });
});
