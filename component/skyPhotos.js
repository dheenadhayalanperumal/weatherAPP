// Sky photographs from the Figma file ("Weather photography / <key>"), keyed
// like `SKY_GRADIENTS` in theme.js. Metro needs literal require() paths, so each
// photo is listed explicitly. A key with no entry falls back to its gradient.
//
// To add a photo: export the layer from Figma into assets/sky/<key>.jpg and
// add `<key>: require("../assets/sky/<key>.jpg")` below.
const skyPhotos = {};

export default skyPhotos;
