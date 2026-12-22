// Browser entry (@cp/circuit-sim/serial, DR-W6-004): the only place that talks to a real ESP32 (E1). It never
// joins the headless root, and esptool-js loads only when a flash starts.
export * from "./firmware.ts";
export * from "./line-buffer.ts";
export * from "./session.ts";
export * from "./support.ts";
