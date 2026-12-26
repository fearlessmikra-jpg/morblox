/* ============================================================
   Morblox — минимальный WebSocket-сервер (RFC 6455) без зависимостей.

   Поддерживает только то, что нужно лаунчеру: текстовые сообщения,
   ping/pong и close. Бинарные кадры и фрагментацию не используем.
   ============================================================ */

const crypto = require("node:crypto");

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_PAYLOAD = 64 * 1024;

function acceptKey(key) {
  return crypto.createHash("sha1").update(key + GUID).digest("base64");
}

function encodeFrame(data, opcode = 0x1) {
  const payload = Buffer.isBuffer(data) ? data : Buffer.from(String(data), "utf8");
  const len = payload.length;

  let header;
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

/** один клиент */
class Client {
  constructor(socket, req) {
    this.socket = socket;
    this.req = req;
    this.alive = true;
    this.buffer = Buffer.alloc(0);
    this.handlers = { message: null, close: null };
    this.ctx = {}; // свободное поле для прикладного слоя

    socket.setNoDelay(true);
    socket.on("data", (chunk) => this._onData(chunk));
    socket.on("close", () => this._close());
    socket.on("error", () => this._close());
  }

  on(event, fn) {
    this.handlers[event] = fn;
    return this;
  }

  _onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);

    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;

      if (len === 126) {
        if (this.buffer.length < 4) return;
        len = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.buffer.length < 10) return;
        len = Number(this.buffer.readBigUInt64BE(2));
        offset = 10;
      }

      if (len > MAX_PAYLOAD) {
        this.close(1009, "too large");
        return;
      }

      const maskLen = masked ? 4 : 0;
      if (this.buffer.length < offset + maskLen + len) return;

      let payload = this.buffer.subarray(offset + maskLen, offset + maskLen + len);
      if (masked) {
        const mask = this.buffer.subarray(offset, offset + 4);
        const out = Buffer.alloc(len);
        for (let i = 0; i < len; i += 1) out[i] = payload[i] ^ mask[i & 3];
        payload = out;
      }
      this.buffer = this.buffer.subarray(offset + maskLen + len);

      if (opcode === 0x8) {
        this.close(1000);
        return;
      }
      if (opcode === 0x9) {
        this._send(payload, 0xa);
        continue;
      }
      if (opcode === 0xa) continue;
      if (opcode === 0x1) {
        const text = payload.toString("utf8");
        this.handlers.message?.(text, this);
      }
    }
  }

  _send(payload, opcode) {
    if (!this.alive || this.socket.destroyed) return;
    try {
      this.socket.write(encodeFrame(payload, opcode));
    } catch {
      this._close();
    }
  }

  send(data) {
    this._send(Buffer.from(JSON.stringify(data), "utf8"), 0x1);
  }

  ping() {
    this._send(Buffer.from("", "utf8"), 0x9);
  }

  close(code = 1000, reason = "") {
    if (!this.alive) return;
    this.alive = false;
    try {
      const body = Buffer.alloc(2 + Buffer.byteLength(reason));
      body.writeUInt16BE(code, 0);
      body.write(reason, 2);
      this.socket.write(encodeFrame(body, 0x8));
      this.socket.end();
    } catch {}
    this._close();
  }

  _close() {
    if (!this.alive) {
      this.handlers.close?.(this);
      return;
    }
    this.alive = false;
    this.handlers.close?.(this);
    try {
      this.socket.destroy();
    } catch {}
  }
}

/** навешиваем обработчик upgrade на http-сервер */
function attach(server, { path = "/ws", authorize, onConnection }) {
  const clients = new Set();

  server.on("upgrade", (req, socket) => {
    let url;
    try {
      url = new URL(req.url, "http://localhost");
    } catch {
      socket.destroy();
      return;
    }
    if (url.pathname !== path) {
      socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
      socket.destroy();
      return;
    }

    const key = req.headers["sec-websocket-key"];
    if (!key || req.headers.upgrade?.toLowerCase() !== "websocket") {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
      socket.destroy();
      return;
    }

    const user = authorize?.(req, url);
    if (!user) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
      socket.destroy();
      return;
    }

    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${acceptKey(key)}`,
        "",
        "",
      ].join("\r\n")
    );

    const client = new Client(socket, req);
    client.ctx.user = user;
    clients.add(client);
    client.on("close", (c) => {
      clients.delete(c);
      onConnection?.("close", c);
    });
    onConnection?.("open", client);
  });

  // keepalive
  const timer = setInterval(() => {
    clients.forEach((c) => c.ping());
  }, 25000);
  timer.unref?.();

  return {
    clients,
    broadcast(predicate, message) {
      clients.forEach((c) => {
        if (!predicate || predicate(c)) c.send(message);
      });
    },
    sendTo(userId, message) {
      clients.forEach((c) => {
        if (c.ctx.user?.id === userId) c.send(message);
      });
    },
  };
}

module.exports = { attach };
