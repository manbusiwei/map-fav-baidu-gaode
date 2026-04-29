import { bd09ToGcj02, gcj02ToBd09, distanceMeters } from './transformData.js';

const samples = [
  [116.410049, 39.916979],
  [121.513229, 31.240784],
  [113.330742, 23.099112],
  [104.072431, 30.663975],
  [114.305393, 30.593099],
];

let maxError = 0;
for (const [bdLng, bdLat] of samples) {
  const [gcjLng, gcjLat] = bd09ToGcj02(bdLng, bdLat);
  const [roundLng, roundLat] = gcj02ToBd09(gcjLng, gcjLat);
  const error = distanceMeters(bdLng, bdLat, roundLng, roundLat);
  maxError = Math.max(maxError, error);
}

console.log(
  JSON.stringify(
    {
      sampleCount: samples.length,
      maxRoundTripErrorMeters: Number(maxError.toFixed(6)),
      pass: maxError < 1,
    },
    null,
    2
  )
);

if (maxError >= 1) {
  process.exitCode = 1;
}
