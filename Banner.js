#!/usr/bin/env node
"use strict";

/**
 * banner: печатает текст большими буквами, как figlet.
 *
 * Примеры:
 *   node banner.js "Привет"
 *   node banner.js HELLO --font block
 *   node banner.js "ok 42" --font small --width 60
 *   node banner.js --list
 *   node banner.js HI --font ./my-font.json -o banner.txt
 */

const fs = require("fs");
const path = require("path");

const FONT_DIR = path.join(__dirname, "fonts");
const DEFAULT_FONT = "standard";
const FALLBACK = "?";

function die(msg) {
  console.error(msg);
  process.exit(1);
}

function listFonts() {
  return fs
    .readdirSync(FONT_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => path.basename(f, ".json"));
}

/** Загружает шрифт по имени из папки fonts или по пути к своему JSON. */
function loadFont(name) {
  const file =
    name.endsWith(".json") || name.includes(path.sep)
      ? path.resolve(name)
      : path.join(FONT_DIR, `${name}.json`);
  let raw;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch {
    die(`Шрифт не найден: ${name}. Доступные: ${listFonts().join(", ")}`);
  }
  let font;
  try {
    font = JSON.parse(raw);
  } catch (e) {
    die(`Файл шрифта ${name} не похож на JSON: ${e.message}`);
  }
  if (!font || typeof font.chars !== "object" || !Number.isInteger(font.height) || font.height < 1) {
    die(`В шрифте ${name} должны быть поля height (число) и chars (объект).`);
  }
  for (const [ch, rows] of Object.entries(font.chars)) {
    if (!Array.isArray(rows) || rows.length !== font.height) {
      die(`В шрифте ${name} у символа «${ch}» должно быть ровно ${font.height} строк.`);
    }
  }
  return font;
}

/** Собирает строки баннера. Символы, которых нет в шрифте, заменяются на FALLBACK. */
function render(text, font) {
  const rows = Array.from({ length: font.height }, () => "");
  for (const ch of text) {
    const key = font.chars[ch] ? ch : font.chars[ch.toUpperCase()] ? ch.toUpperCase() : FALLBACK;
    const glyph = font.chars[key] || font.chars[" "] || Array(font.height).fill(" ".repeat(2));
    for (let i = 0; i < font.height; i++) rows[i] += glyph[i];
  }
  return rows.map((r) => r.replace(/\s+$/u, ""));
}

/** Переносит баннер по словам, если он шире заданной ширины. */
function wrapWords(text, font, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    const width = render(candidate, font)[0].length;
    if (current && width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function parseArgs(argv) {
  const opts = { font: DEFAULT_FONT, width: 120, output: null, list: false, text: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--font" || a === "-f") opts.font = argv[++i];
    else if (a === "--width" || a === "-w") opts.width = Number(argv[++i]);
    else if (a === "--output" || a === "-o") opts.output = argv[++i];
    else if (a === "--list" || a === "-l") opts.list = true;
    else if (a === "--help" || a === "-h") opts.help = true;
    else opts.text.push(a);
  }
  return opts;
}

const HELP = `banner: печатает текст большими буквами

  node banner.js "текст" [--font имя] [--width 120] [-o файл.txt]
  node banner.js --list          показать шрифты
  node banner.js текст --font ./свой.json   свой шрифт

Шрифт это JSON: {"height": 3, "chars": {"A": ["строка1", "строка2", "строка3"], ...}}`;

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) return console.log(HELP);
  if (opts.list) return console.log(listFonts().join("\n"));

  const text = opts.text.join(" ").trim();
  if (!text) return console.log(HELP);
  if (!Number.isInteger(opts.width) || opts.width < 10) die("Ширина должна быть числом не меньше 10.");

  const font = loadFont(opts.font);
  const lines = wrapWords(text, font, opts.width).flatMap((part) => [...render(part, font), ""]);
  lines.pop();
  const out = lines.join("\n");

  if (opts.output) {
    fs.writeFileSync(opts.output, out + "\n", "utf8");
    console.log(`Готово: ${opts.output}`);
  } else {
    console.log(out);
  }
}

if (require.main === module) main();

module.exports = { render, wrapWords, loadFont, parseArgs };
