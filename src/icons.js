const runes = [
  "M7 28L26 4l3-1-1 5L10 30M4 20l10 9M4 5l23 23M4 5l6 2 14 16M19 28l9-9",
  "M16 2v28M4 9l24 14M4 23L28 9M11 5l5 5 5-5M11 27l5-5 5 5M5 15l6-2-1-6M27 15l-6-2 1-6M5 17l6 2-1 6M27 17l-6 2 1 6",
  "M4 4l11 6 3 5-3 3-5-3zM28 4L17 10M28 4l-6 11-13 13M15 17l-6 5m-3-3 7 7m6 0 7-7m-9-2 10 12M5 29l6-6",
  "M20 2L6 19h9l-3 11 15-18h-9zM4 12l4-6m20 14-4 6",
  "M10 24l-1-4-4-4q-1-7 5-9l6-2 6 2q6 2 5 9l-4 4-1 4-6 4zM9 7L3 3l1 7m19-3 6-4-1 7M10 14l4 2-2 2-2-1zM22 14l-4 2 2 2 2-1zM14 23v3m4-3v3",
  "M3 13L13 4l7 7-2 6 12 11M9 12l-4 4 9 9 5-6M3 23l5 5",
  "M5 14l10-4 9 4v6q-3 7-9 10-7-4-10-10zM15 11V3m-4 4h8",
  "M5 4h22M5 28h22M9 5q0 6 7 11-7 5-7 11m14-22q0 6-7 11 7 5 7 11",
  "M16 3Q5 16 6 20a10 10 0 0 0 20 0Q27 16 16 3zM10 20q0 4 5 5",
  "M3 11h19q9 0 6-6-4-4-7 0M5 16h20m-22 5h14q9 0 6 6-4 4-7 0",
  "M2 16Q16-2 30 16 16 34 2 16zM16 10a6 6 0 1 0 .01 0",
  "M4 12h5l7-6v20l-7-6H4zM20 11q5 5 0 10m4-14q9 9 0 18",
  "M4 12h5l7-6v20l-7-6H4zM21 12l8 8m0-8-8 8",
  "M10 11a6 6 0 1 1 9 5q-3 1-3 5m0 4v2",
  "M4 13V5h8m8 0h8v8m0 6v8h-8m-8 0H4v-8",
  "M10 7v18m12-18v18",
  "M2 23l10-9L2 5m13 18 10-9L15 5M3 28h16",
  "M11 3h10v4H11zM13 7v5L6 20a9 8 0 0 0 7 9h6a9 8 0 0 0 7-9l-7-8V7M7 19h18m-9 2v5m-3-3h6",
  "M16 1l4 9 9-6-4 13-9 14L7 17 3 4l9 6zM16 5v24M6 10l10 9 10-9M4 18l12 10 12-10",
];
export function svg(i, w = 24) {
  return (
    '<svg width="' +
    w +
    '" height="' +
    w +
    '" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    runes[i] +
    '"/></svg>'
  );
}
runes.push(
  "M14 4h4l2 4 5-1 2 4-3 4 3 5-3 4-5-1-1 5h-5l-1-5-5 1-2-4 3-5-3-4 3-4 4 1zM16 11a5 5 0 1 0 .01 0",
  "M6 6l20 20m0-20L6 26",
  "M4 8l8-3 9 4 7-3v18l-7 3-9-4-8 3zM12 5v18m9 4V9",
  "M5 11h22v17H5zM11 11V6q5-4 10 0v5M5 17h22m-17 0v4m12-4v4",
  "M16 3l5 5-5 5-5-5zM8 19l4 4-4 4-4-4zm16 0 4 4-4 4-4-4zM16 13v3H8v3m8-3h8v3",
  "M11 5h10l-2 10-3 4-3-4zM5 6h6l1 9q-7 0-7-9m22 0h-6l-1 9q7 0 7-9M16 18v7m-6 2h12m-9-2h6",
  "M5 6q5-2 11 1 7-3 11-1v20q-5-2-11 1-6-3-11-1zM16 7v20",
  "M12 6l10 10-10 10",
  "M20 6L10 16l10 10",
  "M5 16h22M18 7l9 9-9 9",
  "M6 15h20v12H6zM10 15V9a6 6 0 0 1 12 0v6M16 19v4",
  "M16 3l3 9 9 4-9 3-3 10-3-10-9-3 9-4z",
);
export const divider =
  '<svg class="rule" width="300" height="17" viewBox="0 0 300 17" fill="none" stroke="currentColor"><path d="M0 8.5H128l6-3 7 3-7 3-6-3M300 8.5H172l-6-3-7 3 7 3 6-3M142 8.5l8-7 8 7-8 7z"/><path d="M146 8.5l4-4 4 4-4 4z" fill="currentColor"/></svg>';
export const ornament =
  '<svg class="ornament" width="44" height="48" viewBox="0 0 44 48" fill="none" stroke="currentColor"><path d="M2 46V2H42M6 39V6H36M10 25V10H27M4 4L20 21M2 41Q9 22 21 21Q23 8 39 2M9 9L24 13 14 25Z"/><path d="M4 4L16 12 12 16Z" fill="currentColor"/></svg>';
