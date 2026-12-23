# Chaotic - A Linear Clone
__version__ = "1.0.0"

# Fixes to Oxyde's migration machinery, applied before anything can run a
# migration (app/oxyde_fixes/__init__.py says why and where).
from app import oxyde_fixes as _oxyde_fixes

_oxyde_fixes.apply()

# No request writes before it has asked whether it may (CHT-2467).
from app.db import write_guard as _write_guard

_write_guard.install()
