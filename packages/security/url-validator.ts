// packages/security/url-validator.ts
import net from "node:net";
import dns from "node:dns";
import { ValidationError } from "./errors";
import { isOperatorHost, validateProviderHost } from "./providers";

// Address ranges that must never be reachable from a request made on a visitor's behalf.
const BLOCKED_RANGES = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT, includes Alibaba metadata
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, includes AWS/GCP/Azure metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved and broadcast
] as const) {
  BLOCKED_RANGES.addSubnet(address, prefix, "ipv4");
}
BLOCKED_RANGES.addAddress("168.63.129.16", "ipv4"); // Azure platform endpoint
for (const [address, prefix] of [
  ["::", 128], // unspecified
  ["::1", 128], // loopback
  ["64:ff9b::", 96], // NAT64
  ["100::", 64], // discard
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["ff00::", 8], // multicast
] as const) {
  BLOCKED_RANGES.addSubnet(address, prefix, "ipv6");
}

/** Reads the IPv4 address out of an IPv4-mapped IPv6 address such as ::ffff:7f00:1. */
function mappedIPv4(ip: string): string | null {
  const dotted = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (dotted) return dotted[1];
  const hex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (!hex) return null;
  const high = parseInt(hex[1], 16);
  const low = parseInt(hex[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join(".");
}

/** True for any address that is not a public unicast address. */
export function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, "").split("%")[0];
  const family = net.isIP(ip);
  if (family === 0) return true;
  if (family === 4) return BLOCKED_RANGES.check(ip, "ipv4");
  const mapped = mappedIPv4(ip);
  return mapped ? BLOCKED_RANGES.check(mapped, "ipv4") : BLOCKED_RANGES.check(ip, "ipv6");
}

/**
 * Checks a URL before it is requested.
 *
 * With `allowedProvider`, the host must belong to that provider. Without it, any public
 * HTTPS host is accepted and the address is checked again when the connection is made.
 */
export function validateExternalUrl(urlStr: string, allowedProvider?: string): URL {
  if (!urlStr) throw new ValidationError("No URL was provided.");

  let url: URL;
  try {
    url = new URL(urlStr);
  } catch {
    throw new ValidationError("That is not a valid URL.");
  }

  if (url.username || url.password) {
    throw new ValidationError("URLs containing credentials are not allowed.");
  }

  const hostname = url.hostname.toLowerCase();

  if (allowedProvider) {
    if (!validateProviderHost(hostname, allowedProvider)) {
      throw new ValidationError(`Host '${hostname}' is not allowed for provider '${allowedProvider}'.`);
    }
    const plainHttpAllowed = isOperatorHost(allowedProvider);
    if (url.protocol !== "https:" && !(plainHttpAllowed && url.protocol === "http:")) {
      throw new ValidationError("Only HTTPS URLs are allowed.");
    }
    if (!plainHttpAllowed && url.port && url.port !== "443") {
      throw new ValidationError("Only the standard HTTPS port is allowed.");
    }
    return url;
  }

  if (url.protocol !== "https:") throw new ValidationError("Only HTTPS URLs are allowed.");
  if (url.port && url.port !== "443") throw new ValidationError("Only the standard HTTPS port is allowed.");

  const bareHost = hostname.replace(/^\[|\]$/g, "");
  const isAddress = net.isIP(bareHost) !== 0;
  if (isAddress && isPrivateIp(bareHost)) {
    throw new ValidationError("Private and local addresses are not allowed.");
  }
  if (!isAddress && (!hostname.includes(".") || /\.(internal|local|localhost|lan|home|corp|intranet)$/.test(hostname))) {
    throw new ValidationError("Private and local hosts are not allowed.");
  }
  return url;
}

/**
 * DNS lookup that refuses names resolving to a non-public address. It is passed to the
 * socket itself, so the address that was checked is the address that is connected to.
 */
export function publicOnlyLookup(
  hostname: string,
  options: dns.LookupOptions,
  callback: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void
): void {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) {
      callback(err, "", 0);
      return;
    }
    const blocked = addresses.length === 0 || addresses.some((entry) => isPrivateIp(entry.address));
    if (blocked) {
      callback(new ValidationError(`'${hostname}' does not resolve to a public address.`), "", 0);
      return;
    }
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  });
}
