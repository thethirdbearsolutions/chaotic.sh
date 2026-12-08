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
import ast

from app.utils.oxyde_stubs import clean_stub, generate


def test_checked_in_stubs_match_the_generator():
    expected = generate()
    assert len(expected) >= 10, "the model registry looks empty; is app.oxyde_models imported?"

    stale = []
    for stub_path, content in sorted(expected.items()):
        if not stub_path.exists() or stub_path.read_text() != content:
            stale.append(stub_path.name)
    assert stale == [], (
        f"stale or missing Oxyde stubs: {stale} -- run `just stubs` (or, in backend/, "
        f"`uv run python -m app.utils.oxyde_stubs`) and commit the result"
    )


def test_generated_stubs_are_valid_python():
    for stub_path, content in generate().items():
        ast.parse(content, filename=str(stub_path))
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
