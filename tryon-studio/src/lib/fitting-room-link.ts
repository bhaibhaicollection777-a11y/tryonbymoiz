export function fittingRoomPath(brand: unknown, garment: unknown) {
  if (typeof brand !== "string" || !/^[a-z0-9][a-z0-9-]{0,49}$/.test(brand)) return "/";
  const path = `/?brand=${brand}`;
  return isSavedGarmentId(garment) ? `${path}&garment=${garment}` : path;
}

export function isSavedGarmentId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
