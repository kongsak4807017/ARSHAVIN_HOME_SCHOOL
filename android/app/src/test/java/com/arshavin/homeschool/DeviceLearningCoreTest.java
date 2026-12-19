package com.arshavin.homeschool;

import org.junit.Test;
import java.util.Arrays;
import java.util.Collections;
import static org.junit.Assert.*;

/** State-transition tests; these do not claim Android device enforcement or UI instrumentation. */
public class DeviceLearningCoreTest {
    private DeviceLearningCore.Round round(int base,int cap) {
        DeviceLearningCore.Round r=new DeviceLearningCore.Round();
        r.id="round-1";r.profileId="profile-1";r.token="token-1";r.maxExtra=cap;
        for(int i=0;i<base;i++)r.questions.add("q"+i);
        return r;
    }
    @Test public void acceptsBoundedParentPolicy() {
        DeviceLearningCore.validatePolicy("p-test_1",10,3,12);
        DeviceLearningCore.validatePolicy("p-test",1,1,0);
        DeviceLearningCore.validatePolicy("p-test",180,5,12);
    }
    @Test public void rejectsMissingOrExecutableProfileIdentity() {
        for(String profile:new String[]{"","../p","p<script>","p".repeat(101)})
            assertThrows(IllegalArgumentException.class,()->DeviceLearningCore.validatePolicy(profile,10,3,12));
    }
    @Test public void rejectsUnboundedOrZeroPolicies() {
        assertThrows(IllegalArgumentException.class,()->DeviceLearningCore.validatePolicy("p",0,3,12));
        assertThrows(IllegalArgumentException.class,()->DeviceLearningCore.validatePolicy("p",181,3,12));
        assertThrows(IllegalArgumentException.class,()->DeviceLearningCore.validatePolicy("p",10,0,12));
        assertThrows(IllegalArgumentException.class,()->DeviceLearningCore.validatePolicy("p",10,6,12));
        assertThrows(IllegalArgumentException.class,()->DeviceLearningCore.validatePolicy("p",10,3,-1));
        assertThrows(IllegalArgumentException.class,()->DeviceLearningCore.validatePolicy("p",10,3,13));
    }
    @Test public void countsObservedActiveScreenIntervals() {
        DeviceLearningCore.Budget b=new DeviceLearningCore.Budget();
        b.sample(0,true);b.sample(1000,true);b.sample(2000,true);
        assertEquals(2000,b.usedMs);assertEquals(2000,b.observedMs);
    }
    @Test public void screenOffPausesBudgetAndKeepsEarnedUsage() {
        DeviceLearningCore.Budget b=new DeviceLearningCore.Budget();
        b.sample(0,true);b.sample(1000,false);b.sample(2000,false);b.sample(3000,false);
        assertEquals(1000,b.usedMs);
        b.sample(4000,true);b.sample(5000,true);assertEquals(2000,b.usedMs);
    }
    @Test public void monitoringGapIsRecordedNotInventedAsUse() {
        DeviceLearningCore.Budget b=new DeviceLearningCore.Budget();
        b.sample(0,true);b.sample(1000,true);b.sample(60001,true);
        assertEquals(1000,b.usedMs);assertEquals(1,b.unknownGaps);
        b.sample(61001,true);assertEquals(2000,b.usedMs);
    }
    @Test public void backwardsMonotonicTimeCannotResetEarnedUsage() {
        DeviceLearningCore.Budget b=new DeviceLearningCore.Budget();
        b.sample(10_000,true);b.sample(11_000,true);b.sample(100,true);
        assertEquals(1000,b.usedMs);assertEquals(1,b.unknownGaps);
    }
    @Test public void reconnectDoesNotCountUnobservedScreenTime() {
        DeviceLearningCore.Budget b=new DeviceLearningCore.Budget();
        b.sample(0,true);b.sample(1000,true);b.reconnect(100_000);b.sample(101_000,true);
        assertEquals(1000,b.usedMs);assertEquals(1,b.unknownGaps);
    }
    @Test public void dueRequiresCompleteConfiguredAllowance() {
        DeviceLearningCore.Budget b=new DeviceLearningCore.Budget();b.usedMs=599_999;
        assertFalse(b.due(10));b.usedMs++;assertTrue(b.due(10));
    }
    @Test public void resetStartsNewAllowanceWithoutDeletingObservedHistory() {
        DeviceLearningCore.Budget b=new DeviceLearningCore.Budget();b.usedMs=60_000;b.observedMs=60_000;b.unknownGaps=2;
        b.reset(100_000);assertEquals(0,b.usedMs);assertEquals(60_000,b.observedMs);assertEquals(2,b.unknownGaps);assertFalse(b.lastActive);
    }
    @Test public void hugeAccumulationCannotOverflowIntoNegativeBudget() {
        assertEquals(Long.MAX_VALUE,DeviceLearningCore.saturatingAdd(Long.MAX_VALUE-4,10));
    }
    @Test public void wrongAnswersAddOneTwoFourThenCappedRemainder() {
        int added=0;int[] expected={1,2,4,5,0,0};
        for(int error=1;error<=expected.length;error++){int n=DeviceLearningCore.extraForError(error,added,12);assertEquals(expected[error-1],n);added+=n;}
        assertEquals(12,added);
    }
    @Test public void disabledExtraBudgetStillRequiresRetry() {
        DeviceLearningCore.Round r=round(1,0);
        assertEquals(0,r.answer(r.id,r.token,false,"token-2",Collections.emptyList(),1000));
        assertFalse(r.complete());assertEquals(2,r.attemptNumber);assertEquals(1,r.questions.size());
    }
    @Test public void wrongAnswerDoesNotDiscardCompletedQuestions() {
        DeviceLearningCore.Round r=round(2,12);
        r.answer(r.id,r.token,true,"token-2",Collections.emptyList(),1000);
        r.answer(r.id,r.token,false,"token-3",Collections.singletonList("extra"),2000);
        assertEquals(1,r.completed);assertEquals("q1",r.currentId());assertEquals(3,r.questions.size());
    }
    @Test public void staleTokenCannotAnswerTwice() {
        DeviceLearningCore.Round r=round(2,12);String old=r.token;
        r.answer(r.id,old,true,"token-2",Collections.emptyList(),1000);
        assertThrows(IllegalArgumentException.class,()->r.answer(r.id,old,true,"token-3",Collections.emptyList(),1001));
        assertEquals(1,r.completed);
    }
    @Test public void wrongAnswerAlsoRotatesReplayToken() {
        DeviceLearningCore.Round r=round(1,12);String old=r.token;
        r.answer(r.id,old,false,"token-2",Collections.singletonList("extra"),1000);
        assertThrows(IllegalArgumentException.class,()->r.hint(r.id,old));
        assertEquals("token-2",r.token);
    }
    @Test public void wrongRoundIdCannotMutateRound() {
        DeviceLearningCore.Round r=round(1,12);
        assertThrows(IllegalArgumentException.class,()->r.answer("different",r.token,true,"next",Collections.emptyList(),100));
        assertEquals(0,r.completed);assertEquals(1,r.revision);
    }
    @Test public void callerCannotOmitNativeAddedQuestions() {
        DeviceLearningCore.Round r=round(1,12);
        assertThrows(IllegalArgumentException.class,()->r.answer(r.id,r.token,false,"next",Collections.emptyList(),100));
        assertEquals(0,r.errors);assertEquals(1,r.questions.size());
    }
    @Test public void completionRequiresAllAddedQuestionsCorrect() {
        DeviceLearningCore.Round r=round(1,12);
        r.answer(r.id,r.token,false,"t2",Collections.singletonList("extra"),100);
        r.answer(r.id,r.token,true,"t3",Collections.emptyList(),200);
        assertFalse(r.complete());
        assertThrows(IllegalArgumentException.class,()->r.finish(r.id));
        r.answer(r.id,r.token,true,"t4",Collections.emptyList(),300);
        assertTrue(r.complete());r.finish(r.id);assertTrue(r.finished);
    }
    @Test public void finishedRoundCannotBeReleasedAgain() {
        DeviceLearningCore.Round r=round(1,0);
        r.answer(r.id,r.token,true,"t2",Collections.emptyList(),100);r.finish(r.id);
        assertThrows(IllegalArgumentException.class,()->r.finish(r.id));
        assertThrows(IllegalArgumentException.class,()->r.answer(r.id,r.token,true,"t3",Collections.emptyList(),200));
    }
    @Test public void hintRetainsQuestionTokenAndRecordsAssistance() {
        DeviceLearningCore.Round r=round(1,0);String token=r.token;
        r.hint(r.id,token);assertEquals(token,r.token);assertEquals(1,r.hints);assertTrue(r.assisted);assertEquals(2,r.revision);
    }
    @Test public void answeredQuestionResetsAttemptTimingAndAssistanceForNext() {
        DeviceLearningCore.Round r=round(2,0);r.hints=2;r.assisted=true;r.attemptActiveMs=12000;
        r.answer(r.id,r.token,true,"t2",Collections.emptyList(),15000);
        assertEquals(0,r.attemptActiveMs);assertEquals(0,r.hints);assertFalse(r.assisted);assertEquals(1,r.attemptNumber);
    }
    @Test public void rollbackCopyKeepsIndependentQueueAndProgress() {
        DeviceLearningCore.Round r=round(1,12);r.attemptActiveMs=321;
        DeviceLearningCore.Round before=r.copy();
        r.answer(r.id,r.token,false,"t2",Collections.singletonList("extra"),1000);
        assertEquals(1,before.questions.size());assertEquals(0,before.added);assertEquals("token-1",before.token);
        assertEquals(321,before.attemptActiveMs);assertEquals(2,r.questions.size());
    }
}
