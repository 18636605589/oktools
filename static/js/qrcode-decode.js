/**
 * 从图片文件解码二维码
 * @param {File} file 图片文件
 */
function decodeQrFromFile(file) {
  if (!file || !file.type || file.type.indexOf('image/') !== 0) {
    alert('请选择图片文件');
    return;
  }
  let reader = new FileReader();
  reader.onload = function () {
    let img = new Image();
    img.onload = function () {
      showPreview(img.src);
      decodeQrImage(img);
    };
    img.onerror = function () {
      alert('图片读取失败');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

/**
 * @param {HTMLImageElement} img 已加载图片
 */
function decodeQrImage(img) {
  let canvas = document.createElement('canvas');
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  canvas.width = width;
  canvas.height = height;
  let ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);
  let imageData = ctx.getImageData(0, 0, width, height);
  if (typeof jsQR !== 'function') {
    alert('二维码库未加载');
    return;
  }
  let code = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth'
  });
  let result = document.getElementById('qr_result');
  if (code && code.data) {
    result.value = code.data;
  } else {
    result.value = '';
    alert('未识别到二维码，请换一张更清晰的图片');
  }
}

function showPreview(src) {
  let tip = document.getElementById('preview_tip');
  let img = document.getElementById('preview_img');
  tip.style.display = 'none';
  img.style.display = 'block';
  img.src = src;
}

function onQrFile(event) {
  let file = event.target.files && event.target.files[0];
  decodeQrFromFile(file);
}

function copyQrResult() {
  let result = document.getElementById('qr_result');
  if (!result.value) {
    return;
  }
  result.select();
  document.execCommand('copy');
  alert('复制成功');
}

function clearQrDecode() {
  document.getElementById('qr_file').value = '';
  document.getElementById('qr_result').value = '';
  document.getElementById('preview_tip').style.display = 'block';
  let img = document.getElementById('preview_img');
  img.style.display = 'none';
  img.removeAttribute('src');
}

(function initDrop() {
  let wrap = document.getElementById('preview_wrap');
  if (!wrap) {
    return;
  }
  wrap.addEventListener('dragover', function (e) {
    e.preventDefault();
  });
  wrap.addEventListener('drop', function (e) {
    e.preventDefault();
    let file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    decodeQrFromFile(file);
  });
})();
