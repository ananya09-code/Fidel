"""Rasterize the exact Noel vector from the current web onboarding for Expo Image."""

from pathlib import Path
import re
import subprocess

root = Path(__file__).resolve().parents[3]
# Pinned from origin/main f441b1d7 so the mobile guide survives reference checkout cleanup.
source = (root / "apps/mobile/assets/noel/NoelGuide.web-source.txt").read_text(encoding="utf-8")
svg = source[source.index("<svg ") : source.index("</svg>") + len("</svg>")]
svg = re.sub(r' className=\{`[^`]+`\}', "", svg)
svg = re.sub(r' className="[^"]+"', "", svg)
svg = svg.replace(' role="img" aria-label="Noel, your friendly book guide"', "")
svg = svg.replace(' fill="none"', ' fill="none"', 1)
svg = svg.replace('viewBox="0 0 280 278"', 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 278" width="560" height="556"')
svg = svg.replace('fill="currentColor"', 'fill="#173b30"')
svg = svg.replace('strokeWidth=', 'stroke-width=').replace('strokeLinecap=', 'stroke-linecap=')
mouths = [
    "M126 151c7 8 21 8 28 0", "M130 153c6 3 15 3 21 0",
    "M126 146c5 17 24 17 29 0", "M125 148c7 11 23 11 30 0",
    "M128 151c9 5 17 5 26 0", "M125 146c6 17 24 17 31 0",
]
out = root / "apps/mobile/assets/noel"
out.mkdir(parents=True, exist_ok=True)
for step, mouth in enumerate(mouths):
    gaze = -4 if step == 1 else 3 if step == 4 else 0
    frame = svg.replace('d={mouth}', f'd="{mouth}"')
    frame = frame.replace('cx={114 + gaze}', f'cx="{114 + gaze}"')
    frame = frame.replace('cx={172 + gaze}', f'cx="{172 + gaze}"')
    frame = frame.replace('cx={116 + gaze}', f'cx="{116 + gaze}"')
    frame = frame.replace('cx={174 + gaze}', f'cx="{174 + gaze}"')
    frame = frame.replace('strokeWidth="', 'stroke-width="').replace('strokeLinecap="', 'stroke-linecap="')
    variants = {
        "": frame,
        "-wave": frame.replace('d="M208 157c18-3 27-14 30-26"', 'transform="rotate(-13 207 156)" d="M208 157c18-3 27-14 30-26"')
            .replace('cx="239" cy="128"', 'transform="rotate(-13 207 156)" cx="239" cy="128"'),
        "-blink": frame.replace('height="48" rx="18"', 'height="7" rx="3"').replace('y="88"', 'y="111"')
            .replace('r="8" fill="#173b30"', 'r="0" fill="#173b30"')
            .replace('r="2.5" fill="white"', 'r="0" fill="white"'),
    }
    edge = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
    for suffix, content in variants.items():
        source_file = out / f"noel-{step}{suffix}.svg"
        source_file.write_text(content, encoding="utf-8")
        capture = out / f"noel-{step}{suffix}-capture.png"
        subprocess.run([str(edge), "--headless", "--disable-gpu", "--no-sandbox",
                        f"--user-data-dir={root / '.mobile-test-tools/edge-noel'}",
                        "--hide-scrollbars", f"--screenshot={capture}", "--window-size=560,556",
                        source_file.as_uri()], check=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(capture),
                        "-vf", "colorkey=white:0.015:0", "-frames:v", "1", "-pix_fmt", "rgba",
                        str(out / f"noel-{step}{suffix}.png")], check=True)
        capture.unlink()
        source_file.unlink()
