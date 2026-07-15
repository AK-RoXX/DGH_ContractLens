import logging
import time
from typing import Dict, Any, Optional
import httpx
import jwt
from jwt.exceptions import PyJWTError
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from config import settings

logger = logging.getLogger(__name__)
security = HTTPBearer(auto_error=False)


class JWKSKeyManager:
    """
    Retrieves and caches Clerk JSON Web Key Sets (JWKS) to enable fast,
    local RS256 token verification without hitting Clerk API on every request.
    """
    def __init__(self, jwks_url: Optional[str] = None):
        self.jwks_url = jwks_url
        self._keys: Dict[str, Any] = {}
        self._last_fetch_time: float = 0
        self._cache_ttl: float = 3600  # 1 hour

    def _get_jwks_url_from_iss(self, issuer: str) -> str:
        """Derives JWKS endpoint from JWT issuer if custom URL is not configured."""
        if self.jwks_url:
            return self.jwks_url
        # Clerk issuer is typically https://clerk.yourdomain.com or https://clerk.clerk.accounts.dev
        # Remove trailing slash if present and append standard path
        base = issuer.rstrip("/")
        return f"{base}/.well-known/jwks.json"

    def fetch_keys(self, issuer: str) -> Dict[str, Any]:
        """Fetches keys from JWKS URL and updates cache if TTL expired."""
        now = time.time()
        url = self._get_jwks_url_from_iss(issuer)

        if not self._keys or (now - self._last_fetch_time > self._cache_ttl):
            try:
                logger.info(f"Fetching JWKS keys from: {url}")
                resp = httpx.get(url, timeout=5.0)
                resp.raise_for_status()
                jwks = resp.json()
                self._keys = {key["kid"]: key for key in jwks.get("keys", [])}
                self._last_fetch_time = now
            except Exception as e:
                logger.error(f"Failed to fetch JWKS from {url}: {e}")
                # Fallback to expired cache rather than failing if network is temporarily down
                if not self._keys:
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail="Authentication service keys unavailable",
                    )
        return self._keys

    def get_public_key(self, token: str) -> Any:
        """Decodes token header to find kid, fetches keys, and returns public key object."""
        try:
            unverified_header = jwt.get_unverified_header(token)
            unverified_claims = jwt.decode(token, options={"verify_signature": False})
        except Exception as e:
            logger.warning(f"Unverified decode failed: {e}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token formatting",
            )

        kid = unverified_header.get("kid")
        iss = unverified_claims.get("iss")

        if not kid or not iss:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing kid or issuer claims",
            )

        keys = self.fetch_keys(iss)
        jwk = keys.get(kid)

        if not jwk:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Matching public key not found in JWKS",
            )

        return jwt.algorithms.RSAAlgorithm.from_jwk(jwk)


# Global manager instance
jwks_manager = JWKSKeyManager(settings.CLERK_JWKS_URL)


def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> Dict[str, Any]:
    """
    FastAPI dependency that validates Clerk authorization headers.
    Returns: decoded user claims dict (e.g. {"sub": "user_123", "email": "..."})
    """
    # Bypass authorization checks during local development/tests if CLERK_JWKS_URL is explicitly set to 'disabled'
    if settings.CLERK_JWKS_URL == "disabled":
        return {"sub": "mock_user_id", "email": "mock@example.com"}

    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization bearer token required",
        )

    token = credentials.credentials
    try:
        public_key = jwks_manager.get_public_key(token)
        claims = jwt.decode(
            token,
            public_key,
            algorithms=["RS256"],
            options={
                "verify_aud": False,  # NextJS frontend Clerk tokens might not pass client audience
            }
        )
        return claims
    except PyJWTError as e:
        logger.warning(f"Token verification failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication credentials",
        )
