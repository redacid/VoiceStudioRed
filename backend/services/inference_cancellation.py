"""Request cancellation visible to killable sidecars on executor threads.

In-process native calls remain accounted for until they return; sidecars can be
terminated early, and OmniVoice stops between decoding steps. A scope belongs to one job, never to a pool thread.
"""
from contextlib import contextmanager
import threading

_local = threading.local()


class InferenceCancelled(RuntimeError):
    """Raised between decode steps once the request owning them was cancelled."""


class InferenceCancellation:
    def __init__(self):
        self.cancelled = threading.Event()

    def cancel(self):
        self.cancelled.set()

    @contextmanager
    def activate(self):
        previous = getattr(_local, "scope", None)
        _local.scope = self
        try:
            if self.cancelled.is_set():
                raise RuntimeError("Inference request was cancelled before execution")
            yield
        finally:
            _local.scope = previous


def current_cancellation():
    return getattr(_local, "scope", None)


def raise_if_cancelled() -> None:
    """Stop at a safe point between native calls when this job was cancelled.

    A native call cannot be interrupted, but an engine that decodes in steps can
    stop at the next step instead of running a cancelled job to the end.
    """
    scope = current_cancellation()
    if scope is not None and scope.cancelled.is_set():
        raise InferenceCancelled("Inference request was cancelled")


@contextmanager
def inherit(scope):
    """Carry a job's scope onto the helper thread that runs its native work."""
    previous = getattr(_local, "scope", None)
    _local.scope = scope
    try:
        yield
    finally:
        _local.scope = previous
