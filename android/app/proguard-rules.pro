# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# react-native-reanimated
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }

# Expo Modules reads these annotation members at runtime. With R8 optimize
# enabled, leaving them unkept can crash release builds on startup.
-keep @interface expo.modules.** { *; }

# Home screen widgets are loaded from the manifest by class name.
-keep class com.dheena007.weatherapp.widget.** { *; }

# Add any project specific keep options here:
