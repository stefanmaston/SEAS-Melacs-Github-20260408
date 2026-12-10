# Flash the Melacs7 and the display

Finished hex files for the Melacs7 and the display are in `firmware_pic32/release/`, with checksums and flash instructions.

Notes for the next time. They apply to the MELACS7 board (PIC32MX795F512L) and the display module (PIC18F67J93).

## Build the PIC32 firmware

```
cd Application_PLC/firmware_pic32
make test          # host tests
make unit-test     # unit tests, including the display driver
make pic32         # build/melacs_pic32.hex (XC32)
```

`FW_REV` is taken from `git rev-parse --short HEAD` and is shown on the display as `Rev:`.
The makefile rebuilds `src/display.c` only when the file changes. Run `touch` on the file if a `#define` in a header changes.

## Flash the board with PICkit 3

The PICkit 3 sits on the board's programming connector. Use MPLAB X's `mdb`:

```
Device PIC32MX795F512L
Hwtool pickit3 -p 0
Program /path/to/melacs_pic32.hex
Quit
```

Run it with `/Applications/microchip/mplabx/v6.20/mplab_platform/bin/mdb.sh script.mdb`. `-p 0` means the PICkit does not power the board. The board must have its own supply.

After flashing:

1. Unplug the PICkit from the board. The board then starts by itself. You do **not** need to turn the supply off.
2. The clock should remain. See the next section.

If `mdb` says "PICkit 3 removed" or "Hardware tool selection [pickit3] not found": unplug the USB cable, wait, and plug it back in. Check with `ioreg -p IOUSB | grep -i pickit`.

## The clock (RTC DS1347)

The clock is a DS1347 with a supercapacitor as backup supply. It should survive flashing and a power loss.

* Set the clock once in the dashboard (Reglage, "Ställ efter den här datorn"). After that the chip keeps time itself.
* The firmware writes to the chip only when you set the clock (holding 202–208 with 209 = 1). Nothing is written at start.
* The bit-banging in `pic32_io.c` must give a final rising clock edge after the last data bit (`rtc_latch_last`). Otherwise the DS1347 discards the whole write. The OEM firmware solves the same thing with an extra zero byte.
* The century (register 0x13) is written separately. The burst write does not touch it, and after start the chip sits at 1970-01-01 with century 19. A time before 2000 is counted as invalid, and the board then shows 2000-01-01 and error code 2 (input register 20, bit 1).
* Error code 2 with the right time shown means the board is counting in RAM but the chip does not have a valid time. The time then disappears at every restart.

## The display

The display module has its own PIC18F67J93 with the OEM firmware. The Melacs7 sends the text, and the display draws the logo itself at start.

Shown text, one frame per data sample (1 s):

```
Rev: <git>
Comp: Dec 8 2026 12:34
Time: HH:MM:SS
Date: YYYY-MM-DD
Smpl: 0000042 *
Cycl: 00123456
Logg: 00021 OK
```

Rows 8–10 are empty spaces. They are sent anyway, so stray characters are erased. `Smpl` increases for each sample, `Cycl` is the board's scan counter, and `*` and `.` alternate for each frame.

Protocol and timing:

* Pins: ATN RC2, ACK1 RE0, ACK2 RC1, DATA0–3 RG6, RE4, RG15, RE5 (see `pin_map.h`).
* The frame starts with nibble 0 and then 10 (the start nibble). The zero makes the start take even if an earlier frame was broken in the middle of a character.
* ATN stays high for 10 ms after the last nibble (`DISPLAY_FINISH_MS`). If ATN goes low immediately, the display misses that ACK1 went low and reads a false nibble at the start of the next frame, which becomes a stray character on the screen.
* If the display does not answer within 500 ms the frame is aborted and the next attempt is made after 5 s. A display that has lost its supply therefore gets the text back within a few seconds.
* RG6 is only the display's DATA0. The RS485 node bus (UART5) is removed, see Relays below.
* The logo is drawn only when the display itself starts. There is no command to redraw it.

## Flash the display

The display is programmed through J6 with a PICkit 3. The pins on J6: 1 MCLR, 2 3V3, 3 GND, 4 PGD, 5 PGC, 6 LVP. The display is powered through J2 (pin 1 ON, pin 2 12 V, pin 3 GND). It must have supply.

* Device in `mdb`: `PIC18F67J93`.
* The device pack `PIC18F-J_DFP` version **1.2.31** is required in `~/.mchp_packs/Microchip/PIC18F-J_DFP/1.2.31`. Newer versions lack the PICkit 3. Fetch it from `https://packs.download.microchip.com/Microchip.PIC18F-J_DFP.1.2.31.atpack` and unpack it there.
* Always take a copy of the display flash first (`Read` or `ipecmd`). The copy from 2026-12-08 is in `firmware_pic32/build/backup/` (gitignored).
* The display hex is the OEM file `DispMelacs.X.Latest 07-02-2023.hex`. Its own texts (name, version, "Compiled on:", date and time) are blanked by setting the first byte of each string to 0. The logo is untouched. The character size cannot be changed without rebuilding the display firmware, and MPLAB C18 is not available.

## Local image on the SD card

`MELACS.LOC` sits in the root of the SD card and is read at start (`loc_load_sd`). An invalid or missing file gives no local execution. Build it with `python3 tools/compile_local.py sd_pack -o MELACS.LOC` and copy the file to the SD card. It can also be sent over Modbus (holding 400) and saved to the SD card with `loc_ctrl` = 4.

## Inhibits

The protect image (`MPI1`) is not required for the outputs to be controllable. A missing or invalid protect image inhibits nothing, and manual operation from melacs.local and OpenPLC go through. The protect image lives only in RAM and disappears at restart. If it is uploaded (`tools/compile_protect.py sd_pack --upload HOST PORT`) it lays its inhibits on top. Without a master and without a local image the outputs are inactive.

## Relays and SIP

Changes 3 and 4 in `MLC-2022-002_RevB` (the T3 and T2 bases moved to RA2 and RA3) are not done on the board. The T2 base (K1) remains on RF13 (pin 39, formerly UART5 TX) and the T3 base (K4) on RF12 (pin 40, formerly UART5 RX). The firmware therefore drives K1 on both RA3 and RF13 and K4 on both RA2 and RF12, and UART5 is never turned on. The RS485 node bus to the sensor nodes does not work on this board. If the wire changes are made, the RF pins (`PIN_K1B_*`, `PIN_K4B_*` in `pin_map.h`) can be removed and UART5 brought back.

SIP0–SIP3 follow the relay order on the board: SIP0 = K1 = JP3 = LED1, SIP1 = K2 = JP4 = LED2, SIP2 = K3 = JP5 = LED4, SIP3 = K4 = JP6 = LED3. K4/JP6/LED3 is driven through RF12, because RA2 switched nothing. Tried and confirmed on the board on 2026-12-08, together with JP7–JP10. SIP4–SIP7 give 0 or 10 V on JP7–JP10 with LED10–LED13.

## Manual operation (melacs.local)

OpenPLC rewrites the outputs about every 100 ms through the Modbus proxy. Under Drift on melacs.local there is the selector Manuell körning. On means the proxy answers OK to OpenPLC's writes without sending them to the board, while the page's own writes (port 1503) go through. The mode lasts only until the proxy restarts. Control: `GET/POST http://127.0.0.1:1504/manual` with `{"on":true}`.
