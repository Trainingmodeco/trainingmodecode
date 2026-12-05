// Expo's default Metro configuration, plus one production-only trim: 'lucide-react' resolves to a
// generated file holding just the icons the app uses (see scripts/lucide-subset.cjs), instead of
// all 1,747 icon modules. Set TM_LUCIDE_SUBSET=0 to build with the full library.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (process.env.NODE_ENV === 'production' && process.env.TM_LUCIDE_SUBSET !== '0') {
  const subsetFile = require('./scripts/lucide-subset.cjs').writeSubset(__dirname);
  const previous = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === 'lucide-react') return { type: 'sourceFile', filePath: subsetFile };
    return (previous || context.resolveRequest)(context, moduleName, platform);
  };
}

module.exports = config;
