"""Add composite indexes matching ORM MessageModel definitions

Revision ID: 0002_add_message_indexes
Revises: 0001_initial
Create Date: 2026-12-06
"""
from alembic import op

revision = "0002_add_message_indexes"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("idx_messages_conv_time", "messages", ["conversation_id", "client_timestamp"], if_not_exists=True)
    op.create_index("idx_messages_dept_time", "messages", ["department_id", "client_timestamp"], if_not_exists=True)


def downgrade() -> None:
    op.drop_index("idx_messages_dept_time", table_name="messages", if_exists=True)
    op.drop_index("idx_messages_conv_time", table_name="messages", if_exists=True)
