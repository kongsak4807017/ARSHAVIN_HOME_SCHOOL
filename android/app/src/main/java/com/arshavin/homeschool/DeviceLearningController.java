package com.arshavin.homeschool;

import android.app.KeyguardManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.UUID;

/** Process-local coordinator; private native state is authoritative, never localStorage. */
final class DeviceLearningController {
    private static DeviceLearningController instance;
    static synchronized DeviceLearningController get(Context context) {
        if(instance==null){
            Context application=context.getApplicationContext();
            if(!(application instanceof android.app.Application))throw new IllegalStateException("An application context is required");
            instance=new DeviceLearningController((android.app.Application)application);
        }
        return instance;
    }
    // Application-typed reference cannot retain an Activity, Service or View context.
    private final android.app.Application context;
    private final SharedPreferences prefs;
    private final DevicePolicyManager dpm;
    private final DeviceLearningCore.Budget budget=new DeviceLearningCore.Budget();
    private final SecureRandom random=new SecureRandom();
    private final Map<String,Question> bank=new HashMap<>();
    private final List<String> bankIds=new ArrayList<>();
    private final List<JSONObject> receipts=new ArrayList<>();
    private DeviceLearningCore.Round round;
    private String profileId="",error="";
    private boolean enabled,serviceRunning,gateVisible,gateFocused,serviceHasStarted,lastGateActive,communicationPaused;
    private long lastGateSample=-1;
    private int intervalMinutes=10,baseQuestions=3,maxExtra=12;
    private long heartbeatElapsed=-1,droppedJournal,lastLaunch=-1;
    private final int bootCount;

    private static final class Question {
        String id,lessonId,subject,prompt,hint,explanation;
        List<String> choices=new ArrayList<>();
        int correctIndex;
    }
    private DeviceLearningController(android.app.Application context) {
        this.context=context;dpm=context.getSystemService(DevicePolicyManager.class);
        prefs=context.getSharedPreferences("device_learning_v1",Context.MODE_PRIVATE);
        bootCount=Settings.Global.getInt(context.getContentResolver(),Settings.Global.BOOT_COUNT,-1);
        load();
    }
    synchronized boolean managed(){return dpm!=null&&dpm.isDeviceOwnerApp(context.getPackageName());}
    synchronized boolean enabled(){return enabled;}
    synchronized boolean pending(){return enabled&&round!=null&&!round.finished;}
    synchronized boolean gateVisible(){return gateVisible;}
    synchronized void gateVisible(boolean value){
        long now=SystemClock.elapsedRealtime();sampleGate(now,false);gateVisible=value;
        budget.sample(now,false);saveBudget();
    }
    synchronized void gateFocused(boolean value){sampleGate(SystemClock.elapsedRealtime(),false);gateFocused=value;}
    private void sampleGate(long now,boolean active){
        long delta=lastGateSample<0?-1:now-lastGateSample;
        if(lastGateActive&&round!=null&&!round.complete()&&delta>=0&&delta<=DeviceLearningCore.MAX_OBSERVED_GAP_MS)
            round.attemptActiveMs=DeviceLearningCore.saturatingAdd(round.attemptActiveMs,delta);
        lastGateSample=now;lastGateActive=active;
    }
    private ComponentName admin(){return new ComponentName(context,DeviceLearningAdminReceiver.class);}
    synchronized boolean serviceAvailable() {
        if(!managed())return false;
        try {
            android.content.pm.ServiceInfo info=context.getPackageManager().getServiceInfo(new ComponentName(context,DeviceLearningService.class),0);
            int state=context.getPackageManager().getComponentEnabledSetting(new ComponentName(context,DeviceLearningService.class));
            return info.enabled&&state!=PackageManager.COMPONENT_ENABLED_STATE_DISABLED&&state!=PackageManager.COMPONENT_ENABLED_STATE_DISABLED_USER;
        } catch(PackageManager.NameNotFoundException ignored){return false;}
    }
    private void load() {
        try {
            JSONObject root=new JSONObject(prefs.getString("state","{}"));
            enabled=root.optBoolean("enabled",false);profileId=root.optString("profileId","");
            intervalMinutes=root.optInt("intervalMinutes",10);baseQuestions=root.optInt("baseQuestions",3);maxExtra=root.optInt("maxExtra",12);
            if(enabled)DeviceLearningCore.validatePolicy(profileId,intervalMinutes,baseQuestions,maxExtra);
            droppedJournal=root.optLong("droppedJournal",0);
            JSONArray journal=root.optJSONArray("receipts");
            if(journal!=null)for(int i=Math.max(0,journal.length()-2000);i<journal.length();i++)receipts.add(journal.getJSONObject(i));
            JSONObject saved=root.optJSONObject("round");if(saved!=null)round=readRound(saved);
            budget.usedMs=Math.max(0,prefs.getLong("usedMs",0));
            budget.observedMs=Math.max(0,prefs.getLong("observedMs",0));
            budget.unknownGaps=Math.max(0,prefs.getLong("unknownGaps",0));
            budget.lastElapsed=enabled&&prefs.contains("lastElapsed")?prefs.getLong("lastElapsed",-1):-1;
            budget.reconnect(SystemClock.elapsedRealtime());
            if(round!=null){
                round.attemptStartedElapsed=SystemClock.elapsedRealtime();
                if(round.id.equals(prefs.getString("attemptRound",""))&&round.token.equals(prefs.getString("attemptToken","")))
                    round.attemptActiveMs=Math.max(0,prefs.getLong("attemptActiveMs",0));
            }
        }catch(JSONException|IllegalArgumentException invalid) {
            enabled=false;round=null;error="อ่านนโยบายไม่สำเร็จ ผู้ปกครองต้องตั้งค่าใหม่";
        }
    }
    private DeviceLearningCore.Round readRound(JSONObject value)throws JSONException {
        DeviceLearningCore.Round r=new DeviceLearningCore.Round();
        r.id=value.getString("id");r.profileId=value.getString("profileId");r.token=value.getString("token");
        JSONArray ids=value.getJSONArray("questions");if(ids.length()<1||ids.length()>17)throw new JSONException("Invalid round size");
        for(int i=0;i<ids.length();i++)r.questions.add(ids.getString(i));
        r.completed=value.getInt("completed");r.added=value.getInt("added");r.maxExtra=value.getInt("maxExtra");
        r.errors=value.getInt("errors");r.revision=value.getInt("revision");r.attemptNumber=value.getInt("attemptNumber");
        r.hints=value.getInt("hints");r.assisted=value.optBoolean("assisted",false);r.finished=value.optBoolean("finished",false);
        if(r.completed<0||r.completed>ids.length()||r.added<0||r.added>r.maxExtra||r.maxExtra>12||r.attemptNumber<1)throw new JSONException("Invalid native progress");
        return r;
    }
    private JSONObject roundJson()throws JSONException {
        if(round==null)return null;
        return new JSONObject().put("id",round.id).put("profileId",round.profileId).put("token",round.token)
            .put("questions",new JSONArray(round.questions)).put("completed",round.completed).put("added",round.added)
            .put("maxExtra",round.maxExtra).put("errors",round.errors).put("revision",round.revision)
            .put("attemptNumber",round.attemptNumber).put("hints",round.hints).put("assisted",round.assisted).put("finished",round.finished);
    }
    private void persist() {
        try {
            JSONObject root=new JSONObject().put("schemaVersion",1).put("enabled",enabled).put("profileId",profileId)
                .put("intervalMinutes",intervalMinutes).put("baseQuestions",baseQuestions).put("maxExtra",maxExtra)
                .put("droppedJournal",droppedJournal).put("receipts",new JSONArray(receipts));
            if(round!=null)root.put("round",roundJson());
            if(!budgetEditor().putString("state",root.toString()).commit())throw new IllegalStateException("Cannot persist native learning state");
        }catch(JSONException failure){throw new IllegalStateException("Cannot encode native learning state");}
    }
    private void saveBudget() {budgetEditor().apply();}
    private SharedPreferences.Editor budgetEditor() {
        return prefs.edit().putLong("usedMs",budget.usedMs).putLong("observedMs",budget.observedMs)
            .putLong("unknownGaps",budget.unknownGaps).putLong("lastElapsed",budget.lastElapsed)
            .putInt("boot",bootCount).putString("attemptRound",round==null?"":round.id)
            .putString("attemptToken",round==null?"":round.token).putLong("attemptActiveMs",round==null?0:round.attemptActiveMs);
    }
    private void loadBank() {
        if(!bank.isEmpty())return;
        try(InputStream input=context.getAssets().open("site/family/device-gate-questions.json");ByteArrayOutputStream output=new ByteArrayOutputStream()) {
            byte[] bytes=new byte[8192];int n;while((n=input.read(bytes))!=-1){output.write(bytes,0,n);if(output.size()>2_000_000)throw new IllegalArgumentException("Question bank too large");}
            JSONObject root=new JSONObject(output.toString(StandardCharsets.UTF_8.name()));
            if(root.getInt("schemaVersion")!=1)throw new IllegalArgumentException("Unsupported question bank");
            JSONArray questions=root.getJSONArray("questions");if(questions.length()<17||questions.length()>1000)throw new IllegalArgumentException("Invalid question count");
            for(int i=0;i<questions.length();i++) {
                JSONObject raw=questions.getJSONObject(i);Question q=new Question();
                q.id=raw.getString("id");q.lessonId=raw.getString("lessonId");q.subject=raw.getString("subject");
                q.prompt=raw.getString("prompt");q.hint=raw.getString("hint");q.explanation=raw.getString("explanation");q.correctIndex=raw.getInt("correctIndex");
                JSONArray choices=raw.getJSONArray("choices");for(int j=0;j<choices.length();j++)q.choices.add(choices.getString(j));
                if(q.id.isEmpty()||q.prompt.isEmpty()||q.choices.size()<2||q.choices.size()>8||q.correctIndex<0||q.correctIndex>=q.choices.size()||bank.containsKey(q.id))throw new IllegalArgumentException("Invalid question");
                bank.put(q.id,q);bankIds.add(q.id);
            }
        }catch(Exception failure){bank.clear();bankIds.clear();throw new IllegalStateException("คลังคำถามไม่พร้อม ผู้ปกครองสามารถออกจากด่านได้");}
    }
    private List<String> selectQuestions(int count) {
        loadBank();List<String> selected=new ArrayList<>();List<String> candidates=new ArrayList<>(bankIds);
        if(round!=null)candidates.removeAll(round.questions);
        if(candidates.size()<count)throw new IllegalStateException("Not enough distinct native questions");
        for(int i=0;i<count;i++)selected.add(candidates.remove(random.nextInt(candidates.size())));
        return selected;
    }
    synchronized void configure(String profile,int minutes,int base,int extra,boolean on) {
        DeviceLearningCore.validatePolicy(profile,minutes,base,extra);
        if(on) {
            if(!managed()||!serviceAvailable())throw new IllegalStateException("โหมดนี้ต้องตั้งเครื่องเป็น Device Owner ก่อน ไม่ใช่เพียงติดตั้ง APK");
            android.app.ActivityManager manager=context.getSystemService(android.app.ActivityManager.class);
            if(manager!=null&&manager.getLockTaskModeState()!=android.app.ActivityManager.LOCK_TASK_MODE_NONE)
                throw new IllegalStateException("ออกจากการปักหมุดหรือด่านที่ค้างก่อนเปลี่ยนนโยบายทั้งเครื่อง");
            if(!serviceRunning||heartbeatElapsed<0||SystemClock.elapsedRealtime()-heartbeatElapsed>=5_000)
                throw new IllegalStateException("Android ยังไม่เชื่อมตัวตรวจเวลา ตรวจสถานะ DeviceAdminService ก่อนเปิดโหมด");
            if(!new ParentPinStore(context).configured())throw new IllegalStateException("ตั้ง PIN ผู้ปกครอง Android ก่อน");
            loadBank();
            try{applyManagedPolicy();}catch(RuntimeException failure){restoreManagedPolicy();throw failure;}
        }else restoreManagedPolicy();
        enabled=on;profileId=profile;intervalMinutes=minutes;baseQuestions=base;maxExtra=extra;round=null;error="";
        budget.reset(SystemClock.elapsedRealtime());
        try{persist();}catch(RuntimeException failure){enabled=false;round=null;restoreManagedPolicy();throw failure;}
    }
    synchronized void disable() {
        enabled=false;round=null;budget.reset(SystemClock.elapsedRealtime());
        try{persist();}finally{restoreManagedPolicy();}
    }
    private void applyManagedPolicy() {
        if(!prefs.getBoolean("policySaved",false)) {
            SharedPreferences.Editor edit=prefs.edit().putBoolean("policySaved",true)
                .putString("priorPackages",new JSONArray(java.util.Arrays.asList(dpm.getLockTaskPackages(admin()))).toString());
            if(Build.VERSION.SDK_INT>=28)edit.putInt("priorFeatures",dpm.getLockTaskFeatures(admin()));
            if(!edit.commit())throw new IllegalStateException("Cannot save prior device policy");
        }
        dpm.setLockTaskPackages(admin(),new String[]{context.getPackageName()});
        if(Build.VERSION.SDK_INT>=28)dpm.setLockTaskFeatures(admin(),DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS
            |DevicePolicyManager.LOCK_TASK_FEATURE_SYSTEM_INFO|DevicePolicyManager.LOCK_TASK_FEATURE_KEYGUARD);
    }
    private void restoreManagedPolicy() {
        if(!managed()||!prefs.getBoolean("policySaved",false))return;
        try {
            JSONArray list=new JSONArray(prefs.getString("priorPackages","[]"));String[] packages=new String[list.length()];
            for(int i=0;i<list.length();i++)packages[i]=list.getString(i);
            dpm.setLockTaskPackages(admin(),packages);
            if(Build.VERSION.SDK_INT>=28)dpm.setLockTaskFeatures(admin(),prefs.getInt("priorFeatures",DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS));
            prefs.edit().remove("policySaved").remove("priorPackages").remove("priorFeatures").apply();
        }catch(JSONException|RuntimeException failure){error="ปิดตัวจับเวลาแล้ว แต่คืนค่าการจัดการเดิมไม่สำเร็จ";}
    }
    synchronized void serviceStarted() {
        serviceRunning=true;heartbeatElapsed=SystemClock.elapsedRealtime();
        if(serviceHasStarted&&enabled)budget.reconnect(heartbeatElapsed);
        else{budget.lastElapsed=heartbeatElapsed;budget.lastActive=false;}
        serviceHasStarted=true;saveBudget();
    }
    synchronized void serviceStopped() {
        long now=SystemClock.elapsedRealtime();sampleGate(now,false);budget.sample(now,false);serviceRunning=false;saveBudget();
    }
    synchronized void tick() {
        long now=SystemClock.elapsedRealtime();heartbeatElapsed=now;
        if(!enabled||!managed()){sampleGate(now,false);budget.sample(now,false);return;}
        PowerManager power=context.getSystemService(PowerManager.class);KeyguardManager guard=context.getSystemService(KeyguardManager.class);
        android.media.AudioManager audio=context.getSystemService(android.media.AudioManager.class);
        int audioMode=audio==null?android.media.AudioManager.MODE_NORMAL:audio.getMode();
        communicationPaused=audioMode==android.media.AudioManager.MODE_IN_CALL||audioMode==android.media.AudioManager.MODE_IN_COMMUNICATION;
        boolean usable=power!=null&&power.isInteractive()&&guard!=null&&!guard.isKeyguardLocked()&&!communicationPaused;
        boolean count=usable&&!pending()&&!gateVisible;
        sampleGate(now,gateVisible&&gateFocused&&usable&&pending());budget.sample(now,count);saveBudget();
        if(!enabled||!managed())return;
        if(round==null&&budget.due(intervalMinutes)) {
            try {
                loadBank();round=new DeviceLearningCore.Round();round.id=UUID.randomUUID().toString();
                round.profileId=profileId;round.token=UUID.randomUUID().toString();round.maxExtra=maxExtra;
                round.questions.addAll(selectQuestions(baseQuestions));round.attemptStartedElapsed=now;persist();
            }catch(RuntimeException failure){round=null;error=failure.getMessage();return;}
        }
        if(pending()&&usable&&!gateVisible&&(lastLaunch<0||now-lastLaunch>=5_000)) {
            lastLaunch=now;
            try {
                Intent intent=new Intent(context,DeviceGateActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
                context.startActivity(intent);error="";
            }catch(RuntimeException failure){error="เปิดด่านจากเบื้องหลังไม่ได้ กรุณาเปิด ARSHAVIN และแจ้งผู้ปกครอง";}
        }
    }
    synchronized void fault(String message){error=message==null?"เกิดข้อผิดพลาดในด่าน":message;}
    synchronized void clearFault(){error="";}
    synchronized JSONObject status()throws JSONException {
        long age=heartbeatElapsed<0?-1:Math.max(0,SystemClock.elapsedRealtime()-heartbeatElapsed);
        return new JSONObject().put("managed",managed()).put("enabled",enabled).put("profileId",profileId)
            .put("intervalMinutes",intervalMinutes).put("baseQuestions",baseQuestions).put("maxExtra",maxExtra)
            .put("remainingMs",Math.max(0,intervalMinutes*60_000L-budget.usedMs)).put("phase",phase())
            .put("serviceAvailable",serviceAvailable()).put("serviceRunning",serviceRunning&&age>=0&&age<5_000)
            .put("serviceHeartbeatAgeMs",age).put("monitoringGaps",budget.unknownGaps).put("observedMs",budget.observedMs)
            .put("pendingRoundId",round==null?JSONObject.NULL:round.id).put("droppedJournal",droppedJournal)
            .put("communicationPaused",communicationPaused).put("error",error);
    }
    private String phase(){return !enabled||!managed()?"disabled":!error.isEmpty()?"error":round==null?"waiting":round.complete()?"complete":"learning";}
    synchronized JSONObject gateState()throws JSONException {
        JSONObject state=new JSONObject().put("managed",managed()).put("enabled",enabled).put("phase",pending()?phase():"disabled")
            .put("roundId",round==null?JSONObject.NULL:round.id).put("revision",round==null?0:round.revision)
            .put("profileId",round==null?profileId:round.profileId).put("completed",round==null?0:round.completed)
            .put("total",round==null?0:round.questions.size()).put("added",round==null?0:round.added)
            .put("maxExtra",round==null?maxExtra:round.maxExtra).put("intervalMinutes",intervalMinutes).put("question",JSONObject.NULL)
            .put("error",error).put("message",error);
        if(pending()&&!round.complete()) {
            try {
                loadBank();Question q=bank.get(round.currentId());if(q==null)throw new IllegalStateException("Question unavailable");
                JSONObject question=new JSONObject().put("token",round.token).put("id",q.id).put("prompt",q.prompt)
                    .put("choices",new JSONArray(q.choices)).put("subject",q.subject).put("lessonId",q.lessonId)
                    .put("attemptNumber",round.attemptNumber);
                if(round.hints>0)question.put("hint",q.hint);
                if(round.attemptNumber>=3||round.hints>=2)question.put("guidedIndex",q.correctIndex);
                state.put("question",question);
            }catch(RuntimeException failure){error=failure.getMessage();state.put("phase","error").put("error",error).put("message",error);}
        }
        return state;
    }
    synchronized JSONObject answer(String roundId,String token,int choiceIndex)throws JSONException {
        if(!enabled||!managed()||round==null||!gateVisible)throw new IllegalStateException("No active native learning gate");
        round.validateRequest(roundId,token);loadBank();Question q=bank.get(round.currentId());
        if(q==null||choiceIndex<0||choiceIndex>=q.choices.size())throw new IllegalArgumentException("Select a valid answer");
        long elapsed=SystemClock.elapsedRealtime();boolean correct=choiceIndex==q.correctIndex;
        sampleGate(elapsed,false);
        long duration=Math.max(0,Math.min(3_600_000L,round.attemptActiveMs));
        JSONObject receipt=new JSONObject().put("id",UUID.randomUUID().toString()).put("profileId",round.profileId)
            .put("questionId",q.id).put("prompt",q.prompt).put("given",q.choices.get(choiceIndex)).put("correctAnswer",q.choices.get(q.correctIndex))
            .put("isCorrect",correct).put("skill",q.subject+":"+q.lessonId).put("language","th-en")
            .put("assisted",round.assisted||round.attemptNumber>=3).put("hints",round.hints)
            .put("attemptNumber",round.attemptNumber).put("durationMs",duration).put("timingScope","native-observed-active-attempt")
            .put("sessionId","device-"+round.id)
            .put("roundId",round.id).put("createdAt",isoNow());
        DeviceLearningCore.Round before=round.copy();
        int extra=correct?0:DeviceLearningCore.extraForError(round.errors+1,round.added,round.maxExtra);
        int added=round.answer(roundId,token,correct,UUID.randomUUID().toString(),selectQuestions(extra),elapsed);
        receipts.add(receipt);JSONObject evicted=null;if(receipts.size()>2000){evicted=receipts.remove(0);droppedJournal++;}
        try{persist();}catch(RuntimeException failure){round=before;receipts.remove(receipt);if(evicted!=null){receipts.add(0,evicted);droppedJournal--;}throw failure;}
        return new JSONObject().put("state",gateState()).put("outcome",new JSONObject().put("correct",correct)
            .put("explanation",q.explanation).put("added",added).put("done",round.complete()));
    }
    synchronized JSONObject hint(String roundId,String token)throws JSONException {
        if(!enabled||!managed()||round==null||!gateVisible)throw new IllegalStateException("No active native learning gate");
        DeviceLearningCore.Round before=round.copy();round.hint(roundId,token);
        try{persist();}catch(RuntimeException failure){round=before;throw failure;}
        loadBank();Question q=bank.get(round.currentId());
        return new JSONObject().put("state",gateState()).put("hint",q==null?"ขอคำช่วยจากผู้ปกครอง":q.hint);
    }
    synchronized void finish(String roundId) {
        if(!enabled||!managed()||round==null||!gateVisible)throw new IllegalStateException("No active native learning gate");
        DeviceLearningCore.Round completedRound=round;long previousUsed=budget.usedMs;
        round.finish(roundId);budget.reset(SystemClock.elapsedRealtime());round=null;error="";
        try{persist();}catch(RuntimeException failure){
            round=completedRound;round.finished=false;round.revision--;budget.usedMs=previousUsed;throw failure;
        }
    }
    synchronized JSONObject journal(int limit)throws JSONException {
        if(pending())throw new IllegalStateException("Finish or parent-disable the learning gate before syncing history");
        if(limit<1||limit>200)throw new IllegalArgumentException("Journal batch must be 1–200");
        JSONArray batch=new JSONArray();for(int i=0;i<Math.min(limit,receipts.size());i++)batch.put(receipts.get(i));
        return new JSONObject().put("receipts",batch).put("dropped",droppedJournal).put("remaining",receipts.size());
    }
    synchronized void acknowledge(JSONArray ids)throws JSONException {
        if(pending())throw new IllegalStateException("History acknowledgement is unavailable during a learning gate");
        if(ids==null||ids.length()<1||ids.length()>200)throw new IllegalArgumentException("ACK requires 1–200 receipt IDs");
        Set<String> selected=new HashSet<>();
        for(int i=0;i<ids.length();i++){String id=ids.getString(i);if(!id.matches("[A-Za-z0-9_-]{1,128}"))throw new IllegalArgumentException("Invalid receipt ID");selected.add(id);}
        receipts.removeIf(r->selected.contains(r.optString("id")));persist();
    }
    private static String isoNow() {
        SimpleDateFormat format=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",Locale.US);
        format.setTimeZone(TimeZone.getTimeZone("UTC"));return format.format(new Date());
    }
}
