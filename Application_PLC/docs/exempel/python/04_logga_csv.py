"""Loggar AD0-AD3 och DIO0-DIO3 till en CSV-fil på Rocken var 10:e sekund."""

import csv
import time
from datetime import datetime

from melacs_modbus import read_bits, read_regs

with open("melacs_logg.csv", "a", newline="") as fil:
    skriv = csv.writer(fil)
    if fil.tell() == 0:
        skriv.writerow(["tid", "AD0", "AD1", "AD2", "AD3", "DIO0", "DIO1", "DIO2", "DIO3"])
    while True:
        ad = read_regs(4, 0, 4)
        dio = [int(b) for b in read_bits(2, 0, 4)]
        skriv.writerow([datetime.now().isoformat(timespec="seconds")] + ad + dio)
        fil.flush()
        time.sleep(10)
