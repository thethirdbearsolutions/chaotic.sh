"""The checked-in Oxyde ``.pyi`` stubs must match what ``just stubs``
would write for the current models (CHT-1385).

The stubs are generated artifacts that nothing else checks: ruff excludes
them (``extend-exclude`` in pyproject) and no test imports them, so four of
them drifted from their models across several tickets and one (templates)
was never generated at all. This regenerates in memory -- no files are
written -- and diffs against the tree.

``just stubs`` is Oxyde's generator plus ``app.utils.oxyde_stubs``, which
rewrites the ``repr`` of ``Annotated`` metadata (invalid stub syntax, with
a per-process address) to the plain type (CHT-1386). The output is
therefore deterministic and compared exactly; ``oxyde generate-stubs``
and ``oxyde makemigrations`` alone write the raw form, which fails here.
"""
import pytest

from app.utils.oxyde_stubs import clean_stub, generate, orphans


def test_checked_in_stubs_match_the_generator():
    expected = generate()
    assert len(expected) >= 10, "the model registry looks empty; is app.oxyde_models imported?"

    stale = []
    for stub_path, content in sorted(expected.items()):
        if not stub_path.exists() or stub_path.read_text() != content:
            stale.append(stub_path.name)
    assert stale == [], (
        f"stale or missing Oxyde stubs: {stale} -- run `just stubs` (or, in backend/, "
        f"`uv run python -m app.utils.oxyde_stubs`) and commit the result. Expected right "
        f"after `oxyde makemigrations`, which writes the stubs in Oxyde's raw form"
    )
    assert orphans(expected) == [], "stubs for models that no longer exist; `just stubs` removes them"


def test_generated_stubs_are_valid_python():
    # compile(), not just ast.parse(): a duplicate argument name parses
    # but does not compile (PR #604 review).
    for stub_path, content in generate().items():
        compile(content, str(stub_path), "exec")
        assert " at 0x" not in content, stub_path.name


def test_clean_stub_rewrites_annotated_to_its_type():
    raw = (
        "from datetime import datetime\n"
        "from app.enums import TeamRole\n"
        "a: Annotated[datetime.datetime, BeforeValidator(func=<function ensure_utc at 0x7f00>, "
        "json_schema_input_type=PydanticUndefined)] | None\n"
        "b: list[Annotated[app.enums.TeamRole, BeforeValidator(func=<function DbEnum.<locals>.coerce at 0x1>), "
        "PlainSerializer(func=<function DbEnum.<locals>.serialize at 0x2>, when_used='always')]] | None = None\n"
        "c: Annotated[dict[str, int], Meta()]\n"
        "d: Annotated[some.module.Thing, X()]\n"
        "e: Annotated[str]\n"
    )
    assert clean_stub(raw).splitlines()[2:] == [
        "a: datetime | None",
        "b: list[TeamRole] | None = None",
        "c: dict[str, int]",
        "d: some.module.Thing",
        "e: str",
    ]


def test_clean_stub_leaves_plain_text_alone():
    text = "x: int\ny: list[str] | None = None\n"
    assert clean_stub(text) == text


def test_strings_and_reprs_inside_metadata_are_opaque():
    """PR #604 review: a `<` in a string jumped to the next `>` anywhere in
    the file and silently dropped the fields in between."""
    raw = (
        "x: Annotated[int, F(d='a<b', e=\"],(\")]\n"
        "y: Annotated[str, V(func=<function f.<locals>.g at 0x1>)]\n"
        "z: int\n"
    )
    assert clean_stub(raw) == "x: int\ny: str\nz: int\n"


def test_only_a_bare_annotated_is_rewritten():
    assert clean_stub("a: NotAnnotated[int, V()]\n") == "a: NotAnnotated[int, V()]\n"
    assert clean_stub("a: typing.Annotated[int, V()]\n") == "a: typing.Annotated[int, V()]\n"
    assert clean_stub("from typing import Annotated\n") == "from typing import Annotated\n"


def test_names_are_shortened_only_to_what_the_stub_binds():
    raw = (
        "from enum import Enum\n"
        "from datetime import datetime as dt\n"
        "from app.enums import (\n    TeamRole,\n    SprintStatus,\n)\n"
        "a: Annotated[sqlalchemy.Enum, V()]\n"
        "b: Annotated[datetime.datetime, V()]\n"
        "c: Annotated[app.enums.TeamRole, V()]\n"
        "d: Annotated[list[Annotated[app.enums.SprintStatus, V()]], W()]\n"
    )
    assert clean_stub(raw).splitlines()[-4:] == [
        "a: sqlalchemy.Enum", "b: dt", "c: TeamRole", "d: list[SprintStatus]",
    ]


def test_a_repeated_keyword_parameter_keeps_the_first():
    """Oxyde's create() takes `client` (the database client); a model field
    named `client` repeated it, which no type checker accepts."""
    raw = (
        "    async def create(  # type: ignore[override]\n"
        "        self,\n"
        "        *,\n"
        "        client: Any | None = None,\n"
        "        client: OxydeOAuthClient | None = None,\n"
        "        client_id: str | None = None,\n"
        "    ) -> X:\n"
        "    def other(\n"
        "        self,\n"
        "        client: int,\n"
        "    ) -> None: ...\n"
    )
    out = clean_stub(raw)
    assert out.count("client:") == 2  # one in each def
    assert "OxydeOAuthClient" not in out


@pytest.mark.parametrize("raw", ["a: Annotated[int, V(<f at 0x1)]\n", "a: Annotated[int, V('x)]\n", "a: Annotated[int, V()\n"])
def test_malformed_input_fails_loudly(raw):
    with pytest.raises(ValueError):
        clean_stub(raw)
