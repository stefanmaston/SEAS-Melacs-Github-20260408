# Solar field with Challenger

Plan for how Challenger nodes sit in a solar field, how they talk to each other, and how scada is drawn from registered places. Written 15 November 2026.

What runs today is a single Challenger as a WiFi Modbus slave against the home box. The mesh, the program distribution and the scada grid in this document are not built.

## Roles

The ESP32-C6 on the Challenger+ RP2350 has WiFi, Bluetooth LE and 802.15.4 on the same 2.4 GHz radio. The three should not run at the same time on every node.

| Node | Radio | Task |
|---|---|---|
| Hectare master | WiFi upwards, 802.15.4 downwards | One per hectare. Receives the program and the control from SEAS and distributes it in the field. |
| String router | 802.15.4 | One per string. Forwards only inside its string. |
| Row node | 802.15.4 | One per row in the string. Measures and controls its tracker. Talks to its string router. |
| Service | Bluetooth LE | Beside a tracker, when someone is standing at the board. Not a carrier of the field network. |

The mesh in the field runs on 802.15.4. WiFi is used only by the hectare master, up towards the local SEAS. A leaf that both measures and runs WiFi shares the same radio.

Eight hundred nodes should not all forward each other's traffic. 41 rows and 21 strings give 861 places. About 800 nodes per hectare is therefore one node per row and string. A larger field is more hectares.

SEAS central is to watch every local network. The office DietPi, `192.168.68.61`, is to be adapted so that it becomes that box. Each local SEAS talks to the hectare masters on its network. The home box `192.168.50.60` is the local SEAS until the office has taken over the central.

## Place

Each board has a serial number and a place. The serial number follows the chip. The place follows the tracker.

| Field | Range | Meaning |
|---|---|---|
| `serial` | unique | The board's own number. Changes when the chip is replaced. |
| `hectare` | 0–1000000 | Which field. |
| `string` | 0–20 | Which string in the hectare. |
| `row` | 0–40 | Which tracker in the string. |
| `role` | master, router, leaf | Hectare master, string router or row node. |

The place key is `hectare / string / row`. A place has one serial number. A serial number occupies one place. When the board is replaced, the place keeps its numbers and receives the new serial number.

A serial number without hectare, string and row is unregistered. It controls nothing and is not drawn into the field picture.

## Scada

Sunthetics is to show the operation of every single collector. There are many nodes, and that is a requirement. A hectare average, a mean value or a single sum is not enough. Each place must be openable on its own: whether the tracker is moving, what it measures, and which fault it has.

The picture is built from the register, not from the IP address. The hectare master sends up the operation for each serial number. SEAS draws it at the place `hectare / string / row`.

- One view per hectare.
- A column is string 0–20.
- A row is row 0–40.
- A filled cell shows link, measurement and fault for that place.
- Empty places are drawn empty.
- The hectare master is marked in its cell.
- Unregistered serial numbers sit in their own list until they are given a place.

The FUXA page for a plant is not drawn by hand with one card per node. The grid comes from the register when the nodes are read in.

## Program

New code is loaded rarely, and not with USB at every tracker.

1. SEAS places the program image at the hectare master.
2. The master sends one string at a time.
3. The node keeps the old program until the new one has started and answered with its version.
4. A node that does not answer is left on the old program.
5. The next string starts only when the current one is finished or marked as aborted.

Until mesh distribution exists, the program is loaded with USB, as in [firmware_challenger/README.md](../firmware_challenger/README.md). The saved program remains after a power loss.

## Operating limit

The row node has no control program of its own in this plan. If the link to the master disappears, the outputs stop. For a slow tracker that is an acceptable stop. For fast control, or for a safety function, the protection must sit locally and be hard-wired, as on the Melacs7.

Modbus TCP, as the single lab node uses today, has no password. Anyone already on the same WiFi can read inputs and write outputs. The field nodes must not lie open on the plant WiFi. They reach SEAS through the hectare master.

## What exists

The home box's Challenger is registered as WiFi I/O at `192.168.50.22`, port 502, slave 1. OpenPLC at `192.168.50.60` is the master. The dashboard shows it in the overview chain under SEAS. It has no serial number, no hectare, string or row, and no mesh.

## Next build

1. Put `serial`, `hectare`, `string`, `row` and `role` on a registered board.
2. Draw the hectare grid in the overview from those fields.
3. Choose an 802.15.4 stack on the ESP32-C6 and let the hectare master be the only node with WiFi.
4. Only after that: a program image from the master, one string at a time, with the old program kept until the new one answers.
