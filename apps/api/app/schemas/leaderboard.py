"""Schemas for the words-learned leaderboard."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

Visibility = Literal["everyone", "hidden"]
Period = Literal["week", "all_time"]


class LeaderboardProfile(BaseModel):
    visibility: Visibility
    public_name: str
    default_name: str
    name_confirmed: bool


class LeaderboardProfileUpdate(BaseModel):
    visibility: Visibility
    public_name: str = Field(min_length=1, max_length=40)


class LeaderboardEntry(BaseModel):
    rank: int
    public_name: str
    words_learned: int
    streak_days: int
    is_me: bool


class LeaderboardMe(BaseModel):
    rank: int | None
    public_name: str
    words_learned: int
    streak_days: int
    visibility: Visibility
    name_confirmed: bool
    in_entries: bool


class Leaderboard(BaseModel):
    period: Period
    language_code: Literal["om", "am", "ti"]
    week_start: date
    resets_at: datetime
    participants: int
    entries: list[LeaderboardEntry]
    me: LeaderboardMe | None
