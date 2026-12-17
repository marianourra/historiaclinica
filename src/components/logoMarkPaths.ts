export const LOGO_MARK_PATHS = [
  { d: "M15.5 27.2 L21 22 L28.5 21.5 L25 17.5 L23 25.5", len: 28.6 },
  { d: "M40.5 14 L52 13 L58 14 L62 17.5 L65.5 25.5", len: 31.7 },
  { d: "M59.5 25.5 L57 25.2 L50 28.5 L42.5 38", len: 22.4 },
  { d: "M42.5 64.5 L46 72.3 L49.5 76", len: 13.6 },
  { d: "M61.2 80.5 L65 77 L67.5 72 L70 55 L66.3 27 L63.8 20 L59.8 15.5", len: 69.6 },
  { d: "M71.5 24.2 L81 31 L90 42.5 L103 27.3 L116 22 L123 22.2 L131 25 L136 29 L140.5 35.2", len: 89.9 },
  { d: "M131 25.5 L138.7 32 L144 44 L144 55 L136.7 72 L126 86 L109.5 102 L90.2 117 L68.3 130 L66.5 132.5 L63.5 130.2 L66 130.8 L77 125.8 L113 99 L129 82.5 L140.5 64.2", len: 254.2 },
  { d: "M164 86.5 L164 95.5", len: 9.0 },
  { d: "M168.5 90.8 L159.5 90.5", len: 9.0 },
  { d: "M155.5 97.2 L158 100.2 L163 102 L168 101.5 L172 98.5 L175.5 90 L172.5 83.8 L170 80.8 L165 79 L160 79.8 L156.2 82.5 L149.8 93 L145.2 97 L144 102 L145 119 L141.8 127 L137 131.5", len: 110.0 },
  { d: "M141.5 127 L134 133.5 L123 135 L111 131.5 L94.5 124 L96.5 122.5 L100.2 126 L112 131.5", len: 72.3 },
  { d: "M62.5 93.5 L75 108 L81 114.5 L70 103 L59.5 86.2 L56 84.5 L43 83.2 L35 78 L26 68.3 L15.5 48", len: 126.3 },
  { d: "M90.2 47.5 L90.3 39 L106.8 25.5", len: 29.8 },
] as const;

export function logoDrawStrokes(drawSeconds: number, start = 0) {
  const total = LOGO_MARK_PATHS.reduce((sum, stroke) => sum + stroke.len, 0);
  let elapsed = 0;
  return LOGO_MARK_PATHS.map((stroke) => {
    const duration = (stroke.len / total) * drawSeconds;
    const delay = start + elapsed;
    elapsed += duration;
    return { ...stroke, delay, duration };
  });
}
