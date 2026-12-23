"""`chaotic init`: set up through the browser."""
import sys
import webbrowser

import click

from .shared import console
from ..config import DEFAULT_PORT
from ..markup import esc


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


# Init command - browser-based setup


def register(cli):
    """Register the command."""

    @cli.command("init")
    @click.option("--url", default=None, help=f"Chaotic server URL (default: http://localhost:{DEFAULT_PORT})")
    @_main().handle_error
    def init(url):
        """Initialize Chaotic in this project via browser auth.

        Opens your browser to log in and authorize the CLI.
        Creates an API key and configures this directory.
        """
        m = _main()
        import http.server
        import socketserver
        import threading
        import urllib.parse
        import secrets

        # Resolve the server URL
        if url:
            url = url.rstrip("/")
            if not url.endswith("/api"):
                url = f"{url}/api"
            m.set_api_url(url)
        else:
            existing_api_url = m.get_api_url()
            # get_api_url() always returns a value (falls back to default),
            # so check if there's an actual configured value in any config layer
            configured = m.load_config().get("api_url")
            if not configured:
                url = f"http://localhost:{DEFAULT_PORT}"
                m.set_api_url(f"{url}/api")
            else:
                # Derive base URL from existing API URL for browser auth
                url = existing_api_url
                if url.endswith("/api"):
                    url = url[:-4]
                elif url.endswith("/api/"):
                    url = url[:-5]

        # Generate a state token for security
        state = secrets.token_urlsafe(16)

        # Find an available port
        with socketserver.TCPServer(("", 0), None) as s:
            port = s.server_address[1]

        callback_url = f"http://localhost:{port}/callback"
        received_data = {"key": None, "team": None, "project": None, "error": None}
        server_ready = threading.Event()

        class CallbackHandler(http.server.BaseHTTPRequestHandler):
            def log_message(self, format, *args):
                pass  # Suppress logging

            def do_GET(self):
                parsed = urllib.parse.urlparse(self.path)
                if parsed.path == "/callback":
                    params = urllib.parse.parse_qs(parsed.query)

                    # Check state
                    if params.get("state", [None])[0] != state:
                        self.send_response(400)
                        self.end_headers()
                        self.wfile.write(b"Invalid state")
                        received_data["error"] = "Invalid state token"
                        return

                    # Extract data
                    if "error" in params:
                        received_data["error"] = params["error"][0]
                    else:
                        received_data["key"] = params.get("key", [None])[0]
                        received_data["team"] = params.get("team", [None])[0]
                        received_data["project"] = params.get("project", [None])[0]

                    # Send success response
                    self.send_response(200)
                    self.send_header("Content-type", "text/html")
                    self.end_headers()
                    self.wfile.write(b"""
                        <html><body style="font-family: system-ui; text-align: center; padding: 50px;">
                        <h1>CLI Authorized!</h1>
                        <p>You can close this tab and return to your terminal.</p>
                        </body></html>
                    """)

        # Start server in background
        server = socketserver.TCPServer(("", port), CallbackHandler)

        def serve():
            server_ready.set()
            server.handle_request()  # Handle one request then stop

        thread = threading.Thread(target=serve, daemon=True)
        thread.start()
        server_ready.wait()

        # Build auth URL
        auth_url = f"{url}/cli-auth?callback={urllib.parse.quote(callback_url)}&state={state}"

        console.print(f"\n[bold]Opening browser to authorize Chaotic CLI...[/bold]\n")
        console.print(f"[dim]If browser doesn't open, visit:[/dim]")
        m.print_link(auth_url)
        console.print()

        webbrowser.open(auth_url)

        console.print("[dim]Waiting for authorization...[/dim]")

        # Wait for callback (with timeout)
        thread.join(timeout=300)  # 5 minute timeout
        server.server_close()

        if received_data["error"]:
            raise m.Fail(f"Authorization failed: {received_data['error']}", "authorization_failed")

        if not received_data["key"]:
            raise m.Fail("Authorization timed out or was cancelled.", "authorization_timeout")

        # Save the config
        m.set_api_key(received_data["key"])
        console.print(f"\n[green]✓ API key saved[/green]")

        if received_data["team"]:
            m.set_current_team(received_data["team"])
            console.print(f"[green]✓ Team configured[/green]")

        if received_data["project"]:
            m.set_current_project(received_data["project"])
            console.print(f"[green]✓ Project configured[/green]")

        # Show where config was saved
        config_path = m.get_local_config_path()
        console.print(f"[green]✓ Config saved to {esc(config_path)}[/green]")

        console.print(f"\n[bold green]Chaotic initialized![/bold green]")
        console.print("Run [bold]chaotic status[/bold] to verify your setup.")
