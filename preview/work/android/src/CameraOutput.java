package app.foldandkeep.pixelpreview;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.system.*;
import java.util.*;
import java.io.*;

public final class CameraOutput extends ContentProvider {
 private static final Map<Uri,ParcelFileDescriptor> photos=new HashMap<>();
 private static Uri pending;
 static synchronized Uri create() throws Exception {
   discard(pending);
   FileDescriptor raw=Os.memfd_create("camera",0);
   try {
     pending=Uri.parse("content://app.foldandkeep.pixelpreview.capture/"+UUID.randomUUID()+".jpg");
     photos.put(pending,ParcelFileDescriptor.dup(raw));
     return pending;
   } finally {Os.close(raw);}
 }
 static synchronized boolean finish(Uri u){
   pending=null;
   if(photos.containsKey(u)&&photos.get(u).getStatSize()>0)return true;
   discard(u);return false;
 }
 static synchronized void discard(Uri u) {
   ParcelFileDescriptor p=photos.remove(u);
   if(p!=null)try{p.close();}catch(IOException ignored){}
   if(Objects.equals(u,pending))pending=null;
 }
 static synchronized void release(){for(Uri u:new ArrayList<>(photos.keySet()))discard(u);}
 @Override public boolean onCreate(){return true;}
 @Override public String getType(Uri uri){return "image/jpeg";}
 @Override public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
   synchronized(CameraOutput.class){
     ParcelFileDescriptor p=photos.get(uri);
     if(p==null||(!uri.equals(pending)&&!"r".equals(mode)))throw new FileNotFoundException();
     try{
       Os.lseek(p.getFileDescriptor(),0,OsConstants.SEEK_SET);
       if(mode.contains("t"))Os.ftruncate(p.getFileDescriptor(),0);
       return p.dup();
     }catch(Exception e){throw new FileNotFoundException();}
   }
 }
 @Override public Cursor query(Uri u,String[] cols,String sel,String[] args,String order) {
   if(cols==null)cols=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
   MatrixCursor result=new MatrixCursor(cols);
   synchronized(CameraOutput.class){
     if(!photos.containsKey(u))return result;
     MatrixCursor.RowBuilder r=result.newRow();
     for(String col:cols){
       if(OpenableColumns.SIZE.equals(col))r.add(photos.get(u).getStatSize());
       else if(OpenableColumns.DISPLAY_NAME.equals(col))r.add(u.getLastPathSegment());
       else r.add(null);
     }
   }
   return result;
 }
 @Override public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
 @Override public int update(Uri u,ContentValues v,String s,String[] a){return 0;}
 @Override public int delete(Uri u,String s,String[] a){return 0;}
}
