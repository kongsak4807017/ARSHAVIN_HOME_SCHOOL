package com.arshavin.homeschool;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.content.Intent;
import android.text.InputType;
import android.view.View;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.ScrollView;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;

/** Native dialog cannot be approved by web/localStorage state or bridge payloads. */
final class ParentAuthorizer {
    static final int RECOVERY_REQUEST = 7341;
    private final Activity activity;
    private final ParentPinStore store;
    private final ExecutorService executor;
    private boolean busy;
    private AlertDialog currentDialog;
    private Runnable recoveryApproved;
    private Runnable recoveryCancelled;

    ParentAuthorizer(Activity activity, ParentPinStore store, ExecutorService executor) {
        this.activity=activity; this.store=store; this.executor=executor;
    }
    boolean busy() { return busy; }
    private boolean managedDevice() {
        android.app.admin.DevicePolicyManager policy=activity.getSystemService(android.app.admin.DevicePolicyManager.class);
        return policy!=null&&policy.isDeviceOwnerApp(activity.getPackageName());
    }
    void authorize(String purpose, Runnable approved, Runnable cancelled) {
        if (busy || activity.isFinishing()) { cancelled.run(); return; }
        busy=true;
        if (!store.configured()) {
            // Initial native setup requires the device owner credential where available.
            KeyguardManager keyguard=activity.getSystemService(KeyguardManager.class);
            if (keyguard != null && keyguard.isDeviceSecure()) {
                recoveryApproved=()->setup("ตั้ง PIN ผู้ปกครอง Android",approved,cancelled);
                recoveryCancelled=cancelled;
                launchDeviceCredential("ยืนยันผู้ปกครองก่อนตั้ง PIN");
            } else setup("ตั้ง PIN ผู้ปกครอง Android",approved,cancelled);
        } else verify(purpose,approved,cancelled);
    }
    void changePin(Runnable complete) {
        authorize("ยืนยันก่อนเปลี่ยน PIN",()->{busy=true;setup("เปลี่ยน PIN ผู้ปกครอง Android",complete,()->{});},()->{});
    }
    private LinearLayout form() {
        LinearLayout box=new LinearLayout(activity);
        box.setOrientation(LinearLayout.VERTICAL);
        int margin=dp(22); box.setPadding(margin,dp(8),margin,0);
        return box;
    }
    private ScrollView scroll(LinearLayout content) {
        ScrollView scroll=new ScrollView(activity);
        scroll.setFillViewport(false);
        scroll.addView(content,new ScrollView.LayoutParams(ScrollView.LayoutParams.MATCH_PARENT,ScrollView.LayoutParams.WRAP_CONTENT));
        return scroll;
    }
    private int dp(int value) { return Math.round(value*activity.getResources().getDisplayMetrics().density); }
    private EditText pinField(String hint) {
        EditText input=new EditText(activity);
        input.setHint(hint); input.setContentDescription(hint);
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        input.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(12)});
        input.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        input.setTextSize(22);
        return input;
    }
    private TextView label(String text) {
        TextView label=new TextView(activity);label.setText(text);label.setTextSize(16);
        label.setPadding(0,dp(8),0,dp(8)); return label;
    }
    private void verify(String purpose, Runnable approved, Runnable cancelled) {
        LinearLayout box=form();
        box.addView(label("PIN นี้เก็บใน Android แยกจาก PIN ในหน้าเว็บ\n"+purpose));
        EditText pin=pinField("PIN ผู้ปกครอง Android (6–12 หลัก)");box.addView(pin);
        TextView feedback=label("");feedback.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);box.addView(feedback);
        final boolean[] settled={false};
        AlertDialog dialog=new AlertDialog.Builder(activity).setTitle("ผู้ปกครอง Android")
            .setView(scroll(box)).setPositiveButton("ยืนยัน",null)
            .setNegativeButton("ยกเลิก",(d,w)->{})
            .setNeutralButton("ลืม PIN",null).create();
        currentDialog=dialog;
        dialog.setOnDismissListener(d->{
            if(!settled[0]) {busy=false;cancelled.run();}
            if(currentDialog==dialog) currentDialog=null;
        });
        dialog.setOnShowListener(d->{
            dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v->{
                if(managedDevice()){
                    feedback.setText(R.string.pin_recovery_managed);
                    return;
                }
                KeyguardManager km=activity.getSystemService(KeyguardManager.class);
                if(km==null || !km.isDeviceSecure()) {
                    feedback.setText(R.string.pin_no_device_credential);
                    return;
                }
                settled[0]=true;dialog.dismiss();
                recoveryApproved=()->setup("ตั้ง PIN ใหม่หลังยืนยันรหัสเครื่อง",approved,cancelled);
                recoveryCancelled=cancelled;
                launchDeviceCredential("กู้ PIN ผู้ปกครอง");
            });
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
                long delay=store.retryDelay();
                if(delay>0) {feedback.setText(activity.getString(R.string.pin_retry_after,(delay+999)/1000));return;}
                char[] value=pin.getText().toString().toCharArray();pin.getText().clear();
                if(!PinSecrets.valid(value)) {Arrays.fill(value,'\0');feedback.setText(R.string.pin_validation);return;}
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
                feedback.setText("กำลังตรวจสอบ…");
                executor.execute(()->{
                    boolean valid=false;String error=null;
                    try {valid=store.verify(value);} catch(Exception e){error=managedDevice()?"อ่านข้อมูล PIN ไม่สำเร็จ ให้ผู้ดูแลเครื่องตรวจสอบข้อมูลแอป":"อ่านข้อมูล PIN ไม่สำเร็จ ใช้รหัสล็อก Android เพื่อกู้ PIN";}
                    finally {Arrays.fill(value,'\0');}
                    final boolean ok=valid;final String failure=error;
                    activity.runOnUiThread(()->{
                        if(!dialog.isShowing())return;
                        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true);
                        if(ok){settled[0]=true;busy=false;dialog.dismiss();approved.run();}
                        else{feedback.setText(failure!=null?failure:"PIN ไม่ถูกต้อง"+(store.retryDelay()>0?" — พักก่อนลองใหม่":""));pin.requestFocus();}
                    });
                });
            });
        });
        dialog.show();
    }
    private void setup(String title,Runnable approved,Runnable cancelled) {
        LinearLayout box=form();
        box.addView(label("ให้ผู้ปกครองตั้งรหัสตัวเลข 6–12 หลัก และเก็บไว้เอง\nรหัสนี้ใช้อนุญาตการปักหมุด/ออกจากแอปและส่งออกข้อมูล ไม่ใช้ PIN ของหน้าเว็บ"));
        EditText pin=pinField("PIN ใหม่");EditText confirmation=pinField("ยืนยัน PIN อีกครั้ง");
        box.addView(pin);box.addView(confirmation);
        TextView feedback=label("");feedback.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);box.addView(feedback);
        final boolean[] settled={false};
        AlertDialog dialog=new AlertDialog.Builder(activity).setTitle(title).setView(scroll(box))
            .setPositiveButton("บันทึก PIN",null).setNegativeButton("ยกเลิก",(d,w)->{}).create();
        currentDialog=dialog;
        dialog.setOnDismissListener(d->{if(!settled[0]){busy=false;cancelled.run();}if(currentDialog==dialog)currentDialog=null;});
        dialog.setOnShowListener(d->{
            dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
                char[] value=pin.getText().toString().toCharArray();
                char[] second=confirmation.getText().toString().toCharArray();
                if(!PinSecrets.valid(value)||!Arrays.equals(value,second)){
                    Arrays.fill(value,'\0');Arrays.fill(second,'\0');
                    feedback.setText(R.string.pin_match);return;
                }
                Arrays.fill(second,'\0');pin.getText().clear();confirmation.getText().clear();
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);feedback.setText("กำลังบันทึก…");
                executor.execute(()->{
                    boolean saved=false;
                    try{store.set(value);saved=true;}catch(Exception ignored){}
                    finally{Arrays.fill(value,'\0');}
                    final boolean ok=saved;
                    activity.runOnUiThread(()->{
                        if(!dialog.isShowing())return;
                        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true);
                        if(ok){settled[0]=true;busy=false;dialog.dismiss();approved.run();}
                        else feedback.setText(R.string.pin_save_failed);
                    });
                });
            });
        });
        dialog.show();
    }
    @SuppressWarnings("deprecation")
    private void launchDeviceCredential(String title) {
        KeyguardManager km=activity.getSystemService(KeyguardManager.class);
        Intent intent=km==null?null:km.createConfirmDeviceCredentialIntent(title,"ใช้รหัสล็อกเครื่องของผู้ปกครองเพื่อยืนยัน");
        if(intent==null){cancelRecovery();return;}
        try{activity.startActivityForResult(intent,RECOVERY_REQUEST);}
        catch(RuntimeException failure){cancelRecovery();}
    }
    void onActivityResult(int requestCode,int resultCode) {
        if(requestCode!=RECOVERY_REQUEST)return;
        Runnable next=resultCode==Activity.RESULT_OK?recoveryApproved:recoveryCancelled;
        recoveryApproved=null;recoveryCancelled=null;
        busy=false;
        if(next!=null){if(resultCode==Activity.RESULT_OK)busy=true;next.run();}
    }
    private void cancelRecovery() {
        Runnable next=recoveryCancelled;recoveryApproved=null;recoveryCancelled=null;busy=false;
        if(next!=null)next.run();
    }
    void close() {
        recoveryApproved=null;recoveryCancelled=null;
        if(currentDialog!=null) currentDialog.dismiss();
        busy=false;
    }
}
