# Chaotic CLI
from importlib.metadata import PackageNotFoundError, version as _version

try:
    # The installed package's version, the one `chaotic --version` reports
    # (CHT-1968): a hard-coded copy here drifted to 1.0.0 while the package
    # was 0.1.x. This is the *installed* distribution's metadata: a source
    # tree put ahead of an install on PYTHONPATH still reports the install's
    # version (as `chaotic --version` always did).
    __version__ = _version("chaotic-cli")
except PackageNotFoundError:  # running from a source tree that isn't installed
    __version__ = "0+unknown"
