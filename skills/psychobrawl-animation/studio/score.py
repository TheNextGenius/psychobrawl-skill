"""Synthesize the stereo score, foley and dialogue for the working timeline."""

import wave, json
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

S = 48000
data = json.load(open("timeline.json"))
N = round(data["dur"] * S)
T = np.arange(N) / S
rng = np.random.default_rng(397)
tau = 2 * np.pi
events = []
music, fx, voice, air = [np.zeros((N, 2), np.float32) for i in range(4)]


def time(d):
    return np.arange(round(d * S)) / S


def filt(a, l, h):
    return sosfilt(butter(2, [l, h], "bandpass", fs=S, output="sos"), a)


def noise(d, l, h):
    a = filt(rng.normal(size=len(time(d))), l, h)
    return a / np.std(a)


def sample(file):
    with wave.open(file + ".wav") as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2") / 32768.0
        return resample_poly(a, S, w.getframerate())


def put(dst, at, snd, vol=1, pan=0, kind=None):
    start = round(at * S)
    d = min(len(snd), N - start)
    if start < 0 or d <= 0:
        return
    dst[start : start + d, 0] += snd[:d] * (vol * np.sqrt(1 - pan))
    dst[start : start + d, 1] += snd[:d] * (vol * np.sqrt(1 + pan))
    if kind:
        events.append((round(at, 4), kind))


def room(dst, at, a, gain, delay=0.047):
    for i in range(1, 8):
        put(dst, at + i * delay, a, gain * 0.70 ** (i - 1), (-1) ** i * 0.77)


def shift(a, val):
    return np.interp(np.arange(0, len(a) - 1, val), np.arange(len(a)), a)


def ramp(x, a, b):
    return np.clip((x - a) / (b - a), 0, 1)


def gate(x, a, b, d=0.28):
    return ramp(x, a - d, a) * ramp(x, b + d, b)


duck = np.ones(N)
for row in data["rows"]:
    who = row["speaker"]
    if not who or not row.get("take"):
        continue
    at = row["at"]
    a = filt(sample(row["take"]), 76, 15800)
    a *= min(1.25, 0.112 / np.mean(a * a) ** 0.5)
    if who == "g":
        a = filt(a, 230, 7400)
        h = noise(len(a) / S, 2000, 11040)
        a = a + 0.16 * h * np.abs(a)
        room(air, at, a, 0.145, 0.084)
        if row["id"] != "close":
            put(air, at + 0.024, shift(a, 0.853), 0.141, 0.51)
            put(air, at - 0.052, shift(a, 1.068), 0.094, -0.51)
        else:
            a = filt(a, 356, 5180) * 1.12
        put(air, at - 0.11, a[::-1], 0.045, -0.4)
    elif who == "m":
        a = filt(a, 106, 10800)
        room(air, at, a, 0.105, 0.062)
    elif who == "j":
        a = filt(a, 246, 3600) * 1.07
        room(air, at, a, 0.18, 0.043)
    elif who == "b":
        room(air, at, a, 0.12, 0.052)
    else:
        room(air, at, a, 0.038, 0.028)
    put(
        voice,
        at,
        a,
        1.02,
        -0.25 if who in ["g", "j"] else 0.2 if who == "b" else 0,
        row["id"],
    )
    duck *= 1 - 0.54 * gate(T, at, at + len(a) / S, 0.125)
# Matching knocks with independent resonances for a wooden door and a hollow wall.
lookup = {r["id"]: r for r in data["rows"]}
knocks = [(r["id"], r["start"] + tap) for r in data["rows"] for tap in r["taps"]]
for j, (scene, raw) in enumerate(knocks):
    at = round(raw * 60) / 60
    door = scene in ("order", "knock", "fast") or lookup[scene].get("shot") == "door"
    reply = (
        scene in ("third", "beat", "reply", "mine", "response")
        or (scene == "adult" and j == 8)
        or (not data["episode"] and lookup[scene].get("side", 1) == 1)
    )
    loud = not door
    x = time(0.455)
    f = 113 if door else 169
    r = f * (1 + rng.uniform(-0.027, 0.027))
    a = sum(
        v * np.sin(tau * r * m * x) * np.exp(-x * k)
        for m, v, k in [
            (1, 0.75, 22),
            (1.84, 0.68, 34),
            (2.7, 0.33, 47),
            (4.42, 0.22, 70),
            (7.01, 0.23, 105),
        ]
    )
    a += 0.58 * noise(0.455, 260, 1700) * np.exp(-82 * x) + 0.26 * noise(
        0.455, 1600, 6400
    ) * np.exp(-232 * x)
    a = np.tanh(a * 1.57) * ramp(x, 0, 0.0008)
    p = 0 if door or scene == "beat" else 0.37 if reply else -0.37
    gain = 0.236 if loud else 0.162
    if scene == "adult":
        gain = 0.13
    put(fx, at, a, gain, p, "door" if door else "reply" if reply else "wall")
    room(fx, at, a, gain * 0.14, 0.034 if door else 0.027)
    if door:
        for dt in (0.019, 0.06):
            l = time(0.09)
            put(
                fx,
                at + dt,
                (np.sin(3527 * l * tau) + 0.63 * np.sin(1955 * l * tau))
                * np.exp(-68 * l)
                * ramp(l, 0, 0.001),
                0.034,
                0.3,
            )
# Rain accelerates during the approach and fades out around the last answer.
for j in range(int(data["dur"] / 10) + 1):
    d = 10.55
    x = time(d)
    for p in [-0.78, 0.78]:
        a = noise(d, 900, 6900) * 0.0029 + noise(d, 180, 680) * 0.0043
        put(air, j * 10, a * gate(x, 0.55, 10, 0.55), 1, p)
for i in range(int(data["dur"] * 5)):
    at = rng.uniform(0, data["dur"])
    x = time(0.055)
    freq = rng.uniform(800, 2600)
    put(
        air,
        at,
        np.sin(tau * freq * x) * np.exp(-97 * x) * ramp(x, 0, 0.002),
        rng.uniform(0.0015, 0.009),
        float(rng.uniform(-0.86, 0.86)),
    )


def thump(at, f=55, vol=0.09):
    x = time(0.41)
    put(
        music,
        at,
        (
            np.sin(tau * (x * f + 2.22 * (1 - np.exp(-x * 43))))
            + 0.34 * np.sin(tau * (f * 2 * x))
        )
        * np.exp(-x * 15)
        * ramp(x, 0, 0.003),
        vol,
    )


def tone(f, d, decay=2.8):
    x = time(d)
    a = sum(
        np.sin(tau * f * v * x) * w
        for v, w in [(1, 0.91), (2.002, 0.28), (2.981, 0.155), (4.09, 0.07)]
    )
    return a * np.exp(-decay * x) * ramp(x, 0, 0.022) * ramp(x, d, d - 0.2)


# Locked film cues reference absolute times. Editable stories generate a new bed.
if data["episode"] == 1:
    for at in [2.85, 8.76, 20.92, 29.45, 33.4, 36.6, 46.1, 52.63, 59.5, 65.43]:
        x = time(2.4)
        rumble = (
            (0.33 * noise(2.4, 35, 102) + 0.16 * noise(2.4, 112, 210))
            * np.exp(-1.8 * x)
            * ramp(x, 0, 0.027)
            * ramp(x, 2.4, 1.9)
        )
        put(air, at, rumble, 0.118, -0.2, "thunder")
    for a, b, n in [(15.85, 17.727, 4), (46.23, 49, 5)]:
        for k in range(n):
            at = a + (k + 0.56) * (b - a) / n
            x = time(0.26)
            s = (
                (
                    0.17 * noise(0.26, 90, 560)
                    + 0.05 * noise(0.26, 1150, 3550)
                    + 0.14 * np.sin(tau * 89 * x)
                )
                * np.exp(-22 * x)
                * ramp(x, 0, 0.005)
            )
            put(fx, at, s, 0.59, 0.21 * (-1) ** k, "floorboard")
            room(fx, at, s, 0.041)
    x = time(0.8)
    put(
        fx,
        8.76,
        (
            np.sin(tau * (429 * x + 705 * x * x))
            + 0.48 * np.sin(tau * (1052 * x + 2106 * x * x))
        )
        * np.exp(-x * 26)
        * ramp(x, 0, 0.002),
        0.079,
        0,
        "drop",
    )
    for at in (18.47, 19.61, 60.28):
        x = time(0.23)
        put(
            fx,
            at,
            (0.055 * np.sin(tau * 1157 * x) + 0.076 * noise(0.23, 750, 3800))
            * np.exp(-x * 53)
            * ramp(x, 0, 0.001),
            0.57,
            0.25,
            "click",
        )
    for at in (
        10.89,
        18.61,
        20.27,
        34.85,
        39.44,
        45.31,
        47.86,
        55.77,
        59.3,
        61.18,
        64.39,
    ):
        x = time(0.61)
        put(
            air,
            at,
            noise(0.61, 598, 2680) * np.sin(np.pi * x / 0.61) ** 2,
            0.014,
            0.21,
            "breath",
        )
    B = 60 / 132
    # A music-box melody returns a semitone low after the childhood scene.
    for j, at in enumerate(np.arange(0.105, 66.67, B / 2)):
        busy = (
            at < 12.28
            or 15.79 < at < 20.68
            or 29.42 < at < 38.53
            or 44.84 < at < 49.26
            or 52.71 < at < 57.53
        )
        if busy:
            if j % 4 == 0 or j % 8 == 5:
                thump(at, 46, 0.104)
                put(
                    music,
                    at,
                    tone([73.416, 69.3, 65.41, 55][(j // 8) % 4], 0.84),
                    0.045,
                )
            if j % 4 == 2:
                x = time(0.12)
                put(
                    music,
                    at,
                    noise(0.12, 1200, 8750) * np.exp(-45 * x) * ramp(x, 0, 0.002),
                    0.022,
                    -0.32,
                )
            if j % 2:
                x = time(0.074)
                put(
                    music,
                    at,
                    noise(0.074, 6000, 12000) * np.exp(-67 * x) * ramp(x, 0, 0.002),
                    0.014,
                    0.4,
                )
            if j % 2 == 0:
                s = tone(
                    [293.66, 220, 311.13, 220, 146.83, 220, 311.13, 164.81][j // 2 % 8],
                    0.92,
                    4.1,
                )
                put(music, at, s, 0.023, 0.27 * (-1) ** (j // 2))
    for at, low in [
        (3.21, 1),
        (6.84, 1),
        (10.21, 1),
        (21.1, 0),
        (24.00, 0),
        (27.57, 0),
        (31.04, 1),
        (34.20, 1),
        (46.16, 1),
        (53.0, 1),
        (56.15, 1),
        (65.65, 1),
    ]:
        for i, dt in enumerate([0, 0.47, 1.35]):
            s = tone([587.33, 440, 659.25][i] * (0.944 if low else 1), 2.46, 2.1)
            put(music, at + dt, s, 0.029, (-1) ** i * 0.29)
            room(music, at + dt, s, 0.008, 0.118)
    for start, end, f in [
        (0, 12.43, 55),
        (12.32, 20.85, 51.91),
        (21.14, 29.21, 73.42),
        (29.43, 38.75, 49.0),
        (38.74, 46, 58.27),
        (45.9, 50.36, 51.91),
        (50.4, 58.1, 55),
        (59.24, 64.09, 65.41),
    ]:
        x = time(end - start)
        for pan in [-0.7, 0.7]:
            chord = sum(
                v
                * np.sin(
                    tau * (x * m * f * (1 + 0.002 * pan) + 0.041 * np.sin(x * 8 + pan))
                )
                for m, v in [
                    (1.001, 0.76),
                    (1.5, 0.51),
                    (2, 0.44),
                    (3.01, 0.35),
                    (4.005, 0.23),
                ]
            )
            put(
                music, start, chord * gate(x, 0.46, end - start - 0.5, 0.44), 0.024, pan
            )
    for at in [
        2.85,
        9.12,
        19.05,
        21.05,
        29.45,
        33.4,
        36.65,
        42.55,
        46.1,
        52.65,
        59.4,
        65.43,
    ]:
        x = time(0.69)
        put(
            fx,
            at - 0.65,
            noise(0.69, 200, 2750) * ramp(x, 0, 0.65) ** 3 * ramp(x, 0.69, 0.65),
            0.03,
            0.09,
            "transition",
        )
    for a in [
        13.06,
        19.52,
        35.46,
        38.04,
        40.86,
        45.19,
        47.93,
        51.94,
        54.94,
        56.62,
        60.83,
        63.99,
    ]:
        thump(a, 67, 0.052)
        thump(a + 0.156, 65, 0.032)
    # Pull all other sound down just before the final reveal.
    space = 1 - 0.94 * gate(T, 63.96, 65.28, 0.21)
    music *= space[:, None]
    air *= space[:, None]
    x = time(2.36)
    sting = sum(
        np.sin(tau * (f * x - 1.6 * x * x)) for f in [48, 96, 147, 209, 309, 812, 829]
    )
    a = (
        np.tanh(sting * 0.53 + noise(2.36, 420, 5000) * 0.31)
        * np.exp(-x * 1.41)
        * ramp(x, 0, 0.026)
    )
    put(fx, 65.404, a, 0.247, 0, "sting")
    room(fx, 65.404, a, 0.041, 0.091)
elif data["episode"] == 2:
    row = {r["id"]: r["start"] for r in data["rows"]}
    for at in [
        0.02,
        6.63,
        13.66,
        23.4,
        27.32,
        30.52,
        38.44,
        43.86,
        46.80,
        52.8,
        59.1,
        68.28,
        78.51,
        84.9,
    ]:
        x = time(2.3)
        a = (
            (0.37 * noise(2.3, 34, 92) + 0.13 * noise(2.3, 90, 224))
            * np.exp(-1.9 * x)
            * ramp(x, 0, 0.04)
            * ramp(x, 2.3, 1.9)
        )
        put(air, at, a, 0.12, -0.1, "thunder")
    for st, a, b, n in [
        ("turn", 0.02, 2.29, 6),
        ("turn", 0.05, 1.04, 2),
        ("walk", 0.06, 2.52, 4),
        ("third", 0.17, 1.39, 2),
        ("left", 0.15, 2.28, 2),
        ("memory", 0.04, 2.34, 4),
    ]:
        for k in range(n):
            at = row[st] + a + (k + 0.94) * (b - a) / n
            x = time(0.29)
            s = (
                (
                    0.18 * noise(0.29, 90, 560)
                    + 0.052 * noise(0.29, 1150, 3550)
                    + 0.12 * np.sin(tau * 103 * x)
                )
                * np.exp(-23 * x)
                * ramp(x, 0, 0.004)
            )
            put(fx, at, s, 0.55, 0.22 * (-1) ** k, "step")
            room(fx, at, s, 0.065)
    # The same family of music-box notes as the first film, trapped in a call loop.
    for st in [6.7, 8.42, 10.17, 12.07, 14.12, 19.23, 20.94]:
        for i, f in enumerate([587.33, 440, 659.25, 880, 659.25]):
            at = st + i * 0.126
            a = tone(f * 1.01, 0.55, 6.37)
            put(fx, at, a, 0.054, 0.18, "ringtone")
            room(air, at, a, 0.007)
        for dt in (0, 0.36):
            x = time(0.256)
            buzz = gate(x, 0.019, 0.224, 0.019) * np.tanh(
                2.6 * np.sin(tau * x * 137) + 0.4 * np.sin(tau * x * 288)
            )
            put(fx, st + dt, buzz, 0.051, 0.22, "buzz")
    for at in [22.408, 61.51, 62.34, 62.93, 63.46]:
        x = time(0.25)
        s = (
            (0.12 * np.sin(tau * x * 199) + 0.089 * noise(0.25, 275, 3889))
            * np.exp(-31 * x)
            * ramp(x, 0, 0.002)
        )
        put(fx, at, s, 0.94 if at > 62 else 0.46, -0.12, "door" if at > 62 else "click")
    put(fx, 22.432, tone(875, 0.2, 8), 0.04)
    # wet stain and suspended drops
    for at in [
        13.7,
        28.31,
        28.88,
        29.41,
        46.51,
        47.9,
        50.12,
        67.43,
        78.79,
        80.58,
        81.23,
    ]:
        x = time(0.35)
        a = np.sin(tau * (352 * x + 1754 * x * x)) + 0.33 * np.sin(
            tau * (732 * x + 3960 * x * x)
        )
        put(fx, at, a * np.exp(-x * 32) * ramp(x, 0, 0.002), 0.071, -0.18, "drop")
    for at in [
        1.43,
        5.18,
        8.35,
        15.05,
        18.88,
        23.50,
        29.8,
        31.5,
        35.84,
        39.63,
        42.27,
        48.82,
        51.78,
        54.32,
        57.99,
        64.11,
        69.88,
        73.52,
        76.66,
        82.31,
    ]:
        x = time(0.65)
        put(
            air,
            at,
            noise(0.65, 523, 2680) * np.sin(np.pi * x / 0.65) ** 2,
            0.013,
            0.26,
            "breath",
        )
    for at in [
        6.62,
        9.25,
        13.65,
        16.01,
        21.21,
        23.82,
        27.23,
        30.51,
        38.17,
        41.82,
        43.86,
        45.25,
        46.89,
        52.7,
        59.1,
        62.2,
        67.04,
        68.28,
        77.12,
        84.86,
    ]:
        x = time(0.61)
        put(
            fx,
            at - 0.60,
            noise(0.61, 158, 3020) * ramp(x, 0, 0.58) ** 3 * ramp(x, 0.61, 0.58),
            0.036,
            0.04,
            "whoosh",
        )
    # Portal and broken phone
    for at, d in [(27.75, 1.41), (43.771, 1.93), (78.51, 1.38), (84.475, 1.05)]:
        x = time(d)
        a = noise(d, 98, 343) * np.sin(31 * x) ** 6 + 0.42 * noise(d, 679, 1194) * (
            np.cos(84 * x) ** 10
        )
        put(
            fx,
            at,
            a * gate(x, 0.12, d - 0.28, 0.12),
            0.036 if at < 40 else 0.102,
            -0.26,
            "fracture",
        )
        for i in range(18):
            x = time(0.085)
            a = noise(0.085, 451, 6147) * np.exp(-84 * x)
            put(
                fx,
                at + rng.uniform(0, d),
                a,
                0.027 if at < 40 else 0.056,
                float(rng.uniform(-0.71, 0.74)),
            )
    for at, vol in [(44.566, 0.19), (44.71, 0.07), (44.81, 0.03)]:
        x = time(0.17)
        s = (noise(0.17, 630, 5400) + np.sin(tau * x * 646)) * np.exp(-45 * x)
        put(fx, at, s, vol, 0.17, "glass")
    for at in [43.83, 45.17, 78.5, 84.85]:
        x = time(2.17)
        sting = sum(
            np.sin(tau * (f * x - 1.75 * x * x))
            for f in [48, 96, 147, 209, 309, 812, 829]
        )
        a = (
            np.tanh(sting * 0.53 + noise(2.17, 420, 5000) * 0.24)
            * np.exp(-x * 1.62)
            * ramp(x, 0, 0.026)
        )
        put(fx, at, a, 0.145 if at != 78.5 else 0.103, 0, "sting")
        room(fx, at, a, 0.026, 0.091)
    x = time(1.32)
    put(
        fx,
        44.37,
        (np.sin(tau * (316 * x - 80 * x * x)) + 0.4 * noise(1.32, 762, 1547))
        * gate(x, 0.19, 1.08, 0.18),
        0.042,
        0.23,
        "pull",
    )
    x = time(0.43)
    put(
        fx,
        45.927,
        noise(0.43, 122, 601) * np.exp(-14 * x) * ramp(x, 0, 0.028),
        0.086,
        0,
        "cloth",
    )
    # Accelerating clock / hand against the bedroom door
    for i in range(23):
        x = time(0.11)
        a = (
            noise(0.11, 1720, 7930) * 0.52 + np.sin(tau * x * (1870 if i % 2 else 1520))
        ) * np.exp(-95 * x)
        put(fx, 59.12 + 9.016 * (1 - (1 - i / 23) ** 1.86), a, 0.061, -0.25, "clock")
    B = 60 / 144
    for j, at in enumerate(np.arange(0.07, 85.54, B / 2)):
        busy = (
            at < 6.51
            or 11.64 < at < 17.31
            or 19.01 < at < 23.52
            or 27.28 < at < 37.8
            or 40.5 < at < 42.7
            or 44 < at < 50.2
            or 55.3 < at < 68.12
            or 73.45 < at < 77.1
        )
        if busy:
            if j % 4 == 0 or j % 8 == 5:
                thump(at, 47, 0.119)
                put(
                    music,
                    at,
                    tone([73.416, 69.3, 65.41, 55][(j // 8) % 4], 0.92),
                    0.048,
                )
            if j % 4 == 2:
                x = time(0.13)
                put(
                    music,
                    at,
                    noise(0.13, 740, 8300) * np.exp(-38 * x) * ramp(x, 0, 0.003),
                    0.024,
                    -0.32,
                )
            if j % 2:
                x = time(0.093)
                put(
                    music,
                    at,
                    noise(0.093, 5800, 12000) * np.exp(-70 * x) * ramp(x, 0, 0.002),
                    0.013,
                    0.4,
                )
            if j % 2 == 0 or 63 < at < 68:
                s = tone(
                    [146.83, 220, 293.66, 155.56, 220, 293.66, 164.81, 155.56][
                        j // 2 % 8
                    ],
                    0.92,
                    4.1,
                )
                put(music, at, s, 0.026, 0.28 * (-1) ** (j // 2))
    for at in [
        0.14,
        3.59,
        15.15,
        23.82,
        27.38,
        30.76,
        34.19,
        36.22,
        41.1,
        46.92,
        50.1,
        53.53,
        56.84,
        59.1,
        64.64,
        68.39,
        74.02,
        80.35,
    ]:
        for i, dt in enumerate([0, 0.43, 1.37]):
            s = tone(
                [587.33, 440, 659.25][i] * (0.944 if at < 59 or at > 68.3 else 1),
                2.46,
                2.1,
            )
            put(music, at + dt, s, 0.026, (-1) ** i * 0.29)
            room(music, at + dt, s, 0.008, 0.118)
    for start, end, f in [
        (0, 6.66, 55),
        (6.55, 13.63, 51.91),
        (13.58, 23.4, 49),
        (23.46, 27.24, 55),
        (27.13, 38, 51.91),
        (39.17, 45.01, 58.27),
        (46.77, 52.25, 49),
        (53.08, 59.12, 55),
        (59.0, 68.27, 73.42),
        (68.2, 72.55, 55),
        (73.1, 77.23, 51.91),
        (78.49, 84.39, 46.25),
    ]:
        x = time(end - start)
        for pan in [-0.7, 0.7]:
            chord = sum(
                v
                * np.sin(
                    tau * (x * m * f * (1 + 0.002 * pan) + 0.041 * np.sin(x * 8 + pan))
                )
                for m, v in [
                    (1.001, 0.76),
                    (1.5, 0.51),
                    (2, 0.44),
                    (3.01, 0.35),
                    (4.005, 0.23),
                ]
            )
            put(
                music, start, chord * gate(x, 0.46, end - start - 0.5, 0.44), 0.026, pan
            )
    for a in [
        25,
        32.48,
        37.21,
        39.86,
        40.84,
        42.11,
        48.65,
        51.61,
        54,
        58.31,
        61.22,
        64.04,
        65.38,
        66.42,
        67.37,
        69.8,
        70.82,
        71.7,
        73.8,
        74.54,
        75.21,
        75.82,
        76.4,
        76.96,
        78.5,
        80.1,
        81.36,
        82.47,
    ]:
        thump(a, 68, 0.082 if a < 68 else 0.135)
        thump(a + 0.156, 67, 0.06)
    space = (1 - 0.96 * gate(T, 77.22, 78.48, 0.14)) * (
        1 - 0.86 * gate(T, 82.97, 84.38, 0.24)
    )
    music *= space[:, None]
    air *= space[:, None]
else:
    beat = 60 / data["bpm"]
    for j, at in enumerate(np.arange(0.04, data["dur"], beat / 2)):
        if any(abs(at - tap) < 0.19 for _, tap in knocks):
            continue
        if j % 4 == 0:
            thump(at, 49, 0.113)
            put(music, at, tone([73.416, 69.3, 65.41, 55][(j // 8) % 4], 1.32), 0.058)
        if j % 2:
            x = time(0.08)
            put(
                music,
                at,
                noise(0.08, 4400, 10100) * np.exp(-52 * x) * ramp(x, 0, 0.002),
                0.015,
                -0.36,
            )
        else:
            put(
                music,
                at,
                tone(
                    [293.66, 220, 311.13, 220, 146.83, 220, 311.13, 164.81][j // 2 % 8],
                    0.96,
                ),
                0.03,
                0.25 * (-1) ** (j // 2),
            )
    for r in data["rows"]:
        if r["shot"] in ("walk", "reveal"):
            steps = 4 if r["shot"] == "walk" else 3
            a, b = (
                (0.08, r["duration"] - 0.2)
                if steps == 4
                else (0.05, 0.81 * r["duration"])
            )
            for j in range(steps):
                at = r["start"] + a + (j + 1) * (b - a) / steps
                x = time(0.28)
                put(
                    fx,
                    at,
                    noise(0.28, 78, 535) * np.exp(-24 * x) * ramp(x, 0, 0.003),
                    0.1,
                    0.18 * (-1) ** j,
                    "step",
                )
        if r["shot"] == "reveal":
            x = time(1.68)
            put(
                fx,
                r["start"] + 0.46 * r["duration"],
                (noise(1.68, 35, 146) + 0.3 * noise(1.68, 170, 1100))
                * np.exp(-2.6 * x)
                * ramp(x, 0, 0.04),
                0.077,
                0,
                "sting",
            )
y = voice + air + music * duck[:, None] + fx * (0.63 + 0.37 * duck[:, None])
y *= np.minimum(ramp(T, 0, 0.07), ramp(T, data["dur"], data["dur"] - 0.63))[:, None]
with wave.open("mix.wav", "wb") as f:
    f.setparams((2, 2, S, 0, "NONE", ""))
    f.writeframes((np.tanh(y) * 32000).astype("<i2").tobytes())
Path("events.json").write_text(json.dumps(sorted(events), indent=2))
print("Duration", len(y) / S, "Knocks", len(knocks), "Events", len(events))
