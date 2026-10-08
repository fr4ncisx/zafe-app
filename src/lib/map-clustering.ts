export type ClusterableItem = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  type: "LOST" | "FOUND";
  locationLabel: string;
  photoUrl: string | null;
  routeId?: string;
  routeName?: string;
};

export type ClusterGroup = {
  id: string;
  isCluster: boolean;
  lat: number;
  lng: number;
  count: number;
  items: ClusterableItem[];
  lostCount: number;
  foundCount: number;
};

function projectPoint(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const siny = Math.sin((lat * Math.PI) / 180);
  const clampedSiny = Math.min(Math.max(siny, -0.9999), 0.9999);
  const scale = 256 * Math.pow(2, zoom);

  return {
    x: scale * (0.5 + lng / 360),
    y: scale * (0.5 - Math.log((1 + clampedSiny) / (1 - clampedSiny)) / (4 * Math.PI)),
  };
}

export function computeClusters(
  items: ClusterableItem[],
  zoom: number,
  radiusPx = 52,
): ClusterGroup[] {
  const clusters: ClusterGroup[] = [];
  const projected = items.map((item) => ({
    item,
    point: projectPoint(item.lat, item.lng, zoom),
  }));

  const assigned = new Set<string>();

  for (let index = 0; index < projected.length; index += 1) {
    const current = projected[index];

    if (assigned.has(current.item.id)) {
      continue;
    }

    const clusterItems: ClusterableItem[] = [current.item];
    assigned.add(current.item.id);

    let sumX = current.point.x;
    let sumY = current.point.y;
    let sumLat = current.item.lat;
    let sumLng = current.item.lng;

    for (let otherIndex = index + 1; otherIndex < projected.length; otherIndex += 1) {
      const candidate = projected[otherIndex];

      if (assigned.has(candidate.item.id)) {
        continue;
      }

      const centroidX = sumX / clusterItems.length;
      const centroidY = sumY / clusterItems.length;
      const distance = Math.hypot(candidate.point.x - centroidX, candidate.point.y - centroidY);

      if (distance <= radiusPx) {
        clusterItems.push(candidate.item);
        assigned.add(candidate.item.id);
        sumX += candidate.point.x;
        sumY += candidate.point.y;
        sumLat += candidate.item.lat;
        sumLng += candidate.item.lng;
      }
    }

    const count = clusterItems.length;
    const lostCount = clusterItems.filter((entry) => entry.type === "LOST").length;
    const foundCount = count - lostCount;

    clusters.push({
      id: count === 1 ? current.item.id : `cluster-${clusterItems.map((entry) => entry.id).slice(0, 3).join("-")}`,
      isCluster: count > 1,
      lat: sumLat / count,
      lng: sumLng / count,
      count,
      items: clusterItems,
      lostCount,
      foundCount,
    });
  }

  return clusters;
}
