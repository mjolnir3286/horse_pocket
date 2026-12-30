import { useRef, useState } from 'react';
import type { LatLon } from '../lib/coords';
import { MAP_START, fitMapView, mapGridLabel, mapGridLines, mapGridStep } from '../lib/worldMap';
import { WORLD_BORDERS, WORLD_LAND } from '../lib/worldMapData';
import { usePanZoom, type Point } from './usePanZoom';

/** A simple offline world map in equirectangular projection, with a crosshair for the position. */
export function WorldMap(props: { point: LatLon | null; onPlace: (p: LatLon) => void }) {
  const [stored, setStored] = useState(MAP_START);
  const offset = useRef({ x: 0, y: 0 });

  const pan = usePanZoom({
    initial: { w: 360, h: 240 },
    view: (w, h) => fitMapView(stored, w, h),
    onView: (v) => setStored(fitMapView(v, w, h)),
    onDragStart: (p) => {
      if (!props.point) return false;
      const x = sx(props.point.lon);
      const y = sy(props.point.lat);
      if (Math.abs(p.x - x) <= 22 && Math.abs(p.y - y) <= 22) {
        offset.current = { x: p.x - x, y: p.y - y };
        return true;
      }
      return false;
    },
    onDrag: (p) => place({ x: p.x - offset.current.x, y: p.y - offset.current.y }),
    onTap: (p) => place(p),
  });
  const { w, h, view, svgRef, handlers } = pan;

  const sx = (lon: number) => ((lon - view.xMin) / (view.xMax - view.xMin)) * w;
  const sy = (lat: number) => ((view.yMax - lat) / (view.yMax - view.yMin)) * h;

  function place(p: Point) {
    const lon = view.xMin + (p.x / w) * (view.xMax - view.xMin);
    const lat = view.yMax - (p.y / h) * (view.yMax - view.yMin);
    const round = (n: number) => Math.round(n * 1e6) / 1e6;
    props.onPlace({ lat: round(Math.max(-90, Math.min(90, lat))), lon: round(Math.max(-180, Math.min(180, lon))) });
  }

  const step = mapGridStep(view, w);
  const lons = mapGridLines(view.xMin, view.xMax, step, 180);
  const lats = mapGridLines(view.yMin, view.yMax, step, 90);
  const kx = w / (view.xMax - view.xMin);
  const ky = h / (view.yMax - view.yMin);

  return (
    <svg ref={svgRef} className="world-map" viewBox={'0 0 ' + w + ' ' + h} role="img" aria-label="World map" {...handlers}>
      <g transform={'matrix(' + [kx, 0, 0, ky, -view.xMin * kx, view.yMax * ky].join(' ') + ')'}>
        <path d={WORLD_LAND} className="world-land" fillRule="evenodd" vectorEffect="non-scaling-stroke" />
        <path d={WORLD_BORDERS} className="world-borders" vectorEffect="non-scaling-stroke" />
      </g>
      {lons.map((lon) => {
        const x = sx(lon);
        return (
          <g key={'lon' + lon}>
            <line x1={x} x2={x} y1={0} y2={h} className="world-grid" />
            {x >= 12 && x <= w - 12 && (
              <text x={x} y={h - 5} textAnchor="middle" className="world-grid-label">
                {mapGridLabel(lon, false)}
              </text>
            )}
          </g>
        );
      })}
      {lats.map((lat) => {
        const y = sy(lat);
        return (
          <g key={'lat' + lat}>
            <line x1={0} x2={w} y1={y} y2={y} className="world-grid" />
            {y >= 10 && y <= h - 18 && (
              <text x={4} y={y - 2} className="world-grid-label">
                {mapGridLabel(lat, true)}
              </text>
            )}
          </g>
        );
      })}
      {props.point && (
        <g className="world-crosshair" data-testid="world-crosshair">
          <line x1={0} x2={w} y1={sy(props.point.lat)} y2={sy(props.point.lat)} />
          <line x1={sx(props.point.lon)} x2={sx(props.point.lon)} y1={0} y2={h} />
          <circle cx={sx(props.point.lon)} cy={sy(props.point.lat)} r={6} />
        </g>
      )}
    </svg>
  );
}
