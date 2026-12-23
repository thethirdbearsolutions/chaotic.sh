"""Python runs this at startup when its directory is on PYTHONPATH, which
is how conftest.py gives a test's child processes the guard."""
import network_guard

network_guard.install()
