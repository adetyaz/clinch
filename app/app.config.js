// Adds values that depend on your setup. See SETUP.md.
const fs = require('fs')
const path = require('path')

module.exports = ({ config }) => {
  const googleServices = path.join(__dirname, 'google-services.json')
  return {
    ...config,
    android: {
      ...config.android,
      // Firebase config for push on Android (SETUP.md, step "Push").
      ...(fs.existsSync(googleServices) ? { googleServicesFile: './google-services.json' } : {}),
    },
    extra: {
      ...config.extra,
      eas: { projectId: process.env.EAS_PROJECT_ID || config.extra?.eas?.projectId },
    },
  }
}
