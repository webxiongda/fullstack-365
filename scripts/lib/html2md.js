// 把课程 theory 字段里的受限 HTML 转成 Markdown，供 365 天本地学习文件夹使用。
// 只处理课程数据里实际出现的标签：table / tr / th / td / p / b / code / pre / h4 / ul / ol / li / br / sup / sub。
// 重点：<pre> 里可能有未转义的 "<2" 这类文本，必须先保护起来，不能当标签删掉。
'use strict';

const FENCE = '\u0000F';
const TABLE = '\u0000T';
const LIST = '\u0000L';
const CODE = '\u0000C';

// HTML 实体解码；&amp; 放最后，避免二次解码
function decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#96;/g, '`')
    .replace(/&#36;/g, '$')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

// 生成 Markdown 行内代码；内容里本身有反引号时用更长的围栏
function codeSpan(text) {
  const s = String(text).replace(/\s+/g, ' ').trim();
  const longest = Math.max(0, ...(s.match(/`+/g) || []).map(x => x.length));
  const fence = '`'.repeat(longest + 1);
  const pad = s.startsWith('`') || s.endsWith('`') ? ' ' : '';
  return fence + pad + s + pad + fence;
}

// 行内 HTML → Markdown 行内文本。table 模式下转义竖线，避免破坏表格列。
function inline(html, { table = false } = {}) {
  const codes = [];
  let s = String(html).replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, body) => {
    codes.push(decodeEntities(body.replace(/<[^>]+>/g, '')));
    return CODE + (codes.length - 1) + CODE;
  });
  s = s.replace(/<br\s*\/?>/gi, ' ');
  s = s.replace(/<\/?(b|strong)\b[^>]*>/gi, '**');
  s = s.replace(/<sup\b[^>]*>/gi, '<sup>').replace(/<\/sup>/gi, '</sup>');
  s = s.replace(/<sub\b[^>]*>/gi, '<sub>').replace(/<\/sub>/gi, '</sub>');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeEntities(s);
  s = s.replace(new RegExp(CODE + '(\\d+)' + CODE, 'g'), (_, i) => codeSpan(codes[+i]));
  s = s.replace(/\s+/g, ' ').trim();
  if (table) s = s.replace(/\|/g, '\\|');
  return s;
}

// 行内内容里真正能安全使用的代码围栏
function fenceFor(code) {
  const runs = (String(code).match(/`{3,}/g) || []).map(x => x.length);
  return '`'.repeat(Math.max(3, ...runs.map(n => n + 1)));
}

function codeBlock(code, lang = '') {
  const fence = fenceFor(code);
  return `${fence}${lang}\n${String(code).replace(/\s+$/, '')}\n${fence}`;
}

// 表格 → Markdown 表格。colspan 用空单元格补齐，保证列数一致。
function tableToMarkdown(body) {
  const rowHtml = [...String(body).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => m[1]);
  if (!rowHtml.length) return '';
  const rows = rowHtml.map((row, rowIndex) => {
    const cells = [];
    for (const m of row.matchAll(/<(th|td)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
      const span = Number((m[2].match(/colspan\s*=\s*["']?(\d+)/i) || [])[1] || 1);
      cells.push(inline(m[3], { table: true }));
      for (let i = 1; i < span; i++) cells.push('');
    }
    return { cells, th: rowIndex === 0 && /<th\b/i.test(row) };
  });
  const width = Math.max(...rows.map(r => r.cells.length));
  if (!width) return '';
  const pad = r => [...r, ...Array(width - r.length).fill('')];
  const first = rows[0];
  const header = first.th ? pad(first.cells) : Array(width).fill('');
  const bodyRows = first.th ? rows.slice(1) : rows;
  const line = cells => '| ' + pad(cells).join(' | ') + ' |';
  const out = [line(header), '| ' + Array(width).fill('---').join(' | ') + ' |'];
  for (const r of bodyRows) out.push(line(r.cells));
  return out.join('\n');
}

// 递归转换列表：先处理最内层，再把子列表缩进 2 格嵌进父项。
function listsToMarkdown(input) {
  const store = [];
  let s = input;
  let guard = 0;
  const anyList = /<(ul|ol)\b[^>]*>/i;
  const innerList = /<(ul|ol)\b[^>]*>((?:(?!<(?:ul|ol)\b)[\s\S])*?)<\/\1>/i;
  while (anyList.test(s) && guard++ < 2000) {
    const before = s;
    s = s.replace(innerList, (_, tag, inner) => {
      const items = inner.split(/<li\b[^>]*>/i).slice(1);
      const lines = [];
      items.forEach((raw, index) => {
        const children = [];
        let body = raw.replace(/<\/li>[\s\S]*$/i, '');
        body = body.replace(new RegExp(LIST + '(\\d+)' + LIST, 'g'), (_, i) => {
          children.push(Number(i));
          return '';
        });
        const text = inline(body);
        const marker = tag.toLowerCase() === 'ol' ? `${index + 1}. ` : '- ';
        if (text) lines.push(marker + text);
        for (const child of children) for (const l of store[child]) lines.push('  ' + l);
      });
      store.push(lines);
      return `\n\n${LIST}${store.length - 1}${LIST}\n\n`;
    });
    if (s === before) break;
  }
  s = s.replace(new RegExp(LIST + '(\\d+)' + LIST, 'g'), (_, i) =>
    `\n\n${store[Number(i)].join('\n')}\n\n`);
  return s;
}

// 主入口：课程 theory / task 的 HTML → Markdown
function htmlToMarkdown(html) {
  const blocks = [];
  const keep = md => {
    blocks.push(md);
    return `\n\n${'\u0000B'}${blocks.length - 1}${'\u0000B'}\n\n`;
  };

  let s = String(html || '');

  // 1. 先保护 <pre>，里面可能有 "<2" 这种会被误判成标签的文本
  s = s.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_, body) =>
    keep(codeBlock(decodeEntities(body).replace(/\r/g, ''))));

  // 2. 保护表格
  s = s.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, body) =>
    keep(tableToMarkdown(body)));

  // 3. 标题
  s = s.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, body) =>
    `\n\n${'#'.repeat(Number(level))} ${inline(body)}\n\n`);

  // 4. 列表（递归）
  s = listsToMarkdown(s);

  // 5. 段落与换行
  s = s.replace(/<p\b[^>]*>/gi, '\n\n').replace(/<\/p>/gi, '\n\n');
  s = s.replace(/<br\s*\/?>/gi, '  \n');

  // 6. 剩余行内标签
  s = s.replace(/<\/?(b|strong)\b[^>]*>/gi, '**');
  s = s.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, body) => codeSpan(decodeEntities(body)));
  s = s.replace(/<sup\b[^>]*>/gi, '<sup>').replace(/<\/sup>/gi, '</sup>');
  s = s.replace(/<sub\b[^>]*>/gi, '<sub>').replace(/<\/sub>/gi, '</sub>');

  // 7. 去掉其他标签（课程数据里不应再有；有也当排版处理）
  s = s.replace(/<[^>]+>/g, '');
  s = decodeEntities(s);

  // 8. 还原代码块 / 表格占位
  s = s.replace(/\n*\u0000B(\d+)\u0000B\n*/g, (_, i) => `\n\n${blocks[+i]}\n\n`);

  // 9. 统一空行：代码块 / 表格前后留一空行，最多连续两个换行
  s = s
    .split('\n')
    .map(l => l.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return s;
}

// 正文里像 <T>、<untrusted> 这种技术写法，Markdown 会当成 HTML 标签吞掉。
// 代码块和行内代码不动；其余不在白名单里的尖括号用行内代码包起来。
function escapeLiteralAngles(md) {
  return String(md)
    .split(/(```[\s\S]*?```)/g)
    .map((part, i) => {
      if (i % 2 === 1) return part;
      return part
        .split(/(`+[^`\n]*`+)/g)
        .map((seg, j) => {
          if (j % 2 === 1) return seg;
          return seg.replace(/<(\/?)([A-Za-z][\w-]*)([^>]*)>/g, (m, _slash, tag) =>
            ['sup', 'sub', 'br'].includes(String(tag).toLowerCase()) ? m : codeSpan(m));
        })
        .join('');
    })
    .join('');
}

const convert = htmlToMarkdown;

module.exports = {
  htmlToMarkdown: html => escapeLiteralAngles(convert(html)),
  htmlToMarkdownRaw: convert,
  inline,
  codeSpan,
  codeBlock,
  decodeEntities,
};
