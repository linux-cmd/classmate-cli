"""No PortAudio devices. Use real streaming conversion against a one-shot reference."""
import threading
import unittest
import numpy as np
import soxr
from output import Output, DeviceError, Converter, chime, resolve


class Sink:
    def __init__(self):
        self.data = bytearray()
        self.actions = []

    def start(self): self.actions.append("start")
    def write(self, data): self.data.extend(data)
    def stop(self): self.actions.append("stop")
    def abort(self): self.actions.append("abort")
    def close(self): self.actions.append("close")


class Audio:
    PortAudioError = OSError

    def __init__(self, rate, channels):
        self.expected = (rate, channels)
        self.d = dict(index=36, name="C02", hostapi=2, max_output_channels=2,
                      default_samplerate=48000)
        self.checked = []
        self.sink = Sink()

    def query_devices(self, *args): return self.d if args else [self.d]

    def query_hostapis(self, index): return dict(name="Windows WASAPI")

    def check_output_settings(self, samplerate, channels, **kwargs):
        self.checked.append((samplerate, channels))
        if self.checked[-1] != self.expected:
            raise OSError("Invalid sample rate -9997")

    def RawOutputStream(self, **config):
        assert (config["samplerate"], config["channels"]) == self.expected
        assert config["device"] == 36 and config["dtype"] == "int16"
        return self.sink


opts = dict(device=36, volume=80, label="C02 · Windows WASAPI")


class OutputTests(unittest.TestCase):
    def render(self, rate, channels):
        audio = Audio(rate, channels)
        events = []
        out = Output(audio, opts, threading.Event(), lambda event, text: events.append(event))
        data = chime()
        for chunk in np.array_split(data, 43):
            out.write(chunk)
        self.assertEqual(events, ["configured", "playing"])
        self.assertTrue(audio.sink.data)
        out.close(True)
        self.assertEqual(events[-1], "played")
        self.assertEqual(audio.sink.actions, ["start", "stop", "close"])
        result = np.frombuffer(audio.sink.data, dtype="<i2").reshape(-1, channels)
        ref = data.astype("float32") * .8
        if rate != 24000:
            ref = soxr.resample(ref, 24000, rate, quality="MQ")
        self.assertEqual(len(result), round(.6*rate))
        np.testing.assert_allclose(result[:, 0], ref, atol=1)
        np.testing.assert_array_equal(result[:, 0], result[:, -1])

    def test_24000_mono(self): self.render(24000, 1)
    def test_44100_stereo(self): self.render(44100, 2)
    def test_48000_wasapi(self): self.render(48000, 2)

    def test_signed_volume(self):
        data = np.array([-32768, -30000, 30000, 32767], dtype="<i2")
        np.testing.assert_array_equal(Converter(24000, 1, 100).convert(data), data)
        np.testing.assert_array_equal(Converter(24000, 1, 80).convert(data),
                                      [-26214, -24000, 24000, 26214])

    def test_missing_and_renumbered(self):
        audio = Audio(48000, 2)
        audio.d["index"] = 23
        self.assertEqual(resolve(audio, opts, "output"), 23)
        audio.d["name"] = "Other"
        with self.assertRaisesRegex(DeviceError, "missing"):
            resolve(audio, opts, "output")

    def test_unsupported(self):
        with self.assertRaisesRegex(DeviceError, "C02.*-9997"):
            Output(Audio(1, 1), opts, threading.Event(), print)

    def test_short_tail(self):
        audio = Audio(48000, 2)
        out = Output(audio, opts, threading.Event(), lambda *_: None)
        out.write(chime()[:120])
        out.close(True)
        self.assertEqual(len(audio.sink.data), 240 * 2 * 2)

    def test_cancel_does_not_flush(self):
        audio, cancel = Audio(44100, 2), threading.Event()
        out = Output(audio, opts, cancel, lambda *_: None)
        out.write(chime()[:4096])
        size = len(audio.sink.data)
        cancel.set()
        out.write(chime())
        out.close(True)
        self.assertEqual(size, len(audio.sink.data))
        self.assertEqual(audio.sink.actions, ["start", "abort", "close"])


if __name__ == "__main__":
    unittest.main()
