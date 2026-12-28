package cl.vandamme.actas.compat;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.DialogInterface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

public final class MainActivity extends Activity {
    private static final String WEB = "https://vandamme355.github.io/acta-accidentes/index.html";
    private static final String COMPAT = WEB + "?modo=android8";

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT < 26 || Build.VERSION.SDK_INT > 29) {
            new AlertDialog.Builder(this)
                    .setTitle("Vandamme dice:")
                    .setMessage("Este lanzador está destinado a Android 8, 9 y 10. En tu dispositivo utiliza la instalación web habitual.")
                    .setPositiveButton("Abrir sitio web", new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int w){launch(WEB);}})
                    .setNegativeButton("Cerrar", new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int w){finish();}})
                    .setOnCancelListener(new DialogInterface.OnCancelListener(){public void onCancel(DialogInterface d){finish();}}).show();
            return;
        }
        launch(COMPAT);
    }

    private void launch(String url) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        // Abrir explícitamente Chrome para evitar que el WebAPK defectuoso capture el enlace.
        intent.setPackage("com.android.chrome");
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            startActivity(intent);
            finish();
        } catch (ActivityNotFoundException | SecurityException ex) {
            new AlertDialog.Builder(this)
                    .setTitle("Vandamme dice:")
                    .setMessage("No se pudo abrir Chrome. Comprueba que esté habilitado y vuelve a intentarlo.")
                    .setPositiveButton("Cerrar", new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int w){finish();}})
                    .setOnCancelListener(new DialogInterface.OnCancelListener(){public void onCancel(DialogInterface d){finish();}}).show();
        }
    }
}
