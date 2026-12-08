// Tính trời đêm ngoài luồng chính để màn mở đầu không bị khựng (xem galaxy.js).
import { renderNightSky } from "./galaxy.js";

self.onmessage = ({ data: { id, W, H, dpr, lite } }) => {
  const r = renderNightSky(W, H, { dpr, lite });
  self.postMessage({ id, ...r }, [r.sky.data.buffer, r.land.data.buffer, r.bright.buffer, r.ridge.buffer]);
};
