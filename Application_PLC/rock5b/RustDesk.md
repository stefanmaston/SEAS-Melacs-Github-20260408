# RustDesk

The office DietPi is the server. Every client uses the same address and the same key, at home, at the office and while travelling.

Read on 26 October 2026 from the office network. The office box and the computer there are set as in the table. The home box did not answer.

## Client

| | |
|---|---|
| ID server | `194.103.95.171:21116` |
| Relay | `194.103.95.171` |
| Key | `OvhWAmGh3TvGgrQ7ZGq3+bvm0wa1HJc2gOL7jo4qov4=` |
| Password | `seas` |

On DietPi the client is the service `rustdesk.service`. It starts at boot, even when nobody is logged in to the desktop. `install.sh` writes the setting.

## The server

The server is the office box, the services `rustdesksignal` and `rustdeskrelay`. The box has the fixed address `192.168.68.53` and also answers on `192.168.68.61`. The Deco still forwards to `.61` and does not accept UPnP, so that address stays on the same network interface. From the office's own network the server is reached at `194.103.95.171`. The Deco has NAT loopback.

TCP `21115`–`21119` and UDP `21116` and `21119` are forwarded to `192.168.68.61`.

## Home

The home box is `192.168.50.60`, ID `1743830741`, user `root`. Since 12 November 2026 it is a client of the office server, not a server of its own. `install.sh` stops `rustdesksignal` and `rustdeskrelay`. The old key of its own was `vtJQ3l16vZSUbI5YWgLsvYlwKojZwr0c1lnH6UnaTls=`.

On the home network the page is `http://192.168.50.60/` and `http://melacs.local/`. While travelling it is the same RustDesk server as the office, and Melacs is the browser on that desktop. Incoming ports are not needed at home.

The desktop is a virtual screen, DUMMY0, 1920×1080. Firefox starts against `http://127.0.0.1/`. The keyboard in RustDesk should be set to Legacy if Map mode does not type characters. The clock chip hym8563 cannot be read. A reboot can jump the clock. The kernel that can read HFS+ is `6.18.60`.

## IDs registered on the office server

| ID | What it is |
|---|---|
| `1200245339` | the office DietPi, `192.168.68.53` and `192.168.68.61` |
| `298650626` | the home computer's desktop |
| `1743830741` | `root@dietpi`, the home box, last seen from `94.255.242.78` |

## A new box

Run `install.sh`. The box becomes a client of the office and calls out. On site the page is opened at `http://melacs.local/`.
