# i-Tantra Hybrid Ecosystem — Physical Device Test Plan

*(Note: Physical hardware testing has **NOT** been executed in CI/headless automation. Record actual device models, OS versions, and observed results below when testing on hardware.)*

## Test Hardware Required
- **Device A:** Android Phone 1 (`i-Tantra-Hybrid.apk` installed; Android 11+) — Model / Android Ver: `_________________`
- **Device B:** Android Phone 2 (`i-Tantra-Hybrid.apk` installed; Android 11+) — Model / Android Ver: `_________________`
- **Host C:** Windows Laptop running Web app in Chrome/Edge (`navigator.bluetooth`, `navigator.serial`, WebRTC) — OS / Browser: `_________________`
- **Networks:** Mobile Internet (4G/5G/Wi-Fi), Android Personal Hotspot, Airplane/Offline Mode.

---

## 15-Scenario Execution Matrix

| # | Scenario | Steps | Expected Result | Observed Result (Pass/Fail) |
|---:|---|---|---|---|
| 1 | **Android↔Android (Internet WS)** | Register User on Phone A & Dept on Phone B; send DM + verify WS receipt | Instant delivery, `ACCEPTED` → `DELIVERED` → `READ` | `Pending manual run` |
| 2 | **Android↔Web** | Send text/voice dispatch from Phone A to Web user on Laptop C | Web displays packet + TTS if enabled; receipt updates on Phone A | `Pending manual run` |
| 3 | **Web↔Android** | Reply from Web Department Dashboard to Phone A | Phone A receives message + notification | `Pending manual run` |
| 4 | **Web↔Web** | Two browser sessions (Normal + Incognito/second profile) chat over cloud WS | Real-time delivery & read receipts | `Pending manual run` |
| 5 | **Bluetooth RFCOMM/SPP** | Disconnect Internet; pair Phone A & Phone B via Bluetooth RFCOMM; send packet | Packet delivered locally with CRC32 ACK | `Pending manual run` |
| 6 | **Bluetooth LE GATT (`BleGattBridge`)** | Start Android app (BT enabled) -> Web Settings → `PAIR BT` → select Phone A | Chrome Web Bluetooth connects to Nordic UART (`6e400001-...`); JSON packet exchanged | `Pending manual run` |
| 7 | **Wi-Fi Direct (Port 8988)** | Enable Wi-Fi Direct on Phone A & Phone B; connect & transmit message | Direct TCP `8988` delivery with zero Internet | `Pending manual run` |
| 8 | **LAN UDP (8989) + Hotspot Bridge (8765)** | Laptop C joins Phone A Hotspot; open Settings → add `http://<phone-ip>:8765` | Web `/api/v1/health` succeeds; messages sync to Android app offline | `Pending manual run` |
| 9 | **Internet Disconnection Queue** | Enable Airplane/offline on Phone A & Web C; queue 5 messages each | Both store messages persistently (Room / IndexedDB) with `PENDING` status | `Pending manual run` |
| 10 | **Offline Reconnect Sync** | Restore Internet without reinstalling/refreshing | WorkManager / Web `syncPush` delivers all 5 messages once (idempotent, 0 duplicates) | `Pending manual run` |
| 11 | **GPS Location Privacy** | Share emergency GPS vs non-emergency private GPS | Authorized Dept/recipient sees coordinates; unauthorized user gets `403` | `Pending manual run` |
| 12 | **SOS Lifecycle (Simulated)** | Trigger simulated test SOS to `MEDICAL` from Phone A; Dept Phone B taps `ACKNOWLEDGE` → `RESOLVE` | Alarm/status propagates to sender & responder (**DO NOT contact real emergency services**) | `Pending manual run` |
| 13 | **Department Routing** | Send SOS to `FIRE`; check `MEDICAL` & `NDRF` accounts | Only `FIRE` receives alert; isolated from `MEDICAL` | `Pending manual run` |
| 14 | **Notifications + TalkBack** | Receive SOS while Phone A backgrounded with TalkBack enabled | FCM/local alert announced via TalkBack with readable labels | `Pending manual run` |
| 15 | **Multilingual Speech (STT/TTS)** | Switch between Hindi (`hi`), Marathi (`mr`), and English (`en`); dictate + TTS | Offline STT + TTS speaks accurately across bundled/OS packs | `Pending manual run` |
