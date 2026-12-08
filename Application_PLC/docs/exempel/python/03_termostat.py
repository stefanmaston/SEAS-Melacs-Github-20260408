"""Termostat i Python på Rocken. Samma funktion som den lokala bilden, men med flyttal.

Läser AD0 (LM35) var 5:e sekund och slår SIP1 (JP4/LED2) med hysteres.
Kör i manuellt läge, så OpenPLC lägger sig inte i. Avsluta med Ctrl+C. Reläet släpps då.
Den lokala bilden i kortet fortsätter även utan Rocken. Det gör inte det här skriptet.
"""

import time

from melacs_modbus import SIP_COIL, manual, read_regs, write_coil

SIP = 1
PA_UNDER = 20.0
AV_OVER = 22.0

manual(True)
varme = False
try:
    while True:
        raw = read_regs(4, 0, 1)[0]
        temp = raw * 3.3 / 4096 * 100
        if temp < PA_UNDER:
            varme = True
        elif temp > AV_OVER:
            varme = False
        write_coil(SIP_COIL + SIP, varme)
        print("%.1f grader, värme %s" % (temp, "på" if varme else "av"))
        time.sleep(5)
except KeyboardInterrupt:
    pass
finally:
    write_coil(SIP_COIL + SIP, False)
