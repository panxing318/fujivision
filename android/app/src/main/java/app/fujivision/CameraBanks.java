package app.fujivision;

import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.LinkedHashMap;
import java.util.Map;

// X-T50 bank encodings are used only when the detected profile explicitly allows writes.
// Other detected Fujifilm models remain read-only until their property map is verified.
final class CameraBanks {
    private static final int SLOT = 0xD18C, DR = 0xD190, PRIORITY = 0xD191, FILM = 0xD192;
    private static final int WC = 0xD193, MG = 0xD194, GRAIN = 0xD195, WB = 0xD199;
    private static final int RED = 0xD19A, BLUE = 0xD19B, KELVIN = 0xD19C;
    private static final int HL = 0xD19D, SH = 0xD19E, COLOR = 0xD19F;
    private static final int[] NR = {0x8000, 0x7000, 0x4000, 0x3000, 0x2000, 0x1000, 0, 0x6000, 0x5000};
    // X RAW Studio addresses the current shooting values separately from the custom banks.
    // Entries correspond to the consecutive recipe properties starting at DR (0xD190).
    private static final int[] LIVE_PROPERTIES = {
        0xD007, 0xD02E, 0xD001, 0xD104, 0xD031, 0xD023, 0xD029, 0xD030, 0xD189,
        0x5005, 0xD00B, 0xD00C, 0xD017, 0xD320, 0xD321, 0xD008, 0x5015, 0xD01C, 0xD032
    };

    private final PtpCamera camera;
    private final SharedPreferences backups;
    private final String identity;
    private final boolean live;

    CameraBanks(PtpCamera camera, SharedPreferences backups) throws Exception {
        this.camera = camera;
        this.backups = backups;
        this.live = false;
        if (camera.serial.isEmpty()) identity = "";
        else {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(camera.serial.getBytes(StandardCharsets.UTF_8));
            StringBuilder hash = new StringBuilder();
            for (byte value : digest) hash.append(String.format(java.util.Locale.ROOT, "%02x", value & 255));
            identity = hash.toString();
        }
    }

    private CameraBanks(CameraBanks bank) {
        camera = bank.camera;
        backups = bank.backups;
        identity = bank.identity;
        live = true;
    }

    JSONObject status() throws Exception {
        JSONArray slots = new JSONArray();
        if (camera.profile.canWrite && !identity.isEmpty()) {
            for (int slot = 1; slot <= camera.profile.slots; slot++) if (backups.contains(key(slot))) slots.put(slot);
        }
        return camera.profile.json()
            .put("version", camera.version)
            .put("backups", slots)
            .put("liveBackup", camera.profile.canWrite && !identity.isEmpty() && backups.contains(liveKey()));
    }

    private void requireBankAccess() throws IOException {
        if (!camera.profile.canWrite) throw new IOException(camera.profile.message);
    }

    JSONObject inspect(int slot, JSONObject recipe) throws Exception {
        requireBankAccess();
        plan(recipe);
        return withSlot(slot, () -> new JSONObject().put("name", camera.getName()).put("film", camera.getValue(FILM)));
    }

    JSONObject write(int slot, JSONObject recipe, boolean applyLive) throws Exception {
        requireBankAccess();
        requireIdentity();
        LinkedHashMap<Integer, Integer> changes = plan(recipe);
        withSlot(slot, () -> {
            apply(key(slot), changes);
            return null;
        });
        JSONObject result = new JSONObject().put("count", changes.size());
        if (applyLive) {
            try {
                new CameraBanks(this).apply(liveKey(), changes);
                result.put("liveCount", changes.size());
            } catch (Exception error) {
                result.put("liveError", error.getMessage() == null ? "当前拍摄应用中断。" : error.getMessage());
            }
        }
        return result.put("camera", camera.usable() ? status() : JSONObject.NULL);
    }

    private void apply(String key, LinkedHashMap<Integer, Integer> changes) throws Exception {
        String previous = backups.getString(key, null);
        String target = live ? "当前拍摄" : "该槽位";
        if (previous != null && new JSONObject(previous).getBoolean("pending")) {
            throw new IOException(target + "留有未完成的写入。请先恢复备份。");
        }
        JSONObject original = snapshot(changes).put("pending", true).put("time", System.currentTimeMillis());
        boolean changed = false;
        for (Map.Entry<Integer, Integer> change : changes.entrySet()) {
            if (!matches(change.getKey(), change.getValue(), value(original, change.getKey()))) {
                changed = true;
                break;
            }
        }
        if (!changed) return;
        persist(key, original.toString());
        try {
            int requestedWb = changes.get(WB);
            if (requestedWb != value(original, WB)) {
                setChecked(WB, requestedWb);
                original.put("otherWb", requestedWb)
                    .put("otherRed", read(RED)).put("otherBlue", read(BLUE));
                persist(key, original.toString());
            }
            for (Map.Entry<Integer, Integer> change : changes.entrySet()) {
                int property = change.getKey();
                try {
                    setChecked(property, change.getValue());
                } catch (IOException error) {
                    if (property == DR && changes.get(DR) > 100 && error instanceof PtpCamera.Status) {
                        int floor = changes.get(DR) == 200 ? 250 : 500;
                        throw new IOException("相机拒绝 DR" + changes.get(DR) + "。请确认" + target + "的 ISO 至少为 " + floor + "。", error);
                    }
                    throw new IOException(propertyName(property) + "未能写入并核验。" + error.getMessage(), error);
                }
            }
            for (Map.Entry<Integer, Integer> change : changes.entrySet()) verify(change.getKey(), change.getValue());
            original.put("pending", false);
            persist(key, original.toString());
        } catch (Exception failure) {
            try {
                restoreSnapshot(original);
                persist(key, previous);
            } catch (Exception rollback) {
                throw new IOException(failure.getMessage() + " 原值已备份，重连后可恢复" + target + "。", failure);
            }
            throw new IOException(failure.getMessage() + " 已恢复并核验写入前的设置。", failure);
        }
    }

    JSONObject restore(int slot) throws Exception {
        requireBankAccess();
        requireIdentity();
        return withSlot(slot, () -> {
            restoreSaved(key(slot));
            return new JSONObject().put("camera", status());
        });
    }

    JSONObject restoreLive() throws Exception {
        requireBankAccess();
        requireIdentity();
        new CameraBanks(this).restoreSaved(liveKey());
        return new JSONObject().put("camera", status());
    }

    private void restoreSaved(String key) throws Exception {
        String saved = backups.getString(key, null);
        if (saved == null) throw new IOException("找不到本次原值备份。");
        JSONObject snapshot = new JSONObject(saved).put("pending", true);
        persist(key, snapshot.toString());
        restoreSnapshot(snapshot);
        persist(key, null);
    }

    private JSONObject snapshot(Map<Integer, Integer> changes) throws Exception {
        JSONObject raw = new JSONObject();
        // Color and monochrome tone may be reactivated by either the old or proposed simulation.
        for (int property = DR; property <= 0xD1A2; property++) {
            if (property == KELVIN && !changes.containsKey(KELVIN)) continue;
            raw.put(rawKey(property), read(property));
        }
        if (changes.containsKey(KELVIN) && !validKelvin(raw.getInt(rawKey(KELVIN)))) {
            throw new IOException((live ? "当前拍摄" : "槽位") + "没有可恢复的色温原值。请先在机身设置一个色温，或生成自动白平衡配方。");
        }
        return new JSONObject().put("version", 1).put("raw", raw);
    }

    private void restoreSnapshot(JSONObject snapshot) throws Exception {
        if (snapshot.getInt("version") != 1) throw new IOException("无法识别该备份的版本。");
        int film = value(snapshot, FILM);
        int wb = value(snapshot, WB);
        if (snapshot.has("otherWb") && snapshot.has("otherRed") && snapshot.has("otherBlue")) {
            setChecked(WB, snapshot.getInt("otherWb"));
            if (snapshot.getInt("otherWb") == 0x8007 && wb != 0x8007 && snapshot.getJSONObject("raw").has(rawKey(KELVIN))) {
                setChecked(KELVIN, value(snapshot, KELVIN));
            }
            setChecked(RED, snapshot.getInt("otherRed"));
            setChecked(BLUE, snapshot.getInt("otherBlue"));
        }
        setChecked(WB, wb);
        if (wb == 0x8007 && snapshot.getJSONObject("raw").has(rawKey(KELVIN))) setChecked(KELVIN, value(snapshot, KELVIN));
        setChecked(RED, value(snapshot, RED));
        setChecked(BLUE, value(snapshot, BLUE));
        restoreFilmFields(snapshot, film);
        int savedPriority = value(snapshot, PRIORITY);
        boolean changeDrOrTones = differs(snapshot, DR) || differs(snapshot, HL) || differs(snapshot, SH);
        if (changeDrOrTones) {
            setChecked(PRIORITY, 0);
            setChecked(DR, value(snapshot, DR));
            setChecked(HL, value(snapshot, HL));
            setChecked(SH, value(snapshot, SH));
        }
        int grain = value(snapshot, GRAIN);
        if (read(GRAIN) != grain) {
            if (grain == 6 || grain == 7) {
                setChecked(GRAIN, grain == 6 ? 2 : 4);
                setChecked(GRAIN, 1);
            } else setChecked(GRAIN, grain);
            if (grain != 1 && read(GRAIN) != grain) throw new IOException("颗粒尺寸读回与备份不同。");
        }
        for (int property : new int[]{0xD196, 0xD197, 0xD198, 0xD1A0, 0xD1A1, 0xD1A2}) {
            setChecked(property, value(snapshot, property));
        }
        setChecked(PRIORITY, savedPriority);
        for (int property = DR; property <= 0xD1A2; property++) {
            if ((property == KELVIN && !snapshot.getJSONObject("raw").has(rawKey(KELVIN)))
                || (property == COLOR && monochrome(film))
                || ((property == WC || property == MG) && !toning(film))) continue;
            int raw = value(snapshot, property);
            if (property == GRAIN && (raw == 6 || raw == 7)) {
                if (read(GRAIN) != raw) throw new IOException("颗粒尺寸读回与备份不同。");
            } else verify(property, raw);
        }
    }

    private void restoreFilmFields(JSONObject snapshot, int film) throws Exception {
        int active = read(FILM);
        if (toning(active) && !toning(film)) {
            setChecked(WC, value(snapshot, WC));
            setChecked(MG, value(snapshot, MG));
        } else if (monochrome(film) && !monochrome(active)) {
            setChecked(COLOR, value(snapshot, COLOR));
        }
        setChecked(FILM, film);
        if (toning(film)) {
            setChecked(WC, value(snapshot, WC));
            setChecked(MG, value(snapshot, MG));
        }
        if (!monochrome(film)) setChecked(COLOR, value(snapshot, COLOR));
    }

    private boolean differs(JSONObject snapshot, int property) throws Exception {
        return read(property) != value(snapshot, property);
    }

    private int wireProperty(int property) { return live ? LIVE_PROPERTIES[property - DR] : property; }
    private int read(int property) throws IOException { return camera.getValue(wireProperty(property)); }

    private void setChecked(int property, int requested) throws IOException {
        if (!matches(property, requested, read(property))) camera.setValue(wireProperty(property), requested);
        verify(property, requested);
    }

    private void verify(int property, int expected) throws IOException {
        if (!matches(property, expected, read(property))) {
            throw new IOException(propertyName(property) + "读回值与目标不同。");
        }
    }

    private static boolean matches(int property, int expected, int observed) {
        return (expected & 0xFFFF) == observed || (property == GRAIN && expected == 1 && (observed == 6 || observed == 7));
    }

    private <T> T withSlot(int slot, Operation<T> work) throws Exception {
        if (slot < 1 || slot > camera.profile.slots) throw new IOException("当前机型档案不支持该自定义槽位。");
        int previous = camera.getValue(SLOT);
        Exception failure = null;
        try {
            setChecked(SLOT, slot);
            return work.run();
        } catch (Exception e) {
            failure = e;
            throw e;
        } finally {
            if (previous != slot && previous >= 1 && previous <= 7 && camera.usable()) {
                try { setChecked(SLOT, previous); }
                catch (IOException e) { if (failure == null) throw e; else failure.addSuppressed(e); }
            }
        }
    }

    private LinkedHashMap<Integer, Integer> plan(JSONObject r) throws Exception {
        String recipeProfile = r.optString("profileId", "x-t50");
        if (!camera.profile.id.equals(recipeProfile)) {
            throw new IOException("配方档案 " + recipeProfile + " 与当前相机档案 " + camera.profile.id + " 不匹配，已阻止写入。");
        }
        LinkedHashMap<Integer, Integer> plan = new LinkedHashMap<>();
        plan.put(PRIORITY, 0);
        plan.put(DR, oneOf(r, "dr", 100, 200, 400));
        int film = grid(r, "film", 1, 20, 1, 1);
        plan.put(FILM, film);
        if (toning(film)) {
            plan.put(WC, grid(r, "wc", -18, 18, 1, 10));
            plan.put(MG, grid(r, "mg", -18, 18, 1, 10));
        }
        plan.put(GRAIN, oneOf(r, "grain", 1, 2, 3, 4, 5));
        plan.put(0xD196, oneOf(r, "chrome", 1, 2, 3));
        plan.put(0xD197, oneOf(r, "fxBlue", 1, 2, 3));
        plan.put(0xD198, oneOf(r, "skin", 1, 2, 3));
        int wb = oneOf(r, "wb", 2, 4, 6, 0x8006, 0x8007, 0x8020, 0x8021);
        plan.put(WB, wb);
        if (wb == 0x8007) plan.put(KELVIN, grid(r, "kelvin", 2500, 10000, 10, 1));
        plan.put(RED, grid(r, "red", -9, 9, 1, 1));
        plan.put(BLUE, grid(r, "blue", -9, 9, 1, 1));
        plan.put(HL, grid(r, "highlight", -2, 4, .5, 10));
        plan.put(SH, grid(r, "shadow", -2, 4, .5, 10));
        if (!monochrome(film)) plan.put(COLOR, grid(r, "color", -4, 4, 1, 10));
        plan.put(0xD1A0, grid(r, "sharpness", -4, 4, 1, 10));
        plan.put(0xD1A1, NR[grid(r, "nr", -4, 4, 1, 1) + 4]);
        plan.put(0xD1A2, grid(r, "clarity", -5, 5, 1, 10));
        return plan;
    }

    private static int grid(JSONObject r, String key, double min, double max, double step, int scale) throws Exception {
        Object raw = r.get(key);
        if (!(raw instanceof Number)) throw new IOException("无效参数 " + key);
        double value = ((Number) raw).doubleValue();
        if (!(value >= min && value <= max) || value % step != 0) throw new IOException("参数超出 X-T50 范围 " + key);
        return (int) Math.round(value * scale);
    }

    private static int oneOf(JSONObject r, String key, int... allowed) throws Exception {
        int value = grid(r, key, 0, 0xFFFF, 1, 1);
        for (int item : allowed) if (item == value) return value;
        throw new IOException("不支持的 X-T50 选项 " + key);
    }

    private String key(int slot) { return identity + "." + slot; }
    private String liveKey() { return identity + ".live"; }
    private void persist(String key, String snapshot) throws IOException {
        SharedPreferences.Editor edit = backups.edit();
        if (snapshot == null) edit.remove(key); else edit.putString(key, snapshot);
        if (!edit.commit()) throw new IOException("备份无法保存到手机。");
    }
    private void requireIdentity() throws IOException {
        if (identity.isEmpty()) throw new IOException("相机未提供可绑定备份的机身序列号，无法开始写入。");
    }
    private static boolean validKelvin(int value) { return value >= 2500 && value <= 10000 && value % 10 == 0; }
    private static boolean toning(int film) { return (film >= 6 && film <= 9) || (film >= 12 && film <= 15); }
    private static boolean monochrome(int film) { return film == 10 || toning(film); }
    private static String rawKey(int property) { return Integer.toHexString(property); }
    private static int value(JSONObject backup, int property) throws Exception {
        return backup.getJSONObject("raw").getInt(rawKey(property));
    }

    private static String propertyName(int property) {
        switch (property) {
            case DR: return "动态范围";
            case PRIORITY: return "D 范围优先";
            case FILM: return "胶片模拟";
            case WC: case MG: return "黑白色调";
            case GRAIN: return "颗粒效果";
            case WB: return "白平衡";
            case RED: case BLUE: return "白平衡偏移";
            case KELVIN: return "色温";
            case COLOR: return "色彩";
            case HL: return "高光";
            case SH: return "阴影";
            case 0xD196: return "色彩效果";
            case 0xD197: return "蓝色彩效果";
            case 0xD198: return "柔肤效果";
            case 0xD1A0: return "锐度";
            case 0xD1A1: return "高 ISO 降噪";
            case 0xD1A2: return "清晰度";
            default: return "相机参数";
        }
    }

    private interface Operation<T> { T run() throws Exception; }
}
