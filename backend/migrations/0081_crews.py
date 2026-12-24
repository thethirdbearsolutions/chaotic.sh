"""Auto-generated migration.

Created: 2026-12-24 21:14:02
"""

depends_on = "0080_rooms"
changes_existing_data = False


def upgrade(ctx):
    """Apply migration."""
    ctx.create_table(
        "crews",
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
                'name': 'name',
                'python_type': 'str',
                'db_type': None,
                'nullable': False,
                'primary_key': False,
                'unique': False,
                'default': None,
                'auto_increment': False,
                'max_length': None,
                'max_digits': None,
                'decimal_places': None
            },
            {
                'name': 'created_at',
                'python_type': 'datetime',
                'db_type': None,
                'nullable': False,
                'primary_key': False,
                'unique': False,
                'default': None,
                'auto_increment': False,
                'max_length': None,
                'max_digits': None,
                'decimal_places': None
            },
            {
                'name': 'team_id',
                'python_type': 'str',
                'db_type': None,
                'nullable': False,
                'primary_key': False,
                'unique': False,
                'default': None,
                'auto_increment': False,
                'max_length': None,
                'max_digits': None,
                'decimal_places': None
            },
            {
                'name': 'page_id',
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
                'name': 'ux_crews_team_name',
                'fields': [
                    'team_id',
                    'name'
                ],
                'unique': True,
                'method': None
            },
            {
                'name': 'ix_crews_page_id',
                'fields': [
                    'page_id'
                ],
                'unique': False,
                'method': None
            }
        ],
        foreign_keys=[
            {
                'name': 'fk_crews_team_id',
                'columns': [
                    'team_id'
                ],
                'ref_table': 'teams',
                'ref_columns': [
                    'id'
                ],
                'on_delete': 'CASCADE',
                'on_update': 'CASCADE'
            },
            {
                'name': 'fk_crews_page_id',
                'columns': [
                    'page_id'
                ],
                'ref_table': 'documents',
                'ref_columns': [
                    'id'
                ],
                'on_delete': 'SET NULL',
                'on_update': 'CASCADE'
            }
        ],
    )
    ctx.create_table(
        "crew_members",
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
                'name': 'crew_id',
                'python_type': 'str',
                'db_type': None,
                'nullable': False,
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
                'nullable': False,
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
                'name': 'ux_crew_members_crew_user',
                'fields': [
                    'crew_id',
                    'user_id'
                ],
                'unique': True,
                'method': None
            },
            {
                'name': 'ix_crew_members_user_id',
                'fields': [
                    'user_id'
                ],
                'unique': False,
                'method': None
            }
        ],
        foreign_keys=[
            {
                'name': 'fk_crew_members_crew_id',
                'columns': [
                    'crew_id'
                ],
                'ref_table': 'crews',
                'ref_columns': [
                    'id'
                ],
                'on_delete': 'CASCADE',
                'on_update': 'CASCADE'
            },
            {
                'name': 'fk_crew_members_user_id',
                'columns': [
                    'user_id'
                ],
                'ref_table': 'users',
                'ref_columns': [
                    'id'
                ],
                'on_delete': 'CASCADE',
                'on_update': 'CASCADE'
            }
        ],
    )


def downgrade(ctx):
    """Revert migration."""
    ctx.drop_table("crew_members")
    ctx.drop_table("crews")
