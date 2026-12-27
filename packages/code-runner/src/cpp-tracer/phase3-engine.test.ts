import { describe, expect, it } from "vitest";
import { runInteractive } from "../core/interactive.ts";
import { runCpp } from "./run.ts";

const errCodes = (r: ReturnType<typeof runCpp>) =>
  r.diagnostics.filter((d) => d.severity === "error").map((d) => ({ code: d.code, file: d.file }));
const warnCodes = (r: ReturnType<typeof runCpp>) =>
  r.diagnostics.filter((d) => d.severity === "warning").map((d) => d.code);

describe("Wave 22 Batch 1: multi-file C, preprocessor guards, fgets, random, Arduino String", () => {
  it("resolves #include \"local.h\" with #ifndef/#define/#endif guards and #pragma once", () => {
    const r = runCpp({
      executionProfile: "standard-c",
      sourceCode: `#include <stdio.h>
#include "math_utils.h"
#include "math_utils.h"
#include "constants.h"
#include "constants.h"
int main(void) {
  printf("%d\\n", add(BASE, 7));
  return 0;
}
`,
      files: {
        "math_utils.h": `#ifndef MATH_UTILS_H
#define MATH_UTILS_H
int add(int a, int b);
#endif
`,
        "constants.h": `#pragma once
#define BASE 35
`,
        "math_utils.c": `#include "math_utils.h"
int add(int a, int b) { return a + b; }
`,
      },
    });
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("42\n");
  });

  it("supports #ifdef, #else, #endif, and #undef while preserving main line numbers", () => {
    const r = runCpp({
      executionProfile: "standard-c",
      sourceCode: `#include <stdio.h>
#define FLAG 1
int main(void) {
#ifdef FLAG
  printf("A");
#else
  printf("B");
#endif
#undef FLAG
#ifdef FLAG
  printf("C");
#else
  printf("D");
#endif
  missing_call();
  return 0;
}
`,
    });
    expect(errCodes(r)).toEqual([{ code: "implicit-declaration", file: undefined }]);
    expect(r.diagnostics[0]?.line).toBe(15);
  });

  it("rejects circular includes with circular-include error", () => {
    const r = runCpp({
      executionProfile: "standard-c",
      sourceCode: `#include "a.h"\nint main(void) { return 0; }\n`,
      files: {
        "a.h": `#include "b.h"\n`,
        "b.h": `#include "a.h"\n`,
      },
    });
    expect(r.diagnostics[0]).toMatchObject({ severity: "error", code: "circular-include" });
  });

  it("links companion .c files with static isolation, extern globals, and rejects ODR duplicate symbols", () => {
    const ok = runCpp({
      executionProfile: "standard-c",
      sourceCode: `#include <stdio.h>
extern int shared_total;
static int secret(void) { return 10; }
int other_val(void);
int main(void) {
  printf("%d %d %d\\n", secret(), other_val(), shared_total);
  return 0;
}
`,
      files: {
        "helper.c": `int shared_total = 42;
static int secret(void) { return 99; }
int other_val(void) { return secret(); }
`,
      },
    });
    expect(ok.diagnostics).toEqual([]);
    expect(ok.stdout).toBe("10 99 42\n");

    const dup = runCpp({
      executionProfile: "standard-c",
      sourceCode: `int boom(void) { return 1; }\nint main(void) { return boom(); }\n`,
      files: { "dup.c": `int boom(void) { return 2; }\n` },
    });
    expect(errCodes(dup)).toEqual([{ code: "duplicate-symbol", file: "dup.c" }]);
  });

  it("implements fgets(buf, size, stdin) for batch, EOF, and live interactive mode", async () => {
    const src = `#include <stdio.h>
int main(void) {
  char line[16];
  if (fgets(line, sizeof(line), stdin) != NULL) {
    printf("[%s]", line);
  }
  if (fgets(line, sizeof(line), stdin) == NULL) {
    printf("EOF");
  }
  return 0;
}
`;
    const batch = runCpp({ executionProfile: "standard-c", sourceCode: src, stdin: "hi there\n" });
    expect(batch.diagnostics).toEqual([]);
    expect(batch.stdout).toBe("[hi there\n]EOF");
    expect(batch.stdinBufferSnapshots[0]?.call).toBe("fgets");

    let step = 0;
    const live = await runInteractive(
      { id: "cpp-tracer", run: async (req) => runCpp(req) },
      { executionProfile: "standard-c", sourceCode: src },
      async () => (step++ === 0 ? { text: "hello world\n" } : { text: "", eof: true }),
    );
    expect(live.diagnostics).toEqual([]);
    expect(live.stdout).toBe("[hello world\n]EOF");
  });

  it("provides deterministic seeded random() and Arduino String(x) concatenation only in arduino-esp32", () => {
    const sketch = `void setup() {
  Serial.begin(115200);
  randomSeed(7);
  int a = random(0, 100);
  int b = random(50);
  Serial.println("HTTP error code " + String(404));
  Serial.println(String(a) + "," + String(b));
}
void loop() {}
`;
    const r1 = runCpp({ executionProfile: "arduino-esp32", sourceCode: sketch, hardwareInputs: { maxLoopIterations: 0 } });
    const r2 = runCpp({ executionProfile: "arduino-esp32", sourceCode: sketch, hardwareInputs: { maxLoopIterations: 0 } });
    expect(r1.diagnostics).toEqual([]);
    expect(r1.stdout).toBe(r2.stdout);
    expect(r1.stdout).toContain("HTTP error code 404");

    // Hard lock: String remains unknown in standard-c.
    const stdC = runCpp({
      executionProfile: "standard-c",
      sourceCode: `#include <stdio.h>\nint main(void) {\n  String name;\n  return 0;\n}\n`,
    });
    expect(stdC.diagnostics[0]).toMatchObject({ code: "syntax", line: 3 });
  });
});

describe("Wave 22 Batch 2: Virtual Network/Protocol Simulator (Lab 8, Lab 9, MQTT, HTTP, ESP-NOW, ADC2)", () => {
  it("runs Lab 8-1/8-3 ThingSpeak sketches with secrets.h and ESP8266WiFi.h compat vs strict", () => {
    const lab8 = `#include "ThingSpeak.h"
#include "secrets.h"
#include <ESP8266WiFi.h>
char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;
WiFiClient client;
unsigned long myChannelNumber = SECRET_CH_ID;
const char * myWriteAPIKey = SECRET_WRITE_APIKEY;
void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  ThingSpeak.begin(client);
}
void loop() {
  while (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(ssid, pass);
  }
  ThingSpeak.setField(1, 28);
  ThingSpeak.setField(2, random(0, 100));
  int x = ThingSpeak.writeFields(myChannelNumber, myWriteAPIKey);
  if (x == 200) Serial.println("Channel update successful.");
  delay(20000);
}
`;
    const files = {
      "secrets.h": `#define SECRET_SSID "LabWiFi"\n#define SECRET_PASS "pass1234"\n#define SECRET_CH_ID 2170639\n#define SECRET_WRITE_APIKEY "PLACEHOLDER"\n`,
    };
    const strict = runCpp({ executionProfile: "arduino-esp32", sourceCode: lab8, files, compatMode: "strict" });
    expect(strict.diagnostics[0]).toMatchObject({ severity: "error", code: "unsupported-header" });

    const compat = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode: lab8,
      files,
      compatMode: "nu-303203",
      hardwareInputs: { maxLoopIterations: 2 },
    });
    expect(compat.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    expect(warnCodes(compat)).toContain("nu-compat-esp8266-wifi");
    expect(warnCodes(compat)).not.toContain("thingspeak-rate-limit");
    expect(compat.networkEvents?.filter((e) => e.protocol === "thingspeak" && e.action === "writeFields")).toHaveLength(2);

    const fast = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode: lab8.replace("delay(20000);", "delay(5000);"),
      files,
      compatMode: "nu-303203",
      hardwareInputs: { maxLoopIterations: 2 },
    });
    expect(warnCodes(fast)).toContain("thingspeak-rate-limit");
  });

  it("runs Lab 9-1 BLYNK_WRITE(V0) without false flood warning, direct pins 2/4, and catches Lab 9-4 flood", () => {
    const lab91 = `#include <WiFi.h>
#include <BlynkSimpleEsp32.h>
BLYNK_WRITE(V0) {
  int value = param.asInt();
  Blynk.virtualWrite(V1, value);
  Blynk.virtualWrite(V2, value);
}
void setup() {
  Serial.begin(115200);
  Blynk.begin("TOKEN", "SSID", "PASS");
}
void loop() {
  Blynk.run();
}
`;
    const r91 = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode: lab91,
      hardwareInputs: {
        maxLoopIterations: 1,
        blynkInputs: [
          { kind: "virtual", pin: 0, value: 1, atMs: 0 },
          { kind: "digital", pin: 2, value: 0, atMs: 0 },
          { kind: "analog", pin: 4, value: 512, atMs: 0 },
        ],
      },
    });
    expect(r91.diagnostics).toEqual([]);
    expect(r91.pinTelemetry.find((p) => p.pin === 2)?.level).toBe("LOW");
    expect(r91.networkEvents?.some((e) => e.protocol === "blynk" && e.target === "V1" && e.payload === "1")).toBe(true);
    expect(r91.networkEvents?.some((e) => e.protocol === "blynk" && e.target === "V2" && e.payload === "1")).toBe(true);
    expect(r91.hardwareEvents?.some((e) => e.device === "ledc" && e.op === "write" && e.pin === 4 && e.duty === 512)).toBe(true);

    const lab94 = `#include <WiFi.h>
#include <BlynkSimpleEsp32.h>
void setup() {
  Blynk.begin("TOKEN", "SSID", "PASS");
}
void loop() {
  Blynk.run();
  Blynk.virtualWrite(V4, 1);
  delay(10);
}
`;
    const r94 = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode: lab94,
      hardwareInputs: { maxLoopIterations: 3 },
    });
    expect(warnCodes(r94)).toContain("blynk-flood-rate-limit");
  });

  it("supports BlynkTimer non-blocking interval without flood warning", () => {
    const src = `#include <WiFi.h>
#include <BlynkSimpleEsp32.h>
BlynkTimer timer;
void sendVal() {
  Blynk.virtualWrite(V4, 42);
}
void setup() {
  Blynk.begin("TOKEN", "SSID", "PASS");
  timer.setInterval(1000, sendVal);
}
void loop() {
  Blynk.run();
  timer.run();
  delay(500);
}
`;
    const r = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode: src,
      hardwareInputs: { maxLoopIterations: 5 },
    });
    expect(r.diagnostics).toEqual([]);
    expect(r.networkEvents?.filter((e) => e.action === "virtualWrite" && e.target === "V4")).toHaveLength(2);
  });

  it("distinguishes MQTT TLS 8883 from plaintext 1883 and flags setInsecure()", () => {
    const tls = `#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
WiFiClientSecure net;
PubSubClient mqtt(net);
void setup() {
  WiFi.begin("s", "p");
  net.setCACert("CERT");
  mqtt.setServer("broker.example", 8883);
  mqtt.connect("esp32-1");
  mqtt.subscribe("smartfarm/+/soil", 1);
  mqtt.publish("smartfarm/g1/soil", "55");
}
void loop() { mqtt.loop(); }
`;
    const rTls = runCpp({ executionProfile: "arduino-esp32", sourceCode: tls, hardwareInputs: { maxLoopIterations: 1 } });
    expect(rTls.diagnostics).toEqual([]);
    expect(rTls.networkEvents?.find((e) => e.action === "setServer")?.secure).toBe(true);

    const plain = tls
      .replace("WiFiClientSecure net;", "WiFiClient net;")
      .replace('net.setCACert("CERT");', "")
      .replace("8883", "1883");
    const rPlain = runCpp({ executionProfile: "arduino-esp32", sourceCode: plain, hardwareInputs: { maxLoopIterations: 1 } });
    expect(warnCodes(rPlain)).toContain("mqtt-plaintext-1883");

    const insecure = tls.replace('net.setCACert("CERT");', "net.setInsecure();");
    const rIns = runCpp({ executionProfile: "arduino-esp32", sourceCode: insecure, hardwareInputs: { maxLoopIterations: 1 } });
    expect(warnCodes(rIns)).toContain("tls-insecure");
  });

  it("simulates HTTPClient, WebServer handleClient, and ESP-NOW Core 3.x 44 B + 250 B limit", () => {
    const http = `#include <WiFi.h>
#include <HTTPClient.h>
#include <WebServer.h>
WebServer server(80);
void handleOn() {
  server.send(200, "text/plain", "ON");
}
void setup() {
  WiFi.begin("s", "p");
  HTTPClient http;
  http.begin("https://example.test/api");
  int code = http.POST("{\\"v\\":1}");
  http.end();
  server.on("/26/on", handleOn);
  server.begin();
}
void loop() {
  server.handleClient();
}
`;
    const rHttp = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode: http,
      hardwareInputs: { maxLoopIterations: 1, httpRequests: [{ method: "GET", path: "/26/on", atMs: 0 }] },
    });
    expect(rHttp.diagnostics).toEqual([]);
    expect(rHttp.networkEvents?.some((e) => e.protocol === "http" && e.action === "POST")).toBe(true);
    expect(rHttp.networkEvents?.some((e) => e.protocol === "http" && e.action === "send" && e.payload === "ON")).toBe(true);

    const espNow = `#include <WiFi.h>
#include <esp_now.h>
struct struct_message { char a[32]; int b; float c; bool d; };
struct struct_message myData;
uint8_t peerMac[6] = { 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF };
void OnDataSent(const wifi_tx_info_t *info, esp_now_send_status_t status) {
  Serial.println(status == ESP_NOW_SEND_SUCCESS ? "OK" : "FAIL");
}
void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  esp_now_init();
  esp_now_register_send_cb(OnDataSent);
  esp_now_peer_info_t peer;
  esp_now_add_peer(&peer);
  esp_now_send(peerMac, &myData, sizeof(myData));
}
void loop() {}
`;
    const rNow = runCpp({ executionProfile: "arduino-esp32", sourceCode: espNow, hardwareInputs: { maxLoopIterations: 0 } });
    expect(rNow.diagnostics).toEqual([]);
    expect(rNow.stdout).toBe("OK\r\n");
    expect(rNow.networkEvents?.find((e) => e.action === "send")?.bytes).toBe(44);

    const rBig = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode: espNow.replace("sizeof(myData)", "260"),
      hardwareInputs: { maxLoopIterations: 0 },
    });
    expect(warnCodes(rBig)).toContain("espnow-payload-too-large");
  });

  it("emits wifi/adc hardware events and warns on ADC2 analogRead while Wi-Fi is active", () => {
    const src = `#include <WiFi.h>
void setup() {
  WiFi.begin("s", "p");
  int v = analogRead(4);
}
void loop() {}
`;
    const r = runCpp({ executionProfile: "arduino-esp32", sourceCode: src, hardwareInputs: { maxLoopIterations: 0 } });
    expect(warnCodes(r)).toContain("adc2-wifi-conflict");
    expect(r.hardwareEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ device: "wifi", op: "active", active: true }),
        expect.objectContaining({ device: "adc", op: "read", pin: 4 }),
      ]),
    );
  });
});
