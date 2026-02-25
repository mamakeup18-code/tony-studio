#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

function usage() {
  console.error('Usage: node minify-html.js <input.html> <output.html>');
  process.exit(1);
}

const [,, input, output] = process.argv;
if (!input || !output) usage();

const inPath = path.resolve(process.cwd(), input);
const outPath = path.resolve(process.cwd(), output);

let html = fs.readFileSync(inPath, 'utf8');

// Remove HTML comments (but keep conditional comments if any)
html = html.replace(/<!--(?!\s*\[if)([\s\S]*?)-->/g, '');

// Minify contents inside <style> tags
html = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, (block) => {
  const open = block.match(/^<style[^>]*>/i)[0];
  const close = '</style>';
  const inner = block.slice(open.length, -close.length);
  // remove CSS comments and collapse whitespace
  const min = inner.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
  return open + min + close;
});

// Minify contents inside <script> tags, but skip application/ld+json to avoid issues
html = html.replace(/<script([^>]*)>[\s\S]*?<\/script>/gi, (block, attrs) => {
  const open = block.match(/^<script[^>]*>/i)[0];
  const close = '</script>';
  const inner = block.slice(open.length, -close.length);
  const isJsonLd = /type\s*=\s*['\"]application\/ld\+json['\"]/i.test(attrs);
  if (isJsonLd) {
    // remove leading/trailing whitespace but keep compact JSON
    const min = inner.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
    return open + min + close;
  }
  // remove JS block comments and collapse whitespace (simple approach)
  const min = inner.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\n)\s*\/\/.*(?=\n|$)/g, '').replace(/\s+/g, ' ').trim();
  return open + min + close;
});

// Collapse multiple whitespace characters between tags
html = html.replace(/>\s+</g, '><');

// Collapse remaining runs of spaces/newlines
html = html.replace(/\s{2,}/g, ' ');

// Trim
html = html.trim();

fs.writeFileSync(outPath, html, 'utf8');
console.log('Minified', input, '→', output);
