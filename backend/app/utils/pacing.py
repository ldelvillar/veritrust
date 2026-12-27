"""Spacing of the requests to an API that limits how many start per second."""

import threading
from heapq import heappop, heappush
from itertools import count
from time import monotonic, sleep


class RequestPacer:
    """Give each request a start slot in order of arrival, shared by every thread of the process."""

    def __init__(self) -> None:
        # Earliest instant the next request may start.
        self._next_slot = 0.0
        # Requests still waiting, the next to start at the head and the urgent ones before the rest.
        self._waiting: list[tuple[bool, int]] = []
        self._arrivals = count()
        self._turn = threading.Condition()

    def wait(self, rate: float, *, urgent: bool = False) -> None:
        """Wait until this request may start at ``rate`` requests per second, ahead of the waiting ones if ``urgent``."""
        with self._turn:
            ticket = (not urgent, next(self._arrivals))
            heappush(self._waiting, ticket)
        while True:
            with self._turn:
                self._turn.wait_for(lambda: self._waiting[0] == ticket)
                delay = self._next_slot - monotonic()
                if delay <= 0:
                    heappop(self._waiting)
                    self._next_slot = monotonic() + 1 / rate
                    self._turn.notify_all()
                    return
            # Sleeps outside the lock, so an urgent request can still take this slot.
            sleep(delay)
