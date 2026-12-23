"""When and where everything happens in the forest creek film. Plain numpy, no Blender, so that the renderer,
the finishing pass and the sound mix all read the same clock. Metres and seconds; water level is z = 0,
the creek flows from the waterfall (y = 7.5) towards the camera (-y)."""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator

FPS, SECONDS = 24, 21
FRAMES = FPS * SECONDS
LENS, SENSOR = 30.0, 36.0
SUN = np.array([-.72, .60, .52]) / np.linalg.norm([-.72, .60, .52])  # towards the sun

# time, camera position, point it looks at
CAMERA = np.array([
    (0.0, 1.45, -4.90, 1.90, -4.2, 5.2, 5.90),
    (2.5, 1.35, -4.45, 1.84, -3.0, 6.0, 4.60),
    (5.5, 1.15, -3.50, 1.55, -0.9, 7.4, 1.35),
    (8.0, 0.98, -2.45, 1.10, -0.3, 6.6, 0.55),
    (10.2, 0.73, -1.17, 0.69, 0.60, 0.6, 0.30),
    (11.3, 0.62, -0.93, 0.61, 0.46, 0.8, 0.43),
    (12.4, 0.52, -0.68, 0.52, 0.08, 1.0, 0.14),
    (14.2, 0.27, -0.03, 0.33, 0.01, 0.58, -0.08),
    (15.6, 0.23, 0.02, 0.31, -0.01, 0.60, -0.005),
    (17.3, 0.20, 0.06, 0.31, -0.05, 0.66, 0.045),
    (19.0, 0.18, 0.09, 0.34, -0.13, 1.05, 0.21),
    (21.0, 0.16, 0.13, 0.38, -0.50, 3.2, 1.25)])
_cam = PchipInterpolator(CAMERA[:, 0], CAMERA[:, 1:])
# distance the lens is focused at
_focus = PchipInterpolator([0, 4.5, 6, 8.2, 9.5, 10.5, 11.2, 12.4, 13.8, 17.5, 18.3, 19.3, 20, 21], [11, 11, 10, 6, .75, .46, .80, 1.45, .74, .74, 1.2, 1.65, 2.6, 5])
_fstop = PchipInterpolator([0, 7, 10, 13, 17, 21], [4, 4, 5.5, 6.5, 6.5, 5])


def camera(t):
    """Position, target, focus distance and f-stop. The path is averaged over a second so that nothing ever jerks."""
    k = np.linspace(-.6, .6, 13)
    w = np.cos(k / .6 * np.pi / 2) ** 2 + 1e-6
    p = (_cam(np.clip(t + k, 0, SECONDS)) * w[:, None]).sum(0) / w.sum()
    p[:3] += .006 * np.array([np.sin(t * .9), np.sin(t * .7 + 1), np.sin(t * 1.1 + 2)])
    return p[:3], p[3:], float(_focus(t)), float(_fstop(t))


def smooth(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def creek_x(y):
    return -.5 + .35 * np.sin(.55 * y)


def creek_w(y):
    return 1.0 + .1 * np.sin(1.3 * y) + .65 * np.exp(-((y - 6.7) / 1.1) ** 2)


# ---- fish -----------------------------------------------------------------------------------------------------------
BEE_FLOWER, BUTTERFLY_FLOWER = (.82, -.80), (.68, -.38)  # where their blossoms grow
FISH = np.array([.02, .56, -.125])
FISH_YAW = np.radians(152)  # nose upstream and across, so that we see its flank
DART, BREAK, LAND = 16.75, 16.97, 17.42
ENTER = 17.33  # its nose meets the water again
_jump = CubicSpline([DART, 16.88, BREAK, 17.10, 17.22, 17.34, LAND, 17.62, 18.3],
                    [(0, -.115), (.035, -.085), (.075, -.01), (.115, .075), (.150, .110), (.185, .058), (.205, .0), (.225, -.085), (.12, -.12)],
                    bc_type="clamped")

# nose up or down in radians: it tips over steadily through the whole leap, at most about 16 degrees a frame in the air
_tip = PchipInterpolator([DART, 16.88, 16.98, 17.08, 17.20, 17.32, LAND, 17.52, 17.68, 17.9, 18.3], [0, .95, 1.12, .98, .30, -.48, -.88, -.86, -.42, 0, 0])


def fish(t):
    """Position, yaw, pitch, and how hard it is swimming."""
    ahead = np.array([np.cos(FISH_YAW), np.sin(FISH_YAW)])
    hold = np.array([.012 * np.sin(t * 1.1) + .006 * np.sin(t * 2.7), .010 * np.sin(t * .8 + 1), .005 * np.sin(t * 1.4)])
    p, yaw, pitch, effort = FISH + hold, FISH_YAW + .05 * np.sin(t * .9), .03 * np.sin(t * 1.2), 1.0
    if t >= DART:
        e = min(t, 18.3)
        s, z = _jump(e)
        p = np.array([FISH[0] + ahead[0] * s, FISH[1] + ahead[1] * s, z]) + hold * (1 - smooth(DART, DART + .15, t) * (1 - smooth(18, 19, t)))
        lean = smooth(DART, DART + .1, t) * (1 - smooth(17.55, 17.9, t))
        pitch = pitch * (1 - lean) + float(_tip(e))
        effort = 1 + 2.2 * lean
    return p, yaw, pitch, effort


# ---- dragonfly ------------------------------------------------------------------------------------------------------
SKIM = [(12.25, -.52, 1.12), (12.62, -.18, .92), (12.98, .16, .74)]  # touches the water here
_fly = np.array([
    (11.2, -2.3, 3.6, .75), (11.8, -1.15, 1.7, .22), (12.25, -.52, 1.12, .016), (12.44, -.35, 1.02, .06), (12.62, -.18, .92, .016),
    (12.80, -.01, .83, .06), (12.98, .16, .74, .016), (13.25, .46, .82, .16), (13.7, .75, 1.35, .42), (14.3, .55, 1.9, .55), (15.0, .15, 1.6, .40),
    (15.5, -.02, 1.05, .25), (15.9, -.06, .84, .20), (16.4, -.09, .74, .165), (16.72, -.125, .715, .085), (16.84, -.14, .74, .095), (16.92, -.18, .79, .15),
    (17.04, -.25, .87, .185), (17.2, -.31, .95, .215), (17.6, -.32, 1.10, .25), (18.1, -.20, 1.20, .235), (18.6, -.12, 1.25, .30),
    (19.2, -.22, 1.55, .50), (19.8, -.52, 2.05, .84), (20.4, -1.05, 2.9, 1.38), (21.2, -2.1, 4.6, 2.4)])
_fp = PchipInterpolator(_fly[:, 0], _fly[:, 1:])


def dragonfly(t):
    """Position and heading, or None while it is out of the scene."""
    if not _fly[0, 0] <= t <= _fly[-1, 0]:
        return None
    k = np.linspace(-.07, .07, 5)
    f = lambda s: _fp(np.clip(s + k, _fly[0, 0], _fly[-1, 0])).mean(0)
    p = f(t) + .004 * np.array([np.sin(t * 13), np.sin(t * 11 + 1), np.sin(t * 15 + 2)])
    # look where it is going; while hovering, face the direction averaged over a longer time
    v = f(min(t + .22, 21.2)) - f(max(t - .22, 11.2))
    yaw = np.arctan2(v[1], v[0])
    if 14.6 < t < 17.22:  # hovers side-on to us over the fish
        w = smooth(14.6, 15.3, t) * (1 - smooth(16.92, 17.22, t))
        d = (np.radians(200) - yaw + np.pi) % (2 * np.pi) - np.pi
        yaw += d * w
    pitch = np.clip(np.arctan2(v[2], np.hypot(v[0], v[1]) + .15), -.5, .7)
    return p, yaw, pitch


# ---- butterfly and bee ----------------------------------------------------------------------------------------------
LIFT = 10.9
# offsets from the blossom it rests on
_bf = CubicSpline([LIFT, 11.15, 11.5, 11.9, 12.4, 13.0, 13.8], [(0, 0, 0), (.02, .02, .03), (-.05, .08, .055), (-.10, .2, .08), (-.20, .40, .16), (-.05, .8, .42), (.3, 1.6, 1.2)], bc_type="natural")


def butterfly(t):
    """Offset from its blossom and wing angle in radians (0 = flat, pi/2 = closed above the back)."""
    if t > 13.8:
        return None
    if t < LIFT:
        a = .75 + .55 * np.sin(t * 1.9 + .6)
        return np.zeros(3), a
    off = _bf(t) + (0, 0, .012 * np.sin((t - LIFT) * 2 * np.pi * 7.3))
    return off, .35 - 1.0 * np.sin((t - LIFT) * 2 * np.pi * 7.3 + 2.2)


def bee(t):
    """Offset in the blossom's plane and heading: it works its way round the centre with small stops."""
    a = .9 * t + .5 * np.sin(1.7 * t)
    return np.array([.008 * np.cos(a), .008 * np.sin(a), .0012 * np.sin(9 * t)]), a + 2.2


# ---- rings on the water: time, x, y, height, wavelength ---------------------------------------------------------------
_nose = [fish(BREAK)[0], fish(LAND)[0]]
RINGS = [(t, x, y, .0035, .035) for t, x, y in SKIM] + [
    (BREAK, _nose[0][0], _nose[0][1], .008, .055), (ENTER, _nose[1][0], _nose[1][1], .012, .075), (ENTER + .15, _nose[1][0], _nose[1][1], .008, .06)]
SPLASH = [(BREAK, *_nose[0][:2], 150, .8), (ENTER, *_nose[1][:2], 300, 1.0)]  # time, x, y, drops, strength


if __name__ == "__main__":
    for t in np.arange(0, SECONDS + .1, 1):
        p, a, f, n = camera(t)
        print(f"{t:5.1f}", p.round(2), a.round(2), "focus", round(f, 2), "| fish", fish(t)[0].round(3), "| fly", None if dragonfly(t) is None else dragonfly(t)[0].round(2))
