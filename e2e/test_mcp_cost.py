"""What the hosted MCP server costs an agent before it does anything
(CHT-2492). The list of tools goes into every agent's context, so growth
is a choice: raise the number in the change that needs it."""
import json

import httpx

from conftest import TEST_PORT

MOST_BYTES = 50_000


def test_the_tool_list_stays_small(api_client):
    key = api_client.create_api_key("cost")["key"]
    answer = httpx.post(
        f"http://127.0.0.1:{TEST_PORT}/mcp",
        json={"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}},
        headers={"Accept": "application/json, text/event-stream", "Authorization": f"Bearer {key}"},
        timeout=10.0,
    ).json()["result"]["tools"]
    size = len(json.dumps(answer, separators=(",", ":"), ensure_ascii=False).encode())
    print(f"\n{size} bytes for {len(answer)} tools")
    assert size <= MOST_BYTES
