/**
 * 生成单个 UUID v4
 * @returns {string}
 */
function createUuidV4() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  let bytes = new Uint8Array(16);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  let hex = Array.prototype.map
    .call(bytes, function (b) {
      return ('0' + b.toString(16)).slice(-2);
    })
    .join('');
  return (
    hex.slice(0, 8) +
    '-' +
    hex.slice(8, 12) +
    '-' +
    hex.slice(12, 16) +
    '-' +
    hex.slice(16, 20) +
    '-' +
    hex.slice(20)
  );
}

/**
 * 按格式转换 UUID
 * @param {string} uuid 标准 UUID
 * @param {string} format 输出格式
 * @returns {string}
 */
function formatUuid(uuid, format) {
  switch (format) {
    case 'upper':
      return uuid.toUpperCase();
    case 'nodash':
      return uuid.replace(/-/g, '');
    case 'upper_nodash':
      return uuid.replace(/-/g, '').toUpperCase();
    default:
      return uuid;
  }
}

function generateUuid() {
  let count = parseInt(document.getElementById('uuid_count').value, 10) || 1;
  if (count < 1) {
    count = 1;
  }
  if (count > 200) {
    count = 200;
  }
  let format = document.getElementById('uuid_format').value;
  let list = [];
  for (let i = 0; i < count; i++) {
    list.push(formatUuid(createUuidV4(), format));
  }
  document.getElementById('uuid_output').value = list.join('\n');
}

function copyUuid() {
  let output = document.getElementById('uuid_output');
  if (!output.value) {
    return;
  }
  output.select();
  document.execCommand('copy');
  alert('复制成功');
}

function clearUuid() {
  document.getElementById('uuid_output').value = '';
}

generateUuid();
