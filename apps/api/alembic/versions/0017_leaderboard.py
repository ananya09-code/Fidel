"""Leaderboard: public names, opt-out, and when each word was first learned.

Numbered 0017 because the mobile branch (PR #100) already adds
0016_mobile_alarms. This revision chains from main's head; when the mobile
work reaches main, add a merge revision joining both heads.

Revision ID: 0017_leaderboard
Revises: 0015_feedback_submissions
"""

from alembic import op
import sqlalchemy as sa

revision = "0017_leaderboard"
down_revision = "0015_feedback_submissions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "leaderboard_profiles",
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("visibility", sa.String(10), nullable=False, server_default="everyone"),
        sa.Column("public_name", sa.String(24), nullable=True),
        sa.Column("suspended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("visibility IN ('everyone','hidden')", name="leaderboard_profiles_visibility_check"),
    )
    op.add_column("user_words", sa.Column("first_learned_at", sa.DateTime(timezone=True), nullable=True))
    op.create_index(
        "user_words_first_learned_idx",
        "user_words",
        ["first_learned_at"],
        postgresql_where=sa.text("first_learned_at IS NOT NULL"),
    )
    # Credit every word that has ever been answered correctly, dated by its
    # earliest correct answer. Words only marked learned by hand stay NULL.
    op.execute(
        """
        UPDATE user_words AS uw
        SET first_learned_at = COALESCE(
          LEAST(
            (SELECT MIN(ra.answered_at) FROM review_answers AS ra
             WHERE ra.user_id = uw.user_id AND ra.word_id = uw.word_id AND ra.is_correct),
            (SELECT MIN(aa.answered_at) FROM answer_attempts AS aa
             WHERE aa.user_id = uw.user_id AND aa.is_correct
               AND (aa.word_ids::jsonb ->> 0) = uw.word_id::text)
          ),
          uw.last_seen_at
        )
        WHERE uw.times_correct > 0
        """
    )


def downgrade() -> None:
    op.drop_index("user_words_first_learned_idx", table_name="user_words")
    op.drop_column("user_words", "first_learned_at")
    op.drop_table("leaderboard_profiles")
