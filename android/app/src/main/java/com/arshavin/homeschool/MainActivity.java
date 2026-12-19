package com.arshavin.homeschool;

import android.annotation.SuppressLint;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.app.admin.DevicePolicyManager;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.text.TextUtils;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.ServiceWorkerClientCompat;
import androidx.webkit.ServiceWorkerControllerCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Offline-first host. Ordinary screen pinning is never described as device-owner lock. */
public final class MainActivity extends ComponentActivity {
    private static final String ENTRY=BridgePolicy.ORIGIN+"/assets/site/family/index.html";
    private static final int SAVE_REQUEST=7342;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private WebView web;
    private LinearLayout rootLayout;
    private View recoveryView;
    private boolean resumed;
    private TextView modeBadge;
    private ParentPinStore pins;
    private ParentAuthorizer parent;
    private WebViewAssetLoader loader;
    private boolean bridgeAvailable;
    private ExportRequest pendingExport;
    private long lastBridgeCall;
    private DeviceLearningController deviceLearning;

    private static final class ExportRequest {
        final String filename, mimeType;
        final byte[] data;
        final String assetPath;
        final JavaScriptReplyProxy reply;
        final String id;
        ExportRequest(String name,String type,byte[] data,String asset,JavaScriptReplyProxy reply,String id){
            filename=name;mimeType=type;this.data=data;assetPath=asset;this.reply=reply;this.id=id;
        }
    }
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        pins=new ParentPinStore(this);parent=new ParentAuthorizer(this,pins,worker);
        deviceLearning=DeviceLearningController.get(this);
        LinearLayout layout=new LinearLayout(this);rootLayout=layout;layout.setOrientation(LinearLayout.VERTICAL);
        layout.setBackgroundColor(Color.rgb(20,46,56));
        LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);
        TextView brand=new TextView(this);brand.setText(R.string.brand_name);brand.setTextColor(Color.WHITE);
        brand.setMaxLines(1);brand.setEllipsize(TextUtils.TruncateAt.END);
        brand.setTextSize(15);brand.setPadding(dp(12),0,dp(8),0);
        bar.addView(brand,new LinearLayout.LayoutParams(0,dp(48),1f));
        modeBadge=new TextView(this);modeBadge.setTextColor(Color.rgb(243,212,115));modeBadge.setTextSize(12);
        bar.addView(modeBadge);
        Button parentButton=new Button(this);parentButton.setText("ผู้ปกครอง");
        parentButton.setContentDescription("เปิดเมนูผู้ปกครอง Android และออกจากโหมดปักหมุด");
        parentButton.setTextSize(14);parentButton.setMinWidth(dp(100));
        parentButton.setOnClickListener(v->openParentMenu());
        bar.addView(parentButton,new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,dp(48)));
        layout.addView(bar);
        web=new WebView(this);layout.addView(web,new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,0,1f));
        setContentView(layout);
        layout.setOnApplyWindowInsetsListener((view,insets)->{
            if(Build.VERSION.SDK_INT>=30){
                Insets safe=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                view.setPadding(safe.left,safe.top,safe.right,safe.bottom);
            } else view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        layout.requestApplyInsets();
        configureWebView();
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){
            @Override public void handleOnBackPressed(){handleBack();}
        });
        // A saved navigation stack is accepted only when it still points to bundled assets.
        if(saved==null || web.restoreState(saved)==null || !BridgePolicy.isLocalAsset(web.getUrl())) web.loadUrl(ENTRY);
        updateModeBadge();
    }
    private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView(){
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setBlockNetworkLoads(true);
        settings.setSupportZoom(true);settings.setBuiltInZoomControls(true);settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);settings.setLoadWithOverviewMode(true);
        settings.setMediaPlaybackRequiresUserGesture(true);settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);settings.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags&ApplicationInfo.FLAG_DEBUGGABLE)!=0);
        loader=new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClientCompat(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                return localResponse(request);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                String url=request.getUrl().toString();
                if(BridgePolicy.isLocalAsset(url)){
                    if(request.isForMainFrame() && request.getUrl().getPath()!=null && request.getUrl().getPath().endsWith(".pdf")){
                        if(request.hasGesture()) savePdf(request.getUrl());
                        return true;
                    }
                    return false;
                }
                if(request.isForMainFrame() && request.hasGesture() && "https".equals(request.getUrl().getScheme()))
                    parent.authorize("เปิดแหล่งข้อมูลภายนอกในเบราว์เซอร์",()->openExternal(request.getUrl()),()->{});
                return true;
            }
            @Override public void onPageFinished(WebView view,String url){updateModeBadge();notifyDeviceLearning();}
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
                rootLayout.removeView(view);
                view.destroy();
                if(web==view)web=null;
                Button recover=new Button(MainActivity.this);
                recover.setText(R.string.web_recover);recover.setTextSize(20);
                recover.setOnClickListener(v->loadHome());
                recoveryView=recover;
                rootLayout.addView(recover,new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,0,1f));
                // Keep the native parent toolbar alive even if WebGL exhausts the renderer.
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
        });
        web.setDownloadListener((url,userAgent,disposition,mime,length)->{
            if(BridgePolicy.isLocalAsset(url) && Uri.parse(url).getPath()!=null && Uri.parse(url).getPath().endsWith(".pdf"))
                savePdf(Uri.parse(url));
            else toast("ส่งออกข้อมูลผ่านเมนูผู้ปกครอง หรือเลือก PDF ของใบงาน");
        });
        if(WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_BASIC_USAGE)){
            ServiceWorkerControllerCompat controller=ServiceWorkerControllerCompat.getInstance();
            controller.setServiceWorkerClient(new ServiceWorkerClientCompat(){
                @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request){return localResponse(request);}
            });
        }
        bridgeAvailable=WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER);
        if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){
            WebViewCompat.addWebMessageListener(web,"ArshavinNative",Collections.singleton(BridgePolicy.ORIGIN),
                (view,message,sourceOrigin,isMainFrame,reply)->{
                    if(!BridgePolicy.isTrustedOrigin(sourceOrigin.toString(),isMainFrame))return;
                    if(message.getType()!=WebMessageCompat.TYPE_STRING){respond(reply,"",false,null,"Only JSON text requests are accepted");return;}
                    handleBridge(message.getData(),sourceOrigin.toString(),isMainFrame,reply);
                });
        } else toast("Android System WebView รุ่นนี้ยังไม่รองรับการเชื่อมเมนูแอป กรุณาอัปเดต WebView; เกมและเมนูผู้ปกครองด้านบนยังใช้ได้");
    }
    private WebResourceResponse localResponse(WebResourceRequest request){
        if(!"GET".equals(request.getMethod()) || !BridgePolicy.isLocalAsset(request.getUrl().toString()))return blocked();
        WebResourceResponse response=loader.shouldInterceptRequest(request.getUrl());
        return response!=null?response:blocked();
    }
    private WebResourceResponse blocked(){
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,
            new ByteArrayInputStream("Bundled content only".getBytes(StandardCharsets.UTF_8)));
    }

    private JSONObject capabilities(){
        JSONObject data=new JSONObject();
        try{
            data.put("native",true).put("bridgeVersion",2).put("deviceLearningController",true).put("focusMode",focusMode())
                .put("focusSupported",true).put("deviceWideTimer",deviceLearning.managed()&&deviceLearning.serviceAvailable()).put("usageAccess",false)
                .put("deviceLearningEnabled",deviceLearning.managed()&&deviceLearning.enabled())
                .put("canExport",true).put("secureParentPinConfigured",pins.configured())
                .put("canRecoverWithDeviceCredential",!deviceLearning.managed()&&getSystemService(KeyguardManager.class).isDeviceSecure())
                .put("managedAllowlisted",getSystemService(DevicePolicyManager.class).isLockTaskPermitted(getPackageName()))
                .put("bridgeAvailable",bridgeAvailable);
        }catch(JSONException ignored){}
        return data;
    }
    private void handleBridge(String raw,String origin,boolean mainFrame,JavaScriptReplyProxy reply){
        if(!BridgePolicy.isTrustedOrigin(origin,mainFrame))return;
        String id="";
        try{
            if(raw==null||raw.length()>BridgePolicy.MAX_EXPORT_BYTES+1024)throw new IllegalArgumentException("Request too large");
            JSONObject request=new JSONObject(raw);id=request.optString("id","");
            if(!BridgePolicy.isValidRequestId(id))throw new IllegalArgumentException("Invalid request id");
            String type=request.optString("type","");
            JSONObject payload=request.optJSONObject("payload");
            if("getCapabilities".equals(type)){respond(reply,id,true,capabilities(),null);return;}
            if("deviceLearningStatus".equals(type)){respond(reply,id,true,deviceLearning.status(),null);notifyDeviceLearning();return;}
            if("deviceLearningJournal".equals(type)){
                requireFamilyPage();respond(reply,id,true,deviceLearning.journal(payload==null?200:payload.optInt("limit",200)),null);return;
            }
            if("acknowledgeDeviceLearningJournal".equals(type)){
                requireFamilyPage();deviceLearning.acknowledge(payload==null?null:payload.optJSONArray("ids"));
                respond(reply,id,true,new JSONObject().put("acknowledged",true),null);return;
            }
            long now=android.os.SystemClock.elapsedRealtime();
            if(now-lastBridgeCall<500)throw new IllegalArgumentException("Wait before the next native request");
            lastBridgeCall=now;
            if(parent.busy()||pendingExport!=null)throw new IllegalArgumentException("A native parent action is already open");
            final String requestId=id;
            if("configureDeviceLearning".equals(type)){
                requireFamilyPage();if(payload==null)throw new IllegalArgumentException("Missing learning policy");
                final String profile=payload.getString("profileId");
                final int minutes=payload.getInt("intervalMinutes"),base=payload.getInt("baseQuestions"),extra=payload.getInt("maxExtra");
                final boolean enabled=payload.getBoolean("enabled");
                DeviceLearningCore.validatePolicy(profile,minutes,base,extra);
                parent.authorize("ตั้งด่านปลดล็อกทั้งเครื่อง: "+minutes+" นาที สำหรับโปรไฟล์ "+profile+
                    "\nโหมดนี้ต้องเป็น Device Owner และใช้ PIN ผู้ปกครองแยกจากรหัสล็อก Android",()->{
                    try{
                        deviceLearning.configure(profile,minutes,base,extra,enabled);
                        notifyDeviceLearning();respond(reply,requestId,true,deviceLearning.status(),null);
                    }catch(JSONException|RuntimeException failure){respond(reply,requestId,false,null,failure.getMessage());}
                },()->respond(reply,requestId,false,null,"Parent cancelled"));
            }else if("requestFocus".equals(type)){
                if(deviceLearning.enabled())throw new IllegalStateException("ปิดด่านทั้งเครื่องก่อนใช้การปักหมุดแบบเดิม");
                parent.authorize("ปักหมุดแอป: Android อาจขอให้ยืนยันอีกครั้ง โหมดปักหมุดปกติออกได้ด้วยท่าทางระบบ",
                    ()->startFocus(reply,requestId),()->respond(reply,requestId,false,null,"Parent cancelled"));
            }else if("releaseFocus".equals(type)){
                if(deviceLearning.enabled())throw new IllegalStateException("ใช้เมนูผู้ปกครองของด่านเพื่อปิดโหมดทั้งเครื่อง");
                parent.authorize("ออกจากโหมดปักหมุด/โหมดเครื่องที่จัดการ",
                    ()->{stopFocus();respond(reply,requestId,true,capabilities(),null);},
                    ()->respond(reply,requestId,false,null,"Parent cancelled"));
            }else if("exportFile".equals(type)){
                if(payload==null)throw new IllegalArgumentException("Missing export payload");
                String filename=payload.optString("filename","");
                String mime=payload.optString("mimeType","");
                String content=payload.optString("content","");
                BridgePolicy.validateExport(filename,mime,content);
                ExportRequest export=new ExportRequest(filename,mime,content.getBytes(StandardCharsets.UTF_8),null,reply,id);
                parent.authorize("ส่งออกประวัติการเรียนรู้ไปยังไฟล์ที่เลือก",()->startExport(export),
                    ()->respond(reply,requestId,false,null,"Parent cancelled"));
            }else throw new IllegalArgumentException("Unsupported native command");
        }catch(JSONException|RuntimeException failure){respond(reply,id,false,null,failure.getMessage());}
    }
    private void requireFamilyPage(){
        if(web==null||web.getUrl()==null||!"/assets/site/family/index.html".equals(Uri.parse(web.getUrl()).getPath()))
            throw new IllegalArgumentException("Open the native Family hub for this operation");
    }
    private void notifyDeviceLearning(){
        if(web==null||deviceLearning==null)return;
        try{
            JSONObject state=deviceLearning.status();
            boolean enabled=deviceLearning.managed()&&deviceLearning.enabled();
            JSONObject detail=new JSONObject().put("enabled",enabled).put("profileId",state.optString("profileId",""));
            web.evaluateJavascript("window.__ARSHAVIN_DEVICE_LEARNING_ENABLED__="+enabled+
                ";window.dispatchEvent(new CustomEvent('arshavin-device-learning-state',{detail:"+detail+"}));",null);
        }catch(JSONException ignored){}
    }
    private void respond(JavaScriptReplyProxy reply,String id,boolean ok,JSONObject data,String error){
        if(reply==null || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        try{
            JSONObject result=new JSONObject().put("id",id).put("ok",ok);
            if(ok)result.put("data",data==null?new JSONObject():data);
            else result.put("error",error==null?"Native action failed":error);
            reply.postMessage(result.toString());
        }catch(JSONException|IllegalStateException ignored){}
    }

    private String focusMode(){
        ActivityManager manager=getSystemService(ActivityManager.class);
        int state=manager==null?ActivityManager.LOCK_TASK_MODE_NONE:manager.getLockTaskModeState();
        return state==ActivityManager.LOCK_TASK_MODE_LOCKED?"managed":state==ActivityManager.LOCK_TASK_MODE_PINNED?"pinned":"none";
    }
    private void updateModeBadge(){
        if(modeBadge==null)return;
        String mode=focusMode();
        modeBadge.setText("managed".equals(mode)?"เครื่องที่จัดการ": "pinned".equals(mode)?"ปักหมุด": "ออฟไลน์");
        modeBadge.setContentDescription("โหมด Android: "+mode);
    }
    private void startFocus(JavaScriptReplyProxy reply,String id){
        KeyguardManager keyguard=getSystemService(KeyguardManager.class);
        if(keyguard!=null&&keyguard.isKeyguardLocked()){
            respond(reply,id,false,null,"Unlock Android before starting focus");return;
        }
        try{
            startLockTask();
            rootLayout.postDelayed(()->{
                updateModeBadge();
                JSONObject data=capabilities();
                try{data.put("requested",true).put("systemConfirmationMayBePending","none".equals(focusMode()));}catch(JSONException ignored){}
                respond(reply,id,true,data,null);
            },700);
        }catch(IllegalStateException|SecurityException failure){respond(reply,id,false,null,"Android did not allow screen pinning");}
    }
    private void stopFocus(){
        try{if(!"none".equals(focusMode()))stopLockTask();}catch(IllegalStateException|SecurityException ignored){}
        updateModeBadge();
    }
    private void openParentMenu(){
        if(parent.busy()||pendingExport!=null)return;
        parent.authorize("เมนูผู้ปกครองของแอป",()->{
            boolean focused=!"none".equals(focusMode());
            new AlertDialog.Builder(this).setTitle("ผู้ปกครอง Android")
                .setItems(new String[]{focused?"ออกจากโหมดปักหมุด":"ปักหมุดแอป (Android ขออนุญาต)",
                    "เปลี่ยน PIN ผู้ปกครอง Android","กลับหน้าโปรไฟล์","ด่านปลดล็อกทั้งเครื่อง / สถานะตัวตรวจเวลา","ปิดหน้าแอป (ตัวจับเวลายังทำงาน)"},
                    (dialog,index)->{
                        if(index==0){if(deviceLearning.enabled())toast("ปิดด่านทั้งเครื่องก่อนใช้การปักหมุดแบบเดิม");else if(focused)stopFocus();else startFocus(null,"");}
                        else if(index==1)parent.changePin(()->toast("เปลี่ยน PIN แล้ว"));
                        else if(index==2)loadHome();
                        else if(index==3)DeviceLearningSettings.show(this,deviceLearning,this::notifyDeviceLearning);
                        else{stopFocus();finish();}
                    }).setNegativeButton("กลับไปเล่น",null).show();
        },()->{});
    }
    private void openExternal(Uri uri){
        try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}
        catch(RuntimeException failure){toast("ไม่พบเบราว์เซอร์ที่เปิดลิงก์นี้ได้");}
    }
    private void savePdf(Uri uri){
        String route=uri.getPath();
        if(route==null||!route.startsWith("/assets/site/worksheets/")||!BridgePolicy.isLocalAsset(uri.toString()))return;
        String filename=uri.getLastPathSegment();
        if(filename==null||!filename.endsWith(".pdf"))return;
        ExportRequest export=new ExportRequest(filename,"application/pdf",null,route.substring("/assets/".length()),null,"");
        parent.authorize("บันทึก PDF ใบงานลงในตำแหน่งที่เลือก",()->startExport(export),()->{});
    }
    @SuppressWarnings("deprecation")
    private void startExport(ExportRequest request){
        if(pendingExport!=null){respond(request.reply,request.id,false,null,"Export already pending");return;}
        pendingExport=request;
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(request.mimeType).putExtra(Intent.EXTRA_TITLE,request.filename);
        try{startActivityForResult(intent,SAVE_REQUEST);}
        catch(RuntimeException failure){pendingExport=null;respond(request.reply,request.id,false,null,"Document picker unavailable");}
    }
    @Override @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        parent.onActivityResult(requestCode,resultCode);
        if(requestCode!=SAVE_REQUEST)return;
        ExportRequest request=pendingExport;pendingExport=null;
        if(request==null)return;
        if(resultCode!=RESULT_OK||data==null||data.getData()==null){
            respond(request.reply,request.id,false,null,"Save cancelled");return;
        }
        Uri destination=data.getData();
        worker.execute(()->{
            String failure=null;long written=0;
            try(InputStream input=request.data!=null?new ByteArrayInputStream(request.data):getAssets().open(request.assetPath);
                OutputStream output=getContentResolver().openOutputStream(destination,"wt")){
                if(output==null)throw new IOException("Cannot open destination");
                byte[] buffer=new byte[32768];int length;
                while((length=input.read(buffer))!=-1){output.write(buffer,0,length);written+=length;}
                output.flush();
            }catch(IOException|SecurityException error){failure="Cannot write the chosen document";}
            final String error=failure;final long bytes=written;
            runOnUiThread(()->{
                if(error==null){
                    JSONObject result=new JSONObject();try{result.put("saved",true).put("filename",request.filename).put("bytes",bytes);}catch(JSONException ignored){}
                    respond(request.reply,request.id,true,result,null);toast("บันทึกไฟล์แล้ว");
                }else{respond(request.reply,request.id,false,null,error);toast("บันทึกไม่สำเร็จ ลองเลือกตำแหน่งใหม่");}
            });
        });
    }
    private void loadHome(){
        if(web==null){
            if(recoveryView!=null){rootLayout.removeView(recoveryView);recoveryView=null;}
            web=new WebView(this);
            rootLayout.addView(web,new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,0,1f));
            configureWebView();
        }
        web.loadUrl(ENTRY);
        notifyLifecycle(resumed&&hasWindowFocus());
    }
    @Override protected void onSaveInstanceState(Bundle state){super.onSaveInstanceState(state);if(web!=null)web.saveState(state);}
    @Override protected void onResume(){
        super.onResume();resumed=true;
        if(web!=null){web.onResume();web.resumeTimers();notifyLifecycle(hasWindowFocus());}
        updateModeBadge();notifyDeviceLearning();
    }
    @Override protected void onPause(){
        resumed=false;
        if(web!=null){notifyLifecycle(false);web.onPause();web.pauseTimers();}
        super.onPause();
    }
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(web!=null)notifyLifecycle(resumed&&focused);
        updateModeBadge();
    }
    private void notifyLifecycle(boolean active){
        if(web==null)return;
        web.evaluateJavascript("window.__ARSHAVIN_NATIVE_ACTIVE__="+active+";window.dispatchEvent(new CustomEvent('arshavin-native-lifecycle',{detail:{active:"+active+"}}));",null);
    }
    private void handleBack(){
        if(!"none".equals(focusMode())){
            parent.authorize("ออกจากโหมดปักหมุดและกลับหน้าโปรไฟล์",()->{stopFocus();loadHome();},()->{});
        }else if(web!=null&&web.canGoBack())web.goBack();else finish();
    }
    @Override protected void onDestroy(){
        if(parent!=null)parent.close();
        if(web!=null){web.stopLoading();rootLayout.removeView(web);web.destroy();web=null;}
        worker.shutdown();super.onDestroy();
    }
    private void toast(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
}
