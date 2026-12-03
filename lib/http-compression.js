"use strict";

const zlib = require("node:zlib");

const COMPRESSIBLE_TYPE_RE = /^(?:text\/|application\/(?:javascript|json|xml|xhtml\+xml|manifest\+json)|image\/svg\+xml)/i;
const MIN_COMPRESS_BYTES = 1024;
const CACHE_MAX_ENTRIES = 200;

const compressedCache = new Map();

function pickEncoding(request) {
  if (!request || !request.headers) return null;
  const header = String(request.headers["accept-encoding"] || "").toLowerCase();
  if (!header) return null;
  if (/\bbr\b/.test(header)) return "br";
  if (/\bgzip\b/.test(header)) return "gzip";
  return null;
}

function isCompressible(contentType, buffer) {
  if (!buffer || buffer.length < MIN_COMPRESS_BYTES) return false;
  return COMPRESSIBLE_TYPE_RE.test(String(contentType || ""));
}

function cacheSet(key, value) {
  if (compressedCache.size >= CACHE_MAX_ENTRIES) {
    const oldest = compressedCache.keys().next().value;
    if (oldest) compressedCache.delete(oldest);
  }
  compressedCache.set(key, value);
}

function compressBuffer(buf, encoding, cacheKey) {
  if (!encoding) return buf;
  const fullKey = cacheKey ? cacheKey + "|" + encoding : "";
  if (fullKey && compressedCache.has(fullKey)) {
    return compressedCache.get(fullKey);
  }

  let out;
  if (encoding === "br") {
    out = zlib.brotliCompressSync(buf, {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 }
    });
  } else if (encoding === "gzip") {
    out = zlib.gzipSync(buf, { level: 6 });
  } else {
    return buf;
  }

  if (fullKey) cacheSet(fullKey, out);
  return out;
}

function mergeVary(existing) {
  if (!existing) return "Accept-Encoding";
  const parts = String(existing).split(",").map((s) => s.trim()).filter(Boolean);
  if (!parts.some((p) => p.toLowerCase() === "accept-encoding")) {
    parts.push("Accept-Encoding");
  }
  return parts.join(", ");
}

function matchesIfNoneMatch(request, etag) {
  if (!request || !request.headers || !etag) return false;
  const header = String(request.headers["if-none-match"] || "").trim();
  if (!header) return false;
  if (header === "*") return true;
  return header.split(",").map((s) => s.trim()).includes(etag);
}

function sendCompressed(request, response, statusCode, headers, body, options) {
  options = options || {};
  const outHeaders = Object.assign({}, headers || {});
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body || ""), "utf8");
  const contentType = outHeaders["content-type"] || outHeaders["Content-Type"] || response.getHeader("Content-Type") || "";
  const etag = options.etag || outHeaders.etag || outHeaders.ETag;
  if (etag) {
    outHeaders.etag = etag;
  }

  const compressible = isCompressible(contentType, buf);
  if (compressible) {
    outHeaders.vary = mergeVary(outHeaders.vary || outHeaders.Vary || response.getHeader("Vary"));
  }

  if (statusCode === 200 && etag && matchesIfNoneMatch(request, etag)) {
    delete outHeaders["content-length"];
    delete outHeaders["content-encoding"];
    response.writeHead(304, outHeaders);
    response.end();
    return;
  }

  let payload = buf;
  const encoding = statusCode === 200 && compressible ? pickEncoding(request) : null;
  if (encoding) {
    const compressed = compressBuffer(buf, encoding, options.cacheKey);
    if (compressed && compressed.length < buf.length) {
      payload = compressed;
      outHeaders["content-encoding"] = encoding;
    }
  }

  outHeaders["content-length"] = payload.length;
  response.writeHead(statusCode, outHeaders);
  if (request && request.method === "HEAD") {
    response.end();
    return;
  }
  response.end(payload);
}

function expressCompressionMiddleware(request, response, next) {
  if (!request || request.method !== "GET") {
    return next();
  }

  const originalSend = response.send.bind(response);
  response.send = function (body) {
    if (response.headersSent || response.statusCode !== 200 || response.getHeader("Content-Encoding")) {
      return originalSend(body);
    }
    if (body === undefined || body === null) {
      return originalSend(body);
    }

    let buf;
    if (Buffer.isBuffer(body)) {
      buf = body;
    } else if (typeof body === "string") {
      buf = Buffer.from(body, "utf8");
    } else if (typeof body === "object") {
      if (!response.getHeader("Content-Type")) {
        response.type("application/json; charset=utf-8");
      }
      buf = Buffer.from(JSON.stringify(body), "utf8");
    } else {
      buf = Buffer.from(String(body), "utf8");
    }

    const contentType = response.getHeader("Content-Type") || "text/html; charset=utf-8";
    if (!isCompressible(contentType, buf)) {
      return originalSend(body);
    }

    const encoding = pickEncoding(request);
    response.vary("Accept-Encoding");
    if (!encoding) {
      return originalSend(buf);
    }

    const compressed = compressBuffer(buf, encoding);
    if (!compressed || compressed.length >= buf.length) {
      return originalSend(buf);
    }

    response.setHeader("Content-Encoding", encoding);
    response.setHeader("Content-Length", String(compressed.length));
    return response.end(compressed);
  };

  next();
}

module.exports = {
  pickEncoding,
  compressBuffer,
  sendCompressed,
  expressCompressionMiddleware
};
