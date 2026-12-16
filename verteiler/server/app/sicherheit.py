"""Passwörter (Argon2id), Sitzungs-Token und Anmeldebremse. Vorbild: ENERPIPE-CRM `core/security.py`."""
from __future__ import annotations

import hashlib
import hmac
import secrets
import threading
from collections import defaultdict, deque
from collections.abc import Callable
from datetime import datetime

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.konfig import BEISPIEL_PASSWORT

PASSWORT_MIN_ZEICHEN = 12
PASSWORT_MAX_ZEICHEN = 256

_hasher = PasswordHasher()  # Argon2id mit den empfohlenen Standardwerten
# Bei unbekannter E-Mail wird gegen diesen Hash geprüft: gleiche Antwortzeit, kein Konto-Orakel über die Zeit.
_DUMMY_HASH = _hasher.hash("dummy-passwort-fuer-zeitangleich")


def passwort_hashen(passwort: str) -> str:
    return _hasher.hash(passwort)


def passwort_pruefen(passwort: str, hash_: str | None) -> bool:
    try:
        return _hasher.verify(hash_ or _DUMMY_HASH, passwort) and hash_ is not None
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def passwort_fehler(passwort: str) -> str | None:
    """Deutscher Grund, warum ein neues Passwort nicht erlaubt ist, sonst None."""
    if len(passwort) < PASSWORT_MIN_ZEICHEN:
        return f"Das Passwort muss mindestens {PASSWORT_MIN_ZEICHEN} Zeichen lang sein."
    if len(passwort) > PASSWORT_MAX_ZEICHEN:
        return f"Das Passwort darf höchstens {PASSWORT_MAX_ZEICHEN} Zeichen lang sein."
    if passwort == BEISPIEL_PASSWORT:
        return "Das Beispiel-Passwort ist nicht erlaubt."
    return None


def neues_token() -> str:
    return secrets.token_urlsafe(32)


def token_hash(geheimnis: str, token: str) -> str:
    """HMAC-SHA-256: Wer die Datenbank liest, kann damit keine Sitzung übernehmen."""
    return hmac.new(geheimnis.encode(), token.encode(), hashlib.sha256).hexdigest()


def gleich(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


class Anmeldebremse:
    """Zählt Fehlversuche je E-Mail im gleitenden Fenster (Standard 5 in 15 min). Im Speicher je Prozess."""

    def __init__(self, uhr: Callable[[], datetime], maximum: int = 5, fenster_sekunden: int = 15 * 60) -> None:
        self._uhr = uhr
        self.maximum = maximum
        self.fenster = fenster_sekunden
        self._fehler: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()
        self._aufrufe = 0

    def _aktuell(self, email: str) -> deque[float]:
        jetzt = self._uhr().timestamp()
        q = self._fehler[email]
        while q and q[0] <= jetzt - self.fenster:
            q.popleft()
        if not q:
            del self._fehler[email]  # begrenzt den Speicher bei vielen verschiedenen E-Mails
            return deque()
        return q

    def gesperrt(self, email: str) -> bool:
        with self._lock:
            return len(self._aktuell(email)) >= self.maximum

    def fehlversuch(self, email: str) -> None:
        with self._lock:
            self._aufrufe += 1
            if self._aufrufe % 1000 == 0:
                # gelegentlich alle abgelaufenen E-Mails entfernen, auch solche, die nie wieder vorkommen
                for alt in list(self._fehler):
                    self._aktuell(alt)
            self._aktuell(email)
            self._fehler[email].append(self._uhr().timestamp())

    def erfolg(self, email: str) -> None:
        with self._lock:
            self._fehler.pop(email, None)
