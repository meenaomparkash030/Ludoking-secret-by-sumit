package local.table.ludo;
import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.net.*;
import java.util.Collections;
import java.util.concurrent.*;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.media.AudioManager;
import android.view.KeyEvent;
import java.util.Locale;

public class Main extends Activity {
    private WebView web;
    private static final String ROOT="https://game.invalid/";
    private void immersive(){
        getWindow().getDecorView().setSystemUiVisibility(5894);
    }
    @Override public void onWindowFocusChanged(boolean b){super.onWindowFocusChanged(b);if(b)immersive();}
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        immersive();
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(7,32,77));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req){
                String uri=req.getUrl().toString();
                if(uri.startsWith(ROOT)&&!uri.contains("..")){
                    String file=uri.substring(ROOT.length());
                    String ext=file.substring(file.lastIndexOf('.')+1).toLowerCase(Locale.ROOT);
                    String type=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    if(ext.equals("js"))type="application/javascript";
                    if(ext.equals("css"))type="text/css";
                    if(ext.equals("wav"))type="audio/wav";
                    if(ext.equals("ttf"))type="font/ttf";
                    if(ext.equals("html"))type="text/html";
                    try{return new WebResourceResponse(type,type!=null&&type.startsWith("text/")?"utf-8":null,getAssets().open(file));}
                    catch(IOException ex){}
                }
                return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        setContentView(web);web.loadUrl(ROOT+"index.html");
    }
    // Remote: long-press Volume Up to start it and see the address and PIN.
    private ServerSocket server;
    private final String pin=String.valueOf(100000+new java.security.SecureRandom().nextInt(900000));
    private int wrong=0;
    private boolean held=false;
    @Override public boolean onKeyDown(int code,KeyEvent e){
        if(code!=KeyEvent.KEYCODE_VOLUME_UP)return super.onKeyDown(code,e);
        if(e.getRepeatCount()==0){held=false;e.startTracking();}
        return true;
    }
    @Override public boolean onKeyLongPress(int code,KeyEvent e){
        if(code!=KeyEvent.KEYCODE_VOLUME_UP)return false;
        held=true;showRemote();return true;
    }
    @Override public boolean onKeyUp(int code,KeyEvent e){
        if(code!=KeyEvent.KEYCODE_VOLUME_UP)return super.onKeyUp(code,e);
        if(!held)((AudioManager)getSystemService(AUDIO_SERVICE)).adjustStreamVolume(AudioManager.STREAM_MUSIC,AudioManager.ADJUST_RAISE,AudioManager.FLAG_SHOW_UI);
        return true;
    }
    private String address(){
        try{
            for(NetworkInterface n:Collections.list(NetworkInterface.getNetworkInterfaces()))
                for(InetAddress a:Collections.list(n.getInetAddresses()))
                    if(a instanceof Inet4Address&&a.isSiteLocalAddress())return a.getHostAddress();
        }catch(SocketException ex){}
        return null;
    }
    private void showRemote(){
        String ip=address(),text="Wi-Fi ya hotspot ON karo, phir dobara try karo.";
        try{
            if(server==null){server=new ServerSocket(8080);new Thread(new Runnable(){public void run(){serve();}}).start();}
            if(ip!=null)text="Doosre phone ke browser me kholo:\nhttp://"+ip+":8080\nPIN: "+pin;
        }catch(IOException ex){text="Port 8080 busy hai. App band karke dobara kholo.";}
        new AlertDialog.Builder(this).setTitle("Remote").setMessage(text).setPositiveButton("OK",null)
            .setNeutralButton("Floating panel",new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int w){web.evaluateJavascript("floating()",null);}}).show();
    }
    private void serve(){
        while(!server.isClosed()){
            try(Socket s=server.accept()){
                s.setSoTimeout(3000);
                String line=new BufferedReader(new InputStreamReader(s.getInputStream(),"UTF-8")).readLine();
                if(line==null||!line.startsWith("GET "))continue;
                String path=line.split(" ")[1];
                if(path.startsWith("/cmd?"))reply(s,"application/json",command(path.substring(5)));
                else{
                    InputStream in=getAssets().open("remote.html");ByteArrayOutputStream out=new ByteArrayOutputStream();
                    byte[] buf=new byte[4096];for(int n;(n=in.read(buf))>0;)out.write(buf,0,n);in.close();
                    reply(s,"text/html",out.toString("UTF-8"));
                }
            }catch(Exception ex){}
        }
    }
    private void reply(Socket s,String type,String body)throws IOException{
        byte[] b=body.getBytes("UTF-8");OutputStream o=s.getOutputStream();
        o.write(("HTTP/1.1 200 OK\r\nContent-Type: "+type+"; charset=utf-8\r\nContent-Length: "+b.length+"\r\nConnection: close\r\n\r\n").getBytes("UTF-8"));
        o.write(b);o.flush();
    }
    private String command(String query)throws Exception{
        String key="";int a=0,v=0;
        for(String part:query.split("&")){
            String[] kv=part.split("=",2);if(kv.length<2)continue;
            if(kv[0].equals("pin"))key=kv[1];
            if(kv[0].equals("a"))a=Integer.parseInt(kv[1]);
            if(kv[0].equals("v"))v=Integer.parseInt(kv[1]);
        }
        if(wrong>=10)return "{\"error\":\"Locked. App restart karo\"}";
        if(!key.equals(pin)){wrong++;return "{\"error\":\"Galat PIN\"}";}
        if(v<0||v>6)v=0;
        final String js="remote("+a+","+v+")";
        final String[] result={"{}"};final CountDownLatch done=new CountDownLatch(1);
        runOnUiThread(new Runnable(){public void run(){
            web.evaluateJavascript(js,new ValueCallback<String>(){public void onReceiveValue(String r){result[0]=r;done.countDown();}});
        }});
        done.await(2,TimeUnit.SECONDS);
        return result[0];
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("window.handleBack && window.handleBack()",new ValueCallback<String>(){public void onReceiveValue(String result){if(!"true".equals(result))moveTaskToBack(true);}});
    }
    @Override protected void onPause(){web.onPause();web.pauseTimers();super.onPause();}
    @Override protected void onResume(){super.onResume();web.resumeTimers();web.onResume();immersive();}
    @Override protected void onDestroy(){if(server!=null)try{server.close();}catch(IOException ex){}web.destroy();super.onDestroy();}
}

