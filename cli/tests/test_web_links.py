"""Links from a server that never set APP_BASE_URL (CHT-1871)."""
import copy

import pytest

from cli.web_links import reachable_answer

LOCAL = "http://localhost:24267"


def _answer(base):
    return {
        "url": f"{base}/issue/ENG-4", "parent": {"url": f"{base}/document/d1"}, "none": None,
        "rows": [{"url": f"{base}/issue/ENG-5"}, {"url": None}],
        "attachment": {"url": f"{LOCAL}/api/attachments/1"},
        "description": f"see {LOCAL}/issue/ENG-9",
        "web_base_url": base, "web_base_url_is_local": base == LOCAL,
    }


def test_they_move_to_the_address_this_client_reached():
    fixed = reachable_answer(_answer(LOCAL), "https://tracker.example.com/api")
    assert fixed == _answer("https://tracker.example.com")


@pytest.mark.parametrize(("base", "api_url"), [
    (LOCAL, "http://127.0.0.1:24267/api"),
    ("https://public.example.com", "https://tracker.example.com/api"),
    (LOCAL, "http://host:abc/api"),
])
def test_anything_else_is_left_alone(base, api_url):
    answer = _answer(base)
    assert reachable_answer(copy.deepcopy(answer), api_url) == answer


@pytest.mark.parametrize("answer", [None, [], "text", 3])
def test_any_shape_of_answer(answer):
    assert reachable_answer(answer, "https://tracker.example.com/api") == answer
