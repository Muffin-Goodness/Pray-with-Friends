export type ShareImageRequest = {
  text: string;
  author: string;
  date: string;
};

let current: ShareImageRequest | null = null;
let listener: ((request: ShareImageRequest | null) => void) | null = null;

export function openShareImage(request: ShareImageRequest) {
  current = request;
  listener?.(current);
}

export function closeShareImage() {
  current = null;
  listener?.(null);
}

export function subscribeShareImage(fn: (request: ShareImageRequest | null) => void) {
  listener = fn;
  fn(current);
  return () => {
    if (listener === fn) listener = null;
  };
}
