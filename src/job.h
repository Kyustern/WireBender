// Hardcoded bend job: JSON exported by the DxfBends web app (Copy JSON).
// Stored in flash (PROGMEM) — the Uno only has 2KB of RAM.
// Regenerate by pasting a fresh web app export over the raw string below.
#pragma once
#include <avr/pgmspace.h>

static const char JOB_JSON[] PROGMEM = R"JSON({
  "path": "path-0",
  "wire": {
    "diameter": 4,
    "kFactor": 0.33,
    "springbackCoeff": 0.015,
    "material": "Mild steel (C1018)"
  },
  "head": {
    "pinDiameter": 8,
    "armLength": 11
  },
  "overbendFactor": 1.0225,
  "totalWireLength": 160.39099719223813,
  "bends": [
    {
      "n": 1,
      "feedMm": 0,
      "targetAngleDeg": -36.474,
      "machineAngleDeg": -37.294,
      "direction": "CW"
    },
    {
      "n": 2,
      "feedMm": 0.929,
      "targetAngleDeg": -11.845,
      "machineAngleDeg": -12.111,
      "direction": "CW"
    },
    {
      "n": 3,
      "feedMm": 1.756,
      "targetAngleDeg": -4.023,
      "machineAngleDeg": -4.113,
      "direction": "CW"
    },
    {
      "n": 4,
      "feedMm": 2.688,
      "targetAngleDeg": -2.553,
      "machineAngleDeg": -2.611,
      "direction": "CW"
    },
    {
      "n": 5,
      "feedMm": 3.114,
      "targetAngleDeg": -1.415,
      "machineAngleDeg": -1.447,
      "direction": "CW"
    },
    {
      "n": 6,
      "feedMm": 1.586,
      "targetAngleDeg": -1.132,
      "machineAngleDeg": -1.157,
      "direction": "CW"
    },
    {
      "n": 7,
      "feedMm": 3.32,
      "targetAngleDeg": -1.405,
      "machineAngleDeg": -1.436,
      "direction": "CW"
    },
    {
      "n": 8,
      "feedMm": 3.204,
      "targetAngleDeg": -1.337,
      "machineAngleDeg": -1.367,
      "direction": "CW"
    },
    {
      "n": 9,
      "feedMm": 1.439,
      "targetAngleDeg": -1.819,
      "machineAngleDeg": -1.86,
      "direction": "CW"
    },
    {
      "n": 10,
      "feedMm": 2.747,
      "targetAngleDeg": -3.419,
      "machineAngleDeg": -3.496,
      "direction": "CW"
    },
    {
      "n": 11,
      "feedMm": 2.157,
      "targetAngleDeg": -7.142,
      "machineAngleDeg": -7.302,
      "direction": "CW"
    },
    {
      "n": 12,
      "feedMm": 2.166,
      "targetAngleDeg": -15.312,
      "machineAngleDeg": -15.656,
      "direction": "CW"
    },
    {
      "n": 13,
      "feedMm": 0.74,
      "targetAngleDeg": -18.879,
      "machineAngleDeg": -19.304,
      "direction": "CW"
    },
    {
      "n": 14,
      "feedMm": 0.476,
      "targetAngleDeg": -14.36,
      "machineAngleDeg": -14.683,
      "direction": "CW"
    },
    {
      "n": 15,
      "feedMm": 2.143,
      "targetAngleDeg": -5.107,
      "machineAngleDeg": -5.222,
      "direction": "CW"
    },
    {
      "n": 16,
      "feedMm": 2.355,
      "targetAngleDeg": -2.354,
      "machineAngleDeg": -2.407,
      "direction": "CW"
    },
    {
      "n": 17,
      "feedMm": 2.943,
      "targetAngleDeg": -1.325,
      "machineAngleDeg": -1.355,
      "direction": "CW"
    },
    {
      "n": 18,
      "feedMm": 2.222,
      "targetAngleDeg": -0.811,
      "machineAngleDeg": -0.829,
      "direction": "CW"
    },
    {
      "n": 19,
      "feedMm": 2.435,
      "targetAngleDeg": -1.32,
      "machineAngleDeg": -1.35,
      "direction": "CW"
    },
    {
      "n": 20,
      "feedMm": 2.616,
      "targetAngleDeg": -1.982,
      "machineAngleDeg": -2.027,
      "direction": "CW"
    },
    {
      "n": 21,
      "feedMm": 2.84,
      "targetAngleDeg": -2.412,
      "machineAngleDeg": -2.466,
      "direction": "CW"
    },
    {
      "n": 22,
      "feedMm": 3.129,
      "targetAngleDeg": -2.649,
      "machineAngleDeg": -2.709,
      "direction": "CW"
    },
    {
      "n": 23,
      "feedMm": 3.521,
      "targetAngleDeg": -1.993,
      "machineAngleDeg": -2.038,
      "direction": "CW"
    },
    {
      "n": 24,
      "feedMm": 1.864,
      "targetAngleDeg": -1.176,
      "machineAngleDeg": -1.203,
      "direction": "CW"
    },
    {
      "n": 25,
      "feedMm": 1.959,
      "targetAngleDeg": -1.542,
      "machineAngleDeg": -1.576,
      "direction": "CW"
    },
    {
      "n": 26,
      "feedMm": 4.128,
      "targetAngleDeg": -1.449,
      "machineAngleDeg": -1.482,
      "direction": "CW"
    },
    {
      "n": 27,
      "feedMm": 1.988,
      "targetAngleDeg": -0.984,
      "machineAngleDeg": -1.006,
      "direction": "CW"
    },
    {
      "n": 28,
      "feedMm": 1.916,
      "targetAngleDeg": -1.647,
      "machineAngleDeg": -1.684,
      "direction": "CW"
    },
    {
      "n": 29,
      "feedMm": 3.589,
      "targetAngleDeg": -2.095,
      "machineAngleDeg": -2.142,
      "direction": "CW"
    },
    {
      "n": 30,
      "feedMm": 1.395,
      "targetAngleDeg": -3.062,
      "machineAngleDeg": -3.131,
      "direction": "CW"
    },
    {
      "n": 31,
      "feedMm": 2.143,
      "targetAngleDeg": -8.304,
      "machineAngleDeg": -8.49,
      "direction": "CW"
    },
    {
      "n": 32,
      "feedMm": 1.043,
      "targetAngleDeg": -24.95,
      "machineAngleDeg": -25.512,
      "direction": "CW"
    },
    {
      "n": 33,
      "feedMm": 0,
      "targetAngleDeg": -37.96,
      "machineAngleDeg": -38.814,
      "direction": "CW"
    },
    {
      "n": 34,
      "feedMm": 0,
      "targetAngleDeg": -32.951,
      "machineAngleDeg": -33.693,
      "direction": "CW"
    },
    {
      "n": 35,
      "feedMm": 0,
      "targetAngleDeg": -18.845,
      "machineAngleDeg": -19.269,
      "direction": "CW"
    },
    {
      "n": 36,
      "feedMm": 2.268,
      "targetAngleDeg": -4.392,
      "machineAngleDeg": -4.491,
      "direction": "CW"
    },
    {
      "n": 37,
      "feedMm": 2.331,
      "targetAngleDeg": 0.092,
      "machineAngleDeg": 0.094,
      "direction": "CCW"
    },
    {
      "n": 38,
      "feedMm": 2.881,
      "targetAngleDeg": -0.07,
      "machineAngleDeg": -0.071,
      "direction": "CW"
    },
    {
      "n": 39,
      "feedMm": 3.084,
      "targetAngleDeg": -0.506,
      "machineAngleDeg": -0.517,
      "direction": "CW"
    },
    {
      "n": 40,
      "feedMm": 2.068,
      "targetAngleDeg": -0.938,
      "machineAngleDeg": -0.959,
      "direction": "CW"
    },
    {
      "n": 41,
      "feedMm": 3.114,
      "targetAngleDeg": -1.366,
      "machineAngleDeg": -1.397,
      "direction": "CW"
    },
    {
      "n": 42,
      "feedMm": 3.081,
      "targetAngleDeg": -1.135,
      "machineAngleDeg": -1.161,
      "direction": "CW"
    },
    {
      "n": 43,
      "feedMm": 2.009,
      "targetAngleDeg": -1.12,
      "machineAngleDeg": -1.145,
      "direction": "CW"
    },
    {
      "n": 44,
      "feedMm": 3.05,
      "targetAngleDeg": -1.119,
      "machineAngleDeg": -1.144,
      "direction": "CW"
    },
    {
      "n": 45,
      "feedMm": 1.981,
      "targetAngleDeg": -1.159,
      "machineAngleDeg": -1.185,
      "direction": "CW"
    },
    {
      "n": 46,
      "feedMm": 3.045,
      "targetAngleDeg": -1.386,
      "machineAngleDeg": -1.418,
      "direction": "CW"
    },
    {
      "n": 47,
      "feedMm": 3.153,
      "targetAngleDeg": -1.089,
      "machineAngleDeg": -1.114,
      "direction": "CW"
    },
    {
      "n": 48,
      "feedMm": 2.172,
      "targetAngleDeg": -1.08,
      "machineAngleDeg": -1.104,
      "direction": "CW"
    },
    {
      "n": 49,
      "feedMm": 3.449,
      "targetAngleDeg": -1.237,
      "machineAngleDeg": -1.265,
      "direction": "CW"
    },
    {
      "n": 50,
      "feedMm": 2.284,
      "targetAngleDeg": -1.201,
      "machineAngleDeg": -1.228,
      "direction": "CW"
    },
    {
      "n": 51,
      "feedMm": 2.219,
      "targetAngleDeg": -1.901,
      "machineAngleDeg": -1.944,
      "direction": "CW"
    },
    {
      "n": 52,
      "feedMm": 3.188,
      "targetAngleDeg": -2.464,
      "machineAngleDeg": -2.52,
      "direction": "CW"
    },
    {
      "n": 53,
      "feedMm": 1.847,
      "targetAngleDeg": -3.094,
      "machineAngleDeg": -3.164,
      "direction": "CW"
    },
    {
      "n": 54,
      "feedMm": 2.626,
      "targetAngleDeg": -4.511,
      "machineAngleDeg": -4.613,
      "direction": "CW"
    },
    {
      "n": 55,
      "feedMm": 2.341,
      "targetAngleDeg": -5.255,
      "machineAngleDeg": -5.373,
      "direction": "CW"
    },
    {
      "n": 56,
      "feedMm": 2.137,
      "targetAngleDeg": -5.889,
      "machineAngleDeg": -6.022,
      "direction": "CW"
    },
    {
      "n": 57,
      "feedMm": 1.682,
      "targetAngleDeg": -9.498,
      "machineAngleDeg": -9.712,
      "direction": "CW"
    },
    {
      "n": 58,
      "feedMm": 0.388,
      "targetAngleDeg": -33.646,
      "machineAngleDeg": -34.404,
      "direction": "CW"
    }
  ]
})JSON";
