import { node } from '../dom';
import type { Portrait } from '../generated/catalogue';

const terms = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'Public domain': 'https://creativecommons.org/publicdomain/mark/1.0/',
};

export function addPortrait(parent: HTMLElement, name: string, photo: Portrait, landscape: boolean) {
  const image = node('img');
  image.referrerPolicy = 'no-referrer';
  image.alt = name;
  // Only attach a successful image. A slow or failed host never blocks the credits.
  image.onload = () => {
    image.onload = null;
    const figure = node('figure');
    figure.className = landscape ? 'portrait act-photo' : 'portrait';
    const enlarge = node('button');
    enlarge.setAttribute('aria-label', 'Enlarge photo of ' + name);
    enlarge.append(image);
    const source = node('a', photo.creator);
    source.href = photo.source;
    const licence = node('a', photo.licence);
    licence.href = terms[photo.licence];
    const caption = node('figcaption');
    caption.append(source, ' · ', licence);
    figure.append(enlarge, caption);
    parent.prepend(figure);

    enlarge.onclick = () => {
      const dialog = node('dialog');
      dialog.className = 'portrait-view';
      dialog.setAttribute('aria-label', 'Photo of ' + name);
      const close = node('button', 'Close');
      close.onclick = () => dialog.close();
      dialog.append(close, image, caption);
      figure.append(dialog);
      dialog.onclose = () => {
        enlarge.append(image);
        figure.append(caption);
        dialog.remove();
      };
      dialog.showModal();
    };
  };
  image.src = photo.image;
}
