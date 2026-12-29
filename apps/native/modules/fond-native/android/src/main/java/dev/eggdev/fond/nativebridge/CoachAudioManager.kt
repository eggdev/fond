package dev.eggdev.fond.nativebridge

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

class CoachAudioManager(private val context: Context) {
  private val mainHandler = Handler(Looper.getMainLooper())
  private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
  private val sampleRate = 44100
  private val toneCache = ConcurrentHashMap<String, ShortArray>()

  @Volatile private var tts: TextToSpeech? = null
  @Volatile private var ttsReady = false
  @Volatile private var initializing = false
  @Volatile private var shutdownCalled = false
  @Volatile private var pendingUtterance: Pair<String, Boolean>? = null
  @Volatile private var activeFocusRequest: AudioFocusRequest? = null
  @Volatile private var activeTrack: AudioTrack? = null

  private val speechAttributes: AudioAttributes =
    AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
      .build()

  private val toneAttributes: AudioAttributes =
    AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()

  private fun ensureTts() {
    if (shutdownCalled || ttsReady || initializing) return
    initializing = true
    mainHandler.post {
      if (shutdownCalled) {
        initializing = false
        return@post
      }
      try {
        val engine =
          TextToSpeech(context.applicationContext) { status ->
            initializing = false
            if (shutdownCalled) return@TextToSpeech
            if (status == TextToSpeech.SUCCESS) {
              val instance = tts ?: return@TextToSpeech
              instance.language = Locale.US
              instance.setSpeechRate(1.03f)
              instance.setAudioAttributes(speechAttributes)
              instance.setOnUtteranceProgressListener(
                object : UtteranceProgressListener() {
                  override fun onStart(utteranceId: String?) {
                    requestDuckFocus()
                  }

                  override fun onDone(utteranceId: String?) {
                    abandonDuckFocus()
                  }

                  @Deprecated("Deprecated in Java")
                  override fun onError(utteranceId: String?) {
                    abandonDuckFocus()
                  }

                  override fun onError(utteranceId: String?, errorCode: Int) {
                    abandonDuckFocus()
                  }
                },
              )
              ttsReady = true
              val queued = pendingUtterance
              pendingUtterance = null
              if (queued != null) {
                speakNow(queued.first, queued.second)
              }
            }
          }
        tts = engine
      } catch (_: Throwable) {
        initializing = false
      }
    }
  }

  private fun requestDuckFocus() {
    val manager = audioManager ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val existing = activeFocusRequest
      if (existing != null) return
      val req =
        AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
          .setAudioAttributes(speechAttributes)
          .setOnAudioFocusChangeListener {}
          .build()
      activeFocusRequest = req
      try {
        manager.requestAudioFocus(req)
      } catch (_: Throwable) {
        activeFocusRequest = null
      }
    }
  }

  private fun abandonDuckFocus() {
    val manager = audioManager ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val req = activeFocusRequest ?: return
      activeFocusRequest = null
      try {
        manager.abandonAudioFocusRequest(req)
      } catch (_: Throwable) {
        // Ignore focus cleanup errors.
      }
    }
  }

  private fun speakNow(text: String, interrupt: Boolean) {
    val engine = tts ?: return
    val mode = if (interrupt) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
    val id = UUID.randomUUID().toString()
    try {
      engine.speak(text, mode, null, id)
    } catch (_: Throwable) {
      abandonDuckFocus()
    }
  }

  fun speak(text: String, interrupt: Boolean): Boolean {
    val trimmed = text.trim()
    if (shutdownCalled || trimmed.isEmpty()) return false
    if (!ttsReady) {
      pendingUtterance = Pair(trimmed, interrupt)
      ensureTts()
      return true
    }
    mainHandler.post { speakNow(trimmed, interrupt) }
    return true
  }

  private fun synthesizeNote(freqHz: Double, durationMs: Int, peakAmplitude: Float): ShortArray {
    val totalSamples = (sampleRate * durationMs) / 1000
    val attackSamples = (sampleRate * 10) / 1000
    val samples = ShortArray(totalSamples)
    for (i in 0 until totalSamples) {
      val t = i.toDouble() / sampleRate.toDouble()
      val attack =
        if (i < attackSamples) {
          0.5 * (1.0 - kotlin.math.cos(PI * i.toDouble() / attackSamples.toDouble()))
        } else {
          1.0
        }
      val decayProgress = (i.toDouble() / totalSamples.toDouble())
      val decay = exp(-3.4 * decayProgress)
      val wave = sin(2.0 * PI * freqHz * t)
      val sample = (wave * attack * decay * peakAmplitude * Short.MAX_VALUE).toInt()
      samples[i] = sample.coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
    }
    return samples
  }

  private fun concatSamples(vararg parts: ShortArray): ShortArray {
    var total = 0
    for (part in parts) total += part.size
    val out = ShortArray(total)
    var offset = 0
    for (part in parts) {
      System.arraycopy(part, 0, out, offset, part.size)
      offset += part.size
    }
    return out
  }

  private fun silence(durationMs: Int): ShortArray = ShortArray((sampleRate * durationMs) / 1000)

  private fun samplesForKind(kind: String): ShortArray {
    val cached = toneCache[kind]
    if (cached != null) return cached
    val built =
      when (kind) {
        "transition" ->
          concatSamples(
            synthesizeNote(660.0, 55, 0.20f),
            silence(20),
            synthesizeNote(880.0, 75, 0.20f),
          )
        "complete" ->
          concatSamples(
            synthesizeNote(587.33, 60, 0.22f),
            silence(18),
            synthesizeNote(739.99, 60, 0.22f),
            silence(18),
            synthesizeNote(880.0, 90, 0.22f),
          )
        else -> synthesizeNote(660.0, 75, 0.18f)
      }
    toneCache[kind] = built
    return built
  }

  fun playBeep(kind: String): Boolean {
    if (shutdownCalled) return false
    val samples = samplesForKind(kind)
    val durationMs = ((samples.size.toLong() * 1000L) / sampleRate.toLong()).coerceAtLeast(60L)
    mainHandler.post {
      if (shutdownCalled) return@post
      try {
        activeTrack?.let { prev ->
          try {
            prev.stop()
            prev.release()
          } catch (_: Throwable) {
            // Ignore stale AudioTrack cleanup errors.
          }
          activeTrack = null
        }
        val byteSize = samples.size * 2
        val format =
          AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(sampleRate)
            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
            .build()
        val track =
          AudioTrack.Builder()
            .setAudioAttributes(toneAttributes)
            .setAudioFormat(format)
            .setBufferSizeInBytes(byteSize)
            .setTransferMode(AudioTrack.MODE_STATIC)
            .build()
        if (track.state != AudioTrack.STATE_INITIALIZED) {
          track.release()
          return@post
        }
        track.write(samples, 0, samples.size)
        activeTrack = track
        track.play()
        mainHandler.postDelayed(
          {
            if (activeTrack === track) {
              activeTrack = null
            }
            try {
              track.stop()
              track.release()
            } catch (_: Throwable) {
              // Ignore cleanup errors.
            }
          },
          durationMs + 80L,
        )
      } catch (_: Throwable) {
        // Ignore audio output errors on restricted devices.
      }
    }
    return true
  }

  fun stop(): Boolean {
    pendingUtterance = null
    mainHandler.post {
      try {
        tts?.stop()
      } catch (_: Throwable) {
        // Ignore TTS stop errors.
      }
      abandonDuckFocus()
      activeTrack?.let { track ->
        activeTrack = null
        try {
          track.stop()
          track.release()
        } catch (_: Throwable) {
          // Ignore AudioTrack stop errors.
        }
      }
    }
    return true
  }

  fun shutdown() {
    shutdownCalled = true
    pendingUtterance = null
    mainHandler.post {
      try {
        tts?.stop()
        tts?.shutdown()
      } catch (_: Throwable) {
        // Ignore TTS shutdown errors.
      }
      tts = null
      ttsReady = false
      abandonDuckFocus()
      activeTrack?.let { track ->
        activeTrack = null
        try {
          track.stop()
          track.release()
        } catch (_: Throwable) {
          // Ignore AudioTrack release errors.
        }
      }
    }
  }
}
