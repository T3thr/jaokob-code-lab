#include <stdio.h>
#include "limits_cfg.h"
#include "sensor_fmt.h"

int main(void) {
#ifndef LIMITS_CFG_H
    printf("MISSING_GUARD\n");
#else
    printf("limit=%d fmt=%d\n", MAX_TEMP, format_limit());
#endif
    return 0;
}
