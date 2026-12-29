// One hand-drawn set, so icons look the same on every phone. Emoji don't.
// 24 x 24. A string is drawn as a line. { fill } is a solid shape.
const PATHS = {
  play: [{ fill: "M8 4.8v14.4c0 .8.9 1.3 1.6.8l10.6-7.2a1 1 0 0 0 0-1.6L9.6 4C8.9 3.5 8 4 8 4.8z" }],
  pause: [{ fill: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" }],
  stop: [{ fill: "M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" }],
  sound: ["M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z", "M15.5 9a4.2 4.2 0 0 1 0 6", "M18 6.5a8 8 0 0 1 0 11"],
  mute: ["M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z", "M16 9.5l5 5M21 9.5l-5 5"],
  mic: ["M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z", "M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"],
  camera: ["M4.5 8H8l1.5-2.5h5L16 8h3.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-8A1.5 1.5 0 0 1 4.5 8z", "M12 10a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4z"],
  book: ["M12 6.5C10 5 7 4.5 3 4.5v13c4 0 7 .5 9 2 2-1.5 5-2 9-2v-13c-4 0-7 .5-9 2z", "M12 6.5v13"],
  home: ["M4 11.5L12 4.5l8 7", "M6 10v9.5h4.5V14h3v5.5H18V10"],
  star: [{ fill: "M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9z" }],
  heart: [{ fill: "M12 20.5S3.5 15.5 3.5 9.3A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.3c0 6.2-8.5 11.2-8.5 11.2z" }],
  check: ["M5 13l4.5 4.5L19 7"],
  again: ["M19.5 12a7.5 7.5 0 1 1-2.3-5.4", "M20 3.5v4h-4"],
  ring: ["M12 5.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z"],
  minus: ["M7 12h10"],
  left: ["M15 5l-7 7 7 7"],
  right: ["M9 5l7 7-7 7"],
  flag: ["M6 21V4.5h11.5l-2.5 4 2.5 4H6"],
  wait: ["M7 3.5h10M7 20.5h10", "M8 3.5c0 5 8 5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5-8 8.5s8 3.5 8 8.5"],
  clock: ["M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z", "M12 8v4.5l3 1.8"],
  report: ["M7 5h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z", "M9.5 3.5h5v3h-5z", "M8.5 11h7M8.5 15h5"],
  eye: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"],
  ear: ["M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4-4 4.5-4 8a3 3 0 0 1-5.5 1.5", "M9.5 9.5a2.5 2.5 0 0 1 5 0c0 2-2.2 2.3-2.2 4.2"],
  wifi: ["M3.5 9.5a13 13 0 0 1 17 0M6.8 13a8 8 0 0 1 10.4 0", "M10 16.5a3.2 3.2 0 0 1 4 0"],
  moon: ["M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"],
  pencil: ["M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5z"],
  child: ["M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z", "M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6"],
};

export const isIcon = (name) => name in PATHS;

// label: only when the icon says something the text beside it doesn't.
export default function Icon({ name, label }) {
  return (
    <svg className={`icon icon-${name}`} viewBox="0 0 24 24" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {PATHS[name].map((path, i) =>
        path.fill ? <path key={i} d={path.fill} fill="currentColor" stroke="none" /> : <path key={i} d={path} />
      )}
    </svg>
  );
}
