package app.foldandkeep.pixelpreview;

import android.app.*;
import android.content.*;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.provider.CalendarContract;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.DateTimeException;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;

public final class Viewer extends Activity {
 private WebView web;
 private DraftTransport drafts;
 @Override public void dump(String prefix,FileDescriptor fd,PrintWriter writer,String[] args){
   if(args!=null&&java.util.Arrays.asList(args).contains("foldkeep-key"))writer.println("Public key SHA256 "+drafts.fingerprint());
   else super.dump(prefix,fd,writer,args);
 }
 private ValueCallback<Uri[]> result;
 private Uri capture;
 private final int flags=Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
 private static final String PAGE="file:///android_asset/index.html";
 @Override protected void onCreate(Bundle b){
   super.onCreate(b);
   Window w=getWindow();
   w.setDecorFitsSystemWindows(false);
   w.getInsetsController().setSystemBarsAppearance(24,24);
   FrameLayout root=new FrameLayout(this);
   root.setBackgroundColor(0xfffcf6ef);
   root.setOnApplyWindowInsetsListener((v,i)->{
     Insets in=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
     v.setPadding(in.left,in.top,in.right,in.bottom);
     return WindowInsets.CONSUMED;
   });
   web=new WebView(this);web.setBackgroundColor(0xfffcf6ef);
   root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
   WebSettings s=web.getSettings();
   s.setJavaScriptEnabled(true);
   s.setAllowFileAccess(false);s.setAllowContentAccess(false);
   s.setBlockNetworkLoads(true);s.setCacheMode(WebSettings.LOAD_NO_CACHE);
   web.setWebViewClient(new WebViewClient(){
     @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
     @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
       Uri uri=r.getUrl();
       if(PAGE.equals(uri.toString())||"data".equals(uri.getScheme())||"blob".equals(uri.getScheme()))return null;
       return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
     }
   });
   web.setWebChromeClient(new WebChromeClient(){
     @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){
       if(result!=null)return false;
       result=cb;
       try{
         if(p.isCaptureEnabled()){
           capture=CameraOutput.create();
           Intent take=new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
           take.putExtra(MediaStore.EXTRA_OUTPUT,capture);
           take.setClipData(ClipData.newRawUri("image",capture));take.addFlags(flags);
           startActivityForResult(take,10);
         }else{
           Intent pick=new Intent(Build.VERSION.SDK_INT>=33?MediaStore.ACTION_PICK_IMAGES:Intent.ACTION_GET_CONTENT);
           pick.setType("image/*");startActivityForResult(pick,11);
         }
       }catch(Exception e){
         finishChoice(null);Toast.makeText(Viewer.this,"Unable to open the camera or gallery.",Toast.LENGTH_SHORT).show();
       }
       return true;
     }
   });
   if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::back);
   web.addJavascriptInterface(new CalendarDraft(), "FoldCalendar");
   drafts=new DraftTransport(web);web.addJavascriptInterface(drafts,"FoldDrafts");
   web.addJavascriptInterface(new PreviewPreferences(), "FoldPreferences");
   web.addJavascriptInterface(new AccountBrowser(), "FoldAccountBrowser");
   web.loadUrl(PAGE);
 }
 // Only a fixed-origin link is accepted. Browser credentials never enter the WebView.
 public final class AccountBrowser {
   @JavascriptInterface public String version(){
     try{return getPackageManager().getPackageInfo(getPackageName(),0).versionName;}
     catch(android.content.pm.PackageManager.NameNotFoundException e){return "";}
   }
   @JavascriptInterface public void open(String challenge){
     if(challenge==null||!challenge.matches("[a-f0-9]{64}"))return;
     runOnUiThread(()->{
       if(isDestroyed()||isFinishing()||!hasWindowFocus()||!PAGE.equals(web.getUrl()))return;
       Uri url=Uri.parse("https://card-keeper.justinetien.com/api/me/link#"+challenge);
       Intent signIn=new Intent(Intent.ACTION_VIEW,url).addCategory(Intent.CATEGORY_BROWSABLE);
       try{ startActivity(signIn); }
       catch(ActivityNotFoundException|SecurityException e){
         Toast.makeText(Viewer.this,"Unable to open the browser.",Toast.LENGTH_SHORT).show();
       }
     });
   }
 }
 // Fixed preference schema. No document text, names or media on disk.
 public final class PreviewPreferences {
   private final SharedPreferences store=getSharedPreferences("preview-setup",MODE_PRIVATE);
   @JavascriptInterface public String read(){return store.getString("flags","{}");}
   @JavascriptInterface public boolean write(String raw){
     if(raw==null||raw.length()>1024)return false;
     try{
       org.json.JSONObject data=new org.json.JSONObject(raw),clean=new org.json.JSONObject();
       for(String key:new String[]{"complete","trialPreview","reduceMotion","suggestions","childrenEnabled","discovery","pendingTrial"})
         if(data.opt(key) instanceof Boolean)clean.put(key,data.getBoolean(key));
       if(data.optString("variant").matches("B|C"))clean.put("variant",data.getString("variant"));
       if(data.optString("accent").matches("rose|sage|espresso"))clean.put("accent",data.getString("accent"));
       store.edit().putString("flags",clean.toString()).apply();
       return true;
     }catch(org.json.JSONException e){return false;}
   }
 }
 // No access to calendar data. The user must confirm the proposed event in
 // their calendar app. Only the trusted, bundled single-page viewer can ask.
 public final class CalendarDraft {
   @JavascriptInterface public void compose(String dateISO,String title){
     if(dateISO==null||!dateISO.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")||
         title==null||title.trim().isEmpty()||title.length()>120||
         title.matches("(?s).*[\\p{Cntrl}\\p{Cf}\\p{Zl}\\p{Zp}].*"))return;
     final long start;
     try {
       LocalDate date=LocalDate.parse(dateISO);
       if(date.getYear()<1900||date.getYear()>2200)return;
       start=date.atTime(9,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
     }catch(DateTimeException invalid){return;}
     runOnUiThread(()->{
       if(isDestroyed()||isFinishing()||!hasWindowFocus()||!PAGE.equals(web.getUrl()))return;
       Intent draft=new Intent(Intent.ACTION_INSERT,CalendarContract.Events.CONTENT_URI);
       draft.putExtra(CalendarContract.Events.TITLE,title.trim());
       draft.putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME,start);
       draft.putExtra(CalendarContract.EXTRA_EVENT_END_TIME,start+15*60*1000L);
       try{startActivity(draft);}
       catch(ActivityNotFoundException|SecurityException unavailable){
         new AlertDialog.Builder(Viewer.this).setTitle("Calendar unavailable")
          .setMessage("Add this reminder manually for "+dateISO+" at 9:00 AM. No event was saved.")
          .setPositiveButton("OK",null).show();
       }
     });
   }
 }
 @Override public void onBackPressed(){back();}
 private void back(){
   web.evaluateJavascript("(()=>{if(window.Onboarding?.back?.())return true;if(typeof route!=='function')return false;const keep=document.querySelector('.forgetScan[open] [data-do=cancel]');if(keep){keep.click();return true}if(active==='home')return false;if(active==='viewer'){if(!zoom.hidden)closeZoom();else if(wide)turn(false);else $('homeBtn').click();return true}const cancel=document.querySelector('dialog[open] [data-address-cancel]');if(cancel){cancel.click();return true}const btn=document.querySelector('#panel [data-do=cancel],#panel [data-do=return],#panel .bar button:first-child');if(btn)btn.click();else route('home');return true})()",value->{if(!"true".equals(value))moveTaskToBack(true);});
 }
 @Override protected void onActivityResult(int request,int status,Intent data){
   super.onActivityResult(request,status,data);
   if(result==null)return;
   Uri image=null;
   if(status==RESULT_OK){
     if(request==10&&capture!=null&&CameraOutput.finish(capture))image=capture;
     if(request==11&&data!=null&&data.getData()!=null&&"content".equals(data.getData().getScheme()))image=data.getData();
   }
   finishChoice(image);
 }
 private void finishChoice(Uri image){
   if(capture!=null){
     revokeUriPermission(capture,flags);
     if(image==null)CameraOutput.discard(capture);
     capture=null;
   }
   if(result!=null){ValueCallback<Uri[]> cb=result;result=null;cb.onReceiveValue(image==null?null:new Uri[]{image});}
 }
 @Override protected void onDestroy(){
   finishChoice(null);drafts.shutdown();web.destroy();CameraOutput.release();super.onDestroy();
 }
}
