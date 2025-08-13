const express = require('express')
const { createProxyMiddleware } = require('http-proxy-middleware')

const app = express()

app.use(
	'/twitch',
	createProxyMiddleware({
		target: 'https://api.twitch.tv',
		changeOrigin: true,
		pathRewrite: {
			'^/twitch': '/helix',
		},
		onProxyReq: (proxyReq, req, res) => {
			proxyReq.setHeader('Client-ID', 'dk4qhbyfzlor65ys0mhx049ace77px')
			proxyReq.setHeader(
				'Authorization',
				`Bearer ${process.env.TWITCH_TOKEN}`
			)
		},
	})
)

const PORT = process.env.PORT || 3001 // Changed port to 3001
app.listen(PORT, () => {
	console.log(`Proxy server is running on port ${PORT}`)
})
