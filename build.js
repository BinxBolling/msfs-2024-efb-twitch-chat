const copyStaticFiles = require('esbuild-copy-static-files')
const globalExternals = require('@fal-works/esbuild-plugin-global-externals')
const { typecheckPlugin } = require('@jgoz/esbuild-plugin-typecheck')
const esbuild = require('esbuild')
const postcss = require('postcss')
const postCssUrl = require('postcss-url')
const postcssPrefixSelector = require('postcss-prefix-selector')
const sassPlugin = require('esbuild-sass-plugin')
const fs = require('fs')
const path = require('path')

require('dotenv').config({ path: __dirname + '/.env' })

const env = {
	typechecking: process.env.TYPECHECKING === 'true',
	sourcemaps: process.env.SOURCE_MAPS === 'true',
	minify: process.env.MINIFY === 'true',
}

const sourceDir = path.join(__dirname, 'src')
const distDir = path.join(__dirname, 'dist')

// Function to copy files and directories
function copyFiles(src, dest) {
	if (!fs.existsSync(dest)) {
		fs.mkdirSync(dest, { recursive: true })
	}

	const entries = fs.readdirSync(src, { withFileTypes: true })

	for (let entry of entries) {
		const srcPath = path.join(src, entry.name)
		const destPath = path.join(dest, entry.name)

		if (entry.isDirectory()) {
			// Skip Git-related directories
			if (
				entry.name === '.git' ||
				entry.name === 'node_modules' ||
				entry.name === 'dist' ||
				entry.name === 'efb_api'
			) {
				continue
			}
			copyFiles(srcPath, destPath)
		} else {
			fs.copyFileSync(srcPath, destPath)
		}
	}
}

// Clear the dist directory
if (fs.existsSync(distDir)) {
	fs.rmSync(distDir, { recursive: true, force: true })
}

// Copy files from src to dist
copyFiles(sourceDir, distDir)

console.log('Build completed successfully.')

const baseConfig = {
	entryPoints: ['src/TemplateApp.tsx', 'src/TwitchService.tsx'],
	keepNames: true,
	bundle: true,
	outdir: 'dist',
	sourcemap: env.sourcemaps,
	minify: env.minify,
	logLevel: 'debug',
	loader: {
		'.html': 'copy',
	},
	target: 'es2017',
	define: { BASE_URL: `"coui://html_ui/efb_ui/efb_apps/TemplateApp"` },
	plugins: [
		copyStaticFiles({
			src: './src/Assets',
			dest: './dist/Assets',
		}),
		globalExternals.globalExternals({
			'@microsoft/msfs-sdk': {
				varName: 'msfssdk',
				type: 'cjs',
			},
			'@workingtitlesim/garminsdk': {
				varName: 'garminsdk',
				type: 'cjs',
			},
		}),
		sassPlugin.sassPlugin({
			async transform(source) {
				const { css } = await postcss([
					postCssUrl({
						url: 'copy',
					}),
					postcssPrefixSelector({
						prefix: `.efb-view.${__dirname
							.split('\\')
							.at(-1)}`,
					}),
				]).process(source, { from: undefined })
				return css
			},
		}),
	],
}

if (env.typechecking) {
	baseConfig.plugins.push(
		typecheckPlugin({ watch: process.env.SERVING_MODE === 'WATCH' })
	)
}

if (process.env.SERVING_MODE === 'WATCH') {
	esbuild.context(baseConfig).then((ctx) => ctx.watch())
} else if (process.env.SERVING_MODE === 'SERVE') {
	esbuild
		.context(baseConfig)
		.then((ctx) => ctx.serve({ port: process.env.PORT_SERVER }))
} else if (['', undefined].includes(process.env.SERVING_MODE)) {
	esbuild.build(baseConfig)
} else {
	console.error(`MODE ${process.env.SERVING_MODE} is unknown`)
}
