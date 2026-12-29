package dev.eggdev.fond.nativebridge

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.ServiceConnection
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbDeviceConnection
import android.hardware.usb.UsbEndpoint
import android.hardware.usb.UsbInterface
import android.hardware.usb.UsbManager
import android.os.Binder
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Message
import android.os.Messenger
import android.os.Parcel
import android.os.SystemClock
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.runInterruptible
import java.io.IOException
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.roundToInt

internal data class PelotonSensorSnapshot(
  val available: Boolean,
  val status: String,
  val source: String?,
  val cadenceRpm: Int,
  val resistance: Int,
  val outputWatts: Int,
  val speedMph: Double,
  val updatedAtMs: Long,
  val framesReceived: Long,
  val permissionNeeded: Boolean,
  val error: String?,
) {
  fun toMap(): Map<String, Any?> =
    mapOf(
      "available" to available,
      "status" to status,
      "source" to source,
      "cadenceRpm" to cadenceRpm,
      "resistance" to resistance,
      "outputWatts" to outputWatts,
      "speedMph" to speedMph,
      "updatedAtMs" to updatedAtMs,
      "framesReceived" to framesReceived,
      "permissionNeeded" to permissionNeeded,
      "error" to error,
    )
}

/**
 * Multi-path read-only sensor reader for Peloton Bike and Bike+ tablets.
 *
 * Resolution order:
 * 1. Affernet Binder (`IBikeInterface` / `IV1Interface`) — works on older Peloton firmware (< 3.6.2).
 * 2. AfferFree (`org.afferfree.client.EQUIPMENT`) — shares hardware cleanly if AfferFree/Grupetto is installed.
 * 3. Direct Bike+ Titan USB (`0x317E:0xA005`, CDC-ACM read-only) — works on Bike+ with Affernet 3.6.2+.
 * 4. Original Bike `SensorData` Messenger / `WorkoutMetricsLink` — fallback for non-Bike+ Peloton hardware.
 */
internal class PelotonSensorManager(private val context: Context) {
  private val appContext = context.applicationContext
  private val usbManager: UsbManager? = appContext.getSystemService(UsbManager::class.java)
  private val running = AtomicBoolean(false)
  private val usbPermissionAsked = AtomicBoolean(false)

  private val snapshotRef = AtomicReference(buildUnavailableSnapshot(detectHardwareAvailable()))
  private var scope: CoroutineScope? = null
  private var workerJob: Job? = null

  private var bikeConn: ServiceConnection? = null
  private var v1Conn: ServiceConnection? = null
  private var afferFreeConn: ServiceConnection? = null
  private var workoutMetricsConn: ServiceConnection? = null
  private var usbReceiver: BroadcastReceiver? = null

  @Volatile private var affernetBikeRefused = false
  @Volatile private var affernetV1Refused = false
  @Volatile private var activeSource: String? = null
  @Volatile private var framesReceived = 0L
  @Volatile private var lastFrameRealtimeMs = 0L

  fun status(): PelotonSensorSnapshot {
    val current = snapshotRef.get()
    if (!running.get()) {
      return current.copy(available = detectHardwareAvailable())
    }
    val nowRt = SystemClock.elapsedRealtime()
    if (
      current.status == STATUS_CONNECTED &&
        lastFrameRealtimeMs > 0L &&
        nowRt - lastFrameRealtimeMs > SILENT_AFTER_MS
    ) {
      val stale = current.copy(status = STATUS_DISCONNECTED)
      snapshotRef.set(stale)
      return stale
    }
    return current
  }

  fun start(): PelotonSensorSnapshot {
    val hardwareAvailable = detectHardwareAvailable()
    if (!hardwareAvailable) {
      val unavailable = buildUnavailableSnapshot(false)
      snapshotRef.set(unavailable)
      return unavailable
    }
    if (!running.compareAndSet(false, true)) {
      return status()
    }
    affernetBikeRefused = false
    affernetV1Refused = false
    activeSource = null
    framesReceived = 0L
    lastFrameRealtimeMs = 0L
    usbPermissionAsked.set(false)

    val initial =
      PelotonSensorSnapshot(
        available = true,
        status = STATUS_CONNECTING,
        source = null,
        cadenceRpm = 0,
        resistance = 0,
        outputWatts = 0,
        speedMph = 0.0,
        updatedAtMs = 0L,
        framesReceived = 0L,
        permissionNeeded = false,
        error = null,
      )
    snapshotRef.set(initial)

    registerUsbReceiver()
    val newScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    scope = newScope
    workerJob = newScope.launch { runSensorPipeline() }
    return initial
  }

  fun requestUsbPermission(): PelotonSensorSnapshot {
    val device = findBikePlusUsb() ?: return status()
    val usb = usbManager ?: return status()
    if (usb.hasPermission(device)) {
      if (!running.get()) {
        return start()
      }
      return status()
    }
    usbPermissionAsked.set(true)
    issueUsbPermissionRequest(usb, device)
    val updated =
      snapshotRef
        .get()
        .copy(
          available = true,
          status = STATUS_NEEDS_PERMISSION,
          permissionNeeded = true,
          error = null,
        )
    snapshotRef.set(updated)
    return updated
  }

  fun stop() {
    running.set(false)
    workerJob?.cancel()
    workerJob = null
    scope?.cancel()
    scope = null
    unbindAllServices()
    unregisterUsbReceiver()
    activeSource = null
    val current = snapshotRef.get()
    snapshotRef.set(
      current.copy(
        available = detectHardwareAvailable(),
        status = STATUS_UNAVAILABLE,
        source = null,
        permissionNeeded = false,
      )
    )
  }

  private fun publishFrame(source: String, metrics: BikeMetrics) {
    if (!running.get()) return
    val currentActive = activeSource
    if (currentActive != null && currentActive != source) return
    if (currentActive == null) {
      activeSource = source
      Log.i(TAG, "Adopted Peloton sensor source: $source")
    }
    framesReceived += 1L
    lastFrameRealtimeMs = SystemClock.elapsedRealtime()
    snapshotRef.set(
      PelotonSensorSnapshot(
        available = true,
        status = STATUS_CONNECTED,
        source = source,
        cadenceRpm = metrics.cadenceRpm,
        resistance = metrics.resistance,
        outputWatts = metrics.outputWatts,
        speedMph = metrics.speedMph,
        updatedAtMs = System.currentTimeMillis(),
        framesReceived = framesReceived,
        permissionNeeded = false,
        error = null,
      )
    )
  }

  private fun updateStatus(status: String, permissionNeeded: Boolean = false, error: String? = null) {
    if (!running.get()) return
    val cur = snapshotRef.get()
    if (cur.status == STATUS_CONNECTED && status == STATUS_CONNECTING) return
    snapshotRef.set(
      cur.copy(
        available = true,
        status = status,
        permissionNeeded = permissionNeeded,
        error = error,
      )
    )
  }

  private suspend fun runSensorPipeline() {
    // 1. Start passive binder sources first (zero USB contention if Affernet < 3.6.2 or AfferFree answers).
    tryBindAffernetBike()
    tryBindAffernetV1()
    tryBindAfferFree()

    // Wait briefly for a binder frame or explicit Affernet 3.6.2 refusal.
    val waitStart = SystemClock.elapsedRealtime()
    while (running.get() && activeSource == null && SystemClock.elapsedRealtime() - waitStart < BINDER_GRACE_MS) {
      if (affernetBikeRefused && affernetV1Refused) {
        delay(AFFERFREE_EXTRA_WAIT_MS)
        break
      }
      delay(100L)
    }

    if (!running.get() || activeSource != null) {
      return
    }

    // 2. If Bike+ Titan USB board is present, read it directly over USB CDC-ACM (read-only).
    val usb = usbManager
    val bikePlus = findBikePlusUsb()
    if (usb != null && bikePlus != null) {
      unbindAffernetIfUnused(keepRefused = true)
      runBikePlusUsbLoop(usb)
      return
    }

    // 3. Fallback for Original Bike (RB1V) or G700 via SensorData / WorkoutMetrics.
    if (isOriginalBike(Build.MODEL) || hasSensorDataService()) {
      unbindAffernetIfUnused(keepRefused = false)
      runSensorDataLoop()
      return
    }

    if (hasWorkoutMetricsService()) {
      tryBindWorkoutMetrics()
      return
    }

    updateStatus(STATUS_UNAVAILABLE, error = "No Peloton bike sensor found on this device.")
  }

  private suspend fun runBikePlusUsbLoop(usb: UsbManager) {
    var retryMs = 1_000L
    var stoppedAffernet = false
    var consecutiveErrors = 0

    while (running.get() && activeSource in setOf(null, SOURCE_BIKE_PLUS_USB)) {
      val device = findBikePlusUsb()
      if (device == null) {
        updateStatus(STATUS_DISCONNECTED, error = "Bike+ sensor cable not detected.")
        delay(retryMs)
        retryMs = (retryMs * 2).coerceAtMost(8_000L)
        continue
      }

      if (!usb.hasPermission(device)) {
        if (usbPermissionAsked.compareAndSet(false, true)) {
          issueUsbPermissionRequest(usb, device)
        }
        updateStatus(STATUS_NEEDS_PERMISSION, permissionNeeded = true, error = null)
        delay(500L)
        continue
      }

      var connection: UsbDeviceConnection? = null
      val claimed = mutableListOf<UsbInterface>()
      try {
        val control = device.findInterface(UsbConstants.USB_CLASS_COMM)
        val data = device.findInterface(UsbConstants.USB_CLASS_CDC_DATA)
        val input = data.bulkEndpoint(UsbConstants.USB_DIR_IN)
        val output = data.bulkEndpoint(UsbConstants.USB_DIR_OUT)

        val opened =
          runInterruptible(Dispatchers.IO) { usb.openDevice(device) }
            ?: throw IOException("Could not open Bike+ USB device")
        connection = opened
        for (iface in listOf(control, data)) {
          if (!opened.claimInterface(iface, true)) {
            throw IOException("Bike+ USB interface busy")
          }
          claimed += iface
        }

        val coding =
          ByteBuffer.allocate(7)
            .order(ByteOrder.LITTLE_ENDIAN)
            .putInt(BikePlusProtocol.BAUD)
            .put(0)
            .put(0)
            .put(8)
            .array()
        opened.configureCdc(SET_LINE_CODING, 0, control.id, coding)
        opened.configureCdc(SET_CONTROL_LINE_STATE, 3, control.id, null)

        val identity = runInterruptible(Dispatchers.IO) {
          usbExchange(opened, input, output, BikePlusProtocol.IDENTIFY, USB_IDENTIFY_TIMEOUT_MS)
        }
        BikePlusProtocol.checkIdentity(identity)
        Log.i(TAG, "Connected to Peloton Bike+ Titan USB board")

        consecutiveErrors = 0
        retryMs = 1_000L

        while (running.get() && currentCoroutineContext().isActive) {
          val frame = runInterruptible(Dispatchers.IO) {
            usbExchange(opened, input, output, BikePlusProtocol.READ_STATUS, USB_TIMEOUT_MS)
          }
          val metrics = BikePlusProtocol.decodeStatus(frame)
          publishFrame(SOURCE_BIKE_PLUS_USB, metrics)
          delay(USB_POLL_INTERVAL_MS)
        }
      } catch (e: IOException) {
        consecutiveErrors += 1
        Log.w(TAG, "Bike+ USB read error (#$consecutiveErrors): ${e.message}")
        if (!stoppedAffernet && consecutiveErrors >= 2 && framesReceived == 0L) {
          stoppedAffernet = true
          unbindAffernetIfUnused(keepRefused = false)
          stopAffernetBestEffort()
        }
        val nextStatus = if (framesReceived > 0L) STATUS_DISCONNECTED else STATUS_CONNECTING
        updateStatus(nextStatus, error = e.message)
      } catch (e: Exception) {
        Log.w(TAG, "Bike+ USB unexpected error: ${e.message}")
        updateStatus(STATUS_DISCONNECTED, error = e.message)
      } finally {
        val conn = connection
        if (conn != null) {
          claimed.forEach { runCatching { conn.releaseInterface(it) } }
          runCatching { conn.close() }
        }
      }

      if (running.get()) {
        delay(retryMs)
        retryMs = (retryMs * 2).coerceAtMost(8_000L)
      }
    }
  }

  private suspend fun runSensorDataLoop() {
    var retryMs = 1_000L
    while (running.get() && activeSource in setOf(null, SOURCE_SENSOR_DATA)) {
      val link = SensorDataSession(appContext)
      try {
        runInterruptible(Dispatchers.IO) { link.open() }
        retryMs = 1_000L
        while (running.get() && currentCoroutineContext().isActive) {
          val metrics = runInterruptible(Dispatchers.IO) { link.read() }
          publishFrame(SOURCE_SENSOR_DATA, metrics)
          delay(150L)
        }
      } catch (e: IOException) {
        Log.w(TAG, "SensorData read error: ${e.message}")
        if (framesReceived == 0L && hasWorkoutMetricsService()) {
          tryBindWorkoutMetrics()
          return
        }
        updateStatus(if (framesReceived > 0L) STATUS_DISCONNECTED else STATUS_CONNECTING, error = e.message)
      } finally {
        link.close()
      }
      if (running.get()) {
        delay(retryMs)
        retryMs = (retryMs * 2).coerceAtMost(8_000L)
      }
    }
  }

  // --- Raw Binder: Affernet IBikeInterface ---
  private fun tryBindAffernetBike() {
    val callbackBinder =
      object : Binder() {
        init {
          attachInterface(null, AFF_BIKE_CALLBACK)
        }

        override fun onTransact(code: Int, data: Parcel, reply: Parcel?, flags: Int): Boolean {
          if (code != FIRST_CALL_TRANSACTION) return super.onTransact(code, data, reply, flags)
          data.enforceInterface(AFF_BIKE_CALLBACK)
          if (data.readInt() != 0) {
            decodeAffernetBikeParcel(data)?.let { publishFrame(SOURCE_AFFERNET_BIKE, it) }
          }
          return true
        }
      }

    val conn =
      object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
          if (service == null || !running.get()) {
            affernetBikeRefused = true
            return
          }
          val req = Parcel.obtain()
          val rep = Parcel.obtain()
          try {
            req.writeInterfaceToken(AFF_BIKE_INTERFACE)
            req.writeStrongBinder(callbackBinder)
            req.writeString(CLIENT_ID)
            service.transact(TX_BIKE_REGISTER_CALLBACK, req, rep, 0)
            rep.readException()
            Log.i(TAG, "Registered Affernet IBikeInterface callback")
          } catch (e: SecurityException) {
            affernetBikeRefused = true
            Log.i(TAG, "Affernet IBikeInterface refused caller: ${e.message}")
          } catch (e: Exception) {
            affernetBikeRefused = true
            Log.w(TAG, "Affernet IBikeInterface register failed: ${e.message}")
          } finally {
            rep.recycle()
            req.recycle()
          }
        }

        override fun onServiceDisconnected(name: ComponentName?) {
          if (activeSource == SOURCE_AFFERNET_BIKE) {
            updateStatus(STATUS_DISCONNECTED)
          }
        }

        override fun onNullBinding(name: ComponentName?) {
          affernetBikeRefused = true
        }

        override fun onBindingDied(name: ComponentName?) {
          affernetBikeRefused = true
        }
      }

    val intent = Intent(AFF_BIKE_INTERFACE).setPackage(AFFERNET_PACKAGE)
    val bound = runCatching { appContext.bindService(intent, conn, Context.BIND_AUTO_CREATE) }.getOrDefault(false)
    if (bound) {
      bikeConn = conn
    } else {
      affernetBikeRefused = true
    }
  }

  // --- Raw Binder: Affernet IV1Interface ---
  private fun tryBindAffernetV1() {
    val callbackBinder =
      object : Binder() {
        init {
          attachInterface(null, AFF_V1_CALLBACK)
        }

        override fun onTransact(code: Int, data: Parcel, reply: Parcel?, flags: Int): Boolean {
          if (code != FIRST_CALL_TRANSACTION) return super.onTransact(code, data, reply, flags)
          data.enforceInterface(AFF_V1_CALLBACK)
          if (data.readInt() != 0) {
            decodeAffernetBikeParcel(data)?.let { publishFrame(SOURCE_AFFERNET_V1, it) }
          }
          return true
        }
      }

    val conn =
      object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
          if (service == null || !running.get()) {
            affernetV1Refused = true
            return
          }
          val req = Parcel.obtain()
          val rep = Parcel.obtain()
          try {
            req.writeInterfaceToken(AFF_V1_INTERFACE)
            req.writeStrongBinder(callbackBinder)
            req.writeString(CLIENT_ID)
            service.transact(TX_V1_REGISTER_CALLBACK, req, rep, 0)
            rep.readException()
            Log.i(TAG, "Registered Affernet IV1Interface callback")
          } catch (e: SecurityException) {
            affernetV1Refused = true
            Log.i(TAG, "Affernet IV1Interface refused caller: ${e.message}")
          } catch (e: Exception) {
            affernetV1Refused = true
            Log.w(TAG, "Affernet IV1Interface register failed: ${e.message}")
          } finally {
            rep.recycle()
            req.recycle()
          }
        }

        override fun onServiceDisconnected(name: ComponentName?) {
          if (activeSource == SOURCE_AFFERNET_V1) {
            updateStatus(STATUS_DISCONNECTED)
          }
        }

        override fun onNullBinding(name: ComponentName?) {
          affernetV1Refused = true
        }

        override fun onBindingDied(name: ComponentName?) {
          affernetV1Refused = true
        }
      }

    val intent = Intent(AFF_V1_INTERFACE).setPackage(AFFERNET_PACKAGE)
    val bound = runCatching { appContext.bindService(intent, conn, Context.BIND_AUTO_CREATE) }.getOrDefault(false)
    if (bound) {
      v1Conn = conn
    } else {
      affernetV1Refused = true
    }
  }

  // --- Raw Binder: AfferFree / Grupetto provider (org.afferfree.client.EQUIPMENT) ---
  private fun tryBindAfferFree() {
    val listenerBinder =
      object : Binder() {
        init {
          attachInterface(null, AFFERFREE_LISTENER)
        }

        override fun onTransact(code: Int, data: Parcel, reply: Parcel?, flags: Int): Boolean {
          if (code == FIRST_CALL_TRANSACTION) {
            data.enforceInterface(AFFERFREE_LISTENER)
            val bundle = if (data.readInt() == 0) null else data.readBundle(javaClass.classLoader)
            decodeAfferFreeBundle(bundle)?.let { publishFrame(SOURCE_AFFERFREE, it) }
            reply?.writeNoException()
            return true
          }
          return super.onTransact(code, data, reply, flags)
        }
      }

    for (pkg in AFFERFREE_PACKAGES) {
      val conn =
        object : ServiceConnection {
          override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
            if (service == null || !running.get()) return
            val req = Parcel.obtain()
            val rep = Parcel.obtain()
            try {
              req.writeInterfaceToken(AFFERFREE_INTERFACE)
              req.writeStrongBinder(listenerBinder)
              service.transact(TX_AFFERFREE_SUBSCRIBE, req, rep, 0)
              rep.readException()
              Log.i(TAG, "Subscribed to AfferFree provider: $pkg")
            } catch (e: Exception) {
              Log.i(TAG, "AfferFree subscribe failed ($pkg): ${e.message}")
            } finally {
              rep.recycle()
              req.recycle()
            }
          }

          override fun onServiceDisconnected(name: ComponentName?) {
            if (activeSource == SOURCE_AFFERFREE) {
              updateStatus(STATUS_DISCONNECTED)
            }
          }
        }

      val intent = Intent(AFFERFREE_ACTION).setPackage(pkg)
      val bound = runCatching { appContext.bindService(intent, conn, Context.BIND_AUTO_CREATE) }.getOrDefault(false)
      if (bound) {
        afferFreeConn = conn
        return
      }
    }
  }

  // --- Raw Binder: Peloton WorkoutMetrics fallback ---
  private fun tryBindWorkoutMetrics() {
    val callbackBinder =
      object : Binder() {
        init {
          attachInterface(null, WORKOUT_METRICS_CALLBACK)
        }

        override fun onTransact(code: Int, data: Parcel, reply: Parcel?, flags: Int): Boolean {
          if (code == FIRST_CALL_TRANSACTION) {
            data.enforceInterface(WORKOUT_METRICS_CALLBACK)
            val bundle = if (data.readInt() == 0) null else data.readBundle(javaClass.classLoader)
            decodeWorkoutMetricsBundle(bundle)?.let { publishFrame(SOURCE_WORKOUT_METRICS, it) }
            reply?.writeNoException()
            return true
          }
          return super.onTransact(code, data, reply, flags)
        }
      }

    val conn =
      object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
          if (service == null || !running.get()) return
          val req = Parcel.obtain()
          val rep = Parcel.obtain()
          try {
            req.writeInterfaceToken(WORKOUT_METRICS_INTERFACE)
            req.writeStrongBinder(callbackBinder)
            service.transact(TX_WORKOUT_METRICS_REGISTER, req, rep, 0)
            rep.readException()
          } catch (e: Exception) {
            Log.w(TAG, "WorkoutMetrics register failed: ${e.message}")
          } finally {
            rep.recycle()
            req.recycle()
          }
        }

        override fun onServiceDisconnected(name: ComponentName?) {
          if (activeSource == SOURCE_WORKOUT_METRICS) {
            updateStatus(STATUS_DISCONNECTED)
          }
        }
      }

    val intent = Intent(WORKOUT_METRICS_INTERFACE).setPackage(WORKOUT_METRICS_PACKAGE)
    val bound = runCatching { appContext.bindService(intent, conn, Context.BIND_AUTO_CREATE) }.getOrDefault(false)
    if (bound) {
      workoutMetricsConn = conn
    }
  }

  private fun decodeAffernetBikeParcel(parcel: Parcel): BikeMetrics? =
    runCatching {
      val rpm = parcel.readLong().toInt()
      val powerCentiwatts = parcel.readLong()
      parcel.readLong() // stepperMotorPosition
      parcel.readLong() // loadCellReading
      val currentResistance = parcel.readInt()
      parcel.readInt() // targetResistance
      bikeMetricsFromRaw(rpm = rpm, centiwatts = powerCentiwatts, resistance = currentResistance)
    }.getOrNull()

  private fun decodeAfferFreeBundle(sample: Bundle?): BikeMetrics? {
    if (sample == null || !sample.containsKey("receivedElapsedRealtimeMs")) return null
    val machine = sample.getString("machine")
    if (machine != "bike" && machine != "bike_plus") return null
    val ageMs = SystemClock.elapsedRealtime() - sample.getLong("receivedElapsedRealtimeMs")
    if (ageMs < 0L || ageMs > 2_500L) return null
    val rpm = sample.getInt("rpm", 0).coerceAtLeast(0)
    val resistance = sample.getInt("resistance", 0).coerceIn(0, 100)
    val wattsDouble = sample.getDouble("watts", 0.0).coerceAtLeast(0.0)
    return BikeMetrics(
      cadenceRpm = rpm,
      resistance = resistance,
      outputWatts = wattsDouble.roundToInt(),
      speedMph = pelotonSpeedMphFromPower(wattsDouble),
    )
  }

  @Suppress("DEPRECATION")
  private fun decodeWorkoutMetricsBundle(event: Bundle?): BikeMetrics? {
    if (event == null) return null
    val kind = event.get("metrics_callback_type_name")
    if (kind != null && kind != "METRICS") return null
    val bike = event.get("metrics_bike_map") ?: return null
    fun field(from: Any?, name: String): Any? =
      when (from) {
        is Bundle -> from.get(name)
        is Map<*, *> -> from[name]
        else -> null
      }
    fun current(metric: String, max: Double): Double? =
      (field(field(bike, metric), "current") as? Number)?.toDouble()?.takeIf { it in 0.0..max }
    val watts = current("power", 2_000.0) ?: return null
    val rpm = current("cadence", 199.0) ?: return null
    val resistance = current("resistance", 100.0) ?: return null
    return BikeMetrics(
      cadenceRpm = rpm.roundToInt(),
      resistance = resistance.roundToInt(),
      outputWatts = watts.roundToInt(),
      speedMph = pelotonSpeedMphFromPower(watts),
    )
  }

  private fun detectHardwareAvailable(): Boolean {
    if (findBikePlusUsb() != null) return true
    if (isPackageInstalled(AFFERNET_PACKAGE)) return true
    if (AFFERFREE_PACKAGES.any { isPackageInstalled(it) }) return true
    if (hasSensorDataService() || hasWorkoutMetricsService()) return true
    return Build.MODEL?.startsWith("PLTN-", ignoreCase = true) == true
  }

  private fun isPackageInstalled(pkg: String): Boolean =
    runCatching {
      @Suppress("DEPRECATION")
      appContext.packageManager.getPackageInfo(pkg, 0)
      true
    }.getOrDefault(false)

  private fun hasSensorDataService(): Boolean {
    val intent =
      Intent("android.intent.action.peloton.SensorData")
        .addCategory("com.peloton.sensor.category.BIKE")
        .setPackage(SENSOR_DATA_PACKAGE)
    @Suppress("DEPRECATION")
    return appContext.packageManager.resolveService(intent, 0) != null
  }

  private fun hasWorkoutMetricsService(): Boolean {
    val intent = Intent(WORKOUT_METRICS_INTERFACE).setPackage(WORKOUT_METRICS_PACKAGE)
    @Suppress("DEPRECATION")
    return appContext.packageManager.resolveService(intent, 0) != null
  }

  private fun findBikePlusUsb(): UsbDevice? =
    usbManager?.deviceList?.values?.firstOrNull {
      it.vendorId == BikePlusProtocol.VENDOR_ID && it.productId == BikePlusProtocol.PRODUCT_ID
    }

  private fun issueUsbPermissionRequest(usb: UsbManager, device: UsbDevice) {
    val action = "${appContext.packageName}.FOND_USB_PERMISSION"
    val intent = Intent(action).setPackage(appContext.packageName)
    val flags =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        PendingIntent.FLAG_IMMUTABLE
      } else {
        0
      }
    val pending = PendingIntent.getBroadcast(appContext, 0, intent, flags)
    runCatching { usb.requestPermission(device, pending) }
  }

  private fun registerUsbReceiver() {
    if (usbReceiver != null) return
    val action = "${appContext.packageName}.FOND_USB_PERMISSION"
    val receiver =
      object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
          val device = findBikePlusUsb()
          if (device != null && usbManager?.hasPermission(device) == true) {
            updateStatus(STATUS_CONNECTING, permissionNeeded = false, error = null)
          }
        }
      }
    val filter = IntentFilter(action)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      appContext.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      appContext.registerReceiver(receiver, filter)
    }
    usbReceiver = receiver
  }

  private fun unregisterUsbReceiver() {
    val receiver = usbReceiver ?: return
    usbReceiver = null
    runCatching { appContext.unregisterReceiver(receiver) }
  }

  private fun unbindAffernetIfUnused(keepRefused: Boolean) {
    if (!keepRefused || !affernetBikeRefused) {
      bikeConn?.let { runCatching { appContext.unbindService(it) } }
      bikeConn = null
    }
    if (!keepRefused || !affernetV1Refused) {
      v1Conn?.let { runCatching { appContext.unbindService(it) } }
      v1Conn = null
    }
  }

  private fun stopAffernetBestEffort() {
    runCatching {
      appContext.stopService(Intent().setClassName(AFFERNET_PACKAGE, "$AFFERNET_PACKAGE.AffernetService"))
    }
  }

  private fun unbindAllServices() {
    listOf(bikeConn, v1Conn, afferFreeConn, workoutMetricsConn).forEach { conn ->
      if (conn != null) {
        runCatching { appContext.unbindService(conn) }
      }
    }
    bikeConn = null
    v1Conn = null
    afferFreeConn = null
    workoutMetricsConn = null
  }

  private fun usbExchange(
    connection: UsbDeviceConnection,
    input: UsbEndpoint,
    output: UsbEndpoint,
    request: ByteArray,
    timeoutMs: Int,
  ): ByteArray {
    val written = connection.bulkTransfer(output, request, request.size, USB_TIMEOUT_MS)
    if (written != request.size) {
      throw IOException("Bike+ USB write failed ($written/${request.size})")
    }
    val reply = ByteArray(BikePlusProtocol.FRAME_SIZE)
    val chunk = ByteArray(input.maxPacketSize.coerceIn(1, reply.size))
    val deadline = SystemClock.elapsedRealtime() + timeoutMs
    var offset = 0
    while (offset < reply.size) {
      val left = (deadline - SystemClock.elapsedRealtime()).toInt()
      val count = if (left <= 0) -1 else connection.bulkTransfer(input, chunk, chunk.size, left)
      if (count < 0) throw IOException("Bike+ USB timeout ($offset/${reply.size} bytes)")
      if (count > reply.size - offset) throw IOException("Bike+ USB oversized reply")
      chunk.copyInto(reply, offset, 0, count)
      offset += count
    }
    return reply
  }

  private fun UsbDeviceConnection.configureCdc(request: Int, value: Int, index: Int, bytes: ByteArray?) {
    val size = bytes?.size ?: 0
    val res = controlTransfer(HOST_TO_INTERFACE, request, value, index, bytes, size, USB_TIMEOUT_MS)
    if (res != size) {
      throw IOException("Bike+ USB control setup 0x${request.toString(16)} failed")
    }
  }

  private fun UsbDevice.findInterface(kind: Int): UsbInterface =
    (0 until interfaceCount).map(::getInterface).firstOrNull { it.interfaceClass == kind }
      ?: throw IOException("Bike+ USB interface $kind missing")

  private fun UsbInterface.bulkEndpoint(direction: Int): UsbEndpoint =
    (0 until endpointCount)
      .map(::getEndpoint)
      .firstOrNull { it.type == UsbConstants.USB_ENDPOINT_XFER_BULK && it.direction == direction }
      ?: throw IOException("Bike+ USB endpoint missing")

  private fun buildUnavailableSnapshot(available: Boolean) =
    PelotonSensorSnapshot(
      available = available,
      status = STATUS_UNAVAILABLE,
      source = null,
      cadenceRpm = 0,
      resistance = 0,
      outputWatts = 0,
      speedMph = 0.0,
      updatedAtMs = 0L,
      framesReceived = 0L,
      permissionNeeded = false,
      error = null,
    )

  private class SensorDataSession(private val context: Context) : ServiceConnection {
    private val connected = CompletableFuture<Messenger>()
    private val pending = ConcurrentHashMap<String, CompletableFuture<String?>>()
    private val inbox = Messenger(Handler(Looper.getMainLooper()) { receive(it); true })
    private var remote: Messenger? = null
    private var bound = false
    private var requestCounter = 0L
    private var separateReplies = false
    @Volatile private var lost: IOException? = null

    fun open() {
      val intent =
        Intent("android.intent.action.peloton.SensorData")
          .addCategory("com.peloton.sensor.category.BIKE")
          .setComponent(ComponentName(SENSOR_DATA_PACKAGE, "com.peloton.sensor.SensorService"))
      bound = true
      if (!context.bindService(intent, this, Context.BIND_AUTO_CREATE)) {
        throw IOException("SensorData bind refused")
      }
      remote = connected.get(3_000L, TimeUnit.MILLISECONDS)
    }

    fun read(): BikeMetrics {
      lost?.let { throw it }
      try {
        val rpmFuture = send(OriginalBikeProtocol.Query.RPM)
        if (!separateReplies) {
          val first = OriginalBikeProtocol.parseHex(rpmFuture.get(1_000L, TimeUnit.MILLISECONDS))
          if (OriginalBikeProtocol.isCombined(first)) {
            return OriginalBikeProtocol.decodeCombined(first)
          }
        }
        val powerFuture = send(OriginalBikeProtocol.Query.POWER)
        val resFuture = send(OriginalBikeProtocol.Query.RESISTANCE)
        val metrics =
          OriginalBikeProtocol.decodeSeparate(
            OriginalBikeProtocol.parseHex(rpmFuture.get(1_000L, TimeUnit.MILLISECONDS)),
            OriginalBikeProtocol.parseHex(powerFuture.get(1_000L, TimeUnit.MILLISECONDS)),
            OriginalBikeProtocol.parseHex(resFuture.get(1_000L, TimeUnit.MILLISECONDS)),
          )
        separateReplies = true
        return metrics
      } catch (e: IOException) {
        throw e
      } catch (e: Exception) {
        throw IOException("SensorData read failed: ${e.message}", e)
      } finally {
        pending.clear()
      }
    }

    private fun send(query: OriginalBikeProtocol.Query): CompletableFuture<String?> {
      val id = "fond-${requestCounter++}"
      val reply = CompletableFuture<String?>()
      pending[id] = reply
      val msg =
        Message.obtain(null, 12).apply {
          data.putString("requestId", id)
          data.putString("command", query.command)
          replyTo = inbox
        }
      (remote ?: throw IOException("SensorData not connected")).send(msg)
      return reply
    }

    private fun receive(msg: Message) {
      if (msg.what != 14) return
      val id = msg.data.getString("requestId") ?: return
      pending[id]?.complete(msg.data.getString("responseHexString"))
    }

    override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
      if (service == null) fail("SensorData null binder") else connected.complete(Messenger(service))
    }

    override fun onServiceDisconnected(name: ComponentName?) = fail("SensorData disconnected")
    override fun onBindingDied(name: ComponentName?) = fail("SensorData binding died")
    override fun onNullBinding(name: ComponentName?) = fail("SensorData null binding")

    private fun fail(reason: String) {
      val err = IOException(reason)
      lost = err
      connected.completeExceptionally(err)
      pending.values.forEach { it.completeExceptionally(err) }
    }

    fun close() {
      if (!bound) return
      bound = false
      runCatching { context.unbindService(this) }
    }
  }

  private companion object {
    const val TAG = "FondPelotonSensor"
    const val CLIENT_ID = "Fond"

    const val STATUS_UNAVAILABLE = "unavailable"
    const val STATUS_CONNECTING = "connecting"
    const val STATUS_NEEDS_PERMISSION = "needs_permission"
    const val STATUS_CONNECTED = "connected"
    const val STATUS_DISCONNECTED = "disconnected"

    const val SOURCE_BIKE_PLUS_USB = "bike_plus_usb"
    const val SOURCE_AFFERNET_BIKE = "affernet_bike"
    const val SOURCE_AFFERNET_V1 = "affernet_v1"
    const val SOURCE_AFFERFREE = "afferfree"
    const val SOURCE_SENSOR_DATA = "sensor_data"
    const val SOURCE_WORKOUT_METRICS = "workout_metrics"

    const val AFFERNET_PACKAGE = "com.onepeloton.affernetservice"
    const val AFF_BIKE_INTERFACE = "com.onepeloton.affernetservice.IBikeInterface"
    const val AFF_BIKE_CALLBACK = "com.onepeloton.affernetservice.IBikeCallback"
    const val AFF_V1_INTERFACE = "com.onepeloton.affernetservice.IV1Interface"
    const val AFF_V1_CALLBACK = "com.onepeloton.affernetservice.IV1Callback"
    const val TX_BIKE_REGISTER_CALLBACK = 15
    const val TX_V1_REGISTER_CALLBACK = 1

    const val AFFERFREE_ACTION = "org.afferfree.client.EQUIPMENT"
    const val AFFERFREE_INTERFACE = "org.afferfree.client.IAfferFree"
    const val AFFERFREE_LISTENER = "org.afferfree.client.IMetricsListener"
    const val TX_AFFERFREE_SUBSCRIBE = 1
    val AFFERFREE_PACKAGES = listOf("org.afferfree", "com.spop.poverlay", "com.spop.poverlay.beta")

    const val SENSOR_DATA_PACKAGE = "com.peloton.service.SensorData"
    const val WORKOUT_METRICS_PACKAGE = "com.onepeloton.workoutservices.app"
    const val WORKOUT_METRICS_INTERFACE = "com.onepeloton.workoutservices.metrics.IMetricsServiceInterface"
    const val WORKOUT_METRICS_CALLBACK = "com.onepeloton.workoutservices.metrics.IMetricsServiceCallback"
    const val TX_WORKOUT_METRICS_REGISTER = 3

    const val BINDER_GRACE_MS = 1_500L
    const val AFFERFREE_EXTRA_WAIT_MS = 400L
    const val SILENT_AFTER_MS = 4_000L
    const val USB_TIMEOUT_MS = 100
    const val USB_IDENTIFY_TIMEOUT_MS = 500
    const val USB_POLL_INTERVAL_MS = 100L
    const val HOST_TO_INTERFACE = 0x21
    const val SET_LINE_CODING = 0x20
    const val SET_CONTROL_LINE_STATE = 0x22

    val ORIGINAL_BIKE = Regex("(?:PLTN-)?RB1V[OQ](?:-[0-9]+)?", RegexOption.IGNORE_CASE)
    fun isOriginalBike(model: String?): Boolean = model != null && ORIGINAL_BIKE.matches(model)
  }
}
