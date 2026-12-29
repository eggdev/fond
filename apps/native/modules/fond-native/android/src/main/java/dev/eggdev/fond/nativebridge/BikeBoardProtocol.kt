package dev.eggdev.fond.nativebridge

import java.io.IOException
import java.nio.ByteBuffer
import kotlin.math.roundToInt
import kotlin.math.sqrt

internal data class BikeMetrics(
  val cadenceRpm: Int,
  val resistance: Int,
  val outputWatts: Int,
  val speedMph: Double,
) {
  companion object {
    val ZERO = BikeMetrics(cadenceRpm = 0, resistance = 0, outputWatts = 0, speedMph = 0.0)
  }
}

/**
 * Derives Peloton road speed (mph) from instantaneous output power (watts) using the
 * piecewise cubic power-to-speed curve recovered from stock Peloton bikes (PeloMon).
 */
internal fun pelotonSpeedMphFromPower(powerWatts: Double): Double {
  if (!powerWatts.isFinite() || powerWatts < 0.1) return 0.0
  val s = sqrt(powerWatts)
  val raw =
    if (powerWatts < 26.0) {
      0.057 - 0.172 * s + 0.759 * s * s - 0.079 * s * s * s
    } else {
      -1.635 + 2.325 * s - 0.064 * s * s + 0.001 * s * s * s
    }
  return raw.coerceAtLeast(0.0)
}

internal fun bikeMetricsFromRaw(rpm: Int, centiwatts: Long, resistance: Int): BikeMetrics {
  val safeRpm = rpm.coerceIn(0, 250)
  val safeResistance = resistance.coerceIn(0, 100)
  val wattsDouble = (centiwatts.coerceIn(0L, 250_000L)) / 100.0
  return BikeMetrics(
    cadenceRpm = safeRpm,
    resistance = safeResistance,
    outputWatts = wattsDouble.roundToInt(),
    speedMph = pelotonSpeedMphFromPower(wattsDouble),
  )
}

private fun requireFrame(ok: Boolean, problem: String) {
  if (!ok) throw IOException("bad bike board reply: $problem")
}

/**
 * Read-only protocol for the Peloton Bike+ Titan controller (USB 317e:a005).
 * Only sends IDENTIFY and READ_STATUS frames — never writes motor or calibration commands.
 */
internal object BikePlusProtocol {
  const val VENDOR_ID = 0x317E
  const val PRODUCT_ID = 0xA005
  const val BAUD = 115_200
  const val FRAME_SIZE = 256

  val IDENTIFY: ByteArray
    get() = byteArrayOf(0xF5.toByte(), 0x00, 0x26, 0xF6.toByte())

  val READ_STATUS: ByteArray
    get() = byteArrayOf(0xF5.toByte(), 0x52, 0x59, 0xF6.toByte())

  private const val IDENTITY_HEADER = 0xDEADFEED.toInt()
  private const val STATUS_HEADER = 0xDEADBEEF.toInt()
  private const val STATUS_TRAILER = 0xCCDDEEFF.toInt()
  private const val BOOTLOADER = 0xF1FFF0F3.toInt()

  fun checkIdentity(reply: ByteArray) {
    requireFrame(reply.size == FRAME_SIZE, "identity length ${reply.size}")
    val buf = ByteBuffer.wrap(reply)
    requireFrame(buf.getInt(0) == IDENTITY_HEADER, "identity header")
    requireFrame(buf.getInt(4) == STATUS_HEADER, "controller family")
    requireFrame(buf.getInt(50) != BOOTLOADER, "controller in update mode")
  }

  fun decodeStatus(frame: ByteArray): BikeMetrics {
    requireFrame(frame.size == FRAME_SIZE, "status length ${frame.size}")
    val buf = ByteBuffer.wrap(frame)
    requireFrame(buf.getInt(0) == STATUS_HEADER, "status header")
    requireFrame(buf.getInt(FRAME_SIZE - 4) == STATUS_TRAILER, "status trailer")
    return bikeMetricsFromRaw(
      rpm = buf.getInt(32),
      centiwatts = buf.getInt(68).toLong(),
      resistance = buf.getInt(36),
    )
  }
}

/**
 * Read-only protocol for the original Peloton Bike (RB1V) serial board via `SensorData`.
 */
internal object OriginalBikeProtocol {
  private const val REPLY = 0xF1
  private const val COMBINED = 0xE1
  private const val EMERGENCY_BRAKE = 254
  private const val MAX_HEX_CHARS = 96
  private val HEX_SEPARATOR = Regex("[,\\s]+")

  enum class Query(val id: Int, private val digits: Int) {
    RPM(0x41, 3),
    POWER(0x44, 5),
    RESISTANCE(0x49, 3);

    val command: String =
      intArrayOf(0xF5, id, (0xF5 + id) and 0xFF, 0xF6).joinToString(",") { "%02X".format(it) }

    fun decode(frame: ByteArray): Int {
      validate(frame)
      requireFrame(frame.u8(0) == REPLY && frame.u8(1) == id, "not a reply to $name")
      val length = frame.u8(2)
      requireFrame(length == digits || (this == RESISTANCE && length == 4), "length $length for $name")
      return (frame.size - 3 downTo 3).fold(0) { value, i ->
        val digit = frame[i] - '0'.code.toByte()
        requireFrame(digit in 0..9, "non-decimal $name")
        value * 10 + digit
      }
    }
  }

  fun isCombined(frame: ByteArray): Boolean = frame.isNotEmpty() && frame.u8(0) == COMBINED

  fun decodeCombined(frame: ByteArray): BikeMetrics {
    validate(frame)
    requireFrame(frame.size == 11 && frame.u8(0) == COMBINED && frame.u8(1) == Query.RPM.id, "not combined")
    val resistance = frame.u8(4)
    if (resistance == EMERGENCY_BRAKE) {
      return bikeMetricsFromRaw(rpm = 0, centiwatts = 0L, resistance = 100)
    }
    return bikeMetricsFromRaw(
      rpm = frame.u8(3),
      centiwatts = (frame.u8(5) * 256 + frame.u8(6)).toLong() * 100L,
      resistance = resistance,
    )
  }

  fun decodeSeparate(rpm: ByteArray, power: ByteArray, resistance: ByteArray): BikeMetrics =
    bikeMetricsFromRaw(
      rpm = Query.RPM.decode(rpm),
      centiwatts = Query.POWER.decode(power).toLong() * 10L,
      resistance = Query.RESISTANCE.decode(resistance),
    )

  fun parseHex(hex: String?): ByteArray {
    if (hex == null || hex == "TIME_OUT") throw IOException("no reply from board")
    requireFrame(hex.length <= MAX_HEX_CHARS, "oversized")
    val fields = hex.trim().split(HEX_SEPARATOR)
    requireFrame(fields.size in 8..11, "${fields.size} bytes")
    return ByteArray(fields.size) { i ->
      val digits = fields[i].map { Character.digit(it, 16) }
      requireFrame(digits.size == 2 && digits.all { it >= 0 }, "not hex")
      (digits[0] * 16 + digits[1]).toByte()
    }
  }

  private fun validate(frame: ByteArray) {
    val n = frame.size
    requireFrame(n >= 5 && n == frame.u8(2) + 5 && frame.u8(n - 1) == 0xF6, "length or terminator")
    val body = frame.take(n - 2)
    val check =
      if (isCombined(frame)) body.fold(0) { acc, b -> acc xor b.toInt() } else body.sumOf { it.toInt() }
    requireFrame(check.toByte() == frame[n - 2], "checksum")
  }

  private fun ByteArray.u8(i: Int): Int = this[i].toInt() and 0xFF
}
