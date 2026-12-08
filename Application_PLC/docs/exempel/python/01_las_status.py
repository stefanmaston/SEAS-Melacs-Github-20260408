"""Läser status och mätvärden från Melacs7 och skriver ut dem."""

from melacs_modbus import read_bits, read_regs

status = read_bits(2, 8, 6)
namn = ["sd_ok", "logger_ok", "plc_loaded", "plc_running", "loc_loaded", "loc_running"]
print("Status:", dict(zip(namn, status)))

felkod = read_regs(4, 20, 1)[0]
print("Felkod:", felkod, "(bit1 = RTC ogiltig)" if felkod & 2 else "")

ad = read_regs(4, 0, 8)
print("AD0-AD7:", ad)
# LM35 på AD0: 10 mV per grad, 12 bit mot 3,3 V
print("AD0 som temperatur: %.1f grader" % (ad[0] * 3.3 / 4096 * 100))

klocka = read_regs(3, 202, 7)
print("Klocka: %04d-%02d-%02d %02d:%02d:%02d (veckodag %d, 0=söndag)" % tuple(klocka))

sip = read_bits(1, 32, 8)
print("SIP0-SIP7:", [int(b) for b in sip])
