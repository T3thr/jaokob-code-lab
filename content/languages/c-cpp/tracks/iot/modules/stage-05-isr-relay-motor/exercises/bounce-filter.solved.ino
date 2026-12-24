/*
 * กรองขอบที่กระเด้ง · เฉลย
 */
const unsigned long LOCKOUT_MS = 50;
const unsigned long EDGES[] = {1000, 1003, 1007, 1500, 1504, 1511};
const int EDGE_COUNT = sizeof(EDGES) / sizeof(EDGES[0]);
unsigned long lastEdgeMs = 0;

void onEdge(unsigned long now) {
  if (now - lastEdgeMs < LOCKOUT_MS) return; // ยังอยู่ในช่วงกระเด้งของการกดเดิม
  lastEdgeMs = now;
  Serial.print("press at ");
  Serial.println(now);
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < EDGE_COUNT; i++) onEdge(EDGES[i]);
}

void loop() {}
