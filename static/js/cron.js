/**
 * 解析单个 cron 字段为合法取值集合
 * @param {string} field 字段文本
 * @param {number} min 最小值
 * @param {number} max 最大值
 * @returns {Set<number>}
 */
function parseCronField(field, min, max) {
  let values = new Set();
  field.split(',').forEach(function (part) {
    part = part.trim();
    if (!part) {
      return;
    }
    let step = 1;
    let rangePart = part;
    if (part.indexOf('/') >= 0) {
      let pieces = part.split('/');
      rangePart = pieces[0];
      step = parseInt(pieces[1], 10);
      if (!step || step < 1) {
        throw new Error('步长无效: ' + part);
      }
    }
    let start = min;
    let end = max;
    if (rangePart === '*') {
      start = min;
      end = max;
    } else if (rangePart.indexOf('-') >= 0) {
      let bounds = rangePart.split('-');
      start = parseInt(bounds[0], 10);
      end = parseInt(bounds[1], 10);
    } else {
      start = parseInt(rangePart, 10);
      end = start;
    }
    if (isNaN(start) || isNaN(end) || start < min || end > max || start > end) {
      throw new Error('字段取值无效: ' + part);
    }
    for (let i = start; i <= end; i += step) {
      values.add(i);
    }
  });
  return values;
}

/**
 * 解析完整 cron 表达式
 * @param {string} expr 五段表达式
 * @returns {{minute:Set<number>,hour:Set<number>,day:Set<number>,month:Set<number>,weekday:Set<number>}}
 */
function parseCronExpr(expr) {
  let parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) {
    throw new Error('请输入 5 段 Cron：分 时 日 月 周');
  }
  let weekday = parseCronField(parts[4], 0, 7);
  if (weekday.has(7)) {
    weekday.add(0);
    weekday.delete(7);
  }
  return {
    minute: parseCronField(parts[0], 0, 59),
    hour: parseCronField(parts[1], 0, 23),
    day: parseCronField(parts[2], 1, 31),
    month: parseCronField(parts[3], 1, 12),
    weekday: weekday,
  };
}

function matchCron(date, cron) {
  return (
    cron.minute.has(date.getMinutes()) &&
    cron.hour.has(date.getHours()) &&
    cron.day.has(date.getDate()) &&
    cron.month.has(date.getMonth() + 1) &&
    cron.weekday.has(date.getDay())
  );
}

/**
 * 计算接下来若干次执行时间
 * @param {object} cron 解析后的 cron
 * @param {number} count 次数
 * @returns {Date[]}
 */
function nextCronTimes(cron, count) {
  let result = [];
  let cursor = new Date();
  cursor.setSeconds(0, 0);
  cursor = new Date(cursor.getTime() + 60000);
  let guard = 0;
  while (result.length < count && guard < 366 * 24 * 60) {
    if (matchCron(cursor, cron)) {
      result.push(new Date(cursor.getTime()));
    }
    cursor = new Date(cursor.getTime() + 60000);
    guard++;
  }
  return result;
}

function describeCron(expr) {
  return '表达式: ' + expr + '（按本地时区计算）';
}

function fillSample(expr) {
  document.getElementById('cron_input').value = expr;
  parseCron();
}

function parseCron() {
  let expr = document.getElementById('cron_input').value.trim();
  let desc = document.getElementById('cron_desc');
  let tbody = document.getElementById('cron_next');
  try {
    let cron = parseCronExpr(expr);
    desc.textContent = describeCron(expr);
    let times = nextCronTimes(cron, 10);
    if (!times.length) {
      tbody.innerHTML = '<tr><td colspan="2">未找到匹配时间，请检查表达式</td></tr>';
      return;
    }
    tbody.innerHTML = times
      .map(function (t, idx) {
        return '<tr><td>' + (idx + 1) + '</td><td>' + t.toLocaleString() + '</td></tr>';
      })
      .join('');
  } catch (e) {
    desc.textContent = '';
    tbody.innerHTML = '<tr><td colspan="2">' + e.message + '</td></tr>';
  }
}

parseCron();
