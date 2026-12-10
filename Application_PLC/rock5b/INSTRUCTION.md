# Melacs SEAS PLC — instruction

DietPi is the operating system on the Rock 5B. Melacs is the software added after DietPi has finished its first start. This page is for the person who installs a box and then needs to find each program.

The start address is the same at every site:

```text
http://melacs.local/
```

That name works on the same switch and the same VLAN as the box. The installer does not set a fixed number. When it finishes it also prints the address the router gave the box, for example `http://192.168.50.60/`. That number belongs to the site, not to the system. Reserve it in the router if it should stay put.

The Melacs7 board is not the web page. It is always `192.168.1.160`.

The versions below are the ones in `versions.env` on this branch. The command from GitHub fetches the latest published release, not unreleased commits. On 10 December 2026 the published release is `v1.0.0`. A newer branch is installed only after it is published as a release.

## What you need

- A Rock 5B with DietPi on the SD card.
- An Ethernet cable to a switch that is connected to a router. The router must hand out addresses with DHCP.
- Internet through that router the first time. DietPi fetches its own updates, and Melacs fetches Node, Docker, OpenPLC, FUXA and RustDesk.
- A Melacs7 on the same switch and the same VLAN. Client isolation on the switch must be off. The board must not sit behind its own router.
- A computer on the same network, to open the page.
- The site network must not be `192.168.1.0/24`. That network belongs to the board. Many home routers use it. Change the site LAN first, for example to `192.168.50.0/24`, and then run the installer.

One box is named `melacs`. If a box with that name is already on the same network, give the new one a site name during installation. Two Melacs7 boards on the same switch collide, because both are `192.168.1.160`. One board per switch.

## 1. DietPi

Flash DietPi for the Rock 5B with Balena Etcher. Start the box with the cable in the switch and finish the first start.

The first start runs DietPi-Update. It tests the internet with `ping 9.9.9.9`. `Network is unreachable` means the box has no route out. A switch without a router gives neither an address nor a route. Connect the switch to a router that has internet, then choose **Retry**.

Log in as `root`. On a new DietPi the password is `dietpi` until the first start changes it. When Melacs is installed, `root` is set to `seas`, unless an earlier Melacs installation already did that.

## 2. Install from GitHub

On the box, as root, after DietPi answers on the network:

```bash
curl -fsSL https://raw.githubusercontent.com/stefanmaston/SEAS-Melacs-Github-20260408/main/Application_PLC/rock5b/melacs-install.sh | bash
```

The command reads the latest published release, downloads it to `/opt/melacs-src` and installs it. The same command is the update. If the box is already on that release, it prints the version and does not rebuild. On the box the update is also:

```bash
melacs-update
```

A second box on the same network gets a site name. The name may contain `a-z`, digits and hyphens:

```bash
curl -fsSL https://raw.githubusercontent.com/stefanmaston/SEAS-Melacs-Github-20260408/main/Application_PLC/rock5b/melacs-install.sh | MELACS_SITE=lillang bash
```

That box is then named `melacs-lillang` and opens at `http://melacs-lillang.local/`.

Installation takes a while. If it stops with an error, fix the error and run the same command again. The log, passwords, licence and OpenPLC program stay in place across an update.

A prepared package, without fetching from GitHub, is installed from the `Application_PLC/rock5b` directory:

```bash
sh install-site.sh
sh install-site.sh lillang
```

`install-box.sh` requires a release tag. Without one it stops and asks for `melacs-install.sh`.

## 3. Open the page

On a computer on the same switch:

```text
http://melacs.local/
```

With a site name, for example `http://melacs-lillang.local/`. From another network, behind another router, use the address the installer printed. No port has to be opened in the router. The page works when the internet is down, as long as the computer and the box are on the same network.

Log in on the page as `root` with the password `seas`. That is the page administrator. The service account is named `maston`. Its password is created at the first start and is stored in `/opt/melacs-dashboard/data/owner-password.txt`. The plant id is in `/opt/melacs-dashboard/data/plant-id`.

The menu labels on the page are Översikt, I/O boards, Scada, Reglage, Logger, Cockpit and PLC editor. Cockpit and PLC editor are shown to the administrator and to service.

OpenPLC starts only after the licence code from the delivery has been entered under PLC editor. The code is checked on the box and is valid without contact with the cloud. It is not the login password.

## 4. The programs besides DietPi

Everything in the table starts when power returns. The version actually on the box is in `/etc/melacs/release`. The source tree from GitHub is in `/opt/melacs-src`.

| Program | Version | Where it is | How to reach it |
|---|---|---|---|
| Web page | the installed release | `/opt/melacs-dashboard`, service `melacs-dashboard.service` | `http://melacs.local/` port 80 |
| Node.js | 22.23.5 | `/usr/bin/node` | runs the web page |
| Docker | DietPi software id 162 | service `docker` | `docker ps` |
| OpenPLC Runtime | v4.3.2, bootloader v1.1.0 | container `openplc-runtime` | `https://melacs.local:8443`, not a web page |
| FUXA | 1.3.5 | container `melacs-fuxa` | the Scada tab. The process itself listens only on `127.0.0.1:1881` |
| Modbus proxy | | service `melacs-modbus-proxy.service` | `127.0.0.1:1502` to the board `192.168.1.160` port 502, slave 1 |
| Board link | | service `melacs-net.service`, script `/usr/local/sbin/melacs-plc-net` | `192.168.1.10/24` on interface `plc0` |
| Avahi | DietPi software id 152 | service `avahi-daemon` | the name `melacs.local` |
| Cockpit | the Debian package | socket `cockpit.socket` | the Cockpit tab, internally `/console` |
| RustDesk | 1.5.3 | service `rustdesk.service` | client to `194.103.95.171:21116`, password `seas` |
| Datalogger copy | | timer `melacs-datalogger-backup.timer` | at 00:10, see below |
| Guard | | timer `melacs-guard.timer` | checks Melacs' own services |
| Network search | | timer `melacs-discover.timer` | looks for equipment on the local network |
| Kernel | `linux-image-vendor-rk35xx` | `pin-kernel.sh` | the 6.1 line, see below |

The web page talks to the board through the proxy. Ports open on the box, besides the web page:

| Port | Who | Where it listens |
|---|---|---|
| 80 | the web page | every address on the box |
| 8443 | OpenPLC Runtime | the box address, HTTPS, not a page |
| 1881 | FUXA | only `127.0.0.1` |
| 1502 | Modbus proxy, OpenPLC's path to the board | only `127.0.0.1` |
| 1503 | manual operation from the page | only `127.0.0.1` |
| 1504 | the page's control of manual mode | only `127.0.0.1` |
| 9090 | Cockpit | only `127.0.0.1`, the page forwards `/console` |

The board answers Modbus on port 502. The proxy holds that session alone. OpenPLC must not talk directly to `192.168.1.160`.

`plc0` is a separate link on top of `eth0` and carries only the board network. Avahi does not publish `192.168.1.10`, so `melacs.local` points at the site address.

### Cockpit

The Cockpit tab is the box's system console. Log in there as `root` with `seas`. The page does not accept that password and does not rewrite it. After five minutes without activity Cockpit logs out. DietPi normally hides the login service Cockpit needs. The installer turns it on and allows `root`.

### OpenPLC Editor

The editor is a program on a computer, not a page on the box. Open the `Application_PLC/sd_pack` directory in OpenPLC Editor 4. Choose OpenPLC Runtime v4 against `melacs.local` port 8443. If a site name was used, point at that name instead. On the box the container is named `openplc-runtime`. `openplc/prepare-runtime.sh` writes the Modbus map into the runtime configuration so the client goes through the proxy.

### FUXA

The process picture is the Scada tab. The page accepts `/fuxa` and forwards it to FUXA without that prefix. The FUXA image is `frangoteam/fuxa:1.3.5`. A container that is already named `melacs-fuxa` is restarted and is not replaced.

### Datalogger

Each box copies the log from the boards listed in `/etc/melacs/datalogger-cards`. The source on the board is `MELACS.BAK`, or `MELACS.CSV` if that file is missing. The copy is made once a day, at 00:10, to `/var/lib/melacs/Datalogger_backup/<board>/`. The same day is not written again.

### Guard and network search

`melacs-guard.timer` watches `melacs-net`, `melacs-modbus-proxy`, `melacs-dashboard` and `melacs-discover.timer`. It restarts one of them at most once per half hour, and drops the page cache first. Docker, Avahi, Cockpit, RustDesk and OpenPLC look after themselves.

`melacs-discover.timer` searches for SEAS equipment. On the board link it pings only `192.168.1.160`. Which other addresses may be searched is listed in `/etc/melacs/discover.allow`.

### RustDesk

RustDesk is remote help. The box is a client and calls out to `194.103.95.171` port 21116. No port has to be opened towards the box. The password in the client is `seas`. The ID server, relay and key are in `RustDesk.md`. The installer makes an ordinary site a client. It does not make it a RustDesk server.

### Kernel and frequency

The Rock 5B must run kernel 6.1, the package `linux-image-vendor-rk35xx`. That is the line Radxa uses in its image. The `current` and `edge` branches, including 6.18, are not installed. Every installation and every update runs `pin-kernel.sh`. The pin stays, so a later `apt-get` or `dietpi-update` cannot bring in a test kernel. The first time the pin is applied the box must be rebooted once. After that it stays on 6.1.

`pin-kernel.sh` lets the processor change frequency with the load, using the `schedutil` governor, between 408 and 1008 MHz. The setting is in `/boot/dietpi.txt` (`CONFIG_CPU_GOVERNOR`, `CONFIG_CPU_MAX_FREQ`, `CONFIG_CPU_MIN_FREQ`) and applies from the next boot. The installer does not reboot for that. The kernel's temperature protection still applies.

DietPi itself is updated with `dietpi-update`. That update cannot install a `current` or `edge` kernel while the pin is in place.

## 5. Find them on the box

```bash
cat /etc/melacs/release
systemctl is-active melacs-dashboard melacs-modbus-proxy melacs-net avahi-daemon cockpit.socket rustdesk docker
systemctl list-timers melacs-guard.timer melacs-discover.timer melacs-datalogger-backup.timer
docker ps
node -v
uname -r
```

The web page files are in `/opt/melacs-dashboard` (`dist/`, `server/`). The services are in `/etc/systemd/system/melacs-*.service` and `melacs-*.timer`. The site name is in `/etc/melacs/hostname`.

## 6. When something stops

**DietPi-Update says the network cannot be reached.** The box has no route to the internet. Connect the switch to a router that hands out addresses and has internet, then choose Retry.

**The installer says the site network clashes with the Melacs7.** `eth0` has an address in `192.168.1.0/24`. Change the LAN in the router and run the installer again.

**`melacs.local` does not open.** Use the address the installer printed. The computer must be on the same switch as the box. A second box with the same name on the same network makes the name ambiguous. Give one of them a site name.

**The Melacs7 does not appear.** The board and the Rock must be on the same switch, the same VLAN, without client isolation. The board is `192.168.1.160`. The Rock's side of that link is `192.168.1.10` on `plc0`.

**Cockpit says the password is wrong.** Use `root` and `seas` in the Cockpit tab. The page login is a different dialog, with the same `root` and `seas` for the administrator.

**The page does not answer after installation.** `systemctl is-active melacs-dashboard`. If the service is inactive, start only that one: `systemctl restart melacs-dashboard`. DietPi's own web server is stopped by the installer if it holds port 80.

**OpenPLC does not start from the page.** The licence code from the delivery must be entered under PLC editor.
