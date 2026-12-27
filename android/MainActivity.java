package jp.kenji1963.mountainar;
import android.app.*;
import android.os.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.hardware.*;
import android.net.Uri;
import android.webkit.*;
import android.view.*;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import static android.Manifest.permission.*;

public class MainActivity extends Activity implements SensorEventListener {
 static final String HOST="appassets.androidplatform.net", HOME="https://"+HOST+"/";
 WebView web;
 SensorManager sm;
 Sensor rot,mag,raw,gyro;
 boolean resumed,ready;
 long last, mt, gt;
 String magnetic="null",uncal="null",rate="null";
 byte[] export;
 boolean allowed(String p){return checkSelfPermission(p)==PackageManager.PERMISSION_GRANTED;}
 boolean local(String origin){return HOME.equals(origin)||HOME.equals(origin+"/");}
 void message(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
 public void onCreate(Bundle b){
  super.onCreate(b);
  sm=getSystemService(SensorManager.class);
  rot=sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
  mag=sm.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
  raw=sm.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD_UNCALIBRATED);
  gyro=sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
  // Keep the entire WebView viewport, including fixed-position controls,
  // within the safe area. WebView itself may ignore View padding.
  if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);
  android.widget.FrameLayout frame=new android.widget.FrameLayout(this);
  frame.setBackgroundColor(0xff102633);
  web=new WebView(this);
  frame.addView(web,new android.widget.FrameLayout.LayoutParams(-1,-1));
  frame.setOnApplyWindowInsetsListener((v,i)->{
   if(Build.VERSION.SDK_INT>=30){
    int bars=WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout();
    android.graphics.Insets safe=i.getInsetsIgnoringVisibility(bars);
    int bottom=Math.max(safe.bottom,i.getInsets(WindowInsets.Type.ime()).bottom);
    v.setPadding(safe.left,safe.top,safe.right,bottom);
    return WindowInsets.CONSUMED;
   }
   android.graphics.Insets sys=i.getSystemWindowInsets();
   DisplayCutout cut=i.getDisplayCutout();
   v.setPadding(Math.max(sys.left,cut==null?0:cut.getSafeInsetLeft()),
     Math.max(sys.top,cut==null?0:cut.getSafeInsetTop()),
     Math.max(sys.right,cut==null?0:cut.getSafeInsetRight()),
     Math.max(sys.bottom,cut==null?0:cut.getSafeInsetBottom()));
   return i.consumeSystemWindowInsets().consumeDisplayCutout();
  });
  setContentView(frame);
  frame.post(frame::requestApplyInsets);
  WebSettings cfg=web.getSettings();
  cfg.setJavaScriptEnabled(true);cfg.setDomStorageEnabled(true);cfg.setGeolocationEnabled(true);
  cfg.setAllowFileAccess(false);cfg.setAllowContentAccess(false);cfg.setMediaPlaybackRequiresUserGesture(false);
  web.addJavascriptInterface(new Bridge(),"Mountain");
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){
    Uri u=req.getUrl();
    if(req.isForMainFrame()&&req.hasGesture()&&"https".equals(u.getScheme())&&!HOST.equals(u.getHost())){
      try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}
    }
    return true;
   }
   public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
    Uri u=r.getUrl();String h=u.getHost();
    if("https".equals(u.getScheme())&&HOST.equals(h)&&"/index.html".equals(u.getPath())){
     try{return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));}catch(IOException ignored){}
    }
    if("https".equals(u.getScheme())&&("cyberjapandata.gsi.go.jp".equals(h)||"s3.amazonaws.com".equals(h)))return null;
    return new WebResourceResponse("text/plain","UTF-8",404,"Missing",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
   }
   public void onPageFinished(WebView v,String url){ready=(HOME+"index.html").equals(url);}
  });
  web.setWebChromeClient(new WebChromeClient(){
   public void onPermissionRequest(PermissionRequest req){
    if(local(req.getOrigin().toString())&&allowed(CAMERA)&&Arrays.asList(req.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
     req.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});else req.deny();
   }
   public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){
    cb.invoke(origin,local(origin)&&(allowed(ACCESS_COARSE_LOCATION)||allowed(ACCESS_FINE_LOCATION)),false);
   }
  });
  load();
 }
 void load(){web.loadUrl(HOME+"index.html");}
 public void onRequestPermissionsResult(int code,String[] names,int[] results){
  super.onRequestPermissionsResult(code,names,results);
  if(code==7)web.evaluateJavascript("window.arPermissionResult("+allowed(CAMERA)+")",null);
 }
 protected void onResume(){
  super.onResume();web.onResume();resumed=true;
  for(Sensor s:new Sensor[]{rot,mag,raw,gyro})if(s!=null)sm.registerListener(this,s,SensorManager.SENSOR_DELAY_GAME);
 }
 protected void onPause(){resumed=false;sm.unregisterListener(this);web.onPause();super.onPause();}
 protected void onDestroy(){web.destroy();super.onDestroy();}
 public void onAccuracyChanged(Sensor s,int a){}
 String xyz(float[] a){return "["+a[0]+","+a[1]+","+a[2]+"]";}
 public void onSensorChanged(SensorEvent e){
  if(!ready||!resumed)return;
  long t=e.timestamp;
  if(e.sensor==mag){magnetic=xyz(e.values);mt=t;}
  if(e.sensor==raw)uncal=xyz(e.values);
  if(e.sensor==gyro){rate=xyz(e.values);gt=t;}
  if(rot!=null&&e.sensor!=rot)return;
  if(t-last<30000000L)return;last=t;
  String matrix="null";
  if(e.sensor==rot){
   float[] r=new float[9];SensorManager.getRotationMatrixFromVector(r,e.values);matrix=Arrays.toString(r);
  }
  web.evaluateJavascript("window.arReading&&window.arReading("+matrix+","+(t-mt<220000000L?magnetic:"null")+","+uncal+","+(t-gt<150000000L?rate:"null")+")",null);
 }
 public class Bridge {
  @JavascriptInterface public boolean arPermissions(){
   if(allowed(CAMERA)&&allowed(ACCESS_COARSE_LOCATION))return true;
   runOnUiThread(()->requestPermissions(new String[]{CAMERA,ACCESS_COARSE_LOCATION,ACCESS_FINE_LOCATION},7));
   return false;
  }
  @JavascriptInterface public boolean rotation(){return rot!=null;}
  @JavascriptInterface public boolean compass(){return mag!=null;}
  @JavascriptInterface public boolean gyroscope(){return gyro!=null;}
  @JavascriptInterface public void exit(){runOnUiThread(()->finish());}
  @JavascriptInterface public void save(String data,boolean png){
   if(data.length()>24000000)return;
   runOnUiThread(()->{
    if(!resumed||!ready||export!=null)return;
    try{
     export=android.util.Base64.decode(data,android.util.Base64.DEFAULT);
     startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
      .setType(png?"image/png":"image/jpeg").putExtra(Intent.EXTRA_TITLE,"峰しるべ_"+System.currentTimeMillis()+(png?".png":".jpg")),12);
    }catch(Exception ex){export=null;message("保存先を開けませんでした");}
   });
  }
 }
 protected void onActivityResult(int code,int result,Intent intent){
  super.onActivityResult(code,result,intent);
  if(code!=12)return;
  byte[] data=export;export=null;
  if(result!=RESULT_OK||intent==null||data==null)return;
  try(OutputStream os=getContentResolver().openOutputStream(intent.getData())){os.write(data);message("画像を保存しました");}
  catch(Exception ex){message("保存できませんでした");}
 }
}

