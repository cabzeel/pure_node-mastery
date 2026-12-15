const emailPattern = /^\S+@\S+\.\S+$/;

export function validateCredentials({ name, email, password }, mode = 'login') {
  if (mode === 'signup' && (!name || name.trim().length < 2)) return 'Enter your name.';
  if (!emailPattern.test(String(email || '').trim())) return 'Enter a valid email address.';
  if (String(password || '').length < 8) return 'Password must contain at least 8 characters.';
  return '';
}

export function validatePost({ title, body }) {
  if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 100) return 'Title must contain 3–100 characters.';
  if (typeof body !== 'string' || body.trim().length < 10 || body.trim().length > 2000) return 'Post body must contain 10–2,000 characters.';
  return '';
}

export function validateWorkout({ title, date, duration, effort, exercises, notes }) {
  if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 30) return 'Workout title must contain 3–30 characters.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return 'Choose a valid workout date.';
  if (!Number.isFinite(Number(duration)) || Number(duration) < 0) return 'Duration must be zero or greater.';
  if (!Number.isFinite(Number(effort)) || Number(effort) < 0 || Number(effort) > 10) return 'Effort must be between 0 and 10.';
  if (!Array.isArray(exercises) || !exercises.some(item => typeof item?.name === 'string' && item.name.trim())) return 'Add at least one exercise.';
  if (typeof notes !== 'string') return 'Notes must be text.';
  return '';
}
