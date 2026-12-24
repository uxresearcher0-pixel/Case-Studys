# Test stand-in for NVDA (Linux). Loads the real A11yLens NVDA add-on module with
# stub NVDA modules, then "speaks" each line read from stdin through the hook the
# add-on registered, exactly as NVDA would call it. Used by v153-test.js.
#   python3 -I fake_nvda.py <path to globalPlugins dir> [--no-filter]
import importlib.util
import json
import sys
import types

plugins_dir = sys.argv[1]
use_filter = "--no-filter" not in sys.argv

# --- stub NVDA modules ---------------------------------------------------------
gph = types.ModuleType("globalPluginHandler")
class GlobalPlugin:
	def __init__(self, *a, **k): pass
	def terminate(self, *a, **k): pass
gph.GlobalPlugin = GlobalPlugin
sys.modules["globalPluginHandler"] = gph

vi = types.ModuleType("versionInfo"); vi.version = "2025.1 (test stub)"; sys.modules["versionInfo"] = vi

speech = types.ModuleType("speech")
speech_speech = types.ModuleType("speech.speech")
spoken = []
def speak(seq, *a, **k): spoken.append(seq)
speech_speech.speak = speak
speech.speech = speech_speech
sys.modules["speech"] = speech
sys.modules["speech.speech"] = speech_speech
if use_filter:
	ext = types.ModuleType("speech.extensions")
	class Filter:
		def __init__(self): self.handlers = []
		def register(self, h): self.handlers.append(h)
		def unregister(self, h): self.handlers.remove(h)
		def apply(self, seq):
			for h in self.handlers: seq = h(seq)
			return seq
	ext.filter_speechSequence = Filter()
	speech.extensions = ext
	sys.modules["speech.extensions"] = ext

# --- load the real add-on -----------------------------------------------------
spec = importlib.util.spec_from_file_location("a11ylens_bridge", f"{plugins_dir}/a11ylens_bridge.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
plugin = mod.GlobalPlugin()
print(json.dumps({"ready": True, "hook": plugin._hook}), flush=True)

for line in sys.stdin:
	line = line.strip()
	if not line:
		continue
	if line == "QUIT":
		break
	msg = json.loads(line)
	# NVDA speech sequences mix strings with command objects; include one.
	seq = [msg["text"], object()]
	if use_filter:
		sys.modules["speech.extensions"].filter_speechSequence.apply(seq)
	else:
		sys.modules["speech.speech"].speak(seq)
	print(json.dumps({"spoke": msg["text"]}), flush=True)

plugin.terminate()
print(json.dumps({"terminated": True}), flush=True)
