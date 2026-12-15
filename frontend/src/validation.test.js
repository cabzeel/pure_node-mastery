import { describe, expect, it } from 'vitest';
import { validateCredentials, validatePost, validateWorkout } from './validation.js';

describe('authentication validation', () => {
  it('rejects malformed email and short passwords', () => {
    expect(validateCredentials({ email: 'not-an-email', password: '12345678' })).toMatch(/email/i);
    expect(validateCredentials({ email: 'athlete@example.com', password: 'short' })).toMatch(/8 characters/i);
  });
  it('requires a name when registering', () => {
    expect(validateCredentials({ name: 'A', email: 'athlete@example.com', password: 'longpassword' }, 'signup')).toMatch(/name/i);
    expect(validateCredentials({ name: 'Ari', email: 'athlete@example.com', password: 'longpassword' }, 'signup')).toBe('');
  });
});

describe('post validation', () => {
  it('enforces the backend title and body lengths', () => {
    expect(validatePost({ title: 'Hi', body: 'This is a long enough post body.' })).not.toBe('');
    expect(validatePost({ title: 'Training update', body: 'This is a long enough post body.' })).toBe('');
  });
});

describe('workout validation', () => {
  const valid = { title: 'Upper body', date: '2026-12-13', duration: 45, effort: 7, exercises: [{ name: 'Push-ups' }], notes: '' };
  it('accepts a valid backend workout document', () => expect(validateWorkout(valid)).toBe(''));
  it('rejects a workout without exercises', () => expect(validateWorkout({ ...valid, exercises: [] })).toMatch(/exercise/i));
  it('rejects invalid effort values', () => expect(validateWorkout({ ...valid, effort: 11 })).toMatch(/effort/i));
});
