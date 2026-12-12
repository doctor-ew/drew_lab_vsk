/* Fast paths for the recovered 2D artwork. Loaded after JPEXS canvas helpers. */
(() => {
  const OriginalColor = window.cxform;
  const imageColors = new WeakMap();
  window.cxform = function (...values) {
    const color = new OriginalColor(...values);
    const apply = color.applyToImage;
    color.applyToImage = function (source) {
      // Only immutable decoded images are cached; animated canvases stay live.
      if (!(source instanceof HTMLImageElement)) return apply.call(color, source);
      if (color.isEmpty()) return source;
      let entries = imageColors.get(source);
      if (!entries) imageColors.set(source, entries = new Map());
      const key = values.join(',');
      if (entries.has(key)) return entries.get(key);
      const result = apply.call(color, source);
      // Fades can produce many colors. Bound retained raster memory per source.
      if (entries.size >= 8) entries.delete(entries.keys().next().value);
      entries.set(key, result);
      return result;
    };
    return color;
  };
  const originalShadow = Filters.dropShadow;
  Filters.dropShadow = function (source, context, blurX, blurY, angle, distance, color, inner, iterations, strength, knockout) {
    // Retain the exact exporter path for inner/knockout/nonuniform filters.
    if (inner || knockout || blurX !== blurY || strength > 1) {
      return originalShadow(...arguments);
    }
    if (!strength || !color[3]) return source;
    const output = document.createElement('canvas');
    output.width = source.width; output.height = source.height;
    const target = output.getContext('2d');
    const radians = angle * Math.PI / 180;
    target.shadowOffsetX = distance * Math.cos(radians);
    target.shadowOffsetY = distance * Math.sin(radians);
    // Canvas uses a Gaussian shadow; Flash used repeated box blur.
    target.shadowBlur = blurX * Math.sqrt(iterations);
    target.shadowColor = `rgba(${color[0]},${color[1]},${color[2]},${color[3]*strength})`;
    target.drawImage(source, 0, 0);
    return output;
  };
  window.cacheDesktopSymbols = function (bounds) {
    const all = {...bounds, sprite66:[-4000,-6000,6000,6000]};
    for (const [name, rect] of Object.entries(all)) {
      const original = window[name];
      const rasters = new Map();
      window[name] = function (context, color, frame, ratio, time) {
        if (name === 'sprite66' && time < 73) return original(...arguments);
        const key = [frame,color.r_add,color.g_add,color.b_add,color.a_add,color.r_mult,color.g_mult,color.b_mult,color.a_mult].join(',');
        let raster = rasters.get(key);
        if (!raster) {
          raster = document.createElement('canvas');
          const [x0,y0,x1,y1] = rect;
          // Two pixels per original stage pixel; preserve sharpness while dragging.
          const scale = 0.1;
          raster.width = Math.ceil((x1-x0)*scale);raster.height = Math.ceil((y1-y0)*scale);
          const target = raster.getContext('2d');enhanceContext(target);
          target.transform(scale,0,0,scale,-x0*scale,-y0*scale);
          original(target,color,frame,ratio,time);
          if(rasters.size>=4)rasters.delete(rasters.keys().next().value);
          rasters.set(key,raster);
        }
        context.drawImage(raster,rect[0],rect[1],rect[2]-rect[0],rect[3]-rect[1]);
      };
    }
  };
})();
