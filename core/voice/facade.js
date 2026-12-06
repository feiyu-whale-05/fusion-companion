/**
 * 语音门面（VoiceFacade）：TTS / STT 抽象层。
 *
 * 上游来源：dsh-dafeiyu-dot 的语音链路
 *  - 本地 VoiceStudio(audiocpp) / audio.cpp / Breeze TTS 2；云端 BreezeBlue API
 *  - OpenAI 兼容 /v1/audio/speech；FFmpeg 保音高调速；STT 沿用宿主选择（参考 SenseVoice ONNX）
 *
 * 门面只定义统一接口与配置；具体服务由宿主适配器按配置接进来，缺服务时降级为纯文本。
 */
import { moduleConfig } from '../common/config.js'

export class VoiceFacade {
  constructor({ bus, tts = null, stt = null } = {}) {
    this.bus = bus
    this.tts = tts   // async synthesize(text, opts) -> {audio, mime}
    this.stt = stt   // async transcribe(audio) -> text
  }

  cfg() { return moduleConfig('voice') }

  async synthesize(text, opts = {}) {
    if (!this.tts || !this.cfg()?.enabled) return null
    try {
      return await this.tts(text, { ...this.cfg()?.voice, ...opts })
    } catch (err) {
      this.bus?.emit('voice:error', { stage: 'tts', message: err.message })
      return null
    }
  }

  async transcribe(audio) {
    if (!this.stt) return null
    try { return await this.stt(audio) }
    catch (err) {
      this.bus?.emit('voice:error', { stage: 'stt', message: err.message })
      return null
    }
  }
}
