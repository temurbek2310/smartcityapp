import withSerwistInit from '@serwist/next'

const withSerwist = withSerwistInit({
	swSrc: 'src/app/sw.ts',
	swDest: 'public/sw.js',

	// The service worker is disabled outside production builds.
	disable: process.env.NODE_ENV !== 'production',
})

// Optional: extra hosts allowed to reach the dev server (e.g. a phone on the
// LAN). Comma-separated bare hostnames, no scheme or port:
//   DEV_ALLOWED_ORIGINS=192.168.x.x,my-laptop.local
const allowedDevOrigins = (process.env.DEV_ALLOWED_ORIGINS ?? '')
	.split(',')
	.map(host => host.trim())
	.filter(Boolean)

const nextConfig = {
	allowedDevOrigins,
}

export default withSerwist(nextConfig)
