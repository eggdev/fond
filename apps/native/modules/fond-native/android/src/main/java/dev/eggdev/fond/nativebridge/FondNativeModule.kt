package dev.eggdev.fond.nativebridge

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FondNativeModule : Module() {
  @Volatile private var sensorManager: PelotonSensorManager? = null
  @Volatile private var coachAudioManager: CoachAudioManager? = null

  private fun getOrCreateSensorManager(): PelotonSensorManager? {
    val ctx = appContext.reactContext ?: return null
    val existing = sensorManager
    if (existing != null) return existing
    return synchronized(this) {
      sensorManager ?: PelotonSensorManager(ctx).also { sensorManager = it }
    }
  }

  private fun getOrCreateCoachAudioManager(): CoachAudioManager? {
    val ctx = appContext.reactContext ?: return null
    val existing = coachAudioManager
    if (existing != null) return existing
    return synchronized(this) {
      coachAudioManager ?: CoachAudioManager(ctx).also { coachAudioManager = it }
    }
  }

  private fun prefs() =
    appContext.reactContext?.getSharedPreferences("dev.eggdev.fond.storage", Context.MODE_PRIVATE)

  override fun definition() = ModuleDefinition {
    Name("FondNative")

    Function("getStorageItem") { key: String ->
      prefs()?.getString(key, null)
    }

    Function("setStorageItem") { key: String, value: String ->
      prefs()?.edit()?.putString(key, value)?.apply()
    }

    Function("pelotonSensorStatus") {
      getOrCreateSensorManager()?.status()?.toMap() ?: unavailableMap()
    }

    Function("startPelotonSensors") {
      getOrCreateSensorManager()?.start()?.toMap() ?: unavailableMap()
    }

    Function("stopPelotonSensors") {
      sensorManager?.stop()
      true
    }

    Function("requestPelotonUsbPermission") {
      getOrCreateSensorManager()?.requestUsbPermission()?.toMap() ?: unavailableMap()
    }

    Function("readPelotonMetrics") {
      getOrCreateSensorManager()?.status()?.toMap() ?: unavailableMap()
    }

    OnActivityEntersForeground {
      getOrCreateCoachAudioManager()?.bindVolumeControlStream(appContext.currentActivity)
    }

    Function("speakCoachCue") { text: String, interrupt: Boolean ->
      val manager = getOrCreateCoachAudioManager()
      manager?.bindVolumeControlStream(appContext.currentActivity)
      manager?.speak(text, interrupt) ?: false
    }

    Function("playCoachBeep") { kind: String ->
      val manager = getOrCreateCoachAudioManager()
      manager?.bindVolumeControlStream(appContext.currentActivity)
      manager?.playBeep(kind) ?: false
    }

    Function("stopCoachAudio") {
      coachAudioManager?.stop() ?: true
    }

    OnDestroy {
      sensorManager?.stop()
      sensorManager = null
      coachAudioManager?.shutdown()
      coachAudioManager = null
    }
  }

  private fun unavailableMap(): Map<String, Any?> =
    mapOf(
      "available" to false,
      "status" to "unavailable",
      "source" to null,
      "cadenceRpm" to 0,
      "resistance" to 0,
      "outputWatts" to 0,
      "speedMph" to 0.0,
      "updatedAtMs" to 0L,
      "framesReceived" to 0L,
      "permissionNeeded" to false,
      "error" to null,
    )
}
