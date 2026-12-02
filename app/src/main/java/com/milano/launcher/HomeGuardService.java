package com.milano.launcher;

import android.accessibilityservice.AccessibilityService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.accessibility.AccessibilityEvent;

import java.util.HashSet;
import java.util.Set;

/**
 * Ghi đè Home (giống "Override Home" của Projectivy Launcher):
 * khi màn hình chính của Google TV hiện lên — bấm nút Home hoặc vừa bật máy —
 * tự mở Milano Launcher thay thế. Chỉ nghe sự kiện đổi cửa sổ của các launcher hệ thống.
 */
public class HomeGuardService extends AccessibilityService {

    static final String PREFS = "milano";
    static final String KEY_BYPASS_UNTIL = "guard_bypass_until";
    private static final String LAUNCHERX = "com.google.android.apps.tv.launcherx";

    private final Set<String> homeClasses = new HashSet<>();
    private long lastLaunch = 0;

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        loadHomeActivities();
        // Vừa bật máy / vừa bật dịch vụ: đưa Milano lên luôn
        launchMilano();
    }

    /** Danh sách activity "màn hình chính" của hệ thống (trừ Milano) */
    private void loadHomeActivities() {
        homeClasses.clear();
        try {
            Intent q = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            for (ResolveInfo ri : getPackageManager().queryIntentActivities(q, PackageManager.MATCH_ALL)) {
                if (!getPackageName().equals(ri.activityInfo.packageName)) homeClasses.add(ri.activityInfo.name);
            }
        } catch (Exception ignored) {
        }
    }

    private boolean isSystemHome(String pkg, String cls) {
        if (cls == null) return false;
        if (homeClasses.contains(cls)) return true;
        // Google TV: setupwraith nhận nút Home rồi chuyển sang màn hình chính trong launcherx
        if (LAUNCHERX.equals(pkg)) {
            String c = cls.toLowerCase();
            return c.contains("home") || c.endsWith("mainactivity") || c.contains("launcheractivity");
        }
        return false;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        String pkg = e.getPackageName() == null ? null : e.getPackageName().toString();
        String cls = e.getClassName() == null ? null : e.getClassName().toString();
        if (pkg == null || pkg.equals(getPackageName())) return;
        if (!isSystemHome(pkg, cls)) return;

        // Người dùng chủ động mở Google TV từ Milano: tạm nhường trong vài phút
        SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (System.currentTimeMillis() < sp.getLong(KEY_BYPASS_UNTIL, 0)) return;

        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && !pm.isInteractive()) return;
        launchMilano();
    }

    private void launchMilano() {
        long now = System.currentTimeMillis();
        if (now - lastLaunch < 1200) return;
        lastLaunch = now;
        try {
            Intent it = new Intent(this, MainActivity.class)
                    .setAction(Intent.ACTION_MAIN)
                    .addCategory(Intent.CATEGORY_HOME)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            startActivity(it);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onInterrupt() {
    }

    /** Dịch vụ đã được bật trong cài đặt Trợ năng chưa? */
    static boolean isEnabled(Context ctx) {
        try {
            String on = Settings.Secure.getString(ctx.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            if (TextUtils.isEmpty(on)) return false;
            String me = new ComponentName(ctx, HomeGuardService.class).flattenToString();
            String meShort = new ComponentName(ctx, HomeGuardService.class).flattenToShortString();
            for (String s : on.split(":")) if (s.equalsIgnoreCase(me) || s.equalsIgnoreCase(meShort)) return true;
        } catch (Exception ignored) {
        }
        return false;
    }
}
