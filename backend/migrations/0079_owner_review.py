"""Whoever looks after a ticket's part may answer a ritual (CHT-2456).

`rituals.owner_review` is NULL in every existing ritual, so no gate
loosens. `project_owners.set_by_admin` is false in every existing part:
nobody wrote down whether a team admin set it, so one has to say so again
before that owner can answer anything.

After the downgrade, a review that only an owner was asked about has no
admin asked. Admins still find it among the pending approvals.

Created: 2026-12-23 14:23:31
"""

changes_existing_data = False

depends_on = "0078_ticket_owner"


def upgrade(ctx):
    """Apply migration."""
    ctx.add_column("rituals", {
    'name': 'owner_review',
    'python_type': 'ownerreview',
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
    ctx.add_column("project_owners", {
    'name': 'set_by_admin',
    'python_type': 'bool',
    'db_type': None,
    'nullable': False,
    'primary_key': False,
    'unique': False,
    'default': '0',
    'auto_increment': False,
    'max_length': None,
    'max_digits': None,
    'decimal_places': None
})


def downgrade(ctx):
    """Revert migration."""
    ctx.drop_column("project_owners", "set_by_admin")
    ctx.drop_column("rituals", "owner_review")
