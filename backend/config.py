import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "halawany.db"
DB_URL = f"sqlite:///{DB_PATH}"

SECRET_KEY = os.getenv("SECRET_KEY", "halawany-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

LS_CENTRAL_BASE_URL = os.getenv("LS_CENTRAL_URL", "http://localhost:7048/BC/api/v2.0")
LS_CENTRAL_COMPANY = os.getenv("LS_CENTRAL_COMPANY", "Default")
LS_CENTRAL_TOKEN = os.getenv("LS_CENTRAL_TOKEN", "")

BC_BASE_URL = os.getenv("BC_URL", "https://api.businesscentral.dynamics.com/v2.0")
BC_TENANT_ID = os.getenv("BC_TENANT_ID", "")
BC_CLIENT_ID = os.getenv("BC_CLIENT_ID", "")
BC_CLIENT_SECRET = os.getenv("BC_CLIENT_SECRET", "")
BC_COMPANY_ID = os.getenv("BC_COMPANY_ID", "")
BC_ENVIRONMENT = os.getenv("BC_ENVIRONMENT", "Production")

PAYMOB_API_KEY = os.getenv("PAYMOB_API_KEY", "")
PAYMOB_INTEGRATION_ID = os.getenv("PAYMOB_INTEGRATION_ID", "")
PAYMOB_IFRAME_ID = os.getenv("PAYMOB_IFRAME_ID", "")
PAYMOB_HMAC_SECRET = os.getenv("PAYMOB_HMAC_SECRET", "")

SYNC_INTERVAL_SECONDS = int(os.getenv("SYNC_INTERVAL", "300"))
CACHE_TTL_SECONDS = int(os.getenv("CACHE_TTL", "120"))

ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "*").split(",")
