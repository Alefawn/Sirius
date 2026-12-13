"use strict";

const { randomBytes } = require("node:crypto");
const { mkdirSync } = require("node:fs");
const { join, extname } = require("node:path");
const multer = require("multer");

const PASTA = join(__dirname, "..", "publico", "uploads");
mkdirSync(PASTA, { recursive: true });

const TIPOS = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/avif", ".avif"]
]);

const MAX_BYTES = 6 * 1024 * 1024;

const armazenamento = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, PASTA),
  filename: (_req, file, cb) => {
    const ext = TIPOS.get(file.mimetype) || extname(file.originalname).toLowerCase();
    cb(null, `peca-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}${ext}`);
  }
});

const upload = multer({
  storage: armazenamento,
  limits: { fileSize: MAX_BYTES, files: 1, fields: 40 },
  fileFilter: (_req, file, cb) => {
    if (!TIPOS.has(file.mimetype)) {
      return cb(new Error("Formato não aceito. Use JPG, PNG, WebP ou AVIF."));
    }
    cb(null, true);
  }
});

// Confere os primeiros bytes: não confia só no mimetype declarado.
function assinaturaValida(caminho) {
  const { openSync, readSync, closeSync } = require("node:fs");
  const fd = openSync(caminho, "r");
  const buf = Buffer.alloc(12);
  readSync(fd, buf, 0, 12, 0);
  closeSync(fd);

  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true;
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return true;
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") return true;
  return false;
}

module.exports = { upload, assinaturaValida, PASTA, MAX_BYTES };
