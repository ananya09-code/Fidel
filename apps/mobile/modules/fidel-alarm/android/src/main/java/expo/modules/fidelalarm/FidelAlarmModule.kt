package expo.modules.fidelalarm

import android.app.Activity
import android.app.KeyguardManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FidelAlarmModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  override fun definition() = ModuleDefinition {
    Name("FidelAlarm")

    // The activity class the full-screen notification should launch.
    Constant("alarmActivity") { AlarmActivity::class.java.name }

    Function("canUseFullScreenIntent") {
      if (Build.VERSION.SDK_INT < 34) return@Function true
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.canUseFullScreenIntent()
    }

    Function("openFullScreenIntentSettings") {
      val intent = if (Build.VERSION.SDK_INT >= 34) {
        Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + context.packageName))
      } else {
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      }
      context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    // Close the alarm screen. With a deep link, unlock first and then open the app there.
    Function("finishAlarm") { link: String? ->
      val activity = appContext.currentActivity
      val alarm = activity as? AlarmActivity
      if (link == null) {
        alarm?.finish()
        return@Function
      }
      val open = Intent(Intent.ACTION_VIEW, Uri.parse(link))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      if (alarm == null) {
        context.startActivity(open)
        return@Function
      }
      val keyguard = context.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && keyguard.isKeyguardLocked) {
        keyguard.requestDismissKeyguard(alarm, object : KeyguardManager.KeyguardDismissCallback() {
          override fun onDismissSucceeded() = launch(alarm, open)
        })
      } else {
        launch(alarm, open)
      }
    }
  }

  private fun launch(alarm: Activity, open: Intent) {
    alarm.startActivity(open)
    alarm.finish()
  }
}
