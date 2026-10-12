/**
 * 统计文本长度并计算 MD5
 */
function calcLengthAndMd5() {
  let text = document.getElementById('length_input').value;
  let chars = Array.from(text).length;
  let utf16 = text.length;
  let bytes = new TextEncoder().encode(text).length;
  let lines = text === '' ? 0 : text.split(/\r\n|\r|\n/).length;
  let noSpace = Array.from(text.replace(/\s/g, '')).length;
  let md5 = text === '' ? '' : CryptoJS.MD5(text).toString();

  document.getElementById('stat_chars').textContent = String(chars);
  document.getElementById('stat_utf16').textContent = String(utf16);
  document.getElementById('stat_bytes').textContent = String(bytes);
  document.getElementById('stat_lines').textContent = String(lines);
  document.getElementById('stat_nospace').textContent = String(noSpace);
  document.getElementById('stat_md5').textContent = md5;
  document.getElementById('stat_md5_upper').textContent = md5.toUpperCase();
}

function copyMd5() {
  let md5 = document.getElementById('stat_md5').textContent;
  if (!md5) {
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(md5).then(function () {
      alert('复制成功');
    });
    return;
  }
  let input = document.createElement('textarea');
  input.value = md5;
  document.body.appendChild(input);
  input.select();
  document.execCommand('copy');
  document.body.removeChild(input);
  alert('复制成功');
}

function clearLengthMd5() {
  document.getElementById('length_input').value = '';
  calcLengthAndMd5();
}

document.getElementById('length_input').addEventListener('input', calcLengthAndMd5);
calcLengthAndMd5();
