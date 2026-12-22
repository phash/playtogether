import groovy.json.JsonSlurper

plugins {
    id("com.android.application")
}

// version.json in the repo root is the single source of the version
val version = JsonSlurper().parse(rootDir.resolve("../version.json")) as Map<*, *>
val host = "playtogether.musikersuche.org"

// The upload key stays outside the repo. Without these values the release is unsigned.
val keystore = providers.environmentVariable("ZOCKADOO_KEYSTORE").orNull

android {
    namespace = "de.mr_development.zockadoo"
    compileSdk = 37

    defaultConfig {
        applicationId = "de.mr_development.zockadoo"
        minSdk = 24
        targetSdk = 36
        versionCode = version["versionCode"] as Int
        versionName = version["version"] as String
        manifestPlaceholders["host"] = host
        resValue("string", "launch_url", "https://$host/")
        resValue(
            "string",
            "asset_statements",
            """[{\"relation\":[\"delegate_permission/common.handle_all_urls\"],\"target\":{\"namespace\":\"web\",\"site\":\"https://$host\"}}]""",
        )
    }

    buildFeatures {
        resValues = true
    }

    signingConfigs {
        if (keystore != null) {
            create("upload") {
                storeFile = file(keystore)
                storePassword = System.getenv("ZOCKADOO_KEYSTORE_PASSWORD")
                keyAlias = "upload"
                keyPassword = System.getenv("ZOCKADOO_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("upload")
        }
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0")
}
