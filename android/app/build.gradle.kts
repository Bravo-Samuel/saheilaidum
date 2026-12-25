plugins {
    alias(libs.plugins.android.application)
}

// Optional isolated synthetic staging configuration. No endpoint, key, or account IDs are committed.
// Leave all variables absent for the publicly buildable offline preview.
val pilotNames = listOf("SAHEILAIDUM_PILOT_URL", "SAHEILAIDUM_PILOT_PUBLIC_KEY", "SAHEILAIDUM_PILOT_ACTOR_A", "SAHEILAIDUM_PILOT_ACTOR_B", "SAHEILAIDUM_PILOT_RPC")
val pilotValues = pilotNames.associateWith { providers.environmentVariable(it).orElse("").get() }
val pilotConfigured = pilotValues.values.any { it.isNotEmpty() }
if (pilotConfigured) {
    require(pilotValues.values.all { it.isNotEmpty() }) { "Set all five private pilot variables or none." }
    require(pilotValues.getValue("SAHEILAIDUM_PILOT_URL").matches(Regex("https://[a-z0-9]{20}\\.supabase\\.co"))) { "Only an HTTPS Supabase host is accepted." }
    require(pilotValues.getValue("SAHEILAIDUM_PILOT_PUBLIC_KEY").matches(Regex("sb_publishable_[A-Za-z0-9_-]{16,128}"))) { "Only a publishable key is accepted. Never use a secret or service-role key." }
    val uuid = Regex("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
    val a = pilotValues.getValue("SAHEILAIDUM_PILOT_ACTOR_A")
    val b = pilotValues.getValue("SAHEILAIDUM_PILOT_ACTOR_B")
    require(a.matches(uuid) && b.matches(uuid) && a != b) { "Provide distinct synthetic account UUIDs." }
    require(pilotValues.getValue("SAHEILAIDUM_PILOT_RPC").matches(Regex("[a-z][a-z0-9_]{2,63}"))) { "Invalid staging function name." }
}
android {
    buildFeatures { buildConfig = true }
    namespace = "com.example.saheilaidumprototype"
    compileSdk {
        version = release(37)
    }

    defaultConfig {
        applicationId = "com.example.saheilaidumprototype.moonlit.sourcepreview"
        minSdk = 24
        targetSdk = 37
        versionCode = 80
        versionName = "8.0-source-preview"

        buildConfigField("boolean", "PILOT_ENABLED", pilotConfigured.toString())
        for ((name, value) in pilotValues) {
            buildConfigField("String", name, "\"" + value + "\"")
        }
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            // Release builds are always offline, even on a configured developer machine.
            buildConfigField("boolean", "PILOT_ENABLED", "false")
            for (name in pilotNames) { buildConfigField("String", name, "\"\"") }
            optimization {
                enable = true
                packageScope = setOf("androidx.**", "kotlin.**", "kotlinx.**")
            }
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
}

dependencies {
    implementation(libs.activity.ktx)
    implementation(libs.appcompat)
    implementation(libs.constraintlayout)
    implementation(libs.material)
    implementation("com.journeyapps:zxing-android-embedded:4.3.0")
    implementation("com.google.zxing:core:3.5.3")
    testImplementation(libs.junit)
    androidTestImplementation(libs.espresso.core)
    androidTestImplementation(libs.ext.junit)
}