"""Bygger en lokal bild från en projektmapp, lägger den i kortet och sparar den på SD-kortet.

Exempel (kör i Application_PLC på Rocken eller datorn):
    python3 docs/exempel/python/05_ladda_lokal_bild.py sd_pack

Kortet tar bara en Modbus-session. Gå därför via proxyn på Rocken (port 1503), inte direkt mot
192.168.1.160 om Rocken är uppkopplad. Efter sparandet ligger bilden som MELACS.LOC på SD-kortet
och körs vid varje start, även utan OpenPLC.
"""

import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent.parent.parent / "tools"))

import compile_local  # noqa: E402
import melacs_modbus as mb  # noqa: E402

if len(sys.argv) != 2:
    sys.exit("Användning: 05_ladda_lokal_bild.py <projektmapp>")

bild = compile_local.compile_project(sys.argv[1])
print(len(bild), "byte")
compile_local.upload(bild, mb.HOST, mb.PORT)

status = mb.read_regs(4, 370, 1)[0]
if not status & 1:
    sys.exit("Kortet godkände inte bilden. loc_fault = %d" % mb.read_regs(4, 374, 1)[0])

mb.write_reg(400, 4)  # loc_ctrl 4: spara MELACS.LOC på SD-kortet
time.sleep(1)
print("Bilden är giltig och sparad. loc_status = 0x%04x" % mb.read_regs(4, 370, 1)[0])
