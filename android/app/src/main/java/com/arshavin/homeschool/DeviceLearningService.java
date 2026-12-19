package com.arshavin.homeschool;

import android.app.admin.DeviceAdminService;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

/** Android system binds this service only for qualifying device management. UI can be closed. */
public final class DeviceLearningService extends DeviceAdminService {
    private final Handler handler=new Handler(Looper.getMainLooper());
    private DeviceLearningController controller;
    private boolean registered;
    private final Runnable sample=new Runnable(){
        @Override public void run(){
            if(controller==null)return;
            try{controller.tick();}catch(RuntimeException failure){controller.fault("ตัวจับเวลาพบข้อผิดพลาด เปิดเมนูผู้ปกครองเพื่อตรวจสอบ");}
            handler.postDelayed(this,1_000);
        }
    };
    private final BroadcastReceiver screen=new BroadcastReceiver(){
        @Override public void onReceive(Context context,Intent intent){
            if(controller!=null)try{controller.tick();}catch(RuntimeException failure){controller.fault("อ่านสถานะหน้าจอไม่ได้");}
        }
    };
    @Override public void onCreate(){
        super.onCreate();controller=DeviceLearningController.get(this);
        if(!controller.managed())return;
        IntentFilter filter=new IntentFilter();
        filter.addAction(Intent.ACTION_SCREEN_ON);filter.addAction(Intent.ACTION_SCREEN_OFF);filter.addAction(Intent.ACTION_USER_PRESENT);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(screen,filter,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(screen,filter);
        registered=true;controller.serviceStarted();handler.post(sample);
    }
    @Override public void onDestroy(){
        handler.removeCallbacks(sample);
        if(registered)unregisterReceiver(screen);
        if(controller!=null)controller.serviceStopped();
        controller=null;super.onDestroy();
    }
}
