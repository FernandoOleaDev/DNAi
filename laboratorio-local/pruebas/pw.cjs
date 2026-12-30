module.exports = () => require('playwright').chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH})
