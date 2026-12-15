# Chaotic CLI
from importlib.metadata import PackageNotFoundError, version as _version

try:
    # The installed package's version, the one `chaotic --version` reports
    # (CHT-1968): a hard-coded copy here drifted to 1.0.0 while the package
    # was 0.1.x.
    __version__ = _version("chaotic-cli")
except PackageNotFoundError:  # running from a source tree that isn't installed
    __version__ = "0+unknown"
