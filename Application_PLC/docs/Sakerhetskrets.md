# Safety circuit

The circuit drops to off when the voltage disappears, when a conductor breaks, and when the 1 kHz interrupt stops pulsing. For the H-bridges to conduct, the hardware loop must be closed and the PIC32 must actively release DIS. OpenPLC and a later AI write only the Modbus image. They have no wire to the relay coil.

This description is the topology. A plant that can injure a person also needs a safety relay with a known B10d and a calculation against ISO 13849. The PIC32 code is the protect functions in the control system. It does not replace the relay.

## Hardware loop

Every contact in the loop is closed in the healthy state. The coil of safety relay K1 is energised only when the whole loop is closed. The PIC32 has no GPIO to that coil.

The loop, in series:

1. The control system's auxiliary supply.
2. Emergency stop. The contact opens when the stop is pressed.
3. Pressure switch. The contact opens on overpressure.
4. Contact from the missing-pulse detector. It opens when the pulse is absent.
5. The coil of K1.
6. The return conductor.

K1 has a normally open power contact in series with the supply to the H-bridges JP18 and JP19. When the coil releases, power to the bridges disappears, whatever the DIS pins do. Acknowledgement of K1 is manual on the relay, after the emergency stop and the pressure switch have returned. Acknowledgement over Modbus (holding 300) releases only the PIC32's operating interlock.

A mirror contact from K1 may be read by the HMI. That reading does not drive the coil.

## Missing pulse

The Timer1 interrupt on the PIC32 is 1 kHz. Each interrupt toggles a pulse phase (`protect_kick_tick`). The detector on the safety board must release its contact if no edge has arrived for 10 ms. The pulse wire belongs to the safety board. It is not a process output pin on R3A, and fixed software must not use DIO or SIP as the coil supply.

Until the pulse wire is connected, the detector's contact in the loop should be a jumper, and the program must still force the bridges off if the 10 ms scan is absent for more than 100 ms. The 1 kHz interrupt does that itself, through `fast_ctrl_note_time` and `fast_ctrl_sweep_kick`. A stuck pin cannot keep K1 energised, because the coil does not go through the PIC32.

## DIS

H1_DIS is RA14 and H2_DIS is RA15. A high level means the bridge is off, the same as `safe_outputs`.

Pull 10 kΩ from each DIS pin to 3.3 V. At reset the pins are high impedance, and the pull-up then holds the bridge off. The PIC32 pulls the pin low only when it actively releases the drive. Both the relay contact and DIS must be in the run state for the bridge to conduct.

## Protect functions

Functions marked safety-related in the OpenPLC project are compiled to an image that the PIC32 runs. The image can only hold outputs in the safe state. It cannot energise K1 and it cannot be masked from holding 301–304. If the image is missing, the checksum is wrong, or one turn takes more than 64 instructions, `safe_outputs()` applies.
