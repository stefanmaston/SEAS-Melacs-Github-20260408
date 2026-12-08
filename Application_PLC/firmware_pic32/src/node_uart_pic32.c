#include "node_bus.h"

/*
 * Nodbussen på UART5 är borttagen på kortet. RF13 (UART5 TX) styr nu relä K1 som SIP1, eftersom
 * T2-basen sitter kvar på det nätet. UART5 slås därför aldrig på och RG6 rörs inte (RG6 är
 * displayens DATA0). Funktionerna finns kvar så nodbussens logik och tester är oförändrade, men
 * ingenting skickas och ingenting tas emot.
 */

void node_uart_init(void) {}

void node_uart_set_de(int transmit)
{
    (void)transmit;
}

int node_uart_write(const uint8_t *data, int len)
{
    (void)data;
    return len;
}

int node_uart_read(uint8_t *data, int cap)
{
    (void)data;
    (void)cap;
    return 0;
}

int node_uart_tx_done(void)
{
    return 1;
}
