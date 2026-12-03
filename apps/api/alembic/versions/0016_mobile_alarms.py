"""Store each learner's full-screen alarm settings for the mobile app.

Revision ID: 0016_mobile_alarms
Revises: 0015_feedback_submissions
"""

from alembic import op
import sqlalchemy as sa

revision = "0016_mobile_alarms"
down_revision = "0015_feedback_submissions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Off by default: an alarm is an explicit opt-in on a device.
    op.add_column("user_preferences", sa.Column("alarm_enabled", sa.Boolean(), nullable=False, server_default=sa.false()))
    # Weekday bitmask, Monday = 1 ... Sunday = 64. 127 rings every day.
    op.add_column("user_preferences", sa.Column("alarm_days", sa.Integer(), nullable=False, server_default="127"))
    op.add_column("user_preferences", sa.Column("alarm_snooze_minutes", sa.Integer(), nullable=False, server_default="10"))
    op.create_check_constraint("user_preferences_alarm_days_check", "user_preferences", "alarm_days BETWEEN 0 AND 127")
    op.create_check_constraint("user_preferences_alarm_snooze_check", "user_preferences", "alarm_snooze_minutes IN (5,10,15)")


def downgrade() -> None:
    op.drop_constraint("user_preferences_alarm_snooze_check", "user_preferences", type_="check")
    op.drop_constraint("user_preferences_alarm_days_check", "user_preferences", type_="check")
    op.drop_column("user_preferences", "alarm_snooze_minutes")
    op.drop_column("user_preferences", "alarm_days")
    op.drop_column("user_preferences", "alarm_enabled")
