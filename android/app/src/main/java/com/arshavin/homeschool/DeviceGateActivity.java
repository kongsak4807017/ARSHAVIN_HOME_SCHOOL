package com.arshavin.homeschool;

import android.app.ActivityManager;
import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.app.admin.DevicePolicyManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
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
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Separate task: only a completed native round or native parent PIN can release this task. */
public final class DeviceGateActivity extends ComponentActivity {
    private static final String ENTRY=BridgePolicy.ORIGIN+"/assets/site/family/device-gate.html";
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private DeviceLearningController controller;
    private ParentAuthorizer parent;
    private LinearLayout layout;
    private WebView web;
    private View faultView;
    private boolean exiting,startedLock;
    private long lastMutation;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        controller=DeviceLearningController.get(this);
        parent=new ParentAuthorizer(this,new ParentPinStore(this),worker);
        layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);layout.setBackgroundColor(Color.rgb(20,46,56));
        LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);
        TextView brand=new TextView(this);brand.setText(R.string.device_gate_brand);brand.setTextColor(Color.WHITE);brand.setTextSize(15);brand.setPadding(dp(10),0,dp(6),0);
        bar.addView(brand,new LinearLayout.LayoutParams(0,dp(52),1f));
        Button escape=new Button(this);escape.setText("ผู้ปกครอง");escape.setTextSize(15);
        escape.setContentDescription("ผู้ปกครองใช้ PIN เพื่อหยุดโหมดและออกจากด่าน");
        escape.setOnClickListener(v->parentEscape(null,""));
        bar.addView(escape,new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,dp(52)));
        layout.addView(bar);setContentView(layout);
        layout.setOnApplyWindowInsetsListener((view,insets)->{
            if(Build.VERSION.SDK_INT>=30){Insets safe=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());view.setPadding(safe.left,safe.top,safe.right,safe.bottom);}
            else view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });layout.requestApplyInsets();
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){
            @Override public void handleOnBackPressed(){parentEscape(null,"");}
        });
        if(!controller.managed()||!controller.pending()){
            showFault("ไม่มีด่านที่ต้องทำ หรือเครื่องยังไม่ได้เป็น Device Owner");
            return;
        }
        createWeb();
    }
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    @android.annotation.SuppressLint("SetJavaScriptEnabled")
    private void createWeb(){
        if(faultView!=null){layout.removeView(faultView);faultView=null;}
        web=new WebView(this);layout.addView(web,new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,0,1f));
        WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);settings.setAllowFileAccessFromFileURLs(false);settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);settings.setBlockNetworkLoads(true);
        settings.setSupportZoom(true);settings.setBuiltInZoomControls(true);settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);settings.setLoadWithOverviewMode(true);settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportMultipleWindows(false);settings.setJavaScriptCanOpenWindowsAutomatically(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClientCompat(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                if(!"GET".equals(request.getMethod())||!BridgePolicy.isLocalAsset(request.getUrl().toString())||
                    (request.isForMainFrame()&&!ENTRY.equals(request.getUrl().toString())))return blocked();
                WebResourceResponse response=loader.shouldInterceptRequest(request.getUrl());return response==null?blocked():response;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){return !ENTRY.equals(request.getUrl().toString());}
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
                layout.removeView(view);view.destroy();if(web==view)web=null;
                showFault("หน้าเกมหยุดทำงาน ความคืบหน้ายังอยู่ แตะโหลดใหม่ หรือใช้เมนูผู้ปกครองด้านบน");return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){@Override public void onPermissionRequest(PermissionRequest request){request.deny();}});
        if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){
            WebViewCompat.addWebMessageListener(web,"ArshavinNative",Collections.singleton(BridgePolicy.ORIGIN),(view,message,origin,mainFrame,reply)->{
                if(!BridgePolicy.isTrustedOrigin(origin.toString(),mainFrame)||!ENTRY.equals(view.getUrl())||message.getType()!=WebMessageCompat.TYPE_STRING)return;
                handle(message.getData(),reply);
            });
            web.loadUrl(ENTRY);
        }else showFault("กรุณาอัปเดต Android System WebView ผู้ปกครองสามารถออกจากด่านได้");
    }
    private WebResourceResponse blocked(){
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream("Bundled gate only".getBytes(StandardCharsets.UTF_8)));
    }
    private void handle(String raw,JavaScriptReplyProxy reply) {
        String id="";
        try {
            if(raw==null||raw.length()>4096)throw new IllegalArgumentException("Invalid native gate request");
            JSONObject request=new JSONObject(raw);id=request.optString("id","");
            if(!BridgePolicy.isValidRequestId(id))throw new IllegalArgumentException("Invalid request ID");
            String type=request.optString("type","");JSONObject payload=request.optJSONObject("payload");
            if("deviceGateState".equals(type)){respond(reply,id,true,controller.gateState(),null);return;}
            if("deviceGateParent".equals(type)){parentEscape(reply,id);return;}
            if(parent.busy()||exiting)throw new IllegalStateException("A parent or exit action is already in progress");
            if(!locked())throw new IllegalStateException("Managed lock is not active; ask the parent to check this device");
            long now=android.os.SystemClock.elapsedRealtime();
            if(now-lastMutation<200)throw new IllegalStateException("Wait before the next answer");
            lastMutation=now;
            if(payload==null)throw new IllegalArgumentException("Missing native gate payload");
            String roundId=payload.optString("roundId","");String token=payload.optString("questionToken","");
            if("deviceGateAnswer".equals(type))respond(reply,id,true,controller.answer(roundId,token,payload.getInt("choiceIndex")),null);
            else if("deviceGateHint".equals(type))respond(reply,id,true,controller.hint(roundId,token),null);
            else if("deviceGateFinish".equals(type)){
                controller.finish(roundId);respond(reply,id,true,new JSONObject().put("finished",true),null);
                exiting=true;layout.postDelayed(this::releaseAndFinish,120);
            }else throw new IllegalArgumentException("Unsupported gate command");
        }catch(JSONException|RuntimeException failure){respond(reply,id,false,null,failure.getMessage());}
    }
    private void respond(JavaScriptReplyProxy reply,String id,boolean ok,JSONObject data,String error){
        if(reply==null)return;
        try{
            JSONObject result=new JSONObject().put("id",id).put("ok",ok);
            if(ok)result.put("data",data==null?new JSONObject():data);else result.put("error",error==null?"Native gate action failed":error);
            if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))reply.postMessage(result.toString());
        }catch(JSONException|IllegalStateException ignored){}
    }
    private boolean locked(){
        ActivityManager manager=getSystemService(ActivityManager.class);
        return manager!=null&&manager.getLockTaskModeState()==ActivityManager.LOCK_TASK_MODE_LOCKED;
    }
    private void enterManagedLock(){
        if(exiting||!controller.pending())return;
        KeyguardManager guard=getSystemService(KeyguardManager.class);
        DevicePolicyManager policy=getSystemService(DevicePolicyManager.class);
        if(guard==null||guard.isKeyguardLocked())return;
        if(!controller.managed()||policy==null||!policy.isLockTaskPermitted(getPackageName())){
            controller.fault("โหมดเครื่องที่จัดการไม่พร้อม ใช้เมนูผู้ปกครองเพื่อหยุดโหมด");showFault("ไม่สามารถยืนยันการล็อกแบบ Device Owner");return;
        }
        try{
            if(!startedLock){startLockTask();startedLock=true;}
            if(!locked()){controller.fault("Android ยังไม่ยืนยัน managed lock task");showFault("Android ยังไม่ยืนยันการล็อก ให้ผู้ปกครองตรวจสอบ");}
            else controller.clearFault();
        }catch(IllegalStateException|SecurityException failure){controller.fault("Android ไม่อนุญาต managed lock task");showFault("เปิดโหมดล็อกไม่ได้ ใช้เมนูผู้ปกครองเพื่อออก");}
    }
    private void parentEscape(JavaScriptReplyProxy reply,String id){
        if(parent.busy()||exiting)return;
        parent.authorize("หยุดตัวจับเวลาทั้งเครื่อง และออกจากด่านการเรียนรู้",()->{
            try{
                controller.disable();respond(reply,id,true,new JSONObject().put("disabled",true),null);exiting=true;releaseAndFinish();
            }catch(JSONException|RuntimeException failure){respond(reply,id,false,null,failure.getMessage());showFault("บันทึกการปิดโหมดไม่สำเร็จ ลองเมนูผู้ปกครองอีกครั้ง");}
        },()->respond(reply,id,false,null,"Parent cancelled"));
    }
    private void showFault(String message){
        if(web!=null){layout.removeView(web);web.destroy();web=null;}
        if(faultView!=null)layout.removeView(faultView);
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(20),dp(18),dp(20),dp(18));
        TextView text=new TextView(this);text.setText(message);text.setTextColor(Color.WHITE);text.setTextSize(22);box.addView(text);
        Button retry=new Button(this);retry.setText("โหลดด่านใหม่");retry.setTextSize(20);
        retry.setOnClickListener(v->{if(controller.pending()){createWeb();enterManagedLock();}else{exiting=true;releaseAndFinish();}});
        box.addView(retry);android.widget.ScrollView scroll=new android.widget.ScrollView(this);scroll.addView(box);
        faultView=scroll;layout.addView(scroll,new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,0,1f));
    }
    private void releaseAndFinish(){
        controller.gateVisible(false);
        try{
            if(startedLock&&locked())stopLockTask();
            if(locked())throw new IllegalStateException("Android still reports a locked task");
        }catch(IllegalStateException|SecurityException failure){
            exiting=false;controller.gateVisible(true);
            showFault("Android ยังไม่ยืนยันการออก ใช้เมนูผู้ปกครองด้านบนเพื่อหยุดโหมดและลองอีกครั้ง");return;
        }
        startedLock=false;finishAndRemoveTask();
    }
    @Override protected void onResume(){
        super.onResume();controller.gateVisible(true);
        if(web!=null){web.onResume();web.resumeTimers();notifyLifecycle(hasWindowFocus());}
        enterManagedLock();
    }
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(controller!=null)controller.gateFocused(focused);
        notifyLifecycle(focused);
    }
    private void notifyLifecycle(boolean active){
        if(web!=null)web.evaluateJavascript("window.__ARSHAVIN_NATIVE_ACTIVE__="+active+
            ";window.dispatchEvent(new CustomEvent('arshavin-native-lifecycle',{detail:{active:"+active+"}}));",null);
    }
    @Override protected void onPause(){
        controller.gateVisible(false);
        if(web!=null){notifyLifecycle(false);web.onPause();web.pauseTimers();}
        super.onPause();
    }
    @Override protected void onDestroy(){
        parent.close();controller.gateVisible(false);
        if(web!=null){layout.removeView(web);web.destroy();web=null;}
        worker.shutdown();super.onDestroy();
    }
}
