#include <WiFi.h>
#include <esp_now.h>

struct struct_message {
  char a[32];
  int b;
  float c;
  bool d;
};

struct_message myData;
uint8_t peerMac[6] = { 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF };

void OnDataSent(const wifi_tx_info_t *info, esp_now_send_status_t status) {
  Serial.println(status == ESP_NOW_SEND_SUCCESS ? "SEND OK" : "SEND FAIL");
}

void setup() {
  Serial.begin(115200);
  ledcAttach(18, 5000, 8);
  ledcWrite(18, 128);
  Serial.println("CORE3 PWM OK");

  WiFi.mode(WIFI_STA);
  esp_now_init();
  esp_now_register_send_cb(OnDataSent);
  esp_now_peer_info_t peer;
  esp_now_add_peer(&peer);
  myData.b = analogRead(34);
  Serial.println("SIZE=" + String(sizeof(myData)));
  esp_now_send(peerMac, &myData, sizeof(myData));
}

void loop() {}
