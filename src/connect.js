import { createConnection } from 'node:net';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { batch } from './connect-artifacts.js';

const known = new Map();
const limit = 256 * 1024;
async function endpoint() {
  const file =
    process.env.BURNSTUDIO_CONNECT_FILE ||
    (process.env.LOCALAPPDATA &&
      join(process.env.LOCALAPPDATA, 'dev.burncraft.launcher', 'connect', 'endpoint.json'));
  if (!file) return;
  const data = JSON.parse(await readFile(file, 'utf8'));
  if (
    data.v === 1 &&
    /^\\\\\.\\pipe\\burnstudio-[a-f0-9-]+$/i.test(data.pipe) &&
    /^[a-f0-9]{64}$/i.test(data.token)
  )
    return data;
}

function exchange(ep, event) {
  const line = JSON.stringify(event) + '\n';
  if (Buffer.byteLength(line) > limit) throw Error('Event too large');
  return new Promise((resolve, reject) => {
    const socket = createConnection(ep.pipe);
    let authorized = false,
      buffer = Buffer.alloc(0);
    const fail = () => socket.destroy(new Error('Bridge unavailable'));
    const timer = setTimeout(fail, 300);
    socket
      .on('error', reject)
      .on('close', () => {
        clearTimeout(timer);
        reject(Error('Bridge closed'));
      })
      .on('connect', () => {
        socket.write(JSON.stringify({ v: 1, type: 'hello', token: ep.token }) + '\n');
      })
      .on('data', (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        while (buffer.length) {
          const pos = buffer.indexOf(10);
          if (pos >= limit || (pos < 0 && buffer.length >= limit)) return fail();
          if (pos < 0) return;
          let msg;
          try {
            msg = JSON.parse(buffer.subarray(0, pos).toString());
          } catch {
            return fail();
          }
          buffer = buffer.subarray(pos + 1);
          if (msg.v !== 1) return fail();
          if (!authorized) {
            if (msg.type !== 'hello') return fail();
            authorized = true;
            clearTimeout(timer);
            socket.setTimeout(event.type === 'context' ? 35000 : 2500, fail);
            socket.write(line);
          } else {
            if (msg.eventId !== event.eventId) return fail();
            resolve(msg);
            socket.destroy();
            return;
          }
        }
      });
  });
}

async function send(event, expected) {
  const ep = await endpoint();
  if (!ep || (expected && expected !== ep.pipe)) throw Error('BurnStudio Connect is offline');
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await exchange(ep, event).catch(() => null);
    if (reply?.type === 'ack') return { pipe: ep.pipe, reply };
    if (reply && reply.code !== 'busy') throw Error('BurnStudio: ' + reply.code);
  }
  throw Error('BurnStudio Connect did not acknowledge delivery');
}

export async function deliver(name, args, value, requestId) {
  if (requestId && value.renderArgs) value.renderArgs.connectRequestId = requestId;
  const event = batch(name, args, value, requestId);
  if (!event) return;
  // A local turn can recover from its own completed MCP tool result even with the inbox disabled.
  if (requestId || process.env.BURNSTUDIO_EMBEDDED === '1') value.connect = { batchId: event.batchId, event };
  if (process.env.BURNSTUDIO_TURN_DIR) return;
  try {
    const { pipe } = await send(event);
    known.set(event.batchId, pipe);
    if (known.size > 256) known.delete(known.keys().next().value);
    value.connect ??= { batchId: event.batchId };
  } catch {
    /* Optional delivery never invalidates saved files. */
  }
}

export async function publish({ batchId, text }) {
  if (!known.has(batchId)) throw Error('Unknown batchId in this MCP session');
  await send({ v: 1, type: 'reply', eventId: randomUUID(), batchId, text }, known.get(batchId));
  return { batchId, published: true };
}

export async function context(client, include) {
  const { reply } = await send({ v: 1, type: 'context', eventId: randomUUID(), client, include });
  return reply.context;
}
