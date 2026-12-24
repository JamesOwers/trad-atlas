import { portraits } from '../data';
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

export function addActPhoto(parent: HTMLElement, id: string, name: string) {
  const photo = portraits.get(id);
  if (photo) addPortrait(parent, name, photo, true);
}

export function addMemberPhoto(parent: HTMLElement, id: string, name: string) {
  const photo = portraits.get(id);
  if (photo) addPortrait(parent, name, photo, false, true);
}

export function addPortrait(
  parent: HTMLElement,
  name: string,
  photo: Portrait,
  landscape: boolean,
  compact = false,
) {
  const image = node('img');
  image.referrerPolicy = 'no-referrer';
  image.alt = name;
  // A pending image belongs to this selection, even if the user switches before it loads.
  image.className = 'pending-photo';
  if (compact) image.loading = 'lazy';
  parent.prepend(image);
  image.onerror = () => image.remove();
  image.onload = () => {
    image.onload = null;
    const figure = compact ? node('span') : node('figure');
    figure.className = compact ? 'member-photo' : landscape ? 'portrait act-photo' : 'portrait';
    const enlarge = node('button');
    enlarge.type = 'button';
    enlarge.setAttribute('aria-label', 'Enlarge photo of ' + name);
    enlarge.title = name + ' · ' + photo.creator + ' · ' + photo.licence;
    const source = node('a', photo.creator);
    source.href = photo.source;
    const licence = node('a', photo.licence);
    licence.href = terms[photo.licence];
    const caption = node('figcaption');
    const crop = photo.crop;
    if (crop) {
      enlarge.className = 'framed';
      enlarge.style.setProperty('--width', (500 / crop.size) * 100 + '%');
      enlarge.style.setProperty('--left', (-crop.left / crop.size) * 100 + '%');
      enlarge.style.setProperty('--top', (-crop.top / crop.size) * 100 + '%');
      image.alt = name + ' (' + crop.subject + ')';
      caption.append('Thumbnail cropped · ');
    }
    caption.append(source, ' · ', licence);
    figure.append(enlarge);
    if (!compact) figure.append(caption);
    image.replaceWith(figure);
    image.className = '';
    enlarge.append(image);
    enlarge.onclick = () => {
      const dialog = node('dialog');
      dialog.className = 'portrait-view';
      dialog.setAttribute('aria-label', 'Photo of ' + name);
      const close = node('button', 'Close');
      close.onclick = () => dialog.close();
      const full = node('figure');
      full.append(image);
      if (crop) full.append(node('div', image.alt));
      full.append(caption);
      dialog.append(close, full);
      document.body.append(dialog);
      dialog.onclose = () => {
        enlarge.append(image);
        if (!compact) figure.append(caption);
        dialog.remove();
      };
      dialog.showModal();
    };
  };
  image.src = photo.image;
}
