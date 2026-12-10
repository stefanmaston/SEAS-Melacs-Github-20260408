# Rock 5B — OpenPLC v4 + dashboard

The instruction for the person who installs a box and needs to find the programs besides DietPi is [INSTRUCTION.md](INSTRUCTION.md).

Debian/Ubuntu/Armbian, arm64. Melacs (PIC32) is the Modbus slave. The Rock is the client and the web host. The PIC32 keeps the RTC, the datalogger and the I/O even when no PLC program is loaded.

## OpenPLC Runtime v4

```bash
git clone https://github.com/Autonomy-Logic/openplc-runtime.git
cd openplc-runtime
sudo ./install.sh
```

The runtime listens on `https://192.168.50.60:8443`. That is not a web interface. The program is written in OpenPLC Editor on a computer.

On the Rock, when the runtime is running:

```bash
sudo sh openplc/prepare-runtime.sh
```

The script places [openplc/modbus_master.json](openplc/modbus_master.json) in the runtime `conf/`. On the Rock the client goes through `melacs-modbus-proxy` on `127.0.0.1` port 1502, which alone holds the session to the PIC32 at `192.168.1.160` port 502, slave 1. For a host test on a computer the same address is `plc_host_test --serve`.

## Project on the Melacs SD card

The source is in [../sd_pack](../sd_pack). The firmware writes `README.TXT` and `MELACS.ZIP` on the SD card if the files are missing. The zip is an OpenPLC project with the whole Modbus map, the runtime address, and a program that holds the H-bridge inhibit. `MELACS.CSV` is the log and is left untouched.

Unpack the zip on a computer and open the directory in OpenPLC Editor 4. Choose OpenPLC Runtime v4 against `192.168.50.60` port 8443.

The addresses are 0-based and are listed in [../shared/register_map.json](../shared/register_map.json). Set the clock by writing `%MW2`–`%MW8` and pulsing `%MW9` to 1 for one scan.

## Dashboard

How the box is meant to be used, with local login, the licence and the SEAS web, is in [funktion.md](funktion.md).

The page runs on DietPi and starts when power returns. On site it is opened at `http://melacs.local/`. The home box is also `http://192.168.50.60/`. The office box on the Deco network is also `http://192.168.68.61/`. No tunnel and no local Vite process are needed. The page and OpenPLC share the Modbus session through `melacs-modbus-proxy` on `127.0.0.1` port 1502.

The menu labels are Översikt, I/O boards, Scada, Reglage, Logger, Cockpit and PLC editor. Översikt is the system schematic. I/O boards is the earlier overview with the system cards, status and the process picture. PLC editor is the page for users, the licence and the OpenPLC connection. Cockpit and PLC editor are shown to the administrator and to service.

## SEAS central

SEAS central is to watch every local network. The office DietPi, `192.168.68.61`, is to be adapted so that it becomes that box. Until that is done the role is shown on the home box as Lilläng SEAS, `192.168.50.60`, above the local SEAS on the same box. The home box remains the local SEAS when the office has taken over the central.

The plan for Challenger nodes in a solar field, with hectare, string, row and mesh, is in [docs/Solfalt_Challenger.md](../docs/Solfalt_Challenger.md).

The service is `melacs-dashboard.service`. It starts with DietPi and reads `MELACS_HOST` and `MELACS_PORT`. Files are in `/opt/melacs-dashboard` (`dist/`, `server/`, `shared/columns.js`).

`melacs-net.service` puts `192.168.1.10/24` on `plc0` at boot, so the Rock can reach the board at `192.168.1.160` after a restart. `plc0` sits on `eth0` and is not published as `melacs.local`. The OpenPLC container `openplc-runtime` starts with `unless-stopped`.

Install Melacs after DietPi's ordinary first start. Flash the image with Balena Etcher, finish DietPi, and run as root:

```bash
curl -fsSL https://raw.githubusercontent.com/stefanmaston/SEAS-Melacs-Github-20260408/main/Application_PLC/rock5b/melacs-install.sh | bash
```

The command fetches the latest published Melacs release and installs Node, Docker, OpenPLC Runtime, FUXA, Cockpit, the RustDesk client, the dashboard, the Modbus proxy and the datalogger. The same command is the update. If the box is already on that release, the version is printed and nothing is rebuilt. On the box it is also called `melacs-update`.

The log, passwords, licence and OpenPLC program stay in place across an update. DietPi itself is updated with `dietpi-update`.

When the source tree is already present, the services can be installed again from this directory:

```bash
./install.sh
```

The script installs the dashboard, the Modbus proxy and the datalogger as services, stops DietPi's own web server if it holds port 80, and allows TCP 80 from local networks if the firewall would otherwise block it. If `dashboard/dist` is missing, the script builds it when `npm` is available. FUXA is fetched as the image named in `versions.env`. A FUXA container that already exists is restarted and is not replaced. RustDesk is pointed at the office server, see [RustDesk.md](RustDesk.md).

Development on a computer, through a tunnel to the board:

```bash
MELACS_PORT=1506 npm run dev -- --host
```

`MELACS_MODE=sim` gives simulated data. `MELACS_HOST` is `127.0.0.1` if it is not set.

## Scada

The process picture is the Scada tab. The dashboard accepts `/fuxa` and forwards it to FUXA on `127.0.0.1` port 1881, without the `/fuxa` prefix. FUXA itself answers at the root. Do not set `BASE_PATH`. Calls to `/api` from that tab go to FUXA. The dashboard's own `/api/live`, `/api/log` and `/api/command` are unchanged.

On the Rock, reachable only from the box itself:

```bash
docker run -d --name melacs-fuxa --restart unless-stopped \
  -p 127.0.0.1:1881:1881 \
  frangoteam/fuxa:latest
```

`MELACS_FUXA_HOST` and `MELACS_FUXA_PORT` change the target. The default is `127.0.0.1` and `1881`.

## Datalogger, one copy per day

Each DietPi stores the datalog from the Melacs boards attached to that box. One board is one line in `/etc/melacs/datalogger-cards`. The source is `MELACS.BAK` in the board directory, otherwise `MELACS.CSV`. The file is copied once a day, at 00:10. The same day is not written again.

The local copy is in `/var/lib/melacs/Datalogger_backup/<board>/`. When the Kingston disk is mounted, the same file is also placed in `/media/kingston/Datalogger_backup/<dietpi>/<board>/`. More boards are more lines, for example `kort-2 /var/lib/melacs/cards/kort-2`.

The script and the timer are in `datalogger-backup/`. On the box the service is `melacs-datalogger-backup.timer`.

RustDesk IDs, addresses and the key for the office and for home are in [RustDesk.md](RustDesk.md).

## Home, USB disk

Read on 12 November 2026 on the home box `192.168.50.60`. A Toshiba DT01ACA300 of 2.7 TB in an Intenso USB 3.0 enclosure is `sda`. The system disk is still the memory card.

| Volume | UUID | Mount |
|---|---|---|
| SLM | `2b14926e-0f8e-37ce-9b2d-2f103cef17e5` | `/mnt/SLM` |
| BACKUP | `77588e6b-6cc8-3e4c-8be7-9a1a5ff0bbdc` | `/mnt/BACKUP` |

Both are journaled HFS+ and are mounted read-only. Kernel `6.18.54` has no `hfsplus` module. `6.18.60` has it. The home box now runs the vendor kernel `6.1.172`. The 300 MB EFI partition is not shared.

## The kernel locks when Node starts a program

The home box hung on Armbian's `current` kernel `6.18.60-current-rockchip64`. Radxa's official Rock 5B image uses kernel 6.1, and Armbian marks that vendor line as stable. `pin-kernel.sh` installs `linux-image-vendor-rk35xx` and blocks `current` and `edge`, so a later update cannot bring in 6.18 or a test kernel.

The network search is therefore done by `melacs-discover-scan`. The shell runs `ip`, at most eight `ping`s at a time, and `smbclient`. `discover.mjs` reads the result and speaks Modbus and HTTP itself. OpenPLC Runtime is left in its Docker container. That process was not in the lock.

`melacs-guard` touches only Melacs' own services, and at most once per half hour. Before it restarts one it drops the page cache, so the process reads the file from the memory card. The dashboard and the Modbus proxy get three restarts in ten minutes and at most half a core each. Docker, Avahi, Samba, RustDesk, Cockpit and OpenPLC look after themselves. Restarting them in a loop, replacing systemd with `daemon-reexec`, or deleting Debian's Python files, leaves broken copies of those programs in memory even though the file on the card is intact. Modbus throws away a reply that is too large instead of letting the buffer grow until the kernel starts freeing memory.

Samba follows the Kingston disk at the office, but only for the home network `192.168.50.0/24`. The shares are named SLM and BACKUP, a guest may read, and the server listens on `127.0.0.1` and `192.168.50.60` port 445. In Finder: Go → Connect to Server, `smb://guest@192.168.50.60`. The computer can also appear as DietPi in the network list. The Mac opens all such disks at login, if the box answers, through `~/Library/Application Support/DietPi/open-shares.sh`.

## OpenPLC at home after the update of 12 November 2026

The runtime entered safe mode because a compiled file in the container was corrupt: `venvs/modbus_slave/.../pymodbus/client/__pycache__/__init__.cpython-311.pyc` contained the name `AsyncModbusSeri lClient`. The source file was intact. Remove that package's `__pycache__` and run `docker restart openplc-runtime`. The program should then be RUNNING. The proxy on `127.0.0.1:1502` alone holds the session to the board. OpenPLC's own calls directly to `192.168.1.160:502` get connection reset while the proxy is in place.
