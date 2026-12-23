package com.quecomemos.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;

import androidx.core.content.IntentCompat;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.shadows.ShadowToast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.lang.reflect.InvocationTargetException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

@RunWith(RobolectricTestRunner.class)
public class MainActivityTest {
    private static final String RECETA = "---\napp: quecomemos\n---\n\n# Ñoquis de mi abuela\n";
    private ActivityController<MainActivity> control;
    private MainActivity app;
    private WebView web;
    private Object puente;

    @Before
    public void abre() {
        abre(new Intent(Intent.ACTION_MAIN));
    }

    private void abre(Intent i) {
        control = Robolectric.buildActivity(MainActivity.class, i).setup();
        app = control.get();
        web = (WebView) ((ViewGroup) ((ViewGroup) app.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(1);
        puente = shadowOf(web).getJavascriptInterface("Android");
    }

    private Object llama(String metodo, Object... args) throws Exception {
        Class<?>[] tipos = new Class<?>[args.length];
        java.util.Arrays.fill(tipos, String.class);
        java.lang.reflect.Method m = puente.getClass().getDeclaredMethod(metodo, tipos);
        assertNotNull(metodo + " tiene que ser visible para la página", m.getAnnotation(android.webkit.JavascriptInterface.class));
        m.setAccessible(true);
        try {
            return m.invoke(puente, args);
        } catch (InvocationTargetException e) {
            throw (Exception) e.getCause();
        } finally {
            shadowOf(Looper.getMainLooper()).idle();
        }
    }

    private String recibido() throws Exception {
        for (int i = 0; i < 200; i++) {
            String t = (String) llama("pendiente");
            if (!t.isEmpty()) return t;
            Thread.sleep(10);
        }
        return "";
    }

    private static String texto(InputStream e) throws Exception {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[8192];
        for (int n; (n = e.read(b)) > 0; ) o.write(b, 0, n);
        return new String(o.toByteArray(), StandardCharsets.UTF_8);
    }

    private static WebResourceRequest pide(String url) {
        return new WebResourceRequest() {
            public Uri getUrl() { return Uri.parse(url); }
            public boolean isForMainFrame() { return true; }
            public boolean isRedirect() { return false; }
            public boolean hasGesture() { return true; }
            public String getMethod() { return "GET"; }
            public Map<String, String> getRequestHeaders() { return Collections.emptyMap(); }
        };
    }

    @Test
    public void sirveLaWebDesdeDentroDeLaApp() throws Exception {
        assertEquals("https://appassets.androidplatform.net/index.html", shadowOf(web).getLastLoadedUrl());
        String[][] casos = {{"index.html", "text/html"}, {"app.js", "javascript"}, {"calculo.js", "javascript"}, {"estilos.css", "text/css"}, {"datos/recetas.js", "javascript"}, {"fotos/l0.webp", "image/webp"}, {"fuentes/figtree.woff2", "woff2"}};
        for (String[] c : casos) {
            WebResourceResponse r = web.getWebViewClient().shouldInterceptRequest(web, pide("https://appassets.androidplatform.net/" + c[0]));
            assertNotNull(c[0], r);
            assertNotNull(c[0] + " está dentro", r.getData());
            assertTrue(c[0] + " → " + r.getMimeType(), r.getMimeType().contains(c[1]) || c[1].equals("woff2"));
            assertTrue(c[0], r.getData().read() >= 0);
        }
    }

    @Test
    public void noPideInternetNiOtrosPermisos() throws Exception {
        String[] p = app.getPackageManager().getPackageInfo(app.getPackageName(), PackageManager.GET_PERMISSIONS).requestedPermissions;
        if (p != null) for (String x : p) assertTrue(x, x.startsWith(app.getPackageName()));
    }

    @Test
    public void losEnlacesDeFueraSeAbrenFuera() {
        assertFalse(web.getWebViewClient().shouldOverrideUrlLoading(web, pide("https://appassets.androidplatform.net/index.html")));
        assertTrue(web.getWebViewClient().shouldOverrideUrlLoading(web, pide("https://www.recetasgratis.net/receta.html")));
        Intent i = shadowOf(app).getNextStartedActivity();
        assertEquals(Intent.ACTION_VIEW, i.getAction());
        assertEquals("https://www.recetasgratis.net/receta.html", i.getDataString());
        assertTrue(web.getWebViewClient().shouldOverrideUrlLoading(web, pide("intent://malo")));
        assertNull(shadowOf(app).getNextStartedActivity());
    }

    @Test
    public void guardaYRecuperaLosDatos() throws Exception {
        assertNull(llama("lee", "mias:local"));
        assertEquals(true, llama("escribe", "mias:local", "{\"n\":\"Ñoquis 🍝\"}"));
        assertEquals("{\"n\":\"Ñoquis 🍝\"}", llama("lee", "mias:local"));
        llama("escribe", "../../fuera", "1");
        for (File f : new File(app.getFilesDir(), "datos").listFiles()) assertTrue(f.getName(), f.getName().endsWith(".json"));
        assertFalse(new File(app.getFilesDir(), "../fuera.json").exists());
        control.pause().stop().destroy();
        abre();
        assertEquals("{\"n\":\"Ñoquis 🍝\"}", llama("lee", "mias:local"));
        llama("borra", "mias:local");
        assertNull(llama("lee", "mias:local"));
    }

    @Test
    public void comparteUnArchivoIdentico() throws Exception {
        llama("comparte", "noquis.md", RECETA);
        Intent elegir = shadowOf(app).getNextStartedActivity();
        assertEquals(Intent.ACTION_CHOOSER, elegir.getAction());
        Intent i = IntentCompat.getParcelableExtra(elegir, Intent.EXTRA_INTENT, Intent.class);
        Uri u = IntentCompat.getParcelableExtra(i, Intent.EXTRA_STREAM, Uri.class);
        assertEquals("content", u.getScheme());
        assertEquals("noquis.md", u.getLastPathSegment());
        assertTrue((i.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION) != 0);
        assertEquals(RECETA, texto(app.getContentResolver().openInputStream(u)));
    }

    @Test
    public void guardaElArchivoDondeSeElija() throws Exception {
        llama("guarda", "../noquis.md", RECETA);
        Intent i = shadowOf(app).getNextStartedActivityForResult().intent;
        assertEquals(Intent.ACTION_CREATE_DOCUMENT, i.getAction());
        assertEquals("noquis.md", i.getStringExtra(Intent.EXTRA_TITLE));
        Uri u = Uri.parse("content://descargas/noquis.md");
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        shadowOf(app.getContentResolver()).registerOutputStream(u, o);
        shadowOf(app).receiveResult(i, Activity.RESULT_OK, new Intent().setData(u));
        for (int n = 0; n < 200 && ShadowToast.shownToastCount() == 0; n++) {
            Thread.sleep(10);
            shadowOf(Looper.getMainLooper()).idle();
        }
        assertEquals(RECETA, new String(o.toByteArray(), StandardCharsets.UTF_8));
        assertEquals("Receta guardada", ShadowToast.getTextOfLatestToast());
    }

    @Test
    public void recibeRecetasDeOtrasApps() throws Exception {
        Uri u = Uri.parse("content://whatsapp/noquis.md");
        shadowOf(RuntimeEnvironment.getApplication().getContentResolver()).registerInputStream(u, new ByteArrayInputStream(RECETA.getBytes(StandardCharsets.UTF_8)));
        abre(new Intent(Intent.ACTION_VIEW, u)); // tocar el archivo con la app cerrada
        assertEquals(RECETA, recibido());
        assertEquals("se entrega una sola vez", "", llama("pendiente"));
        control.newIntent(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, RECETA)); // compartir texto con la app abierta
        assertEquals(RECETA, recibido());
        shadowOf(app.getContentResolver()).registerInputStream(u, new ByteArrayInputStream(RECETA.getBytes(StandardCharsets.UTF_8)));
        control.newIntent(new Intent(Intent.ACTION_SEND).setType("text/markdown").putExtra(Intent.EXTRA_STREAM, u));
        assertEquals(RECETA, recibido());
        control.newIntent(new Intent(Intent.ACTION_VIEW, Uri.parse("file:///data/data/com.quecomemos.app/files/datos/x.json")));
        assertEquals("", llama("pendiente"));
    }

    @Test
    public void apareceAlAbrirOCompartirUnMd() {
        PackageManager pm = app.getPackageManager();
        for (String t : new String[]{"text/markdown", "text/plain", "application/octet-stream"}) {
            assertFalse(t, pm.queryIntentActivities(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse("content://x/a.md"), t).setPackage(app.getPackageName()), 0).isEmpty());
            assertFalse(t, pm.queryIntentActivities(new Intent(Intent.ACTION_SEND).setType(t).setPackage(app.getPackageName()), 0).isEmpty());
        }
    }

    @Test
    public void elegirFotoOReceta() {
        String[][] casos = {{"image/*", "image/*"}, {".md", "*/*"}};
        for (String[] c : casos) {
            AtomicReference<Uri[]> r = new AtomicReference<>();
            ValueCallback<Uri[]> cb = r::set;
            assertTrue(web.getWebChromeClient().onShowFileChooser(web, cb, new WebChromeClient.FileChooserParams() {
                public int getMode() { return MODE_OPEN; }
                public String[] getAcceptTypes() { return new String[]{c[0]}; }
                public boolean isCaptureEnabled() { return false; }
                public CharSequence getTitle() { return null; }
                public String getFilenameHint() { return null; }
                public Intent createIntent() { return null; }
            }));
            Intent i = shadowOf(app).getNextStartedActivityForResult().intent;
            assertEquals(c[1], i.getType());
            shadowOf(app).receiveResult(i, Activity.RESULT_OK, new Intent().setData(Uri.parse("content://x/1")));
            assertEquals("content://x/1", r.get()[0].toString());
        }
    }

    @Test
    public void copiaAlPortapapeles() throws Exception {
        llama("copia", "Compra: fideos");
        assertEquals("Compra: fideos", app.getSystemService(ClipboardManager.class).getPrimaryClip().getItemAt(0).getText().toString());
    }

    @Test
    public void atrasPreguntaPrimeroALaPagina() {
        app.getOnBackPressedDispatcher().onBackPressed();
        assertTrue(shadowOf(web).getLastEvaluatedJavascript().contains("atras()"));
        assertFalse(app.isFinishing());
        shadowOf(web).getLastEvaluatedJavascriptCallback().onReceiveValue("true");
        assertFalse("la página ha cerrado una ventana: la app sigue", app.isFinishing());
        app.getOnBackPressedDispatcher().onBackPressed();
        shadowOf(web).getLastEvaluatedJavascriptCallback().onReceiveValue("false");
        assertTrue("sin nada que cerrar, se sale", app.isFinishing());
    }

    @Test
    public void siElMotorFallaSiempreAvisaEnVezDeReabrirSinFin() {
        org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofMinutes(10));
        assertTrue(web.getWebViewClient().onRenderProcessGone(web, null));
        shadowOf(Looper.getMainLooper()).idle();
        assertFalse("la primera vez se vuelve a abrir", app.isFinishing());
        abre();
        assertTrue(web.getWebViewClient().onRenderProcessGone(web, null));
        assertTrue("la segunda seguida, se cierra", app.isFinishing());
        assertTrue(ShadowToast.getTextOfLatestToast().contains("WebView"));
    }
}
