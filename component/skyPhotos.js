// Sky photographs from the Figma file ("Sky assets · source images"), keyed
// like `SKY_GRADIENTS` in theme.js. Metro needs literal require() paths, so each
// photo is listed explicitly. A key with no entry falls back to its gradient.
//
// To replace a photo: export the layer from Figma into assets/sky/<key>.jpg.
const skyPhotos = {
  clearDay: require("../assets/sky/clearDay.jpg"), // 01 Clear day
  partly: require("../assets/sky/partly.jpg"), // 02 Partly cloudy day
  overcast: require("../assets/sky/overcast.jpg"), // 03 Overcast
  lightRain: require("../assets/sky/lightRain.jpg"), // 04 Light rain
  heavyRain: require("../assets/sky/heavyRain.jpg"), // 05 Heavy rain
  storm: require("../assets/sky/storm.jpg"), // 06 Thunderstorm
  fog: require("../assets/sky/fog.jpg"), // 07 Fog or mist
  snow: require("../assets/sky/snow.jpg"), // 08 Snow
  clearNight: require("../assets/sky/clearNight.jpg"), // 09 Clear night
  cloudyNight: require("../assets/sky/cloudyNight.jpg"), // 10 Cloudy night
  neutralDay: require("../assets/sky/neutralDay.jpg"), // 11 Neutral day fallback
  neutralNight: require("../assets/sky/neutralNight.jpg"), // 12 Neutral night fallback
};

export default skyPhotos;
