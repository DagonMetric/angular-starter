(function () {
  try {
    var prefix = 'app:';
    var params = new URLSearchParams(window.location.search);
    var getParam = function (name) {
      var target = name.toLowerCase();
      var match = null;
      params.forEach(function (value, key) {
        if (match === null && key.toLowerCase() === target) {
          match = value;
        }
      });
      return match;
    };

    var rawColorMode = getParam('color-mode');
    var queryColorMode = rawColorMode ? rawColorMode.toLowerCase() : null;
    var colorMode =
      queryColorMode === 'light' || queryColorMode === 'dark' || queryColorMode === 'system'
        ? queryColorMode
        : localStorage.getItem(prefix + 'color-mode');
    if (colorMode === 'light' || colorMode === 'dark' || colorMode === 'system') {
      document.documentElement.setAttribute('data-color-mode', colorMode);
      var colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
      if (colorSchemeMeta) {
        colorSchemeMeta.setAttribute('content', colorMode === 'system' ? 'light dark' : colorMode);
      }
    }

    var rawTextSize = getParam('text-size');
    var queryTextSize = rawTextSize ? rawTextSize.toLowerCase() : null;
    var textSize =
      queryTextSize === 'small' || queryTextSize === 'default' || queryTextSize === 'large'
        ? queryTextSize
        : localStorage.getItem(prefix + 'text-size');
    if (textSize === 'small' || textSize === 'default' || textSize === 'large') {
      document.documentElement.setAttribute('data-text-size', textSize);
    }
  } catch {
    // Ignore storage/DOM access errors in restricted contexts
  }
})();
