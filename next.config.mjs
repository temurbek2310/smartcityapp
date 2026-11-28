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

const securityHeaders = [
	{ key: 'X-Content-Type-Options', value: 'nosniff' },
	{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
	{ key: 'X-Frame-Options', value: 'DENY' },
	{ key: 'Permissions-Policy', value: 'geolocation=(self)' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
	...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
	async headers() {
		return [
			{
				source: '/:path*',
				headers: securityHeaders,
			},
		]
	},
}

export default withSerwist(nextConfig)
