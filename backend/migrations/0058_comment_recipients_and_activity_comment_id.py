"""Auto-generated migration.

Created: 2026-12-12 08:56:45
"""

depends_on = "0057_index_activity_and_comment_feeds"


def upgrade(ctx):
    """Apply migration."""
    ctx.create_table(
        "issue_comment_recipients",
        fields=[
            {
                'name': 'id',
                'python_type': 'str',
                'db_type': None,
                'nullable': False,
                'primary_key': True,
                'unique': False,
                'default': None,
                'auto_increment': False,
                'max_length': None,
                'max_digits': None,
                'decimal_places': None
            },
            {
                'name': 'comment_id',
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
            },
            {
                'name': 'user_id',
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
            }
        ],
        indexes=[
            {
                'name': 'uq_issue_comment_recipient',
                'fields': [
                    'comment_id',
                    'user_id'
                ],
                'unique': True,
                'method': None
            }
        ],
        foreign_keys=[
            {
                'name': 'fk_issue_comment_recipients_comment_id',
                'columns': [
                    'comment_id'
                ],
                'ref_table': 'issue_comments',
                'ref_columns': [
                    'id'
                ],
                'on_delete': 'CASCADE',
                'on_update': 'CASCADE'
            },
            {
                'name': 'fk_issue_comment_recipients_user_id',
                'columns': [
                    'user_id'
                ],
                'ref_table': 'users',
                'ref_columns': [
                    'id'
                ],
                'on_delete': 'SET NULL',
                'on_update': 'CASCADE'
            }
        ],
    )
    ctx.add_column("issue_activities", {
    'name': 'comment_id',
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
    ctx.drop_column("issue_activities", "comment_id")
    ctx.drop_table("issue_comment_recipients")
