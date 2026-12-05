#include <Arduino.h>
#include <avr/pgmspace.h>

#include "job.h" // hardcoded JSON exported by the DxfBends web app (in PROGMEM)

// ---------------------------------------------------------------------------
// Pin mapping (Uno). Step/dir of each stepper driver.
// ---------------------------------------------------------------------------
static const uint8_t FEED_STEP_PIN = 2;
static const uint8_t FEED_DIR_PIN = 3;
static const uint8_t BEND_STEP_PIN = 4;
static const uint8_t BEND_DIR_PIN = 5;

// ---------------------------------------------------------------------------
// Motion configuration
// ---------------------------------------------------------------------------
static const float FEED_STEPS_PER_MM = 200.0f;         // feeder stepper: full steps per mm of wire
static const float BEND_STEPS_PER_DEG = 200.0f / 360.0f; // bender: 1.8 deg/step, no microstepping
static const unsigned long STEP_PULSE_US = 500;        // half-period of the step pulse
static const unsigned long DWELL_MS = 120;             // pause between feed and bend

// Direction levels (adjust to match driver wiring)
static const uint8_t FEED_FORWARD = HIGH;
static const uint8_t BEND_CCW = HIGH; // positive machine angle
static const uint8_t BEND_CW = LOW;   // negative machine angle

// The bender is assumed homed before startup: no homing move is performed.

static void stepOnce(uint8_t stepPin) {
  digitalWrite(stepPin, HIGH);
  delayMicroseconds(STEP_PULSE_US);
  digitalWrite(stepPin, LOW);
  delayMicroseconds(STEP_PULSE_US);
}

static void runFeed(float mm) {
  if (mm <= 0.0f) return;
  digitalWrite(FEED_DIR_PIN, FEED_FORWARD);
  long steps = lround(mm * FEED_STEPS_PER_MM);
  Serial.print(F("  feed "));
  Serial.print(mm, 3);
  Serial.print(F(" mm ("));
  Serial.print(steps);
  Serial.println(F(" steps)"));
  for (long i = 0; i < steps; i++) stepOnce(FEED_STEP_PIN);
}

static void runBend(float machineAngleDeg) {
  if (machineAngleDeg == 0.0f) return;
  digitalWrite(BEND_DIR_PIN, machineAngleDeg >= 0.0f ? BEND_CCW : BEND_CW);
  long steps = lround(fabs(machineAngleDeg) * BEND_STEPS_PER_DEG);
  Serial.print(F("  bend "));
  Serial.print(machineAngleDeg, 3);
  Serial.print(machineAngleDeg >= 0.0f ? F(" deg CCW (") : F(" deg CW ("));
  Serial.print(steps);
  Serial.println(F(" steps)"));
  for (long i = 0; i < steps; i++) stepOnce(BEND_STEP_PIN);
}

static void blinkStartup() {
  // announce startup: blink the builtin LED for 3 seconds
  Serial.println(F("[startup] blinking LED for 3s"));
  unsigned long start = millis();
  while (millis() - start < 3000UL) {
    digitalWrite(LED_BUILTIN, HIGH);
    delay(250);
    digitalWrite(LED_BUILTIN, LOW);
    delay(250);
  }
  Serial.println(F("[startup] done"));
}

// ---------------------------------------------------------------------------
// Minimal streaming reader for our known JSON schema, reading from PROGMEM so
// the job never occupies RAM (the Uno has only 2KB). Extracts each bend's
// feedMm / machineAngleDeg and runs it immediately.
// ---------------------------------------------------------------------------
static char jobChar(size_t i) { return (char)pgm_read_byte(&JOB_JSON[i]); }

static size_t jobLen() {
  size_t i = 0;
  while (jobChar(i) != '\0') i++;
  return i;
}

// find `key` (e.g. "\"bends\"") starting at `from`; returns index just after the key
static size_t findKey(const char* key, size_t from) {
  size_t klen = strlen(key);
  size_t len = jobLen();
  for (size_t i = from; i + klen + 1 < len; i++) {
    bool match = true;
    for (size_t k = 0; k < klen; k++) {
      if (jobChar(i + k) != key[k]) { match = false; break; }
    }
    if (match) return i + klen;
  }
  return len;
}

// parse a number starting at or after `pos` in flash (skips whitespace first);
// returns value and advances pos past it
static float readNumber(size_t& pos) {
  char buf[16];
  size_t n = 0;
  while (jobChar(pos) == ' ' || jobChar(pos) == '\n' || jobChar(pos) == '\t' || jobChar(pos) == '\r') pos++;
  while (n < sizeof(buf) - 1) {
    char c = jobChar(pos);
    if ((c >= '0' && c <= '9') || c == '-' || c == '+' || c == '.' || c == 'e' || c == 'E') {
      buf[n++] = c;
      pos++;
    } else break;
  }
  buf[n] = '\0';
  return atof(buf);
}

static void runJob() {
  Serial.println(F("[job] parsing hardcoded JSON from flash"));
  size_t len = jobLen();
  size_t pos = findKey("\"bends\"", 0);
  if (pos >= len) {
    Serial.println(F("[job] ERROR: no \"bends\" key found"));
    return;
  }
  // advance to the opening '[' of the bends array
  while (pos < len && jobChar(pos) != '[') pos++;
  pos++;

  int count = 0;
  while (pos < len) {
    // next bend object
    while (pos < len && jobChar(pos) != '{') {
      if (jobChar(pos) == ']') return; // end of array
      pos++;
    }
    if (pos >= len) return;
    pos++; // past '{'
    float feedMm = 0.0f, machineAngleDeg = 0.0f;
    size_t end = pos;
    while (end < len && jobChar(end) != '}') end++;
    size_t p = pos;
    while (p < end) {
      size_t k = findKey("\"feedMm\"", p);
      if (k >= end) break;
      p = k;
      while (p < end && jobChar(p) != ':') p++;
      p++;
      feedMm = readNumber(p);
      size_t k2 = findKey("\"machineAngleDeg\"", p);
      if (k2 >= end) break;
      p = k2;
      while (p < end && jobChar(p) != ':') p++;
      p++;
      machineAngleDeg = readNumber(p);
      break;
    }
    pos = end + 1;
    count++;
    Serial.print(F("[job] bend #"));
    Serial.print(count);
    Serial.print(F(" feedMm="));
    Serial.print(feedMm, 3);
    Serial.print(F(" machineAngleDeg="));
    Serial.println(machineAngleDeg, 3);

    // Feed and bend run SEQUENTIALLY: the feed must complete so the bend
    // starts exactly at the tangent point. Running them concurrently would
    // drag the wire through the bending pin mid-bend.
    runFeed(feedMm);
    delay(DWELL_MS);
    runBend(machineAngleDeg);
    delay(DWELL_MS);
  }
  Serial.print(F("[job] sequence complete, bends executed="));
  Serial.println(count);
}

void setup() {
  Serial.begin(9600);
  Serial.println(F("[setup] WireBender firmware starting"));
  Serial.println(F("[setup] bender assumed homed (no homing move)"));

  pinMode(LED_BUILTIN, OUTPUT);
  pinMode(FEED_STEP_PIN, OUTPUT);
  pinMode(FEED_DIR_PIN, OUTPUT);
  pinMode(BEND_STEP_PIN, OUTPUT);
  pinMode(BEND_DIR_PIN, OUTPUT);
  digitalWrite(FEED_STEP_PIN, LOW);
  digitalWrite(BEND_STEP_PIN, LOW);
  Serial.println(F("[setup] step/dir pins configured (feed D2/D3, bend D4/D5)"));

  blinkStartup();
  runJob();
  digitalWrite(LED_BUILTIN, HIGH); // solid on = sequence finished
  Serial.println(F("[done] LED solid on, sequence finished"));
}

void loop() {
  // nothing — the sequence runs once in setup()
}
