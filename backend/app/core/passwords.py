"""Password rules shared by sign-up, password reset, and change password.

The frontend checks the same rules (frontend/src/lib/password.ts) so users see problems
before submitting, but the API is the one that enforces them.
"""

import re

PASSWORD_MIN = 8
PASSWORD_MAX = 72  # bcrypt (used by Supabase Auth) only reads the first 72 bytes

_RULES: list[tuple[str, re.Pattern[str]]] = [
    ("a lowercase letter", re.compile(r"[a-z]")),
    ("an uppercase letter", re.compile(r"[A-Z]")),
    ("a number", re.compile(r"\d")),
    ("a symbol (like ! @ # $)", re.compile(r"[^A-Za-z0-9\s]")),
]


def _join(items: list[str]) -> str:
    if len(items) <= 1:
        return "".join(items)
    if len(items) == 2:
        return f"{items[0]} and {items[1]}"
    return f"{', '.join(items[:-1])}, and {items[-1]}"


def password_problem(password: str) -> str | None:
    """Return a plain-English problem with the password, or None when it meets every rule."""
    if len(password) > PASSWORD_MAX:
        return f"Password must be {PASSWORD_MAX} characters or fewer."
    missing: list[str] = []
    if len(password) < PASSWORD_MIN:
        missing.append(f"{PASSWORD_MIN} or more characters")
    missing += [label for label, rule in _RULES if not rule.search(password)]
    if missing:
        return f"Password needs {_join(missing)}."
    return None
