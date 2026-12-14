// Controls module (PC side): power, volume, brightness, media and windows.

const makePower = require("./power");
const { getVolume, volume } = require("./volume");
const { getBrightness, setBrightness } = require("./brightness");
const media = require("./media");
const { showDesktop, recycleBin } = require("./windows");

module.exports = function controlsModule({ confirm }) {
  const power = makePower({ confirm });
  const emptyRecycleBin = recycleBin({ confirm });

  return {
    api: { power, powerNow: makePower.powerNow, getVolume, volume, getBrightness, setBrightness, media, showDesktop, emptyRecycleBin },
    handlers: {
      "pc:power": power,
      "pc:volume": volume,
      "pc:volume:get": getVolume,
      "pc:brightness:get": getBrightness,
      "pc:brightness:set": setBrightness,
      "pc:media": media,
    },
  };
};
