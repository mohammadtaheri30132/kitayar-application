package com.kitayar

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.kitayar.modules.pdf.PdfConverterPackage
import com.kitayar.modules.filepicker.FilePickerPackage 
import com.kitayar.modules.share.FileSharePackage
import com.kitayar.modules.image.ImageCompressorPackage
import com.kitayar.modules.imageconvert.ImageConverterPackage
import com.kitayar.modules.filesaver.FileSaverPackage
import com.kitayar.modules.collage.CollagePackage
import com.kitayar.modules.imageresize.ImageResizePackage
import com.kitayar.modules.imagecrop.ImageCropPackage
import com.kitayar.modules.video.VideoProcessorPackage
import com.kitayar.modules.videopicker.VideoPickerPackage
import com.kitayar.modules.audiototext.AudioToTextPackage
import com.kitayar.modules.videoplayer.KitayarVideoPackage
import com.kitayar.modules.texttopdf.TextToPdfPackage
import com.kitayar.modules.advancedpdf.AdvancedPdfPackage
import com.kitayar.modules.pdfcore.PdfCorePackage
import com.kitayar.audiorecorder.AudioRecorderPackage
import com.kitayar.modules.persiandatepicker.PersianDatePickerPackage
import com.kitayar.modules.scanner.DocumentScannerPackage
import com.kitayar.modules.community.CommunityQnaPackage
import com.kitayar.modules.prayertimes.bridge.PrayerTimesPackage
import com.kitayar.modules.canvas.bridge.InfiniteCanvasPackage
import com.kitayar.modules.music.KitayarMusicPlayerPackage
import com.kitayar.modules.barcode.BarcodePackage
import com.kitayar.modules.sensors.SensorsPackage
import com.kitayar.modules.ir.KitayarIrPackage
import com.kitayar.modules.smartsheet.SmartSheetPackage
import com.kitayar.modules.preloader.TeacherAssistantPreloaderPackage
import com.kitayar.modules.noisemeter.ClassroomNoiseMeterPackage
import com.kitayar.modules.questions.NativeQuestionListPackage
import com.kitayar.modules.chat.NativeChatPackage
import com.kitayar.modules.classroom.KitayarClassroomPackage
import com.kitayar.modules.localnotification.LocalNotificationPackage

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          add(FilePickerPackage())
          add(PdfConverterPackage())
          add(FileSharePackage())
          add(ImageCompressorPackage())
          add(ImageConverterPackage())
          add(FileSaverPackage())
          add(CollagePackage())
          add(ImageResizePackage())
          add(ImageCropPackage())
          add(VideoProcessorPackage())
          add(VideoPickerPackage())
          add(KitayarVideoPackage())
          add(AudioToTextPackage())
          add(TextToPdfPackage())
          add(AdvancedPdfPackage())
          add(PdfCorePackage())
          add(AudioRecorderPackage())
          add(PersianDatePickerPackage())
          add(DocumentScannerPackage())
          add(CommunityQnaPackage())
          add(PrayerTimesPackage())
          add(InfiniteCanvasPackage())
          add(KitayarMusicPlayerPackage())
          add(BarcodePackage())
          add(SensorsPackage())
          add(KitayarIrPackage())
          add(SmartSheetPackage())
          add(TeacherAssistantPreloaderPackage())
          add(ClassroomNoiseMeterPackage())
          add(NativeQuestionListPackage())
          add(NativeChatPackage())
          add(KitayarClassroomPackage())
          add(LocalNotificationPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()

    if (!org.opencv.android.OpenCVLoader.initDebug()) {
      android.util.Log.e("KitayarScanner", "Unable to load OpenCV")
    } else {
      android.util.Log.d("KitayarScanner", "OpenCV loaded successfully")
    }

    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
      val channelId = "kitayar_default_channel"
      val channelName = "اعلان‌های کیتایار"
      val channelDescription = "دریافت اعلانات و پیام‌های مهم کیتایار"
      val importance = android.app.NotificationManager.IMPORTANCE_HIGH
      val channel = android.app.NotificationChannel(channelId, channelName, importance).apply {
        description = channelDescription
        enableLights(true)
        enableVibration(true)
      }
      val notificationManager = getSystemService(android.app.NotificationManager::class.java)
      notificationManager?.createNotificationChannel(channel)
    }

    try {
      val regular = android.graphics.Typeface.createFromAsset(assets, "fonts/Estedad-FD-Regular.ttf")
      val bold = android.graphics.Typeface.createFromAsset(assets, "fonts/Estedad-FD-Bold.ttf")
      val medium = android.graphics.Typeface.createFromAsset(assets, "fonts/Estedad-FD-Medium.ttf")
      val rfm = com.facebook.react.common.assets.ReactFontManager.getInstance()
      val families = arrayOf(
        "Estedad-FD-Bold",
        "Estedad-FD-Regular",
        "Estedad-FD-Medium",
        "Estedad-FD-Light",
        "Estedad-FD-Black",
        "Estedad-FD-ExtraBold",
        "Estedad-FD",
        "Estedad",
        "IRANSansX",
        "IRANSansX-Bold",
        "IRANSansX-Regular",
        "IRANSansX-Medium",
        "sans-serif",
        "sans-serif-medium",
        "sans-serif-bold",
        ""
      )
      for (fam in families) {
        val baseFont = if (fam.contains("Bold")) bold else if (fam.contains("Medium")) medium else regular
        rfm.setTypeface(fam, android.graphics.Typeface.NORMAL, baseFont)
        rfm.setTypeface(fam, android.graphics.Typeface.BOLD, bold)
        rfm.setTypeface(fam, android.graphics.Typeface.ITALIC, baseFont)
        rfm.setTypeface(fam, android.graphics.Typeface.BOLD_ITALIC, bold)
        rfm.addCustomFont(fam, baseFont)
      }
    } catch (e: Exception) {
      android.util.Log.e("KitayarFont", "Global font init error: ${e.message}")
    }

    loadReactNative(this)
  }
}
