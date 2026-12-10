"""Render the web header's lucide icons (bell, help, sign out) as 72px native PNGs, tinted at runtime.

Run with resvg_py available: python apps/mobile/scripts/render-header-icons.py
"""

from pathlib import Path

import resvg_py

ICONS = {
    "bell": '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    "help": '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    "logout": '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
}

output = Path(__file__).resolve().parents[1] / "assets" / "ui"
for name, body in ICONS.items():
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24" fill="none" '
           f'stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{body}</svg>')
    (output / f"{name}.png").write_bytes(bytes(resvg_py.svg_to_bytes(svg_string=svg)))
    print(name)
