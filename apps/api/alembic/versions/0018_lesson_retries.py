"""Keep successful remediation separate from first-attempt scoring."""

from alembic import op
import sqlalchemy as sa

revision = "0018_lesson_retries"
down_revision = "0017_leaderboard"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lesson_retry_successes",
        sa.Column("attempt_id", sa.Uuid(), primary_key=True),
        sa.Column("question_id", sa.String(), primary_key=True),
        sa.ForeignKeyConstraint(
            ["attempt_id", "question_id"],
            ["answer_attempts.attempt_id", "answer_attempts.question_id"],
            ondelete="CASCADE",
        ),
    )


def downgrade() -> None:
    op.drop_table("lesson_retry_successes")
