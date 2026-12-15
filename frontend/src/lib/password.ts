/**
 * Password rules shared by sign-up, Reset Password and Change Password.
 * The API enforces the same rules (backend/app/core/passwords.py); these give instant feedback.
 */

export const PASSWORD_MAX = 72;

export const PASSWORD_RULES = [
  { label: "8 or more characters", test: (p: string) => p.length >= 8 },
  { label: "a lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { label: "an uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "a number", test: (p: string) => /\d/.test(p) },
  { label: "a symbol (like ! @ # $)", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
];

export const STRENGTH_LABEL = ["", "Weak", "Medium", "Strong"];

/** level: 0 empty, 1 weak, 2 medium, 3 strong. A password is accepted only when every rule passes. */
export function checkPassword(pw: string) {
  const missing = PASSWORD_RULES.filter((r) => !r.test(pw)).map((r) => r.label);
  const met = PASSWORD_RULES.length - missing.length;
  const level = !pw ? 0 : met <= 2 ? 1 : met <= 4 ? 2 : 3;
  const tooLong = pw.length > PASSWORD_MAX;
  return { missing, level, ok: missing.length === 0 && !tooLong, tooLong };
}

export function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/** The message to show for a password that fails the rules, or null. */
export function passwordProblem(pw: string): string | null {
  const c = checkPassword(pw);
  if (c.tooLong) return `Password must be ${PASSWORD_MAX} characters or fewer.`;
  return c.ok ? null : `Password needs ${listJoin(c.missing)}.`;
}
