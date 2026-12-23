package com.quecomemos.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.AtomicFile;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import androidx.core.content.IntentCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Muestra la web que va dentro de la app y le da lo que un navegador no puede: compartir, guardar y recibir recetas. */
public class MainActivity extends ComponentActivity {
    private static final String DOMINIO = "appassets.androidplatform.net";
    private static final String INICIO = "https://" + DOMINIO + "/index.html";
    private static final int MAXIMO = 4_000_000;
    private static final int WEBVIEW_MINIMO = 123; // por light-dark() en los estilos

    private static long caida;
    private WebView web;
    private File datos;
    private ValueCallback<Uri[]> eligiendo;
    private String porGuardar = "";
    private String pendiente = "";

    private final ActivityResultLauncher<Intent> elegir = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> {
        if (eligiendo == null) return;
        Uri u = r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getData() : null;
        eligiendo.onReceiveValue(u == null ? null : new Uri[]{u});
        eligiendo = null;
    });

    private final ActivityResultLauncher<Intent> guardar = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> {
        Uri u = r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getData() : null;
        String texto = porGuardar;
        porGuardar = "";
        if (u == null || texto.isEmpty()) return;
        new Thread(() -> {
            try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
                if (o == null) throw new IOException();
                o.write(texto.getBytes(StandardCharsets.UTF_8));
                di(R.string.guardada);
            } catch (IOException | RuntimeException e) {
                di(R.string.no_guardada);
            }
        }).start();
    });

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        datos = new File(getFilesDir(), "datos");
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fondo));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.addJavascriptInterface(new Puente(), "Android");
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);

        WebViewAssetLoader archivos = new WebViewAssetLoader.Builder()
                .setDomain(DOMINIO)
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest p) {
                return archivos.shouldInterceptRequest(p.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest p) {
                Uri u = p.getUrl();
                if (DOMINIO.equals(u.getHost())) return false;
                if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) abre(new Intent(Intent.ACTION_VIEW, u));
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // Android ha cerrado la página, casi siempre por falta de memoria: se vuelve a abrir.
                // Si falla dos veces seguidas no es eso, y reabrirla sin parar solo gastaría batería.
                long ahora = SystemClock.elapsedRealtime();
                if (caida != 0 && ahora - caida < 120_000) {
                    caida = 0;
                    Toast.makeText(MainActivity.this, R.string.no_abre, Toast.LENGTH_LONG).show();
                    finish();
                } else {
                    caida = ahora;
                    recreate();
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (eligiendo != null) eligiendo.onReceiveValue(null);
                eligiendo = cb;
                boolean foto = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image/");
                // Muchos móviles no saben qué tipo es un .md y lo saldrían en gris: para recetas se enseñan todos los archivos
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(foto ? "image/*" : "*/*");
                try {
                    elegir.launch(i);
                } catch (ActivityNotFoundException e) {
                    eligiendo = null;
                    di(R.string.sin_app);
                    return false;
                }
                return true;
            }
        });
        montaPantalla();

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                web.evaluateJavascript("window.atras ? atras() : false", hecho -> {
                    if ("true".equals(hecho)) return;
                    if (web.canGoBack()) web.goBack();
                    else finish();
                });
            }
        });

        if (estado == null || web.restoreState(estado) == null) web.loadUrl(INICIO);
        if (estado == null) {
            recibe(getIntent());
            avisaSiEsAntiguo();
        }
    }

    /** El componente que dibuja la página se actualiza desde Google Play; si es muy viejo, se vería mal. */
    private void avisaSiEsAntiguo() {
        PackageInfo p = WebViewCompat.getCurrentWebViewPackage(this);
        if (p == null || p.versionName == null) return;
        try {
            if (Integer.parseInt(p.versionName.split("\\.")[0]) < WEBVIEW_MINIMO) Toast.makeText(this, R.string.webview_antiguo, Toast.LENGTH_LONG).show();
        } catch (NumberFormatException e) {
            // Versión con otro formato: se deja pasar
        }
    }

    /** La barra de estado va en rojo, como la cabecera, y la página nunca queda debajo de los botones ni del teclado. */
    private void montaPantalla() {
        View arriba = new View(this), abajo = new View(this);
        arriba.setBackgroundColor(getColor(R.color.barra));
        abajo.setBackgroundColor(getColor(R.color.fondo));
        LinearLayout raiz = new LinearLayout(this);
        raiz.setOrientation(LinearLayout.VERTICAL);
        raiz.setBackgroundColor(getColor(R.color.fondo));
        raiz.addView(arriba, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        raiz.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        raiz.addView(abajo, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        setContentView(raiz);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        boolean noche = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        WindowCompat.getInsetsController(getWindow(), raiz).setAppearanceLightStatusBars(false);
        WindowCompat.getInsetsController(getWindow(), raiz).setAppearanceLightNavigationBars(!noche);
        ViewCompat.setOnApplyWindowInsetsListener(raiz, (v, w) -> {
            Insets b = w.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(b.left, 0, b.right, 0);
            alto(arriba, b.top);
            alto(abajo, b.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
    }

    private static void alto(View v, int px) {
        ViewGroup.LayoutParams p = v.getLayoutParams();
        if (p.height == px) return;
        p.height = px;
        v.setLayoutParams(p);
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        recibe(i);
    }

    @Override
    protected void onSaveInstanceState(Bundle estado) {
        super.onSaveInstanceState(estado);
        web.saveState(estado);
    }

    @Override
    protected void onDestroy() {
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }

    /** Una receta abierta o compartida desde otra app. La página comprueba el contenido antes de enseñarlo. */
    private void recibe(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        Uri u = Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData()
                : Intent.ACTION_SEND.equals(i.getAction()) ? IntentCompat.getParcelableExtra(i, Intent.EXTRA_STREAM, Uri.class) : null;
        if (u == null) {
            CharSequence t = Intent.ACTION_SEND.equals(i.getAction()) ? i.getCharSequenceExtra(Intent.EXTRA_TEXT) : null;
            if (t != null && t.length() < MAXIMO) entrega(t.toString());
            return;
        }
        if (!"content".equals(u.getScheme())) return;
        new Thread(() -> {
            try (InputStream e = getContentResolver().openInputStream(u)) {
                if (e == null) throw new IOException();
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] b = new byte[16384];
                for (int n; (n = e.read(b)) > 0; ) {
                    o.write(b, 0, n);
                    if (o.size() > MAXIMO) throw new IOException();
                }
                entrega(new String(o.toByteArray(), StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException e) {
                di(R.string.no_leida);
            }
        }).start();
    }

    private void entrega(String texto) {
        synchronized (this) {
            pendiente = texto;
        }
        // Si la página aún se está abriendo, la recogerá ella misma al terminar
        runOnUiThread(() -> web.evaluateJavascript("window.recibe && recibe()", null));
    }

    private void abre(Intent i) {
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            di(R.string.sin_app);
        }
    }

    private void di(int texto) {
        runOnUiThread(() -> Toast.makeText(this, texto, Toast.LENGTH_SHORT).show());
    }

    /** Lo que la página puede pedir a la app, como window.Android. */
    private class Puente {
        @JavascriptInterface
        public String pendiente() {
            synchronized (MainActivity.this) {
                String t = pendiente;
                pendiente = "";
                return t;
            }
        }

        @JavascriptInterface
        public void comparte(String nombre, String texto) {
            try {
                File dir = new File(getCacheDir(), "recetas");
                File[] viejas = dir.listFiles();
                if (viejas != null) for (File f : viejas) if (System.currentTimeMillis() - f.lastModified() > 86_400_000L) f.delete();
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException();
                File f = new File(dir, limpio(nombre));
                try (FileOutputStream o = new FileOutputStream(f)) {
                    o.write(texto.getBytes(StandardCharsets.UTF_8));
                }
                Uri u = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".archivos", f);
                Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri("", u));
                Intent c = Intent.createChooser(i, getString(R.string.enviar))
                        .putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[]{new ComponentName(MainActivity.this, MainActivity.class)});
                runOnUiThread(() -> abre(c));
            } catch (IOException e) {
                di(R.string.no_guardada);
            }
        }

        @JavascriptInterface
        public void guarda(String nombre, String texto) {
            runOnUiThread(() -> {
                porGuardar = texto;
                try {
                    guardar.launch(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/markdown").putExtra(Intent.EXTRA_TITLE, limpio(nombre)));
                } catch (ActivityNotFoundException e) {
                    di(R.string.sin_app);
                }
            });
        }

        @JavascriptInterface
        public void copia(String texto) {
            runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("", texto)));
        }

        // Lo que la página guarda (menú, diario, recetas propias) va a archivos de la app, uno por clave
        @JavascriptInterface
        public String lee(String clave) {
            synchronized (datos) {
                try {
                    return new String(archivo(clave).readFully(), StandardCharsets.UTF_8);
                } catch (IOException e) {
                    return null;
                }
            }
        }

        @JavascriptInterface
        public boolean escribe(String clave, String valor) {
            synchronized (datos) {
                if (!datos.isDirectory() && !datos.mkdirs()) return false;
                AtomicFile a = archivo(clave);
                FileOutputStream o = null;
                try {
                    o = a.startWrite(); // si algo falla a medias, se conserva lo anterior
                    o.write(valor.getBytes(StandardCharsets.UTF_8));
                    a.finishWrite(o);
                    return true;
                } catch (IOException e) {
                    if (o != null) a.failWrite(o);
                    return false;
                }
            }
        }

        @JavascriptInterface
        public void borra(String clave) {
            synchronized (datos) {
                archivo(clave).delete();
            }
        }

        private AtomicFile archivo(String clave) {
            return new AtomicFile(new File(datos, Uri.encode(clave) + ".json"));
        }

        private String limpio(String nombre) {
            String n = nombre.replaceAll("[^A-Za-z0-9.-]", "").replaceAll("^\\.+", "");
            return n.endsWith(".md") ? n : "receta.md";
        }
    }
}
