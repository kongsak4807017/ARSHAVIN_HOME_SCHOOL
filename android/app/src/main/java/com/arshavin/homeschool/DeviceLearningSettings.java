package com.arshavin.homeschool;

import android.app.Activity;
import android.app.AlertDialog;
import android.text.InputType;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONException;
import org.json.JSONObject;

/** Called only from an already-authorized native parent menu. */
final class DeviceLearningSettings {
    private DeviceLearningSettings(){}
    static void show(Activity activity,DeviceLearningController controller,Runnable changed) {
        try{
            JSONObject state=controller.status();
            LinearLayout box=new LinearLayout(activity);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(24,12,24,8);
            TextView info=new TextView(activity);info.setTextSize(17);
            info.setText(activity.getString(R.string.device_learning_native_status,
                activity.getString(state.getBoolean("managed")?R.string.device_learning_managed_label:R.string.device_learning_unmanaged_label),
                state.optString("profileId",""),
                activity.getString(state.getBoolean("serviceRunning")?R.string.device_learning_service_running:R.string.device_learning_service_unconfirmed),
                state.optLong("monitoringGaps",0)));
            box.addView(info);
            CheckBox enabled=new CheckBox(activity);enabled.setText("เปิดด่านเรียนรู้เมื่อใช้หน้าจอครบเวลา");enabled.setChecked(state.getBoolean("enabled"));box.addView(enabled);
            EditText interval=number(activity,box,"เวลาใช้งานต่อรอบ 1–180 นาที",state.getInt("intervalMinutes"));
            EditText base=number(activity,box,"โจทย์เริ่มต้น 1–5 ข้อ",state.getInt("baseQuestions"));
            EditText extra=number(activity,box,"โจทย์เพิ่มสูงสุด 0–12 ข้อ",state.getInt("maxExtra"));
            TextView feedback=new TextView(activity);feedback.setTextSize(17);feedback.setAccessibilityLiveRegion(android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE);box.addView(feedback);
            ScrollView scroll=new ScrollView(activity);scroll.addView(box);
            AlertDialog dialog=new AlertDialog.Builder(activity).setTitle("ด่านปลดล็อกการใช้เครื่อง")
                .setView(scroll).setPositiveButton("บันทึก",null).setNegativeButton("กลับ",null)
                .setNeutralButton("ปิดโหมด",null).create();
            dialog.setOnShowListener(d->{
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
                    try{
                        String profile=state.optString("profileId","");
                        if(profile.isEmpty())throw new IllegalStateException("เลือกโปรไฟล์และเปิดโหมดครั้งแรกจากหน้าผู้ปกครองในแอปก่อน");
                        controller.configure(profile,Integer.parseInt(interval.getText().toString()),Integer.parseInt(base.getText().toString()),Integer.parseInt(extra.getText().toString()),enabled.isChecked());
                        changed.run();dialog.dismiss();
                    }catch(RuntimeException failure){feedback.setText(failure.getMessage()==null?"ตรวจสอบค่าที่ตั้ง":failure.getMessage());}
                });
                dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v->{
                    try{controller.disable();changed.run();dialog.dismiss();}
                    catch(RuntimeException failure){feedback.setText("บันทึกการปิดโหมดไม่สำเร็จ กรุณาลองใหม่");}
                });
            });dialog.show();
        }catch(JSONException failure){
            new AlertDialog.Builder(activity).setTitle("สถานะด่าน").setMessage("อ่านสถานะไม่สำเร็จ").setPositiveButton("ปิด",null).show();
        }
    }
    private static EditText number(Activity activity,LinearLayout box,String label,int value){
        TextView title=new TextView(activity);title.setText(label);title.setTextSize(16);box.addView(title);
        EditText input=new EditText(activity);input.setText(String.valueOf(value));input.setContentDescription(label);
        input.setInputType(InputType.TYPE_CLASS_NUMBER);input.setSingleLine(true);input.setTextSize(22);box.addView(input);return input;
    }
}
