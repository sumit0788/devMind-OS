import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { routeArrows } from '../../utils/connectors';

/** Arrows between the elements marked with `data-box` in the closest `data-diagram`, which they fill. They follow when the layout changes. */
export const Connectors = ({ links, highlighted }) => {
  const svg = useRef(null);
  const [{ rects, borders }, setLayout] = useState({ rects: new Map(), borders: [] });

  useLayoutEffect(() => {
    const root = svg.current.closest('[data-diagram]');
    const boxes = [...root.querySelectorAll('[data-box]')];
    const measure = () => {
      const origin = root.getBoundingClientRect();
      setLayout({
        rects: new Map(
          boxes.map((element) => {
            const { left, top, width, height } = element.getBoundingClientRect();
            return [element.dataset.box, { left: left - origin.left, top: top - origin.top, width, height }];
          })
        ),
        borders: [...root.querySelectorAll('section')].flatMap((section) => {
          const { top, bottom } = section.getBoundingClientRect();
          return [top - origin.top, bottom - origin.top];
        }),
      });
    };
    const observer = new ResizeObserver(measure);
    // A font that arrives late changes the boxes, but not always the space around them.
    [root, ...boxes].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  const colors = [...new Set(links.map((link) => link.color))];
  return (
    <svg ref={svg} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
      <defs>
        {colors.map((color) => (
          <marker key={color} id={`arrow-${color.slice(1)}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M0 0.5L8 4L0 7.5z" fill={color} />
          </marker>
        ))}
      </defs>
      <g className="transition-opacity duration-200 motion-reduce:transition-none" style={{ opacity: highlighted ? 0.12 : 1 }}>
        <Arrows links={links} rects={rects} borders={borders} />
      </g>
      {highlighted && <Arrows links={highlighted} rects={rects} borders={borders} />}
    </svg>
  );
};

const Arrows = ({ links, rects, borders }) => {
  const routes = useMemo(() => routeArrows(links, rects, borders), [links, rects, borders]);
  return routes.map(({ paths }) =>
    paths.map(({ link, d }, index) => {
      const { from, to, color, width } = links[link];
      return <path key={`${from}>${to}`} d={d} fill="none" stroke={color} strokeWidth={width} markerEnd={index === 0 ? `url(#arrow-${color.slice(1)})` : undefined} />;
    })
  );
};
