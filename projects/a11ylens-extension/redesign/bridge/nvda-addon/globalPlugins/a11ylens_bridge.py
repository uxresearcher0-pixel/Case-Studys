# A11yLens bridge for NVDA
#
# Writes what NVDA speaks to %LOCALAPPDATA%\A11yLens\bridge\speech.jsonl, one
# JSON object per line ({"t": epoch ms, "text": "..."}), but only while the file
# capture.on exists in that folder. The A11yLens extension creates capture.on
# when the analyst presses "Capture NVDA speech" and removes it on stop, so
# nothing is written at any other time. The bridge host deletes speech.jsonl
# when capture stops. Nothing is sent over the network.
#
# Hook: speech.extensions.filter_speechSequence where NVDA provides it,
# otherwise a wrapper around speech.speech.speak.

import json
import os
import threading
import time

import globalPluginHandler

try:
	import addonHandler
	addonHandler.initTranslation()
except Exception:  # running outside NVDA (tests) or translations missing
	pass

ADDON_VERSION = "1.0.0"


def bridge_dir():
	override = os.environ.get("A11YLENS_BRIDGE_DIR")
	if override:
		return override
	base = os.environ.get("LOCALAPPDATA") or os.path.join(os.path.expanduser("~"), "AppData", "Local")
	return os.path.join(base, "A11yLens", "bridge")


def sequence_text(seq):
	parts = []
	for item in seq or []:
		if isinstance(item, str):
			s = item.strip()
			if s:
				parts.append(s)
	return " ".join(parts)


class GlobalPlugin(globalPluginHandler.GlobalPlugin):

	def __init__(self, *args, **kwargs):
		super().__init__(*args, **kwargs)
		self._dir = bridge_dir()
		self._flag = os.path.join(self._dir, "capture.on")
		self._speech = os.path.join(self._dir, "speech.jsonl")
		self._alive = os.path.join(self._dir, "alive.json")
		self._lock = threading.Lock()
		self._flagCheckedAt = 0.0
		self._capturing = False
		self._hook = ""
		self._origSpeak = None
		try:
			os.makedirs(self._dir, exist_ok=True)
		except OSError:
			pass
		self._install_hook()
		self._write_alive()

	# -- hook ---------------------------------------------------------------
	def _install_hook(self):
		try:
			from speech.extensions import filter_speechSequence
			filter_speechSequence.register(self._filter)
			self._hook = "filter_speechSequence"
			return
		except Exception:
			pass
		try:
			import speech.speech as sp
			orig = sp.speak
			plugin = self

			def speak(speechSequence, *a, **k):
				plugin._record(speechSequence)
				return orig(speechSequence, *a, **k)

			sp.speak = speak
			self._origSpeak = (sp, orig)
			self._hook = "speech.speak wrapper"
		except Exception:
			self._hook = "none"

	def _filter(self, speechSequence, *args, **kwargs):
		self._record(speechSequence)
		return speechSequence

	# -- capture ------------------------------------------------------------
	def _is_capturing(self):
		now = time.time()
		if now - self._flagCheckedAt > 0.25:
			self._flagCheckedAt = now
			self._capturing = os.path.exists(self._flag)
		return self._capturing

	def _record(self, speechSequence):
		try:
			if not self._is_capturing():
				return
			text = sequence_text(speechSequence)
			if not text:
				return
			line = json.dumps({"t": int(time.time() * 1000), "text": text[:2000]}, ensure_ascii=False)
			with self._lock:
				with open(self._speech, "a", encoding="utf-8") as f:
					f.write(line + "\n")
		except Exception:
			pass  # never break NVDA speech

	def _write_alive(self):
		try:
			nvda_version = ""
			try:
				import versionInfo
				nvda_version = getattr(versionInfo, "version", "")
			except Exception:
				pass
			with open(self._alive, "w", encoding="utf-8") as f:
				json.dump({"pid": os.getpid(), "started": int(time.time() * 1000), "nvda": nvda_version, "addon": ADDON_VERSION, "hook": self._hook}, f)
		except Exception:
			pass

	def terminate(self, *args, **kwargs):
		try:
			if self._hook == "filter_speechSequence":
				from speech.extensions import filter_speechSequence
				filter_speechSequence.unregister(self._filter)
			elif self._origSpeak:
				mod, orig = self._origSpeak
				mod.speak = orig
		except Exception:
			pass
		for p in (self._alive,):
			try:
				os.remove(p)
			except OSError:
				pass
		super().terminate(*args, **kwargs)
