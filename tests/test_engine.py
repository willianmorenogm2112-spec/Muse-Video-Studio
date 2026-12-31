import sys, unittest
sys.path.insert(0, ".")
from engine.motion import camera, punch, beat_grid, sfx_on_word
from engine.captions import blocks, to_ass, SAFE
from engine.story import validate, cuts_per_min
from engine.audio import loudnorm_filter, silence_gaps, master_cmd

class TestMotion(unittest.TestCase):
    def test_punch_teto(self):
        self.assertLessEqual(punch(0.5), 1.08)
        self.assertEqual(punch(0), 1.0)
    def test_camera_nunca_parada(self):
        for m in ["push", "whip", "orbit", "impact", "track"]:
            vals = [camera(t / 10, 1, m) for t in range(11)]
            self.assertGreater(len(set(vals)), 5, m)
    def test_beats(self):
        self.assertEqual(beat_grid(150, 2), [0, 0.4, 0.8, 1.2, 1.6, 2.0])
    def test_sfx_palavra(self):
        self.assertEqual(sfx_on_word([(0.1, "oi"), (0.5, "impacto")], {"impacto"}),
                         [(0.5, "impacto")])

class TestCaptions(unittest.TestCase):
    def test_legenda_safe(self):
        a = to_ass([(0, 0.4, "za"), (0.4, 0.8, "warudo"), (0.8, 1.2, "agora")])
        self.assertIn("ZA WARUDO AGORA", a)
        self.assertGreaterEqual(SAFE["bottom"], 0.22)
    def test_blocos(self):
        self.assertEqual(len(blocks([(i, i + 1, str(i)) for i in range(7)])), 3)

def beat(i, cena=None):
    return dict(start=i * 1.0, end=i * 1.0 + 1.0,
                fala=" ".join(["palavra"] * 3), cena=cena or f"cena{i}", camera="push")

class TestStory(unittest.TestCase):
    def test_plano_valido(self):
        beats = [beat(i) for i in range(32)]
        self.assertEqual(validate(beats), [])
        self.assertEqual(cuts_per_min(beats), 60.0)
    def test_gancho_tarde(self):
        beats = [beat(i + 2) for i in range(32)]
        self.assertTrue(any("frame 0" in p for p in validate(beats)))
    def test_cena_reusada(self):
        beats = [beat(i, cena="mesma") for i in range(32)]
        self.assertTrue(any("reusada" in p for p in validate(beats)))

class TestAudio(unittest.TestCase):
    def test_loudnorm_alvo(self):
        self.assertIn("I=-11.7", loudnorm_filter())
        self.assertIn("TP=-1.2", loudnorm_filter())
    def test_pausas_mortas(self):
        self.assertEqual(silence_gaps([(0, 0.4, "oi"), (1.0, 1.4, "sumiu")]), [(0.4, 1.0)])
    def test_master_cmd(self):
        cmd = master_cmd("a.mp4", "b.mp4")
        self.assertEqual(cmd[0], "ffmpeg")
        self.assertIn("copy", cmd)

if __name__ == "__main__":
    unittest.main()
