"""Exercise the production PCM bridge with an in-memory sink only."""
import threading
import unittest
from playback import Playback


class PlaybackTests(unittest.TestCase):
    def test_pause_resume_order(self):
        sink = []
        resume = threading.Event()
        pipe = Playback(sink.append, threading.Event(), resume)
        for i in range(30):
            pipe.put(i)
        self.assertEqual(sink, [])
        resume.set()
        pipe.drain()
        self.assertEqual(sink, list(range(30)))

    def test_cancel_backpressure(self):
        cancel = threading.Event()
        resume = threading.Event()
        got = []
        pipe = Playback(got.append, cancel, resume)
        full = threading.Event()
        def produce():
            for i in range(200):
                pipe.put(i)
                if pipe.blocks.full():
                    full.set()
        thread = threading.Thread(target=produce)
        thread.start()
        self.assertTrue(full.wait(3))
        cancel.set()
        resume.set()
        thread.join(1)
        pipe.drain()
        self.assertFalse(thread.is_alive())
        self.assertFalse(got)

    def test_device_error(self):
        resume = threading.Event()
        resume.set()
        def fail(data):
            raise IOError()
        pipe = Playback(fail, threading.Event(), resume)
        pipe.put(1)
        with self.assertRaisesRegex(RuntimeError, "device"):
            pipe.drain()


if __name__ == "__main__":
    unittest.main()