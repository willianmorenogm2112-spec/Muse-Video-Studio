"""Measure palm-to-sleeve error in EP02 before camera projection."""
from unittest.mock import patch
import numpy as np
import filme_ep02_full as film
from engine_v5.character import rivals_v5 as rivals


def audit():
    solve = rivals.contact_arm
    errors = []
    def inspect(root, sleeve, rest, weight):
        elbow, wrist = solve(root, sleeve, rest, weight)
        palm = wrist + 18. * rivals.unit2(wrist - elbow)
        errors.append(float(np.linalg.norm(palm - sleeve)))
        return elbow, wrist

    film.NICO.rig.reset_temporal()
    film.CAM.reset()
    for i in range(2358, 2363):
        film.render_frame(i)
    with patch.object(rivals, "contact_arm", inspect):
        for i in range(2363, 2412):
            film.render_frame(i)
    assert len(errors) == 49
    print(f"49 frames, median {np.median(errors):.2f}, max {max(errors):.2f} local units")
    # A miss wider than the open palm radius is visible.
    assert max(errors) <= 12., "Palm misses sleeve"


if __name__ == "__main__":
    audit()
