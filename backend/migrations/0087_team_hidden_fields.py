"""teams.hidden_fields: the fields a team's web app hides (CHT-2789).

A new nullable column; NULL hides nothing, so every team looks as before.
"""

depends_on = "0086_crews"

changes_existing_data = False


def upgrade(ctx):
    """Apply migration."""
    ctx.add_column("teams", {
    'name': 'hidden_fields',
    'python_type': 'str',
    'db_type': None,
    'nullable': True,
    'primary_key': False,
    'unique': False,
    'default': None,
    'auto_increment': False,
    'max_length': None,
    'max_digits': None,
    'decimal_places': None
})


def downgrade(ctx):
    """Revert migration."""
    ctx.drop_column("teams", "hidden_fields")
