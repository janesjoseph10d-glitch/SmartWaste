"use client";

export type Position = { lat: number; lng: number; accuracy: number };

const REASONS = {
  insecure: "Browsers share your location only over a secure (https) link.",
  denied: "Location is blocked for this site. Allow it in the browser's site settings, then try again.",
  unavailable: "Could not get your location. Check that location services are on, then try again.",
};

/** Where the device is now. Fails with a sentence that can be shown as it is. */
export async function currentPosition(): Promise<Position> {
  if (!window.isSecureContext) throw new Error(REASONS.insecure);
  if (!("geolocation" in navigator)) throw new Error(REASONS.unavailable);
  const read = (options: PositionOptions) => new Promise<GeolocationPosition>((done, fail) => navigator.geolocation.getCurrentPosition(done, fail, options));
  try {
    // Precise first; indoors that often times out, so then a rougher position from the network.
    const { coords } = await read({ enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 }).catch((e: GeolocationPositionError) => {
      if (e.code === e.PERMISSION_DENIED) throw e;
      return read({ enableHighAccuracy: false, timeout: 10_000, maximumAge: 120_000 });
    });
    return { lat: coords.latitude, lng: coords.longitude, accuracy: Math.round(coords.accuracy) };
  } catch (e) {
    throw new Error((e as GeolocationPositionError).code === 1 ? REASONS.denied : REASONS.unavailable);
  }
}
