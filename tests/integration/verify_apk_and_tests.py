import glob
import os
import xml.etree.ElementTree as ET
import zipfile

hybrid_apk = r"C:\Users\Narendra\Downloads\iTantra-Hybrid\i-Tantra-Hybrid.apk"
orig_apk = r"C:\Users\Narendra\Downloads\iTantra\iTantra-v29.apk"
xml_glob = r"C:\Users\Narendra\Downloads\iTantra-Hybrid\android\app\build\test-results\testDebugUnitTest\TEST-*.xml"

print("HYBRID_APK_BYTES", os.path.getsize(hybrid_apk))
print("ORIG_APK_BYTES", os.path.getsize(orig_apk))
with zipfile.ZipFile(hybrid_apk) as zf:
    for info in zf.infolist():
        if info.filename.startswith("assets/models/stt/"):
            print("APK_MODEL_ENTRY", info.filename, info.file_size)

files = glob.glob(xml_glob)
tot = sum(int(ET.parse(f).getroot().attrib["tests"]) for f in files)
fail = sum(int(ET.parse(f).getroot().attrib["failures"]) + int(ET.parse(f).getroot().attrib["errors"]) for f in files)
skip = sum(int(ET.parse(f).getroot().attrib["skipped"]) for f in files)
print(f"ANDROID_TEST_SUITES={len(files)} TOTAL={tot} FAILED={fail} SKIPPED={skip}")
