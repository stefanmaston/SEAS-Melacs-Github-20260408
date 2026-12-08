#include "display.h"
#include "pin_map.h"

#include <xc.h>

/* Maskinvaran för display.c. Se pin_map.h för benen. */

void display_hw_init(void)
{
    PIN_DISP_ATN_LAT = 0;
    PIN_DISP_ACK1_LAT = 0;
    PIN_DISP_ATN_TRIS = 0;
    PIN_DISP_ACK1_TRIS = 0;
    PIN_DISP_ACK2_TRIS = 1;
    display_hw_data_release();
}

void display_hw_atn(int high)
{
    PIN_DISP_ATN_LAT = high ? 1 : 0;
}

void display_hw_ack1(int high)
{
    PIN_DISP_ACK1_LAT = high ? 1 : 0;
}

int display_hw_ack2(void)
{
    return PIN_DISP_ACK2_PORT ? 1 : 0;
}

void display_hw_data(uint8_t nibble)
{
    PIN_DISP_D0_LAT = (nibble >> 0) & 1u;
    PIN_DISP_D1_LAT = (nibble >> 1) & 1u;
    PIN_DISP_D2_LAT = (nibble >> 2) & 1u;
    PIN_DISP_D3_LAT = (nibble >> 3) & 1u;
    PIN_DISP_D0_TRIS = 0;
    PIN_DISP_D1_TRIS = 0;
    PIN_DISP_D2_TRIS = 0;
    PIN_DISP_D3_TRIS = 0;
}

void display_hw_data_release(void)
{
    PIN_DISP_D0_TRIS = 1;
    PIN_DISP_D1_TRIS = 1;
    PIN_DISP_D2_TRIS = 1;
    PIN_DISP_D3_TRIS = 1;
}
