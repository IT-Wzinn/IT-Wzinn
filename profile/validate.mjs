import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

function checkWellFormedXml(xml) {
  const stripped = xml
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style>[\s\S]*?<\/style>/g, '<style></style>');

  const tokenRe = /<\/?([a-zA-Z][\w:-]*)(?:\s[^<>]*?)?\/?>/g;
  const stack = [];
  let match;
  while ((match = tokenRe.exec(stripped)) !== null) {
    const raw = match[0];
    const tag = match[1];
    if (raw.startsWith('</')) {
      const top = stack.pop();
      if (top !== tag) {
        return `Mismatched closing tag </${tag}> (expected </${top || 'NONE'}>)`;
      }
    } else if (!raw.endsWith('/>')) {
      stack.push(tag);
    }
  }
  if (stack.length > 0) {
    return `Unclosed tags: ${stack.join(', ')}`;
  }
  return null;
}

async function main() {
  const files = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).sort();
  if (files.length === 0) {
    throw new Error('No SVG files found in profile/cards/.');
  }

  let totalBytes = 0;
  const errors = [];

  for (const file of files) {
    const content = await fs.readFile(path.join(CARDS_DIR, file), 'utf8');
    totalBytes += Buffer.byteLength(content, 'utf8');

    const xmlErr = checkWellFormedXml(content);
    if (xmlErr) errors.push(`${file}: ${xmlErr}`);
    if (!content.includes('viewBox="')) errors.push(`${file}: missing viewBox`);

    // Dividers are pure vector connectors without text nodes
    const hasText = /<text\b/i.test(content);
    if (hasText && !content.includes('data:font/woff2;base64,')) {
      errors.push(`${file}: missing embedded base64 JetBrains Mono`);
    }
    if (/<script\b/i.test(content)) errors.push(`${file}: contains forbidden <script> tag`);
    if (/:hover\b/i.test(content)) errors.push(`${file}: contains forbidden :hover rule`);

    const withoutNs = content
      .replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '')
      .replace(/xmlns:xlink="http:\/\/www\.w3\.org\/1999\/xlink"/g, '');
    if (/https?:\/\//i.test(withoutNs)) {
      errors.push(`${file}: contains external URL reference`);
    }
  }

  const readme = await fs.readFile(README_PATH, 'utf8');
  if (!readme.includes('<picture>')) errors.push('README.md: missing <picture> tags');
  if (!readme.includes('prefers-color-scheme: dark')) errors.push('README.md: missing prefers-color-scheme dark source');
  if (!readme.includes('width="100%"')) errors.push('README.md: missing width="100%"');
  if (!readme.includes('width="49%"')) errors.push('README.md: missing width="49%"');
  if (!readme.includes('width="23%"')) errors.push('README.md: missing width="23%"');

  const imgTags = readme.match(/<img\b[^>]*>/g) || [];
  let decorativeCount = 0;
  for (const tag of imgTags) {
    const isDivider = /src="\.\/profile\/cards\/divider-\d+-(light|dark)\.svg"/i.test(tag);
    if (isDivider) {
      if (!/\balt=""/i.test(tag)) {
        errors.push(`README.md: divider <img> should use alt="": ${tag}`);
      }
      decorativeCount += 1;
    } else if (!/\balt="[^"]+"/i.test(tag)) {
      errors.push(`README.md: content <img> missing descriptive alt text: ${tag}`);
    }
  }

  if (errors.length > 0) {
    console.error('Validation FAILED:');
    for (const e of errors) console.error(' -', e);
    process.exit(1);
  }

  console.log(`Validation PASSED: ${files.length} SVGs (${(totalBytes / 1024).toFixed(1)} KB total), ${imgTags.length} README images (${imgTags.length - decorativeCount} content with alt text, ${decorativeCount} decorative dividers).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
