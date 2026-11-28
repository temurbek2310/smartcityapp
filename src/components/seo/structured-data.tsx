const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export function StructuredData() {
	const data = {
		'@context': 'https://schema.org',

		'@type': 'WebApplication',

		name: 'SmartCity',

		url: siteUrl,

		applicationCategory: 'TravelApplication',

		operatingSystem: 'Web, Android, iOS',

		description:
			'Toshkentda parking topish, bron qilish va avtomobil marshrutini tuzish uchun ilova.',

		inLanguage: 'uz',

		areaServed: {
			'@type': 'City',
			name: 'Tashkent',
		},

		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'UZS',
		},
	}

	return (
		<script
			type='application/ld+json'
			dangerouslySetInnerHTML={{
				__html: JSON.stringify(data),
			}}
		/>
	)
}
