import type { Metadata, Viewport } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'

import { InstallAppPrompt } from '@/components/pwa/install-app-prompt'
import { StructuredData } from '@/components/seo/structured-data'
import { AppProvider } from '@/context/app-context'
import { LocationProvider } from '@/context/location-context'
import { THEME_INIT_SCRIPT } from '@/lib/theme'

// App typeface. next/font self-hosts the files, so there is no
// request to Google at runtime and nothing for the service worker to miss.
//
// `latin` is the right subset even though the copy is Uzbek: Uzbek Latin
// needs U+02BB (the turned comma in "soʻm", "boʻsh"), which Google includes
// in the latin subset. Cyrillic would ship weight this app never renders.
const inter = Inter({
	subsets: ['latin'],
	variable: '--font-inter',
	display: 'swap',
})

// Reserved for the things that are read as codes rather than prose: the
// session countdown, plates, reservation and booking ids, bay numbers.
const mono = JetBrains_Mono({
	subsets: ['latin'],
	variable: '--font-mono-face',
	display: 'swap',
})

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
	metadataBase: new URL(siteUrl),

	title: {
		default: 'SmartCity — Toshkentda parking va avtomobil marshruti',
		template: '%s | SmartCity',
	},

	description:
		'SmartCity — Toshkent haydovchilari uchun: avtomobil marshruti (2GIS), manzil yaqinidagi parkingni topish, bron qilish, parking taymeri, QR va chek.',

	applicationName: 'SmartCity',

	keywords: [
		'SmartCity',
		'parking Toshkent',
		'Toshkent parking',
		'avtoturargoh',
		'avtomobil marshruti',
		'parking bron qilish',
		'bo‘sh parking',
	],

	authors: [
		{
			name: 'SmartCity',
		},
	],

	creator: 'SmartCity',
	publisher: 'SmartCity',

	category: 'technology',

	alternates: {
		canonical: '/',
	},

	icons: {
		icon: [
			{
				url: '/icons/icon.svg',
				type: 'image/svg+xml',
			},
		],

		shortcut: '/icons/icon.svg',

		apple: [
			{
				url: '/icons/apple-touch-icon.png',
				sizes: '180x180',
				type: 'image/png',
			},
		],
	},

	manifest: '/manifest.webmanifest',

	openGraph: {
		type: 'website',
		locale: 'uz_UZ',

		url: '/',

		siteName: 'SmartCity',

		title: 'SmartCity — Toshkentda parking va avtomobil marshruti',

		description:
			'Toshkentda manzilingiz yaqinidagi parkingni toping, bron qiling va avtomobil marshrutini 2GIS orqali tuzing.',

		images: [
			{
				url: '/og/smartcity-og.png',
				width: 1200,
				height: 630,
				alt: 'SmartCity — Toshkent parking va marshrut',
			},
		],
	},

	twitter: {
		card: 'summary_large_image',

		title: 'SmartCity — Toshkentda parking va avtomobil marshruti',

		description:
			'Toshkentda parking topish, bron qilish va avtomobil marshrutini tuzish uchun ilova.',

		images: ['/og/smartcity-og.png'],
	},

	robots: {
		index: true,
		follow: true,

		googleBot: {
			index: true,
			follow: true,

			'max-image-preview': 'large',
			'max-snippet': -1,
			'max-video-preview': -1,
		},
	},

	appleWebApp: {
		capable: true,
		title: 'SmartCity',
		statusBarStyle: 'default',
	},

	formatDetection: {
		telephone: false,
		email: false,
		address: false,
	},
}

export const viewport: Viewport = {
	width: 'device-width',
	initialScale: 1,

	themeColor: [
		{ media: '(prefers-color-scheme: light)', color: '#F2F2F7' },
		{ media: '(prefers-color-scheme: dark)', color: '#000000' },
	],

	colorScheme: 'light dark',
}

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode
}>) {
	return (
		<html
			lang='uz'
			suppressHydrationWarning
			className={`${inter.variable} ${mono.variable}`}
		>
			<head>
				<script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
			</head>
			<body>
				<StructuredData />
				<AppProvider>
					<LocationProvider>
						{children}

						<InstallAppPrompt />
					</LocationProvider>
				</AppProvider>
			</body>
		</html>
	)
}
