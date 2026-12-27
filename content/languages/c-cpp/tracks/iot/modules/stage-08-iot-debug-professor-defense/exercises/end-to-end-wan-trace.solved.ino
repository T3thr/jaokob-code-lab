#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <WebServer.h>

const int LED_PIN = 23;
const int SOIL_PIN = 34;
WiFiClientSecure net;
PubSubClient mqtt(net);
WebServer server(80);
int lastPct = 0;

void handleStatus() {
  server.send(200, "application/json", "{\"soil\":" + String(lastPct) + "}");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, HIGH);
  WiFi.mode(WIFI_STA);
  WiFi.begin("LabWiFi", "pass");
  net.setCACert("PLACEHOLDER_CA_PEM");
  mqtt.setServer("broker.example", 8883);
  mqtt.connect("esp32-wan");
  int raw = analogRead(SOIL_PIN);
  float volts = raw * 3.3 / 4095;
  lastPct = map(raw, 0, 4095, 0, 100);
  mqtt.publish("nu01/wan/soil", String(lastPct));
  Serial.print("V=");
  Serial.print(volts, 2);
  Serial.println(" pct=" + String(lastPct));
  server.on("/status", handleStatus);
  server.begin();
}

void loop() {
  mqtt.loop();
  server.handleClient();
}
