"""Minimal Modbus TCP-klient för Melacs7. Bara standardbiblioteket.

Kör skripten på Rock 5B (DietPi). Port 1503 är dashboardens port i melacs-modbus-proxy.
Skrivningar därifrån går alltid fram till kortet. Port 1502 är OpenPLC:s, och i manuell
körning kastar proxyn skrivningar därifrån. Utifrån, från en annan dator, används proxyn på
Rocken eller kortet direkt på 192.168.1.160 port 502 (kortet tar bara en session i taget).

Adresserna är de i shared/register_map.json och är 0-baserade.
"""

import json
import os
import socket
import struct
import urllib.request

HOST = os.environ.get("MELACS_HOST", "127.0.0.1")
PORT = int(os.environ.get("MELACS_PORT", "1503"))
CONTROL = os.environ.get("MELACS_CONTROL", "http://127.0.0.1:1504/manual")
SLAVE = 1


class ModbusError(Exception):
    pass


def _exchange(fc, body):
    with socket.create_connection((HOST, PORT), timeout=3) as sock:
        sock.settimeout(3)
        sock.sendall(struct.pack(">HHHBB", 1, 0, 2 + len(body), SLAVE, fc) + body)
        head = sock.recv(7)
        if len(head) < 7:
            raise ModbusError("kort svar")
        size = struct.unpack(">H", head[4:6])[0] - 1
        data = b""
        while len(data) < size:
            chunk = sock.recv(size - len(data))
            if not chunk:
                raise ModbusError("avbruten")
            data += chunk
    if data[0] & 0x80:
        raise ModbusError(f"undantag {data[1]}")
    return data[1:]


def read_bits(fc, addr, count):
    """fc 1 = coils (utgångar), fc 2 = discrete inputs (ingångar)."""
    data = _exchange(fc, struct.pack(">HH", addr, count))
    return [bool((data[1 + i // 8] >> (i % 8)) & 1) for i in range(count)]


def read_regs(fc, addr, count):
    """fc 3 = holding registers, fc 4 = input registers."""
    data = _exchange(fc, struct.pack(">HH", addr, count))
    return list(struct.unpack(f">{count}H", data[1:1 + 2 * count]))


def write_coil(addr, value):
    _exchange(5, struct.pack(">HH", addr, 0xFF00 if value else 0))


def write_reg(addr, value):
    _exchange(6, struct.pack(">HH", addr, value & 0xFFFF))


def write_regs(addr, values):
    body = struct.pack(">HHB", addr, len(values), 2 * len(values))
    body += b"".join(struct.pack(">H", v & 0xFFFF) for v in values)
    _exchange(16, body)


def manual(on=None):
    """Läs eller sätt manuell körning i proxyn. I manuellt läge ignoreras OpenPLC:s skrivningar."""
    if on is None:
        with urllib.request.urlopen(CONTROL, timeout=3) as res:
            return json.load(res)["manual"]
    req = urllib.request.Request(
        CONTROL, data=json.dumps({"on": bool(on)}).encode(), method="POST"
    )
    with urllib.request.urlopen(req, timeout=3) as res:
        return json.load(res)["manual"]


# Namn mot adress, enligt register_map.json
SIP_COIL = 32          # SIP0 = 32 ... SIP7 = 39
DIO_OUT_COIL = 16      # DIO4 = 16 ... DIO7 = 19
H_DIS_COIL = {1: 40, 2: 43}
