import java.util.Properties

plugins { id("com.android.application") }

// La web es la misma que se abre en el navegador: se copia entera dentro de la app al compilar.
val web = layout.buildDirectory.dir("web")
val copiaWeb = tasks.register<Sync>("copiaWeb") {
    from(rootProject.layout.projectDirectory.dir("..")) {
        include("index.html", "app.js", "calculo.js", "estilos.css", "datos/**", "fotos/**", "fuentes/**")
    }
    into(web)
}

// Firma propia: android/firma.properties (no se sube al repositorio). Sin ella se usa la de depuración.
val firma = Properties().apply {
    val f = rootProject.file("firma.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "com.quecomemos.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.quecomemos.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }
    signingConfigs {
        if (firma.containsKey("archivo")) create("propia") {
            storeFile = rootProject.file(firma.getProperty("archivo"))
            storePassword = firma.getProperty("clave")
            keyAlias = firma.getProperty("alias")
            keyPassword = firma.getProperty("clave")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("propia") ?: signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    sourceSets["main"].assets.srcDir(web)
    testOptions.unitTests.isIncludeAndroidResources = true
}

tasks.named("preBuild") { dependsOn(copiaWeb) }

dependencies {
    implementation("androidx.activity:activity:1.10.1")
    implementation("androidx.core:core:1.16.0")
    implementation("androidx.webkit:webkit:1.14.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.16")
}
