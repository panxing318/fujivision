package app.fujivision;

import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Locale;

final class PtpCamera implements AutoCloseable {
    static final int FUJIFILM = 0x04CB;
    private static final int X_T50_PRODUCT = 0x0306;
    private static final int TIMEOUT_MS = 2600;
    private static final int GET_INFO = 0x1001, OPEN = 0x1002, CLOSE = 0x1003;
    private static final int GET = 0x1015, SET = 0x1016;
    private static final int COMMAND = 1, DATA = 2, RESPONSE = 3;
    private static final int SESSION_NOT_OPEN = 0x2003, SESSION_ALREADY_OPEN = 0x201E;
    private static final int STILL_IMAGE_RESET = 0x66;
    private static final int MAX_CONTAINER = 65536;

    private final UsbDeviceConnection connection;
    private final UsbInterface intf;
    private final UsbEndpoint in, out;
    private final byte[] receive = new byte[16384];
    private int offset, available, transaction;
    private boolean healthy = true, session, closed;
    final UsbDevice device;
    String version, serial;

    private PtpCamera(UsbDevice device, UsbDeviceConnection connection, UsbInterface intf, UsbEndpoint in, UsbEndpoint out) {
        this.device = device;
        this.connection = connection;
        this.intf = intf;
        this.in = in;
        this.out = out;
    }

    static PtpCamera open(UsbManager manager, UsbDevice device) throws IOException {
        for (int i = 0; i < device.getInterfaceCount(); i++) {
            UsbInterface intf = device.getInterface(i);
            if (intf.getInterfaceClass() != UsbConstants.USB_CLASS_STILL_IMAGE
                && intf.getInterfaceClass() != UsbConstants.USB_CLASS_VENDOR_SPEC) continue;
            UsbEndpoint in = null, out = null;
            for (int index = 0; index < intf.getEndpointCount(); index++) {
                UsbEndpoint endpoint = intf.getEndpoint(index);
                if (endpoint.getType() != UsbConstants.USB_ENDPOINT_XFER_BULK) continue;
                if (endpoint.getDirection() == UsbConstants.USB_DIR_IN) in = endpoint;
                else out = endpoint;
            }
            if (in == null || out == null) continue;
            UsbDeviceConnection connection = manager.openDevice(device);
            if (connection == null) throw new IOException("Android 未能打开相机。请检查 USB 授权。");
            if (!connection.claimInterface(intf, true)) {
                connection.close();
                continue;
            }
            PtpCamera camera = new PtpCamera(device, connection, intf, in, out);
            try {
                camera.openSession();
                camera.identify();
                return camera;
            } catch (IOException | RuntimeException error) {
                camera.close();
                throw error;
            }
        }
        throw new IOException("未能占用相机的 PTP 接口。请检查相机 USB 模式和数据线。");
    }

    private void openSession() throws IOException {
        try {
            startSession();
            return;
        } catch (Status error) {
            if (error.code != SESSION_ALREADY_OPEN || device.getVendorId() != FUJIFILM
                || device.getProductId() != X_T50_PRODUCT) throw error;
        }

        try {
            // Keep the interface claimed while clearing the old session so another app cannot claim it between attempts.
            if (closeExistingSession()) {
                pauseBeforeOpen();
                try {
                    startSession();
                    return;
                } catch (Status error) {
                    if (error.code != SESSION_ALREADY_OPEN) throw error;
                }
            }
            resetStillImageTransport();
            pauseBeforeOpen();
            startSession();
        } catch (IOException error) {
            throw new IOException("X-T50 的上一条 USB 会话仍无法清理（PTP 0x201E）。请拔线、关闭相机并等屏幕熄灭，退出手机上的相片导入界面，再开机接线重试。", error);
        }
    }

    private void startSession() throws IOException {
        transaction = 0;
        transact(OPEN, null, 1);
        session = true;
    }

    private boolean closeExistingSession() {
        try {
            transact(CLOSE, null);
            return true;
        } catch (Status error) {
            return error.code == SESSION_NOT_OPEN;
        } catch (IOException error) {
            return false;
        }
    }

    private void resetStillImageTransport() throws IOException {
        if (intf.getInterfaceClass() != UsbConstants.USB_CLASS_STILL_IMAGE
            || connection.controlTransfer(0x21, STILL_IMAGE_RESET, 0, intf.getId(), null, 0, TIMEOUT_MS) != 0) {
            throw new IOException("相机未接受 USB 传输重置。");
        }
        offset = 0;
        available = 0;
        healthy = true;
    }

    private static void pauseBeforeOpen() throws IOException {
        try {
            Thread.sleep(120);
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            throw new IOException("USB 重连已中断。", error);
        }
    }

    private void identify() throws IOException {
        try {
            ByteBuffer info = bytes(transact(GET_INFO, null));
            info.position(8);
            readString(info);
            info.getShort();
            for (int index = 0; index < 5; index++) {
                int count = info.getInt();
                if (count < 0 || count > info.remaining() / 2) throw new IllegalArgumentException();
                info.position(info.position() + count * 2);
            }
            readString(info);
            String model = readString(info);
            if (!"X-T50".equalsIgnoreCase(model.trim())) throw new IOException("只支持 X-T50。当前相机：" + model);
            version = readString(info);
            serial = readString(info).trim();
            if (serial.isEmpty()) {
                String usbSerial = device.getSerialNumber();
                if (usbSerial != null) serial = usbSerial.trim();
            }
            if (getValue(0xD16E) != 6) throw new IOException("请在机身选择「USB RAW 转换／备份恢复」模式。");
        } catch (Status e) {
            throw new IOException("相机 USB 模式不可用。请选择「USB RAW 转换／备份恢复」后重插数据线。", e);
        } catch (RuntimeException e) {
            throw new IOException("相机返回了无法读取的 PTP 设备信息。", e);
        }
    }

    static ByteBuffer bytes(byte[] array) { return ByteBuffer.wrap(array).order(ByteOrder.LITTLE_ENDIAN); }

    static String readString(ByteBuffer buffer) {
        int length = Byte.toUnsignedInt(buffer.get());
        if (length == 0) return "";
        if (length > buffer.remaining() / 2) throw new IllegalArgumentException("PTP string length");
        StringBuilder text = new StringBuilder(length - 1);
        for (int index = 0; index < length - 1; index++) text.append(buffer.getChar());
        if (buffer.getChar() != 0) throw new IllegalArgumentException("PTP string terminator");
        return text.toString();
    }

    String getName() throws IOException {
        try { return readString(bytes(transact(GET, null, 0xD18D))); }
        catch (RuntimeException e) { throw new IOException("无法读取槽位名称。", e); }
    }

    int getValue(int property) throws IOException {
        byte[] data = transact(GET, null, property);
        if (data.length != 2) throw new IOException(String.format(Locale.ROOT, "相机参数 0x%04X 长度异常。", property));
        return Short.toUnsignedInt(bytes(data).getShort());
    }

    void setValue(int property, int value) throws IOException {
        transact(SET, ByteBuffer.allocate(2).order(ByteOrder.LITTLE_ENDIAN).putShort((short) value).array(), property);
    }

    boolean usable() { return healthy && session && !closed; }

    private byte[] transact(int op, byte[] outgoing, int... params) throws IOException {
        if (!healthy || closed) throw new IOException("USB 会话已失效，请重连 X-T50。");
        int id = transaction++;
        ByteBuffer arguments = ByteBuffer.allocate(params.length * 4).order(ByteOrder.LITTLE_ENDIAN);
        for (int value : params) arguments.putInt(value);
        try {
            send(COMMAND, op, id, arguments.array());
            if (outgoing != null) send(DATA, op, id, outgoing);
            byte[] payload = null;
            for (int phase = 0; phase < 2; phase++) {
                byte[] header = receive(12);
                ByteBuffer meta = bytes(header);
                int size = meta.getInt();
                int type = Short.toUnsignedInt(meta.getShort()), code = Short.toUnsignedInt(meta.getShort());
                if (size < 12 || size > MAX_CONTAINER || meta.getInt() != id) throw new IOException("PTP 数据容器无效，请重连相机。");
                byte[] body = receive(size - 12);
                if (type == RESPONSE) {
                    if (code != 0x2001) throw new Status(code);
                    return payload == null ? new byte[0] : payload;
                }
                if (type != DATA || code != op || payload != null || outgoing != null) {
                    throw new IOException("收到异常的 PTP 数据阶段，请重连相机。");
                }
                payload = body;
            }
            throw new IOException("相机没有返回 PTP 响应。");
        } catch (Status e) {
            throw e;
        } catch (IOException e) {
            healthy = false;
            throw e;
        }
    }

    private void send(int type, int code, int id, byte[] data) throws IOException {
        int size = 12 + data.length;
        byte[] packet = ByteBuffer.allocate(size).order(ByteOrder.LITTLE_ENDIAN)
            .putInt(size).putShort((short) type).putShort((short) code).putInt(id).put(data).array();
        if (connection.bulkTransfer(out, packet, size, TIMEOUT_MS) != size) {
            throw new IOException("USB 发送超时或连接已断开，请重连相机。");
        }
    }

    private byte[] receive(int length) throws IOException {
        byte[] result = new byte[length];
        int copied = 0;
        int emptyPackets = 0;
        while (copied < length) {
            if (available == 0) {
                offset = 0;
                available = connection.bulkTransfer(in, receive, receive.length, TIMEOUT_MS);
                if (available == 0 && emptyPackets++ < 2) continue;
                if (available <= 0) throw new IOException("等待相机响应超时或 USB 已断开，请重连相机。");
            }
            int part = Math.min(length - copied, available);
            System.arraycopy(receive, offset, result, copied, part);
            offset += part;
            available -= part;
            copied += part;
        }
        return result;
    }

    @Override public void close() {
        if (closed) return;
        if (usable()) {
            try { transact(CLOSE, null); } catch (IOException ignored) { }
        }
        closed = true;
        connection.releaseInterface(intf);
        connection.close();
    }

    static final class Status extends IOException {
        final int code;
        Status(int code) {
            super(String.format(Locale.ROOT, "相机返回 PTP 0x%04X。", code));
            this.code = code;
        }
    }
}
