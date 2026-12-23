import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

// private/internal addresses block, warna koi server ke andar ka data nikal sakta hai
const block = new BlockList();
for (const [ip, bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],
  ['169.254.0.0',16],['172.16.0.0',12],['192.168.0.0',16],['224.0.0.0',3]]) block.addSubnet(ip, bits);

export async function isSafe(raw) {
  try {
    const u = new URL(raw);
    if (!['http:', 'https:'].includes(u.protocol)) return false;
    const host = u.hostname.replace(/^\[|\]$/g, '');
    const list = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    return list.every(({ address }) => isIP(address) === 4
      ? !block.check(address)
      : /^[23]/.test(address)); // IPv6 mein sirf public range
  } catch { return false; }
}
