package expo.modules.callstate

import android.content.Context
import android.media.AudioManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CallStateModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CallState")

    // AudioManager's mode covers carrier calls, VoIP calls (WhatsApp, Meet…)
    // and an incoming call that is still ringing, and needs no permission —
    // unlike TelephonyManager, which needs READ_PHONE_STATE and misses VoIP.
    Function("isInCall") {
      val audioManager =
        appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
          ?: return@Function false
      when (audioManager.mode) {
        AudioManager.MODE_IN_CALL,
        AudioManager.MODE_IN_COMMUNICATION,
        AudioManager.MODE_RINGTONE -> true
        else -> false
      }
    }
  }
}
