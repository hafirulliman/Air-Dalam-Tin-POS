import { Config } from '@remotion/cli/config'

// Use the Chrome that is already installed on this machine (no download).
if (process.env.REMOTION_CHROME) Config.setBrowserExecutable(process.env.REMOTION_CHROME)
Config.setVideoImageFormat('png')
Config.setConcurrency(2)
