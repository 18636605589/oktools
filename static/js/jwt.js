/**
 * Base64URL 解码为 UTF-8 字符串
 * @param {string} input Base64URL 文本
 * @returns {string}
 */
function base64UrlDecode(input) {
  let str = input.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) {
    str += '=';
  }
  try {
    return decodeURIComponent(
      Array.prototype.map
        .call(atob(str), function (c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        })
        .join('')
    );
  } catch (e) {
    return atob(str);
  }
}

/**
 * UTF-8 字符串编码为 Base64URL
 * @param {string} input 原始字符串
 * @returns {string}
 */
function base64UrlEncode(input) {
  let bytes = encodeURIComponent(input).replace(/%([0-9A-F]{2})/g, function (_, p1) {
    return String.fromCharCode('0x' + p1);
  });
  return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function prettyJson(text) {
  return JSON.stringify(JSON.parse(text), null, 2);
}

function formatExp(payload) {
  let tips = [];
  if (typeof payload.iat === 'number') {
    tips.push('iat: ' + new Date(payload.iat * 1000).toLocaleString());
  }
  if (typeof payload.nbf === 'number') {
    tips.push('nbf: ' + new Date(payload.nbf * 1000).toLocaleString());
  }
  if (typeof payload.exp === 'number') {
    let expDate = new Date(payload.exp * 1000);
    let now = Date.now();
    tips.push('exp: ' + expDate.toLocaleString() + (expDate.getTime() < now ? ' (已过期)' : ' (未过期)'));
  }
  return tips.join(' | ');
}

function decodeJwt() {
  let token = document.getElementById('jwt_input').value.trim();
  let meta = document.getElementById('jwt_meta');
  if (!token) {
    alert('请输入 JWT');
    return;
  }
  let parts = token.split('.');
  if (parts.length < 2) {
    alert('JWT 格式错误');
    return;
  }
  try {
    let headerText = base64UrlDecode(parts[0]);
    let payloadText = base64UrlDecode(parts[1]);
    document.getElementById('jwt_header').value = prettyJson(headerText);
    document.getElementById('jwt_payload').value = prettyJson(payloadText);
    meta.textContent = formatExp(JSON.parse(payloadText));
  } catch (e) {
    alert('解码失败: ' + e.message);
  }
}

function clearDecode() {
  document.getElementById('jwt_input').value = '';
  document.getElementById('jwt_header').value = '';
  document.getElementById('jwt_payload').value = '';
  document.getElementById('jwt_meta').textContent = '';
}

function encodeJwt() {
  try {
    let header = prettyJson(document.getElementById('encode_header').value);
    let payload = prettyJson(document.getElementById('encode_payload').value);
    document.getElementById('encode_header').value = header;
    document.getElementById('encode_payload').value = payload;
    let token = base64UrlEncode(header) + '.' + base64UrlEncode(payload) + '.';
    document.getElementById('encode_output').value = token;
  } catch (e) {
    alert('编码失败，请检查 JSON: ' + e.message);
  }
}
