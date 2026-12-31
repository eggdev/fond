import AVFoundation
import Foundation

final class CoachAudioBridge: NSObject, AVSpeechSynthesizerDelegate {
  static let shared = CoachAudioBridge()

  private let synthesizer = AVSpeechSynthesizer()
  private let sampleRate: Double = 44100
  private var toneCache: [String: Data] = [:]
  private var activePlayer: AVAudioPlayer?

  private override init() {
    super.init()
    synthesizer.delegate = self
  }

  private func activateDuckSession() {
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playback, mode: .spokenAudio, options: [.mixWithOthers, .duckOthers])
      try session.setActive(true)
    } catch {
      // Ignore audio session activation errors in restricted environments.
    }
  }

  private func deactivateSession() {
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setActive(false, options: [.notifyOthersOnDeactivation])
    } catch {
      // Ignore audio session deactivation errors.
    }
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    if !synthesizer.isSpeaking {
      deactivateSession()
    }
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    if !synthesizer.isSpeaking {
      deactivateSession()
    }
  }

  func speak(_ text: String, interrupt: Bool) -> Bool {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else {
      return false
    }
    DispatchQueue.main.async {
      self.activateDuckSession()
      if interrupt && self.synthesizer.isSpeaking {
        self.synthesizer.stopSpeaking(at: .immediate)
      }
      let utterance = AVSpeechUtterance(string: trimmed)
      utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
      utterance.rate = 0.51
      utterance.volume = 0.92
      self.synthesizer.speak(utterance)
    }
    return true
  }

  private func synthesizeNote(freqHz: Double, durationMs: Int, peakAmplitude: Double) -> [Int16] {
    let totalSamples = Int((sampleRate * Double(durationMs)) / 1000.0)
    let attackSamples = Int((sampleRate * 10.0) / 1000.0)
    var samples = [Int16](repeating: 0, count: totalSamples)
    for i in 0..<totalSamples {
      let t = Double(i) / sampleRate
      let attack = i < attackSamples
        ? 0.5 * (1.0 - cos(Double.pi * Double(i) / Double(attackSamples)))
        : 1.0
      let decay = exp(-3.4 * (Double(i) / Double(max(1, totalSamples))))
      let wave = sin(2.0 * Double.pi * freqHz * t)
      let scaled = max(-32767.0, min(32767.0, wave * attack * decay * peakAmplitude * 32767.0))
      samples[i] = Int16(scaled)
    }
    return samples
  }

  private func silence(durationMs: Int) -> [Int16] {
    let count = Int((sampleRate * Double(durationMs)) / 1000.0)
    return [Int16](repeating: 0, count: count)
  }

  private func buildWavData(samples: [Int16]) -> Data {
    let channels: UInt16 = 1
    let bitsPerSample: UInt16 = 16
    let sr = UInt32(sampleRate)
    let byteRate = sr * UInt32(channels) * UInt32(bitsPerSample / 8)
    let blockAlign = channels * (bitsPerSample / 8)
    let dataSize = UInt32(samples.count * 2)
    let chunkSize = 36 + dataSize

    var data = Data()
    data.append(contentsOf: "RIFF".utf8)
    var leChunk = chunkSize.littleEndian
    data.append(Data(bytes: &leChunk, count: 4))
    data.append(contentsOf: "WAVEfmt ".utf8)
    var subchunk1: UInt32 = 16
    subchunk1 = subchunk1.littleEndian
    data.append(Data(bytes: &subchunk1, count: 4))
    var audioFormat: UInt16 = 1
    audioFormat = audioFormat.littleEndian
    data.append(Data(bytes: &audioFormat, count: 2))
    var leChannels = channels.littleEndian
    data.append(Data(bytes: &leChannels, count: 2))
    var leSr = sr.littleEndian
    data.append(Data(bytes: &leSr, count: 4))
    var leByteRate = byteRate.littleEndian
    data.append(Data(bytes: &leByteRate, count: 4))
    var leBlockAlign = blockAlign.littleEndian
    data.append(Data(bytes: &leBlockAlign, count: 2))
    var leBits = bitsPerSample.littleEndian
    data.append(Data(bytes: &leBits, count: 2))
    data.append(contentsOf: "data".utf8)
    var leDataSize = dataSize.littleEndian
    data.append(Data(bytes: &leDataSize, count: 4))
    samples.withUnsafeBufferPointer { buffer in
      if let base = buffer.baseAddress {
        data.append(UnsafeBufferPointer(start: UnsafeRawPointer(base).assumingMemoryBound(to: UInt8.self), count: Int(dataSize)))
      }
    }
    return data
  }

  private func wavData(for kind: String) -> Data {
    if let cached = toneCache[kind] {
      return cached
    }
    let samples: [Int16]
    switch kind {
    case "transition":
      samples =
        synthesizeNote(freqHz: 660.0, durationMs: 55, peakAmplitude: 0.20)
        + silence(durationMs: 20)
        + synthesizeNote(freqHz: 880.0, durationMs: 75, peakAmplitude: 0.20)
    case "complete":
      samples =
        synthesizeNote(freqHz: 587.33, durationMs: 60, peakAmplitude: 0.22)
        + silence(durationMs: 18)
        + synthesizeNote(freqHz: 739.99, durationMs: 60, peakAmplitude: 0.22)
        + silence(durationMs: 18)
        + synthesizeNote(freqHz: 880.0, durationMs: 90, peakAmplitude: 0.22)
    default:
      samples = synthesizeNote(freqHz: 660.0, durationMs: 75, peakAmplitude: 0.18)
    }
    let wav = buildWavData(samples: samples)
    toneCache[kind] = wav
    return wav
  }

  func playBeep(_ kind: String) -> Bool {
    let data = wavData(for: kind)
    DispatchQueue.main.async {
      do {
        self.activateDuckSession()
        let player = try AVAudioPlayer(data: data)
        player.volume = 0.35
        player.prepareToPlay()
        player.play()
        self.activePlayer = player
      } catch {
        // Ignore audio player errors on restricted devices.
      }
    }
    return true
  }

  func stop() -> Bool {
    DispatchQueue.main.async {
      if self.synthesizer.isSpeaking {
        self.synthesizer.stopSpeaking(at: .immediate)
      }
      self.activePlayer?.stop()
      self.activePlayer = nil
      self.deactivateSession()
    }
    return true
  }
}
