var SQL_KEYWORDS = [
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'LIKE',
  'BETWEEN', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS', 'ON',
  'AS', 'ORDER', 'BY', 'GROUP', 'HAVING', 'LIMIT', 'OFFSET', 'UNION', 'ALL',
  'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE',
  'ALTER', 'DROP', 'INDEX', 'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'UNIQUE',
  'DEFAULT', 'AUTO_INCREMENT', 'COMMENT', 'ENGINE', 'CHARSET', 'COLLATE',
  'DISTINCT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'ASC', 'DESC', 'EXISTS',
  'WITH', 'RECURSIVE', 'OVER', 'PARTITION', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX'
];

var BREAK_BEFORE = {
  SELECT: true,
  FROM: true,
  WHERE: true,
  AND: true,
  OR: true,
  JOIN: true,
  LEFT: true,
  RIGHT: true,
  INNER: true,
  OUTER: true,
  FULL: true,
  CROSS: true,
  ON: true,
  GROUP: true,
  HAVING: true,
  ORDER: true,
  LIMIT: true,
  OFFSET: true,
  UNION: true,
  SET: true,
  VALUES: true,
  WHEN: true,
  ELSE: true,
  END: true
};

/**
 * 将 SQL 拆成字符串/注释/普通片段
 * @param {string} sql 原始 SQL
 * @returns {string[]}
 */
function tokenizeSql(sql) {
  let tokens = [];
  let i = 0;
  while (i < sql.length) {
    let ch = sql[i];
    if (ch === '\'' || ch === '"' || ch === '`') {
      let quote = ch;
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === '\\') {
          j += 2;
          continue;
        }
        if (sql[j] === quote) {
          if (quote === '\'' && sql[j + 1] === '\'') {
            j += 2;
            continue;
          }
          j++;
          break;
        }
        j++;
      }
      tokens.push(sql.slice(i, j));
      i = j;
      continue;
    }
    if (ch === '-' && sql[i + 1] === '-') {
      let j = i + 2;
      while (j < sql.length && sql[j] !== '\n') {
        j++;
      }
      tokens.push(sql.slice(i, j));
      i = j;
      continue;
    }
    if (ch === '/' && sql[i + 1] === '*') {
      let j = i + 2;
      while (j < sql.length - 1 && !(sql[j] === '*' && sql[j + 1] === '/')) {
        j++;
      }
      j = Math.min(j + 2, sql.length);
      tokens.push(sql.slice(i, j));
      i = j;
      continue;
    }
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < sql.length && /\s/.test(sql[j])) {
        j++;
      }
      tokens.push(' ');
      i = j;
      continue;
    }
    if (/[(),;.]/.test(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    let j = i + 1;
    while (j < sql.length && !/[\s'"`(),;.\-]/.test(sql[j]) && !(sql[j] === '/' && sql[j + 1] === '*')) {
      j++;
    }
    tokens.push(sql.slice(i, j));
    i = j;
  }
  return tokens.filter(function (t) {
    return t.length > 0;
  });
}

function isKeyword(token) {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(token) && SQL_KEYWORDS.indexOf(token.toUpperCase()) >= 0;
}

/**
 * 美化 SQL
 * @param {string} sql 原始 SQL
 * @param {boolean} upperKeywords 是否大写关键字
 * @returns {string}
 */
function prettySql(sql, upperKeywords) {
  let tokens = tokenizeSql(sql.trim());
  let out = '';
  let indent = 0;
  let prev = '';

  tokens.forEach(function (token) {
    if (token === ' ') {
      if (out && !/\s$/.test(out) && out.slice(-1) !== '(') {
        out += ' ';
      }
      return;
    }

    let word = token;
    let upper = token.toUpperCase();
    if (isKeyword(token)) {
      word = upperKeywords ? upper : token.toLowerCase();
    }

    if (token === ')') {
      indent = Math.max(indent - 1, 0);
      out = out.replace(/\s+$/, '');
      out += '\n' + '  '.repeat(indent) + ')';
      prev = token;
      return;
    }

    if (BREAK_BEFORE[upper] && isKeyword(token) && out && !/\n$/.test(out)) {
      out = out.replace(/\s+$/, '');
      out += '\n' + '  '.repeat(indent) + word;
      prev = token;
      return;
    }

    if (token === ',') {
      out = out.replace(/\s+$/, '');
      out += ',\n' + '  '.repeat(indent);
      prev = token;
      return;
    }

    if (token === '(') {
      out = out.replace(/\s+$/, '');
      out += ' (\n';
      indent++;
      out += '  '.repeat(indent);
      prev = token;
      return;
    }

    if (token === ';') {
      out = out.replace(/\s+$/, '');
      out += ';\n';
      prev = token;
      return;
    }

    if (prev === ')' && !/^[),;]/.test(token)) {
      out += ' ';
    } else if (out && !/\s$/.test(out) && !/^[(),;.]/.test(token) && prev !== '.') {
      out += ' ';
    }

    out += word;
    prev = token;
  });

  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * 压缩 SQL
 * @param {string} sql 原始 SQL
 * @returns {string}
 */
function compressSql(sql) {
  let tokens = tokenizeSql(sql.trim());
  let out = '';
  tokens.forEach(function (token) {
    if (token === ' ') {
      if (out && !/[(\s.]$/.test(out)) {
        out += ' ';
      }
      return;
    }
    if (/^[),;.]/.test(token)) {
      out = out.replace(/\s+$/, '');
      out += token;
      return;
    }
    if (token === '(') {
      out = out.replace(/\s+$/, '');
      if (out && !/[(\s]$/.test(out)) {
        out += ' ';
      }
      out += '(';
      return;
    }
    if (out && !/[(\s.]$/.test(out)) {
      out += ' ';
    }
    out += token;
  });
  return out.trim();
}

function formatSql() {
  let input = document.getElementById('sql_input').value;
  if (!input.trim()) {
    return;
  }
  let upper = document.getElementById('sql_upper').checked;
  document.getElementById('sql_output').value = prettySql(input, upper);
}

function minifySql() {
  let input = document.getElementById('sql_input').value;
  if (!input.trim()) {
    return;
  }
  document.getElementById('sql_output').value = compressSql(input);
}

function copySql() {
  let output = document.getElementById('sql_output');
  if (!output.value) {
    return;
  }
  output.select();
  document.execCommand('copy');
  alert('复制成功');
}

function clearSql() {
  document.getElementById('sql_input').value = '';
  document.getElementById('sql_output').value = '';
}
