import { bakeDetail } from './terrainDetail.js';

self.onmessage = ({data:size}) => {
  if (size !== 256 && size !== 512) throw new RangeError('Unexpected terrain texture size');
  const pixels = bakeDetail(size);
  self.postMessage(pixels,[pixels.buffer]);
};
