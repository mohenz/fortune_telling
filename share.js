const title = '2027 정미년 사주운세';
const brand = '등불을 든 붉은 양';
const filename = '2027-정미년-운세.png';
const sheepUrl = new URL('./sheep.webp', import.meta.url);

function lineWrap(context, text, width) {
  const lines = [];
  let line = '';

  for (const word of text.trim().split(/\s+/)) {
    const combined = line ? `${line} ${word}` : word;
    if (context.measureText(combined).width <= width) {
      line = combined;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (line && context.measureText(line + character).width > width) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }

  if (line) lines.push(line);
  return lines;
}

async function makeCard(headline) {
  const illustration = new Image();
  illustration.src = sheepUrl.href;
  await illustration.decode();

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');

  const background = context.createLinearGradient(0, 0, 0, 1350);
  background.addColorStop(0, '#4A0F14');
  background.addColorStop(1, '#290A0E');
  context.fillStyle = background;
  context.fillRect(0, 0, 1080, 1350);
  context.strokeStyle = '#B18041';
  context.lineWidth = 3;
  context.strokeRect(41.5, 41.5, 997, 1267);
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  context.fillStyle = '#FFC857';
  context.font = 'bold 44px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  context.fillText('2027 정미년 · 올해의 한마디', 540, 160);

  const artWidth = 850;
  const artHeight = artWidth * illustration.naturalHeight / illustration.naturalWidth;
  const artTop = 218;
  context.save();
  context.beginPath();
  context.rect(115, artTop, artWidth, artHeight);
  context.clip();
  context.drawImage(illustration, 115, artTop, artWidth, artHeight);
  context.restore();

  context.fillStyle = '#FFF9ED';
  let fontSize = 80;
  let lines;
  do {
    context.font = `bold ${fontSize}px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
    lines = lineWrap(context, headline, 810);
    if (lines.length * fontSize * 1.2 <= 340) break;
    fontSize -= 4;
  } while (fontSize >= 24);
  const spacing = fontSize * 1.2;
  const firstLine = 930 - (lines.length - 1) * spacing / 2;
  lines.forEach((line, index) => context.fillText(line, 540, firstLine + index * spacing, 810));

  context.fillStyle = '#FFC857';
  context.fillRect(496, 1140, 88, 3);
  context.font = '38px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  context.fillText(brand, 540, 1212);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((image) => {
      if (image) resolve(image);
      else reject(new Error('PNG encoding failed'));
    }, 'image/png');
  });
  return {
    file: new File([blob], filename, { type: 'image/png' }),
    preview: canvas.toDataURL('image/png'),
  };
}

async function copyLink(url, manualInput) {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    manualInput.hidden = false;
    manualInput.focus();
    manualInput.select();
    return false;
  }
}

export function renderShare(container, { fortune, onBack }) {
  const siteUrl = new URL(location.href);
  siteUrl.search = '';
  siteUrl.hash = '';
  const previewUrl = new URL('share-preview.png', siteUrl);
  const canShareLinks = typeof navigator.share === 'function';
  container.innerHTML = `
    <div class="share-screen">
      <button type="button" class="share-back" data-share-back>← 운세로 돌아가기</button>
      <h1 tabindex="-1">가족과 지인에게 보내기</h1>
      <section class="share-section" aria-labelledby="share-card-heading">
        <h2 id="share-card-heading">운세 카드 미리보기</h2>
        <div class="share-card-frame">
          <p data-card-placeholder role="status">카드를 준비하고 있어요.</p>
          <img data-card-image width="1080" height="1350" hidden>
        </div>
        <button type="button" class="share-button share-button-primary" data-share-card disabled>카드 보내기</button>
        <a class="share-button share-button-secondary" data-save-card download="${filename}" hidden>이미지 저장</a>
        <p class="share-status" role="status" data-card-status></p>
      </section>
      <section class="share-section share-link-section" aria-labelledby="share-link-heading">
        <h2 id="share-link-heading">대화방 링크 미리보기</h2>
        <figure class="share-site-preview">
          <img data-site-preview width="1200" height="630" alt="등불을 든 붉은 양">
          <figcaption>2027 정미년 무료 사주운세</figcaption>
        </figure>
        <button type="button" class="share-button share-button-secondary" data-share-link></button>
        <p class="share-status" role="status" data-link-status></p>
        <input type="url" class="share-manual-link" data-manual-link aria-label="복사할 사이트 주소" readonly hidden>
      </section>
    </div>
  `;

  const view = container.querySelector('.share-screen');
  const cardImage = view.querySelector('[data-card-image]');
  const cardPlaceholder = view.querySelector('[data-card-placeholder]');
  const cardButton = view.querySelector('[data-share-card]');
  const saveButton = view.querySelector('[data-save-card]');
  const cardStatus = view.querySelector('[data-card-status]');
  const linkButton = view.querySelector('[data-share-link]');
  const linkStatus = view.querySelector('[data-link-status]');
  const manualLink = view.querySelector('[data-manual-link]');
  view.querySelector('[data-site-preview]').src = previewUrl.href;
  view.querySelector('[data-share-back]').addEventListener('click', onBack);
  linkButton.textContent = canShareLinks ? '사이트 링크 보내기' : '사이트 링크 복사';
  manualLink.value = siteUrl.href;

  linkButton.addEventListener('click', async () => {
    if (canShareLinks) {
      try {
        await navigator.share({ title, url: siteUrl.href });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }

    const copied = await copyLink(siteUrl.href, manualLink);
    linkStatus.textContent = copied ? '링크를 복사했어요.' : '아래 주소를 직접 복사해 주세요.';
    if (copied) manualLink.hidden = true;
  });

  const headline = fortune.headline;
  makeCard(headline).then(({ file, preview }) => {
    if (!container.contains(view)) return;
    cardImage.alt = `2027 정미년 올해의 한마디 · ${headline}`;
    cardImage.src = preview;
    cardImage.hidden = false;
    cardPlaceholder.hidden = true;
    saveButton.href = preview;
    saveButton.hidden = false;
    const cardShareData = { files: [file] };
    if (!canShareLinks || !navigator.canShare?.(cardShareData)) {
      cardButton.hidden = true;
      cardStatus.textContent = '이미지를 길게 눌러 저장할 수 있어요.';
      return;
    }

    cardButton.disabled = false;
    cardButton.addEventListener('click', async () => {
      try {
        await navigator.share(cardShareData);
      } catch (error) {
        if (error.name !== 'AbortError') cardStatus.textContent = '이미지를 길게 눌러 저장할 수 있어요.';
      }
    });
  }).catch(() => {
    cardPlaceholder.textContent = '카드를 만들지 못했어요. 운세 화면에서 보내기를 다시 눌러 주세요.';
    cardButton.hidden = true;
  });

  return () => view.remove();
}
