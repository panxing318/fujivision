package app.fujivision;

import org.json.JSONObject;

/**
 * A camera capability profile, not a compatibility claim.
 *
 * Detection is available to Fujifilm PTP devices. Recipe-bank writes remain
 * restricted to profiles whose property map and recovery path were verified.
 */
final class CameraProfile {
    static final String VERIFIED = "verified";
    static final String DRAFT = "draft";

    final String id;
    final String model;
    final String support;
    final boolean canWrite;
    final int slots;
    final String message;

    private CameraProfile(String id, String model, String support, boolean canWrite, int slots, String message) {
        this.id = id;
        this.model = model;
        this.support = support;
        this.canWrite = canWrite;
        this.slots = slots;
        this.message = message;
    }

    static CameraProfile detect(String reportedModel) {
        String model = reportedModel == null ? "" : reportedModel.trim();
        if ("X-T50".equalsIgnoreCase(model)) {
            return new CameraProfile("x-t50", "X-T50", VERIFIED, true, 7,
                "X-T50 已验证档案：C1–C7 与当前拍摄写入、备份、回读和恢复路径。");
        }
        String detected = model.isEmpty() ? "未知富士机型" : model;
        return new CameraProfile("fuji-draft", detected, DRAFT, false, 0,
            detected + " 已识别。当前仅提供 X-T50 基线草稿，未开放 USB 写入；该机型仍需协议和真机验证。");
    }

    JSONObject json() {
        return new JSONObject()
            .put("profileId", id)
            .put("model", model)
            .put("support", support)
            .put("canWrite", canWrite)
            .put("slots", slots)
            .put("message", message);
    }
}
