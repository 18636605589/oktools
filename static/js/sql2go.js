/**
 * 去掉标识符引号
 * @param {string} name 原始名称
 * @returns {string}
 */
function stripIdent(name) {
  return String(name || '').replace(/^[`"'\[\]]+|[`"'\[\]]+$/g, '');
}

/**
 * snake_case 转 PascalCase
 * @param {string} name 列名/表名
 * @returns {string}
 */
function toPascalCase(name) {
  return stripIdent(name)
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map(function (part) {
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join('');
}

/**
 * SQL 类型映射到 Go 类型
 * @param {string} sqlType SQL 类型文本
 * @param {boolean} nullable 是否可空
 * @returns {string}
 */
function mapSqlTypeToGo(sqlType, nullable) {
  let type = String(sqlType || '').toLowerCase().trim();
  let base = type.replace(/\s+unsigned$/, '').replace(/\(.*\)/, '').trim();
  let goType = 'string';

  if (/^tinyint\s*\(\s*1\s*\)$/.test(type) || base === 'boolean' || base === 'bool') {
    goType = 'bool';
  } else if (
    base === 'tinyint' ||
    base === 'smallint' ||
    base === 'mediumint' ||
    base === 'int' ||
    base === 'integer' ||
    base === 'year'
  ) {
    goType = /unsigned/.test(type) ? 'uint' : 'int';
  } else if (base === 'bigint') {
    goType = /unsigned/.test(type) ? 'uint64' : 'int64';
  } else if (base === 'float') {
    goType = 'float32';
  } else if (base === 'double' || base === 'real' || base === 'decimal' || base === 'numeric') {
    goType = 'float64';
  } else if (
    base === 'date' ||
    base === 'datetime' ||
    base === 'timestamp' ||
    base === 'time'
  ) {
    goType = 'time.Time';
  } else if (
    base === 'binary' ||
    base === 'varbinary' ||
    base === 'blob' ||
    base === 'tinyblob' ||
    base === 'mediumblob' ||
    base === 'longblob'
  ) {
    goType = '[]byte';
  } else if (base === 'json') {
    goType = 'string';
  }

  if (nullable && goType !== '[]byte') {
    if (goType === 'time.Time') {
      return '*time.Time';
    }
    return '*' + goType;
  }
  return goType;
}

function extractComment(line) {
  let match = line.match(/comment\s+['"]([^'"]*)['"]/i);
  return match ? match[1] : '';
}

function isConstraintLine(line) {
  return /^(primary|unique|key|index|constraint|foreign|fulltext|spatial)\b/i.test(line.trim());
}

/**
 * 解析 CREATE TABLE
 * @param {string} ddl DDL 文本
 * @returns {{table:string,columns:Array<{name:string,type:string,nullable:boolean,comment:string}>}}
 */
function parseCreateTable(ddl) {
  let text = ddl.trim();
  let header = text.match(/create\s+table\s+(?:if\s+not\s+exists\s+)?([^\s(]+)\s*\(/i);
  if (!header) {
    throw new Error('未识别到 CREATE TABLE 语句');
  }
  let table = stripIdent(header[1]);
  let start = text.indexOf('(', header.index);
  let end = text.lastIndexOf(')');
  if (start < 0 || end <= start) {
    throw new Error('表定义括号不完整');
  }
  let body = text.slice(start + 1, end);
  let parts = [];
  let current = '';
  let depth = 0;
  let inStr = false;
  let quote = '';
  for (let i = 0; i < body.length; i++) {
    let ch = body[i];
    if (inStr) {
      current += ch;
      if (ch === '\\') {
        current += body[++i] || '';
        continue;
      }
      if (ch === quote) {
        inStr = false;
      }
      continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') {
      inStr = true;
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(') {
      depth++;
      current += ch;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(depth - 1, 0);
      current += ch;
      continue;
    }
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) {
    parts.push(current.trim());
  }

  let columns = [];
  parts.forEach(function (part) {
    if (!part || isConstraintLine(part)) {
      return;
    }
    let match = part.match(/^([`"'\[\-\w]+)\s+([a-zA-Z]+(?:\s*\([^)]*\))?(?:\s+unsigned)?)([\s\S]*)$/i);
    if (!match) {
      return;
    }
    let name = stripIdent(match[1]);
    let sqlType = match[2].trim();
    let rest = match[3] || '';
    let nullable = !/\bnot\s+null\b/i.test(rest);
    if (/\bprimary\s+key\b/i.test(rest)) {
      nullable = false;
    }
    columns.push({
      name: name,
      type: sqlType,
      nullable: nullable,
      comment: extractComment(rest)
    });
  });

  if (!columns.length) {
    throw new Error('未解析到字段，请检查 DDL');
  }
  return { table: table, columns: columns };
}

/**
 * 生成结构体标签
 * @param {string} colName 列名
 * @param {string} style 标签风格
 * @returns {string}
 */
function buildTags(colName, style) {
  let tags = [];
  if (style.indexOf('json') >= 0) {
    tags.push('json:"' + colName + '"');
  }
  if (style.indexOf('gorm') >= 0) {
    tags.push('gorm:"column:' + colName + '"');
  }
  if (style.indexOf('db') >= 0) {
    tags.push('db:"' + colName + '"');
  }
  return tags.length ? ' `' + tags.join(' ') + '`' : '';
}

/**
 * DDL 转 Go struct
 * @param {string} ddl SQL DDL
 * @param {string} tagStyle 标签风格
 * @param {boolean} withTableName 是否生成 TableName
 * @returns {string}
 */
function sqlToGo(ddl, tagStyle, withTableName) {
  let parsed = parseCreateTable(ddl);
  let structName = toPascalCase(parsed.table) || 'Table';
  let needTime = false;
  let lines = [];
  lines.push('type ' + structName + ' struct {');
  parsed.columns.forEach(function (col) {
    let field = toPascalCase(col.name) || 'Field';
    let goType = mapSqlTypeToGo(col.type, col.nullable);
    if (goType.indexOf('time.Time') >= 0) {
      needTime = true;
    }
    let comment = col.comment ? ' // ' + col.comment : '';
    lines.push('\t' + field + ' ' + goType + buildTags(col.name, tagStyle) + comment);
  });
  lines.push('}');
  if (withTableName) {
    lines.push('');
    lines.push('func (' + structName[0].toLowerCase() + ' *' + structName + ') TableName() string {');
    lines.push('\treturn "' + parsed.table + '"');
    lines.push('}');
  }
  let header = needTime ? 'import "time"\n\n' : '';
  return header + lines.join('\n') + '\n';
}

function convertSql2Go() {
  let ddl = document.getElementById('ddl_input').value;
  if (!ddl.trim()) {
    alert('请输入 CREATE TABLE 语句');
    return;
  }
  try {
    let style = document.getElementById('tag_style').value;
    let withTable = document.getElementById('with_table_name').checked;
    document.getElementById('go_output').value = sqlToGo(ddl, style, withTable);
  } catch (e) {
    alert(e.message || String(e));
  }
}

function copySql2Go() {
  let output = document.getElementById('go_output');
  if (!output.value) {
    return;
  }
  output.select();
  document.execCommand('copy');
  alert('复制成功');
}

function clearSql2Go() {
  document.getElementById('ddl_input').value = '';
  document.getElementById('go_output').value = '';
}

function fillSql2GoSample() {
  document.getElementById('ddl_input').value =
    'CREATE TABLE `user` (\n' +
    '  `id` bigint unsigned NOT NULL AUTO_INCREMENT COMMENT \'主键\',\n' +
    '  `name` varchar(64) NOT NULL DEFAULT \'\' COMMENT \'用户名\',\n' +
    '  `age` int DEFAULT NULL,\n' +
    '  `is_active` tinyint(1) NOT NULL DEFAULT 1,\n' +
    '  `balance` decimal(10,2) NOT NULL DEFAULT 0,\n' +
    '  `created_at` datetime NOT NULL,\n' +
    '  `updated_at` datetime DEFAULT NULL,\n' +
    '  PRIMARY KEY (`id`)\n' +
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;';
  convertSql2Go();
}
