/**
 * What an iPhone shows between tapping the icon and the first page. Without one it is a blank screen, so each screen size needs its own
 * image: width and height in points, then the pixels to a point. The files are `public/splash/<width>x<height>@<scale>.png`.
 */
export const IPHONE_SCREENS = [
  [320, 568, 2], [375, 667, 2], [414, 896, 2], [414, 736, 3], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3],
  [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3],
] as const;

export const launchImages = IPHONE_SCREENS.map(([width, height, scale]) => ({
  url: `/splash/${width}x${height}@${scale}.png`,
  media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: portrait)`,
}));
