const X_PI = (Math.PI * 3000.0) / 180.0;
const EARTH_RADIUS_METERS = 6378137;

export default function transformData(items) {
  return items.map((item) => {
    const [gcj02Lng, gcj02Lat] = bd09ToGcj02(item.bd09Lng, item.bd09Lat);
    const [backLng, backLat] = gcj02ToBd09(gcj02Lng, gcj02Lat);
    return {
      ...item,
      gcj02Lng: Number(gcj02Lng.toFixed(6)),
      gcj02Lat: Number(gcj02Lat.toFixed(6)),
      roundTripErrorMeters: Number(
        distanceMeters(item.bd09Lng, item.bd09Lat, backLng, backLat).toFixed(4)
      ),
    };
  });
}

export function bd09ToGcj02(bdLng, bdLat) {
  const x = bdLng - 0.0065;
  const y = bdLat - 0.006;
  const z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI);
  const theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI);
  return [z * Math.cos(theta), z * Math.sin(theta)];
}

export function gcj02ToBd09(gcjLng, gcjLat) {
  const z =
    Math.sqrt(gcjLng * gcjLng + gcjLat * gcjLat) +
    0.00002 * Math.sin(gcjLat * X_PI);
  const theta =
    Math.atan2(gcjLat, gcjLng) + 0.000003 * Math.cos(gcjLng * X_PI);
  return [z * Math.cos(theta) + 0.0065, z * Math.sin(theta) + 0.006];
}

export function distanceMeters(lng1, lat1, lng2, lat2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a));
}

export function maxRoundTripErrorMeters(items) {
  return items.reduce(
    (maxValue, item) => Math.max(maxValue, Number(item.roundTripErrorMeters) || 0),
    0
  );
}
