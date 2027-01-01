package deck.control;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.SocketTimeoutException;
import java.util.Collections;
import org.json.JSONObject;

/** Shows the deck full screen, and finds the computer that serves it on the home network. */
public class MainActivity extends Activity {
  private WebView web;
  private LinearLayout finder;
  private TextView status;
  private EditText address;
  private SharedPreferences saved;
  private volatile int search = 0;
  private boolean failed;
  private ValueCallback<Uri[]> picking;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    saved = getSharedPreferences("deck", MODE_PRIVATE);
    final FrameLayout root = new FrameLayout(this);
    web = new WebView(this);
    web.setBackgroundColor(Color.rgb(26, 19, 16));
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.setWebViewClient(new WebViewClient() {
      // The deck stays in the app; every other address opens in the browser
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        Uri home = Uri.parse(saved.getString("url", ""));
        if (u.getAuthority() != null && u.getAuthority().equals(home.getAuthority())) return false;
        if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) {
          try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* no browser */ }
        }
        return true;
      }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) { failed = true; find("Your computer did not answer. Check that the deck is running there. Looking for it now."); }
      }
      @Override public void onPageFinished(WebView v, String url) {
        if (!failed && !"about:blank".equals(url)) { search++; finder.setVisibility(View.GONE); web.setVisibility(View.VISIBLE); }
      }
    });
    // Lets the page ask for a picture, for the background of a look
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> answer, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = answer;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("image/*");
        try { startActivityForResult(i, 1); return true; } catch (Exception e) { picking = null; return false; }
      }
    });
    root.addView(web, new FrameLayout.LayoutParams(-1, -1));
    root.addView(makeFinder(), new FrameLayout.LayoutParams(-1, -1));
    setContentView(root);
    // Some devices do not shrink a full screen window for the keyboard, which would hide the chat box
    root.getViewTreeObserver().addOnGlobalLayoutListener(new ViewTreeObserver.OnGlobalLayoutListener() {
      @Override public void onGlobalLayout() {
        Rect seen = new Rect();
        root.getWindowVisibleDisplayFrame(seen);
        int[] at = new int[2];
        root.getLocationOnScreen(at);
        int hidden = at[1] + root.getHeight() - seen.bottom;
        int pad = hidden > dp(120) ? hidden : 0;
        if (root.getPaddingBottom() != pad) root.setPadding(0, 0, 0, pad);
      }
    });
    String url = saved.getString("url", "");
    if (url.isEmpty()) find("Looking for your computer. Start the deck there first."); else open(url);
  }

  @Override protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    if (request != 1 || picking == null) return;
    picking.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[] { data.getData() } : null);
    picking = null;
  }

  private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

  private View makeFinder() {
    finder = new LinearLayout(this);
    finder.setOrientation(LinearLayout.VERTICAL);
    finder.setGravity(Gravity.CENTER);
    finder.setPadding(dp(24), dp(24), dp(24), dp(24));
    finder.setBackgroundColor(Color.rgb(26, 19, 16));
    TextView title = new TextView(this);
    title.setText("Control Deck");
    title.setTextSize(36);
    title.setTypeface(Typeface.SERIF, Typeface.BOLD);
    title.setTextColor(Color.rgb(241, 230, 207));
    status = new TextView(this);
    status.setTextSize(17);
    status.setGravity(Gravity.CENTER);
    status.setTextColor(Color.rgb(201, 183, 146));
    status.setPadding(0, dp(12), 0, dp(20));
    address = new EditText(this);
    address.setHint("Or type the address, like 192.168.1.20");
    address.setSingleLine(true);
    address.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
    address.setTextColor(Color.rgb(241, 230, 207));
    address.setHintTextColor(Color.rgb(148, 121, 79));
    Button go = new Button(this);
    go.setText("Connect");
    go.setAllCaps(false);
    go.setTextSize(17);
    go.setOnClickListener(new View.OnClickListener() {
      @Override public void onClick(View v) {
        String t = address.getText().toString().trim();
        if (t.isEmpty()) { find("Looking for your computer. Start the deck there first."); return; }
        if (!t.startsWith("http://") && !t.startsWith("https://")) t = "http://" + t;
        Uri u = Uri.parse(t);
        if (u.getHost() == null) { status.setText("That address does not look right."); return; }
        if (u.getPort() < 0) t = u.getScheme() + "://" + u.getHost() + ":4747";
        open(t.replaceAll("/+$", "") + "/");
      }
    });
    finder.addView(title, new LinearLayout.LayoutParams(-2, -2));
    finder.addView(status, new LinearLayout.LayoutParams(-2, -2));
    finder.addView(address, new LinearLayout.LayoutParams(Math.min(dp(420), getResources().getDisplayMetrics().widthPixels - dp(48)), ViewGroup.LayoutParams.WRAP_CONTENT));
    finder.addView(go, new LinearLayout.LayoutParams(-2, dp(56)));
    return finder;
  }

  private void open(String url) {
    search++;
    saved.edit().putString("url", url).apply();
    failed = false;
    status.setText("Connecting to " + Uri.parse(url).getAuthority());
    web.loadUrl(url);
  }

  /** Asks the network "control-deck?" until a computer answers. */
  private void find(String why) {
    status.setText(why);
    finder.setVisibility(View.VISIBLE);
    web.setVisibility(View.INVISIBLE);
    final int mine = ++search;
    new Thread(new Runnable() {
      @Override public void run() {
        DatagramSocket s = null;
        try {
          s = new DatagramSocket();
          s.setBroadcast(true);
          s.setSoTimeout(1500);
          byte[] ask = "control-deck?".getBytes("UTF-8");
          while (search == mine) {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
              if (!n.isUp() || n.isLoopback()) continue;
              for (InterfaceAddress a : n.getInterfaceAddresses()) {
                InetAddress to = a.getBroadcast();
                if (to == null) continue;
                try { s.send(new DatagramPacket(ask, ask.length, to, 4748)); } catch (Exception e) { /* try the next network */ }
              }
            }
            try {
              DatagramPacket p = new DatagramPacket(new byte[1024], 1024);
              s.receive(p);
              JSONObject o = new JSONObject(new String(p.getData(), 0, p.getLength(), "UTF-8"));
              if (!"control-deck".equals(o.optString("app"))) continue;
              final String url = "http://" + p.getAddress().getHostAddress() + ":" + o.getInt("port") + "/";
              runOnUiThread(new Runnable() { @Override public void run() { if (search == mine && !isFinishing()) open(url); } });
              return;
            } catch (SocketTimeoutException e) { /* ask again */ }
          }
        } catch (final Exception e) {
          runOnUiThread(new Runnable() { @Override public void run() { if (search == mine) status.setText("Could not search the network. Type the address from the Screens section instead."); } });
        } finally { if (s != null) s.close(); }
      }
    }).start();
  }

  @Override public void onWindowFocusChanged(boolean has) {
    super.onWindowFocusChanged(has);
    if (has) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
  }
  @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { search++; web.destroy(); super.onDestroy(); }
  @Override public void onBackPressed() {
    if (finder.getVisibility() == View.VISIBLE) { finish(); return; }
    new AlertDialog.Builder(this).setTitle("Control Deck")
      .setPositiveButton("Stay", null)
      .setNeutralButton("Change computer", new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { find("Looking for your computer."); } })
      .setNegativeButton("Close", new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { finish(); } })
      .show();
  }
}
