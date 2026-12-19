package app.foldandkeep.pixelpreview;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.ECGenParameterSpec;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

/** Fixed-origin, device-bound draft API. Never exposes private material, signed
 * requests or a general-purpose network primitive to WebView code. */
public final class DraftTransport {
 private static final String ORIGIN="https://foldkeep-pixel-preview.william-galebach.workers.dev";
 private static final String ALIAS="foldkeep-preview-drafts-v1";
 private static final int CHUNK=96*1024, JPEG=32*1024*1024, JSON=2*1024*1024;
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private final WebView view;
 private final SecureRandom rng=new SecureRandom();
 private volatile String fingerprint="pending";
 private KeyStore.PrivateKeyEntry entry;
 private boolean authorized;
 private volatile boolean closed;
 private int id;
 private String verb,path;
 private ByteArrayOutputStream body;
 private byte[] result;
 private boolean busy;
 private int offset;
 public DraftTransport(WebView view){
   this.view=view;
   worker.execute(()->{try{key();}catch(Exception e){fingerprint="unavailable";}});
 }
 String fingerprint(){return fingerprint;}
 void shutdown(){closed=true;worker.shutdownNow();}
 private static String hex(byte[] data){
   StringBuilder b=new StringBuilder(data.length*2);
   for(byte value:data)b.append(Character.forDigit((value>>4)&15,16)).append(Character.forDigit(value&15,16));
   return b.toString();
 }
 private static String digest(byte[] raw)throws Exception{return hex(MessageDigest.getInstance("SHA-256").digest(raw));}
 private void key()throws Exception{
   if(entry!=null)return;
   KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
   if(!store.containsAlias(ALIAS)){
     KeyPairGenerator gen=KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC,"AndroidKeyStore");
     gen.initialize(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_SIGN)
       .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1")).setDigests(KeyProperties.DIGEST_SHA256).build());
     gen.generateKeyPair();
   }
   entry=(KeyStore.PrivateKeyEntry)store.getEntry(ALIAS,null);
   fingerprint=digest(entry.getCertificate().getPublicKey().getEncoded());
 }
 @JavascriptInterface public boolean available(){return ORIGIN.startsWith("https://");}
 @JavascriptInterface public boolean benchmarkAvailable(){return available();}
 private static boolean valid(String verb,String path){
   if(path.equals("/api/account"))return "GET".equals(verb)||"PUT".equals(verb)||"DELETE".equals(verb);
   if(path.equals("/api/benchmarks"))return "GET".equals(verb)||"PUT".equals(verb);
   if("PUT".equals(verb)&&path.matches("/api/benchmarks/images/[0-9a-f]{32}"))return true;
   final String item="/api/drafts/[a-zA-Z0-9_-]{1,128}";
   if("DELETE".equals(verb))return path.matches(item+"\\?version=[0-9]{1,15}");
   return ("GET".equals(verb)&&path.equals("/api/drafts"))||
      (("GET".equals(verb)||"PUT".equals(verb))&&path.matches(item+"(/images/[a-zA-Z0-9_-]{1,128})?"));
 }
 @JavascriptInterface public synchronized boolean start(int token,String method,String endpoint){
   if(!available()||closed||busy||token<1||endpoint==null||!valid(method,endpoint))return false;
   path=endpoint;verb=method;id=token;result=null;body=new ByteArrayOutputStream();offset=0;
   return true;
 }
 @JavascriptInterface public synchronized boolean append(int token,String chunk){
   if(token!=id||busy||body==null||!"PUT".equals(verb)||chunk==null||chunk.length()>CHUNK*4/3)return false;
   try{
     byte[] bytes=Base64.decode(chunk,Base64.NO_WRAP);
     if(body.size()+bytes.length>(path.contains("/images/")?JPEG:JSON))return false;
     body.write(bytes,0,bytes.length);return true;
   }catch(IllegalArgumentException e){return false;}
 }
 @JavascriptInterface public synchronized boolean send(int token){
   if(token!=id||busy||closed||body==null)return false;
   busy=true;
   worker.execute(()->{
     int status=0;
     try{status=request();}catch(Exception ignored){}
     final int code=status;
     synchronized(this){busy=false;body=null;}
     if(!closed)view.post(()->{if(!closed)view.evaluateJavascript("window.foldResult("+token+","+code+")",null);});
   });
   return true;
 }
 @JavascriptInterface public synchronized String read(int token){
   if(token!=id||busy||result==null)return "";
   int size=Math.min(CHUNK,result.length-offset);
   String part=Base64.encodeToString(result,offset,size,Base64.NO_WRAP);
   offset+=size;if(offset==result.length)result=null;return part;
 }
 private int request()throws Exception{
   boolean list=path.equals("/api/drafts"),image=path.contains("/images/"),put=verb.equals("PUT");
   if(!list&&!authorized&&!path.equals("/api/account"))return 401;
   key();
   byte[] nonce=new byte[16];rng.nextBytes(nonce);
   byte[] data=body.toByteArray();body.reset();
   String time=Long.toString(System.currentTimeMillis()/1000);
   String message=verb+"\n"+path+"\n"+time+"\n"+digest(data)+"\n"+hex(nonce);
   Signature signer=Signature.getInstance("SHA256withECDSA");
   signer.initSign(entry.getPrivateKey());signer.update(message.getBytes(StandardCharsets.UTF_8));
   HttpsURLConnection http=(HttpsURLConnection)new URL(ORIGIN+path).openConnection();
   try{
     http.setRequestMethod(verb);
     http.setInstanceFollowRedirects(false);http.setUseCaches(false);
     http.setConnectTimeout(12000);http.setReadTimeout(35000);
     http.setRequestProperty("X-Device-Public-Key",Base64.encodeToString(entry.getCertificate().getPublicKey().getEncoded(),Base64.NO_WRAP));
     http.setRequestProperty("X-Device-Signature",Base64.encodeToString(signer.sign(),Base64.NO_WRAP));
     http.setRequestProperty("X-Device-Timestamp",time);
     http.setRequestProperty("X-Device-Nonce",hex(nonce));
     http.setRequestProperty("Cache-Control","no-store");
     if(put){
       http.setRequestProperty("Content-Type",image?(path.startsWith("/api/benchmarks/")?"application/octet-stream":"image/jpeg"):"application/json");
       http.setDoOutput(true);http.setFixedLengthStreamingMode(data.length);
       try(OutputStream out=http.getOutputStream()){out.write(data);}
     }
     int code=http.getResponseCode();
     if(path.startsWith("/api/drafts")&&(code==401||code==403))authorized=false;
     if(code>=200&&code<300){
       if(code!=204&&(!image||!put))try(InputStream in=http.getInputStream();ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
         byte[] block=new byte[16384];int n;
         while((n=in.read(block))!=-1){
           if(bytes.size()+n>(image?JPEG:JSON+65536))throw new IOException();
           bytes.write(block,0,n);
         }
         result=bytes.toByteArray();
       }
       if(list)authorized=true;
     }
     return code;
   }finally{http.disconnect();}
 }
}
