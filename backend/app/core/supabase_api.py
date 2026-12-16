"""Small Supabase REST and Auth client. The service key stays on the server."""

from typing import Any
import httpx


class SupabaseError(Exception):
    """Supabase returned an error response."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class SupabaseApi:
    """Call Auth and PostgREST with the keys from the backend environment."""

    def __init__(self, url: str, anon_key: str | None, service_key: str) -> None:
        base = url.rstrip("/")
        if base.endswith("/rest/v1"):
            base = base[: -len("/rest/v1")]
        self.base = base
        self.anon_key = anon_key or service_key
        self.service_key = service_key
        self._http = httpx.Client(timeout=20.0)

    def rest(self, method: str, table: str, *, params: dict[str, str] | None = None, body: Any = None) -> Any:
        """Run a PostgREST request with the service key and return the JSON body."""
        headers = {
            "apikey": self.service_key,
            "Authorization": f"Bearer {self.service_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }
        response = self._http.request(
            method,
            f"{self.base}/rest/v1/{table}",
            params=params,
            json=body,
            headers=headers,
        )
        return self._json(response)

    def sign_in(self, email: str, password: str) -> dict[str, Any]:
        """Exchange an email and password for a Supabase session."""
        response = self._http.post(
            f"{self.base}/auth/v1/token",
            params={"grant_type": "password"},
            json={"email": email, "password": password},
            headers={"apikey": self.anon_key, "Content-Type": "application/json"},
        )
        body = self._json(response)
        if not isinstance(body, dict) or not body.get("access_token"):
            raise SupabaseError(response.status_code, "Sign-in did not return a token.")
        return body

    def create_user(self, email: str, password: str, username: str) -> dict[str, Any]:
        """Create a confirmed auth user. The profile trigger fills public.profiles."""
        response = self._http.post(
            f"{self.base}/auth/v1/admin/users",
            json={
                "email": email,
                "password": password,
                "email_confirm": True,
                "user_metadata": {"username": username},
            },
            headers={
                "apikey": self.service_key,
                "Authorization": f"Bearer {self.service_key}",
                "Content-Type": "application/json",
            },
        )
        body = self._json(response)
        if not isinstance(body, dict) or not body.get("id"):
            raise SupabaseError(response.status_code, "User creation did not return an id.")
        return body

    def user_from_token(self, access_token: str) -> dict[str, Any] | None:
        """Return the auth user for a bearer token, or None when the token is invalid."""
        response = self._http.get(
            f"{self.base}/auth/v1/user",
            headers={"apikey": self.anon_key, "Authorization": f"Bearer {access_token}"},
        )
        if response.status_code in (401, 403):
            return None
        body = self._json(response)
        if not isinstance(body, dict) or not body.get("id"):
            return None
        return body

    def list_auth_users(self) -> list[dict[str, Any]]:
        """List auth users so profiles can be paired with their email addresses."""
        response = self._http.get(
            f"{self.base}/auth/v1/admin/users",
            headers={
                "apikey": self.service_key,
                "Authorization": f"Bearer {self.service_key}",
            },
        )
        body = self._json(response)
        if isinstance(body, dict):
            users = body.get("users", [])
            return users if isinstance(users, list) else []
        return body if isinstance(body, list) else []

    def send_password_reset(self, email: str, redirect_to: str) -> None:
        """Ask Supabase Auth to email a one-time password reset link.

        Supabase sends it with the project's email settings (custom SMTP such as Brevo once it is set up).
        It answers the same way whether or not the email has an account.
        """
        response = self._http.post(
            f"{self.base}/auth/v1/recover",
            params={"redirect_to": redirect_to},
            json={"email": email},
            headers={"apikey": self.anon_key, "Content-Type": "application/json"},
        )
        self._json(response)

    def update_password(self, access_token: str, password: str) -> dict[str, Any]:
        """Set a new password for the user that owns this session (a login or a reset-link session)."""
        response = self._http.put(
            f"{self.base}/auth/v1/user",
            json={"password": password},
            headers={
                "apikey": self.anon_key,
                "Authorization": f"Bearer {access_token}",
                "Content-Type": "application/json",
            },
        )
        body = self._json(response)
        return body if isinstance(body, dict) else {}

    def sign_out(self, access_token: str) -> None:
        """End one session (used to retire a reset-link session after it has been used). Never raises."""
        try:
            self._http.post(
                f"{self.base}/auth/v1/logout",
                params={"scope": "local"},
                headers={"apikey": self.anon_key, "Authorization": f"Bearer {access_token}"},
            )
        except httpx.HTTPError:
            pass

    def upload_object(self, bucket: str, path: str, content: bytes, content_type: str) -> str:
        """Upload a file to a Storage bucket with the service key and return its public URL."""
        response = self._http.post(
            f"{self.base}/storage/v1/object/{bucket}/{path}",
            content=content,
            headers={
                "apikey": self.service_key,
                "Authorization": f"Bearer {self.service_key}",
                "Content-Type": content_type,
                "Cache-Control": "max-age=31536000",
                "x-upsert": "false",
            },
            timeout=60.0,
        )
        self._json(response)
        return f"{self.base}/storage/v1/object/public/{bucket}/{path}"

    @staticmethod
    def _json(response: httpx.Response) -> Any:
        if response.status_code >= 400:
            message = response.text.strip() or response.reason_phrase
            raise SupabaseError(response.status_code, message[:300])
        if not response.content:
            return None
        return response.json()
