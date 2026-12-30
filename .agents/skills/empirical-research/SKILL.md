---
name: empirical-research
description: Test a Fond claim about performance, isolation, offline recovery or sensor behavior.
---

# Test one claim at a time

1. Write the expected observation and a counterexample. Record revision, device, OS, network, account scope and fixture.
2. Reproduce before the change. Compare the same workout, camera and motion settings. For a 60 fps target, record a frame-time trace and count frames over 16.7 ms on the device.
3. For sync, cut the network, edit, reconnect and inspect a second device. Check for duplicate events. Repeat with a different household and expect refusal.
4. Validate the bytes a user receives. Never retain private workouts, session cookies or raw sensor data in shared evidence.
5. Report failures and untested conditions. Physical HealthKit and BLE Peloton checks need dev-hub hardware. A simulator or web label cannot prove a measurement.
