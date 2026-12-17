"""A bounded bridge from synthesis callbacks to blocking PortAudio writes."""
from queue import Queue, Empty, Full
from threading import Thread, Event


class Playback:
    def __init__(self, write, cancelled, resume):
        self.blocks = Queue(75)  # 1.5 seconds of 20 ms mono PCM
        self.cancelled = cancelled
        self.resume = resume
        self.closed = Event()
        self.error = None
        self.failed = Event()
        self.write = write
        self.thread = Thread(target=self.play, daemon=True)
        self.thread.start()

    def play(self):
        try:
            while not self.cancelled.is_set():
                if self.closed.is_set() and self.blocks.empty():
                    return
                try:
                    block = self.blocks.get(timeout=0.025)
                except Empty:
                    continue
                self.resume.wait()
                if self.cancelled.is_set():
                    return
                self.write(block)
        except Exception as exc:
            self.error = exc
            self.failed.set()

    def put(self, block):
        while not self.cancelled.is_set():
            if self.failed.is_set():
                raise RuntimeError(f"device · {self.error}") from self.error
            try:
                self.blocks.put(block, timeout=0.025)
                return
            except Full:
                pass

    def drain(self):
        self.closed.set()
        self.thread.join()
        if self.failed.is_set():
            raise RuntimeError(f"device · {self.error}") from self.error
