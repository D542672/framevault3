# FrameVault ProGuard / R8 keep rules for release builds
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keep class com.framevault.browser.model.** { *; }
-dontwarn org.jsoup.**
-dontwarn okhttp3.**
-dontwarn okio.**
