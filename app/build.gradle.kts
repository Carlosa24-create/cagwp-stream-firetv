plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.cagwp.stream"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.cagwp.stream"
        minSdk = 25          // Fire OS 6 (Android 7.1) o superior: Fire TV Stick / Cube / Omni
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        // Llave fija incluida en el repositorio: así cada compilación se instala SOBRE la anterior
        // (sin desinstalar). Es una llave de uso privado para instalar por Downloader/ADB.
        create("cagwp") {
            storeFile = file("cagwp-release.jks")
            storePassword = "cagwp2026"
            keyAlias = "cagwp"
            keyPassword = "cagwp2026"
        }
    }

    buildTypes {
        debug { signingConfig = signingConfigs.getByName("cagwp") }
        release {
            signingConfig = signingConfigs.getByName("cagwp")
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint { abortOnError = false; checkReleaseBuilds = false }
    packaging { resources.excludes += setOf("META-INF/AL2.0", "META-INF/LGPL2.1") }
}

dependencies {
    implementation("androidx.media3:media3-exoplayer:1.3.1")
    implementation("androidx.media3:media3-exoplayer-hls:1.3.1")
    implementation("androidx.media3:media3-exoplayer-dash:1.3.1")
    implementation("androidx.media3:media3-ui:1.3.1")
    implementation("androidx.webkit:webkit:1.11.0")
}
