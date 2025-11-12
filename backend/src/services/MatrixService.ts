import { config } from "../lib/config.js";
import { userIdToMxid, derivePassword } from "../lib/crypto.js";
import { IStorage } from "./Storage.js";
import { randomUUID } from "node:crypto";
import { request } from "undici";

type LoginResponse = { access_token: string; user_id: string; device_id: string };

export class MatrixService {
  constructor(private storage: IStorage) {}

  private adminHeaders() {
    return {
      "Authorization": `Bearer ${config.SYNAPSE_ADMIN_TOKEN}`,
      "Content-Type": "application/json"
    };
  }

  async ensureProvisioned(userId: string, displayName?: string) {
    const mxid = userIdToMxid(userId, config.SYNAPSE_SERVER_NAME);
    // Check if exists
    const res = await request(`${config.SYNAPSE_BASE_URL}/_synapse/admin/v2/users/${encodeURIComponent(mxid)}`, {
      method: "GET",
      headers: this.adminHeaders()
    });
    if (res.statusCode === 200) {
      await this.storage.upsertUserMapping({ userId, mxid, displayName });
      return mxid;
    }
    // Create user
    const password = derivePassword(userId, config.MATRIX_USER_SECRET);
    const body = {
      displayname: displayName ?? userId,
      password,
      deactivated: false
    };
    const createRes = await request(`${config.SYNAPSE_BASE_URL}/_synapse/admin/v2/users/${encodeURIComponent(mxid)}`, {
      method: "PUT",
      headers: this.adminHeaders(),
      body: JSON.stringify(body)
    });
    if (createRes.statusCode >= 200 && createRes.statusCode < 300) {
      await this.storage.upsertUserMapping({ userId, mxid, displayName });
      return mxid;
    }
    const text = await createRes.body.text();
    throw new Error(`Failed to provision user ${mxid}: ${createRes.statusCode} ${text}`);
  }

  async loginAs(userId: string) {
    const mxid = userIdToMxid(userId, config.SYNAPSE_SERVER_NAME);
    const password = derivePassword(userId, config.MATRIX_USER_SECRET);
    const loginBody = {
      type: "m.login.password",
      identifier: { type: "m.id.user", user: mxid },
      password
    };
    const res = await request(`${config.SYNAPSE_BASE_URL}/_matrix/client/v3/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loginBody)
    });
    if (res.statusCode !== 200) {
      const t = await res.body.text();
      throw new Error(`Login failed: ${res.statusCode} ${t}`);
    }
    const data = (await res.body.json()) as LoginResponse;
    return data;
  }

  async getOrCreateDM(initiatorUserId: string, targetUserId: string) {
    const initiatorMxid = await this.ensureProvisioned(initiatorUserId);
    const targetMxid = await this.ensureProvisioned(targetUserId);

    // Login as initiator to check account data
    const login = await this.loginAs(initiatorUserId);

    // Fetch m.direct mapping
    const directRes = await request(`${config.SYNAPSE_BASE_URL}/_matrix/client/v3/user/${encodeURIComponent(login.user_id)}/account_data/m.direct`, {
      method: "GET",
      headers: { "Authorization": `Bearer ${login.access_token}` }
    });
    let directMap: Record<string, string[]> = {};
    if (directRes.statusCode === 200) {
      directMap = await directRes.body.json() as any;
    }

    const existingRoomId = directMap[targetMxid]?.[0];
    if (existingRoomId) {
      return existingRoomId;
    }

    // Create DM room
    const createBody = {
      preset: "trusted_private_chat",
      invite: [targetMxid],
      is_direct: true,
      creation_content: { "m.federate": false }
    };
    const createRes = await request(`${config.SYNAPSE_BASE_URL}/_matrix/client/v3/createRoom`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${login.access_token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(createBody)
    });
    if (createRes.statusCode !== 200) {
      const t = await createRes.body.text();
      throw new Error(`Create DM failed: ${createRes.statusCode} ${t}`);
    }
    const { room_id } = await createRes.body.json() as any;

    // Update m.direct
    directMap[targetMxid] = [room_id];
    await request(`${config.SYNAPSE_BASE_URL}/_matrix/client/v3/user/${encodeURIComponent(login.user_id)}/account_data/m.direct`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${login.access_token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(directMap)
    });

    return room_id;
  }

  async sendTextMessage(senderUserId: string, roomId: string, bodyText: string) {
    const login = await this.loginAs(senderUserId);
    const txnId = randomUUID();
    const content = { msgtype: "m.text", body: bodyText };
    const res = await request(`${config.SYNAPSE_BASE_URL}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/send/m.room.message/${txnId}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${login.access_token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(content)
    });
    if (res.statusCode < 200 || res.statusCode >= 300) {
      const t = await res.body.text();
      throw new Error(`Send text failed: ${res.statusCode} ${t}`);
    }
  }

  async sendImageMessage(senderUserId: string, roomId: string, mxcUri: string, filename: string) {
    const login = await this.loginAs(senderUserId);
    const txnId = randomUUID();
    const content = {
      msgtype: "m.image",
      body: filename,
      url: mxcUri
    };
    const res = await request(`${config.SYNAPSE_BASE_URL}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/send/m.room.message/${txnId}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${login.access_token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(content)
    });
    if (res.statusCode < 200 || res.statusCode >= 300) {
      const t = await res.body.text();
      throw new Error(`Send image failed: ${res.statusCode} ${t}`);
    }
  }

  async uploadMediaAsUser(userId: string, filename: string, contentType: string, data: Buffer) {
    const login = await this.loginAs(userId);
    const url = `${config.SYNAPSE_BASE_URL}/_matrix/media/v3/upload?filename=${encodeURIComponent(filename)}`;
    const res = await request(url, {
      method: "POST",
      headers: { "Authorization": `Bearer ${login.access_token}`, "Content-Type": contentType },
      body: data
    });
    if (res.statusCode !== 200) {
      const t = await res.body.text();
      throw new Error(`Upload failed: ${res.statusCode} ${t}`);
    }
    const j = await res.body.json() as any;
    return j.content_uri as string; // mxc://...
  }

  async reportEvent(reporterUserId: string, roomId: string, eventId: string, reason: string) {
    const login = await this.loginAs(reporterUserId);
    const res = await request(`${config.SYNAPSE_BASE_URL}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/report/${encodeURIComponent(eventId)}`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${login.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ reason, score: -100 })
    });
    if (res.statusCode < 200 || res.statusCode >= 300) {
      const t = await res.body.text();
      throw new Error(`Report failed: ${res.statusCode} ${t}`);
    }
  }

  async ignoreUser(actingUserId: string, targetMxid: string) {
    const login = await this.loginAs(actingUserId);
    // Get current ignored list
    const res = await request(`${config.SYNAPSE_BASE_URL}/_matrix/client/v3/user/${encodeURIComponent(login.user_id)}/account_data/m.ignored_user_list`, {
      method: "GET",
      headers: { "Authorization": `Bearer ${login.access_token}` }
    });
    let list: { ignored_users?: Record<string, {}> } = {};
    if (res.statusCode === 200) list = await res.body.json() as any;
    const ignored = list.ignored_users ?? {};
    ignored[targetMxid] = {};
    // Put back
    await request(`${config.SYNAPSE_BASE_URL}/_matrix/client/v3/user/${encodeURIComponent(login.user_id)}/account_data/m.ignored_user_list`, {
      method: "PUT",
      headers: { "Authorization": `Bearer ${login.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ignored_users: ignored })
    });
  }
}
