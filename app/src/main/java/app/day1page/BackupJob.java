package app.day1page;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Android runs this every few hours, only when there is internet. The first run of the day that gets through sends the backup. */
public final class BackupJob extends JobService {
    private static final int ID = 7;

    static void plan(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (!Mail.on(c)) { js.cancel(ID); return; }
        int net = Mail.wifiOnly(c) ? JobInfo.NETWORK_TYPE_UNMETERED : JobInfo.NETWORK_TYPE_ANY;
        JobInfo now = js.getPendingJob(ID);
        if (now != null && now.getNetworkType() == net) return; // already waiting; asking again would push it back
        js.schedule(new JobInfo.Builder(ID, new ComponentName(c, BackupJob.class)).setPeriodic(3 * 3_600_000L).setRequiredNetworkType(net).setPersisted(true).build());
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            Mail.send(this, false);
            jobFinished(p, false); // the next run, a few hours on, tries again if needed
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return true;
    }
}
