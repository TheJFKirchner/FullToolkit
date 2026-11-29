// The place the author's dev page (npm run dev, address ending ?dev=1) plugs its layer in. Empty on every other page.
let kit = null;
export const devKit = () => kit;
export const installDevKit = (k) => { kit = k; };
