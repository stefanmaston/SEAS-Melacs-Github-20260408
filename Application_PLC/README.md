# Application_PLC

The new, general Melacs line. **Do not touch** `Application_OEM/` — the old OEM firmware stays as it is.

| Part | Role |
|---|---|
| PIC32 (`firmware_pic32`) | Always the RTC, datalogger, I/O and Modbus slave. Runs the protect image and an optional local control image (`MELACS.LOC`). Does not run Structured Text directly. |
| Rock 5B (`rock5b`) | OpenPLC Runtime v4. The overall control is programmed in OpenPLC Editor. Installation, and where each program lives, is in [rock5b/INSTRUCTION.md](rock5b/INSTRUCTION.md). |
| Contract (`shared`) | The same Modbus/IEC registers for the firmware, OpenPLC and the dashboard. |

Without a PLC program and without manual operation the outputs are inactive: DIO off, AO0–AO2 are 0. That is an output state, not an inhibit. Manual operation from melacs.local and OpenPLC are not blocked because the protect image is missing. The logger still writes CSV with a timestamp.

## Loop

1. Read the RTCC and the inputs
2. Age the master. Missing Modbus traffic for 50 PLC scans releases it
3. Run the protect image, if a valid one is loaded. If it is missing or invalid, it adds no inhibits and does not block the outputs
4. If `safe_mode` is 0: take the OpenPLC image (or manual writes from melacs.local) for outputs it does not own while the master is fresh, lay the local image on top of the outputs it owns, and then the protect image's inhibits if a valid protect image is present
5. Otherwise (`safe_mode` 1, or no fresh master and no local image): `safe_outputs()`, so every output is inactive
6. `logger_tick()` — a sample every second, the average is stored every `log_period_s` (default 6). The row is appended. `MELACS.BAK` gets the same row at most once an hour. Safety events are written to `MELACS.SAF` and stay in a buffer until the Rock 5B acknowledges them
7. Write the physical outputs and publish Modbus

The clock is set through holding 202–208 together with `rtc_set` (209) = 1. Addresses 0–201 are unchanged.

## Time base and response (PIC32)

Timer1 gives a 1 kHz time base. The main loop has no fixed delay:

| Rate | What |
|---|---|
| Every turn | Ethernet and Modbus. A request is normally answered within a fraction of a millisecond. |
| Every 10 ms | The PLC scan above: I/O, logger, SD, clock and the register image. |
| 1 kHz, in the interrupt | Fast functions: interlocks and PID (see below). |

While the SD card programs a sector the SPI bus is released and Ethernet is served, so logging does not stop Modbus. Appending to `MELACS.CSV` takes the same time regardless of the file size; the FAT sector and the latest cluster are cached.

The log files are opened only for append. A broken last row, without a line ending, is removed when the file is opened again, so finished rows before it stay. `MELACS.BAK` has the same columns as the datalog and is extended with the latest row at most once an hour. During that write the older backup rows stay. `MELACS.SAF` is a separate file for start, protect image, master, safe mode, inhibit and interlock. The same events sit in a queue of 32 entries. The Rock 5B reads the queue, writes the row in its own `MELACS.SAF` and acknowledges holding 381. Until the acknowledgement is there the event stays in the queue, so a brief network glitch does not empty it.

The interrupt never touches the SPI bus. It uses only DIO0–DIO3, the built-in ADC (AI10–AI15) and the PWM registers. AD0–AD7 sit on SPI and are read in the PLC scan.

The ENC424J600 INT pin is not wired to the PIC32 on R3A, so Ethernet is polled.

## Fast functions, Modbus 300–339

Four interlocks and two PID channels run in the 1 kHz interrupt. The whole map is under `fast_ctrl` in [shared/register_map.json](shared/register_map.json) and in `firmware_pic32/include/fast_ctrl.h`.

- **Interlock** (holding 301–304): a DIO input that trips inhibits H1, H2 or both within a millisecond. The inhibit stays latched until it is acknowledged with holding 300 = 1 and the input has returned. It also applies in safe.
- **PID** (holding 310–319 and 320–329): feedback from AI10–AI15, output to one of the H-bridge PWM channels. That channel is then owned by the interrupt and the Modbus value in 110–113 for that channel is not used. The PID drives only when the PLC outputs are released and the bridge DIS is low. The low side of the same leg (ALI/BLI) is held off as long as the PID owns the high side. `out_max` is 0 at start.
- **Status** (input 300–303, 310–312, 320–322): tripped interlocks, tick counter, longest interrupt time in µs, output, feedback and control error.

The interlock is a fast operating function. Emergency stop, pressure switch and missing pulse sit in the hardware loop, see [docs/Sakerhetskrets.md](docs/Sakerhetskrets.md). POUs marked safety-related in the OpenPLC project run as the protect image in the PIC32 and cannot be turned off through holding 301–304. POUs marked `@MELACS LOCAL` are compiled to `MELACS.LOC` and run in the PIC32 independently of OpenPLC Runtime. They may write only the `%Q` addresses they own. The marking is done in `editor/` or OpenPLC Editor. The protect image is built with `tools/compile_protect.py`, the local one with `tools/compile_local.py`.

```bash
cd Application_PLC/editor
npm install
npm test
npm run dev
```

The editor reads the POUs in `sd_pack/` and writes the marking `@MELACS SAFETY` or `@MELACS LOCAL`. The protect image is built with `python3 tools/compile_protect.py sd_pack`. The local image is built with `python3 tools/compile_local.py sd_pack -o MELACS.LOC`. Put `MELACS.LOC` on the Melacs SD card. OpenPLC Editor on a computer is the tool for Structured Text. The display concept for two screens is in [docs/Melacs_Display_Koncept.md](docs/Melacs_Display_Koncept.md). How the board and the display are flashed, how the clock (DS1347) is set and how text is sent to the display is in [docs/Flasha_Melacs7.md](docs/Flasha_Melacs7.md).

## Build the host test (without XC32)

```bash
cd Application_PLC/firmware_pic32
make test        # unit test for the fast functions + host test
```

A Modbus TCP slave against the same map, for OpenPLC on a computer:

```bash
./build/plc_host_test --serve
```

Port 1502, slave id 1. Log file: `build/melacs_log.csv`.

## Build the PIC32 (XC32)

The board is a PIC32MX795F512L, 16 MHz crystal, 72 MHz system clock. The firmware is bare metal: the same register map, logger and safe outputs as the host test. Structured Text is compiled on a computer; the PIC32 runs bytecode (protect image and optional local image).

```bash
cd Application_PLC/firmware_pic32
make pic32
```

Result: `build/melacs_pic32.hex`. The file is not programmed into the chip.

| Function | Hardware |
|---|---|
| DIO0–DIO3 | inputs |
| DIO4–DIO7 | outputs |
| SIP0–SIP3 | four relay outputs (K1–K4). JP3=SIP0 (LED1), JP4=SIP1 (LED2), JP5=SIP2 (LED4), JP6=SIP3 (LED3) |
| SIP4–SIP7 | four analogue outputs JP7–JP10 (0 to about 10 V through a filter and an LM258), here only off or on |
| H1/H2 DIS, ALI, BLI | digital outputs |
| H1/H2 AHI, BHI | PWM, 0–65535 |
| AD0–AD7 | external converter, raw value |
| AI10–AI15 | built-in converter, raw value |
| T_BOARD | board temperature in degrees |
| P, T1, T2 | raw value from AD5, AD6 and AD7 |
| Clock | external chip on SPI |
| Log | `MELACS.CSV` on the SD card, append only |
| Backup | `MELACS.BAK`, the same columns, one new row at most once an hour |
| Safety | `MELACS.SAF` on the board and a copy on the Rock 5B. Input 350 is the oldest event, holding 381 acknowledges it |
| Helper package | `README.TXT` and `MELACS.ZIP` on the SD card, if they are missing |
| Modbus TCP | port 502, slave 1, address 192.168.1.160 |

Without a fresh master, without a valid protect image, or when `safe_mode` is not 0, the physical outputs are off. The logger still writes.
