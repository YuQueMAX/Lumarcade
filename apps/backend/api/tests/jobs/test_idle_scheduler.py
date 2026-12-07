"""Tests for the Smart Idle Auto-Scheduler."""

from __future__ import annotations

import tempfile
import time
from unittest import mock

from django.test import TestCase, override_settings

from api.jobs import idle_scheduler


class IdleSchedulerTest(TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        override = override_settings(BASE_DATA=self.tmp.name)
        override.enable()
        self.addCleanup(override.disable)
        idle_scheduler._last_record_mono = 0.0

    def test_learns_quiet_hours_from_activity_histogram(self) -> None:
        hits = [0.0] * 24
        # Heavy daytime/evening usage (10:00..23:00), quiet overnight (00:00..08:00).
        for h in range(10, 24):
            hits[h] = 20.0
        quiet = idle_scheduler.learned_quiet_hours(hits)
        for h in range(0, 9):
            self.assertIn(h, quiet)
        for h in range(10, 24):
            self.assertNotIn(h, quiet)

    def test_yields_while_user_recently_active_and_stops_yielding_when_idle(self) -> None:
        now = time.time()
        idle_scheduler.record_user_activity(now_ts=now, force=True)
        self.assertTrue(idle_scheduler.should_yield_for_user(now_ts=now + 60))
        self.assertFalse(idle_scheduler.should_yield_for_user(now_ts=now + 600))

    def test_update_settings_and_reset_learning(self) -> None:
        idle_scheduler.record_user_activity(force=True)
        status = idle_scheduler.update_settings(
            {"idle_minutes": 45, "yield_on_active": False, "reset_learning": True}
        )
        self.assertEqual(status["idle_minutes"], 45)
        self.assertFalse(status["yield_on_active"])
        self.assertEqual(sum(status["hourly_hits"]), 0.0)

    def test_tick_triggers_only_when_idle_enough(self) -> None:
        now = time.time()
        idle_scheduler.record_user_activity(now_ts=now, force=True)
        with mock.patch.object(idle_scheduler, "_enqueue_idle_tasks", return_value=True) as enq:
            # Too soon (5 min idle < 30 min threshold)
            self.assertFalse(idle_scheduler.tick_idle_scheduler(now_ts=now + 300))
            enq.assert_not_called()
            # Extended idle (90 min) triggers maintenance
            self.assertTrue(idle_scheduler.tick_idle_scheduler(now_ts=now + 5400))
            enq.assert_called_once()
