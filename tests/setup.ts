// Loads .env (DATABASE_URL, secrets, etc.) before any test module imports
// `@/lib/env`, which validates the whole schema eagerly at import time.
import "dotenv/config";
