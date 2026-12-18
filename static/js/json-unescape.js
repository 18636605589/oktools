/**
 * 解码文本中的 \\uXXXX
 * @param {string} input 原始文本
 * @returns {string}
 */
function decodeUnicodeEscapes(input) {
  let current = String(input || '');
  for (let i = 0; i < 4; i++) {
    const next = current.replace(/\\u([0-9a-fA-F]{4})/g, function (_, hex) {
      return String.fromCharCode(parseInt(hex, 16));
    });
    if (next === current) {
      break;
    }
    current = next;
  }
  return current;
}

/**
 * 解码文本中的 \\uXXXX 与常见转义字符
 * @param {string} input 原始文本
 * @returns {string}
 */
function decodeEscapes(input) {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    if (input[i] !== '\\') {
      out += input[i];
      continue;
    }
    const next = input[i + 1];
    if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(input.slice(i + 2, i + 6))) {
      out += String.fromCharCode(parseInt(input.slice(i + 2, i + 6), 16));
      i += 5;
      continue;
    }
    const map = {
      n: '\n',
      r: '\r',
      t: '\t',
      b: '\b',
      f: '\f',
      '"': '"',
      "'": "'",
      '\\': '\\',
      '/': '/',
    };
    if (Object.prototype.hasOwnProperty.call(map, next)) {
      out += map[next];
      i += 1;
      continue;
    }
    out += input[i];
  }
  return out;
}

/**
 * 判断文本是否像 JSON 对象或数组
 * @param {string} text 文本
 * @returns {boolean}
 */
function looksLikeJson(text) {
  const value = String(text || '').trim();
  return (
    (value.startsWith('{') && value.endsWith('}')) ||
    (value.startsWith('[') && value.endsWith(']'))
  );
}

/**
 * 从 start 位置匹配完整 JSON 对象或数组的结束下标
 * @param {string} text 文本
 * @param {number} start 起始下标
 * @returns {number}
 */
function matchJsonEnd(text, start) {
  const open = text[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === open) {
      depth++;
    } else if (ch === close) {
      depth--;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * 找出字符串中可解析的 JSON 对象或数组片段
 * @param {string} text 文本
 * @returns {{start:number,end:number,value:*}[]}
 */
function findJsonSpans(text) {
  const spans = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== '{' && ch !== '[') {
      continue;
    }
    const end = matchJsonEnd(text, i);
    if (end < 0) {
      continue;
    }
    const slice = text.slice(i, end + 1);
    try {
      const value = JSON.parse(slice);
      if (value && typeof value === 'object') {
        spans.push({ start: i, end: end + 1, value: transformValue(value) });
        i = end;
      }
    } catch (e) {
      // 片段不是合法 JSON 时继续向后扫描
    }
  }
  return spans;
}

/**
 * 递归处理对象、数组和字符串中的转义与 Unicode
 * @param {*} value 已解析的值
 * @returns {*}
 */
function transformValue(value) {
  if (Array.isArray(value)) {
    return value.map(transformValue);
  }
  if (value && typeof value === 'object') {
    const out = {};
    Object.keys(value).forEach(function (key) {
      out[key] = transformValue(value[key]);
    });
    return out;
  }
  if (typeof value !== 'string') {
    return value;
  }

  let text = decodeUnicodeEscapes(value);
  const trimmed = text.trim();
  if (looksLikeJson(trimmed)) {
    try {
      return transformValue(JSON.parse(trimmed));
    } catch (e) {
      // 整段不是 JSON 时，继续尝试提取其中的片段
    }
  }

  const spans = findJsonSpans(text);
  if (!spans.length) {
    return text;
  }
  if (spans.length === 1 && spans[0].start === 0 && spans[0].end === text.length) {
    return spans[0].value;
  }

  const parts = [];
  let cursor = 0;
  spans.forEach(function (span) {
    if (span.start > cursor) {
      parts.push(text.slice(cursor, span.start));
    }
    parts.push(span.value);
    cursor = span.end;
  });
  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }
  return parts;
}

/**
 * 去除 JSON 转义，并把 Unicode 转成中文后格式化
 * @param {string} raw 输入文本
 * @returns {{text: string, value: *}}
 */
function normalizeEscapedJson(raw) {
  let text = String(raw || '').trim();
  let lastError = null;

  for (let i = 0; i < 6; i++) {
    try {
      let parsed = JSON.parse(text);
      if (typeof parsed === 'string') {
        const inner = decodeUnicodeEscapes(parsed).trim();
        if (looksLikeJson(inner) || inner.indexOf('\\u') >= 0 || inner.indexOf('\\"') >= 0) {
          text = inner;
          continue;
        }
        parsed = inner;
      }
      const value = transformValue(parsed);
      return {
        text: typeof value === 'string' ? value : JSON.stringify(value, null, 2),
        value: value,
      };
    } catch (e) {
      lastError = e;
      const decoded = decodeEscapes(text);
      if (decoded === text) {
        break;
      }
      text = decoded.trim();
    }
  }

  throw lastError || new Error('输入不是有效的 JSON');
}
