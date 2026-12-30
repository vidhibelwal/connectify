export const passwordRules = [
  ['8+ characters', (v) => v.length >= 8],
  ['Uppercase letter', (v) => /[A-Z]/.test(v)],
  ['Lowercase letter', (v) => /[a-z]/.test(v)],
  ['Number', (v) => /\d/.test(v)],
];

export const checkName = (v) => (v.trim().length < 2 || v.trim().length > 50 ? 'Full name must be 2-50 characters.' : '');
export const checkUsername = (v) =>
  /^[a-zA-Z0-9_]{3,20}$/.test(v.trim()) ? '' : 'Use 3-20 letters, numbers or underscores.';
export const checkEmail = (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address.');
export const checkPassword = (v) => (passwordRules.every(([, test]) => test(v)) ? '' : 'Password does not meet all the rules.');

export const compact = (errors) => Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
