"""Slår ett relä på eller av. Exempel: python3 02_styr_rele.py 0 på

SIP0 = JP3/LED1, SIP1 = JP4/LED2, SIP2 = JP5/LED4, SIP3 = JP6/LED3.
OpenPLC skriver om utgångarna var 100:e ms, så slå på manuell körning först.
Skriptet gör det och lämnar det som det var när det är klart.
"""

import sys

from melacs_modbus import SIP_COIL, manual, read_bits, write_coil

if len(sys.argv) != 3 or sys.argv[1] not in "01234567" or sys.argv[2] not in ("på", "av"):
    sys.exit("Användning: 02_styr_rele.py <SIP 0-7> <på|av>")

nr = int(sys.argv[1])
tidigare = manual()
manual(True)
try:
    write_coil(SIP_COIL + nr, sys.argv[2] == "på")
    print("SIP%d är nu %s" % (nr, "på" if read_bits(1, SIP_COIL + nr, 1)[0] else "av"))
finally:
    if not tidigare:
        print("Manuellt läge lämnas på så att reläet blir kvar. Stäng av det på melacs.local när du är klar.")
