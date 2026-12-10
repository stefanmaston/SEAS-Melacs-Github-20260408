Melacs SEAS — OpenPLC project

Unpack MELACS.ZIP on a computer. Open the directory in OpenPLC Editor 4.
The editor is a program on the computer. It is not a page in the browser.

Runtime on the Rock 5B
  Address melacs.local
  Port 8443, https
  Choose OpenPLC Runtime v4. The editor asks for the runtime account.

Melacs is the Modbus slave
  192.168.1.160 port 502, slave 1
  The map in the editor is devices/remote/Melacs.json
  The same map for the runtime is in runtime/modbus_master.json
  The register names are in register_map.json

The program main holds H1_DIS and H2_DIS at TRUE.
TRUE means the H-bridges JP18 and JP19 are off.
Release the inhibit only when the drive should be on.

The board leaves the physical outputs inactive until a master has written
within the last 50 PLC scans and safe_mode (%MW0) is 0. A protect image
is not required. If a valid one is present in the PIC32, it lays its
inhibits on top. 1 in safe_mode means inactive outputs.

Safety-related POU
  Tick the Melacs protect marking (Application_PLC/editor).
  The mark is the comment (* @MELACS SAFETY *) at the top of the POU file
  and the name in project.json under melacs.safetyRelated.
  guard is marked. main is ordinary control towards OpenPLC Runtime.
  Build the image with tools/compile_protect.py and put it in the PIC32
  with --upload. The image can only inhibit outputs.
  Emergency stop and the pressure switch are hard-wired, see docs/Sakerhetskrets.md.

Local control POU
  The mark is (* @MELACS LOCAL *). local is an LM35 thermostat on AD0
  that closes SIP1 (electric heat) below 20 °C and releases it above 22 °C.
  Build with python3 tools/compile_local.py sd_pack -o MELACS.LOC
  and put MELACS.LOC on this board. The PIC32 runs it at start,
  even without OpenPLC Runtime. OpenPLC must not write the outputs
  the local POU owns; the other outputs are unchanged.

MELACS.LOC is the local control image. If the file is missing, no local POU runs.
MELACS.CSV on this board is the datalog. New rows are appended. Leave the file in place.
MELACS.BAK is the same log with one new row at most once an hour. That file is not replaced.
MELACS.SAF is safety events. The Rock 5B fetches them and acknowledges them, so a network glitch does not drop them.
README.TXT and MELACS.ZIP are written only if they are missing.
Delete the zip and restart the board if the package should be written again.
