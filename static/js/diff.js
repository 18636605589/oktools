/**
 * 按行计算 LCS 并生成 diff 结果
 * @param {string[]} leftLines 左侧行
 * @param {string[]} rightLines 右侧行
 * @returns {{type:string,text:string}[]}
 */
function buildLineDiff(leftLines, rightLines) {
  let m = leftLines.length;
  let n = rightLines.length;
  let dp = [];
  for (let i = 0; i <= m; i++) {
    dp[i] = new Array(n + 1).fill(0);
  }
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (leftLines[i - 1] === rightLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  let result = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && leftLines[i - 1] === rightLines[j - 1]) {
      result.push({ type: 'same', text: leftLines[i - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      result.push({ type: 'add', text: rightLines[j - 1] });
      j--;
    } else {
      result.push({ type: 'del', text: leftLines[i - 1] });
      i--;
    }
  }
  result.reverse();
  return result;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function runDiff() {
  let left = document.getElementById('diff_left').value.split(/\r?\n/);
  let right = document.getElementById('diff_right').value.split(/\r?\n/);
  let rows = buildLineDiff(left, right);
  let html = rows
    .map(function (row) {
      if (row.type === 'add') {
        return '<div class="diff-add">+ ' + escapeHtml(row.text) + '</div>';
      }
      if (row.type === 'del') {
        return '<div class="diff-del">- ' + escapeHtml(row.text) + '</div>';
      }
      return '<div class="diff-same">  ' + escapeHtml(row.text) + '</div>';
    })
    .join('');
  document.getElementById('diff_result').innerHTML = html || '<div class="diff-same">(空)</div>';
}

function swapDiff() {
  let left = document.getElementById('diff_left');
  let right = document.getElementById('diff_right');
  let tmp = left.value;
  left.value = right.value;
  right.value = tmp;
}

function clearDiff() {
  document.getElementById('diff_left').value = '';
  document.getElementById('diff_right').value = '';
  document.getElementById('diff_result').textContent = '点击「对比」查看差异';
}
