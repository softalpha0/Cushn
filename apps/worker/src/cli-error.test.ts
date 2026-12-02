import { describe, expect, it } from 'vitest';
import { errorText } from './cli-error';

describe('errorText', () => {
  it('prints the wrapped database cause', () => {
    const inner = Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' });
    const outer = new Error('Failed query: select 1', { cause: inner });
    expect(errorText(outer)).toBe(
      'Failed query: select 1\n  caused by: connect ETIMEDOUT (ETIMEDOUT)',
    );
  });
  it('handles plain values', () => expect(errorText('boom')).toBe('boom'));
});
