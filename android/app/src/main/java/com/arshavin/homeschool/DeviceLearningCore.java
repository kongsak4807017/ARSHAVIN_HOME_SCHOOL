package com.arshavin.homeschool;

import java.util.ArrayList;
import java.util.List;

/** Pure policy/state transitions. Android UI, wall clock and web progress cannot grant release. */
public final class DeviceLearningCore {
    public static final long MAX_OBSERVED_GAP_MS = 5_000L;
    private DeviceLearningCore() {}
    public static void validatePolicy(String profileId,int intervalMinutes,int baseQuestions,int maxExtra) {
        if(profileId==null||!profileId.matches("[A-Za-z0-9_-]{1,100}"))
            throw new IllegalArgumentException("Select a valid learner profile first");
        if(intervalMinutes<1||intervalMinutes>180)throw new IllegalArgumentException("Interval must be 1–180 minutes");
        if(baseQuestions<1||baseQuestions>5)throw new IllegalArgumentException("Base questions must be 1–5");
        if(maxExtra<0||maxExtra>12)throw new IllegalArgumentException("Extra questions must be 0–12");
    }
    public static final class Budget {
        public long usedMs;
        public long lastElapsed=-1;
        public boolean lastActive;
        public long unknownGaps;
        public long observedMs;
        public void reconnect(long elapsed) {
            if(lastElapsed>=0)unknownGaps++;
            lastElapsed=elapsed;lastActive=false;
        }
        /** Count only observed intervals. A restart or long monitoring gap is never assumed active. */
        public void sample(long elapsed,boolean active) {
            if(lastElapsed>=0) {
                long delta=elapsed-lastElapsed;
                if(delta>=0&&delta<=MAX_OBSERVED_GAP_MS) {
                    if(lastActive){usedMs=saturatingAdd(usedMs,delta);observedMs=saturatingAdd(observedMs,delta);}
                } else unknownGaps++;
            }
            lastElapsed=elapsed;lastActive=active;
        }
        public boolean due(int minutes){return usedMs>=minutes*60_000L;}
        public void reset(long elapsed){usedMs=0;lastElapsed=elapsed;lastActive=false;}
    }
    public static long saturatingAdd(long a,long b){return b>0&&a>Long.MAX_VALUE-b?Long.MAX_VALUE:a+b;}
    public static int extraForError(int errors,int added,int cap) {
        if(cap<0||cap>12||added<0||added>cap)throw new IllegalArgumentException("Invalid extra budget");
        int step=1<<Math.min(4,Math.max(0,errors-1));
        return Math.min(cap-added,step);
    }
    public static final class Round {
        public String id;
        public String profileId;
        public String token;
        public final List<String> questions=new ArrayList<>();
        public int completed,added,maxExtra,errors,revision=1,attemptNumber=1,hints;
        public long attemptStartedElapsed,attemptActiveMs;
        public boolean assisted;
        public boolean finished;
        public Round copy(){
            Round r=new Round();r.id=id;r.profileId=profileId;r.token=token;r.questions.addAll(questions);
            r.completed=completed;r.added=added;r.maxExtra=maxExtra;r.errors=errors;r.revision=revision;
            r.attemptNumber=attemptNumber;r.hints=hints;r.attemptStartedElapsed=attemptStartedElapsed;
            r.attemptActiveMs=attemptActiveMs;r.assisted=assisted;r.finished=finished;return r;
        }
        public String currentId(){return complete()?null:questions.get(completed);}
        public boolean complete(){return completed>=questions.size()&&!questions.isEmpty();}
        public void validateRequest(String roundId,String questionToken) {
            if(finished||complete()||id==null||!id.equals(roundId)||token==null||!token.equals(questionToken))
                throw new IllegalArgumentException("This answer is stale; refresh the current question");
        }
        public int answer(String roundId,String questionToken,boolean correct,String nextToken,List<String> extraIds,long elapsed) {
            validateRequest(roundId,questionToken);
            if(nextToken==null||nextToken.equals(token))throw new IllegalArgumentException("A fresh question token is required");
            int increment=correct?0:extraForError(errors+1,added,maxExtra);
            if(!correct&&(extraIds==null||extraIds.size()!=increment))throw new IllegalArgumentException("Invalid native extra question set");
            if(correct){completed++;attemptNumber=1;hints=0;assisted=false;}
            else {errors++;added+=increment;questions.addAll(extraIds);attemptNumber++;}
            token=nextToken;revision++;attemptStartedElapsed=elapsed;attemptActiveMs=0;
            return increment;
        }
        public void hint(String roundId,String questionToken) {
            validateRequest(roundId,questionToken);hints++;assisted=true;revision++;
        }
        public void finish(String roundId) {
            if(finished||id==null||!id.equals(roundId)||!complete())throw new IllegalArgumentException("Complete every required question first");
            finished=true;revision++;
        }
    }
}
